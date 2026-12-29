/**
 * @fileName employee-service.js
 * @description 사원관리 API 응답과 미리보기 데이터를 화면에서 사용할 형태로 정리한다.
 * @see pages/uom/emp-mgt.js
 * @중요기능 검색·페이징·사원 CRUD
 * @dependencies ./employee-api.js, ../../common/mask.js, ../../common/csv.js
 * @연계API system/employees, system/employees/code-options, system/departments/options
 */
import { createEmployeeApi } from './employee-api.js'
import { maskEmail, maskName } from '../../common/mask.js'
import { toCsvBlob } from '../../common/csv.js'
import { createUnwrapper } from '../../common/api-response.js'

const STATUS_LABELS = Object.freeze({
  ACTIVE: '재직',
  ON_LEAVE: '휴직',
  RETIRED: '퇴사',
})

// 미리보기용 직급·직책 공통코드(실서버는 공통코드 POSI_CODE, DUTY_CODE 를 조회한다)
const PREVIEW_CODE_OPTIONS = Object.freeze([
  { groupCode: 'POSI_CODE', code: 'GR00001', name: '사원' },
  { groupCode: 'POSI_CODE', code: 'GR00002', name: '대리' },
  { groupCode: 'POSI_CODE', code: 'GR00003', name: '과장' },
  { groupCode: 'POSI_CODE', code: 'GR00004', name: '차장' },
  { groupCode: 'POSI_CODE', code: 'GR00005', name: '부장' },
  { groupCode: 'POSI_CODE', code: 'GR00006', name: '이사' },
  { groupCode: 'DUTY_CODE', code: 'PO00001', name: '팀원' },
  { groupCode: 'DUTY_CODE', code: 'PO00002', name: '파트장' },
  { groupCode: 'DUTY_CODE', code: 'PO00003', name: '팀장' },
  { groupCode: 'DUTY_CODE', code: 'PO00004', name: '부서장' },
  { groupCode: 'DUTY_CODE', code: 'PO00005', name: '본부장/실장' },
  { groupCode: 'DUTY_CODE', code: 'PO00006', name: '대표' },
])

/**
 * @description 코드값에 대응하는 표시 명칭을 코드 목록에서 찾는다.
 * @사용처 같은 파일의 withCodeNames().
 */
function codeNameOf(groupCode, code) {
  return PREVIEW_CODE_OPTIONS.find((item) => item.groupCode === groupCode && item.code === code)?.name ?? code ?? null
}

/**
 * @description 조회 행에 코드 표시 명칭을 결합해 화면에서 사용할 형태로 만든다.
 * @사용처 같은 파일의 이벤트·목록 콜백, create().
 */
function withCodeNames(row) {
  return {
    ...row,
    positionNm: codeNameOf('POSI_CODE', row.positionCode),
    dutyNm: codeNameOf('DUTY_CODE', row.dutyCode),
  }
}

const previewDepartments = [
  { deptId: 2, deptNm: '개발팀' },
  { deptId: 3, deptNm: '운영팀' },
  { deptId: 20, deptNm: '인사팀' },
]

/**
 * @description 미리보기의 변경 시각에 사용할 시간값을 만든다.
 * @사용처 같은 파일의 create(), update(), 이벤트·목록 콜백.
 */
function previewTime() {
  const now = new Date()
  const localTime = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(now).replace(' ', 'T')
  return `${localTime}.${String(now.getMilliseconds()).padStart(3, '0')}`
}

/**
 * @description 전화번호의 일부를 가려 미리보기 목록에 표시한다.
 * @사용처 같은 파일의 이벤트·목록 콜백, create().
 */
function maskPhone(value) {
  const match = String(value ?? '').trim().match(/^(\d{2,3})-?(\d{3,4})-?(\d{4})$/)
  if (!match) return value ? '****' : null
  return `${match[1]}-${'*'.repeat(match[2].length)}-${match[3]}`
}

/**
 * @description 사원 목록 화면에 사용할 미리보기 행을 만든다.
 * @사용처 같은 파일의 createEmployeeService().
 */
