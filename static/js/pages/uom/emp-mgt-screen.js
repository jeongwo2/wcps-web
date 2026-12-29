/**
 * @fileName emp-mgt-screen.js
 * @description 사번·성명·부서와 재직 상태를 조회하고 사원 인사정보를 관리한다.
 * @see 조직 관리 > 사원 관리 (UOM_EMP_MGT)
 * @중요기능 검색·페이징, 사원 등록·수정·삭제, 개인정보 보호형 목록, 사원 엑셀 다운로드
 * @dependencies ../../features/employees/employee-service.js, ../../components/list/data-table.js
 *               ../../components/form/button.js, ../../common/dom.js, ../../components/form/form-field.js
 *               ../../components/ui/modal.js, ../../components/kit/screen-kit.js
 *               ../../components/widgets/download.js, ../../components/list/list-toolbar.js
 * @연계API system/employees, system/employees/code-options, system/departments/options
 */
import { createEmployeeService } from '../../features/employees/employee-service.js'
import { mountDataTable } from '../../components/list/data-table.js'
import { actionButton } from '../../components/form/button.js'
import { element } from '../../common/dom.js'
import { formField, inputControl, selectControl } from '../../components/form/form-field.js'
import { createModal } from '../../components/ui/modal.js'
import { applyFeedback, renderPagination } from '../../components/kit/screen-kit.js'
import { downloadBlob } from '../../components/widgets/download.js'
import { standardizeListToolbar } from '../../components/list/list-toolbar.js'

const EMPLOYEE_STATUSES = [
  { value: 'ACTIVE', label: '재직' },
  { value: 'ON_LEAVE', label: '휴직' },
  { value: 'RETIRED', label: '퇴사' },
]
const SORT_OPTIONS = [
  { value: 'EMPLOYEE_NO', label: '사번순' },
  { value: 'EMPLOYEE_NM', label: '이름순' },
  { value: 'DEPT_NM', label: '부서순' },
  { value: 'UPDATED_AT', label: '최근 수정순' },
]
/**
 * @description 수정 시각을 사원 목록에서 읽기 쉬운 문자열로 변환한다.
 * @사용처 같은 파일의 data().
 */
function formatUpdatedAt(value) {
  return value ? String(value).replace('T', ' ').slice(0, 16) : '-'
}

/**
 * @name mount
 * @param {Object} context - 컨테이너, 경로, 공통 요청 함수와 취소 신호
 * @returns {Function} 표·모달을 정리하는 화면 종료 함수
 */
