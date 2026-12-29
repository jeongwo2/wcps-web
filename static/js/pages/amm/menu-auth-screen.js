/**
 * @fileName menu-auth-screen.js
 * @description 메뉴 권한 관리(AMM_MENU_AUTH) 운영 모드 진입. 권한그룹 API 를 공용 화면(menu-auth-matrix-screen)의 데이터 어댑터로 연결한다.
 * @see 역할 관리 > 권한설정 > 메뉴 권한 (AMM_MENU_AUTH)
 * @중요기능 역할 목록·메뉴 트리 조회, 역할별 메뉴 권한 조회·저장(조회·등록·수정·삭제·엑셀)
 * @dependencies ./menu-auth-matrix-screen.js, ./menu-auth-preview-screen.js, ../../features/permissions/auth-grp-api.js
 * @연계API access/roles (목록, 상세 {id}, 메뉴 권한 저장 {id}/menu-permissions)
 * @history 2026.11.14 화면 신규 구현
 * @history 2026.11.15 운영 모드를 권한그룹 API 에 연결
 * @history 2026.11.24 탭·단순 표를 제거하고 단일 화면 와이어프레임 공용 화면으로 교체
 */
import { createRoleApi } from '../../features/permissions/auth-grp-api.js'
import { mountMenuAuth } from './menu-auth-matrix-screen.js'
import { mount as mountPreviewScreen } from './menu-auth-preview-screen.js'
import { createUnwrapper } from '../../common/api-response.js'

const KEY_BY_ACTION = { READ: 'R', CREATE: 'C', UPDATE: 'U', DELETE: 'D', EXCEL: 'X' }
const ACTION_BY_KEY = Object.fromEntries(Object.entries(KEY_BY_ACTION).map(([action, key]) => [key, action]))
const SYSTEM_ADMIN_CODE = 'SYS_ADMIN'

/**
 * @description 서버 응답의 성공 여부를 확인하고 업무 데이터 부분을 반환한다.
 * @사용처 같은 파일의 createLiveSource().
 */
const unwrap = createUnwrapper('권한 설정 요청을 처리하지 못했습니다.', { strict: true })

/** 평면 메뉴 목록(menuId·parentMenuId)을 트리로 만든다. 상위가 목록에 없으면 최상위로 본다. */
function buildTree(menus) {
  const nodes = new Map(menus.map((menu) => [menu.menuId, { id: String(menu.menuId), title: menu.menuNm, code: menu.menuPath ?? '', area: '', children: [], order: menu.sortOrdr ?? 0 }]))
  const roots = []
  menus.forEach((menu) => {
    const node = nodes.get(menu.menuId)
    const parent = (menu.parentMenuId ?? null) === null ? null : nodes.get(menu.parentMenuId)
    parent && parent !== node ? parent.children.push(node) : roots.push(node)
  })
  const settle = (node, area) => { node.area = area; node.children.sort((a, b) => a.order - b.order); node.children.forEach((child) => settle(child, area)) }
  roots.forEach((root) => settle(root, root.id)) // 업무영역 = 최상위 메뉴
  return roots
}

/**
 * @name createLiveSource
 * @param {Function} request - 공통 HTTP 요청 함수
 * @param {AbortSignal} signal - 화면 종료 취소 신호
 * @returns {Object} 공용 화면용 어댑터
 */