function createPreviewRows() {
  return [
    { employeeId: 1, employeeNo: '20150302001', employeeCardNo: 'HR-2024-001', employeeNm: '김민준', deptId: 2, deptNm: '개발팀', positionCode: 'GR00002', dutyCode: 'PO00001', statusCode: 'ACTIVE', statusNm: '재직', email: 'minjun.kim@example.com', mobileNo: '010-1234-5678', emailMasked: 'm***@example.com', mobileNoMasked: '010-****-5678', useYn: 'Y', updatedAt: '2026-11-15T09:00:00.000' },
    { employeeId: 2, employeeNo: '20150302002', employeeCardNo: 'HR-2024-002', employeeNm: '이서연', deptId: 2, deptNm: '개발팀', positionCode: 'GR00003', dutyCode: 'PO00002', statusCode: 'ACTIVE', statusNm: '재직', email: 'seoyeon.lee@example.com', mobileNo: '010-2345-6789', emailMasked: 's***@example.com', mobileNoMasked: '010-****-6789', useYn: 'Y', updatedAt: '2026-11-14T14:30:00.000' },
    { employeeId: 3, employeeNo: '20150302003', employeeCardNo: 'HR-2024-003', employeeNm: '박지호', deptId: 3, deptNm: '운영팀', positionCode: 'GR00001', dutyCode: 'PO00001', statusCode: 'ON_LEAVE', statusNm: '휴직', email: 'jiho.park@example.com', mobileNo: '010-3456-7890', emailMasked: 'j***@example.com', mobileNoMasked: '010-****-7890', useYn: 'Y', updatedAt: '2026-11-13T11:10:00.000' },
    { employeeId: 4, employeeNo: '20160104001', employeeCardNo: 'HR-2024-004', employeeNm: '최하은', deptId: 20, deptNm: '인사팀', positionCode: 'GR00003', dutyCode: 'PO00003', statusCode: 'ACTIVE', statusNm: '재직', email: 'haeun.choi@example.com', mobileNo: '010-4567-8901', emailMasked: 'h***@example.com', mobileNoMasked: '010-****-8901', useYn: 'Y', updatedAt: '2026-11-12T10:00:00.000' },
  ].map((row) => withCodeNames({
    ...row,
    emailMasked: row.email ? maskEmail(row.email) : null,
    mobileNoMasked: maskPhone(row.mobileNo),
  }))
}

/**
 * @description 서버 응답의 성공 여부를 확인하고 업무 데이터 부분을 반환한다.
 * @사용처 같은 파일의 departments(), codeOptions(), list().
 */
const unwrap = createUnwrapper('사원 정보를 처리하지 못했습니다.', { useResponseMessage: true })

/**
 * @description 메모리 목록을 요청한 페이지 크기로 잘라 페이지 정보와 함께 반환한다.
 * @사용처 같은 파일의 list().
 */
function pageOf(rows, { page, size }) {
  const start = (page - 1) * size
  return {
    content: rows.slice(start, start + size).map((row) => ({ ...row })),
    totalCount: rows.length,
    page,
    size,
    totalPages: Math.ceil(rows.length / size),
  }
}

/**
 * @description 미리보기 목록에 화면 검색 조건을 적용한다.
 * @사용처 같은 파일의 list(), export().
 */
function filterPreviewRows(rows, filters) {
  const keyword = (filters.keyword || '').trim().toLocaleLowerCase()
  return rows
    .filter((row) => !keyword || `${row.employeeNo} ${row.employeeNm}`.toLocaleLowerCase().includes(keyword))
    .filter((row) => !filters.deptId || String(row.deptId) === String(filters.deptId))
    .filter((row) => !filters.statusCode || row.statusCode === filters.statusCode)
    .filter((row) => !filters.useYn || row.useYn === filters.useYn)
    .sort((left, right) => {
      if (filters.sort === 'EMPLOYEE_NM') return left.employeeNm.localeCompare(right.employeeNm, 'ko')
      if (filters.sort === 'DEPT_NM') return left.deptNm.localeCompare(right.deptNm, 'ko')
      if (filters.sort === 'UPDATED_AT') return right.updatedAt.localeCompare(left.updatedAt)
      return left.employeeNo.localeCompare(right.employeeNo, 'ko')
    })
}

