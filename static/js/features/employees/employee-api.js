/**
 * @fileName employee-api.js
 * @description 사원관리 화면의 API 경로와 HTTP 요청 형식을 정의한다.
 * @see employee-service.js
 * @중요기능 사원 목록·상세·등록·수정·삭제·마스킹 엑셀 다운로드, 부서·직급·직책 선택 목록
 * @dependencies 공통 HTTP 요청 함수
 * @연계API system/employees, system/departments/options
 */
const employeesPath = 'system/employees'

/**
 * @description 사원 조회·저장·삭제·다운로드 경로를 공통 요청 함수에 연결한다.
 * @사용처 features/employees/employee-service.js에서 가져와 사용.
 */
export function createEmployeeApi(request) {
  if (typeof request !== 'function') throw new TypeError('공통 요청 함수가 필요합니다.')

  return {
    /**
     * @description 검색 조건에 맞는 목록을 조회해 반환한다.
     * @사용처 features/employees/employee-service.js의 list() → 반환 객체의 list().
     */
    list(filters, signal) {
      const query = new URLSearchParams(
        Object.entries(filters).filter(([, value]) => value !== '' && value !== null && value !== undefined),
      )
      return request(`${employeesPath}?${query}`, { signal })
    },
    /**
     * @description 식별자에 해당하는 항목을 조회해 반환한다.
     * @사용처 features/employees/employee-service.js의 get() → 반환 객체의 get().
     */
    get(employeeId, signal) {
      return request(`${employeesPath}/${encodeURIComponent(employeeId)}`, { signal })
    },
    /**
     * @description 부서 선택 컨트롤에 사용할 부서 목록을 조회한다.
     * @사용처 features/employees/employee-service.js의 departments() → 반환 객체의 departments().
     */
    departments(signal) {
      return request('system/departments/options', { signal })
    },
    /**
     * @description 입력 폼의 코드 선택 목록을 조회한다.
     * @사용처 features/employees/employee-service.js의 codeOptions() → 반환 객체의 codeOptions().
     */
    codeOptions(signal) {
      return request(`${employeesPath}/code-options`, { signal })
    },
    /**
     * @description 등록 입력을 처리해 새 항목을 생성한다.
     * @사용처 features/employees/employee-service.js의 create() → 반환 객체의 create().
     */
    create(employee, signal) {
      return request(employeesPath, { method: 'POST', body: employee, signal })
    },
    /**
     * @description 선택 항목의 변경 입력을 저장한다.
     * @사용처 features/employees/employee-service.js의 update() → 반환 객체의 update().
     */
    update(employeeId, employee, signal) {
      return request(`${employeesPath}/${encodeURIComponent(employeeId)}`, {
        method: 'PUT',
        body: employee,
        signal,
      })
    },
    /**
     * @description 선택한 항목의 삭제를 처리한다.
     * @사용처 features/employees/employee-service.js의 remove() → 반환 객체의 remove().
     */
    remove(employeeId, version, signal) {
      return request(`${employeesPath}/${encodeURIComponent(employeeId)}`, {
        method: 'DELETE',
        body: { version },
        signal,
      })
    },
    /**
     * @description 조회 조건에 맞는 다운로드 데이터를 요청하거나 미리보기 파일을 만든다.
     * @사용처 features/employees/employee-service.js의 export() → 반환 객체의 export().
     */
    export(filters, downloadReason, signal) {
      const exportFilters = Object.fromEntries(
        Object.entries(filters).filter(([, value]) => value !== '' && value !== null && value !== undefined),
      )
      return request(`${employeesPath}/export`, {
        method: 'POST',
        body: { ...exportFilters, downloadReason },
        responseType: 'blob',
        expectedContentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        signal,
      })
    },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 사원관리 API 경로(system/employees 등)와 요청 형식을 한 곳에 모은다. 화면·서비스는 경로 문자열을 직접 쓰지 않는다.
 * - 데이터 흐름: employee-service → createEmployeeApi(request) → 조회·저장·삭제·다운로드 요청.
 * - 개선점: 경로가 바뀌면 이 파일만 수정한다. 식별자는 encodeURIComponent 로 감싼다.
 * [초보자 핵심 개념]
 * 1) API 어댑터: 서버 주소·형식을 숨기는 얇은 계층. 서버 변경이 화면까지 퍼지지 않는다.
 * 2) 쿼리 스트링: ?key=value 형태로 검색 조건을 전달한다. 값은 인코딩해서 붙인다.
 */