function createLiveSource(request, signal) {
  const api = createRoleApi(request)
  const snapshots = new Map()
  let branches = new Set()
  const pathFor = (roleId) => 'admin/roles/' + encodeURIComponent(roleId) + '/matrix'
  const call = async (path, options = {}) => unwrap(await request(path, { ...options, signal, useResponseMessage: true }))
  return {
    async init() {
      const roles = unwrap(await api.list('', signal))
      if (!Array.isArray(roles) || !roles.length) throw new Error('사용 중인 권한그룹이 없습니다.')
      const first = unwrap(await api.get(roles[0].authorGrpId, signal))
      const tree = buildTree(first.menus)
      branches = new Set(first.menus.filter((menu) => menu.parentMenuId !== null && menu.parentMenuId !== undefined).map((menu) => String(menu.parentMenuId)))
      return {
        roles: roles.map((role) => ({
          value: String(role.authorGrpId), name: role.authorGrpNm, code: role.authorGrpCode,
          base: role.sysDfltYn === 'Y' || role.authorGrpCode === SYSTEM_ADMIN_CODE, use: role.useYn !== 'N', allMenus: role.authorGrpCode === SYSTEM_ADMIN_CODE,
        })),
        tree,
        areas: tree.map((root) => ({ value: root.id, label: root.title })),
      }
    },
    async load(roleId) {
      const matrix = await call(pathFor(roleId))
      const granted = new Map(matrix.items.map((item) => [String(item.menu_id), new Set(item.actions.map((action) => KEY_BY_ACTION[action]).filter(Boolean))]))
      snapshots.set(roleId, { version: matrix.version, granted })
      return granted
    },
    async save(roleId, grants, reason) {
      const snapshot = snapshots.get(roleId)
      if (!snapshot?.version) throw new Error('역할의 메뉴 권한을 다시 조회해 주세요.')
      const items = []
      const ids = new Set([...snapshot.granted.keys(), ...grants.keys()])
      for (const id of ids) {
        const before = snapshot.granted.get(id) ?? new Set()
        const draft = grants.get(id) ?? new Set()
        // 상위 메뉴는 조회만 상속한다. 기존에 별도로 저장된 기능 권한은 조회를 유지할 때 보존한다.
        const keys = branches.has(id) && draft.has('R') ? new Set([...before, 'R']) : draft
        const actions = [...keys].map((key) => ACTION_BY_KEY[key]).filter(Boolean)
        if (actions.length !== before.size || actions.some((action) => !before.has(KEY_BY_ACTION[action]))) {
          items.push({ menu_id: Number(id), actions })
        }
      }
      if (!items.length) return
      const saved = await call(pathFor(roleId), { method: 'PUT', body: { version: snapshot.version, items, change_reason: reason } })
      for (const item of items) snapshot.granted.set(String(item.menu_id), new Set(item.actions.map((action) => KEY_BY_ACTION[action])))
      snapshot.version = saved.version
    },
    async history(roleId, query) {
      const data = await call(pathFor(roleId) + '/history?' + new URLSearchParams(query))
      return { content: data.items, totalPages: Math.ceil(data.total_count / data.size) }
    },
  }
}

/**
 * @name mount
 * @param {Object} context - 라우터가 전달한 컨테이너·요청 함수·미리보기·신호·라우트
 * @returns {Function} 정리 함수
 */
export function mount(context) {
  if (context.preview) return mountPreviewScreen(context)
  return mountMenuAuth(context, createLiveSource(context.request, context.signal))
}

/*
 * [코드 리뷰]
 * - 기능: 권한그룹 API 의 평면 메뉴 목록을 트리로 바꿔 공용 화면에 넘기고, 저장 시 모든 메뉴의 5종 권한(Y/N)을 그대로 되돌려 보낸다.
 * - 데이터 흐름: access/roles(목록) → access/roles/{id}(메뉴 권한) → 화면 편집 → PUT menu-permissions.
 * - 개선점: [주의] 화면 체크는 편의 기능이며 접근 차단은 서버(SecurityConfig·권한 검사)가 담당한다. 역할별 인원·메뉴 수·최종 수정자 API 가 생기면 어댑터에 채운다.
 * [초보자 핵심 개념]
 * 1) 평면 → 트리: parentMenuId 로 부모를 찾아 children 에 넣으면 목록이 계층 구조가 된다.
 * 2) 상위 메뉴 권한은 하위 메뉴의 합집합으로 저장해 "하위가 보이면 상위 경로도 보인다"는 규칙을 지킨다.
 */