/**
 * @description 운영 API와 미리보기 데이터를 같은 사원 업무 인터페이스로 제공한다.
 * @사용처 pages/uom/emp-mgt-screen.js에서 가져와 사용.
 */
export function createEmployeeService({ request, preview = false, signal } = {}) {
  if (!preview && typeof request !== 'function') throw new TypeError('공통 요청 함수가 필요합니다.')
  const api = preview ? null : createEmployeeApi(request)
  let rows = preview ? createPreviewRows() : null
  let nextId = 5

  return {
    /**
     * @description 부서 선택 컨트롤에 사용할 부서 목록을 조회한다.
     * @사용처 pages/uom/emp-mgt-screen.js의 loadDepartments() → 반환 객체의 departments().
     */
    async departments() {
      if (preview) return previewDepartments.map((department) => ({ ...department }))
      return unwrap(await api.departments(signal))
    },
    /**
     * @description 입력 폼의 코드 선택 목록을 조회한다.
     * @사용처 pages/uom/emp-mgt-screen.js의 loadCodeOptions() → 반환 객체의 codeOptions().
     */
    async codeOptions() {
      if (preview) return PREVIEW_CODE_OPTIONS.map((item) => ({ ...item }))
      return unwrap(await api.codeOptions(signal))
    },
    /**
     * @description 검색 조건에 맞는 목록을 조회해 반환한다.
     * @사용처 pages/uom/emp-mgt-screen.js의 load() → 반환 객체의 list().
     */
    async list(filters) {
      if (!preview) return unwrap(await api.list(filters, signal))
      return pageOf(filterPreviewRows(rows, filters), filters)
    },
    /**
     * @description 조회 조건에 맞는 다운로드 데이터를 요청하거나 미리보기 파일을 만든다.
     * @사용처 pages/uom/emp-mgt-screen.js의 이벤트·목록 콜백 → 반환 객체의 export().
     */
    async export(filters, downloadReason) {
      if (!preview) {
        return {
          blob: await api.export(filters, downloadReason, signal),
          fileName: 'employees.xlsx',
        }
      }
      const headers = ['사번', '성명', '부서', '직급', '직책·직무', '재직 상태', '이메일', '연락처', '최종 수정']
      const data = filterPreviewRows(rows, filters).map((row) => [
        row.employeeNo,
        maskName(row.employeeNm),
        row.deptNm,
        row.positionNm,
        row.dutyNm,
        row.useYn === 'N' ? '삭제됨' : row.statusNm,
        row.emailMasked,
        row.mobileNoMasked,
        row.updatedAt,
      ])
      return {
        blob: toCsvBlob(headers, data),
        fileName: 'employees-preview.csv',
      }
    },
    /**
     * @description 식별자에 해당하는 항목을 조회해 반환한다.
     * @사용처 pages/uom/emp-mgt-screen.js의 openEditor(), pages/uom/emp-mgt-screen.js의 deleteSelected()
     * → 반환 객체의 get().
     */
    async get(employeeId) {
      if (!preview) return unwrap(await api.get(employeeId, signal))
      const employee = rows.find((row) => row.employeeId === Number(employeeId) && row.useYn === 'Y')
      if (!employee) throw new Error('사원 정보를 찾을 수 없습니다.')
      return { ...employee, version: employee.updatedAt }
    },
    /**
     * @description 등록 입력을 처리해 새 항목을 생성한다.
     * @사용처 pages/uom/emp-mgt-screen.js의 이벤트·목록 콜백 → 반환 객체의 create().
     */
    async create(input) {
      if (!preview) return unwrap(await api.create(input, signal))
      if (rows.some((row) => row.employeeNo === input.employeeNo)) throw new Error('이미 등록된 사번입니다.')
      const department = previewDepartments.find((item) => item.deptId === Number(input.deptId))
      if (!department) throw new Error('사용할 수 없는 부서입니다.')
      const updatedAt = previewTime()
      const employee = {
        ...withCodeNames(input),
        employeeId: nextId++,
        deptId: Number(input.deptId),
        deptNm: department.deptNm,
        statusNm: STATUS_LABELS[input.statusCode],
        emailMasked: input.email ? maskEmail(input.email) : null,
        mobileNoMasked: maskPhone(input.mobileNo),
        useYn: 'Y',
        createdAt: updatedAt,
        updatedAt,
        version: updatedAt,
      }
      rows = [...rows, employee]
      return { id: employee.employeeId, version: updatedAt }
    },
    /**
     * @description 선택 항목의 변경 입력을 저장한다.
     * @사용처 pages/uom/emp-mgt-screen.js의 이벤트·목록 콜백 → 반환 객체의 update().
     */
    async update(employeeId, input) {
      if (!preview) return unwrap(await api.update(employeeId, input, signal))
      const index = rows.findIndex((row) => row.employeeId === Number(employeeId) && row.useYn === 'Y')
      if (index < 0) throw new Error('사원 정보를 찾을 수 없습니다.')
      const existing = rows[index]
      if (existing.updatedAt !== input.version) throw new Error('다른 사용자가 먼저 변경했습니다. 다시 조회해 주세요.')
      if (rows.some((row) => row.employeeNo === input.employeeNo && row.employeeId !== existing.employeeId)) {
        throw new Error('이미 등록된 사번입니다.')
      }
      const department = previewDepartments.find((item) => item.deptId === Number(input.deptId))
      if (!department) throw new Error('사용할 수 없는 부서입니다.')
      const updatedAt = previewTime()
      rows = rows.map((row) => row.employeeId === existing.employeeId ? {
        ...row,
        ...withCodeNames(input),
        deptId: Number(input.deptId),
        deptNm: department.deptNm,
        statusNm: STATUS_LABELS[input.statusCode],
        emailMasked: input.email ? maskEmail(input.email) : null,
        mobileNoMasked: maskPhone(input.mobileNo),
        updatedAt,
        version: updatedAt,
      } : row)
      return { id: existing.employeeId, version: updatedAt }
    },
    /**
     * @description 선택한 항목의 삭제를 처리한다.
     * @사용처 pages/uom/emp-mgt-screen.js의 이벤트·목록 콜백, pages/uom/emp-mgt-screen.js의 deleteSelected() →
     * 반환 객체의 remove().
     */
    async remove(employeeId, version) {
      if (!preview) {
        await api.remove(employeeId, version, signal)
        return
      }
      const existing = rows.find((row) => row.employeeId === Number(employeeId) && row.useYn === 'Y')
      if (!existing) throw new Error('사원 정보를 찾을 수 없습니다.')
      if (existing.updatedAt !== version) throw new Error('다른 사용자가 먼저 변경했습니다. 다시 조회해 주세요.')
      rows = rows.map((row) => row.employeeId === existing.employeeId
        ? { ...row, useYn: 'N', updatedAt: previewTime() }
        : row)
    },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 사원 API 응답과 미리보기 데이터를 화면용 형태로 바꾸고, 개인정보 마스킹·CSV 내려받기를 처리한다.
 * - 데이터 흐름: pages/uom/emp-mgt.js → createEmployeeService → employee-api → 응답 정리 → 마스킹(common/mask) → 화면.
 * - 개선점: 마스킹은 표시용이다. 원본을 줄지 말지는 서버가 권한에 따라 결정한다. 개인정보 CSV 는 서버 엑셀 API 와 접근 이력을 우선한다.
 * [초보자 핵심 개념]
 * 1) 서비스 계층: 화면이 직접 API 응답 구조(snake_case 등)를 알지 않도록 변환을 맡는다.
 * 2) 개인정보 최소 노출: 화면에 필요한 만큼만 보여 준다.
 */
