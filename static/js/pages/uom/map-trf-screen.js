/**
 * @fileName map-trf-screen.js
 * @description 인사발령 화면을 구성하고 겸직 탭에 별도 겸직 조회·편집 영역을 연결한다.
 * @see 조직·사용자 관리 > 인사발령 관리 (UOM_APPT_MGT)
 */
import { mountConcurrentPanel } from './concurrent-screen.js'
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { formInput, selectControl, withAllOption, wrappedFormField } from '../../components/form/form-field.js'
import { createModal } from '../../components/ui/modal.js'
import { badge, createFeedback, dataGrid, paginate, renderPagination } from '../../components/kit/screen-kit.js'

const TYPES = [
  { value: 'TRANSFER', label: '부서이동' }, { value: 'PROMOTION', label: '승진' },
  { value: 'CONCURRENT', label: '겸직' }, { value: 'LEAVE', label: '휴직' },
  { value: 'RETURN', label: '복직' }, { value: 'RESIGN', label: '퇴사' },
]
const STATUSES = [
  { value: 'PENDING', label: '적용대기' }, { value: 'TODAY', label: '오늘 적용' },
  { value: 'DONE', label: '적용완료' }, { value: 'CANCELED', label: '취소' },
  { value: 'FAILED', label: '적용실패' },
]
const SEED = [
  { id: 31, number: 'A2612-0031', date: '2027-01-01', type: 'TRANSFER', name: '홍길동', employeeNo: '20210115', before: '디지털혁신팀/책임', after: '데이터표준팀/책임', source: '수기', status: 'PENDING', baseDept: '디지털혁신팀', duty: '팀원', rank: '책임', account: '정상', concurrent: 1 },
  { id: 30, number: 'A2612-0030', date: '2027-01-01', type: 'PROMOTION', name: '김철수', employeeNo: '20190302', before: '영업1팀/선임', after: '영업1팀/책임', source: 'HR', status: 'PENDING', baseDept: '영업1팀', duty: '팀원', rank: '책임', account: '정상', concurrent: 0 },
  { id: 24, number: 'A2612-0024', date: '2026-12-12', type: 'CONCURRENT', name: '이영희', employeeNo: '20150701', before: '(원)경영지원팀', after: '(겸)데이터표준TF', source: '수기', status: 'DONE', baseDept: '경영지원팀', duty: '팀원', rank: '책임', account: '정상', concurrent: 1 },
  { id: 19, number: 'A2612-0019', date: '2026-12-10', type: 'LEAVE', name: '박민수', employeeNo: '20200810', before: '재무팀/정상', after: '재무팀/휴직', source: 'HR', status: 'DONE', baseDept: '재무팀', duty: '팀원', rank: '사원', account: '휴직', concurrent: 0 },
  { id: 11, number: 'A2612-0011', date: '2026-12-05', type: 'TRANSFER', name: '최지원', employeeNo: '20220103', before: '영업2팀/사원', after: '영업1팀/사원', source: '수기', status: 'FAILED', baseDept: '영업2팀', duty: '팀원', rank: '사원', account: '정상', concurrent: 0 },
]

