/**
 * @fileName auth-grp-api.js
 * @description 권한그룹과 메뉴 권한 요청을 공통 통신 모듈에 전달한다.
 * @see auth-grp-service.js
 * @중요기능 권한그룹 조회·저장·삭제 및 메뉴 권한 저장
 * @dependencies 공통 HTTP 요청 함수
 * @연계API access/roles 하위 권한 API
 * @history 2026.11.14 권한그룹 API 주석 정리
 */
const rolesPath = 'access/roles'

/**
 * @name createRoleApi
 * @param {Function} request - 공통 HTTP 요청 함수
 * @returns {Object} 권한그룹 API 요청 함수 모음
 */
export function createRoleApi(request) {
  return {
    /**
     * @description 검색 조건에 맞는 목록을 조회해 반환한다.
     * @사용처 features/permissions/auth-grp-service.js의 listRoles() → 반환 객체의 list().
     */
    list(keyword, signal) {
      const query = keyword ? `?keyword=${encodeURIComponent(keyword)}` : ''
      return request(`${rolesPath}${query}`, { signal })
    },
    /**
     * @description 식별자에 해당하는 항목을 조회해 반환한다.
     * @사용처 pages/amm/menu-auth-screen.js의 init(), pages/amm/menu-auth-screen.js의 load() → 반환 객체의
     * get().
     */
    get(authorGrpId, signal) {
      return request(`${rolesPath}/${encodeURIComponent(authorGrpId)}`, { signal })
    },
    /**
     * @description 등록 입력을 처리해 새 항목을 생성한다.
     * @사용처 features/permissions/auth-grp-service.js의 saveRole() → 반환 객체의 create().
     */
    create(role) {
      return request(rolesPath, { method: 'POST', body: role })
    },
    /**
     * @description 선택 항목의 변경 입력을 저장한다.
     * @사용처 features/permissions/auth-grp-service.js의 saveRole() → 반환 객체의 update().
     */
    update(authorGrpId, role) {
      return request(`${rolesPath}/${encodeURIComponent(authorGrpId)}`, {
        method: 'PUT',
        body: role,
      })
    },
    /**
     * @description 선택 권한그룹들의 삭제를 요청한다.
     * @사용처 features/permissions/auth-grp-service.js의 deleteRoles() → 반환 객체의 deleteMany().
     */
    deleteMany(authorGrpIds) {
      return request(rolesPath, { method: 'DELETE', body: { authorGrpIds } })
    },
    /**
     * @description 선택 권한그룹의 메뉴별 기능 권한을 저장한다.
     * @사용처 pages/amm/menu-auth-screen.js의 save(), features/permissions/auth-grp-service.js의 savePermissions() →
     * 반환 객체의 saveMenuPermissions().
     */
    saveMenuPermissions(authorGrpId, permissions) {
      return request(`${rolesPath}/${encodeURIComponent(authorGrpId)}/menu-permissions`, {
        method: 'PUT',
        body: permissions,
      })
    },
  }
}
