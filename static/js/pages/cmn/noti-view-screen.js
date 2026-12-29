/**
 * @fileName noti-view-screen.js
 * @description 공지사항을 분류·키워드로 검색하고 상세 내용을 조회한다.
 * @see 소통·알림 > 공지사항 (CMN_NOTI_VIEW)
 * @중요기능 중요 공지 강조, 분류·제목 검색, 서버 페이징, 시맨틱 상세·초점 복귀
 * @dependencies ../../features/portal/portal-service.js, ../../common/dom.js
 *               ../../common/format.js, ../../components/form/button.js, ../../components/form/form-field.js
 *               ../../components/kit/screen-kit.js, ../../common/date.js
 * @연계API GET portal/notices (게시 공지 목록), GET portal/notices/{id} (상세, 조회수 +1); 미리보기는 메모리 데이터
 * @history 2026.11.14 화면 신규 구현
 * @history 2026.11.18 사용자용 공지 조회 API 연결
 * @history 2026.11.18 HTML5 시맨틱 게시판, 반응형 화면과 요청 순서·생명주기 처리
 */
import { NOTICE_CATEGORIES, createPortalService } from '../../features/portal/portal-service.js'
import { element } from '../../common/dom.js'
import { formatNumber } from '../../common/format.js'
import { hangulKeyboardSuggestion } from '../../common/hangul-keyboard.js'
import { actionButton } from '../../components/form/button.js'
import { inputControl, selectControl, withAllOption, wrappedFormField } from '../../components/form/form-field.js'
import { badge, createFeedback, dataGrid, PAGE_SIZE_OPTIONS, renderPagination } from '../../components/kit/screen-kit.js'
import { formatDate } from '../../common/date.js'
import { createModal } from '../../components/ui/modal.js'
import { getSession } from '../../core/auth/session.js'
import { env } from '../../config/env.js'
import { pagePaths } from '../../config/page-paths.js'
import { bindBoardTabs, boardLocation, selectBoardTab } from './board-location.js'
import { boardAttachments } from './board-attachments.js'

const defaults = { category: '', keyword: '', scope: 'ALL', searchType: 'titleBody', sort: 'latest', from: '', to: '', deptId: '', page: 1, size: 20, notice_id: 0 }

