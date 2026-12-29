import { APPROVAL_EXTRA_TYPE_LABELS, APPROVAL_TYPES, createPortalService } from '../../features/portal/portal-service.js'
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { formInput, inputControl, selectControl, withAllOption, wrappedFormField } from '../../components/form/form-field.js'
import { badge, createFeedback, dataGrid, pageHeader, pager } from '../../components/kit/screen-kit.js'
import { createModal } from '../../components/ui/modal.js'
import { statusBadge, typeLabel } from './approval-detail.js'
import { routes } from '../../config/menu-routes.js'
import { checkRouteAccess } from '../../core/auth/route-guard.js'
import { getSession } from '../../core/auth/session.js'
import { downloadBlob } from '../../components/widgets/download.js'
import { dateText } from '../../features/approval-lines/approval-line-service.js'
import { approvalGuide } from './approval-guide.js'

// [변경 2026.12.23] 양식 열에 코드값(EXPENSE 등)이 그대로 보이던 문제: 서버 양식명이 없으면 유형 이름, 그래도 없으면 아래 표로 한글 표시.
const formLabel = (row) => row.formName || APPROVAL_EXTRA_TYPE_LABELS[row.type] || typeLabel(row.type)

/** 마지막 조회 조건을 담는 저장 키. 검색어는 이름이 들어갈 수 있어 저장하지 않는다. */
const MEMORY_KEY = 'wcps.boxDone.search'
/** 저장해 둔 탭·기간·양식을 읽는다. 값이 깨졌으면 처음 상태로 시작한다. */
function readMemory() {
  try { return JSON.parse(globalThis.sessionStorage.getItem(MEMORY_KEY)) || {} } catch { return {} }
}
/** '2026-12-21 08:30' 같은 값에 요일을 붙인다. */
const withWeekday = (value) => (/^\d{4}-\d{2}-\d{2}/.test(value || '') ? `${dateText(value.slice(0, 10))}${value.slice(10)}` : value)

