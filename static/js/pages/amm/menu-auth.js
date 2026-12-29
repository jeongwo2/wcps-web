/** 이전 메뉴 권한 주소를 역할 관리의 권한설정 탭으로 연결한다. */
const query = new URLSearchParams({ tab: 'permissions', view: 'menu' })
const roleId = new URLSearchParams(globalThis.location.search).get('role_id')
if (roleId && /^\d+$/.test(roleId)) query.set('role_id', roleId)
globalThis.location.replace(`./role-mgt.html?${query}`)