function normalizeDate(value) {
  const text = value.trim().replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return ''
  const parsed = new Date(`${text}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(text) ? text : ''
}

/**
 * @name mount
 * @param {Object} options - 컨테이너, 미리보기 여부, 취소 신호와 라우트
 * @returns {Function} 화면 종료 시 사용하는 정리 함수
 */
export function mount({ container, preview, signal, request }) {
  const lifecycle = new AbortController()
  const service = createPortalService({ preview, request, signal: lifecycle.signal })
  const feedback = createFeedback()
  const modal = createModal()
  const location = boardLocation(defaults)
  const state = { ...defaults, rows: [], pinned: [], total: 0, totalPages: 0, selectedId: null, separatePinned: true }
  let listScroll = 0
  let returnId = null
  let localDetail = false
  let pinnedExpanded = true
  let disposed = false
  let listGeneration = 0
  let detailGeneration = 0
  /**
   * @description 화면의 공통 버튼 스타일과 수명에 맞는 동작을 연결한 버튼을 만든다.
   * @사용처 같은 파일의 mount(), render(), open().
   */
  const button = (text, action, options = {}) =>
    actionButton(text, action, { signal: lifecycle.signal, className: 'button button-secondary', ...options })
  const keyword = inputControl('search', {
    id: 'noti-keyword', className: 'form-control',
    attrs: { name: 'title', maxlength: '100', placeholder: '공지 제목이나 내용을 입력해 주세요', enterkeyhint: 'search' },
  })
  const category = selectControl('notice-category', withAllOption(NOTICE_CATEGORIES.map((value) => ({ value, label: value }))))
  const department = selectControl('notice-department', [{ value: '', label: '내 부서 전체' }])
  const departmentField = wrappedFormField('대상 부서', department)
  departmentField.hidden = true
  const dateInput = (id) => inputControl('text', {
    id, className: 'form-control', attrs: { inputmode: 'numeric', maxlength: '10', placeholder: 'YYYY-MM-DD' },
  })
  const from = dateInput('notice-from')
  const to = dateInput('notice-to')
  for (const control of [from, to]) control.addEventListener('blur', () => {
    const date = normalizeDate(control.value)
    if (date) control.value = date
  }, { signal: lifecycle.signal })
  const scopes = element('div', { className: 'notice-board__scopes', attrs: { role: 'tablist', 'aria-label': '공지 범위' } })
  const searchType = selectControl('notice-search-type', [
    { value: 'titleBody', label: '제목+내용' },
    { value: 'title', label: '제목' },
    { value: 'dept', label: '작성부서' },
  ], { value: 'titleBody' })
  const sort = selectControl('notice-sort', [
    { value: 'latest', label: '등록일 최신순' },
    { value: 'views', label: '조회순' },
  ], { value: 'latest' })
  const searchForm = element('form', {
    className: 'notice-board__search', attrs: { 'aria-label': '공지사항 검색' },
  }, [
    scopes,
    element('div', { className: 'notice-board-search-grid' }, [
      wrappedFormField('공지 구분', category),
      wrappedFormField('검색 구분', searchType),
      wrappedFormField('검색어', keyword),
      wrappedFormField('정렬', sort),
      element('div', { className: 'search-actions notice-board__search-actions' }, [
        button('초기화', () => {
          keyword.value = ''
          category.value = ''
          searchType.value = 'titleBody'
          sort.value = 'latest'
          from.value = to.value = department.value = ''
          Object.assign(state, { ...defaults, size: state.size })
          departmentField.hidden = true
          selectBoardTab(scopes, scopes.querySelector('[data-scope="ALL"]'))
          void load()
        }, { className: 'button button-secondary' }),
        element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } }),
      ]),
    ]),
    element('div', { className: 'notice-board__date-fields' }, [
      wrappedFormField('게시 시작일', from), wrappedFormField('게시 종료일', to), departmentField,
    ]),
  ])
  const count = element('p', { className: 'notice-board__count', attrs: { role: 'status' }, text: '공지를 확인하고 있습니다.' })
  const suggestionBox = element('div', { className: 'toolbar-group', attrs: { 'aria-live': 'polite', hidden: '' } })
  const listBox = element('div', { className: 'notice-board__list', attrs: { 'aria-busy': 'true' } })
  const footer = element('footer', { className: 'list-footer' })
  const listHeading = element('h2', { className: 'notice-board__visually-hidden', text: '공지 목록', attrs: { id: 'notice-list-heading', tabindex: '-1' } })
  const detailBox = element('article', {
    className: 'panel notice-board__detail', attrs: { hidden: '', 'aria-label': '공지 상세', 'aria-busy': 'false' },
  })
  const roles = getSession().user?.roles || []
  const canRegister = roles.some((role) => typeof role === 'string' && ['SYS_ADMIN', 'ADM_BOARD'].includes(role.toUpperCase().replace(/^ROLE_/, '')))
  const registerButton = button('공지 등록', () => {
    window.location.assign(`${env.basePath}${pagePaths.CSM_NOTI_MGT.replace(/^\//, '')}`)
  }, {
    className: 'button',
  })
  const board = element('section', { className: 'panel notice-board__board', attrs: { 'aria-labelledby': 'notice-list-heading' } }, [
    element('header', { className: 'notice-board__list-header' }, [element('div', {}, [listHeading, count]), ...(canRegister ? [registerButton] : [])]),
    element('div', { className: 'notice-board__toolbar' }, [
      element('span', { className: 'notice-board__legend', text: '굵은 제목은 아직 읽지 않은 공지입니다.' }),
    ]),
    listBox, footer,
  ])
  const page = element('div', { className: 'portal-page notice-board' }, [
    element('h1', { text: '공지사항' }),
    searchForm,
    suggestionBox,
    feedback.node,
    board,
    detailBox,
    modal.element,
  ])
  container.append(page)

  /**
   * @description 서버 날짜를 화면 표시 문자열 또는 시맨틱 time 요소로 변환한다.
   * @사용처 같은 파일의 render(), open().
   */
  const date = (value) => value
    ? element('time', { text: formatDate(value, 'YYYY.MM.DD'), attrs: { datetime: value } })
    : element('span', { text: '등록일 미표시' })

  /**
   * @description 현재 조회 결과와 선택·페이지 상태를 목록 영역에 반영한다.
   * @사용처 같은 파일의 closeDetail(), open(), load().
   */
  function renderList() {
    const rows = state.rows
    const titleButton = (row) => button(row.title, () => void open(row.id), {
      className: `notice-board__title${row.read === true ? ' notice-board__title--read' : ''}`,
      attrs: { 'data-notice-id': row.id, 'aria-controls': 'notice-detail-content' },
    })
    const pinned = state.pinned.length ? state.pinned : rows.filter((row) => row.pinned)
    const normal = rows.filter((row) => !row.pinned)
    const pinnedList = element('ul', {
      className: 'notice-board__pinned-list',
      attrs: { id: 'notice-pinned-list', hidden: pinnedExpanded ? undefined : '' },
    }, pinned.map((row) => element('li', {}, [
      badge(row.category === '긴급' ? '긴급' : '필독', row.category === '긴급' ? 'is-important' : 'is-complete'),
      titleButton(row),
    ])))
    const togglePinned = button(pinnedExpanded ? '접기' : '펴기', () => {
      pinnedExpanded = !pinnedExpanded
      pinnedList.hidden = !pinnedExpanded
      togglePinned.textContent = pinnedExpanded ? '접기' : '펴기'
      togglePinned.setAttribute('aria-expanded', String(pinnedExpanded))
    }, {
      className: 'button button-secondary',
      attrs: { 'aria-expanded': String(pinnedExpanded), 'aria-controls': pinnedList.id },
    })
    const table = dataGrid([
      { title: '번호', className: 'notice-board__number', /**
         * @description 「번호」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderList() 내부 dataGrid()의 render 옵션.
         */
        
         render: (row) => row.pinned
        ? badge('📌 필독', 'is-important')
        : String(state.total - (state.page - 1) * state.size - state.rows.indexOf(row)) },
      { title: '구분', /**
         * @description 「분류」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderList() 내부 dataGrid()의 render 옵션.
         */
        
         render: (row) => row.category },
      { title: '공지 제목', className: 'notice-board__title-cell', /**
         * @description 「제목」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderList() 내부 dataGrid()의 render 옵션.
         */
        
         render: titleButton },
      { title: '작성부서', render: (row) => row.department || '—' },
      { title: '등록일', /**
         * @description 「등록일」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderList() 내부 dataGrid()의 render 옵션.
         */
        
         render: (row) => date(row.createdAt) },
      { title: '첨부', render: (row) => row.fileCount ? button(`첨부 ${row.fileCount}개`, () => void open(row.id), { className: 'text-button' }) : '—' },
      { title: '조회수', /**
         * @description 「조회수」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderList() 내부 dataGrid()의 render 옵션.
         */
        
         render: (row) => formatNumber(row.views) },
    ], normal, {
      caption: '공지사항 목록',
      emptyText: state.keyword || state.category ? '검색 결과가 없습니다. 검색어 또는 분류를 바꿔 주세요.' : '등록된 공지가 없습니다.',
      /**
       * @description 목록의 선택 상태를 연결할 행 식별자를 반환한다.
       * @사용처 renderList() 내부 dataGrid()의 rowKey 옵션.
       */
      rowKey: (row) => row.id, selectedKey: state.selectedId,
    })
    const pinnedBox = pinned.length
      ? element('section', { className: 'notice-board__pinned-section', attrs: { 'aria-label': '필독 공지' } }, [
        element('div', { className: 'notice-board__pinned-heading' }, [
          element('h3', { text: '필독 공지' }),
          element('div', { className: 'toolbar-group' }, [
            element('span', { className: 'muted', text: `${pinned.length}건 · 중요도 순` }),
            togglePinned,
          ]),
        ]),
        pinnedList,
      ])
      : null
    listBox.replaceChildren(...(pinnedBox ? [pinnedBox] : []), table)
    count.textContent = `목록 총 ${formatNumber(state.total)}건${state.keyword ? ` · “${state.keyword}” 검색 결과` : ''}`
    renderPagination(footer, { page: state.page, totalPages: state.totalPages, size: state.size }, (page) => {
      state.page = page
      void load(true)
    }, (size) => {
      state.size = size
      state.page = 1
      void load()
    }, lifecycle.signal, { className: 'pagination-footer list-footer', ariaLabel: '공지 목록 페이지' })
  }

  /**
   * @description 상세 요청을 무효화하고 현재 상세 영역을 닫는다.
   * @사용처 같은 파일의 open()에서 참조.
   */
  function closeDetail(fromHistory = false) {
    if (fromHistory !== true && localDetail) {
      window.history.back()
      return
    }
    ++detailGeneration
    localDetail = false
    state.notice_id = 0
    location.write(state)
    detailBox.hidden = true
    suggestionBox.hidden = !suggestionBox.childElementCount
    searchForm.hidden = false
    board.hidden = false
    const id = returnId ?? state.selectedId
    state.selectedId = null
    renderList()
    const target = [...listBox.querySelectorAll('[data-notice-id]')].find((node) => node.dataset.noticeId === String(id))
    const focusTarget = target || listHeading
    focusTarget.focus({ preventScroll: true })
    window.scrollTo({ top: listScroll, behavior: 'instant' })
    if (state.scope === 'UNREAD') void load()
  }

  /**
   * @description 선택 항목의 내용을 읽어 상세 영역 또는 대화상자를 연다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  async function open(id, fromHistory = false) {
    if (!state.selectedId && !fromHistory) {
      listScroll = window.scrollY
      returnId = id
      localDetail = true
      state.notice_id = id
      location.write(state, true)
    } else if (!fromHistory) {
      state.notice_id = id
      location.write(state)
    }
    const current = ++detailGeneration
    state.selectedId = id
    detailBox.hidden = false
    searchForm.hidden = true
    board.hidden = true
    suggestionBox.hidden = true
    detailBox.setAttribute('aria-busy', 'true')
    detailBox.replaceChildren(element('p', { text: '공지 내용을 불러오고 있습니다.', attrs: { role: 'status' } }), button('목록으로', closeDetail))
    try {
      const notice = await service.getNotice(id, state)
      if (disposed || current !== detailGeneration) return
      const heading = element('h2', { text: notice.title, attrs: { tabindex: '-1' } })
      detailBox.replaceChildren(
        element('header', { className: 'notice-board__detail-header' }, [
          element('div', { className: 'notice-board__detail-badges' }, [
            ...(notice.pinned ? [badge('필독', 'is-important')] : []), badge(notice.category),
          ]),
          heading,
          element('p', { className: 'notice-board__meta' }, [
            ...(notice.department || notice.author ? [element('span', { text: [notice.department, notice.author].filter(Boolean).join(' / ') })] : []),
            element('span', { text: '등록일:' }), date(notice.createdAt), element('span', { text: `조회수 ${formatNumber(notice.views)}` }),
          ]),
        ]),
        element('section', { className: 'notice-board__content' }, [
          element('h3', { text: '공지 본문' }),
          element('div', { className: 'portal-body notice-board__body', text: notice.body }),
          boardAttachments(notice.files || [], {
            service, modal, feedback, signal: lifecycle.signal,
            archive: preview ? undefined : () => service.downloadNoticeArchive(id),
          }),
        ]),
        element('nav', { className: 'notice-board__neighbors', attrs: { 'aria-label': '이전글과 다음글' } }, [
          ...[-1, 1].map((offset) => {
            const rows = [...state.pinned, ...state.rows]
            const index = rows.findIndex((row) => row.id === id)
            const adjacent = offset < 0 ? notice.prevNotice : notice.nextNotice
            const neighbor = adjacent || (index >= 0 ? rows[index + offset] : null)
            return element('div', {}, [element('strong', { text: offset < 0 ? '이전글' : '다음글' }),
              neighbor ? button(neighbor.title, () => void open(neighbor.noticeId ?? neighbor.id), { className: 'notice-board__title' }) : element('span', { text: offset < 0 ? '이전 공지가 없습니다.' : '다음 공지가 없습니다.' })])
          }),
        ]),
        element('footer', { className: 'search-actions' }, [
          button('링크 복사', async () => {
            try {
              const url = new URL(window.location.pathname, window.location.origin)
              url.searchParams.set('notice_id', String(id))
              if (preview && new URLSearchParams(window.location.search).has('preview')) url.searchParams.set('preview', new URLSearchParams(window.location.search).get('preview'))
              await window.navigator.clipboard.writeText(url.href)
              feedback.show('공지 링크를 복사했습니다.')
            } catch {
              feedback.show('링크를 복사하지 못했습니다. 주소 표시줄에서 링크를 복사해 주세요.', true)
            }
          }),
          button('인쇄', () => window.print()),
          button('목록으로', closeDetail),
        ]),
      )
      const markRead = (row) => row.id === id ? { ...row, views: notice.views, read: true } : row
      state.rows = state.rows.map(markRead)
      state.pinned = state.pinned.map(markRead)
      const nextUnread = state.pinned.find((row) => !row.read)
      if (notice.pinned && nextUnread) detailBox.querySelector('footer').prepend(
        button('다음 안 읽은 필독 공지', () => void open(nextUnread.id)),
      )
      renderList()
      feedback.show('')
      heading.focus({ preventScroll: true })
      detailBox.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    } catch {
      if (disposed || current !== detailGeneration) return
      detailBox.replaceChildren(
        element('p', { text: '공지를 확인하지 못했습니다. 게시가 중지되었거나 일시적인 오류일 수 있습니다.', attrs: { role: 'alert' } }),
        button('상세 다시 조회', () => void open(id, true)),
        button('목록으로', closeDetail),
      )
    } finally {
      if (!disposed && current === detailGeneration) detailBox.setAttribute('aria-busy', 'false')
    }
  }

  /**
   * @description 현재 조회 조건으로 데이터를 읽고 목록·상세·오류 상태를 갱신한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, mount().
   */
  async function load(focusList = false, detailId = 0) {
    const current = ++listGeneration
    ++detailGeneration
    detailBox.hidden = true
    searchForm.hidden = false
    board.hidden = false
    suggestionBox.hidden = true
    state.selectedId = null
    state.notice_id = detailId
    location.write(state)
    listBox.setAttribute('aria-busy', 'true')
    listBox.replaceChildren(element('p', { className: 'notice-board__placeholder', text: '공지사항을 불러오고 있습니다.' }))
    footer.replaceChildren()
    count.textContent = '공지를 확인하고 있습니다.'
    feedback.show('')
    suggestionBox.replaceChildren()
    try {
      const filters = { ...state }
      const summaryRequest = service.noticeSummary(filters).catch(() => null)
      const result = await service.listNoticePage(filters)
      if (disposed || current !== listGeneration) return
      if (result.page > Math.max(1, result.totalPages)) {
        state.page = Math.max(1, result.totalPages)
        void load(focusList, detailId)
        return
      }
      Object.assign(state, { rows: result.content, pinned: result.pinned || [], page: result.page, total: result.totalCount, totalPages: result.totalPages })
      renderList()
      const suggestion = !state.total && !state.pinned.length && hangulKeyboardSuggestion(state.keyword)
      if (suggestion) {
        suggestionBox.hidden = Boolean(detailId)
        suggestionBox.append(element('span', { text: '한글 검색어로 다시 찾아보세요.' }), button(`“${suggestion}” 검색`, () => {
          keyword.value = suggestion
          searchForm.requestSubmit()
        }))
      }
      if (focusList) listHeading.focus()
      if (detailId) void open(detailId, true)
      const summary = await summaryRequest
      if (!summary || disposed || current !== listGeneration) return
      const totals = [summary.allCount, summary.companyCount, summary.myDeptCount, summary.unreadCount]
      for (const [index, tab] of [...scopes.children].entries()) {
        tab.querySelector('.notice-board__scope-count').textContent = Number.isInteger(totals[index]) ? ` ${formatNumber(totals[index])}건` : ''
      }
      const departments = summary.myDepts || []
      department.replaceChildren(element('option', { text: '내 부서 전체', attrs: { value: '' } }),
        ...departments.map((item) => element('option', { text: item.name, attrs: { value: item.deptId } })))
      department.value = state.deptId
      departmentField.hidden = state.scope !== 'MY_DEPT' || departments.length < 2
    } catch {
      if (disposed || current !== listGeneration) return
      state.rows = []
      state.pinned = []
      count.textContent = '조회 실패'
      feedback.show('공지사항을 불러오지 못했습니다. 잠시 후 다시 조회해 주세요.', true)
      listBox.replaceChildren(element('div', { className: 'notice-board__placeholder' }, [
        element('p', { text: '공지 목록을 확인할 수 없습니다.' }), button('다시 조회', () => void load(false, detailId)),
      ]))
      if (detailId) void open(detailId, true)
    } finally {
      if (!disposed && current === listGeneration) listBox.setAttribute('aria-busy', 'false')
    }
  }

  detailBox.id = 'notice-detail-content'
  const scopeItems = [
    ['ALL', '전체 공지'],
    ['ENTERPRISE', '전사 공지'],
    ['MY_DEPT', '내 부서 공지'],
    ['UNREAD', '안 읽은 공지'],
  ]
  scopes.replaceChildren(...scopeItems.map(([value, label], index) => {
    const tab = actionButton(label, () => {
      selectBoardTab(scopes, tab)
      state.scope = value
      if (value !== 'MY_DEPT') departmentField.hidden = true
      state.page = 1
      void load()
    }, { signal: lifecycle.signal, className: 'notice-board__scope-tab', attrs: { role: 'tab', 'aria-selected': String(index === 0), 'data-scope': value } })
    tab.append(element('span', { className: 'notice-board__scope-count', attrs: { 'aria-hidden': 'true' } }))
    return tab
  }))
  bindBoardTabs(scopes, lifecycle.signal)
  function restoreSearch() {
    Object.assign(state, location.read())
    category.value = state.category
    searchType.value = state.searchType
    sort.value = state.sort
    state.category = category.value
    state.searchType = searchType.value || defaults.searchType
    state.sort = sort.value || defaults.sort
    from.value = state.from = normalizeDate(state.from)
    to.value = state.to = normalizeDate(state.to)
    if (state.from && state.to && state.from > state.to) from.value = to.value = state.from = state.to = ''
    if (!/^[1-9]\d*$/.test(state.deptId)) state.deptId = ''
    state.keyword = state.keyword.trim().slice(0, 100)
    if (state.keyword.length === 1) state.keyword = ''
    if (!PAGE_SIZE_OPTIONS.includes(state.size)) state.size = defaults.size
    state.scope = scopeItems.some(([value]) => value === state.scope) ? state.scope : defaults.scope
    keyword.value = state.keyword
    searchType.value = state.searchType
    sort.value = state.sort
    selectBoardTab(scopes, [...scopes.children].find((tab) => tab.dataset.scope === state.scope))
  }
  window.addEventListener('popstate', () => {
    const { notice_id: id } = location.read()
    if (id) void open(id, true)
    else if (state.selectedId) closeDetail(true)
  }, { signal: lifecycle.signal })
  searchForm.addEventListener('submit', (event) => {
    event.preventDefault()
    const keywordValue = keyword.value.trim()
    if (keywordValue && keywordValue.length < 2) {
      feedback.show('검색어는 2자 이상 입력해 주세요.', true)
      keyword.focus()
      return
    }
    const start = normalizeDate(from.value)
    const end = normalizeDate(to.value)
    if ((from.value.trim() && !start) || (to.value.trim() && !end)) {
      feedback.show('날짜는 2026-12-29 또는 20261229 형식으로 입력해 주세요.', true)
      const invalid = from.value.trim() && !start ? from : to
      invalid.focus()
      return
    }
    if (start && end && start > end) {
      feedback.show('게시 종료일은 시작일과 같거나 이후여야 합니다.', true)
      to.focus()
      return
    }
    from.value = state.from = start
    to.value = state.to = end
    state.category = category.value
    state.keyword = keywordValue
    state.searchType = searchType.value
    state.sort = sort.value
    state.page = 1
    void load()
  }, { signal: lifecycle.signal })
  department.addEventListener('change', () => {
    state.deptId = department.value
    state.page = 1
    void load()
  }, { signal: lifecycle.signal })
  page.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !detailBox.hidden && !modal.element.open) closeDetail()
  }, { signal: lifecycle.signal })
  sort.addEventListener('change', () => {
    state.sort = sort.value
    state.page = 1
    void load()
  }, { signal: lifecycle.signal })
  /**
   * @description 현재 화면·위젯의 요청, 이벤트 또는 인스턴스를 정리한다.
   * @사용처 같은 파일의 mount().
   */
  const dispose = () => {
    disposed = true
    if (modal.element.open) modal.close()
    lifecycle.abort()
    signal?.removeEventListener('abort', dispose)
  }
  if (signal?.aborted) dispose()
  else {
    signal?.addEventListener('abort', dispose, { once: true })
    restoreSearch()
    void load(false, state.notice_id)
  }
  return dispose
}

/*
 * [코드 리뷰]
 * - 기능: 검색 → listNoticePage(서버 페이징) → getNotice → 상세 article. 기존 목록 API·조회수 정책은 유지한다.
 * - 요청 순서와 화면 종료를 검사해 늦은 응답이 새 화면을 덮어쓰지 못하게 한다.
 * - 개선점: 조회수 증가는 서버에서 중복 방지(사용자·일자)를 해야 한다. TODO:[개선안]
 * [초보자 핵심 개념]
 * 1) form·fieldset·table·article·time 은 보조 기술에도 구조와 의미를 전달한다.
 * 2) 본문은 textContent 와 white-space 로 표시하며 HTML 로 해석하지 않는다.
 */