export function mount(context) {
  const lifecycle = new AbortController()
  const signal = lifecycle.signal
  const feedback = createFeedback()
  const modal = createModal()
  const initialTab = new URLSearchParams(globalThis.location?.search).get('tab') === 'concurrent' ? 'CONCURRENT' : 'HISTORY'
  let disposeConcurrent
  const state = { rows: SEED.map((row) => ({ ...row })), tab: initialTab, status: '', page: 1, size: 20, selected: new Set() }

  const button = (text, handler, options = {}) => actionButton(text, handler, {
    signal, className: options.className || 'button button-secondary', attrs: options.attrs || {},
  })
  const dateFrom = formInput('date', { id: 'appt-date-from', value: '2026-12-01' })
  const dateTo = formInput('date', { id: 'appt-date-to', value: '2026-12-31' })
  const type = selectControl('appt-type', withAllOption(TYPES.map((item) => ({ value: item.value, label: item.label }))))
  const dept = selectControl('appt-dept', [{ value: '', label: '전사 전체' }, { value: '디지털혁신팀', label: '디지털혁신팀' }, { value: '데이터표준팀', label: '데이터표준팀' }, { value: '영업1팀', label: '영업1팀' }, { value: '영업2팀', label: '영업2팀' }])
  const source = selectControl('appt-source', withAllOption([{ value: 'HR', label: 'HR' }, { value: '수기', label: '수기' }]))
  const status = selectControl('appt-status', withAllOption(STATUSES.map((item) => ({ value: item.value, label: item.label }))))
  const keyword = formInput('search', { id: 'appt-keyword', attrs: { maxlength: '50', placeholder: '성명/사번/발령번호' } })
  const subDept = formInput('checkbox', { id: 'appt-subdept' })

  const tabs = element('div', { className: 'appointment-tabs', attrs: { role: 'tablist', 'aria-label': '인사발령 탭' } })
  const statusCards = element('div', { className: 'appointment-statuses' })
  // [설계서 ③] 적용일 기간 한 칸 + 유형·부서·원천·상태, 둘째 줄 검색어 + [하위부서 포함]
  const rangeField = element('div', { className: 'form-field appointment-range-field', attrs: { role: 'group', 'aria-label': '적용일 기간' } }, [
    element('span', { className: 'form-field-label', text: '적용일' }),
    element('div', { className: 'form-range' }, [dateFrom, element('span', { className: 'form-range-sep', text: '~' }), dateTo]),
  ])
  dateFrom.setAttribute('aria-label', '적용일 시작'); dateTo.setAttribute('aria-label', '적용일 종료')
  const subDeptLabel = element('label', { className: 'form-field-inline appointment-subdept' }, [subDept, element('span', { text: '하위부서 포함' })])
  const search = element('form', { className: 'appointment-filters role-search-form', attrs: { 'aria-label': '발령 검색' } }, [
    rangeField, wrappedFormField('유형', type), wrappedFormField('부서', dept),
    wrappedFormField('원천', source), wrappedFormField('상태', status),
    wrappedFormField('검색어', keyword, { className: 'form-field appointment-search-field' }), subDeptLabel,
  ])
  const filterActions = element('div', { className: 'search-actions search-actions-row' }, [
    button('초기화', resetFilters), element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } }),
  ])
  search.append(filterActions)

  const count = element('span', { className: 'muted', attrs: { 'aria-live': 'polite' } })
  const selectedCount = element('span', { className: 'muted', text: '선택 0건', attrs: { 'aria-live': 'polite' } })
  const applyButton = button('선택 즉시적용', () => void applySelected(), { attrs: { disabled: '' } })
  const cancelButton = button('선택 취소', () => openCancel(), { attrs: { disabled: '' } })
  const newButton = button('신규', () => openEditor(), { className: 'button' })
  const bulkButton = button('일괄등록', () => feedback.show('엑셀 양식 업로드 기능은 범위 확정 후 활성화됩니다.', true))
  const excelButton = button('엑셀', () => feedback.show('엑셀 목록 다운로드를 준비했습니다.'))
  const list = element('div')
  const footer = element('div', { className: 'list-footer' })
  const toolbar = element('div', { className: 'appointment-toolbar' }, [
    element('div', { className: 'appointment-toolbar__summary' }, [element('h2', { text: '발령 목록' }), count]),
    element('div', { className: 'appointment-toolbar__actions' }, [excelButton, bulkButton, newButton]),
  ])
  const selectionToolbar = element('div', { className: 'appointment-selection-toolbar' }, [
    selectedCount, element('div', { className: 'appointment-selection-actions' }, [applyButton, cancelButton]),
  ])
  const panel = element('section', { className: 'panel appointment-list-panel' }, [toolbar, selectionToolbar, list, footer])

  const appointmentPanel = element('div', { attrs: { id: 'appointment-panel', role: 'tabpanel' } }, [
    feedback.node, statusCards,
    element('section', { className: 'search-box', attrs: { 'aria-label': '인사발령 조회 조건' } }, [search]),
    panel,
  ])
  const concurrentPanel = element('div', { attrs: { id: 'appointment-concurrent-panel', role: 'tabpanel', 'aria-labelledby': 'appointment-tab-concurrent', hidden: '' } })

  context.container.append(element('div', { className: 'portal-page appointment-page', attrs: { 'data-layout': '130-column' } }, [
    element('div', { className: 'appointment-heading' }, [
      element('div', {}, [
        element('h1', { className: 'page-title-visually-hidden', text: '인사발령 관리', attrs: { tabindex: '-1' } }),
        element('p', { className: 'page-description', text: '직원의 부서 이동, 승진, 겸직, 휴직·복직·퇴사 발령을 등록하고 이력을 관리합니다.' }),
      ]),
      element('div', { className: 'appointment-heading-actions' }, [
        element('span', { className: 'appointment-screen-id', text: '[UOM_APPT_MGT]' }),
        button('도움말', () => openHelp()),
      ]),
    ]),
    ...(context.preview ? [element('p', { className: 'notice', text: '미리보기 데이터입니다. 변경 내용은 현재 브라우저 화면에서만 유지됩니다.' })] : []),
    tabs, appointmentPanel, concurrentPanel, modal.element,
  ]))

  function resetFilters() {
    dateFrom.value = '2026-12-01'; dateTo.value = '2026-12-31'; type.value = ''; dept.value = ''
    source.value = ''; status.value = ''; keyword.value = ''; subDept.checked = false
    state.status = ''; state.page = 1; renderStatusCards(); render()
  }
  const tabButtons = new Map([
    ['HISTORY', '발령 등록/이력'], ['CONCURRENT', '겸직'], ['PERSONNEL', '휴직/복직/퇴사'],
  ].map(([value, label]) => [value, button(label, () => selectTab(value), {
    className: 'button role-tab',
    attrs: {
      id: `appointment-tab-${value.toLowerCase()}`,
      role: 'tab',
      'aria-controls': value === 'CONCURRENT' ? concurrentPanel.id : appointmentPanel.id,
    },
  })]))
  tabs.append(...tabButtons.values())
  // 겸직 탭은 최초 진입에만 마운트한다. 탭 전환 중에도 조회 조건과 진행 중인 저장을 유지한다.
  function selectTab(value) {
    if (state.tab !== value) {
      state.tab = value
      state.page = 1
      state.selected.clear()
    }
    for (const [key, tab] of tabButtons) {
      const active = key === value
      tab.classList.toggle('is-active', active)
      tab.setAttribute('aria-selected', String(active))
      tab.tabIndex = active ? 0 : -1
    }
    const showConcurrent = value === 'CONCURRENT'
    concurrentPanel.hidden = !showConcurrent
    appointmentPanel.hidden = showConcurrent
    if (showConcurrent) {
      disposeConcurrent ??= mountConcurrentPanel({ ...context, signal, container: concurrentPanel })
    } else {
      appointmentPanel.setAttribute('aria-labelledby', tabButtons.get(value).id)
      render()
    }
  }
  tabs.addEventListener('keydown', (event) => {
    const values = [...tabButtons.keys()]
    const index = values.indexOf(state.tab)
    const next = { ArrowLeft: (index + values.length - 1) % values.length, ArrowRight: (index + 1) % values.length, Home: 0, End: values.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    selectTab(values[next])
    tabButtons.get(values[next]).focus()
  }, { signal })
  function counts() {
    return {
      PENDING: state.rows.filter((row) => row.status === 'PENDING').length,
      TODAY: state.rows.filter((row) => row.status === 'TODAY').length,
      DONE: state.rows.filter((row) => row.status === 'DONE').length,
      CANCELED: state.rows.filter((row) => row.status === 'CANCELED').length,
      FAILED: state.rows.filter((row) => row.status === 'FAILED').length,
    }
  }
  function renderStatusCards() {
    const values = counts()
    statusCards.replaceChildren(...STATUSES.map((item) => {
      const card = element('button', {
        className: `appointment-status-card${state.status === item.value ? ' is-active' : ''}${item.value === 'FAILED' ? ' is-failed' : ''}`,
        attrs: { type: 'button', 'aria-pressed': String(state.status === item.value) },
      }, [element('span', { text: item.label }), element('strong', { text: `${values[item.value]}건` })])
      card.addEventListener('click', () => {
        state.status = state.status === item.value ? '' : item.value
        status.value = state.status; state.page = 1; renderStatusCards(); render()
      }, { signal })
      return card
    }))
  }
  function filteredRows() {
    let rows = state.rows
    if (state.tab === 'PERSONNEL') rows = rows.filter((row) => ['LEAVE', 'RETURN', 'RESIGN'].includes(row.type))
    if (state.status) rows = rows.filter((row) => row.status === state.status)
    if (type.value) rows = rows.filter((row) => row.type === type.value)
    if (dept.value) rows = rows.filter((row) => row.baseDept === dept.value)
    if (source.value) rows = rows.filter((row) => row.source === source.value)
    if (status.value) rows = rows.filter((row) => row.status === status.value)
    if (keyword.value.trim()) {
      const word = keyword.value.trim().toLocaleLowerCase()
      rows = rows.filter((row) => `${row.name} ${row.employeeNo} ${row.number}`.toLocaleLowerCase().includes(word))
    }
    return rows
  }
  function render() {
    const rows = filteredRows()
    const info = paginate(rows, state.page, state.size)
    state.page = info.page
    const tally = (code) => rows.filter((row) => row.status === code).length
    count.textContent = `총 ${rows.length}건 (적용대기 ${tally('PENDING')} / 적용완료 ${tally('DONE')} / 취소 ${tally('CANCELED')} / 실패 ${tally('FAILED')})`
    selectedCount.textContent = `선택 ${state.selected.size}건`
    applyButton.disabled = !state.selected.size
    cancelButton.disabled = !state.selected.size
    const columns = state.tab === 'PERSONNEL'
      ? [
        { title: '선택', render: (row) => appointmentCheck(row) }, { title: '유형', render: (row) => labelOf(TYPES, row.type) },
        { title: '성명', render: (row) => row.name }, { title: '부서', render: (row) => row.baseDept },
        { title: '적용일', render: (row) => row.date }, { title: '복직예정일', render: (row) => row.type === 'LEAVE' ? '2027-02-28' : '-' },
        { title: '계정상태', render: (row) => row.account }, { title: '권한회수 건수', render: (row) => row.account === '휴직' ? '0건' : '회수 예정' },
      ]
      : [
        { title: '선택', render: (row) => appointmentCheck(row) }, { title: '발령번호', render: (row) => row.number },
        { title: '적용일', render: (row) => row.date }, { title: '유형', render: (row) => labelOf(TYPES, row.type) },
        { title: '성명', render: (row) => row.name }, { title: '사번', render: (row) => row.employeeNo },
        { title: '변경 전', render: (row) => row.before }, { title: '변경 후', render: (row) => row.after },
        { title: '원천', render: (row) => row.source === 'HR' ? 'HR' : '수기' },
        { title: '상태', render: (row) => appointmentBadge(row.status) },
      ]
    list.replaceChildren(dataGrid(columns, info.items, {
      caption: state.tab === 'HISTORY' ? '인사발령 목록' : '휴직·복직·퇴사 목록',
      emptyText: '조회된 발령 내역이 없습니다.',
    }))
    renderPagination(footer, { ...info, size: state.size }, (page) => { state.page = page; render() }, (size) => {
      state.size = size; state.page = 1; render()
    }, signal, { ariaLabel: '인사발령 목록 페이지' })
  }
  function appointmentCheck(row) {
    const disabled = row.source === 'HR' || row.status === 'DONE'
    if (row.source === 'HR') return element('span', { className: 'appointment-locked', text: '잠김', attrs: { title: 'HR 원천 발령은 이 화면에서 취소할 수 없습니다.' } })
    const check = formInput('checkbox', { id: `appt-row-${row.id}`, attrs: { 'aria-label': `${row.name} 발령 선택`, ...(disabled ? { disabled: '' } : {}) } })
    check.checked = state.selected.has(row.id)
    check.addEventListener('change', () => {
      if (check.checked) state.selected.add(row.id)
      else state.selected.delete(row.id)
      render()
    }, { signal })
    return check
  }
  function labelOf(options, value) { return options.find((item) => item.value === value)?.label || value }
  function appointmentBadge(value) {
    const item = STATUSES.find((option) => option.value === value)
    return badge(item?.label || value, value === 'FAILED' ? 'is-error' : value === 'DONE' ? 'is-complete' : '')
  }
  async function applySelected() {
    const rows = state.rows.filter((row) => state.selected.has(row.id) && row.status === 'PENDING' && row.source !== 'HR')
    if (!rows.length) return
    if (!globalThis.confirm(`선택한 적용대기 발령 ${rows.length}건의 적용일을 오늘로 바꿔 즉시 반영하시겠습니까?`)) return
    rows.forEach((row) => { row.status = 'DONE'; row.date = '2026-12-13' })
    state.selected.clear(); feedback.show(`${rows.length}건을 즉시 적용했습니다.`); renderStatusCards(); render()
  }
  function openCancel() {
    const requested = state.rows.filter((row) => state.selected.has(row.id))
    const rows = requested.filter((row) => row.status === 'PENDING' && row.source !== 'HR')
    if (!rows.length) { feedback.show('취소할 수 있는 적용대기 발령이 없습니다.', true); return }
    const reason = formInput('text', { id: 'appt-cancel-reason', attrs: { maxlength: '200', placeholder: '취소 사유' } })
    const message = element('p', { text: `선택한 적용대기 발령 ${rows.length}건을 취소합니다. 적용완료/HR 원천은 제외됩니다.` })
    const names = element('ul', { className: 'appointment-cancel-list' }, rows.map((row) => element('li', { text: `${row.number} ${row.name} ${labelOf(TYPES, row.type)} ${row.date} ${row.before} -> ${row.after}` })))
    const form = element('form', { className: 'modal-form' }, [
      message, names, wrappedFormField('취소 사유', reason), element('div', { className: 'modal-actions' }, [
        button('닫기', () => modal.close()), element('button', { className: 'button', text: '발령 취소', attrs: { type: 'submit' } }),
      ]),
    ])
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      if (!reason.value.trim()) { reason.focus(); return }
      rows.forEach((row) => { row.status = 'CANCELED' })
      state.selected.clear(); renderStatusCards(); render(); openResult(rows.map((row) => ({ row, ok: true, text: '취소되었습니다.' })), requested)
    }, { signal })
    modal.open('선택 발령 취소 확인', form)
  }
  /** [설계서 ⑧-2] 처리 결과: 전체 요청·성공·제외·실패 건수와 건별 사유. */
  function openResult(items, requested) {
    const excluded = requested.filter((row) => !items.some((item) => item.row === row))
    const all = [...items, ...excluded.map((row) => ({ row, ok: null, text: row.source === 'HR' ? 'HR 원천은 취소할 수 없습니다.' : '적용대기 상태가 아닙니다.' }))]
    const okCount = items.filter((item) => item.ok).length
    const table = dataGrid([
      { title: '발령번호', render: (item) => item.row.number }, { title: '성명', render: (item) => item.row.name },
      { title: '결과', render: (item) => item.ok === null ? '제외' : item.ok ? '성공' : '실패' }, { title: '사유', render: (item) => item.text },
    ], all, { caption: '처리 결과' })
    modal.open('처리 결과', element('div', { className: 'modal-form' }, [
      element('p', { text: `전체 요청 ${requested.length}건 | 성공 ${okCount}건 | 제외 ${excluded.length}건 | 실패 ${items.length - okCount}건` }),
      table, element('div', { className: 'modal-actions' }, [button('확인', () => modal.close(), { className: 'button' })]),
    ]))
  }
  function openEditor() {
    const message = createFeedback()
    let target = { name: '홍길동', no: '20210115', dept: '디지털혁신팀', rank: '책임', duty: '팀원' }
    const person = formInput('text', { id: 'appt-person', value: '홍길동 (20210115)', attrs: { readonly: '' } })
    const findPerson = button('찾기', () => openPersonPicker((picked) => {
      target = picked; person.value = `${picked.name} (${picked.no})`; refreshPreview(); modal.open('발령 등록', form)
    }))
    const appointmentType = selectControl('appt-edit-type', TYPES.filter(({ value }) => value !== 'CONCURRENT').map((item) => ({ value: item.value, label: `${item.label}(${item.value})` })), { value: 'TRANSFER' })
    const applyDate = formInput('date', { id: 'appt-edit-date', value: '2027-01-01' })
    const evidence = formInput('text', { id: 'appt-evidence', value: '인사-2026-1201', attrs: { maxlength: '100' } })
    const toDept = formInput('text', { id: 'appt-to-dept', value: '데이터표준팀 (DEPT_0141)', attrs: { maxlength: '100' } })
    const rank = selectControl('appt-rank', [{ value: '책임', label: '책임' }, { value: '선임', label: '선임' }, { value: '사원', label: '사원' }], { value: '책임' })
    const duty = selectControl('appt-duty', [{ value: '팀원', label: '팀원' }, { value: '팀장', label: '팀장' }], { value: '팀원' })
    const reason = element('textarea', { className: 'form-control', attrs: { id: 'appt-reason', rows: '3', maxlength: '200' } })
    reason.value = '차세대 데이터 표준 조직 신설에 따른 이동'
    const preview = element('div', { className: 'appointment-preview', attrs: { 'aria-live': 'polite' } })
    const counter = element('span', { className: 'muted' })
    const typeRows = []
    /** 유형에 따라 필요한 입력만 보이게 한다(설계서 ⑦: 이동=부서, 승진=직급·직책). */
    const needs = { TRANSFER: ['dept', 'rank'], PROMOTION: ['rank'], LEAVE: [], RETURN: [], RESIGN: [] }
    function refreshPreview() {
      const kind = appointmentType.value
      const parts = [`부서 ${target.dept} -> ${needs[kind].includes('dept') ? toDept.value.replace(/ \(.*\)/, '') : target.dept}`,
        `직급 ${target.rank} -> ${rank.value}`, `직책 ${target.duty} -> ${duty.value}`]
      preview.textContent = parts.join(' | ')
      for (const [key, node] of typeRows) node.hidden = !needs[kind].includes(key)
      counter.textContent = `${reason.value.length}/200`
    }
    const form = element('form', { className: 'appointment-editor modal-form' }, [
      message.node,
      element('h3', { text: '1. 대상자와 발령 유형' }),
      element('div', { className: 'appointment-editor-grid' }, [
        wrappedFormField('대상자', person), element('div', { className: 'appointment-inline-action' }, [findPerson]),
        wrappedFormField('발령유형', appointmentType), wrappedFormField('적용일', applyDate),
        wrappedFormField('근거번호', evidence), wrappedFormField('발령번호', element('input', { className: 'form-control', attrs: { value: '저장 시 자동 채번', readonly: '' } })),
      ]),
      element('h3', { text: '2. 변경 내용' }),
      element('div', { className: 'appointment-editor-grid' }, [
        wrappedFormField('변경 후 부서', toDept, { className: 'form-field js-need-dept' }), button('겸직 탭으로 이동', () => { modal.close(); selectTab('CONCURRENT'); tabButtons.get('CONCURRENT').focus() }),
        wrappedFormField('변경 후 직급', rank), wrappedFormField('변경 후 직책', duty),
        wrappedFormField('계정 상태', element('input', { className: 'form-control', attrs: { value: '변경 없음', readonly: '' } })),
      ]),
      element('h3', { text: '3. 변경 전 -> 변경 후 미리보기' }), preview,
      wrappedFormField('발령사유', reason), counter,
      element('div', { className: 'modal-actions' }, [
        button('취소', () => modal.close()), button('사전검증', () => { const problem = validate(); message.show(problem || '사전 검증을 통과했습니다.', Boolean(problem)) }),
        element('button', { className: 'button', text: '저장', attrs: { type: 'submit' } }),
      ]),
    ])
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      const problem = validate()
      if (problem) { message.show(problem, true); return }
      modal.close(); feedback.show('인사발령을 저장했습니다.'); renderStatusCards(); render()
    }, { signal })
    function validate() {
      const kind = appointmentType.value
      if (!applyDate.value) return '적용일을 입력해 주세요.'
      if (needs[kind].includes('dept') && !toDept.value.trim()) return '변경 후 부서를 입력해 주세요.'
      if (!reason.value.trim()) return '발령사유를 입력해 주세요.'
      return ''
    }
    typeRows.push(['dept', form.querySelector('.js-need-dept')])
    for (const control of [appointmentType, toDept, rank, duty, reason]) control.addEventListener('input', refreshPreview, { signal })
    refreshPreview()
    modal.open('발령 등록', form)
  }
  function openPersonPicker(onPick = () => {}) {
    const keywordControl = formInput('search', { id: 'appt-picker-keyword', value: '홍', attrs: { maxlength: '50' } })
    const deptControl = selectControl('appt-picker-dept', [{ value: '', label: '전사 전체' }, { value: '디지털혁신팀', label: '디지털혁신팀' }])
    const statusControl = selectControl('appt-picker-status', [{ value: 'NORMAL', label: '정상' }, { value: 'LEAVE', label: '휴직' }])
    let picked = null
    const table = dataGrid([
      { title: '선택', render: (row) => button('선택', () => { picked = row; feedback.show(`${row.name} 선택`) }) },
      { title: '사번', render: (row) => row.no }, { title: '성명', render: (row) => row.name },
      { title: '원소속', render: (row) => row.dept }, { title: '직급/직책', render: (row) => row.role },
      { title: '상태', render: (row) => row.status }, { title: '겸직', render: (row) => row.concurrent },
    ], [
      { no: '20210115', name: '홍길동', dept: '디지털혁신팀', role: '책임/팀원', status: '정상', concurrent: '1건' },
      { no: '20210388', name: '홍민아', dept: '영업2팀', role: '선임/팀원', status: '휴직', concurrent: '-' },
    ], { caption: '대상자 선택' })
    const form = element('div', { className: 'modal-form' }, [
      element('div', { className: 'appointment-picker-search' }, [wrappedFormField('부서', deptControl), wrappedFormField('상태', statusControl), wrappedFormField('검색어', keywordControl), button('조회', () => {})]),
      table,
      element('p', { className: 'notice', text: '휴직 중인 직원은 복직 발령만 낼 수 있습니다. 퇴사자는 목록에 나오지 않습니다.' }),
      element('div', { className: 'modal-actions' }, [button('취소', () => modal.close()), button('선택', () => { if (picked) onPick({ name: picked.name, no: picked.no, dept: picked.dept, rank: picked.role.split('/')[0], duty: picked.role.split('/')[1] }); else modal.close() }, { className: 'button' })]),
    ])
    modal.open('대상자 선택', form)
  }
  function openHelp() {
    const sections = [
      ['1. 화면설명', '직원의 부서 이동, 승진, 겸직, 휴직, 복직, 퇴사 발령을 등록하고 적용일과 이력을 관리합니다.'],
      ['2. 사용법', '상태 건수를 누르면 해당 상태로 조회합니다. 신규에서 발령을 등록합니다. 겸직의 등록·수정·해제는 겸직 탭을 사용합니다.'],
      ['3. 용어설명', '원소속은 주 소속 부서이고 겸직은 원소속 외 추가 부서입니다. 적용대기는 적용일이 오지 않은 예약 발령입니다.'],
    ]
    modal.open('도움말', element('div', { className: 'modal-form appointment-help' }, [
      ...sections.map(([title, text]) => element('section', {}, [element('h3', { text: title }), element('p', { text })])),
      element('div', { className: 'modal-actions' }, [button('닫기', () => modal.close())]),
    ]))
  }

  search.addEventListener('submit', (event) => { event.preventDefault(); state.page = 1; state.selected.clear(); render() }, { signal })
  renderStatusCards()
  selectTab(initialTab)

  function dispose() {
    context.signal?.removeEventListener('abort', dispose)
    disposeConcurrent?.()
    lifecycle.abort()
    if (modal.element.open) modal.close()
  }
  context.signal?.addEventListener('abort', dispose, { once: true })
  if (context.signal?.aborted) dispose()
  return dispose
}

/*
 * [코드 리뷰]
 * - 데이터 흐름: 발령과 휴직 탭은 화면 예제를 표시하고 겸직 탭은 겸직 API에서 목록을 불러온다.
 * [초보자 핵심 개념]
 * 1) 탭을 처음 방문할 때 마운트하면 발령 이력을 열 때 겸직 API를 호출하지 않아도 된다.
 * 2) 화면 종료 시 겸직 패널의 정리 함수를 호출해 그 안의 요청과 이벤트도 함께 종료한다.
 */
