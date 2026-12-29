/**
 * @fileName history-screen.js
 * @description 본인 전자결재·휴가·서비스 신청 이력을 연도·유형·상태별로 확인한다.
 * @see 마이페이지 > 내 결재·신청 이력 (MYP_HIST)
 * @연계API GET platform/approvals/mine, GET portal/leaves?year=, GET portal/service-requests
 */
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { inputControl, selectControl, withAllOption, wrappedFormField } from '../../components/form/form-field.js'
import { badge, createFeedback, dataGrid, pageHeader, paginate, renderPagination } from '../../components/kit/screen-kit.js'
import { createHistoryService, historyStatusOptions } from '../../features/my-page/history-service.js'

/**
 * @param {Object} options - 컨테이너, 미리보기 여부, 취소 신호, 라우트와 공통 request
 * @returns {Function} 화면 종료 정리 함수
 */
export function mount({ container, preview, signal, route, request }) {
  const lifecycle = new AbortController()
  signal?.addEventListener('abort', () => lifecycle.abort(), { once: true })
  const service = createHistoryService({ request, preview, signal: lifecycle.signal })
  const feedback = createFeedback()
  const currentYear = new Date().getFullYear()
  const state = { rows: [], page: 1, size: 10, category: '', status: '', keyword: '' }
  let disposed = false
  let loadGeneration = 0

  const year = inputControl('number', {
    id: 'history-year',
    className: 'form-control',
    value: String(currentYear),
    attrs: { min: '2000', max: String(currentYear), step: '1', required: '' },
  })
  const category = selectControl('history-category', withAllOption([
    { value: 'APPROVAL', label: '전자결재' },
    { value: 'LEAVE', label: '휴가' },
    { value: 'SERVICE', label: '서비스 신청' },
  ]))
  const status = selectControl('history-status', withAllOption(historyStatusOptions))
  const keyword = inputControl('search', {
    id: 'history-keyword', className: 'form-control',
    attrs: { maxlength: '100', placeholder: '제목을 입력해 주세요.', enterkeyhint: 'search' },
  })
  // [변경 2026.12.23] detail-form-grid(2열)+search-grid 조합으로 조회 연도·유형·상태·제목 입력이 잘리던 문제 → 공통 검색 그리드 규칙(history-search-grid, 4열)을 따른다.
  const searchForm = element('form', { className: 'history-search-grid', attrs: { 'aria-label': '결재·신청 이력 검색' } }, [
    wrappedFormField('조회 연도', year),
    wrappedFormField('유형', category),
    wrappedFormField('상태', status),
    wrappedFormField('제목', keyword),
    element('div', { className: 'search-actions grid-full' }, [
      element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } }),
      actionButton('초기화', () => {
        year.value = String(currentYear)
        category.value = ''
        status.value = ''
        keyword.value = ''
        Object.assign(state, { category: '', status: '', keyword: '', page: 1 })
        void load()
      }, { className: 'button button-secondary', signal: lifecycle.signal }),
    ]),
  ])
  const count = element('p', { className: 'muted', attrs: { role: 'status' }, text: '이력을 불러오는 중입니다.' })
  const list = element('div', { attrs: { 'aria-busy': 'true' } })
  const footer = element('div', { className: 'list-footer' })

  container.append(element('div', { className: 'portal-page' }, [
    ...pageHeader(route, '전자결재·휴가·서비스 신청의 처리 상태를 연도별로 모아 확인합니다.', preview),
    feedback.node,
    element('section', { className: 'search-box' }, [
      searchForm,
    ]),
    element('section', { className: 'panel' }, [
      element('div', { className: 'panel-heading' }, [element('h2', { text: '내 결재·신청 이력' }), count]),
      list,
      footer,
    ]),
  ]))

  /**
   * @description 현재 필터와 페이지를 적용해 목록·건수·페이징을 표시한다.
   * @사용처 load(), 검색·초기화·페이지 이벤트.
   */
  function renderList() {
    const filtered = state.rows.filter((row) =>
      (!state.category || row.source === state.category) &&
      (!state.status || row.status === state.status) &&
      (!state.keyword || `${row.title} ${row.detail}`.toLowerCase().includes(state.keyword.toLowerCase())))
    const page = paginate(filtered, state.page, state.size)
    state.page = page.page
    count.textContent = `총 ${page.total.toLocaleString('ko-KR')}건`
    list.replaceChildren(dataGrid([
      { title: '신청일', render: (row) => row.date },
      { title: '유형', render: (row) => row.category },
      { title: '제목', render: (row) => row.title },
      { title: '내용', render: (row) => row.detail },
      { title: '상태', render: (row) => badge(row.statusLabel, row.status === 'REJECTED' ? 'is-important' : '') },
    ], page.items, {
      caption: `${year.value}년 내 결재·휴가·서비스 신청 이력`,
      emptyText: state.keyword || state.status || state.category ? '검색 결과가 없습니다. 조회 조건을 바꿔 주세요.' : '해당 연도에 조회된 결재·휴가·서비스 신청 이력이 없습니다.',
    }))
    renderPagination(footer, { page: page.page, totalPages: page.totalPages, size: state.size }, (pageNumber) => {
      state.page = pageNumber
      renderList()
    }, (size) => {
      state.size = size
      state.page = 1
      renderList()
    }, lifecycle.signal, { ariaLabel: '내 이력 페이지' })
  }

  /**
   * @description 선택 연도의 본인 이력을 다시 읽고 오류를 명시한다.
   * @사용처 mount(), 검색 조건 제출.
   */
  async function load() {
    const current = ++loadGeneration
    list.setAttribute('aria-busy', 'true')
    try {
      state.rows = await service.list(year.value)
      if (disposed || lifecycle.signal.aborted || current !== loadGeneration) return
      state.page = 1
      feedback.show('')
      renderList()
    } catch (error) {
      if (disposed || lifecycle.signal.aborted || current !== loadGeneration) return
      state.rows = []
      count.textContent = ''
      list.replaceChildren()
      footer.replaceChildren()
      feedback.show(error.message, true)
    } finally {
      if (!disposed && !lifecycle.signal.aborted && current === loadGeneration) list.setAttribute('aria-busy', 'false')
    }
  }

  searchForm.addEventListener('submit', (event) => {
    event.preventDefault()
    Object.assign(state, {
      category: category.value,
      status: status.value,
      keyword: keyword.value.trim().toLowerCase(),
      page: 1,
    })
    void load()
  }, { signal: lifecycle.signal })

  void load()
  return () => {
    disposed = true
    lifecycle.abort()
    loadGeneration += 1
  }
}