export function mount({ container, request, preview, signal }) {
  const service = createEmployeeService({ request, preview, signal })
  const modal = createModal()
  const state = {
    page: 1,
    size: 20,
    filters: { keyword: '', deptId: '', statusCode: '', useYn: 'Y', sort: 'EMPLOYEE_NO' },
    rows: [],
    selected: new Set(),
    departments: [],
    departmentsReady: false,
    departmentsError: '',
    positions: [],
    duties: [],
    generation: 0,
    busy: false,
    exporting: false,
    disposed: false,
  }
  const feedback = element('p', {
    className: 'employee-feedback',
    attrs: { role: 'status', 'aria-live': 'polite', hidden: '' },
  })
  const modalFeedback = element('p', {
    className: 'employee-feedback',
    attrs: { role: 'alert', 'aria-live': 'assertive', hidden: '' },
  })
  const count = element('span', { className: 'employee-count', attrs: { 'aria-live': 'polite' } })
  const checkboxes = new Map()
  const pagination = element('div')
  const departmentFilter = selectControl('employee-dept-filter', [{ value: '', label: '전체 부서' }])
  const statusFilter = selectControl('employee-status-filter', [
    { value: '', label: '전체 재직 상태' },
    ...EMPLOYEE_STATUSES,
  ])
  const useFilter = selectControl('employee-use-filter', [
    { value: 'Y', label: '사용 중' },
    { value: 'N', label: '삭제됨' },
  ], { value: 'Y' })
  const sortFilter = selectControl('employee-sort-filter', SORT_OPTIONS, { value: 'EMPLOYEE_NO' })
  const keyword = inputControl('search', {
    id: 'employee-keyword',
    className: 'form-control',
    attrs: { maxlength: '50', autocomplete: 'off', placeholder: '사번 또는 성명을 입력하세요' },
  })
  // [CSS 표준] 폼 자체가 조회폼 4열 그리드(.employee-search-form → [class*="-search-form"])이므로 필드를 직접 자식으로 둔다.
  // 래퍼(div)를 한 겹 더 두면 안쪽 그리드가 바깥 그리드의 한 칸에 갇혀 레이블이 겹친다.
  const searchForm = element('form', {
    className: 'employee-search-form',
    attrs: { 'aria-label': '사원 검색 조건' },
  }, [
    formField('검색어', keyword),
    formField('부서', departmentFilter),
    formField('재직 상태', statusFilter),
    formField('기록 상태', useFilter),
    formField('정렬 기준', sortFilter),
    // 마지막 행 우측 끝, 버튼 간 10px 는 공통 .search-actions 표준이 처리한다(초기화 보조·조회 주요, search-actions.js 가 type·busy 적용).
    element('div', { className: 'search-actions' }, [
      actionButton('초기화', resetSearch, { signal, className: 'button button-secondary' }),
      element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } }),
    ]),
  ])
  const table = element('table', {
    className: 'simple-table employee-table',
    attrs: { 'aria-label': '사원 목록' },
  })
  const editButton = actionButton('선택 사원 수정', () => void editSelected(), {
    signal,
    className: 'button button-secondary',
    attrs: { disabled: '' },
  })
  const deleteButton = actionButton('선택 사원 삭제', () => void deleteSelected(), {
    signal,
    className: 'button button-danger',
    attrs: { disabled: '' },
  })
  const selectionCount = element('span', {
    className: 'employee-toolbar-help',
    text: '선택 0명',
    attrs: { role: 'status', 'aria-live': 'polite' },
  })
  const registerButton = actionButton('사원 등록', () => void openEditor(), {
    signal,
    className: 'button',
  })
  const exportButton = actionButton('엑셀 다운로드', () => void openExportDialog(), {
    signal,
    className: 'button button-secondary',
  })
  const listSection = element('section', { className: 'panel employee-list-panel' }, [
    element('div', { className: 'panel-heading employee-list-heading' }, [
      element('h2', { text: '사원 목록' }),
      count,
    ]),
    element('div', { className: 'employee-toolbar' }, [
      selectionCount,
      element('div', { className: 'employee-toolbar-actions' }, [
        registerButton,
        editButton,
        deleteButton,
        exportButton,
      ]),
    ]),
    element('div', { className: 'table-scroll employee-table-scroll' }, [table]),
    pagination,
  ])
  const root = element('div', { className: 'employee-page' }, [
    element('header', { className: 'employee-page-heading' }, [
      element('div', {}, [
        element('p', {
          className: 'page-description',
          text: '사번·성명·부서와 재직 상태를 한곳에서 조회하고 관리합니다.',
        }),
      ]),
    ]),
    ...(preview ? [
      element('p', {
        className: 'notice',
        text: '미리보기 데이터입니다. 등록·수정·삭제 내용은 현재 화면에서만 유지되며 다운로드는 CSV입니다.',
      }),
    ] : []),
    feedback,
    // [CSS 표준] 조회 영역은 제목 없이 공통 .search-box 안에 조회폼만 둔다(다른 관리 화면과 동일).
    element('section', { className: 'search-box', attrs: { 'aria-label': '사원 검색 조건' } }, [searchForm]),
    listSection,
    modal.element,
  ])
  container.append(root)
  const oldToolbar = listSection.querySelector('.employee-toolbar')
  const listToolbar = standardizeListToolbar(listSection, {
    total: count,
    selected: selectionCount,
    actions: [registerButton, editButton, deleteButton, exportButton],
    remove: [oldToolbar],
  })

  const grid = mountDataTable(table, {
    paging: false,
    searching: false,
    ordering: false,
    info: false,
    autoWidth: false,
    columns: [
      {
        title: '선택',
        data: null,
        /**
         * @description 「선택」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 mount() 내부 mountDataTable()의 render 옵션.
         */
        render: () => '',
        /**
         * @description 「선택」 열의 셀에 컨트롤·이벤트 또는 표시 속성을 적용한다.
         * @사용처 mount() 내부 mountDataTable()의 createdCell 옵션.
         */
        createdCell(cell, _value, row) {
          const checkbox = inputControl('checkbox', {
            label: `${row.employeeNo} ${row.employeeNm} 선택`,
          })
          checkbox.checked = state.selected.has(row.employeeId)
          checkbox.disabled = row.useYn !== 'Y' || state.busy
          checkboxes.set(row.employeeId, checkbox)
          checkbox.addEventListener('change', () => {
            if (checkbox.checked) state.selected.add(row.employeeId)
            else state.selected.delete(row.employeeId)
            updateSelection()
          }, { signal })
          cell.replaceChildren(checkbox)
        },
      },
      // [표 정렬 표준] type: 'string' — 숫자·날짜로 추정돼 DataTables 가 오른쪽 정렬하지 않게 한다.
      { title: '사번', data: 'employeeNo', type: 'string' },
      {
        title: '성명',
        data: 'employeeNm',
        /**
         * @description 「성명」 열의 셀에 컨트롤·이벤트 또는 표시 속성을 적용한다.
         * @사용처 mount() 내부 mountDataTable()의 createdCell 옵션.
         */
        createdCell(cell, _value, row) {
          const link = actionButton(row.employeeNm, () => void openEditor(row), {
            signal,
            className: 'text-button text-button-link',
            attrs: { 'aria-label': `${row.employeeNm} 사원 정보 수정` },
          })
          link.disabled = row.useYn !== 'Y'
          cell.replaceChildren(link)
        },
      },
      { title: '부서', data: 'deptNm' },
      { title: '직급', /**
         * @description 「직급」 열의 원본 데이터를 추출한다.
         * @사용처 mount() 내부 mountDataTable()의 data 옵션.
         */
        
         data: (row) => row.positionNm || row.positionCode || '-' },
      { title: '직책·직무', /**
         * @description 「직책·직무」 열의 원본 데이터를 추출한다.
         * @사용처 mount() 내부 mountDataTable()의 data 옵션.
         */
        
         data: (row) => row.dutyNm || row.dutyCode || '-' },
      {
        title: '재직 상태',
        data: 'statusNm',
        /**
         * @description 「재직 상태」 열의 셀에 컨트롤·이벤트 또는 표시 속성을 적용한다.
         * @사용처 mount() 내부 mountDataTable()의 createdCell 옵션.
         */
        createdCell(cell, _value, row) {
          cell.replaceChildren(element('span', {
            className: `employee-status employee-status-${row.statusCode.toLowerCase()}`,
            text: row.useYn === 'N' ? '삭제됨' : row.statusNm,
          }))
        },
      },
      { title: '이메일', /**
         * @description 「이메일」 열의 원본 데이터를 추출한다.
         * @사용처 mount() 내부 mountDataTable()의 data 옵션.
         */
        
         data: (row) => row.emailMasked || '-' },
      { title: '연락처', /**
         * @description 「연락처」 열의 원본 데이터를 추출한다.
         * @사용처 mount() 내부 mountDataTable()의 data 옵션.
         */
        
         data: (row) => row.mobileNoMasked || '-' },
      { title: '최종 수정', /**
         * @description 「최종 수정」 열의 원본 데이터를 추출한다.
         * @사용처 mount() 내부 mountDataTable()의 data 옵션.
         */
        
         data: (row) => formatUpdatedAt(row.updatedAt), type: 'string' },
    ],
  })

  /**
   * @description 업무 처리 결과나 오류 문구를 화면 피드백 영역에 표시한다.
   * @사용처 같은 파일의 load(), loadCodeOptions(), loadDepartments().
   */
  function report(message = '', isError = false, target = feedback) {
    applyFeedback(target, message, isError)
  }

  /**
   * @description 목록 선택값을 수집하고 선택 건수·작업 버튼에 반영한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, load(), deleteSelected().
   */
  function updateSelection() {
    listToolbar.setSelectedCount(state.selected.size, '명')
    for (const row of state.rows) {
      const checkbox = checkboxes.get(row.employeeId)
      if (checkbox) checkbox.disabled = row.useYn !== 'Y' || state.busy
    }
    const selectedRows = state.rows.filter((row) => state.selected.has(row.employeeId))
    const canEdit = selectedRows.length === 1 && selectedRows[0].useYn === 'Y' && !state.busy
    editButton.disabled = !canEdit
    deleteButton.disabled = !canEdit
    exportButton.disabled = state.busy || state.exporting
  }

  /**
   * @description 현재 조회 조건으로 데이터를 읽고 목록·상세·오류 상태를 갱신한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, resetSearch(), applySearch().
   */
  async function load() {
    const generation = ++state.generation
    state.busy = true
    state.selected.clear()
    listSection.setAttribute('aria-busy', 'true')
    pagination.replaceChildren()
    report('사원 목록을 불러오는 중입니다.')
    updateSelection()
    try {
      const result = await service.list({
        ...state.filters,
        page: state.page,
        size: state.size,
      })
      if (state.disposed || signal?.aborted || generation !== state.generation) return
      if (!Array.isArray(result?.content) || !Number.isInteger(result.totalPages)
          || !Number.isFinite(result.totalCount)) {
        throw new Error('사원 목록 응답을 확인해 주세요.')
      }
      state.rows = result.content
      checkboxes.clear()
      grid.instance.clear().rows.add(state.rows).draw()
      count.textContent = `총 ${result.totalCount.toLocaleString()}명`
      report(
        state.departmentsError || (result.totalCount ? '' : '조건에 맞는 사원이 없습니다.'),
        Boolean(state.departmentsError),
      )
      renderPagination(pagination, { page: state.page, totalPages: result.totalPages, size: state.size }, (page) => {
        state.page = page
        void load()
      }, (size) => {
        state.size = size
        state.page = 1
        void load()
      }, signal, { className: 'pagination-footer employee-list-footer', ariaLabel: '사원 목록 페이지' })
      updateSelection()
      return true
    } catch (error) {
      if (!state.disposed && !signal?.aborted && generation === state.generation) {
        state.rows = []
        checkboxes.clear()
        grid.instance.clear().draw()
        count.textContent = ''
        report(error.message || '사원 목록을 불러오지 못했습니다.', true)
      }
      return false
    } finally {
      if (!state.disposed && generation === state.generation) {
        state.busy = false
        listSection.removeAttribute('aria-busy')
        updateSelection()
      }
    }
  }

  // 직급·직책은 코드가 아니라 공통코드의 한글명으로 선택한다. 미등록 코드도 기존 값을 잃지 않도록 항목에 남긴다.
  function codeSelectOptions(items, placeholder, currentCode, currentName) {
    const options = items.map((item) => ({ value: item.code, label: item.name }))
    if (currentCode && !options.some((option) => option.value === currentCode)) {
      options.push({ value: currentCode, label: currentName || currentCode })
    }
    return [{ value: '', label: placeholder }, ...options]
  }

  /**
   * @description 사원 입력과 표시에서 사용할 공통코드 선택 목록을 조회한다.
   * @사용처 같은 파일의 mount().
   */
  async function loadCodeOptions() {
    try {
      const options = await service.codeOptions()
      if (state.disposed || signal?.aborted) return
      if (!Array.isArray(options)) throw new Error('직급·직책 목록 응답을 확인해 주세요.')
      state.positions = options.filter((item) => item.groupCode === 'POSI_CODE')
      state.duties = options.filter((item) => item.groupCode === 'DUTY_CODE')
    } catch (error) {
      if (!state.disposed && !signal?.aborted) report(error.message || '직급·직책 선택 목록을 불러오지 못했습니다.', true)
    }
  }

  /**
   * @description 사원 검색·편집의 부서 선택 목록을 조회한다.
   * @사용처 같은 파일의 mount().
   */
  async function loadDepartments() {
    try {
      const departments = await service.departments()
      if (state.disposed || signal?.aborted) return
      if (!Array.isArray(departments)) throw new Error('부서 목록 응답을 확인해 주세요.')
      state.departments = departments.filter((department) => department.useYn !== 'N')
      state.departmentsReady = true
      state.departmentsError = ''
      departmentFilter.replaceChildren(
        element('option', { text: '전체 부서', attrs: { value: '' } }),
        ...state.departments.map((department) => element('option', {
          text: department.deptNm,
          attrs: { value: String(department.deptId) },
        })),
      )
    } catch (error) {
      if (!state.disposed && !signal?.aborted) {
        state.departmentsError = error.message || '부서 선택 목록을 불러오지 못했습니다.'
        report(state.departmentsError, true)
      }
    }
  }

  /**
   * @description 검색 입력을 기본값으로 되돌리고 목록을 다시 조회한다.
   * @사용처 같은 파일의 mount()에서 참조.
   */
  function resetSearch() {
    keyword.value = ''
    departmentFilter.value = ''
    statusFilter.value = ''
    useFilter.value = 'Y'
    sortFilter.value = 'EMPLOYEE_NO'
    state.filters = { keyword: '', deptId: '', statusCode: '', useYn: 'Y', sort: 'EMPLOYEE_NO' }
    state.page = 1
    void load()
  }

  /**
   * @description 검색 컨트롤 값을 조회 상태로 옮기고 첫 페이지를 조회한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  function applySearch() {
    state.filters = {
      keyword: keyword.value.trim(),
      deptId: departmentFilter.value,
      statusCode: statusFilter.value,
      useYn: useFilter.value,
      sort: sortFilter.value,
    }
    state.page = 1
    void load()
  }

  /**
   * @description 선택한 항목 또는 신규 항목의 입력 팝업을 열고 저장 동작을 연결한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, editSelected().
   */
  async function openEditor(row = null) {
    if (state.busy || state.disposed) return
    if (!state.departmentsReady) {
      report(
        state.departmentsError || '부서 선택 목록을 준비하고 있습니다. 잠시 후 다시 시도해 주세요.',
        true,
      )
      return
    }
    let employee = row
    if (row) {
      try {
        employee = await service.get(row.employeeId)
      } catch (error) {
        report(error.message || '사원 상세정보를 불러오지 못했습니다.', true)
        return
      }
      if (state.disposed || signal?.aborted) return
    }
    report('', false, modalFeedback)
    const employeeNo = inputControl('text', {
      id: 'employee-no',
      className: 'form-control',
      value: employee?.employeeNo || '',
      attrs: { maxlength: '30', required: '', pattern: '[A-Za-z0-9][A-Za-z0-9._\\-]{0,29}', autocomplete: 'off' },
    })
    const employeeNm = inputControl('text', {
      id: 'employee-name',
      className: 'form-control',
      value: employee?.employeeNm || '',
      attrs: { maxlength: '50', required: '', autocomplete: 'name' },
    })
    const cardNo = inputControl('text', {
      id: 'employee-card-no',
      className: 'form-control',
      value: employee?.employeeCardNo || '',
      attrs: { maxlength: '50', autocomplete: 'off' },
    })
    const dept = selectControl('employee-dept', [
      { value: '', label: '부서를 선택해 주세요' },
      ...state.departments.map((department) => ({
        value: String(department.deptId),
        label: department.deptNm,
      })),
    ], { value: employee?.deptId ? String(employee.deptId) : '', attrs: { required: '' } })
    const position = selectControl('employee-position', codeSelectOptions(state.positions, '직급을 선택해 주세요', employee?.positionCode, employee?.positionNm), {
      value: employee?.positionCode || '',
    })
    const duty = selectControl('employee-duty', codeSelectOptions(state.duties, '직책·직무를 선택해 주세요', employee?.dutyCode, employee?.dutyNm), {
      value: employee?.dutyCode || '',
    })
    const status = selectControl('employee-status', EMPLOYEE_STATUSES, {
      value: employee?.statusCode || 'ACTIVE',
      attrs: { required: '' },
    })
    const email = inputControl('email', {
      id: 'employee-email',
      className: 'form-control',
      value: employee?.email || '',
      attrs: { maxlength: '100', autocomplete: 'email' },
    })
    const mobile = inputControl('tel', {
      id: 'employee-mobile',
      className: 'form-control',
      value: employee?.mobileNo || '',
      attrs: { maxlength: '20', autocomplete: 'tel', placeholder: '예: 010-1234-5678' },
    })
    const fields = [employeeNo, employeeNm, cardNo, dept, position, duty, status, email, mobile]
    const initialValues = fields.map((field) => field.value)
    /**
     * @description 현재 입력과 저장 기준값을 비교해 저장하지 않은 변경 여부를 판정한다.
     * @사용처 같은 파일의 이벤트·목록 콜백.
     */
    const hasUnsavedChanges = () => fields.some((field, index) => field.value !== initialValues[index])
    const newButton = actionButton('신규', () => {
      if (hasUnsavedChanges() && !window.confirm('작성 중인 내용은 저장되지 않습니다. 신규 입력으로 전환할까요?')) return
      void openEditor()
    }, { signal, className: 'button button-secondary' })
    const saveButton = element('button', {
      className: 'button',
      text: '저장',
      attrs: { type: 'submit' },
    })
    const cancelButton = actionButton('취소', () => modal.close(), {
      signal,
      className: 'button button-secondary',
    })
    const deleteCurrentButton = actionButton('삭제', async () => {
      if (!employee) return
      if (!window.confirm(`${employee.employeeNm} 사원을 삭제하시겠습니까?\n인사정보 보존을 위해 사용 중지 처리됩니다.`)) return
      newButton.disabled = true
      saveButton.disabled = true
      deleteCurrentButton.disabled = true
      cancelButton.disabled = true
      try {
        await service.remove(employee.employeeId, employee.version)
        if (state.disposed || signal?.aborted) return
        modal.close()
        if (await load()) report('사원 정보를 사용 중지 처리했습니다.')
      } catch (error) {
        if (!signal?.aborted) report(error.message || '사원 정보를 삭제하지 못했습니다.', true, modalFeedback)
      } finally {
        if (!state.disposed) {
          newButton.disabled = false
          saveButton.disabled = false
          deleteCurrentButton.disabled = !employee
          cancelButton.disabled = false
        }
      }
    }, {
      signal,
      className: 'button button-danger',
      attrs: employee ? {} : { disabled: '' },
    })
    const form = element('form', { className: 'employee-editor-form' }, [
      modalFeedback,
      element('p', { className: 'employee-required-note', text: '* 표시는 필수 입력 항목입니다.' }),
      element('div', { className: 'employee-form-grid' }, [
        formField('사번', employeeNo),
        formField('성명', employeeNm),
        formField('인사카드번호', cardNo),
        formField('소속 부서', dept),
        formField('직급', position),
        formField('직책·직무', duty),
        formField('재직 상태', status),
        formField('이메일', email),
        formField('연락처', mobile),
      ]),
      element('div', { className: 'employee-form-actions' }, [
        newButton,
        saveButton,
        deleteCurrentButton,
        cancelButton,
      ]),
    ])
    form.addEventListener('submit', async (event) => {
      event.preventDefault()
      if (!form.reportValidity()) return
      newButton.disabled = true
      saveButton.disabled = true
      deleteCurrentButton.disabled = true
      cancelButton.disabled = true
      report('', false, modalFeedback)
      const payload = {
        employeeNo: employeeNo.value.trim(),
        employeeCardNo: cardNo.value.trim(),
        employeeNm: employeeNm.value.trim(),
        deptId: Number(dept.value),
        positionCode: position.value,
        dutyCode: duty.value,
        statusCode: status.value,
        email: email.value.trim(),
        mobileNo: mobile.value.trim(),
      }
      try {
        if (employee) {
          await service.update(employee.employeeId, { ...payload, version: employee.version })
        } else {
          await service.create(payload)
        }
        if (state.disposed || signal?.aborted) return
        modal.close()
        if (await load()) {
          report(employee ? '사원 정보를 수정했습니다.' : '사원을 등록했습니다.')
        }
      } catch (error) {
        if (!signal?.aborted) report(error.message || '사원 정보를 저장하지 못했습니다.', true, modalFeedback)
      } finally {
        if (!state.disposed) {
          newButton.disabled = false
          saveButton.disabled = false
          deleteCurrentButton.disabled = !employee
          cancelButton.disabled = false
        }
      }
    }, { signal })
    modal.open(employee ? '사원 정보 수정' : '사원 등록', form)
    employeeNo.focus()
  }

  /**
   * @description 사원 다운로드 사유를 입력받는 팝업을 열고 다운로드를 연결한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  function openExportDialog() {
    if (state.busy || state.exporting || state.disposed) return
    const reason = inputControl('text', {
      id: 'employee-export-reason',
      className: 'form-control',
      attrs: {
        maxlength: '200',
        required: '',
        autocomplete: 'off',
        placeholder: '예: 인사 현황 보고',
      },
    })
    const cancelButton = actionButton('취소', () => modal.close(), {
      signal,
      className: 'button button-secondary',
    })
    const form = element('form', { className: 'employee-editor-form', attrs: { 'aria-label': '엑셀 다운로드 사유' } }, [
      modalFeedback,
      element('p', {
        className: 'employee-required-note',
        text: '다운로드 사유를 입력해 주세요. 개인정보 접근 이력에 기록됩니다.',
      }),
      formField('다운로드 사유', reason),
      element('div', { className: 'employee-form-actions' }, [
        cancelButton,
        element('button', {
          className: 'button',
          text: '다운로드',
          attrs: { type: 'submit' },
        }),
      ]),
    ])
    form.addEventListener('submit', async (event) => {
      event.preventDefault()
      if (!form.reportValidity()) return
      const downloadReason = reason.value.trim()
      if (!downloadReason) {
        reason.setCustomValidity('다운로드 사유를 입력해 주세요.')
        form.reportValidity()
        reason.setCustomValidity('')
        return
      }

      state.exporting = true
      const submit = form.querySelector('button[type="submit"]')
      submit.disabled = true
      cancelButton.disabled = true
      report('', false, modalFeedback)
      updateSelection()
      try {
        const file = await service.export({ ...state.filters }, downloadReason)
        if (state.disposed || signal?.aborted) return
        downloadBlob(file.blob, file.fileName)
        modal.close()
        report(preview ? '미리보기 CSV 파일을 다운로드했습니다.' : '사원 목록 엑셀 파일을 다운로드했습니다.')
      } catch (error) {
        if (!signal?.aborted) report(error.message || '사원 목록을 다운로드하지 못했습니다.', true, modalFeedback)
      } finally {
        state.exporting = false
        submit.disabled = false
        cancelButton.disabled = false
        if (!state.disposed) updateSelection()
      }
    }, { signal })
    modal.open('엑셀 다운로드', form)
    reason.focus()
  }

  /**
   * @description 단일 선택한 사원 상세를 조회해 편집 팝업을 연다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  async function editSelected() {
    if (state.selected.size !== 1) return
    const row = state.rows.find((item) => state.selected.has(item.employeeId))
    if (row?.useYn === 'Y') await openEditor(row)
  }

  /**
   * @description 현재 선택 항목들의 삭제를 요청하고 조회 결과를 갱신한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  async function deleteSelected() {
    if (state.selected.size !== 1) return
    const row = state.rows.find((item) => state.selected.has(item.employeeId))
    if (!row || row.useYn !== 'Y') return
    if (!window.confirm(`${row.employeeNm} 사원을 삭제하시겠습니까?\n인사정보 보존을 위해 사용 중지 처리됩니다.`)) return
    deleteButton.disabled = true
    try {
      const detail = await service.get(row.employeeId)
      await service.remove(row.employeeId, detail.version)
      if (await load()) report('사원 정보를 사용 중지 처리했습니다.')
    } catch (error) {
      if (!signal?.aborted) report(error.message || '사원 정보를 삭제하지 못했습니다.', true)
    } finally {
      if (!state.disposed) updateSelection()
    }
  }

  searchForm.addEventListener('submit', (event) => {
    event.preventDefault()
    applySearch()
  }, { signal })

  void loadDepartments()
  void loadCodeOptions()
  void load()

  return () => {
    state.disposed = true
    state.generation += 1
    modal.close()
    grid.dispose()
  }
}
