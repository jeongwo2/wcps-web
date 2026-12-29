/**
 * @fileName usr-grp-api.js
 * @description 사용자그룹·구성원·권한그룹 연결 요청을 구성한다.
 * @see usr-grp-screen.js
 * @중요기능 그룹 조회·저장, 구성원·권한 연결 및 변경이력 조회
 * @dependencies 공통 HTTP 요청 함수
 * @연계API user-groups 하위 사용자그룹 API
 * @history 2026.11.14 그룹 API 계약 주석 정리
 */
const userGroupsPath = 'user-groups'

/**
 * @description 빈 검색값을 제외하고 URL 쿼리 문자열을 만든다.
 * @사용처 같은 파일의 get(), export().
 */
function queryString(values) {
  const query = new URLSearchParams(
    Object.entries(values).filter(([, value]) => value !== '' && value !== null && value !== undefined),
  )
  return query.toString()
}

/**
 * @name createUserGroupApi
 * @param {Function} request - 공통 HTTP 요청 함수
 * @returns {Object} 사용자그룹 API 요청 함수 모음
 * @throws {TypeError} 공통 요청 함수가 아닌 경우
 */
export function createUserGroupApi(request) {
  if (typeof request !== 'function') throw new TypeError('공통 요청 함수가 필요합니다.')
  /**
   * @description 사용자그룹 식별자를 인코딩해 그룹 API 상대 경로를 만든다.
   * @사용처 같은 파일의 get(), update(), updateStatus().
   */
  const groupPath = (groupId) => `${userGroupsPath}/${encodeURIComponent(groupId)}`
  /**
   * @description 공통 요청 함수로 조회하고 성공 응답의 업무 데이터를 추출한다.
   * @사용처 같은 파일의 list(), parentCandidates(), memberCandidates().
   */
  const get = (path, filters, signal) => {
    const query = queryString(filters)
    return request(`${path}${query ? `?${query}` : ''}`, { signal })
  }

  return {
    /**
     * @description 검색 조건에 맞는 목록을 조회해 반환한다.
     * @사용처 pages/uom/usr-grp-screen.js의 loadGroups(), pages/uom/usr-grp-screen.js의 saveGroup() → 반환
     * 객체의 list().
     */
    list(filters, signal) {
      return get(userGroupsPath, filters, signal)
    },
    /**
     * @description 식별자에 해당하는 항목을 조회해 반환한다.
     * @사용처 pages/uom/usr-grp-screen.js의 loadGroupDetail() → 반환 객체의 get().
     */
    get(groupId, signal) {
      return request(groupPath(groupId), { signal })
    },
    /**
     * @description 등록 입력을 처리해 새 항목을 생성한다.
     * @사용처 pages/uom/usr-grp-screen.js의 saveGroup() → 반환 객체의 create().
     */
    create(group, signal) {
      return request(userGroupsPath, { method: 'POST', body: group, signal })
    },
    /**
     * @description 선택 항목의 변경 입력을 저장한다.
     * @사용처 pages/uom/usr-grp-screen.js의 saveGroup() → 반환 객체의 update().
     */
    update(groupId, group, signal) {
      return request(groupPath(groupId), { method: 'PUT', body: group, signal })
    },
    /**
     * @description 권한 적용 기간과 선택값에 맞춰 행의 상태 표시를 갱신한다.
     * @사용처 pages/uom/usr-grp-screen.js의 saveGroup() → 반환 객체의 updateStatus().
     */
    updateStatus(groupId, status, signal) {
      return request(`${groupPath(groupId)}/status`, { method: 'PATCH', body: status, signal })
    },
    /**
     * @description 상위 그룹으로 지정할 수 있는 후보를 조회한다.
     * @사용처 pages/uom/usr-grp-screen.js의 refreshParentOptions() → 반환 객체의 parentCandidates().
     */
    parentCandidates(groupId, filters, signal) {
      return get(`${groupPath(groupId)}/parent-candidates`, filters, signal)
    },
    /**
     * @description 그룹에 추가할 수 있는 구성원 후보를 조회한다.
     * @사용처 pages/uom/usr-grp-screen.js의 loadCandidates() → 반환 객체의 memberCandidates().
     */
    memberCandidates(groupId, filters, signal) {
      return get(`${groupPath(groupId)}/member-candidates`, filters, signal)
    },
    /**
     * @description 선택 그룹에 연결된 구성원을 조회한다.
     * @사용처 pages/uom/usr-grp-screen.js의 loadMemberList() → 반환 객체의 members().
     */
    members(groupId, filters, signal) {
      return get(`${groupPath(groupId)}/members`, filters, signal)
    },
    /**
     * @description 선택한 구성원들을 그룹에 연결한다.
     * @사용처 pages/uom/usr-grp-screen.js의 이벤트·목록 콜백 → 반환 객체의 addMembers().
     */
    addMembers(groupId, payload, signal) {
      return request(`${groupPath(groupId)}/members`, { method: 'POST', body: payload, signal })
    },
    /**
     * @description 선택 구성원의 그룹 연결을 종료한다.
     * @사용처 pages/uom/usr-grp-screen.js의 이벤트·목록 콜백 → 반환 객체의 endMembers().
     */
    endMembers(groupId, payload, signal) {
      return request(`${groupPath(groupId)}/members/end`, { method: 'PATCH', body: payload, signal })
    },
    /**
     * @description 선택 그룹의 변경 이력을 조회한다.
     * @사용처 pages/uom/usr-grp-screen.js의 loadHistoryList() → 반환 객체의 histories().
     */
    histories(groupId, filters, signal) {
      return get(`${groupPath(groupId)}/histories`, filters, signal)
    },
    /**
     * @description 선택 그룹에 연결된 권한그룹을 조회한다.
     * @사용처 pages/uom/usr-grp-screen.js의 loadAuthGroupList() → 반환 객체의 authGroups().
     */
    authGroups(groupId, filters, signal) {
      return get(`${groupPath(groupId)}/auth-groups`, filters, signal)
    },
    /**
     * @description 연결할 수 있는 권한그룹 후보를 조회한다.
     * @사용처 pages/uom/usr-grp-screen.js의 loadAuthGroupCandidates() → 반환 객체의 authGroupCandidates().
     */
    authGroupCandidates(groupId, filters, signal) {
      return get(`${groupPath(groupId)}/auth-group-candidates`, filters, signal)
    },
    /**
     * @description 선택 권한그룹을 사용자그룹에 연결한다.
     * @사용처 pages/uom/usr-grp-screen.js의 saveAuthGroup() → 반환 객체의 addAuthGroup().
     */
    addAuthGroup(groupId, payload, signal) {
      return request(`${groupPath(groupId)}/auth-groups`, { method: 'POST', body: payload, signal })
    },
    /**
     * @description 선택한 권한그룹 연결을 종료한다.
     * @사용처 pages/uom/usr-grp-screen.js의 endSelectedLinks() → 반환 객체의 endAuthGroups().
     */
    endAuthGroups(groupId, payload, signal) {
      return request(`${groupPath(groupId)}/auth-groups/end`, { method: 'PATCH', body: payload, signal })
    },
    /**
     * @description 조회 조건에 맞는 다운로드 데이터를 요청하거나 미리보기 파일을 만든다.
     * @사용처 pages/uom/usr-grp-screen.js의 이벤트·목록 콜백 → 반환 객체의 export().
     */
    export(filters, signal) {
      const query = queryString(filters)
      return request(`${userGroupsPath}/export${query ? `?${query}` : ''}`, {
        responseType: 'blob',
        signal,
      })
    },
  }
}
