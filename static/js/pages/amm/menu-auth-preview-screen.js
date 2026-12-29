/**
 * @fileName menu-auth-preview-screen.js
 * @description 메뉴 권한 관리(AMM_MENU_AUTH) 미리보기 모드. 샘플 서비스(menu-permission-service)를 공용 화면의 데이터 어댑터로 연결한다.
 * @see pages/amm/menu-auth-matrix-screen.js(공용 화면), pages/amm/menu-auth-screen.js(미리보기 모드에서 이 화면으로 연결)
 * @중요기능 샘플 역할·메뉴 트리 제공, 저장 시 샘플 서비스 정합성 보정
 * @dependencies ./menu-auth-matrix-screen.js, ../../features/permissions/menu-permission-service.js
 * @연계API 없음 (미리보기 전용. 운영 모드는 권한그룹 메뉴 권한 API 어댑터를 사용한다)
 * @history 2026.11.23 메뉴 권한 관리 화면정의서 반영
 * @history 2026.11.24 화면 본체를 공용 모듈로 분리하고 어댑터만 남김
 */
import { mountMenuAuth } from './menu-auth-matrix-screen.js'
import { PORTALS, createMenuPermissionPreview, menuTree } from '../../features/permissions/menu-permission-service.js'

const BASE_ROLES = new Set(['SYS_ADMIN', 'ROLE_EMP_BASE']) // <기본> 시스템 필수 역할

/**
 * @name createPreviewSource
 * @returns {Object} 공용 화면용 어댑터
 */
export function createPreviewSource() {
  const service = createMenuPermissionPreview()
  const groups = menuTree('')
  const tree = groups.map((node) => ({
    id: `group:${node.group.code}`, title: node.group.title, code: '', area: node.group.audience,
    children: (() => {
      const items = node.items.map((item) => ({ id: item.code, title: item.title, code: item.code, area: node.group.audience, children: [] }))
      if (node.group.code === 'UAM') {
        return [
          {
            id: 'group:UAM_ACCOUNT', title: '계정/그룹', code: '', area: node.group.audience,
            children: [
              ...items,
              { id: 'UAM_USER_DETAIL_HIDDEN', title: '사용자상세(숨)', code: '', area: node.group.audience, children: [] },
            ],
          },
          { id: 'group:UAM_HISTORY', title: '사용자 변경이력', code: '', area: node.group.audience, children: [] },
        ]
      }
      if (node.group.code === 'UOM') {
        return [
          { id: 'group:UOM_PERSONNEL', title: '인사/발령', code: '', area: node.group.audience, children: items },
          { id: 'group:UOM_HISTORY', title: '인사변경 이력', code: '', area: node.group.audience, children: [] },
        ]
      }
      return items
    })(),
  }))
  const leafIds = new Set(tree.flatMap((node) => node.children.map((child) => child.id)))
  const withoutAccess = (grants) => new Map([...grants].map(([id, keys]) => [id, new Set([...keys].filter((key) => key !== 'access'))]))
  return {
    async init() {
      return {
        roles: service.roles().map((role) => ({
          value: role.value, name: role.label.match(/\((.*)\)$/)?.[1] || role.label, code: role.value, base: BASE_ROLES.has(role.value), use: true,
          allMenus: role.value === 'SYS_ADMIN', menuCount: [...service.get(role.value).values()].filter((keys) => keys.has('R')).length,
        })),
        tree,
        areas: Object.entries(PORTALS).map(([value, label]) => ({ value, label })),
      }
    },
    async load(role) { return withoutAccess(service.get(role)) },
    async save(role, grants, reason) {
      service.save(role, new Map([...grants].filter(([id]) => leafIds.has(id))), reason)
    },
    users: () => service.users(),
    effective: (userId) => service.effective(userId),
  }
}

/**
 * @param {Object} context - 라우터 컨텍스트
 * @returns {Function} 정리 함수
 */
export function mount(context) {
  return mountMenuAuth(context, createPreviewSource())
}

/*
 * [코드 리뷰]
 * - 기능: 샘플 서비스를 공용 화면의 source 계약(init/load/save)에 맞춰 감싼다. 상위 그룹은 화면용 노드이며 저장 대상이 아니다.
 * - 데이터 흐름: service.get(role)(access 키 제거) → 화면 초안 → save 시 말단 메뉴만 service.save(정합성 보정 후 보관).
 * [초보자 핵심 개념]
 * 1) 어댑터: 서로 다른 데이터 모양을 화면이 기대하는 하나의 모양으로 바꿔 주는 얇은 변환 계층이다.
 * 2) 미리보기 모드: 서버 없이 화면 흐름만 검증하는 용도이며 실제 권한에는 영향이 없다.
 */
