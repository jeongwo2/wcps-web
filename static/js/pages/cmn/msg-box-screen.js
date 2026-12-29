/**
 * @fileName msg-box-screen.js
 * @description 받은 알림을 조회·읽음 처리·삭제하고 유형별 수신 채널을 설정한다.
 * @see 소통·알림 > 알림함 수신 설정 (CMN_MSG_BOX)
 * @중요기능 유형·미읽음 필터, 선택 읽음·삭제, 전체 읽음, 수신 채널 저장
 * @dependencies ../../features/portal/portal-service.js, ../../common/dom.js
 *               ../../components/form/button.js, ../../components/form/form-field.js
 *               ../../components/kit/screen-kit.js
 * @연계API GET·POST·PUT /api/portal/messages (목록·읽음·삭제·수신 설정). 미리보기는 메모리 서비스
 * @history 2026.11.14 화면 신규 구현
 * @history 2026.12.23 운영 API(portal/messages) 연결, 수신 설정 유형을 서버 설정 코드와 일치
 */
import { MESSAGE_CHANNELS, MESSAGE_TYPES, createPortalService } from '../../features/portal/portal-service.js'
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { inputControl, selectControl, withAllOption, wrappedFormField } from '../../components/form/form-field.js'
import { badge, createFeedback, dataGrid, pageHeader } from '../../components/kit/screen-kit.js'

/**
 * @name mount
 * @param {Object} options - 컨테이너, 미리보기 여부, 취소 신호와 라우트
 * @returns {Function} 화면 종료 시 사용하는 정리 함수
 */
