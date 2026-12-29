/**
 * @fileName log-screen-kit.js
 * @description 운영감사 이력 화면(접속·개인정보·감사·차단 등)의 설계서 공통 골격을 설정만으로 구성한다.
 *              ① 화면 설명·도움말(경로는 공통 레이아웃) ② 탭·검색(기간 빠른 선택) ③ 요약·칩·정렬·내려받기 ④ 목록(행 선택·방향키)
 *              ⑤ 상세 ⑥ 부가 정보 ⑦ 조회 기준 푸터
 * @see pages/oam/log-lgn-screen.js (설정 예시)
 * @중요기능 기간 검증(시작일>종료일, 최대 일수), 클라이언트 필터·칩 집계·정렬, 읽기 전용 상세 패널, 추가 탭(집계 표)
 * @dependencies ../common/dom.js, ./button.js, ./form-field.js, ./modal.js, ./screen-kit.js, ./tabs.js
 *               ./download.js, ../common/csv.js, ../common/date.js, ../config/constants.js
 * @연계API 없음; config.store.list(filters) 를 호출한다. (서버 API 는 화면이 store 로 주입)
 * @history 2026.12.27 설계서(관리자 30종) 기준 이력 화면 공통 골격 신규 작성
 */
import { element } from '../../common/dom.js'
import { actionButton } from '../form/button.js'
import { formInput, selectControl, withAllOption, wrappedFormField } from '../form/form-field.js'
import { createModal } from '../ui/modal.js'
import { createFeedback, dataGrid, paginate, renderPagination } from './screen-kit.js'
import { createTabs } from '../ui/tabs.js'
import { downloadBlob, downloadCsv } from '../widgets/download.js'
import { addDays, todayKey } from '../../common/date.js'
import { SERVICE_UNAVAILABLE_MESSAGE } from '../../config/constants.js'

const DAY_MS = 86400000
const QUICK_RANGES = Object.freeze([{ label: '오늘', days: 0 }, { label: '7일', days: 6 }, { label: '31일', days: 30 }])
const SELECT_ALL = '__ALL__'

/** 열 render 결과(노드 가능)를 CSV 용 문자열로 바꾼다. */
const cellText = (value) => (value instanceof globalThis.Node ? value.textContent : String(value ?? ''))

/** 'YYYY-MM-DD' 두 날짜 사이의 일수(양 끝 포함)를 구한다. */
const spanDays = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1

/** 조회 기준 시각(KST) 문자열 'YYYY-MM-DD HH:mm' 을 만든다. */
function nowKst() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'short' }).format(new Date())
}

/**
 * @name buildFilterControl
 * @description 필터 정의(text/select/check)를 입력 컨트롤로 만든다.
 * @param {Object} filter - 필터 정의
 * @param {string} id - 컨트롤 id
 * @returns {HTMLElement} 입력 컨트롤
 */
function buildFilterControl(filter, id) {
  if (filter.type === 'select') return selectControl(id, withAllOption(filter.options))
  if (filter.type === 'check') return element('input', { attrs: { id, type: 'checkbox' } })
  return formInput('search', { id, attrs: { maxlength: String(filter.max ?? 100), placeholder: filter.placeholder || '' } })
}

/** 컨트롤의 현재 값을 문자열로 읽는다(체크박스는 'Y'/''). */
const readControl = (control) => (control.type === 'checkbox' ? (control.checked ? 'Y' : '') : control.value.trim())

/**
 * @name mountLogScreen
 * @description 설계서 기준 이력 화면을 container 에 그린다.
 * @param {Object} options - container, preview, signal, route, config
 * @returns {Function} 화면 종료 시 사용하는 정리 함수
 */
