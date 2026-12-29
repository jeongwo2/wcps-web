/**
 * @fileName concurrent-screen.js
 * @description 인사발령의 겸직 탭에서 사용자별 부서·직책과 적용 기간을 관리한다.
 * @사용처 조직·사용자 관리 > 인사발령 관리 > 겸직
 * @연계API concurrent-service.js
 * @history 2026.11.20 신규 구현
 * @history 2026.12.28 인사발령 관리의 겸직 탭으로 통합
 */
import { element } from '../../common/dom.js'
import { formatDate, todayKey } from '../../common/date.js'
import { isRequired } from '../../common/validate.js'
import { actionButton } from '../../components/form/button.js'
import { formInput, selectControl, wrappedFormField } from '../../components/form/form-field.js'
import { createModal } from '../../components/ui/modal.js'
import { badge, createFeedback, dataGrid, paginate, renderPagination } from '../../components/kit/screen-kit.js'
import { createConcurrentService } from '../../features/organization/concurrent-service.js'
import { getSession } from '../../core/auth/session.js'
import { downloadCsv } from '../../components/widgets/download.js'

const APPOINTMENT_TYPES = [
  { value: '', label: '전체 유형' }, { value: 'NEW', label: '신규 겸직' },
  { value: 'CHANGE', label: '겸직 변경' }, { value: 'CANCEL', label: '겸직 해제' },
]
const SOURCES = [
  { value: '', label: '전체 소속·처리구분' }, { value: 'HR', label: '인사 등록' },
  { value: 'DEPT', label: '부서 요청' }, { value: 'MANUAL', label: '수기 등록' },
]
const STATUSES = [
  { value: '', label: '전체 상태' }, { value: 'ACTIVE', label: '적용 중' },
  { value: 'SCHEDULED', label: '시작 예정' }, { value: 'ENDED', label: '종료' },
  { value: 'CANCELED', label: '해제' },
]
export function mountConcurrentPanel(context) {
  const lifecycle = new AbortController()
  const signal = lifecycle.signal
  const service = createConcurrentService({ ...context, signal })
  // 화면 진입은 인사발령 메뉴에서 검사하고, 겸직 편집 버튼은 기존 겸직 메뉴 권한을 사용한다. API는 관리자 권한을 별도로 검증한다.
  const canManage = context.preview || getSession().permissions.includes('UOM_CONCURRENT_MGT')
  const feedback = createFeedback()
  const modal = createModal()
  const state = {
    rows: [], page: 1, size: 20, departments: [], duties: [], ready: false,
    selected: new Set(),
    dateFrom: '', dateTo: '', appointmentType: '', department: '', source: '', status: '', keyword: '',
  }
  let generation = 0
  let disposed = false
  let actionPending = false
  let saving = false
  const active = () => !disposed && !signal.aborted
  modal.element.addEventListener('cancel', (event) => { if (saving) event.preventDefault() }, { signal })
  modal.element.addEventListener('click', (event) => {
    if (saving && (event.target === modal.element || event.target.closest('.modal-close'))) event.stopImmediatePropagation()
  }, { signal, capture: true })
  const button = (text, handler, options = {}) => actionButton(text, handler, { signal, className: 'button button-secondary', ...options })

  const department = selectControl('concurrent-dept', [{ value: '', label: '전체 부서' }])
  const dateFrom = formInput('date', { id: 'concurrent-date-from', attrs: { 'aria-label': '임용 시작일' } })
  const dateTo = formInput('date', { id: 'concurrent-date-to', attrs: { 'aria-label': '임용 종료일' } })
  const appointmentType = selectControl('concurrent-type', APPOINTMENT_TYPES)
  const source = selectControl('concurrent-source', SOURCES)
  const status = selectControl('concurrent-status', STATUSES)
  const keyword = formInput('search', { id: 'concurrent-search', attrs: { maxlength: '50', placeholder: '성명 · 사번 · 부서' } })

  const statusCards = element('div', { className: 'concurrent-statuses', attrs: { 'aria-label': '겸직 상태 현황' } })
  const filters = element('form', { className: 'concurrent-filters search-box', attrs: { 'aria-label': '겸직 검색' } }, [
    wrappedFormField('시작일', dateFrom), wrappedFormField('종료일', dateTo),
    wrappedFormField('겸직 유형', appointmentType),
    wrappedFormField('겸직 부서', department),
    wrappedFormField('등록 소속', source),
    wrappedFormField('처리 상태', status),
    wrappedFormField('검색', keyword, { className: 'form-field concurrent-search-field' }),
  ])
  const searchAction = element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } })
  // [CSS 표준] 버튼은 공통 .search-actions (초기화 → 조회 순서, 우측 끝)
  filters.append(element('div', { className: 'search-actions' }, [
    button('초기화', resetFilters),
    searchAction,
  ]))

  const count = element('span', { className: 'muted', attrs: { 'aria-live': 'polite' } })
  const selectionCount = element('span', { className: 'muted', attrs: { 'aria-live': 'polite' }, text: '선택 0건' })
  const list = element('div')
  const footer = element('div', { className: 'list-footer' })
  const cancelSelected = button('선택 해제', () => void cancelRows(), { className: 'button button-secondary', attrs: { disabled: '', title: '선택한 겸직을 해제합니다.' } })
  const create = button('겸직 등록', () => openEditor(), {
    className: 'button',
    attrs: canManage ? { disabled: '' } : { disabled: '', title: '겸직 등록 권한이 없습니다.' },
  })
  const exportButton = button('엑셀 다운로드', exportCsv, { className: 'button button-secondary' })
  const retryOptions = button('선택 목록 다시 조회', () => void loadOptions())
  const retrySection = element('span', { attrs: { hidden: '' } }, [retryOptions])
  const toolbar = element('div', { className: 'concurrent-toolbar' }, [
    element('div', { className: 'concurrent-toolbar__summary' }, [
      element('h2', { text: '겸직 목록' }), count, selectionCount,
    ]),
    element('div', { className: 'concurrent-toolbar__actions' }, [retrySection, cancelSelected, exportButton, create]),
  ])
  const listPanel = element('section', { className: 'panel' }, [toolbar, list, footer])

  context.container.append(element('div', { className: 'concurrent-page' }, [
    feedback.node,
    statusCards,
    element('section', { className: 'panel', attrs: { 'aria-label': '겸직 조회 조건' } }, [
      element('h2', { className: 'section-title', text: '검색 조건' }), filters,
    ]),
    listPanel,
    modal.element,
  ]))

  function todayStatus(row) {
    if (row.status === 'CANCELED') return 'CANCELED'
    const today = todayKey()
    if (row.startDate && row.startDate > today) return 'SCHEDULED'
    if (row.endDate && row.endDate < today) return 'ENDED'
    return 'ACTIVE'
  }
  function rowType(row) { return row.appointmentType || (row.id ? 'NEW' : '') }
  function rowSource(row) { return row.source || 'HR' }
  function filteredRows() {
    let rows = state.rows
    if (state.dateFrom) rows = rows.filter((row) => !row.endDate || row.endDate >= state.dateFrom)
    if (state.dateTo) rows = rows.filter((row) => row.startDate && row.startDate <= state.dateTo)
    if (state.appointmentType) rows = rows.filter((row) => rowType(row) === state.appointmentType)
    if (state.department) rows = rows.filter((row) => String(row.deptId) === String(state.department))
    if (state.source) rows = rows.filter((row) => rowSource(row) === state.source)
    if (state.status) rows = rows.filter((row) => todayStatus(row) === state.status)
    if (state.keyword) {
      const word = state.keyword.toLocaleLowerCase()
      rows = rows.filter((row) => `${row.userName || ''} ${row.employeeNumber || ''} ${row.deptName || ''}`.toLocaleLowerCase().includes(word))
    }
    return rows
  }
  function renderStatusCards() {
    const concurrent = state.rows
    const counts = {
      ACTIVE: concurrent.filter((row) => todayStatus(row) === 'ACTIVE').length,
      SCHEDULED: concurrent.filter((row) => todayStatus(row) === 'SCHEDULED').length,
      ENDED: concurrent.filter((row) => todayStatus(row) === 'ENDED').length,
      CANCELED: concurrent.filter((row) => todayStatus(row) === 'CANCELED').length,
    }
    const cards = [
      ['ACTIVE', '적용 중'], ['SCHEDULED', '시작 예정'], ['ENDED', '종료'], ['CANCELED', '해제'],
    ]
    statusCards.replaceChildren(...cards.map(([value, label]) => {
      const card = element('button', {
        className: `concurrent-status-card${state.status === value ? ' is-active' : ''}`,
        attrs: { type: 'button', 'aria-pressed': String(state.status === value) },
      }, [
        element('span', { text: label }),
        element('strong', { text: String(counts[value]).toLocaleString('ko-KR') }),
      ])
      card.addEventListener('click', () => {
        state.status = state.status === value ? '' : value
        status.value = state.status
        state.page = 1
        renderStatusCards()
        render()
      }, { signal })
      return card
    }))
  }
  function render() {
    const rows = filteredRows()
    const info = paginate(rows, state.page, state.size)
    state.page = info.page
    const displayRows = info.items.map((row, index) => ({
      ...row,
      __displayNo: (state.page - 1) * state.size + index + 1,
    }))
    count.textContent = `전체 ${info.total.toLocaleString('ko-KR')}건`
    selectionCount.textContent = `선택 ${state.selected.size}건`
    cancelSelected.disabled = !canManage || actionPending || !state.selected.size
    const columns = [
      { title: '선택', className: 'concurrent-selection', render: (row) => {
        const check = formInput('checkbox', { id: `concurrent-row-${row.id}`, attrs: { 'aria-label': `${row.userName || ''} 선택` } })
        check.checked = state.selected.has(row.id)
        check.addEventListener('change', () => {
          if (check.checked) state.selected.add(row.id)
          else state.selected.delete(row.id)
          render()
        }, { signal })
        return check
      } },
      { title: 'No', className: 'concurrent-center', render: (row) => row.__displayNo },
      { title: '사번', className: 'concurrent-center', render: (row) => row.employeeNumber || row.userId || '' },
      { title: '성명', className: 'concurrent-left', render: (row) => row.userName || '' },
      { title: '소속 부서', className: 'concurrent-left', render: (row) => row.baseDeptName || row.deptName || '' },
      { title: '겸직 부서', className: 'concurrent-left', render: (row) => row.deptName || '' },
      { title: '직책', className: 'concurrent-left', render: (row) => state.duties.find((item) => item.code === row.dutyCode)?.name || row.dutyCode || '' },
      { title: '임용 유형', className: 'concurrent-center', render: (row) => APPOINTMENT_TYPES.find((item) => item.value === rowType(row))?.label || '신규 겸직' },
      { title: '등록 소속', className: 'concurrent-center', render: (row) => SOURCES.find((item) => item.value === rowSource(row))?.label || '인사 등록' },
      { title: '적용 기간', className: 'concurrent-center', render: (row) => `${row.startDate || ''} ~ ${row.endDate || '기한 없음'}` },
      { title: '처리 상태', render: (row) => {
        const value = todayStatus(row)
        const label = STATUSES.find((item) => item.value === value)?.label || '적용 중'
        return badge(label, value === 'ACTIVE' ? 'is-complete' : value === 'SCHEDULED' ? 'status-LEAVE' : '')
      } },
      { title: '관리', render: (row) => element('span', { className: 'toolbar-group' }, [
        button('수정', () => openEditor(row), {
          className: 'text-button',
          attrs: canManage ? { 'aria-label': `${row.userName} 겸직 수정` } : { 'aria-label': `${row.userName} 겸직 수정 권한 없음`, disabled: '', title: '겸직 수정 권한이 없습니다.' },
        }),
        button('해제', () => void remove(row), {
          className: 'text-button danger-link',
          attrs: canManage ? { 'aria-label': `${row.userName} 겸직 해제` } : { 'aria-label': `${row.userName} 겸직 해제 권한 없음`, disabled: '', title: '겸직 해제 권한이 없습니다.' },
        }),
      ]) },
    ]
    list.replaceChildren(dataGrid(columns, displayRows, {
      caption: '겸직 현황 목록',
      emptyText: '조회 결과가 없습니다. 조회 조건을 변경해 다시 조회해 주세요.',
    }))
    renderPagination(footer, { ...info, size: state.size }, (page) => {
      state.page = page
      render()
    }, (size) => {
      state.size = size
      state.page = 1
      render()
    }, signal, { ariaLabel: '겸직 목록 페이지' })
  }
  function resetFilters() {
    dateFrom.value = ''
    dateTo.value = ''
    appointmentType.value = ''
    department.value = ''
    source.value = ''
    status.value = ''
    keyword.value = ''
    Object.assign(state, {
      dateFrom: '', dateTo: '', appointmentType: '', department: '', source: '', status: '', keyword: '', page: 1,
    })
    state.selected.clear()
    renderStatusCards()
    render()
  }
  function exportCsv() {
    const rows = filteredRows()
    const csvRows = rows.map((row) => [
      row.employeeNumber || row.userId || '',
      row.userName || '',
      row.baseDeptName || row.deptName || '',
      row.deptName || '',
      state.duties.find((item) => item.code === row.dutyCode)?.name || row.dutyCode || '',
      APPOINTMENT_TYPES.find((item) => item.value === rowType(row))?.label || '신규 겸직',
      SOURCES.find((item) => item.value === rowSource(row))?.label || '인사 등록',
      `${row.startDate || ''} ~ ${row.endDate || '기한 없음'}`,
      STATUSES.find((item) => item.value === todayStatus(row))?.label || '적용 중',
    ])
    downloadCsv(['사번', '성명', '소속 부서', '겸직 부서', '직책', '임용 유형', '등록 소속', '적용 기간', '처리 상태'], csvRows, 'concurrent-posts.csv')
    feedback.show(`${rows.length}건의 겸직 목록을 엑셀로 다운로드했습니다.`)
  }
  filters.addEventListener('submit', (event) => {
    event.preventDefault()
    Object.assign(state, {
      dateFrom: dateFrom.value, dateTo: dateTo.value, appointmentType: appointmentType.value,
      department: department.value, source: source.value, status: status.value,
      keyword: keyword.value.trim(), page: 1,
    })
    state.selected.clear()
    renderStatusCards()
    render()
  }, { signal })

  async function load(afterChange = '') {
    const current = ++generation
    list.setAttribute('aria-busy', 'true')
    searchAction.disabled = true
    exportButton.disabled = true
    feedback.show('')
    count.textContent = '조회 중'
    create.disabled = true
    try {
      const rows = await service.list()
      if (!active() || current !== generation) return
      state.rows = rows
      renderStatusCards()
      render()
      create.disabled = !state.ready || !canManage
      return true
    } catch {
      if (!active() || current !== generation) return
      state.rows = []
      list.replaceChildren()
      footer.replaceChildren()
      count.textContent = '조회 실패'
      feedback.show(afterChange
        ? `${afterChange} 잠시 후 다시 조회해 주세요.`
        : '겸직 목록을 불러오지 못했습니다. 잠시 후 다시 조회해 주세요.',
      true)
      return false
    } finally {
      if (active() && current === generation) {
        list.removeAttribute('aria-busy')
        searchAction.disabled = false
        exportButton.disabled = false
      }
    }
  }

  async function remove(row) {
    if (!canManage) { feedback.show('겸직 해제 권한이 없습니다.', true); return }
    if (actionPending || saving || !globalThis.confirm(`대상 1건: ${row.userName} · ${row.deptName} 겸직을 해제하시겠습니까?`)) return
    actionPending = true
    cancelSelected.disabled = true
    try {
      await service.remove(row.id)
      if (!active()) return
      state.selected.delete(row.id)
      if (await load('겸직을 해제했지만') && active()) feedback.show('겸직을 해제했습니다.')
    } catch {
      if (active()) feedback.show('겸직을 해제하지 못했습니다. 잠시 후 다시 시도해 주세요.', true)
    } finally { actionPending = false; if (active()) render() }
  }
  async function cancelRows() {
    const rows = state.rows.filter((row) => state.selected.has(row.id))
    if (!canManage) { feedback.show('겸직 해제 권한이 없습니다.', true); return }
    if (!rows.length || actionPending || saving || !globalThis.confirm(`선택 대상 ${rows.length}건의 겸직을 해제하시겠습니까?`)) return
    actionPending = true
    cancelSelected.disabled = true
    try {
      for (const row of rows) await service.remove(row.id)
      if (!active()) return
      state.selected.clear()
      if (await load('겸직을 해제했지만') && active()) feedback.show(`${rows.length}건의 겸직을 해제했습니다.`)
    } catch {
      if (active()) feedback.show('선택 겸직을 해제하지 못했습니다. 잠시 후 다시 시도해 주세요.', true)
    } finally { actionPending = false; if (active()) render() }
  }

  function openEditor(row) {
    if (!canManage || !state.ready || saving || actionPending || modal.element.open) return
    const editing = Boolean(row)
    const message = createFeedback()
    const keyword = formInput('search', { id: 'concurrent-user-search', attrs: { maxlength: '50', placeholder: '이름 또는 로그인 ID' } })
    const person = selectControl('concurrent-user', [{ value: '', label: '사용자를 검색해 선택하세요' }], { attrs: { required: '' } })
    const departments = state.departments.map((item) => ({ value: String(item.deptId), label: item.deptNm }))
    if (editing && !departments.some((item) => item.value === String(row.deptId))) departments.push({ value: String(row.deptId), label: `${row.deptName} (미사용)` })
    const dept = selectControl('concurrent-edit-dept', [{ value: '', label: '부서 선택' }, ...departments], { value: row ? String(row.deptId) : '', attrs: { required: '' } })
    const duties = state.duties.map((item) => ({ value: item.code, label: item.name }))
    if (editing && !duties.some((item) => item.value === row.dutyCode)) duties.push({ value: row.dutyCode, label: `${row.dutyCode} (미사용)` })
    const duty = selectControl('concurrent-duty', [{ value: '', label: '직책 선택' }, ...duties], { value: row?.dutyCode || '', attrs: { required: '' } })
    const start = formInput('date', { id: 'concurrent-start', value: row?.startDate || '', attrs: { required: '' } })
    const end = formInput('date', { id: 'concurrent-end', value: row?.endDate || '' })
    const remark = element('textarea', { className: 'form-control', attrs: { id: 'concurrent-remark', rows: '3', maxlength: '300' } })
    remark.value = row?.remark || ''
    const save = element('button', { className: 'button', text: '저장', attrs: { type: 'submit' } })
    let searchVersion = 0
    let searching = false
    const search = button('사용자 검색', () => void searchPeople())
    if (editing) {
      person.replaceChildren(element('option', { text: row.userName, attrs: { value: String(row.userId) } }))
      person.value = String(row.userId)
      person.disabled = true
      dept.disabled = true
    }
    const editor = element('form', { className: 'modal-form', attrs: { novalidate: '' } }, [
      message.node,
      element('div', { className: 'detail-form-grid' }, [
        ...(!editing ? [wrappedFormField('사용자 검색', keyword), element('div', { className: 'search-actions' }, [search])] : []),
        wrappedFormField('사용자', person), wrappedFormField('겸직 부서', dept),
        wrappedFormField('직책', duty), wrappedFormField('시작일', start),
        wrappedFormField('종료일', end, { hint: '비워두면 종료일이 없습니다.' }),
        wrappedFormField('비고', remark, { className: 'form-field grid-full' }),
      ]),
      element('div', { className: 'modal-actions' }, [save]),
    ])
    async function searchPeople() {
      if (searching) return
      const current = ++searchVersion
      const word = keyword.value.trim()
      if (!isRequired(word)) { message.show('사용자 이름 또는 로그인 ID를 입력해 주세요.', true); return }
      person.replaceChildren(element('option', { text: '검색 중', attrs: { value: '' } }))
      searching = true
      save.disabled = true
      search.disabled = true
      try {
        const result = await service.searchUsers(word)
        if (!active() || !modal.element.open || !editor.isConnected || current !== searchVersion) return
        const people = result.content.filter((item) => item.useYn !== 'N')
        person.replaceChildren(element('option', { text: '사용자 선택', attrs: { value: '' } }),
          ...people.map((item) => element('option', {
            text: `${item.userNm} (${item.loginId}${item.deptNm ? ` · ${item.deptNm}` : ''})`,
            attrs: { value: String(item.userId), 'data-name': item.userNm },
          })))
        message.show(result.totalCount > 20 ? '검색 결과 중 20건을 표시합니다. 이름 또는 ID를 더 구체적으로 입력해 주세요.' : `${people.length}명의 사용자를 찾았습니다.`)
      } catch {
        if (active() && modal.element.open && editor.isConnected && current === searchVersion) {
          person.replaceChildren(element('option', { text: '사용자 검색에 실패했습니다.', attrs: { value: '' } }))
          message.show('사용자를 검색하지 못했습니다. 잠시 후 다시 시도해 주세요.', true)
        }
      } finally {
        if (current === searchVersion) { searching = false; save.disabled = false; search.disabled = false }
      }
    }
    keyword.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { event.preventDefault(); void searchPeople() }
    }, { signal })
    editor.addEventListener('submit', async (event) => {
      event.preventDefault()
      if (save.disabled || searching) return
      const input = {
        userId: Number(person.value), deptId: Number(dept.value), dutyCode: duty.value,
        startDate: start.value, endDate: end.value, remark: remark.value.trim(),
      }
      try {
        if (!Number.isSafeInteger(input.userId) || input.userId < 1) throw new Error('사용자를 선택해 주세요.')
        if (!Number.isSafeInteger(input.deptId) || input.deptId < 1) throw new Error('겸직 부서를 선택해 주세요.')
        if (!input.dutyCode) throw new Error('직책을 선택해 주세요.')
        if (!input.startDate) throw new Error('시작일을 입력해 주세요.')
        formatDate(input.startDate)
        if (input.endDate) formatDate(input.endDate)
        if (input.endDate && input.endDate < input.startDate) throw new Error('종료일은 시작일보다 빠를 수 없습니다.')
      } catch (error) { message.show(error.message, true); return }
      save.disabled = true
      search.disabled = true
      saving = true
      try {
        await service.save(row?.id, input, {
          userName: editing ? row.userName : person.selectedOptions[0].dataset.name,
          deptName: dept.selectedOptions[0].textContent,
        })
        if (!active() || !modal.element.open || !editor.isConnected) return
        modal.close()
        if (await load('겸직을 저장했지만') && active()) feedback.show(editing ? '겸직을 수정했습니다.' : '겸직을 등록했습니다.')
      } catch {
        if (active() && modal.element.open && editor.isConnected) message.show('겸직을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.', true)
      } finally { saving = false; save.disabled = false; search.disabled = false }
    }, { signal })
    modal.open(editing ? '겸직 수정' : '겸직 등록', editor)
  }

  async function loadOptions() {
    retryOptions.disabled = true
    feedback.show('')
    try {
      const options = await service.options()
      if (!active()) return
      state.departments = options.departments
      state.duties = options.duties
      if (!state.duties.length) throw new Error('사용 가능한 직책이 없습니다. 공통코드를 확인해 주세요.')
      state.departments.forEach((item) => department.append(element('option', { text: item.deptNm, attrs: { value: String(item.deptId) } })))
      state.ready = true
      retrySection.hidden = true
      await load()
    } catch {
      if (active()) {
        count.textContent = '조회 실패'
        retrySection.hidden = false
        feedback.show('선택 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.', true)
      }
    } finally { if (active()) retryOptions.disabled = false }
  }
  renderStatusCards()
  void loadOptions()

  function dispose() {
    if (disposed) return
    disposed = true
    context.signal?.removeEventListener('abort', dispose)
    lifecycle.abort()
    if (modal.element.open) modal.close()
  }
  context.signal?.addEventListener('abort', dispose, { once: true })
  if (context.signal?.aborted) dispose()
  return dispose
}