export function mount({ container, preview, signal, route, request, settingsOnly = false }) {
  const service = createPortalService({ preview, request, signal })
  const feedback = createFeedback()
  const state = { rows: [], selected: new Set() }
  let disposed = false
  let loadVersion = 0

  const type = selectControl('msg-type', withAllOption(MESSAGE_TYPES))
  const unread = inputControl('checkbox', { id: 'msg-unread', label: '읽지 않은 알림만' })
  /**
   * @description 업무 유형 코드에 대응하는 표시 명칭을 반환한다.
   * @사용처 같은 파일의 render().
   */
  const typeLabel = (value) => MESSAGE_TYPES.find((item) => item.value === value)?.label || value
  const listBox = element('div')
  const settingsBox = element('div')
  const detailBox = element('div', { className: 'notification-detail', text: '알림을 선택하면 상세 내용을 확인할 수 있습니다.' })
  const keyword = inputControl('search', { id: 'msg-keyword', label: '알림 검색어' })
  keyword.placeholder = '알림 제목, 내용 검색'
  const settingsDialog = element('dialog', { className: 'notification-settings', attrs: { 'aria-label': '알림 수신 설정' } })
  const tabs = element('div', { className: 'notification-tabs', attrs: { role: 'group', 'aria-label': '알림 분류' } })
  ;withAllOption(MESSAGE_TYPES).forEach((item) => {
    const tab = actionButton(item.label, () => {
      type.value = item.value
      tabs.querySelectorAll('button').forEach((button) => button.setAttribute('aria-pressed', String(button === tab)))
      void load()
    }, { signal, className: 'button button-secondary' })
    tab.setAttribute('aria-pressed', String(item.value === ''))
    tabs.append(tab)
  })
  unread.addEventListener('change', () => void load(), { signal })
  const count = element('span', { className: 'muted', attrs: { 'aria-live': 'polite' } })

  const filter = element('div', { className: 'toolbar-group' }, [
    wrappedFormField('검색어', keyword),
    element('label', { className: 'selection-label' }, [unread, element('span', { text: ' 읽지 않은 알림만' })]),
    actionButton('조회', () => void load(), { signal, className: 'button' }),
  ])
  const toolbar = element('div', { className: 'toolbar-group section-gap' }, [
    actionButton('선택 읽음', () => void run(() => service.markRead([...state.selected]), '읽음 처리했습니다.'), { signal, className: 'button button-secondary' }),
    actionButton('전체 읽음', () => void run(() => service.markRead(state.rows.map((row) => row.id)), '모두 읽음 처리했습니다.', false), { signal, className: 'button button-secondary' }),
    actionButton('선택 삭제', () => {
      if (globalThis.confirm('선택한 알림을 삭제하시겠습니까?')) void run(() => service.removeMessages([...state.selected]), '삭제했습니다.')
    }, { signal, className: 'button button-secondary' }),
  ])

  settingsDialog.append(element('h2', { text: '알림 수신 설정' }), settingsBox,
    actionButton('닫기', () => settingsDialog.close(), { signal, className: 'button button-secondary' }))
  container.append(element('div', { className: 'portal-page notification-page' }, [
    ...pageHeader(route, '결재·게시판·일정·시스템에서 도착한 알림을 확인하고 관리합니다.', preview),
    feedback.node,
    ...(!settingsOnly ? [
      element('section', { className: 'panel notification-tabbar' }, [tabs,
        actionButton('⚙ 수신 설정', () => settingsDialog.showModal(), { signal, className: 'button button-secondary' })]),
      element('section', { className: 'panel' }, [filter]),
      element('div', { className: 'notification-split' }, [
        element('section', { className: 'panel' }, [element('div', { className: 'panel-heading' }, [element('h2', { text: '수신 알림 목록' }), count]), toolbar, listBox]),
        element('section', { className: 'panel' }, [element('h2', { text: '알림 상세 내용' }), detailBox]),
      ]),
      settingsDialog,
    ] : [element('section', { className: 'panel' }, [element('h2', { text: '수신 설정' }), settingsBox])]),
  ]))

  /**
   * @description 현재 조회 결과와 선택·페이지 상태를 목록 영역에 반영한다.
   * @사용처 같은 파일의 load().
   */
  function renderList() {
    count.textContent = `전체 ${state.rows.length}건`
    listBox.replaceChildren(dataGrid([
      { title: '선택', /**
         * @description 「선택」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderList() 내부 dataGrid()의 render 옵션.
         */
        
         render: (row) => {
        const check = inputControl('checkbox', { label: `${row.title} 선택` })
        check.checked = state.selected.has(row.id)
        check.addEventListener('change', () => { if (check.checked) state.selected.add(row.id); else state.selected.delete(row.id) }, { signal })
        return check
      } },
      { title: '상태', /**
         * @description 「상태」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderList() 내부 dataGrid()의 render 옵션.
         */
        
         render: (row) => badge(row.read ? '읽음' : '새 알림', row.read ? 'status-LEAVE' : 'is-important') },
      { title: '유형', /**
         * @description 「유형」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderList() 내부 dataGrid()의 render 옵션.
         */
        
         render: (row) => typeLabel(row.type) },
      { title: '내용', /**
         * @description 「내용」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderList() 내부 dataGrid()의 render 옵션.
         */
        
         render: (row) => actionButton(row.title, async () => {
          detailBox.replaceChildren(element('h3', { text: row.title }),
            element('p', { text: `${typeLabel(row.type)} · ${row.at || ''}` }),
            element('p', { text: row.body || '상세 내용이 없습니다.' }))
          if (!row.read) {
            try { await service.markRead([row.id]); if (!disposed) await load() }
            catch (error) { if (!disposed) feedback.show(error.message, true) }
          }
        }, { signal, className: row.read ? 'text-button' : 'text-button portal-unread' }) },
      { title: '수신 일시', /**
         * @description 「수신 일시」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderList() 내부 dataGrid()의 render 옵션.
         */
        
         render: (row) => row.at },
    ], state.rows, { emptyText: '받은 알림이 없습니다.' }))
  }

  /**
   * @description 알림 수신 설정을 조회하고 종류·채널별 설정 컨트롤을 표시한다.
   * @사용처 같은 파일의 mount().
   */
  async function renderSettings() {
    try {
      const settings = await service.getSettings()
      if (disposed) return
      const checks = new Map()
      const rows = MESSAGE_TYPES.filter((item) => item.configurable !== false).map(({ value, label }) => ({ value, label }))
      const grid = dataGrid([
        { title: '알림 유형', /**
           * @description 「알림 유형」 열의 표시값 또는 DOM 요소를 만든다.
           * @사용처 renderSettings() 내부 dataGrid()의 render 옵션.
           */
          
           render: (row) => row.label },
        ...MESSAGE_CHANNELS.map((channel) => ({ title: channel.label, /**
           * @description 목록의 표시값 또는 DOM 요소를 만든다.
           * @사용처 renderSettings() 내부 MESSAGE_CHANNELS.map()의 render 옵션.
           */
          
           render: (row) => {
          const check = inputControl('checkbox', { label: `${row.label} ${channel.label} 수신` })
          check.checked = settings[row.value]?.[channel.value] === true
          checks.set(`${row.value}:${channel.value}`, check)
          return check
        } })),
      ], rows)
      settingsBox.replaceChildren(grid, element('div', { className: 'search-actions' }, [
        actionButton('설정 저장', async () => {
          const next = {}
          MESSAGE_TYPES.filter((item) => item.configurable !== false).forEach(({ value }) => {
            next[value] = {}
            MESSAGE_CHANNELS.forEach((channel) => { next[value][channel.value] = checks.get(`${value}:${channel.value}`).checked })
          })
          try {
            await service.saveSettings(next)
            if (!disposed) feedback.show('수신 설정을 저장했습니다.')
          } catch (error) {
            if (!disposed) feedback.show(error.message, true)
          }
        }, { signal, className: 'button' }),
      ]))
    } catch (error) {
      if (!disposed) settingsBox.replaceChildren(element('p', { className: 'muted', text: error.message }))
    }
  }

  /**
   * @description 업무 작업을 실행한 뒤 목록과 처리 결과 안내를 갱신한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  async function run(task, message, requireSelection = true) {
    if (requireSelection && !state.selected.size) return feedback.show('알림을 선택해 주세요.', true)
    try {
      await task()
      if (disposed) return
      state.selected.clear()
      await load()
      feedback.show(message)
    } catch (error) {
      if (!disposed) feedback.show(error.message, true)
    }
  }

  /**
   * @description 현재 조회 조건으로 데이터를 읽고 목록·상세·오류 상태를 갱신한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, run(), mount().
   */
  async function load() {
    const current = ++loadVersion
    try {
      const rows = await service.listMessages({ type: type.value, unreadOnly: unread.checked })
      if (disposed || signal?.aborted || current !== loadVersion) return
      const query = keyword.value.trim().toLocaleLowerCase('ko-KR')
      state.rows = rows.filter((row) => `${row.title || ''} ${row.body || ''}`.toLocaleLowerCase('ko-KR').includes(query))
      state.selected = new Set([...state.selected].filter((id) => rows.some((row) => row.id === id)))
      feedback.show('')
    } catch (error) {
      if (disposed || signal?.aborted || current !== loadVersion) return
      state.rows = []
      feedback.show(error.message, true)
      count.textContent = ''
      listBox.replaceChildren()
      return
    }
    renderList()
  }

  if (!settingsOnly) void load()
  void renderSettings()
  return () => { disposed = true; loadVersion++ }
}

/*
 * [코드 리뷰]
 * - 기능: 알림 목록·읽음·삭제와 수신 설정. 흐름: 필터 → listMessages → 선택 처리 → 설정 저장.
 * - 개선점: 수신 설정은 서버에 사용자별로 저장해야 한다. TODO:[개선안] 읽음 처리 일괄 API
 * [초보자 핵심 개념]
 * 1) 선택 상태는 Set 에 보관해 목록을 다시 그려도 유지한다.
 * 2) 필수 선택이 필요한 동작과 아닌 동작(전체 읽음)을 매개변수로 구분한다.
 */
