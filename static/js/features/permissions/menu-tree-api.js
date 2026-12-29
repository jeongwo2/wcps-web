/**
 * @fileName menu-tree-api.js
 * @description 시스템별 메뉴 트리 요청 경로와 전송 형식을 정의한다.
 * @see menu-tree.js
 * @중요기능 시스템 조회, 메뉴 조회·저장·정렬·삭제
 * @dependencies 공통 HTTP 요청 함수
 * @연계API systems, access/systems/{sysId}/menus
 * @history 2026.11.14 메뉴 API 계약 주석 정리
 */
const systemsPath = 'systems'

/**
 * @description 시스템 식별자를 인코딩해 시스템별 메뉴 API 경로를 만든다.
 * @사용처 같은 파일의 listMenus(), getMenu(), createMenu().
 */
function systemMenusPath(sysId) {
  if (sysId === null || sysId === undefined || String(sysId).trim() === '') {
    throw new TypeError('시스템 ID가 필요합니다.')
  }
  return `access/${systemsPath}/${encodeURIComponent(sysId)}/menus`
}

/**
 * @name createMenuApi
 * @param {Function} request - 공통 HTTP 요청 함수
 * @returns {Object} 시스템·메뉴 API 요청 함수 모음
 * @throws {TypeError} 공통 요청 함수가 아닌 경우
 */
export function createMenuApi(request) {
  if (typeof request !== 'function') throw new TypeError('공통 요청 함수가 필요합니다.')
  return {
    /**
     * @description 메뉴가 속할 시스템 후보를 조회한다.
     * @사용처 pages/amm/menu-tree-screen.js의 loadRemoteSystems() → 반환 객체의 listSystems().
     */
    listSystems(signal) {
      return request(`${systemsPath}?useYn=Y`, { signal })
    },
    /**
     * @description 선택 시스템의 메뉴 목록을 조회한다.
     * @사용처 pages/amm/menu-tree-screen.js의 loadRemoteMenus() → 반환 객체의 listMenus().
     */
    listMenus(sysId, keyword = '', signal) {
      const query = keyword ? `?keyword=${encodeURIComponent(keyword)}` : ''
      return request(`${systemMenusPath(sysId)}${query}`, { signal })
    },
    /**
     * @description 선택 메뉴의 상세 정보를 조회한다.
     * @사용처 pages/amm/menu-tree-screen.js의 loadRemoteDetail() → 반환 객체의 getMenu().
     */
    getMenu(sysId, menuId, signal) {
      return request(`${systemMenusPath(sysId)}/${encodeURIComponent(menuId)}`, { signal })
    },
    histories(menuId, query, signal) {
      return request('amm/menus/' + encodeURIComponent(menuId) + '/histories?' + new URLSearchParams(query), { signal })
    },
    impact(menuId, action, signal) {
      return request('amm/menus/' + encodeURIComponent(menuId) + '/impact?' + new URLSearchParams({ action }), { signal })
    },
    /**
     * @description 신규 메뉴 입력을 서버에 전송한다.
     * @사용처 pages/amm/menu-tree-screen.js의 handleSave() → 반환 객체의 createMenu().
     */
    createMenu(sysId, menu) {
      return request(systemMenusPath(sysId), {
        method: 'POST',
        body: menu,
        useResponseMessage: true,
      })
    },
    /**
     * @description 기존 메뉴의 편집값을 서버에 전송한다.
     * @사용처 pages/amm/menu-tree-screen.js의 handleSave() → 반환 객체의 updateMenu().
     */
    updateMenu(sysId, menuId, menu) {
      return request(`${systemMenusPath(sysId)}/${encodeURIComponent(menuId)}`, {
        method: 'PUT',
        body: menu,
        useResponseMessage: true,
      })
    },
    /**
     * @description 시스템별 메뉴 순서 변경을 서버에 전송한다.
     * @사용처 pages/amm/menu-tree-screen.js의 handleClick() → 반환 객체의 reorderMenus().
     */
    reorderMenus(sysId, reorder) {
      return request(`${systemMenusPath(sysId)}/reorder`, {
        method: 'PATCH',
        body: reorder,
        useResponseMessage: true,
      })
    },
    /**
     * @description 선택 메뉴의 삭제를 서버에 요청한다.
     * @사용처 pages/amm/menu-tree-screen.js의 handleClick() → 반환 객체의 deleteMenu().
     */
    deleteMenu(sysId, menuId, reason = '') {
      return request(`${systemMenusPath(sysId)}/${encodeURIComponent(menuId)}`, {
        method: 'DELETE',
        body: { change_reason: reason, reason },
        useResponseMessage: true,
      })
    },
  }
}
