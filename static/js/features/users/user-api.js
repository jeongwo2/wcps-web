/**
 * @fileName user-api.js
 * @description 사용자 관리 요청의 경로와 전송 형식을 정의한다.
 * @see user-service.js
 * @중요기능 사용자 조회·저장, 아이디 중복 확인, 잠금 해제 및 다운로드
 * @dependencies 공통 HTTP 요청 함수
 * @연계API system/users, system/departments/options, access/roles/options
 * @history 2026.11.14 사용자 API 및 개인정보 처리 주석 정리
 */
const usersPath = 'system/users'

/**
 * @name createUserApi
 * @param {Function} request - 공통 HTTP 요청 함수
 * @returns {Object} 사용자 관리 API 요청 함수 모음
 * @throws {TypeError} 공통 요청 함수가 아닌 경우
 */
export function createUserApi(request) {
  if (typeof request !== 'function') throw new TypeError('공통 요청 함수가 필요합니다.')
  return {
    summary: (signal) => request(`${usersPath}/summary`, { signal }),
    activity: (id, signal) => request(`${usersPath}/${encodeURIComponent(id)}/activity`, { signal }),
    reset: (id, action, signal) => request(`${usersPath}/${encodeURIComponent(id)}/reset-password`, { method: 'POST', body: action, signal }),
    disable: (id, action, signal) => request(`${usersPath}/${encodeURIComponent(id)}/disable`, { method: 'POST', body: action, signal }),
    number: (number, exclude, staff, signal) => request(`${usersPath}/${staff ? 'staff' : 'management'}-number-availability?${new URLSearchParams({ number, ...(exclude ? { exclude } : {}) })}`, { signal }),
    /**
     * @description 식별자에 해당하는 항목을 조회해 반환한다.
     * @사용처 features/users/user-service.js의 get() → 반환 객체의 get().
     */
    get(userId, signal) {
      return request(`${usersPath}/${encodeURIComponent(userId)}`, { signal })
    },
    /**
     * @description 입력한 로그인 ID의 사용 가능 여부를 확인한다.
     * @사용처 features/users/user-service.js의 checkLoginId() → 반환 객체의 checkLoginId().
     */
    checkLoginId(loginId, signal) {
      return request(`${usersPath}/login-id-availability?loginId=${encodeURIComponent(loginId)}`, {
        signal,
      })
    },
    /**
     * @description 검색 조건에 맞는 목록을 조회해 반환한다.
     * @사용처 features/permissions/permission-service.js의 assignedUsers(),
     * features/permissions/permission-service.js의 candidates() → 반환 객체의 list().
     */
    list(filters, signal) {
      const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== ''))
      return request(`${usersPath}?${query}`, { signal })
    },
    /**
     * @description 부서 선택 컨트롤에 사용할 부서 목록을 조회한다.
     * @사용처 features/users/user-service.js의 options(), features/permissions/map-usr-service.js의 departments() →
     * 반환 객체의 departments().
     */
    departments(signal) {
      return request('system/departments/options', { signal })
    },
    // 직원 연결 선택 목록(사용 중인 직원, 최대 100명). 직원이 아닌 사용자는 연결하지 않는다.
    employees(signal, filters = { size: 100 }) {
      return request(`system/employees?${new URLSearchParams({ useYn: 'Y', ...filters })}`, { signal })
    },
    // 직급·직책 한글명 선택 목록(공통코드 POSI_CODE, DUTY_CODE). 사원 관리 API 를 재사용한다.
    codeOptions(signal) {
      return request('system/employees/code-options', { signal })
    },
    /**
     * @description 권한 선택 컨트롤에 사용할 역할 목록을 조회한다.
     * @사용처 features/users/user-service.js의 options() → 반환 객체의 roles().
     */
    roles(signal) {
      return request('access/roles/options', { signal })
    },
    /**
     * @description 선택한 사용자들의 잠금 해제를 사유와 함께 요청한다.
     * @사용처 features/users/user-service.js의 unlock() → 반환 객체의 unlock().
     */
    unlock(userIds, reason, signal) {
      return request(`${usersPath}/unlock`, { method: 'POST', body: { userIds, reason }, signal })
    },
    /**
     * @description 조회 조건에 맞는 다운로드 데이터를 요청하거나 미리보기 파일을 만든다.
     * @사용처 features/users/user-service.js의 export() → 반환 객체의 export().
     */
    export(filters, downloadReason, signal) {
      // [경고] 개인정보 다운로드 사유를 서버에 전달한다. 응답이나 사유는 로그에 남기지 않는다.
      return request(`${usersPath}/export`, {
        method: 'POST',
        body: { ...filters, downloadReason },
        responseType: 'blob',
        expectedContentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        signal,
      })
    },
    /**
     * @description 등록 입력을 처리해 새 항목을 생성한다.
     * @사용처 features/users/user-service.js의 save() → 반환 객체의 create().
     */
    create(user) {
      return request(usersPath, { method: 'POST', body: user })
    },
    /**
     * @description 선택 항목의 변경 입력을 저장한다.
     * @사용처 features/users/user-service.js의 save() → 반환 객체의 update().
     */
    update(userId, user) {
      return request(`${usersPath}/${encodeURIComponent(userId)}`, {
        method: 'PUT',
        body: user,
      })
    },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 사용자 관리 API(system/users, 부서·권한 옵션, 아이디 중복 확인) 경로와 요청 형식을 한 곳에 둔다.
 * - 데이터 흐름: user-service → createUserApi(request) → 목록·상세·저장·잠금 해제 요청.
 * - 개선점: 사용자 식별자·아이디는 encodeURIComponent 로 감싼다. 비밀번호 등 민감값은 로그·URL 에 넣지 않는다.
 * [초보자 핵심 개념]
 * 1) 중복 확인 API: 저장 전에 가능 여부만 묻는 조회. 최종 중복 방지는 서버의 유니크 제약이 한다.
 * 2) 경로 한 곳 관리: 주소가 바뀌어도 이 파일만 고치면 된다.
 */
