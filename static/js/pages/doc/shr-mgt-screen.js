/**
 * @fileName shr-mgt-screen.js
 * @description 내 문서를 등록·삭제·공유하고 나에게 공유된 문서를 조회한다.
 * @see 자료·문서 > 내 문서 공유 문서 (DOC_SHR_MGT)
 * @중요기능 확장자·크기 검증 후 문서 등록, 사용자별 공유 권한·만료일, 공유 해제, 공유받은 문서 조회
 * @dependencies ../../features/portal/portal-service.js, ../../common/dom.js
 *               ../../components/form/button.js, ../../components/form/form-field.js
 *               ../../components/ui/modal.js, ../../components/widgets/download.js
 *               ../../components/kit/screen-kit.js, ../../common/file.js
 * @연계API portal/documents — 실제 파일 등록·다운로드·교체 및 사용자별 공유 권한 관리
 * @history 2026.11.14 화면 신규 구현
 * @history 2026.11.18 준비·오류·빈 목록 구분, 독립 조회 및 등록 입력 보호
 */
import {
  ALLOWED_EXTENSIONS,
  createPortalService,
  NOT_CONNECTED,
} from '../../features/portal/portal-service.js'
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import {
  inputControl,
  selectControl,
  wrappedFormField,
} from '../../components/form/form-field.js'
import { createModal } from '../../components/ui/modal.js'
import { downloadBlob } from '../../components/widgets/download.js'
import {
  badge,
  createFeedback,
  dataGrid,
  pageHeader,
  todayKey,
} from '../../components/kit/screen-kit.js'
import { formatFileSize } from '../../common/file.js'

const PERMISSIONS = [
  { value: 'READ', label: '읽기' },
  { value: 'EDIT', label: '편집' },
]
/**
 * @description 문서 공유 권한 코드를 화면에 표시할 명칭으로 바꾼다.
 * @사용처 같은 파일의 render().
 */
const permissionLabel = (value) => PERMISSIONS.find((item) => item.value === value)?.label || value

/**
 * @name mount
 * @param {Object} options - 컨테이너, 미리보기 여부, 취소 신호와 라우트
 * @returns {Function} 화면 종료 시 사용하는 정리 함수
 */
