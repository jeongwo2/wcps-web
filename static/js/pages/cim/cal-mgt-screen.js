/**
 * @fileName cal-mgt-screen.js
 * @description 법정·임시 공휴일을 검색하고 등록·수정·삭제한다.
 * @see 기준정보 관리 > 공휴일 관리 (CIM_CAL_MGT)
 * @중요기능 연도·구분·이름 검색, 변경 대기·저장·취소, 공휴일 내보내기
 * @dependencies ../../components/list/list-toolbar.js, ../../features/calendar/calendar-service.js
 *               ../../components/form/button.js, ../../components/ui/modal.js, ../../components/widgets/download.js
 *               ../../common/dom.js, ../../components/form/form-field.js, ../../components/kit/screen-kit.js
 *               ../../components/kit/admin-kit.js, ../../common/csv.js
 * @연계API master/business-calendars
 * @history 2026.11.17 휴일구분을 법정·임시로 변경하고 설명 항목을 추가
 * @history 2026.11.17 첨부 화면 기준 검색·목록·일괄 저장 UI 적용
 */
import { createCalendarStore, HOLIDAY_TYPES, LEGACY_HOLIDAY } from '../../features/calendar/calendar-service.js'
import { actionButton } from '../../components/form/button.js'
import { openReasonDialog } from '../amm/menu-tree/dialogs.js'
import { createModal } from '../../components/ui/modal.js'
import { downloadCsv } from '../../components/widgets/download.js'
import { element } from '../../common/dom.js'
import { formInput, inputControl, selectControl, wrappedFormField } from '../../components/form/form-field.js'
import { createFeedback, renderPagination, paginate, todayKey } from '../../components/kit/screen-kit.js'
import { createMonthCalendar } from './cal-mgt/month-calendar.js'
import { validateFields } from '../../components/kit/admin-kit.js'
import { createTabs } from '../../components/ui/tabs.js'
import { holidayMap, businessDaysOfRange } from '../../features/calendar/business-days.js'
import { mountBusinessCalcTab } from './cal-mgt/business-calc-tab.js'
import { mountDeadlineTab } from './cal-mgt/deadline-tab.js'

const DEFAULT_PAGE_SIZE = 50 // 설계서: 한 해 휴일이 20~30건이라 한 페이지 50건 [확인 필요]
const WEEKDAY_NAMES = ['일', '월', '화', '수', '목', '금', '토']
const weekdayOf = (key) => WEEKDAY_NAMES[new Date(`${key}T00:00:00`).getDay()]
const YN = [{ value: 'N', label: '아니오' }, { value: 'Y', label: '예' }]
const CATEGORY_FIELDS = [{ value: '', label: '구분 선택' }, ...HOLIDAY_TYPES]
const WORK_STATE = '쉬는 날' // 근무지정 유형이 서버에 생기기 전까지 모든 휴일은 쉬는 날
const NO_API_REASON = '해당 기능은 서버 API 확정 후 사용할 수 있습니다.'
const DATE = /^\d{4}-\d{2}-\d{2}$/
const FIELDS = [
  { name: 'calType', label: '휴일구분', type: 'select', options: CATEGORY_FIELDS, required: true },
  { name: 'name', label: '공휴일명', required: true, max: 100 },
  { name: 'startDate', label: '휴일날짜', type: 'date', required: true, pattern: DATE },
  { name: 'endDate', label: '종료일', type: 'date', required: true, pattern: DATE },
  { name: 'repeatYn', label: '매년 반복', type: 'select', options: YN, required: true },
  { name: 'remark', label: '설명', type: 'textarea', max: 500, wide: true },
]

/**
 * @description 공휴일 구분 코드를 화면에 표시할 명칭으로 변환한다.
 * @사용처 같은 파일의 이벤트·목록 콜백.
 */
function holidayLabel(value) {
  if (value === LEGACY_HOLIDAY) return '분류 보완 필요'
  return HOLIDAY_TYPES.find((type) => type.value === value)?.label || value
}

