/**
 * @fileName box-wait-screen.js
 * @description 결재 대기함(APR_BOX_WAIT): 내 차례 문서를 조회하고 승인·반려한다.
 * @see 설계서 APR_BOX_WAIT_PendingApprovalBox.md, ./box-wait/*.js
 * @중요기능 구분 칩·조건 조회·정렬, 분할 미리보기(좁은 화면은 팝업), 선택 일괄 승인
 * @dependencies ../../features/portal/portal-service.js, ../../components/kit/screen-kit.js
 * @연계API GET platform/approvals/waiting, PATCH platform/approvals/{id}/decision
 * @history 2026.11.16 순차 결재·낙관적 잠금 API 연계
 * @history 2026.11.18 조회 재시도, 처리 중 중복 방지 및 처리 후 갱신 오류 구분
 * @history 2026.12.28 설계서 2.2 기준 정리: 정렬·일괄 승인·좁은 화면 팝업, 미리보기 파일 분리
 */
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { formInput, inputControl, selectControl, wrappedFormField } from '../../components/form/form-field.js'
import { badge, createFeedback, dataGrid, pageHeader, renderPagination } from '../../components/kit/screen-kit.js'
import { createModal } from '../../components/ui/modal.js'
import { createPortalService } from '../../features/portal/portal-service.js'
import { typeLabel } from './approval-detail.js'
import { BULK_LIMIT, openBulkApprove } from './box-wait/bulk-approve.js'
import { actionNames, detailContent, urgentTitle } from './box-wait/detail-panel.js'
import { approvalGuide } from './approval-guide.js'

/** 구분 칩과 '구분' 선택상자가 함께 쓰는 조건. */
const FILTERS = [
  { id: 'ALL', label: '전체', test: () => true },
  { id: 'URGENT', label: '긴급', test: (row) => row.urgent },
  { id: 'APPROVAL', label: '결재', test: (row) => (row.lineRole || 'APPROVAL') === 'APPROVAL' },
  { id: 'AGREE', label: '합의', test: (row) => row.lineRole === 'AGREE' },
  { id: 'PROXY', label: '대결', test: (row) => row.proxy },
  { id: 'DELAYED', label: '지연', test: (row) => row.delayed },
]
/** 미리보기 자료의 일괄 승인 허용 양식. 서버 자료는 row.bulkAllowed 를 따른다. */
const PREVIEW_BULK_FORMS = ['휴가', '연장근무']
/** 이 너비 이하에서는 미리보기를 옆에 두지 않고 팝업으로 연다. */
const NARROW_QUERY = '(max-width: 80rem)'

const formOf = (row) => row.formName || typeLabel(row.type)
const arrivedOf = (row) => String(row.arrived || row.arrivedAt || row.createdAt || '-')

/** 목록의 둘째 줄. 휴가 문서는 사유(건강 정보)가 드러나지 않게 기간만 보여 준다. */
function summaryOf(row) {
  const text = String(row.content || '').split('\n')[0]
  if (formOf(row) === '휴가') return text.match(/[\d.\-()월화수목금토일~ ]+\d일(?!\S)|\d[\d\-()월화수목금토일]*~[\d\-()월화수목금토일]+( \d+(\.\d)?일)?/)?.[0] || ''
  return text.length > 40 ? `${text.slice(0, 40)}…` : text
}