export function mount({ container, preview, signal: parentSignal, route, request }) {
  const lifecycle = new AbortController()
  const signal = lifecycle.signal
  const service = createPortalService({ preview, request, signal })
  const feedback = createFeedback()
  const modal = createModal()
  let disposed = false
  let generation = 0
  let processing = false
  let modalVersion = 0
  const state = { mine: 'loading', shared: 'loading' }
  /**
   * @description 현재 화면·위젯의 요청, 이벤트 또는 인스턴스를 정리한다.
   * @사용처 같은 파일의 mount(), 이벤트·목록 콜백.
   */
  const dispose = () => {
    disposed = true
    generation++
    modalVersion++
    lifecycle.abort()
    if (modal.element.open) modal.close()
  }
  parentSignal?.addEventListener('abort', dispose, { once: true })
  if (parentSignal?.aborted) dispose()

  const file = inputControl('file', {
    id: 'doc-file',
    className: 'form-control',
    attrs: { accept: ALLOWED_EXTENSIONS.map((ext) => `.${ext}`).join(',') },
  })
  const uploadForm = element(
    'form',
    { className: 'toolbar-group', attrs: { 'aria-label': '문서 등록' } },
    [
      wrappedFormField('문서 파일', file, {
        hint: `허용 확장자: ${ALLOWED_EXTENSIONS.join(', ')} / 최대 10MB`,
      }),
      element('button', { className: 'button', text: '등록', attrs: { type: 'submit' } }),
    ],
  )
  const myBox = element('div')
  const sharedBox = element('div')
  const refresh = actionButton('다시 조회', () => void load(), {
    signal,
    className: 'button button-secondary',
  })

  container.append(
    // [변경 2026.12.23] doc-shr-page: 미리보기 안내·패널이 격자 여러 열로 흩어져 깨지던 문제를 세로 1열로 고정(CSS).
    element('div', { className: 'portal-page doc-shr-page' }, [
      ...pageHeader(
        route,
        '내 문서를 보관·공유하고 다른 사람이 공유한 문서를 확인합니다.',
        preview,
      ),
      feedback.node,
      element('div', { className: 'search-actions' }, [refresh]),
      element('section', { className: 'panel' }, [
        element('div', { className: 'panel-heading' }, [element('h2', { text: '내 문서' })]),
        uploadForm,
        myBox,
      ]),
      element('section', { className: 'panel' }, [
        element('div', { className: 'panel-heading' }, [element('h2', { text: '공유받은 문서' })]),
        sharedBox,
      ]),
      modal.element,
    ]),
  )

  /**
   * @description 업무 작업을 실행한 뒤 목록과 처리 결과 안내를 갱신한다.
   * @사용처 같은 파일의 update(), 이벤트·목록 콜백.
   */
  async function run(task, message = '', scope = 'mine') {
    if (disposed || processing || state[scope] !== 'ready') return false
    processing = true
    setEditable()
    try {
      await task()
      if (disposed) return false
      const reloaded = await load()
      if (!disposed)
        feedback.show(
          reloaded ? message : `${message} 목록을 갱신하지 못했습니다. 다시 조회해 주세요.`,
          !reloaded,
        )
      return true
    } catch (error) {
      if (!disposed) feedback.show(error.message, true)
      return false
    } finally {
      processing = false
      if (!disposed) setEditable()
    }
  }

  /**
   * @description 조회·저장 상태에 맞춰 편집 컨트롤과 달력 이동·작업 버튼을 활성화한다.
   * @사용처 같은 파일의 run(), load(), 이벤트·목록 콜백.
   */
  function setEditable() {
    uploadForm.querySelectorAll('input, button').forEach((control) => {
      control.disabled = state.mine !== 'ready' || processing
    })
    refresh.disabled = processing || state.mine === 'loading' || state.shared === 'loading'
    modal.element
      .querySelectorAll('.modal-body input, .modal-body select, .modal-body button')
      .forEach((control) => {
        control.disabled = processing
      })
  }

  /**
   * @description 문서를 공유할 사용자·권한·만료일을 지정하는 팝업을 연다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  function openShare(doc) {
    if (disposed || processing || state.mine !== 'ready') return
    const currentModal = ++modalVersion
    let revision = 0
    const user = selectControl('share-user', [{ value: '', label: '공유 대상 선택' }])
    const permission = selectControl('share-permission', PERMISSIONS)
    const expires = inputControl('date', {
      id: 'share-expires',
      className: 'form-control',
      attrs: { min: todayKey() },
    })
    const message = createFeedback()
    const body = element('div', { className: 'modal-form' })
    /**
     * @description 선택 항목의 변경 입력을 저장한다.
     * @사용처 같은 파일의 이벤트·목록 콜백.
     */
    const update = async (task) => {
      const current = ++revision
      const ok = await run(task, '공유 정보를 변경했습니다.')
      if (disposed || !modal.element.open || currentModal !== modalVersion || current !== revision)
        return
      if (!ok) return message.show(feedback.node.textContent, true)
      try {
        const updated = (await service.listMyDocs()).find((item) => item.id === doc.id)
        if (
          disposed ||
          !modal.element.open ||
          currentModal !== modalVersion ||
          current !== revision
        )
          return
        if (updated) render(updated)
        else modal.close()
      } catch {
        message.show('공유 변경은 처리되었습니다. 창을 닫고 다시 조회해 주세요.', true)
      }
    }
    /**
     * @description 현재 상태를 기준으로 화면 표시와 선택·작업 상태를 갱신한다.
     * @사용처 같은 파일의 update(), openShare().
     */
    const render = (current) => {
      body.replaceChildren(
        message.node,
        dataGrid(
          [
            { title: '공유 대상', /**
               * @description 「공유 대상」 열의 표시값 또는 DOM 요소를 만든다.
               * @사용처 render() 내부 dataGrid()의 render 옵션.
               */
              
               render: (share) => share.name },
            { title: '권한', /**
               * @description 「권한」 열의 표시값 또는 DOM 요소를 만든다.
               * @사용처 render() 내부 dataGrid()의 render 옵션.
               */
              
               render: (share) => permissionLabel(share.permission) },
            { title: '만료일', /**
               * @description 「만료일」 열의 표시값 또는 DOM 요소를 만든다.
               * @사용처 render() 내부 dataGrid()의 render 옵션.
               */
              
               render: (share) => share.expires || '무기한' },
            {
              title: '해제',
              /**
               * @description 「해제」 열의 표시값 또는 DOM 요소를 만든다.
               * @사용처 render() 내부 dataGrid()의 render 옵션.
               */
              render: (share) =>
                actionButton(
                  '해제',
                  async () => {
                    await update(() => service.unshareDoc(current.id, share.userId))
                  },
                  { signal, className: 'text-button danger-link' },
                ),
            },
          ],
          current.shares,
          { emptyText: '공유 중인 사용자가 없습니다.' },
        ),
        element('form', { className: 'detail-form-grid', attrs: { novalidate: '' } }, [
          wrappedFormField('공유 대상', user),
          wrappedFormField('권한', permission),
          wrappedFormField('만료일(선택)', expires),
          element('div', { className: 'search-actions grid-full' }, [
            element('button', {
              className: 'button',
              text: '공유 추가',
              attrs: { type: 'submit' },
            }),
          ]),
        ]),
      )
      body.querySelector('form').addEventListener(
        'submit',
        async (event) => {
          event.preventDefault()
          await update(() =>
            service.shareDoc(current.id, {
              userId: user.value,
              permission: permission.value,
              expires: expires.value,
            }),
          )
        },
        { signal },
      )
    }
    // 공유 대상 목록은 사용자 디렉터리에서 받아 선택 목록에 채운다.
    service
      .listDocumentUsers()
      .then((users) => {
        if (disposed || currentModal !== modalVersion) return
        users.forEach((item) =>
          user.append(
            element('option', { text: `${item.name} (${item.dept})`, attrs: { value: item.id } }),
          ),
        )
      })
      .catch((error) => {
        if (!disposed) message.show(error.message, true)
      })
    modal.open(`공유 관리 - ${doc.name}`, body)
    render(doc)
  }

  /**
   * @description 선택 파일을 내려받고 중복 실행·실패 안내·임시 다운로드 자원을 관리한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  async function download(doc, button) {
    button.disabled = true
    try {
      const result = await service.downloadDoc(doc.id, doc.name)
      if (!disposed) downloadBlob(result.blob, result.filename)
    } catch (error) {
      if (!disposed) feedback.show(error.message, true)
    } finally {
      if (!disposed) button.disabled = false
    }
  }

  /**
   * @description 선택 문서의 다운로드 동작과 접근성 이름을 가진 버튼을 만든다.
   * @사용처 같은 파일의 render().
   */
  function downloadButton(doc) {
    const button = actionButton('다운로드', () => void download(doc, button), {
      signal,
      attrs: { 'aria-label': `${doc.name} 다운로드` },
    })
    return button
  }

  /**
   * @description 선택 문서의 교체 파일 입력 팝업을 열고 검증·교체 요청을 연결한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  function openReplace(doc, scope) {
    if (disposed || processing) return
    const currentModal = ++modalVersion
    const extension = doc.name.split('.').pop().toLowerCase()
    const replacement = inputControl('file', {
      id: 'doc-replacement',
      className: 'form-control',
      attrs: { accept: `.${extension}` },
    })
    const message = createFeedback()
    const form = element('form', { className: 'modal-form' }, [
      message.node,
      wrappedFormField('교체할 파일', replacement, {
        hint: '문서의 이름과 확장자는 유지하고 파일 내용을 교체합니다. 최대 10MB',
      }),
      element('button', { className: 'button', text: '파일 변경', attrs: { type: 'submit' } }),
    ])
    form.addEventListener(
      'submit',
      async (event) => {
        event.preventDefault()
        const selected = replacement.files?.[0]
        if (!selected) return message.show('교체할 파일을 선택해 주세요.', true)
        if (selected.name.split('.').pop().toLowerCase() !== extension)
          return message.show('문서와 같은 확장자의 파일을 선택해 주세요.', true)
        const ok = await run(
          () => service.replaceDoc(doc.id, selected),
          '파일을 변경했습니다.',
          scope,
        )
        if (disposed || currentModal !== modalVersion) return
        if (ok) modal.close()
        else message.show(feedback.node.textContent, true)
      },
      { signal },
    )
    modal.open(`파일 변경 - ${doc.name}`, form)
  }

  /**
   * @description 본인 소유 문서 목록과 공유·파일 작업 동작을 표시한다.
   * @사용처 같은 파일의 load()에서 참조.
   */
  function renderMine(mine) {
    myBox.replaceChildren(
      dataGrid(
        [
          { title: '문서명', /**
             * @description 「문서명」 열의 표시값 또는 DOM 요소를 만든다.
             * @사용처 renderMine() 내부 dataGrid()의 render 옵션.
             */
            
             render: (doc) => doc.name },
          { title: '크기', /**
             * @description 「크기」 열의 표시값 또는 DOM 요소를 만든다.
             * @사용처 renderMine() 내부 dataGrid()의 render 옵션.
             */
            
             render: (doc) => formatFileSize(doc.size) },
          { title: '등록일', /**
             * @description 「등록일」 열의 표시값 또는 DOM 요소를 만든다.
             * @사용처 renderMine() 내부 dataGrid()의 render 옵션.
             */
            
             render: (doc) => String(doc.createdAt || '').slice(0, 10) },
          {
            title: '공유',
            /**
             * @description 「공유」 열의 표시값 또는 DOM 요소를 만든다.
             * @사용처 renderMine() 내부 dataGrid()의 render 옵션.
             */
            render: (doc) =>
              badge(`${doc.shares.length}명`, doc.shares.length ? '' : 'status-LEAVE'),
          },
          {
            title: '관리',
            /**
             * @description 「관리」 열의 표시값 또는 DOM 요소를 만든다.
             * @사용처 renderMine() 내부 dataGrid()의 render 옵션.
             */
            render: (doc) =>
              element('span', { className: 'toolbar-group' }, [
                downloadButton(doc),
                actionButton('파일 변경', () => openReplace(doc, 'mine'), {
                  signal,
                  attrs: { 'aria-label': `${doc.name} 파일 변경` },
                }),
                actionButton('공유 관리', () => openShare(doc), {
                  signal,
                  attrs: { 'aria-label': `${doc.name} 공유 관리` },
                }),
                actionButton(
                  '삭제',
                  () => {
                    if (processing) return
                    if (
                      globalThis.confirm(
                        `"${doc.name}" 문서를 삭제하시겠습니까? 공유도 함께 해제됩니다.`,
                      )
                    )
                      void run(() => service.removeDoc(doc.id), '삭제했습니다.')
                  },
                  {
                    signal,
                    className: 'text-button danger-link',
                    attrs: { 'aria-label': `${doc.name} 삭제` },
                  },
                ),
              ]),
          },
        ],
        mine,
        { emptyText: '등록한 문서가 없습니다.' },
      ),
    )
  }

  /**
   * @description 공유받은 문서 목록과 허용된 파일 작업을 표시한다.
   * @사용처 같은 파일의 load()에서 참조.
   */
  function renderShared(shared) {
    sharedBox.replaceChildren(
      dataGrid(
        [
          { title: '문서명', /**
             * @description 「문서명」 열의 표시값 또는 DOM 요소를 만든다.
             * @사용처 renderShared() 내부 dataGrid()의 render 옵션.
             */
            
             render: (doc) => doc.name },
          { title: '공유자', /**
             * @description 「공유자」 열의 표시값 또는 DOM 요소를 만든다.
             * @사용처 renderShared() 내부 dataGrid()의 render 옵션.
             */
            
             render: (doc) => doc.owner },
          { title: '권한', /**
             * @description 「권한」 열의 표시값 또는 DOM 요소를 만든다.
             * @사용처 renderShared() 내부 dataGrid()의 render 옵션.
             */
            
             render: (doc) => permissionLabel(doc.permission) },
          { title: '크기', /**
             * @description 「크기」 열의 표시값 또는 DOM 요소를 만든다.
             * @사용처 renderShared() 내부 dataGrid()의 render 옵션.
             */
            
             render: (doc) => formatFileSize(doc.size) },
          { title: '만료일', /**
             * @description 「만료일」 열의 표시값 또는 DOM 요소를 만든다.
             * @사용처 renderShared() 내부 dataGrid()의 render 옵션.
             */
            
             render: (doc) => doc.expires || '무기한' },
          {
            title: '이용',
            /**
             * @description 「이용」 열의 표시값 또는 DOM 요소를 만든다.
             * @사용처 renderShared() 내부 dataGrid()의 render 옵션.
             */
            render: (doc) =>
              element('span', { className: 'toolbar-group' }, [
                downloadButton(doc),
                ...(doc.permission === 'EDIT'
                  ? [
                      actionButton('파일 변경', () => openReplace(doc, 'shared'), {
                        signal,
                        attrs: { 'aria-label': `${doc.name} 파일 변경` },
                      }),
                    ]
                  : []),
              ]),
          },
        ],
        shared,
        { emptyText: '공유받은 문서가 없습니다.' },
      ),
    )
  }

  // 한 목록의 준비·실패 상태가 다른 목록의 정상 결과를 가리지 않도록 따로 반영한다.
  async function load() {
    if (disposed) return false
    const current = ++generation
    state.mine = 'loading'
    state.shared = 'loading'
    feedback.show('')
    setEditable()
    const sections = [
      {
        key: 'mine',
        box: myBox,
        title: '내 문서',
        /**
         * @description 현재 검색 조건이나 문서 구분에 해당하는 조회를 실행한다.
         * @사용처 load() 내부 sections.query 호출부.
         */
        query: () => service.listMyDocs(),
        render: renderMine,
      },
      {
        key: 'shared',
        box: sharedBox,
        title: '공유받은 문서',
        /**
         * @description 현재 검색 조건이나 문서 구분에 해당하는 조회를 실행한다.
         * @사용처 load() 내부 sections.query 호출부.
         */
        query: () => service.listSharedDocs(),
        render: renderShared,
      },
    ]
    const tasks = sections.map(async ({ key, box, title, query, render }) => {
      box.setAttribute('aria-busy', 'true')
      box.replaceChildren(
        element('p', {
          className: 'muted',
          text: `${title}를 확인하고 있습니다.`,
          attrs: { role: 'status' },
        }),
      )
      try {
        const rows = await query()
        if (disposed || current !== generation) return
        state[key] = 'ready'
        render(rows)
      } catch (error) {
        if (disposed || current !== generation) return
        const unavailable = error.message === NOT_CONNECTED
        state[key] = unavailable ? 'unavailable' : 'error'
        box.replaceChildren(
          element('p', {
            className: 'muted',
            text: unavailable
              ? key === 'mine'
                ? '문서 보관 기능을 준비하고 있습니다. 등록·공유 기능은 준비가 완료되면 이용할 수 있습니다.'
                : '공유 문서 조회 기능을 준비하고 있습니다.'
              : `${title} 목록을 불러오지 못했습니다. 다시 조회해 주세요.`,
            attrs: { role: unavailable ? 'status' : 'alert' },
          }),
        )
      } finally {
        if (!disposed && current === generation) {
          box.removeAttribute('aria-busy')
          setEditable()
        }
      }
    })
    await Promise.allSettled(tasks)
    if (disposed || current !== generation) return false
    if (state.mine === 'unavailable' || state.shared === 'unavailable') {
      feedback.show(
        '문서 보관·공유 기능을 준비하고 있습니다. 확인 가능한 목록은 계속 이용할 수 있습니다.',
      )
    }
    return state.mine === 'ready' && state.shared === 'ready'
  }

  uploadForm.addEventListener(
    'submit',
    async (event) => {
      event.preventDefault()
      if (processing || state.mine !== 'ready') return
      const selected = file.files?.[0]
      if (!selected) return feedback.show('등록할 파일을 선택해 주세요.', true)
      const ok = await run(() => service.addDoc(selected), '문서를 등록했습니다.')
      if (ok) file.value = ''
    },
    { signal },
  )

  void load()
  return () => {
    parentSignal?.removeEventListener('abort', dispose)
    dispose()
  }
}

/*
 * [코드 리뷰]
 * - 기능: 내 문서 등록·삭제·공유와 공유받은 문서 조회. 흐름: 파일 선택 → 확장자·크기 검증 → 등록 → 공유 모달.
 * - 연계: File은 FormData로 전송하고 다운로드는 Blob으로 받는다. 공유 권한·소유자 검증은 서버 책임이다.
 * [초보자 핵심 개념]
 * 1) 화면의 확장자·크기 검사는 입력 안내이며 서버의 파일 검증을 대체하지 않는다.
 * 2) 공유 만료일은 선택 항목이며 빈 값은 null로 전달한다.
 */