/**
 * @description 날짜를 목록에 사용할 표시 형식으로 변환한다.
 * @사용처 같은 파일의 이벤트·목록 콜백.
 */
function dateLabel(row) {
  return row.startDate === row.endDate ? row.startDate : `${row.startDate} ~ ${row.endDate}`
}

/**
 * @name mount
 * @param {Object} context - 라우터 컨테이너·요청 함수·신호·라우트 정보
 * @returns {Function} 화면 종료 시 사용하는 정리 함수
 */
export function mount(context) {
  const { signal } = context
  const store = createCalendarStore(context)
  const modal = createModal()
  const feedback = createFeedback()
  const pendingCreates = []
  const pendingUpdates = new Map()
  const pendingDeletes = new Set()
  const selectedIds = new Set()
  let baseRows = []
  let filters = { year: '', calType: '', name: '' }
  let page = 1
  let pageSize = DEFAULT_PAGE_SIZE
  let loading = false
  let disposed = false

  const thisYear = todayKey().slice(0, 4)
  const yearField = inputControl('number', { id: 'holiday-filter-year', className: 'form-control', label: '연도', value: thisYear, attrs: { min: '1900', max: '2100', step: '1', placeholder: '연도' } })
  const categoryField = selectControl('holiday-filter-type', [{ value: '', label: '-전체-' }, ...HOLIDAY_TYPES])
  const nameField = inputControl('search', { id: 'holiday-filter-name', className: 'form-control', label: '휴일명', attrs: { maxlength: '100', placeholder: '휴일명' } })
  const systemField = selectControl('holiday-filter-system', [{ value: 'WCP', label: 'WCPS 포털' }])
  const moreFields = element('div', { className: 'code-mgt-more', attrs: { hidden: '' } }, [wrappedFormField('유형', categoryField)])
  const moreButton = actionButton('상세조건 v', () => { moreFields.hidden = !moreFields.hidden; moreButton.textContent = moreFields.hidden ? '상세조건 v' : '상세조건 ^' }, { signal, className: 'button button-secondary' })
  const resetButton = element('button', { className: 'button button-secondary', text: '초기화', attrs: { type: 'reset' } })
  const searchForm = element('form', { className: 'role-search-form', attrs: { role: 'search', 'aria-label': '공휴일 검색' } }, [
    wrappedFormField('대상시스템', systemField), wrappedFormField('연도', yearField), wrappedFormField('휴일명', nameField),
    element('div', { className: 'search-actions' }, [moreButton, resetButton, element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } })]),
    moreFields,
  ])
  const count = element('h2', { attrs: { 'aria-live': 'polite' } })
  const selectedCount = element('span', { className: 'muted', attrs: { 'aria-live': 'polite' }, text: '선택 0건' })
  const listBox = element('div')
  const footer = element('div', { className: 'list-footer' })
  const addButton = actionButton('휴일 등록', () => openEditor(), { signal, className: 'button' })
  const editButton = actionButton('수정', () => { const row = visibleRows().find((item) => selectedIds.has(String(item.id))); if (row) openEditor(row) }, { signal, className: 'button button-secondary' })
  const deleteButton = actionButton('삭제', stageSelectedDeletes, { signal, className: 'button button-danger' })
  const cancelButton = actionButton('취소', () => void cancelChanges(), { signal, className: 'button button-secondary' })
  const exportButton = actionButton('엑셀', exportCsv, { signal, className: 'button button-secondary' })
  const disabledAction = (text) => { const button = element('button', { className: 'button button-secondary', text, attrs: { type: 'button', disabled: '', title: NO_API_REASON } }); return button }
  const importMenu = element('details', { className: 'cal-mgt-import' }, [
    element('summary', { className: 'button button-secondary', text: '가져오기 v' }),
    element('div', { className: 'cal-mgt-import-menu' }, [disabledAction('공공데이터 불러오기'), disabledAction('전년도 사내휴일 복사')]),
  ])
  const workdayButton = disabledAction('근무일 지정')
  const historyButton = disabledAction('변경이력')
  const summary = element('p', { className: 'muted cal-mgt-summary', attrs: { 'aria-live': 'polite' } })
  const saveButton = actionButton('저장', confirmSave, { signal, className: 'button' })
  const changeText = element('span', { className: 'muted', attrs: { role: 'status' } })
  const footerBar = element('div', { className: 'role-detail-actions sys-mgt-footer' }, [
    element('div', { className: 'toolbar-group' }, [historyButton]), element('div', { className: 'form-actions-end' }, [changeText, cancelButton, saveButton]),
  ])
  const calendar = createMonthCalendar({
    signal, today: todayKey(),
    holidaysOf: (key) => visibleRows().find((row) => !pendingDeletes.has(String(row.id)) && row.startDate <= key && key <= row.endDate) ?? null,
    onPick: (key, row) => { if (row) { selectedIds.clear(); selectedIds.add(String(row.id)); page = Math.floor(visibleRows().sort(byDate).findIndex((item) => item === row) / pageSize) + 1; renderList() } else openEditor(null, key) },
  })
  const holidayBody = [
    element('section', { className: 'search-box' }, [searchForm]),
    element('div', { className: 'map-usr-workspace cal-mgt-workspace' }, [
      element('section', { className: 'panel' }, [calendar.node, summary]),
      element('section', { className: 'panel' }, [
        element('div', { className: 'map-usr-detail-toolbar' }, [count, element('div', { className: 'toolbar-group' }, [importMenu, addButton, exportButton])]),
        element('div', { className: 'toolbar-group code-mgt-selection' }, [selectedCount, editButton, deleteButton, workdayButton]),
        listBox, footer,
      ]),
    ]),
    footerBar,
  ]
  const tabs = createTabs({
    label: '공휴일 관리 탭', items: ['휴일', '업무 마감일', '영업일 계산'], signal,
    // 저장 전 변경이 있으면 탭을 옮기기 전에 버릴지 묻는다(설계서 이동 확인).
    beforeSelect: () => !hasChanges() || globalThis.confirm(`저장하지 않은 변경 ${changeCount()}건이 있습니다. 버리고 이동할까요?`),
    onSelect: (index, panel) => {
      if (index > 0 && hasChanges()) discardChanges()
      if (panel.childElementCount) return
      if (index === 1) mountDeadlineTab({ panel })
      if (index === 2) mountBusinessCalcTab({ panel, store, signal, today: todayKey(), request: context.preview ? null : context.request })
    },
  })
  tabs.element.classList.add('profile-standard-tabs') // UI 표준 탭(밑줄형, 공통코드 관리 등과 동일)
  tabs.element.querySelector(':scope > section').append(...holidayBody)
  const root = element('div', { className: 'portal-page holiday-management-page' }, [feedback.node, tabs.element, modal.element])
  context.container.append(root)
  const byDate = (a, b) => (a.startDate < b.startDate ? -1 : a.startDate > b.startDate ? 1 : 0)

  /**
   * @description 변경 대기 항목이 있는지 검사해 저장·취소 작업의 활성 상태를 판단한다.
   * @사용처 같은 파일의 updateButtons(), cancelChanges(), saveChanges().
   */
  const changeCount = () => pendingCreates.length + pendingUpdates.size + pendingDeletes.size
  function discardChanges() { pendingCreates.splice(0); pendingUpdates.clear(); pendingDeletes.clear(); selectedIds.clear(); renderList() }
  const hasChanges = () => pendingCreates.length > 0 || pendingUpdates.size > 0 || pendingDeletes.size > 0
  /**
   * @description 화면 검색 컨트롤의 현재 값을 조회 조건으로 모은다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  const currentFilters = () => ({
    year: yearField.value ? String(Number(yearField.value)) : '',
    calType: categoryField.value,
    name: nameField.value.trim(),
  })

  /**
   * @description 조회·편집·선택 상태에 맞춰 작업 버튼의 활성 여부를 갱신한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, renderList(), load().
   */
  function updateButtons() {
    selectedCount.textContent = `선택 ${selectedIds.size}건`
    editButton.disabled = loading || selectedIds.size !== 1
    const added = pendingCreates.length
    const modified = pendingUpdates.size
    const removed = pendingDeletes.size
    changeText.textContent = hasChanges() ? `변경 ${added + modified + removed}건 (추가 ${added} / 수정 ${modified} / 삭제 ${removed})` : ''
    calendar.show()
    updateSummary()
    // 조회 중 생성된 체크박스도 조회 완료 후 다시 선택할 수 있도록 잠금을 함께 갱신한다.
    listBox.querySelectorAll('input[type="checkbox"]').forEach((checkbox) => { checkbox.disabled = loading })
    addButton.disabled = loading
    deleteButton.disabled = loading || selectedIds.size === 0
    cancelButton.disabled = loading
    exportButton.disabled = loading
    saveButton.disabled = loading || !hasChanges()
    searchForm.querySelectorAll('input, select, button').forEach((control) => { control.disabled = loading })
    root.setAttribute('aria-busy', String(loading))
  }

  /**
   * @description 현재 검색 조건에 해당 항목이 포함되는지 판정한다.
   * @사용처 같은 파일의 visibleRows()에서 참조.
   */
  /** 달력 아래 영업일 요약: 저장된 값과 '저장하면' 바뀔 값을 나란히 보여 준다. */
  function updateSummary() {
    const { year, month } = calendar.current()
    const saved = holidayMap(baseRows)
    const future = holidayMap(visibleRows().filter((row) => !pendingDeletes.has(String(row.id))))
    const last = new Date(year, month, 0).getDate()
    const pair = (start, end) => {
      const now = businessDaysOfRange(start, end, saved)
      const next = businessDaysOfRange(start, end, future)
      return now === next ? `${now}일` : `${now}일 (저장하면 ${next}일)`
    }
    const mm = String(month).padStart(2, '0')
    summary.textContent = `${year}년 영업일 ${pair(`${year}-01-01`, `${year}-12-31`)} / ${month}월 영업일 ${pair(`${year}-${mm}-01`, `${year}-${mm}-${String(last).padStart(2, '0')}`)} · 업무 마감일은 [업무 마감일] 탭에서 확인합니다.`
  }

  function matchesFilters(row) {
    const search = filters.name.toLocaleLowerCase()
    if (filters.calType && row.calType !== filters.calType) return false
    if (search && !row.name.toLocaleLowerCase().includes(search)) return false
    if (filters.year) {
      const start = `${filters.year}-01-01`
      const nextYear = `${Number(filters.year) + 1}-01-01`
      if (!(row.startDate < nextYear && row.endDate >= start)) return false
    }
    return true
  }

  /**
   * @description 검색 조건과 저장 대기 변경을 반영해 현재 표시할 행을 고른다.
   * @사용처 같은 파일의 renderList(), load(), exportCsv().
   */
  function visibleRows() {
    const rows = baseRows
      .map((row) => pendingUpdates.get(String(row.id)) || row)
      .filter(matchesFilters)
    return [...rows, ...pendingCreates.filter(matchesFilters)]
  }

  /**
   * @description 변경 대기 행이 신규·수정·삭제 중 어느 상태인지 표시값으로 반환한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  function rowStatus(row) {
    const id = String(row.id)
    if (pendingDeletes.has(id)) return '삭제 대기'
    if (pendingCreates.some((item) => String(item.id) === id)) return '추가 대기'
    return pendingUpdates.has(id) ? '수정 대기' : ''
  }

  /**
   * @description 현재 조회 결과와 선택·페이지 상태를 목록 영역에 반영한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, load(), stageSelectedDeletes().
   */
  function renderList() {
    const rows = visibleRows().sort(byDate)
    const info = paginate(rows, page, pageSize)
    page = info.page
    const legal = rows.filter((row) => row.calType === 'LEGAL_HOLIDAY').length
    count.textContent = `총 ${rows.length}건 (법정 ${legal} / 임시 ${rows.filter((row) => row.calType === 'TEMPORARY_HOLIDAY').length})`

    const selectAll = element('input', { attrs: { type: 'checkbox', 'aria-label': '현재 페이지 전체 선택' } })
    selectAll.checked = info.items.length > 0 && info.items.every((row) => selectedIds.has(String(row.id)))
    selectAll.indeterminate = info.items.some((row) => selectedIds.has(String(row.id))) && !selectAll.checked
    selectAll.disabled = loading || info.items.length === 0
    selectAll.addEventListener('change', () => {
      info.items.forEach((row) => {
        const id = String(row.id)
        if (selectAll.checked) selectedIds.add(id)
        else selectedIds.delete(id)
      })
      renderList()
    }, { signal })

    const head = element('tr', {}, [
      element('th', { attrs: { scope: 'col' } }, [selectAll]),
      ...['일자', '휴일명', '유형', '근무여부', '저장상태'].map((title) =>
        element('th', { text: title, attrs: { scope: 'col' } })),
    ])
    const body = element('tbody')
    if (!info.items.length) {
      body.append(element('tr', {}, [
        element('td', { className: 'empty-cell', text: '조회된 공휴일이 없습니다.', attrs: { colspan: '6' } }),
      ]))
    }
    info.items.forEach((row) => {
      const id = String(row.id)
      const checkbox = element('input', {
        attrs: { type: 'checkbox', 'aria-label': `${dateLabel(row)} ${row.name} 선택` },
      })
      checkbox.checked = selectedIds.has(id)
      checkbox.disabled = loading
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) selectedIds.add(id)
        else selectedIds.delete(id)
        updateButtons()
      }, { signal })
      const date = actionButton(`${dateLabel(row)} (${weekdayOf(row.startDate)})`, () => openEditor(row), {
        signal,
        className: 'text-button text-button-link',
        attrs: { 'aria-label': `${row.name} 공휴일 수정` },
      })
      body.append(element('tr', { className: pendingDeletes.has(id) ? 'is-pending-delete' : '' }, [
        element('td', { className: 'holiday-check-cell' }, [checkbox]),
        element('td', {}, [date]),
        element('td', { text: row.name }),
        element('td', { text: holidayLabel(row.calType) }),
        element('td', { text: WORK_STATE }),
        element('td', { className: 'holiday-status-cell', text: rowStatus(row).replace(' 대기', '').replace('추가', '신규').replace('수정', '변경') || '저장됨' }),
      ]))
    })
    const table = element('table', { className: 'simple-table compact-table holiday-table' }, [
      element('thead', {}, [head]),
      body,
    ])
    listBox.replaceChildren(element('div', { className: 'table-scroll table-frame holiday-table-frame' }, [table]))
    renderPagination(footer, { ...info, size: pageSize }, (nextPage) => {
      page = nextPage
      renderList()
    }, (size) => {
      pageSize = size
      page = 1
      renderList()
    }, signal, { className: 'pagination-footer list-footer', ariaLabel: '공휴일 목록 페이지' })
    updateButtons()
  }

  /**
   * @description 현재 조회 조건으로 데이터를 읽고 목록·상세·오류 상태를 갱신한다.
   * @사용처 같은 파일의 cancelChanges(), saveChanges(), 이벤트·목록 콜백.
   */
  async function load() {
    loading = true
    updateButtons()
    try {
      const result = await store.list(filters)
      if (disposed) return false
      baseRows = result.content
      page = Math.min(page, Math.max(1, Math.ceil(visibleRows().length / pageSize)))
      renderList()
      feedback.show('')
      return true
    } catch (error) {
      if (!disposed) {
        baseRows = []
        renderList()
        feedback.show(error.message, true)
      }
      return false
    } finally {
      if (!disposed) { loading = false; updateButtons() }
    }
  }

  /**
   * @description 선택한 항목 또는 신규 항목의 입력 팝업을 열고 저장 동작을 연결한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  function openEditor(row, defaultDate = todayKey()) {
    if (loading) return
    const current = row
      ? pendingUpdates.get(String(row.id)) || row
      : { calType: '', name: '', startDate: defaultDate, endDate: defaultDate, repeatYn: 'N', remark: '' }
    const controls = FIELDS.map((field, index) => {
      const id = `holiday-field-${index}`
      let control
      if (field.type === 'select') control = selectControl(id, field.options, { value: current[field.name] })
      else if (field.type === 'textarea') control = element('textarea', { className: 'form-control', attrs: { id, rows: '3', maxlength: String(field.max) } })
      else control = formInput(field.type || 'text', { id, attrs: { maxlength: String(field.max || 100) } })
      if (field.type !== 'select') control.value = current[field.name] ?? ''
      if (field.required) control.required = true
      return { field, control }
    })
    const message = createFeedback()
    const form = element('form', { className: 'modal-form', attrs: { 'aria-label': '공휴일 등록·수정', novalidate: '' } }, [
      message.node,
      element('div', { className: 'detail-form-grid' }, controls.map(({ field, control }) =>
        wrappedFormField(field.label, control, { className: field.wide ? 'form-field grid-full' : 'form-field' }))),
      element('div', { className: 'modal-actions' }, [
        actionButton('취소', () => modal.close(), { signal, className: 'button button-secondary' }),
        element('button', { className: 'button', text: '변경 대기', attrs: { type: 'submit' } }),
      ]),
    ])
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      if (loading) return
      const input = Object.fromEntries(controls.map(({ field, control }) => [field.name, control.value.trim()]))
      try {
        validateFields(FIELDS, input)
        if (input.endDate < input.startDate) throw new Error('종료일은 휴일날짜보다 빠를 수 없습니다.')
        if (row && pendingCreates.some((item) => String(item.id) === String(row.id))) {
          Object.assign(pendingCreates.find((item) => String(item.id) === String(row.id)), input)
        } else if (row) {
          pendingUpdates.set(String(row.id), { ...row, ...input })
        } else {
          pendingCreates.push({ ...input, id: `draft-${Date.now()}` })
        }
        modal.close()
        renderList()
        feedback.show('변경 대기 목록에 반영했습니다. 하단 저장을 눌러 저장해 주세요.')
      } catch (error) {
        message.show(error.message, true)
      }
    }, { signal })
    modal.open(`공휴일 ${row ? '수정' : '추가'}`, form)
  }

  /**
   * @description 선택 행들을 삭제 대기로 표시하고 변경·선택 상태를 갱신한다.
   * @사용처 같은 파일의 mount()에서 참조.
   */
  function stageSelectedDeletes() {
    if (loading || !selectedIds.size) return
    for (const id of selectedIds) {
      if (id.startsWith('draft-')) {
        const index = pendingCreates.findIndex((row) => String(row.id) === id)
        if (index >= 0) pendingCreates.splice(index, 1)
      } else {
        pendingDeletes.add(id)
        pendingUpdates.delete(id)
      }
    }
    selectedIds.clear()
    renderList()
    feedback.show('선택한 공휴일을 삭제 대기 목록에 담았습니다. 저장 후 반영됩니다.')
  }

  /**
   * @description 미저장 입력·변경 대기값을 버리고 저장 기준 상태로 되돌린다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  async function cancelChanges() {
    if (loading) return
    if (hasChanges() && !globalThis.confirm('저장하지 않은 변경사항을 취소하시겠습니까?')) return
    pendingCreates.splice(0)
    pendingUpdates.clear()
    pendingDeletes.clear()
    selectedIds.clear()
    await load()
    feedback.show('미저장 변경사항과 선택을 취소했습니다.')
  }

  /**
   * @description 현재 조회·선택 조건의 데이터를 CSV로 만들어 다운로드한다.
   * @사용처 같은 파일의 mount()에서 참조.
   */
  function exportCsv() {
    const headers = ['휴일날짜', '휴일명', '휴일구분', '휴일설명']
    const data = visibleRows().map((row) => [dateLabel(row), row.name, holidayLabel(row.calType), row.remark])
    downloadCsv(headers, data, 'business-calendar.csv')
  }

  /**
   * @description 저장 대기 변경을 검증해 저장하고 관련 목록과 기준 상태를 갱신한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  function confirmSave() {
    if (loading || !hasChanges()) return
    openReasonDialog(modal, {
      title: '공휴일 변경 저장', reasonLabel: '변경 사유', confirmText: '저장', quick: [],
      lines: [`추가 ${pendingCreates.length}건 / 수정 ${pendingUpdates.size}건 / 삭제 ${pendingDeletes.size}건`],
      onConfirm: (reason) => {
        if (reason.trim().length < 5) { feedback.show('변경 사유를 5자 이상 입력해 주세요.', true); return }
        void saveChanges(reason)
      },
    })
  }

  async function saveChanges(reason) {
    if (loading || !hasChanges()) return
    const updates = [...pendingUpdates].map(([id, input]) => ({ ...input, id }))
    const deleted = [...pendingDeletes].map((id) => baseRows.find((row) => String(row.id) === id))
    const isSingle = (row) => row.repeatYn === 'N' && row.startDate === row.endDate
    const supported = pendingCreates.every(isSingle) && deleted.every((row) => row?.version && isSingle(row))
      && updates.every((row) => {
        const old = baseRows.find((item) => String(item.id) === row.id)
        return old?.version && isSingle(old) && isSingle(row) && old.startDate === row.startDate
      })
    if (!context.preview && !supported) {
      feedback.show('반복이 없는 하루 일정만 일괄 저장할 수 있습니다. 날짜를 바꾸려면 기존 일정을 삭제하고 다시 등록해 주세요.', true)
      return
    }
    loading = true
    updateButtons()
    try {
      await store.saveBatch({
        creates: pendingCreates, reason,
        updates: updates.map((row) => ({ ...row, version: baseRows.find((item) => String(item.id) === row.id)?.version })),
        deletes: [...pendingDeletes].map((id) => ({ id, version: baseRows.find((row) => String(row.id) === id)?.version })),
      })
      discardChanges()
      if (await load()) feedback.show('공휴일 변경사항을 저장했습니다.')
    } catch (error) {
      await load()
      feedback.show(`공휴일 저장 중 오류가 발생했습니다. ${error.message}`, true)
    } finally {
      if (!disposed) { loading = false; updateButtons() }
    }
  }

  searchForm.addEventListener('submit', (event) => {
    event.preventDefault()
    if (hasChanges() && !globalThis.confirm(`저장하지 않은 변경 ${changeCount()}건이 있습니다. 버리고 이동할까요?`)) return
    if (hasChanges()) discardChanges()
    const year = yearField.value ? Number(yearField.value) : null
    try {
      validateFields([{ name: 'year', label: '연도', type: 'number', min: 1900, max: 2100 }], { year })
      filters = currentFilters()
      selectedIds.clear()
      page = 1
      void load()
    } catch (error) {
      feedback.show(error.message, true)
      yearField.focus()
    }
  }, { signal })

  resetButton.addEventListener('click', () => { setTimeout(() => { if (!hasChanges()) { filters = currentFilters(); selectedIds.clear(); page = 1; void load() } }, 0) }, { signal })
  filters = currentFilters()
  void load()
  return () => {
    disposed = true
    if (modal.element.open) modal.close()
  }
}

/*
 * [코드 리뷰]
 * - 데이터 흐름: 검색 → 공휴일 목록 → 변경 대기 → 저장/취소; 저장 API 는 건별 요청으로 기존 계약을 재사용한다.
 * - 재사용 공통 모듈: 공통 HTTP 요청, DOM·Modal·표 페이징·검증·CSV 다운로드.
 * - 기존 HOLIDAY 자료는 분류 보완 필요로 표시하며, 편집 시 법정/임시 분류를 선택해야 저장된다.
 * [초보자 핵심 개념]
 * 1) 변경 대기 목록은 저장 전 데이터를 분리해 사용자가 취소할 수 있게 한다.
 * 2) 연도 검색은 서버 요청 조건으로 전달해 최근 100건 밖의 데이터도 찾는다.
 */