export function mount({ container, preview, signal, route, request, href }) {
  const service = createPortalService({ preview, request, signal })
  const feedback = createFeedback()
  const listBox = element('div', { attrs: { id: 'approval-progress-list', role: 'tabpanel', 'aria-label': '문서 목록' } })
  const pageBox = element('div')
  const detailModal = createModal()
  const recallModal = createModal()
  const copyModal = createModal()
  const count = element('span', { className: 'approval-progress-total', attrs: { 'aria-live': 'polite' } })
  const asOf = element('p', { className: 'approval-progress-asof' })
  const tabs = element('div', { className: 'approval-box-tabs', attrs: { role: 'tablist', 'aria-label': '결재 현황 문서함' } })
  const memory = readMemory()
  // 주소의 ?tab= 이 있으면 저장해 둔 탭보다 우선한다.
  const initialTab = new URLSearchParams(globalThis.location.search).get('tab') || memory.tab
  const state = {
    rows: [],
    canExport: false,
    references: preview ? [
      { id: 'D-20261208-0019', type: 'WORK', title: '2027년 정보보안 모의훈련 계획 수립', drafterName: '최보안 책임', department: '정보보안', status: 'PROGRESS', unread: true, assignedAt: '2026-12-08 09:00', line: [{ name: '박팀장', decision: null }] },
      { id: 'WCPS-총무-2026-0121', type: 'NOTICE', title: '연말 전산 장비 반납 일정 안내', drafterName: '김총무 과장', department: '총무팀', status: 'APPROVED', unread: true, assignedAt: '2026-12-10 13:20', line: [] },
      { id: 'WCPS-기획-2026-0302', type: 'WORK', title: 'WCPS 포털 오픈 리허설 일정', drafterName: '김기획 책임', department: '기획팀', status: 'APPROVED', unread: false, assignedAt: '2026-12-02 18:00', line: [] },
      { id: 'D-20261201-0025', type: 'WORK', title: '사내 교육장 프로젝터 교체 품의', drafterName: '박교육 책임', department: '교육팀', status: 'APPROVED', unread: false, assignedAt: '2026-12-01 14:20', line: [] },
      { id: 'D-20261128-0020', type: 'WORK', title: '사내 회의실 음향 설비 보강', drafterName: '이시설 책임', department: '시설팀', status: 'APPROVED', unread: false, assignedAt: '2026-11-28 11:10', line: [] },
      { id: 'D-20261125-0018', type: 'WORK', title: '전산 자산 교체 계획 검토', drafterName: '정운영 책임', department: '운영팀', status: 'APPROVED', unread: false, assignedAt: '2026-11-25 16:40', line: [] },
      { id: 'D-20261120-0016', type: 'WORK', title: '고객사 방문 일정 공유', drafterName: '최영업 책임', department: '영업팀', status: 'APPROVED', unread: false, assignedAt: '2026-11-20 09:30', line: [] },
    ] : [],
    selectedId: null,
    tab: ['progress', 'completed', 'returned', 'reference'].includes(initialTab) ? initialTab : 'progress',
    size: 20,
  }
  let disposed = false
  let withdrawing = false
  let exporting = false
  let loadSequence = 0
  let exportChecked = false
  let page = 1
  let opener

  const button = (text, fn, className = 'button button-secondary') => actionButton(text, fn, { signal, className })
  const keyword = formInput('search', { id: 'done-keyword', attrs: { maxlength: '100', placeholder: '문서 제목을 입력해 주세요' } })
  const searchType = selectControl('done-search-type', [
    { value: 'title', label: '제목' },
    { value: 'number', label: '문서번호' },
    { value: 'approver', label: '결재자명' },
  ], { value: 'title' })
  const type = selectControl('done-type', [{ value: '', label: '전체 양식' }, ...APPROVAL_TYPES])
  const urgent = inputControl('checkbox', { id: 'done-urgent', label: '긴급만' })
  const start = formInput('date', { id: 'done-start', label: '조회 시작일' })
  const end = formInput('date', { id: 'done-end', label: '조회 종료일' })
  const sort = selectControl('done-sort', [
    { value: 'latest', label: '요청일 최근 순' },
    { value: 'oldest', label: '요청일 오래된 순' },
  ], { value: 'latest' })
  const size = selectControl('done-page-size', [
    { value: '10', label: '10건' },
    { value: '20', label: '20건' },
    { value: '50', label: '50건' },
    { value: '100', label: '100건' },
  ], { value: '20' })
  const completedScope = selectControl('done-completed-scope', [
    { value: 'mine', label: '내 기안' },
    { value: 'acted', label: '내가 처리한 문서' },
  ])
  const periodBasis = selectControl('done-period-basis', [
    { value: 'submitted', label: '요청일' },
    { value: 'completed', label: '완료일' },
  ])
  completedScope.disabled = true
  completedScope.title = '내가 처리한 문서 조회는 아직 제공되지 않습니다.'
  periodBasis.disabled = true
  periodBasis.title = '완료일 기준 조회는 아직 제공되지 않습니다.'
  const returnedResult = selectControl('done-returned-result', withAllOption([
    { value: 'REJECTED', label: '반려' },
    { value: 'WITHDRAWN', label: '회수' },
  ]))
  const unreadOnly = inputControl('checkbox', { id: 'done-unread-only', label: '안 읽은 문서만' })
  const toolbar = element('div', { className: 'approval-progress-toolbar' })
  const localDate = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

  function setPeriod(days) {
    const today = new Date()
    end.value = localDate(today)
    today.setDate(today.getDate() - days)
    start.value = localDate(today)
  }
  setPeriod(30)
  if (memory.start && memory.end) { start.value = memory.start; end.value = memory.end }
  type.value = memory.type || ''
  const searchValues = () => ({
    keyword: keyword.value.trim().toLocaleLowerCase('ko-KR'),
    searchType: searchType.value,
    start: start.value,
    end: end.value,
    type: type.value,
    urgent: urgent.checked,
  })
  let appliedSearch = searchValues()
  const remember = () => globalThis.sessionStorage.setItem(MEMORY_KEY, JSON.stringify({ tab: state.tab, start: appliedSearch.start, end: appliedSearch.end, type: appliedSearch.type }))

  const presets = element('div', { className: 'approval-period approval-period-presets', attrs: { 'aria-label': '조회 기간 빠른 선택' } },
    [[0, '오늘'], [7, '1주일'], [30, '1개월'], [90, '3개월'], [Math.floor((new Date() - new Date(new Date().getFullYear(), 0, 1)) / 86400000), '올해']].map(([days, label]) => {
      const node = button(label, () => {
        setPeriod(days)
        presets.querySelectorAll('button').forEach(item => item.setAttribute('aria-pressed', String(item === node)))
      })
      node.setAttribute('aria-pressed', String(days === 30 && !memory.start))
      return node
    }))

  function normalizePeriodInput(control) {
    const value = control.value.replace(/\D/g, '')
    if (/^\d{8}$/.test(value)) control.value = `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`
  }
  ;[start, end].forEach(control => control.addEventListener('change', () => {
    normalizePeriodInput(control)
    presets.querySelectorAll('button').forEach(item => item.setAttribute('aria-pressed', 'false'))
  }, { signal }))

  const resetSearch = () => {
    setPeriod(30)
    presets.querySelectorAll('button').forEach((item, index) => item.setAttribute('aria-pressed', String(index === 2)))
    type.value = ''
    keyword.value = ''
    searchType.value = 'title'
    urgent.checked = false
    unreadOnly.checked = false
    returnedResult.value = ''
    appliedSearch = searchValues()
    feedback.show('')
    page = 1
    state.selectedId = null
    remember()
    render()
  }

  searchType.setAttribute('aria-label', '검색')
  keyword.setAttribute('aria-label', '문서 제목을 입력해 주세요')
  const searchForm = element('form', { className: 'search-box approval-progress-search', attrs: { 'aria-label': '결재 현황 검색 조건' } }, [
    // [CSS 표준] 폼의 직접 자식으로 4열 그리드에 배치: 기간(2칸) / 양식 / 긴급만 / 검색(2칸) / 버튼
    element('div', { className: 'form-field form-field-triple', attrs: { role: 'group', 'aria-label': '기간' } }, [
      element('span', { className: 'form-field-label', text: '기간' }),
      element('div', { className: 'form-range' }, [
        presets,
        start,
        element('span', { className: 'form-range-sep', text: '~' }),
        end,
      ]),
    ]),
    wrappedFormField('양식', type),
    element('label', { className: 'form-field approval-progress-urgent' }, [
      element('span', { className: 'form-field-label', text: '긴급' }),
      urgent,
    ]),
    element('div', { className: 'form-field form-field-wide', attrs: { role: 'group', 'aria-label': '검색' } }, [
      element('span', { className: 'form-field-label', text: '검색' }),
      element('div', { className: 'form-range' }, [searchType, keyword]), // 레이블이 그룹 단위라 select 에 접근 가능한 이름을 직접 부여
    ]),
    element('div', { className: 'search-actions' }, [
      button('초기화', resetSearch),
      element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } }),
    ]),
  ])
  searchForm.addEventListener('submit', event => {
    event.preventDefault()
    normalizePeriodInput(start)
    normalizePeriodInput(end)
    if (start.value && end.value && start.value > end.value) {
      feedback.show('시작일이 종료일보다 늦습니다. 날짜를 확인해 주세요.', true)
      start.focus()
      return
    }
    if (start.value && end.value) {
      const startDate = new Date(`${start.value}T00:00:00+09:00`)
      const endDate = new Date(`${end.value}T00:00:00+09:00`)
      if (endDate - startDate > 366 * 24 * 60 * 60 * 1000) {
        feedback.show('조회 기간은 최대 1년입니다. 종료일을 기준으로 1년 이내로 다시 골라 주세요.', true)
        end.focus()
        return
      }
    }
    feedback.show('')
    appliedSearch = searchValues()
    page = 1
    state.selectedId = null
    remember()
    feedback.show('조회 중입니다.')
    void load()
  }, { signal })

  const headers = pageHeader(route, '내가 결재 요청한 문서의 결재 진행 상황과 결과를 확인합니다.', preview)
  const visibleTitle = headers[0].querySelector('h1')
  if (visibleTitle) visibleTitle.className = 'approval-progress-title'
  const draftRoute = routes.find(item => item.code === 'APR_REQ_SUB')
  if (draftRoute && href && checkRouteAccess(draftRoute, getSession(), { preview }).allowed) {
    headers[0].append(element('a', { className: 'button', text: '새 기안 작성', attrs: { href: href(draftRoute.path), 'data-router-link': '' } }))
  }

  container.append(element('div', { className: 'portal-page approval-progress-page' }, [
    ...headers,
    approvalGuide('APR_BOX_DONE'),
    feedback.node,
    tabs,
    element('section', { className: 'approval-progress-search-panel' }, [searchForm]),
    element('section', { className: 'panel approval-progress-list-panel' }, [
      element('div', { className: 'panel-heading approval-progress-list-heading' }, [
        element('div', {}, [element('h2', { text: '기안 문서' }), count]),
        toolbar,
      ]),
      listBox,
      element('p', { className: 'approval-progress-recall-note', text: '결재자가 처리하기 전인 문서만 회수할 수 있습니다.' }),
      pageBox,
      asOf,
    ]),
    detailModal.element,
    recallModal.element,
    copyModal.element,
  ]))

  detailModal.element.classList.add('approval-wait-modal')
  detailModal.element.addEventListener('close', () => { if (!disposed && opener?.isConnected) opener.focus() }, { signal })

  const tabMatches = (row, tab) => tab === 'progress'
    ? ['DRAFT', 'PROGRESS'].includes(row.status)
    : tab === 'completed'
      ? row.status === 'APPROVED'
      : ['REJECTED', 'WITHDRAWN', 'CANCEL'].includes(row.status)

  const recallable = row => row.status === 'PROGRESS' && Array.isArray(row.line) && !row.line.some(step => step.decision)
  const lineWithoutCc = row => (row.line || []).filter(step => step.type !== 'CC')
  const progressLabel = row => {
    const line = lineWithoutCc(row)
    if (!line.length) return '결재선 지정 전'
    const decided = line.filter(step => step.decision).length
    const total = line.length
    if (row.status === 'APPROVED') return `최종 승인 (${decided}/${total})`
    if (row.status === 'REJECTED') return '반려됨'
    if (row.status === 'WITHDRAWN' || row.status === 'CANCEL') return '회수됨'
    const current = line.find(step => !step.decision)
    return current ? `대기: ${current.name} (${decided}/${total})` : `결재 진행 중 (${decided}/${total})`
  }

  function renderTabs() {
    const progressCount = state.rows.filter(row => tabMatches(row, 'progress')).length
    const completedCount = state.rows.filter(row => tabMatches(row, 'completed')).length
    const returnedCount = state.rows.filter(row => tabMatches(row, 'returned')).length
    const unreadCount = state.references.filter(row => row.unread).length
    const items = [
      ['progress', '내 기안 진행', progressCount, false],
      ['completed', '완료 문서함', completedCount, false],
      ['returned', '반려/회수함', returnedCount, false],
      ['reference', '참조함', preview ? state.references.length : null, unreadCount > 0],
    ]
    tabs.replaceChildren(...items.map(([id, label, tabCount, withUnread]) => {
      const suffix = id === 'reference'
        ? `${withUnread ? ` (안 읽음 ${unreadCount})` : ''}`
        : ` ${tabCount}`
      const node = button(`${label}${suffix}`, () => {
        state.tab = id
        state.selectedId = null
        page = 1
        const url = new URL(globalThis.location.href)
        url.searchParams.set('tab', id)
        globalThis.history.replaceState({}, '', `${url.pathname}${url.search}`)
        remember()
        render()
      }, 'approval-progress-tab')
      node.setAttribute('role', 'tab')
      node.setAttribute('aria-selected', String(state.tab === id))
      node.setAttribute('aria-label', tabCount === null ? `${label}, 조회 미연결` : `${label}, ${id === 'reference' ? `${tabCount}건${withUnread ? `, 안 읽음 ${unreadCount}건` : ''}` : `${tabCount}건`}`)
      node.setAttribute('aria-controls', 'approval-progress-list')
      node.tabIndex = state.tab === id ? 0 : -1
      return node
    }))
    tabs.querySelectorAll('[role="tab"]').forEach((node, index, nodes) => {
      node.addEventListener('keydown', event => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
        event.preventDefault()
        const target = event.key === 'Home' ? nodes[0]
          : event.key === 'End' ? nodes[nodes.length - 1]
            : nodes[(index + (event.key === 'ArrowRight' ? 1 : -1) + nodes.length) % nodes.length]
        target.scrollIntoView({ inline: 'nearest', block: 'nearest' })
        target.click()
        tabs.querySelector('[aria-selected="true"]')?.focus()
      }, { signal })
    })
  }

  function getFilteredRows() {
    const { keyword: query, searchType: field, start: from, end: to, type: formType, urgent: urgentOnly } = appliedSearch
    return state.rows.filter(row => {
      if (!tabMatches(row, state.tab)) return false
      const date = String(row.createdAt || '').slice(0, 10)
      const title = String(row.title || '').toLocaleLowerCase('ko-KR')
      const number = `${row.docNo || ''} ${row.id || ''}`.toLocaleLowerCase('ko-KR')
      const approvers = (row.line || []).map(step => step.name || '').join(' ').toLocaleLowerCase('ko-KR')
      const matchesQuery = !query
        || (field === 'title' && title.includes(query))
        || (field === 'number' && number.includes(query))
        || (field === 'approver' && approvers.includes(query))
      return matchesQuery
        && (!from || date >= from)
        && (!to || date <= to)
        && (!formType || row.type === formType)
        && (!urgentOnly || row.urgent)
    })
  }

  function pagedRows(rows) {
    const pages = Math.max(1, Math.ceil(rows.length / state.size))
    page = Math.min(page, pages)
    pageBox.replaceChildren(pager({ page, totalPages: pages }, value => { page = value; render() }, signal))
    return rows.slice((page - 1) * state.size, page * state.size)
  }

  async function exportRows(box, rows, order = 'newest') {
    if (exporting || preview) return
    if (!state.canExport) return feedback.show('엑셀 다운로드 권한이 없습니다.', true)
    if (!rows.length) return feedback.show('조회 결과가 없어 엑셀을 다운로드할 수 없습니다.', true)
    if (rows.length > 1000) return feedback.show(`엑셀은 한 번에 1,000건까지 받을 수 있습니다. 현재 ${rows.length}건입니다. 조회 조건을 좁혀 주세요.`, true)
    exporting = true
    try {
      const blob = await service.exportMyApprovals({ box, ids: rows.map(row => Number(row.id)), sort: order })
      if (disposed || signal?.aborted) return
      const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
      downloadBlob(blob, `my-approvals-${date}.xlsx`)
      feedback.show(`${rows.length}건의 엑셀 다운로드를 시작했습니다.`)
    } catch (error) {
      if (!disposed && !signal?.aborted) feedback.show(error.status === 403 ? '엑셀 다운로드 권한이 없거나 내 기안 문서가 아닙니다.' : error.message, true)
    } finally {
      exporting = false
    }
  }

  /** 문서번호를 누르면 복사한다(버튼이라 Enter 키로도 된다). */
  function numberButton(value, text) {
    const node = button(text, async () => {
      try {
        await globalThis.navigator.clipboard.writeText(String(value))
        feedback.show(`${value} 을(를) 복사했습니다.`)
      } catch {
        feedback.show('복사하지 못했습니다. 번호를 직접 선택해 복사해 주세요.', true)
      }
    }, 'approval-progress-number muted')
    node.title = '누르면 복사합니다'
    return node
  }

  function exportButton(box, rows, order = 'newest') {
    const node = button('엑셀 다운로드', () => void exportRows(box, rows, order))
    node.disabled = preview || !state.canExport || !rows.length
    if (preview) node.title = '미리보기에서는 엑셀을 내려받을 수 없습니다.'
    else if (!state.canExport) node.title = '엑셀 다운로드 권한이 없습니다.'
    return node
  }

  function renderProgressTable() {
    const rows = getFilteredRows()
    const sorted = [...rows].sort((a, b) => sort.value === 'oldest'
      ? String(a.createdAt || '').localeCompare(String(b.createdAt || ''))
      : String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    count.textContent = `진행 중 문서 총 ${sorted.length}건`
    toolbar.replaceChildren(
      wrappedFormField('정렬', sort),
      wrappedFormField('페이지당', size),
      exportButton('MY_ING', sorted, sort.value === 'oldest' ? 'oldest' : 'newest'),
    )
    listBox.replaceChildren(dataGrid([
      { title: '긴급', render: row => row.urgent ? badge('긴급', 'is-important') : element('span', { className: 'approval-progress-not-urgent', text: '-' }) },
      { title: '양식', render: row => formLabel(row) },
      { title: '제목 / 문서번호', render: row => element('div', { className: 'approval-progress-document' }, [
        actionButton(row.title, event => openDetail(row, event.currentTarget)),
        numberButton(row.docNo || row.id, row.docNo || `문서 ID ${row.id}`),
      ]) },
      { title: '결재 진행', render: row => renderProgressLine(row) },
      { title: '요청일', render: row => element('div', { className: 'approval-progress-date' }, [
        element('span', { text: withWeekday(row.createdAt) || '-' }),
      ]) },
      { title: '작업', render: row => renderProgressActions(row) },
    ], pagedRows(sorted), {
      emptyText: '진행 중인 결재 문서가 없습니다. 새로 올릴 문서가 있으면 새 기안 작성 버튼을 눌러 주세요.',
    }))
  }

  function renderProgressLine(row) {
    const line = lineWithoutCc(row)
    const nodes = []
    nodes.push(element('span', { className: 'approval-progress-step is-done', text: '✓ 기안' }))
    line.forEach((step, index) => {
      if (step.decision) nodes.push(element('span', { className: 'approval-progress-step is-done', text: `✓ ${step.name}${step.type === 'AGREE' ? ' 합의' : ' 승인'}` }))
      else if (index === line.findIndex(item => !item.decision)) nodes.push(element('span', { className: 'approval-progress-step is-current', text: `▶ ${step.name} 대기` }))
      else nodes.push(element('span', { className: 'approval-progress-step', text: `· ${step.name} 예정` }))
    })
    return element('div', { className: 'approval-progress-line' }, [
      element('div', { className: 'approval-progress-line-steps' }, nodes),
      element('strong', { className: 'approval-progress-progress-count', text: `${line.filter(step => step.decision).length}/${line.length}`, attrs: { 'aria-label': `${line.length}단계 중 ${line.filter(step => step.decision).length}단계 완료` } }),
      ...(row.delayed ? [element('small', { text: '! 지연' })] : []),
    ])
  }

  function renderProgressActions(row) {
    if (recallable(row)) {
      return element('div', { className: 'approval-progress-actions' }, [
        button('회수', () => openRecall(row)),
        button('다시 알림', () => openRemind(row)),
      ])
    }
    return element('div', { className: 'approval-progress-actions' }, [
      blockedButton(row),
      button('다시 알림', () => openRemind(row)),
    ])
  }

  function blockedButton(row) {
    const decided = row.line?.find(step => step.decision)
    const reason = decided ? `${decided.name}님이 결재를 시작했습니다. 결재자에게 반려를 요청해 주세요.` : '결재가 시작되어 회수할 수 없습니다.'
    const node = button('회수불가 (i)', () => feedback.show(reason, true))
    node.setAttribute('aria-disabled', 'true')
    node.title = reason
    return node
  }

  function renderCompletedTable() {
    const rows = getFilteredRows().filter(row => row.status === 'APPROVED')
    count.textContent = `완료 문서 총 ${rows.length}건`
    toolbar.replaceChildren(
      wrappedFormField('범위', completedScope),
      wrappedFormField('기간 기준', periodBasis),
      wrappedFormField('페이지당', size),
      completedScope.value === 'mine' ? exportButton('MY_DONE', rows) : Object.assign(exportButton('MY_DONE', []), { title: '내가 처리한 문서는 내려받을 수 없습니다.' }),
    )
    listBox.replaceChildren(dataGrid([
      { title: '범위', render: () => '기안' },
      { title: '양식', render: row => formLabel(row) },
      { title: '제목 / 공식 문서번호', render: row => element('div', { className: 'approval-progress-document' }, [
        actionButton(row.title, event => openDetail(row, event.currentTarget)),
        element('span', { className: 'muted', text: row.docNo || '공식 문서번호 미제공' }),
      ]) },
      { title: '결재 결과', render: row => element('span', { text: `✓ 최종 승인 · ${lineWithoutCc(row).map(step => step.name).join(' > ')}` }) },
      { title: '완료일', render: row => withWeekday(row.completedAt) || '미제공' },
      { title: '보존', render: row => row.retention || '미제공' },
      { title: '작업', render: () => element('div', { className: 'approval-progress-actions' }, [
        button('PDF 저장', () => feedback.show('PDF 저장 API 연결 후 이용할 수 있습니다.')),
        button('인쇄', () => globalThis.print()),
      ]) },
    ], pagedRows(rows), { emptyText: '이 기간에 완료된 문서가 없습니다. 기간을 3개월로 넓혀 보세요.' }))
  }

  function renderReturnedTable() {
    let rows = getFilteredRows().filter(row => ['REJECTED', 'WITHDRAWN', 'CANCEL'].includes(row.status))
    if (returnedResult.value) rows = rows.filter(row => row.status === returnedResult.value)
    count.textContent = `반려/회수 문서 총 ${rows.length}건`
    toolbar.replaceChildren(
      wrappedFormField('결과', returnedResult),
      wrappedFormField('페이지당', size),
      exportButton('MY_RETURNED', rows),
    )
    listBox.replaceChildren(dataGrid([
      { title: '결과', render: row => statusBadge(row.status) },
      { title: '양식', render: row => formLabel(row) },
      { title: '제목 / 관리번호', render: row => element('div', { className: 'approval-progress-document' }, [
        actionButton(row.title, event => openDetail(row, event.currentTarget)),
        numberButton(row.docNo || row.id, row.docNo || `문서 ID ${row.id}`),
      ]) },
      { title: '사유', render: row => {
        const rejectStep = (row.line || []).find(step => step.decision === 'REJECT')
        const comment = rejectStep?.comment
        return element('div', { className: 'approval-progress-reason' }, [
          element('span', { text: comment ? `"${comment}"` : '사유 미제공' }),
          ...(rejectStep ? [element('small', { text: [rejectStep.name, rejectStep.at].filter(Boolean).join(' / ') })] : []),
        ])
      } },
      { title: '처리일', render: row => (row.line || []).find(step => step.decision === 'REJECT')?.at || '미제공' },
      { title: '작업', render: row => button(row.type === 'WORK' && row.formName === '휴가' ? '휴가 재신청 >' : '고쳐서 다시 올리기', () => openCopy(row)) },
    ], pagedRows(rows), { emptyText: '반려되거나 회수한 문서가 없습니다.' }))
  }

  function renderReferenceTable() {
    if (!preview) {
      count.textContent = '참조 문서 조회 미연결'
      toolbar.replaceChildren()
      listBox.replaceChildren(element('p', { className: 'approval-progress-state', text: '참조 문서 조회는 아직 제공되지 않습니다.' }))
      return
    }
    let rows = [...state.references]
    if (unreadOnly.checked) rows = rows.filter(row => row.unread)
    const unreadCount = state.references.filter(row => row.unread).length
    count.textContent = `참조 문서 총 ${rows.length}건${unreadCount ? ` (안 읽음 ${unreadCount})` : ''}`
    toolbar.replaceChildren(
      element('label', { className: 'approval-progress-unread', }, [unreadOnly, element('span', { text: '안 읽은 문서만' })]),
      wrappedFormField('페이지당', size),
      button('모두 읽음', () => {
        if (!unreadCount) return
        if (!globalThis.confirm(`안 읽은 참조 문서 ${unreadCount}건을 읽음으로 바꿉니다.`)) return
        state.references.forEach(row => { if (!unreadOnly.checked || row.unread) row.unread = false })
        feedback.show('참조 문서를 모두 읽음으로 처리했습니다.')
        render()
      }),
    )
    listBox.replaceChildren(dataGrid([
      { title: '', render: row => row.unread ? badge('N', 'is-important') : '' },
      { title: '양식', render: row => row.type === 'NOTICE' ? '공지' : formLabel(row) },
      { title: '제목 / 문서번호', render: row => element('div', { className: 'approval-progress-document' }, [
        actionButton(row.title, event => openReference(row, event.currentTarget)),
        element('span', { className: 'muted', text: row.id }),
      ]) },
      { title: '기안자', render: row => element('div', { text: row.drafterName }, []) },
      { title: '결재 상태', render: row => row.status === 'APPROVED' ? '완료' : `진행 중 (${progressLabel(row)})` },
      { title: '참조 지정일', render: row => withWeekday(row.assignedAt) || '-' },
      { title: '읽음', render: row => row.unread ? '안 읽음' : '읽음' },
    ], pagedRows(rows), { emptyText: '참조로 받은 문서가 없습니다.' }))
  }

  function openReference(row, trigger) {
    if (row.unread) row.unread = false
    renderTabs()
    opener = trigger
    openDetail({ ...row, drafterName: row.drafterName, content: '참조 문서 본문을 확인합니다.' }, trigger)
  }

  function renderDetailStepper(row) {
    const steps = [
      element('li', { attrs: { 'aria-current': row.status === 'PROGRESS' ? 'step' : undefined } }, [
        element('strong', { text: '(v) 기안' }),
        element('span', { text: row.drafterName || '기안자' }),
      ]),
      ...(row.line || []).map((step, index) => element('li', { attrs: { 'aria-current': !step.decision && index === (row.line || []).findIndex(item => !item.decision) ? 'step' : undefined } }, [
        element('strong', { text: step.decision ? `(v) ${step.decision === 'APPROVE' ? '승인' : '반려'}` : '(>) 대기' }),
        element('span', { text: step.name }),
      ])),
    ]
    return element('ol', { className: 'approval-progress-stepper', attrs: { 'aria-label': '결재 진행 단계' } }, steps)
  }

  function openDetail(row, trigger) {
    opener = trigger
    state.selectedId = row.id
    const line = lineWithoutCc(row)
    const decided = line.filter(step => step.decision).length
    detailModal.open('문서 상세', element('div', { className: 'approval-progress-detail' }, [
      element('div', { className: 'approval-progress-detail-heading' }, [
        element('span', { className: 'approval-progress-detail-status', text: `${row.urgent ? '[긴급] ' : ''}${formLabel(row)} | 상태 ${row.status === 'APPROVED' ? '완료' : row.status === 'REJECTED' ? '반려' : row.status === 'WITHDRAWN' ? '회수' : `진행 중 (${decided}/${line.length || 0})`}` }),
        element('strong', { text: row.title }),
      ]),
      element('p', { className: 'muted', text: `${row.docNo ? `문서번호 ${row.docNo}` : `문서 ID ${row.id}`} | 보존 ${row.retention || '미제공'} | 상신 ${row.createdAt || '-'}` }),
      element('h3', { text: '결재 진행 단계' }),
      renderDetailStepper(row),
      element('h3', { text: '본문' }),
      element('div', { className: 'approval-progress-detail-body', text: row.content || '(내용 없음)' }),
      element('h3', { text: '의견/처리 이력' }),
      element('div', { className: 'approval-progress-history' }, (row.line || []).map(step => element('p', { text: `${step.at || row.createdAt || '-'}  ${step.name}  ${step.decision === 'APPROVE' ? '승인' : step.decision === 'REJECT' ? '반려' : '상신'}${step.comment ? `  "${step.comment}"` : ''}` }))),
      element('div', { className: 'approval-progress-detail-actions' }, [
        recallable(row) ? button('결재 요청 회수', () => openRecall(row)) : row.status === 'PROGRESS' ? button('회수불가 (i)', () => {}, 'button button-secondary') : '-',
        ['REJECTED', 'WITHDRAWN', 'CANCEL'].includes(row.status)
          ? button('고쳐서 다시 올리기', () => openCopy(row), 'button')
          : ['APPROVED'].includes(row.status)
            ? button('PDF 저장', () => feedback.show('PDF 저장 API 연결 후 이용할 수 있습니다.'), 'button')
            : button('다시 알림', () => openRemind(row), 'button'),
      ]),
    ]))
  }

  function openRecall(row) {
    if (!recallable(row)) {
      feedback.show(row.line?.find(step => step.decision)
        ? '결재가 시작된 문서는 회수할 수 없습니다. 결재자에게 반려를 요청해 주세요.'
        : '회수할 수 없는 문서입니다.', true)
      return
    }
    const submit = button('회수하기', () => void submitRecall(row), 'button')
    recallModal.open('결재 요청 회수', element('div', { className: 'approval-progress-recall' }, [
      element('p', { className: 'approval-progress-recall-title', text: `"${row.title}" 문서 1건을 회수합니다.` }),
      element('ul', {}, [
        element('li', { text: '현재 결재자 결재 차례가 사라집니다.' }),
        element('li', { text: '회수한 문서는 고칠 수 없습니다. 반려/회수함에서 [고쳐서 다시 올리기]를 할 수 있습니다.' }),
      ]),
      element('p', { className: 'muted', text: '현재 회수 사유 저장은 제공되지 않습니다.' }),
      element('div', { className: 'modal-actions' }, [
        button('취소', () => recallModal.close()),
        submit,
      ]),
    ]))
  }

  async function submitRecall(row) {
    if (withdrawing) return
    withdrawing = true
    try {
      await service.withdrawApproval(row.id, row.version)
      if (disposed) return
      recallModal.close()
      if (detailModal.element.open) detailModal.close()
      state.tab = 'returned'
      feedback.show(`"${row.title}" 문서를 회수했습니다. 반려/회수함에서 확인할 수 있습니다.`)
      await load()
    } catch (error) {
      if (!disposed) {
        recallModal.close()
        feedback.show(error.message || '회수하지 못했습니다. 행을 새로 고친 뒤 다시 시도해 주세요.', true)
        await load(false)
      }
    } finally { withdrawing = false }
  }

  function openCopy(row) {
    if (row.type === 'WORK' && row.formName === '휴가') {
      if (draftRoute && href) globalThis.location.href = href(`${draftRoute.path}?copy_of=${encodeURIComponent(row.id)}`)
      return
    }
    const urgentCopy = inputControl('checkbox', { id: 'copy-urgent', label: '긴급 표시' })
    copyModal.open('고쳐서 다시 올리기', element('div', { className: 'approval-progress-copy' }, [
      element('p', { text: `"${row.title}" 문서를 복사해 새 기안을 만듭니다.` }),
      element('p', { text: '제목, 본문, 양식과 결재선을 불러옵니다. 첨부파일은 다시 추가해 주세요.' }),
      element('label', { className: 'selection-label' }, [urgentCopy, element('span', { text: '긴급 표시' })]),
      row.status === 'REJECTED' && (row.line || []).some(step => step.decision === 'REJECT' && step.comment)
        ? element('p', { className: 'approval-progress-copy-reason', text: `반려 사유 (참고): "${row.line.find(step => step.decision === 'REJECT' && step.comment).comment}"` })
        : element('span'),
      element('div', { className: 'modal-actions' }, [
        button('취소', () => copyModal.close()),
        button('새 기안 만들기', () => {
          copyModal.close()
          if (draftRoute && href) globalThis.location.href = href(`${draftRoute.path}?copy_of=${encodeURIComponent(row.id)}${urgentCopy.checked ? '&urgent=1' : ''}`)
        }, 'button'),
      ]),
    ]))
  }

  function openRemind() {
    feedback.show('다시 알림은 아직 제공되지 않습니다.', true)
  }

  function render() {
    if (disposed) return
    renderTabs()
    listBox.dataset.tab = state.tab
    pageBox.replaceChildren()
    state.size = Number(size.value)
    if (state.tab === 'progress') renderProgressTable()
    else if (state.tab === 'completed') renderCompletedTable()
    else if (state.tab === 'returned') renderReturnedTable()
    else renderReferenceTable()
  }

  // [변경 2026.12.23] 엑셀 권한 확인을 목록 표시 뒤로 미룬다. 이전에는 권한 응답이 늦거나 멈추면 목록 전체가 그려지지 않았고, 조회할 때마다 다시 호출했다.
  // 권한은 화면을 여는 동안 바뀌지 않는다고 보고 한 번만 확인한 뒤 엑셀 버튼 상태만 다시 그린다.
  function checkExportPermission() {
    if (preview || exportChecked) return
    exportChecked = true
    service.canExportMyApprovals().then(allowed => {
      if (disposed || signal?.aborted) return
      state.canExport = allowed === true
      render()
    }).catch(() => { state.canExport = false })
  }

  async function load(clearFeedback = true) {
    const sequence = ++loadSequence
    try {
      const rows = await service.listMyApprovals({})
      if (disposed || signal?.aborted || sequence !== loadSequence) return false
      if (!Array.isArray(rows)) throw new Error('결재 문서 목록을 확인할 수 없습니다.')
      state.rows = rows
      asOf.textContent = `조회 기준 ${new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'medium', timeStyle: 'short' }).format(new Date())} (KST)`
      if (clearFeedback) feedback.show('')
      render()
      checkExportPermission()
      return true
    } catch (error) {
      if (disposed || signal?.aborted || sequence !== loadSequence) return false
      state.rows = []
      count.textContent = '조회 실패'
      listBox.replaceChildren(element('div', { className: 'approval-progress-state is-error', attrs: { role: 'alert' } }, [
        element('strong', { text: '결재 현황을 불러오지 못했습니다.' }),
        element('p', { text: '잠시 후 다시 조회해 주세요.' }),
        button('다시 시도', () => void load()),
      ]))
      pageBox.replaceChildren()
      feedback.show(error.message || '결재 현황을 불러오지 못했습니다.', true)
      return false
    }
  }

  unreadOnly.addEventListener('change', () => render(), { signal })
  // 행의 빈 곳을 눌러도 상세를 연다. 버튼·입력칸은 각자 동작한다.
  listBox.addEventListener('click', (event) => {
    if (event.target.closest('button, a, input, select, label')) return
    event.target.closest('tbody tr')?.querySelector('.approval-progress-document button')?.click()
  }, { signal })
  sort.addEventListener('change', () => render(), { signal })
  size.addEventListener('change', () => { page = 1; render() }, { signal })
  completedScope.addEventListener('change', () => render(), { signal })
  returnedResult.addEventListener('change', () => render(), { signal })
  void load()

  return () => {
    disposed = true
    if (detailModal.element.open) detailModal.close()
    if (recallModal.element.open) recallModal.close()
    if (copyModal.element.open) copyModal.close()
  }
}