export function mount({ container, preview, signal: parentSignal, route, request }) {
  const lifecycle = new AbortController()
  const signal = lifecycle.signal
  const service = createPortalService({ preview, request, signal })
  const feedback = createFeedback()
  const modal = createModal()
  const narrow = window.matchMedia(NARROW_QUERY)
  const state = { rows: [], selectedId: null, status: 'loading', processing: false, filter: 'ALL', proxyOwner: '', page: 1, size: 20 }
  const checkedIds = new Set()
  const readIds = new Set() // 이번 화면에서 열어 본 문서
  let disposed = false
  let generation = 0
  const dispose = () => {
    disposed = true
    if (modal.element.open) modal.close()
    lifecycle.abort()
  }
  parentSignal?.addEventListener('abort', dispose, { once: true })

  const button = (text, run, className = 'button button-secondary', attrs = {}) => actionButton(text, run, { signal, className, attrs })
  const banner = element('div', { className: 'approval-wait-banner', attrs: { role: 'status' } })
  const chips = element('div', { className: 'approval-wait-chips', attrs: { role: 'radiogroup', 'aria-label': '결재 대기 구분' } })
  const kind = selectControl('wait-kind', FILTERS.map((filter) => ({ value: filter.id, label: filter.label })))
  const form = selectControl('wait-type', [{ value: '', label: '전체 양식' }])
  const keyword = formInput('search', { id: 'wait-keyword', attrs: { maxlength: '50', placeholder: '제목, 기안자, 부서' } })
  const urgentOnly = inputControl('checkbox', { id: 'wait-urgent-only' })
  const continuous = inputControl('checkbox', { id: 'approval-continuous' })
  continuous.checked = true
  const sort = selectControl('approval-wait-sort', [{ value: 'urgent', label: '긴급 > 오래된 순' }, { value: 'latest', label: '최근 도착 순' }])
  sort.setAttribute('aria-label', '정렬')
  const count = element('span', { className: 'muted', attrs: { 'aria-live': 'polite' } })
  const reload = button('다시 조회', () => void load())
  const selection = element('span', { attrs: { 'aria-live': 'polite' } })
  const bulk = button('선택 일괄 승인', () => startBulk())
  const listBox = element('div')
  const pageBox = element('div')
  const detailBox = element('div', { className: 'portal-detail' })

  const bulkAllowed = (row) => row.bulkAllowed ?? (preview && PREVIEW_BULK_FORMS.includes(row.formName))

  /** 칩·양식·긴급만·검색어를 적용하고 정렬한다. */
  function visibleRows() {
    const test = FILTERS.find((filter) => filter.id === state.filter).test
    const word = keyword.value.trim().toLocaleLowerCase('ko-KR')
    const rows = state.rows.filter((row) => test(row)
      && (state.filter !== 'PROXY' || !state.proxyOwner || String(row.proxyOwnerId) === state.proxyOwner)
      && (!form.value || formOf(row) === form.value)
      && (!urgentOnly.checked || row.urgent)
      && `${row.title} ${row.drafterName || ''} ${row.department || ''}`.toLocaleLowerCase('ko-KR').includes(word))
    return rows.sort(sort.value === 'latest'
      ? (a, b) => arrivedOf(b).localeCompare(arrivedOf(a))
      : (a, b) => Number(Boolean(b.urgent)) - Number(Boolean(a.urgent)) || arrivedOf(a).localeCompare(arrivedOf(b)))
  }

  /** 조건이 바뀌면 1쪽부터 다시 보여 주고 선택을 푼다. */
  function applyFilter(filter = state.filter) {
    if (!canLeaveComment()) { kind.value = state.filter; return }
    state.filter = filter
    if (filter !== 'PROXY') state.proxyOwner = ''
    state.page = 1
    state.selectedId = null
    kind.value = filter
    checkedIds.clear()
    renderList()
    renderDetail()
  }

  /** 작성 중인 의견이 있으면 버려도 되는지 묻는다. */
  function canLeaveComment() {
    const comment = detailBox.querySelector('textarea')
    return !comment?.value.trim() || globalThis.confirm('작성 중인 의견이 있습니다. 버리고 이동할까요?')
  }

  function openDetail(id) {
    if (state.processing || (id !== state.selectedId && !canLeaveComment())) return
    const changed = id !== state.selectedId
    state.selectedId = id
    readIds.add(id)
    renderList()
    if (changed) renderDetail()
    if (narrow.matches && !modal.element.open) {
      modal.open('결재 문서 검토', detailBox)
      modal.element.querySelector('.modal-body').prepend(feedback.node)
    }
  }

  /** 상단 대결 안내, 칩 건수, 양식 선택지를 조회 결과로 다시 만든다. */
  function renderSummary() {
    const proxies = state.rows.filter((row) => row.proxy).length
    banner.hidden = !proxies
    banner.replaceChildren(element('span', { text: `대결 받는 중: 대신 결재할 문서가 ${proxies}건 있습니다.` }),
      element('a', { className: 'button button-secondary', text: '대결 설정 >', attrs: { href: './line-mgt.html?tab=proxy' } }))
    chips.replaceChildren(...FILTERS.map((filter) => button(`${filter.label} ${state.rows.filter(filter.test).length}`, () => applyFilter(filter.id), 'approval-wait-chip',
      { role: 'radio', 'aria-checked': String(state.filter === filter.id) })))
    const forms = [...new Set(state.rows.map(formOf))]
    const current = form.value
    form.replaceChildren(...['', ...forms].map((value) => element('option', { text: value || '전체 양식', attrs: { value } })))
    form.value = forms.includes(current) ? current : ''
  }

  function updateSelection() {
    selection.textContent = `선택 ${checkedIds.size}건 (일괄 가능 ${state.rows.filter(bulkAllowed).length}건)`
    bulk.disabled = !checkedIds.size || state.processing
  }

  function checkboxCell(row) {
    const box = inputControl('checkbox', { label: `${row.title} 선택` })
    box.checked = checkedIds.has(row.id)
    if (!bulkAllowed(row)) {
      box.disabled = true
      box.title = '이 양식은 한 건씩 확인 후 처리해 주세요.'
    }
    box.addEventListener('change', () => {
      if (box.checked && checkedIds.size >= BULK_LIMIT) {
        box.checked = false
        feedback.show(`한 번에 ${BULK_LIMIT}건까지 승인할 수 있습니다. 나누어 처리해 주세요.`, true)
      } else if (box.checked) checkedIds.add(row.id)
      else checkedIds.delete(row.id)
      updateSelection()
    }, { signal })
    return box
  }

  function emptyText() {
    if (state.status === 'loading') return '결재 대기 문서를 불러오는 중입니다.'
    if (state.status === 'error') return '결재 대기 문서를 확인하지 못했습니다. 다시 조회해 주세요.'
    return state.rows.length ? '조건에 맞는 문서가 없습니다. 조건을 바꾸거나 [초기화]를 눌러 주세요.' : '결재할 문서가 없습니다.'
  }

  function renderList() {
    const rows = state.status === 'ready' ? visibleRows() : []
    const pages = Math.max(1, Math.ceil(rows.length / state.size))
    state.page = Math.min(state.page, pages)
    count.textContent = state.status === 'ready' ? `결재할 문서 총 ${state.rows.length}건` : state.status === 'loading' ? '조회 중' : '조회하지 못했습니다'
    reload.disabled = state.status === 'loading' || state.processing
    listBox.setAttribute('aria-busy', String(state.status === 'loading'))
    const grid = dataGrid([
      { title: '선택', render: checkboxCell },
      { title: '구분', render: (row) => (row.urgent ? badge('긴급', 'is-important') : row.proxy ? '대결' : row.lineRole === 'AGREE' ? '합의' : '결재') },
      { title: '양식', render: formOf },
      { title: '제목 / 핵심 요약', render: (row) => element('div', { className: `approval-wait-title${readIds.has(row.id) ? '' : ' is-unread'}` }, [
        button(urgentTitle(row), () => openDetail(row.id), 'approval-wait-title-button', { 'aria-pressed': String(row.id === state.selectedId), ...(state.processing ? { disabled: '' } : {}) }),
        element('small', { text: summaryOf(row) }),
      ]) },
      { title: '기안자', render: (row) => element('div', {}, [element('span', { text: row.drafterName || '-' }), element('small', { text: row.department || '' })]) },
      { title: '도착 / 대기', render: (row) => element('div', {}, [element('span', { text: arrivedOf(row) }), row.delayed ? badge('! 지연', 'is-important') : null].filter(Boolean)) },
    ], rows.slice((state.page - 1) * state.size, state.page * state.size), { caption: '결재 대기 목록', emptyText: emptyText(), rowKey: (row) => row.id, selectedKey: state.selectedId })
    // 이 목록은 열 너비를 화면 CSS 에서 정하므로 공통 선택표의 균등 분배를 쓰지 않는다.
    grid.querySelector('table').classList.remove('selection-grid')
    listBox.replaceChildren(grid)
    if (state.status === 'ready' && !state.rows.length) listBox.append(element('a', { text: '결재 현황 보기', attrs: { href: './box-done.html' } }))
    renderPagination(pageBox, { page: state.page, totalPages: pages, size: state.size },
      (value) => { state.page = value; renderList() },
      (value) => { state.size = value; state.page = 1; renderList() }, signal)
    updateSelection()
  }

  function renderDetail() {
    const row = state.rows.find((item) => item.id === state.selectedId)
    if (!row) {
      detailBox.replaceChildren(element('div', { className: 'approval-wait-preview-empty' }, [
        element('strong', { text: '문서를 선택해 주세요.' }),
        element('p', { className: 'muted', text: '목록에서 제목을 선택하면 본문과 결재선을 여기에서 확인할 수 있습니다.' }),
      ]))
      return
    }
    const rows = visibleRows()
    const position = rows.findIndex((item) => item.id === row.id)
    detailBox.replaceChildren(...detailContent({
      row, position, total: rows.length, signal,
      onMove: (step) => { if (rows[position + step]) openDetail(rows[position + step].id) },
      onDecide: (decision, comment) => void decide(row, decision, comment),
    }))
  }

  /** 확인 → 처리 → 재조회 → (설정 시) 다음 문서 열기. */
  async function decide(row, decision, comment) {
    if (state.processing || state.status !== 'ready') return
    const name = actionNames(row)[decision]
    const warning = decision === 'REJECT' ? '기안자에게 돌아가며 되돌릴 수 없습니다. ' : '처리하면 되돌릴 수 없습니다. '
    if (!globalThis.confirm(`"${row.title}" 문서를 ${name}하시겠습니까?\n${warning}`)) return
    state.processing = true
    const close = modal.element.querySelector('.modal-close')
    close.disabled = true
    detailBox.querySelectorAll('button, textarea').forEach((control) => { control.disabled = true })
    renderList()
    try {
      await service.decide(row.id, decision, comment, row.version)
      if (disposed) return
      const ordered = visibleRows().map((item) => item.id)
      const index = ordered.indexOf(row.id)
      const nextIds = [...ordered.slice(index + 1), ...ordered.slice(0, index)]
      state.selectedId = null
      checkedIds.delete(row.id)
      const refreshed = await load()
      if (disposed) return
      if (refreshed && continuous.checked) {
        state.selectedId = nextIds.find((id) => state.rows.some((item) => item.id === id)) ?? null
        readIds.add(state.selectedId)
        renderList()
        renderDetail()
      }
      if (state.selectedId === null && modal.element.open) modal.close()
      feedback.show(refreshed ? `${name} 처리했습니다.` : `${name} 처리는 완료했으나 목록을 갱신하지 못했습니다. 다시 조회해 주세요.`, !refreshed)
    } catch (error) {
      if (!disposed) {
        feedback.show(error.status >= 400 && error.status < 500 ? error.message : `${name} 처리 결과를 확인하지 못했습니다. 다시 조회하여 문서 상태를 확인해 주세요.`, true)
      }
    } finally {
      state.processing = false
      close.disabled = false
      if (!disposed) {
        detailBox.querySelectorAll('button, textarea').forEach((control) => { control.disabled = control.dataset.boundary === 'true' })
        renderList()
      }
    }
  }

  function startBulk() {
    const rows = state.rows.filter((row) => checkedIds.has(row.id))
    if (!rows.length || state.processing) return
    openBulkApprove({
      modal, signal, rows, readIds,
      approve: (row) => service.decide(row.id, 'APPROVE', '', row.version),
      onDone: async (failedIds) => {
        checkedIds.clear()
        failedIds.forEach((id) => checkedIds.add(id))
        state.selectedId = null
        await load()
      },
    })
  }

  /** 늦게 도착한 이전 조회 결과는 generation 번호로 버린다. */
  async function load() {
    if (disposed) return false
    const current = ++generation
    state.status = 'loading'
    feedback.show('')
    detailBox.querySelectorAll('button, textarea').forEach((control) => { control.disabled = true })
    renderList()
    try {
      const rows = await service.listWaiting()
      if (disposed || current !== generation) return false
      if (!Array.isArray(rows)) throw new Error('Invalid approval list')
      state.rows = [...rows]
      state.status = 'ready'
      if (!rows.some((row) => row.id === state.selectedId)) state.selectedId = null
    } catch {
      if (disposed || current !== generation) return false
      state.rows = []
      state.selectedId = null
      state.status = 'error'
      feedback.show('결재 대기 문서를 확인하지 못했습니다. 다시 조회해 주세요.', true)
    }
    renderSummary()
    renderList()
    renderDetail()
    return state.status === 'ready'
  }

  const search = element('form', { className: 'search-box approval-wait-search', attrs: { 'aria-label': '결재 대기 검색' } }, [
    wrappedFormField('구분', kind),
    wrappedFormField('양식', form),
    wrappedFormField('검색어', keyword),
    element('label', { className: 'approval-wait-check' }, [urgentOnly, element('span', { text: '긴급만' })]),
    element('div', { className: 'search-actions' }, [
      button('초기화', () => { keyword.value = ''; form.value = ''; urgentOnly.checked = false; applyFilter('ALL') }),
      element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } }),
    ]),
  ])
  search.addEventListener('submit', (event) => { event.preventDefault(); applyFilter(kind.value) }, { signal })
  kind.addEventListener('change', () => applyFilter(kind.value), { signal })
  for (const control of [form, urgentOnly, sort]) control.addEventListener('change', () => applyFilter(), { signal })
  keyword.addEventListener('input', (event) => { if (!event.isComposing) applyFilter() }, { signal })

  const listPanel = element('section', { className: 'panel approval-wait-list' }, [
    element('div', { className: 'panel-heading' }, [
      element('h2', { text: '결재 대기 문서' }),
      element('div', { className: 'approval-wait-tools' }, [count, element('label', { className: 'approval-wait-check' }, [continuous, element('span', { text: '처리 후 다음 문서 자동 열기' })]), sort, reload]),
    ]),
    element('div', { className: 'approval-wait-bulk' }, [selection, bulk, element('span', { className: 'muted', text: '휴가/연장근무 등 일괄 허용 양식만 선택할 수 있습니다.' })]),
    listBox,
    pageBox,
  ])
  const detailPanel = element('section', { className: 'panel approval-wait-preview', attrs: { 'aria-label': '결재 문서 미리보기' } }, [detailBox])
  const headers = pageHeader(route, '결재 요청된 문서를 확인하고 승인 또는 반려합니다.', preview)
  const title = headers[0].querySelector('h1')
  if (title) title.className = 'approval-wait-page-title'
  const root = element('div', { className: 'portal-page approval-wait-page' }, [...headers, approvalGuide('APR_BOX_WAIT'), feedback.node, banner, chips, search,
    element('div', { className: 'approval-wait-split' }, [listPanel, detailPanel]), modal.element])
  container.append(root)
  modal.element.classList.add('approval-wait-modal')
  modal.element.addEventListener('cancel', (event) => { if (state.processing) event.preventDefault() }, { signal })
  modal.element.addEventListener('close', () => {
    if (disposed) return
    root.insertBefore(feedback.node, banner)
    if (!detailBox.isConnected) detailPanel.append(detailBox)
  }, { signal })
  // 팝업을 닫지 않은 채 창을 넓혀도 미리보기가 사라지지 않게 팝업을 닫는다.
  narrow.addEventListener('change', () => { if (!narrow.matches && modal.element.open) modal.close() }, { signal })
  document.addEventListener('keydown', (event) => {
    const step = event.altKey && { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!step) return
    const rows = visibleRows()
    const next = rows[rows.findIndex((row) => row.id === state.selectedId) + step]
    if (next) { event.preventDefault(); openDetail(next.id) }
  }, { signal })

  // 결재선/대결 관리의 [대기 문서 보기](?filter=proxy)로 들어오면 해당 구분을 고른 상태로 시작한다.
  const params = new URLSearchParams(window.location.search)
  const requested = params.get('filter')?.toUpperCase()
  const owner = params.get('from_user')
  if (requested === 'PROXY' && /^\d+$/.test(owner ?? '')) state.proxyOwner = owner
  if (FILTERS.some((filter) => filter.id === requested)) { state.filter = requested; kind.value = requested }
  renderSummary()
  void load()
  return () => {
    parentSignal?.removeEventListener('abort', dispose)
    dispose()
  }
}

/*
 * [코드 리뷰]
 * - 기능: 조회·목록·처리 흐름을 담당하고, 미리보기와 일괄 승인은 box-wait/ 아래 파일이 만든다.
 * - 데이터 흐름: listWaiting → 필터·정렬 → 선택 → decide(version) → 재조회. 권한·순서 검사는 서버가 한다.
 * [초보자 핵심 개념]
 * 1) state: 화면이 기억하는 값. 바꾼 뒤 renderList()/renderDetail() 로 다시 그린다.
 * 2) matchMedia: 화면 너비에 따라 옆 미리보기와 팝업을 바꾼다.
 */