export function mountLogScreen({ container, preview, signal, route, config }) {
  const {
    description, help, notice, store, embedded = false, initialFilters = {}, filters = [], period = {}, chip, sorts = [], columns, rowTone, rowKey = (row) => row.id,
    flags = [], enrich, dateField, topNodes = [], onReady, onRowDblClick, detail, footerLinks = [], retentionNote = '', exportName, entityName = '이력', mainTabTitle = '접속 이력', extraTabs = [], pageSize = 20,
  } = config
  const feedback = createFeedback()
  const modal = createModal()
  const state = { raw: [], rows: [], flags: new Set(), page: 1, size: pageSize, chip: SELECT_ALL, sort: sorts[0]?.value, selected: null, queriedAt: '', loaded: false }
  let disposed = false
  let loadSeq = 0
  state.visible = []

  // ---------- ① 경로 + 도움말 ----------
  const helpButton = actionButton('도움말', () => openHelp(), { signal, className: 'button button-secondary', attrs: { 'aria-haspopup': 'dialog' } })
  const heading = element('div', { className: 'log-screen-heading' }, [
    ...(!embedded ? [element('h1', { className: 'page-title-visually-hidden', text: route?.title || '', attrs: { tabindex: '-1' } })] : []),
    element('p', { className: 'page-description', text: description }),
  ])

  /** 도움말 팝업: 화면설명·사용법·용어설명 3구역을 보여 준다. */
  function openHelp() {
    const section = (title, lines) => element('section', { className: 'log-help-section' }, [
      element('h3', { text: title }), element('ul', {}, lines.map((line) => element('li', { text: line }))),
    ])
    modal.open(`도움말 · ${route?.title || entityName}`, element('div', { className: 'log-help' }, [
      section('1. 화면설명', help.overview), section('2. 사용법 (따라하기)', help.steps), section('3. 용어설명', help.terms),
    ]))
  }

  // ---------- ② 검색 영역 ----------
  const today = todayKey()
  const defaultFrom = preview || period.defaultDays === undefined ? '' : addDays(today, -(period.defaultDays - 1))
  const defaultTo = preview || period.defaultDays === undefined ? '' : today
  const fromInput = formInput('date', { id: 'log-from' })
  const toInput = formInput('date', { id: 'log-to' })
  fromInput.value = defaultFrom
  toInput.value = defaultTo
  const filterControls = filters.map((filter, index) => ({ filter, control: buildFilterControl(filter, `log-filter-${index}`) }))
  // 화면 간 전달한 조회 조건은 첫 조회에만 적용하고 초기화는 기존 기본값을 사용한다.
  filterControls.forEach(({ filter, control }) => {
    const value = initialFilters[filter.name] ?? filter.defaultValue
    if (value === undefined) return
    if (control.type === 'checkbox') control.checked = Boolean(value)
    else control.value = value
  })
  const periodError = element('p', { className: 'field-error', attrs: { role: 'alert', hidden: '' } })
  const quickBox = element('span', { className: 'toolbar-group log-quick' }, (period.quick || QUICK_RANGES).map((range) => actionButton(range.label, () => {
    const { from, to } = range.range ? range.range() : { from: addDays(todayKey(), -range.days), to: todayKey() }
    fromInput.value = from
    toInput.value = to
    periodError.hidden = true
  }, { signal, className: 'button button-secondary' })))
  const submitButton = element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } })
  const resetButton = actionButton('초기화', () => resetFilters(), { signal, className: 'button button-secondary' })
  const searchForm = element('form', { className: 'detail-form-grid search-grid log-search', attrs: { 'aria-label': `${entityName} 검색` } }, [
    wrappedFormField('기간', element('span', { className: 'log-period' }, [fromInput, element('span', { text: '~' }), toInput, quickBox]), { className: 'form-field grid-full' }),
    ...filterControls.map(({ filter, control }) => wrappedFormField(filter.label, control)),
    periodError,
    element('div', { className: 'search-actions grid-full' }, [resetButton, submitButton]),
  ])

  /** 조건을 기본값으로 되돌린다. 목록은 그대로 둔다(설계서 2.4.2). */
  function resetFilters() {
    fromInput.value = defaultFrom
    toInput.value = defaultTo
    filterControls.forEach(({ filter, control }) => { if (control.type === 'checkbox') control.checked = false; else control.value = filter.defaultValue ?? '' })
    state.chip = SELECT_ALL
    state.flags.clear()
    periodError.hidden = true
  }

  /** 기간·필터를 검증하고 { 이름: 값 } 으로 모은다. 규칙 위반 시 안내 문구와 함께 예외를 던진다. */
  function readFilters() {
    const values = Object.fromEntries(filterControls.map(({ filter, control }) => [filter.name, readControl(control)]))
    values.fromDate = fromInput.value
    values.toDate = toInput.value
    if (values.fromDate && values.toDate && values.fromDate > values.toDate) { fromInput.focus(); throw new Error('시작일이 종료일보다 늦습니다.') }
    const limit = period.maxDaysOf ? period.maxDaysOf(values) : period.maxDays
    if (limit && values.fromDate && values.toDate && spanDays(values.fromDate, values.toDate) > limit) {
      throw new Error(period.limitMessage || `조회 기간은 최대 ${limit}일입니다.`)
    }
    filterControls.forEach(({ filter }) => {
      const message = filter.validate?.(values[filter.name])
      if (message) throw new Error(message)
    })
    return values
  }

  // ---------- ③ 요약 · 칩 · 정렬 · 내려받기 ----------
  const total = element('strong', { attrs: { 'aria-live': 'polite' } })
  const chipBox = element('span', { className: 'log-chips', attrs: { role: 'group', 'aria-label': `${chip?.label || '구분'} 선택` } })
  const flagBox = element('span', { className: 'log-chips', attrs: { role: 'group', 'aria-label': '점검 조건(겹쳐 선택)' } })
  const sortSelect = sorts.length ? selectControl('log-sort', sorts.map(({ value, label }) => ({ value, label }))) : null
  const exportButton = actionButton(config.exportLabel || '내려받기(CSV)', () => void exportResults(), { signal, className: 'button button-secondary' })
  const summaryBar = element('div', { className: 'log-summary' }, [
    element('span', {}, ['총 ', total, '건']), chipBox, flagBox,
    ...(sortSelect ? [element('label', { className: 'log-sort' }, ['정렬 ', sortSelect])] : []), exportButton, helpButton, // 도움말은 별도 줄 없이 목록 위 요약 줄 끝에 둔다
  ])
  const noticeLine = element('p', { className: 'log-notice muted', text: notice || '' })

  // ---------- ④ 목록 ----------
  const gridBox = element('div', { className: 'log-grid', attrs: { 'aria-busy': 'false' } })
  const footer = element('div', { className: 'list-footer' })
  const emptyHint = '조회 결과가 없습니다. 기간을 넓히거나 조건을 줄여 보세요.'

  // ---------- ⑤⑥ 상세 ----------
  const detailBox = element('div', { className: 'log-detail' })
  const queryNote = element('span', { className: 'muted' })
  const detailToggle = actionButton('접기', () => {
    detailBox.hidden = !detailBox.hidden
    detailToggle.textContent = detailBox.hidden ? '펼치기' : '접기'
  }, { signal, className: 'button button-secondary' })
  const linkBox = element('span', { className: 'toolbar-group' }, footerLinks.map((link) => actionButton(link.label, () => link.run(), { signal, className: 'button button-secondary' })))
  const footBar = element('div', { className: 'log-foot' }, [queryNote, element('span', { className: 'toolbar-group' }, [detailToggle, linkBox])])

  /** 키-값 표(읽기 전용). 값은 textContent 로만 넣는다. */
  const kvTable = (items) => element('dl', { className: 'log-kv' }, items.flatMap(([label, value]) => [
    element('dt', { text: label }), element('dd', {}, [value instanceof globalThis.Node ? value : document.createTextNode(String(value ?? '-') || '-')]),
  ]))

  /** 선택 행의 상세(⑤)와 부가 정보(⑥)를 그린다. 선택이 없으면 안내 문구를 보인다. */
  function renderDetail() {
    const row = state.rows.find((item) => rowKey(item) === state.selected)
    if (!detail || !row) {
      detailBox.replaceChildren(element('p', { className: 'muted', text: `목록에서 ${entityName}을(를) 선택하면 상세가 표시됩니다.` }))
      return
    }
    const side = detail.side?.(row, ctx)
    const panels = [element('section', { className: 'panel log-detail-main' }, [
      element('h2', { text: detail.title(row) }), kvTable(detail.items(row)),
      ...(detail.note ? [element('p', { className: 'muted', text: detail.note })] : []),
    ])]
    if (side) {
      const actions = (side.actions || []).map((action) => actionButton(action.label, () => action.run(row), {
        signal, className: 'button button-secondary', attrs: action.disabledReason ? { disabled: '', title: action.disabledReason } : {},
      }))
      panels.push(element('section', { className: 'panel log-detail-side' }, [
        element('h2', { text: side.title }), kvTable(side.items), element('div', { className: 'toolbar-group' }, actions),
      ]))
    }
    detailBox.replaceChildren(...panels)
  }

  // ---------- 목록 계산 · 렌더 ----------
  /** 서버가 처리하지 않는 조건(필터의 match)과 칩·정렬을 적용해 화면 행을 만든다. */
  function applyClientRules(values) {
    const linked = chip?.filterName
    const passes = (row, filter) => !filter.match || !values[filter.name] || filter.match(row, values[filter.name])
    // 칩이 조건 하나를 대신하는 화면(chip.filterName)은 그 조건을 뺀 결과로 칩 건수를 센다.
    // 서버가 기간 조건을 받지 않는 화면(dateField)은 일자(YYYY-MM-DD)를 화면에서 거른다.
    const inPeriod = (row) => !dateField || ((!values.fromDate || String(row[dateField]).slice(0, 10) >= values.fromDate) && (!values.toDate || String(row[dateField]).slice(0, 10) <= values.toDate))
    let rows = state.raw.filter((row) => inPeriod(row) && filters.every((filter) => filter.name === linked || passes(row, filter)))
    state.visible = rows
    if (linked) rows = rows.filter((row) => passes(row, filters.find((filter) => filter.name === linked)))
    if (chip && !linked && state.chip !== SELECT_ALL) rows = rows.filter((row) => chip.of(row) === state.chip)
    rows = rows.filter((row) => flags.every((flag) => !state.flags.has(flag.value) || flag.of(row)))
    const sorter = sorts.find((item) => item.value === state.sort)
    if (sorter) rows = [...rows].sort(sorter.compare)
    state.rows = rows
  }

  /** 칩(전체+구분별 건수)을 다시 그린다. 건수는 칩 적용 전 결과 기준이다. */
  function renderChips() {
    renderFlags()
    if (!chip) return
    if (chip.filterName) { renderLinkedChips(); return }
    const counts = new Map()
    state.visible.forEach((row) => counts.set(chip.of(row), (counts.get(chip.of(row)) || 0) + 1))
    const items = [{ value: SELECT_ALL, label: '전체', count: state.visible.length }, ...chip.items.map((item) => ({ ...item, count: counts.get(item.value) || 0 }))]
    chipBox.replaceChildren(...items.map((item) => actionButton(`${item.label} ${item.count.toLocaleString('ko-KR')}`, () => {
      state.chip = item.value
      state.page = 1
      render(readFiltersSafe())
    }, { signal, className: `button log-chip${state.chip === item.value ? ' is-active' : ' button-secondary'}`, attrs: { 'aria-pressed': String(state.chip === item.value) } })))
  }

  /** 칩이 조회 조건(select) 하나를 바꾸는 화면: 칩 클릭 = 그 조건 변경(서버 재조회 없이 즉시 반영). */
  function renderLinkedChips() {
    const target = filters.find((filter) => filter.name === chip.filterName)
    const current = state.lastValues?.[chip.filterName] ?? ''
    chipBox.replaceChildren(...chip.items.map((item) => {
      const count = state.visible.filter((row) => !item.value || target.match(row, item.value)).length
      const on = current === item.value
      return actionButton(`${item.label} ${count.toLocaleString('ko-KR')}`, () => {
        filterControls.find(({ filter }) => filter.name === chip.filterName).control.value = item.value
        state.lastValues = { ...state.lastValues, [chip.filterName]: item.value }
        state.page = 1
        render(state.lastValues)
      }, { signal, className: `button log-chip${on ? ' is-active' : ' button-secondary'}`, attrs: { 'aria-pressed': String(on) } })
    }))
  }

  /** 점검 칩(겹쳐 선택, AND 조건)을 그린다. 건수는 칩 적용 전 결과 기준이다. */
  function renderFlags() {
    flagBox.replaceChildren(...flags.map((flag) => {
      const on = state.flags.has(flag.value)
      return actionButton(`${flag.label} ${state.visible.filter(flag.of).length.toLocaleString('ko-KR')}`, () => {
        if (on) state.flags.delete(flag.value); else state.flags.add(flag.value)
        state.page = 1
        render(readFiltersSafe())
      }, { signal, className: `button log-chip${on ? ' is-active' : ' button-secondary'}`, attrs: { 'aria-pressed': String(on) } })
    }))
  }

  /** 입력 도중 검증 실패 값으로 렌더가 막히지 않도록 마지막으로 조회한 조건을 쓴다. */
  const readFiltersSafe = () => state.lastValues || {}

  /** 현재 상태(칩·정렬·페이지)로 ③④⑤를 다시 그린다. */
  function render(values) {
    applyClientRules(values)
    total.textContent = state.rows.length.toLocaleString('ko-KR')
    renderChips()
    exportButton.disabled = !state.rows.length
    const info = paginate(state.rows, state.page, state.size)
    state.page = info.page
    if (!info.items.some((row) => rowKey(row) === state.selected)) state.selected = info.items[0] ? rowKey(info.items[0]) : null
    gridBox.replaceChildren(dataGrid(columns, info.items, { emptyText: emptyHint, rowKey, selectedKey: state.selected }))
    decorateRows(info.items)
    renderPagination(footer, { ...info, size: state.size }, (page) => { state.page = page; render(values) },
      (size) => { state.size = size; state.page = 1; render(values) }, signal, { ariaLabel: `${entityName} 목록 페이지` })
    renderDetail()
  }

  /** 행에 선택(클릭·방향키)과 상태 색(rowTone)을 붙인다. 이벤트는 표 한 곳에서만 받는다(위임). */
  function decorateRows(items) {
    const table = gridBox.querySelector('table')
    if (!table) return
    table.querySelectorAll('tbody tr').forEach((tr, index) => {
      if (!items[index]) return
      tr.dataset.index = String(index)
      tr.tabIndex = index === 0 ? 0 : -1
      const tone = rowTone?.(items[index])
      if (tone) tr.classList.add(tone)
    })
    table.addEventListener('click', (event) => selectByElement(event.target.closest('tr'), items), { signal })
    table.addEventListener('dblclick', (event) => {
      const index = event.target.closest('tr')?.dataset.index
      if (onRowDblClick && index !== undefined) onRowDblClick(items[Number(index)])
    }, { signal })
    table.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
      event.preventDefault()
      const current = items.findIndex((row) => rowKey(row) === state.selected)
      const next = Math.min(items.length - 1, Math.max(0, current + (event.key === 'ArrowDown' ? 1 : -1)))
      state.selected = rowKey(items[next])
      table.querySelectorAll('tbody tr').forEach((tr, index) => tr.classList.toggle('is-selected', index === next))
      table.querySelectorAll('tbody tr')[next]?.focus()
      renderDetail()
    }, { signal })
  }

  /** 클릭한 tr 을 선택 행으로 바꾼다. */
  function selectByElement(tr, items) {
    if (!tr?.dataset.index) return
    state.selected = rowKey(items[Number(tr.dataset.index)])
    tr.parentElement.querySelectorAll('tr').forEach((item) => item.classList.toggle('is-selected', item === tr))
    renderDetail()
  }

  /** 서버 조회 후 목록·탭 숫자·조회 기준 시각을 갱신한다. 이전 요청의 늦은 응답은 버린다. */
  async function load() {
    const seq = ++loadSeq
    let values
    try { values = readFilters() } catch (error) { periodError.textContent = error.message; periodError.hidden = false; return }
    periodError.hidden = true
    state.lastValues = values
    state.page = 1
    submitButton.disabled = true
    gridBox.setAttribute('aria-busy', 'true')
    try {
      // match 가 있는 조건은 화면에서만 거르므로 저장소(서버)에는 보내지 않는다.
      const serverValues = Object.fromEntries(Object.entries(values).filter(([name]) => !filters.some((filter) => filter.name === name && filter.match)))
      const rows = await store.list(serverValues)
      if (disposed || seq !== loadSeq) return
      state.raw = enrich ? enrich(rows) : rows
      state.loaded = true
      feedback.show('')
      queryNote.textContent = `조회 기준: ${nowKst()} (KST)${retentionNote ? `   ${retentionNote}` : ''}`
      render(values)
      extraPanels.forEach((panel) => panel.refresh())
    } catch (error) {
      if (disposed || seq !== loadSeq) return
      state.raw = []
      gridBox.replaceChildren()
      footer.replaceChildren()
      total.textContent = '-'
      feedback.show(error.message === SERVICE_UNAVAILABLE_MESSAGE ? error.message : `${entityName}을(를) 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.`, true)
    } finally {
      if (!disposed && seq === loadSeq) { submitButton.disabled = false; gridBox.setAttribute('aria-busy', 'false') }
    }
  }

  /** 현재 조회 결과(칩·정렬 적용 후)를 CSV 로 내려받는다. */
  async function exportResults() {
    if (config.exportRequest) {
      try {
        const file = await config.exportRequest(readFilters())
        if (file && !disposed) downloadBlob(file.blob, file.name)
      } catch (error) { if (!disposed) feedback.show(error.message, true) }
      return
    }
    const rows = state.rows.map((row) => columns.map((column) => cellText(column.render(row))))
    downloadCsv(columns.map((column) => column.title), rows, `${exportName || 'log'}.csv`)
  }

  // ---------- 추가 탭(집계 표) ----------
  /** 추가 탭 하나를 만든다. 데이터는 state.raw(기간 조건 조회 결과)에서 tab.build 가 계산한다. */
  function createExtraPanel(tab, panel) {
    const controls = (tab.filters || []).map((filter, index) => ({ filter, control: buildFilterControl(filter, `log-${tab.key}-${index}`) }))
    const form = element('form', { className: 'detail-form-grid search-grid log-search', attrs: { 'aria-label': `${tab.title} 검색` } }, [
      ...controls.map(({ filter, control }) => wrappedFormField(filter.label, control)),
      element('div', { className: 'search-actions grid-full' }, [element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } })]),
    ])
    const summary = element('p', { className: 'log-extra-summary' })
    const body = element('div', { className: 'log-grid' })
    const values = () => Object.fromEntries(controls.map(({ filter, control }) => [filter.name, readControl(control)]))
    controls.forEach(({ filter, control }) => { if (filter.defaultValue !== undefined) control.value = filter.defaultValue })
    /** 현재 조건으로 집계를 다시 계산해 표를 그린다. */
    const refresh = () => {
      const result = tab.build(state.raw, values(), ctx)
      summary.textContent = result.summary
      body.replaceChildren(dataGrid(result.columns, result.rows, { emptyText: tab.emptyText }))
      return result
    }
    form.addEventListener('submit', (event) => { event.preventDefault(); refresh() }, { signal })
    panel.append(element('div', { className: 'search-box' }, [form]), element('section', { className: 'panel' }, [summary, body, element('p', { className: 'muted', text: tab.note || '' })]))
    return { refresh }
  }

  const extraPanels = []
  /** 탭의 [이력] 버튼용: 주 탭으로 돌아가 조건을 넣고 다시 조회한다. */
  const openMain = (patch = {}) => {
    filterControls.forEach(({ filter, control }) => {
      if (!(filter.name in patch)) return
      if (control.type === 'checkbox') control.checked = Boolean(patch[filter.name])
      else control.value = patch[filter.name]
    })
    tabs?.element.querySelector(':scope > ul a')?.click()
    void load().then(refreshTabCounts)
  }
  const ctx = { openMain, rows: () => state.raw, reload: () => load().then(refreshTabCounts) }
  const tabTitles = [mainTabTitle, ...extraTabs.map((tab) => tab.title)]
  const mainPanelNodes = [element('section', { className: 'search-box' }, [searchForm]), feedback.node, summaryBar, noticeLine, gridBox, footer, detailBox, footBar]
  // 추가 탭이 없는 화면은 탭 UI 없이 본문만 보여 준다.
  const tabs = extraTabs.length ? createTabs({
    label: `${entityName} 구분`, items: tabTitles, signal,
    /** 탭 선택 시 패널을 처음 한 번만 채운다(주 탭은 본문, 추가 탭은 집계 표). */
    onSelect: (index, panel) => {
      if (panel.childElementCount) return
      if (index === 0) { panel.append(...mainPanelNodes); return }
      const created = createExtraPanel(extraTabs[index - 1], panel)
      extraPanels.push(created)
      created.refresh()
    },
  }) : null
  tabs?.element.classList.add('profile-standard-tabs') // UI 표준 탭(밑줄형)
  /** 탭 제목 옆에 경고 대상 건수를 붙인다(showCount 탭만). */
  function refreshTabCounts() {
    extraTabs.forEach((tab, index) => {
      const link = tabs?.element.querySelectorAll(':scope > ul a')[index + 1]
      if (!tab.showCount || !link) return
      const defaults = Object.fromEntries((tab.filters || []).map((f) => [f.name, f.defaultValue ?? '']))
      link.textContent = `${tab.title} (${tab.build(state.raw, defaults, ctx).rows.length})`
    })
  }

  container.append(element('div', { className: 'portal-page log-screen' }, [
    heading, ...topNodes, ...(preview && !embedded ? [element('p', { className: 'notice', text: '미리보기 데이터입니다. 변경 내용은 현재 브라우저 화면에서만 유지됩니다.' })] : []),
    ...(tabs ? [tabs.element] : mainPanelNodes), modal.element,
  ]))
  searchForm.addEventListener('submit', (event) => { event.preventDefault(); void load().then(refreshTabCounts) }, { signal })
  sortSelect?.addEventListener('change', () => { state.sort = sortSelect.value; state.page = 1; render(readFiltersSafe()) }, { signal })
  renderDetail()
  onReady?.(ctx)
  void load().then(refreshTabCounts)
  return () => { disposed = true; tabs?.dispose(); if (modal.element.open) modal.close() }
}

/*
 * [코드 리뷰]
 * - 기능: 설계서의 이력 화면 골격(경로·도움말·탭·검색·칩·정렬·목록·상세·푸터)을 config 로 구성한다.
 * - 데이터 흐름: 조회 → store.list(서버 조건) → state.raw → (클라이언트 필터·칩·정렬) → state.rows → 페이지 → 표·상세. 추가 탭은 state.raw 를 집계한다.
 * - 개선점: TODO:[개선안] 서버 페이징·요약 API(summary) 제공 시 칩 건수·총건수를 서버 값으로 교체한다.
 * [초보자 핵심 개념]
 * 1) 이벤트 위임: 행마다 리스너를 달지 않고 표 하나에서 클릭을 받아 대상 행을 찾는다.
 * 2) 요청 순번(loadSeq): 느린 이전 응답이 새 결과를 덮어쓰지 않도록 번호로 걸러낸다.
 */
