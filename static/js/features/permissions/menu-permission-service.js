/**
 * @fileName menu-permission-service.js
 * @description 메뉴 권한 관리(AMM_MENU_AUTH) 규칙: 역할별 메뉴×(노출·조회·등록·수정·삭제·엑셀) 매트릭스, 상·하위 연동 체크, 변경 건수, 타 역할 복사, 사용자별 최종 노출(역할+그룹+개인 예외 합산·권한 출처). DOM 을 다루지 않는다.
 * @see pages/amm/menu-auth-preview-screen.js
 * @중요기능 노출↔행위 정합성 보정, 그룹 일괄 체크, 변경 diff, 역할 복사, 실효 메뉴 권한 합산과 출처 표시
 * @dependencies ../../config/menu-routes.js
 * @연계API 없음 (미리보기 전용. 운영 모드는 기존 access/roles 메뉴 권한 API 화면을 사용한다)
 * @history 2026.11.23 메뉴 권한 관리 화면정의서 반영 신규 작성
 */
import { menuGroups, routes } from '../../config/menu-routes.js'

/** 권한 열. access 는 메뉴 노출(진입), 나머지는 화면 버튼 권한이며 엑셀은 개인정보 보호를 위해 별도 열로 분리한다. */
export const PERMISSION_COLUMNS = Object.freeze([
  { key: 'access', label: '노출' }, { key: 'R', label: '조회' }, { key: 'C', label: '등록' }, { key: 'U', label: '수정' }, { key: 'D', label: '삭제' }, { key: 'X', label: '엑셀' },
])
const ACTION_KEYS = Object.freeze(['R', 'C', 'U', 'D', 'X'])
const MAX_REASON = 500
export const PORTALS = Object.freeze({ user: '사용자', admin: '관리자', developer: '개발자' })

/** 권한 설정 대상 역할. */
export const MENU_ROLES = Object.freeze([
  { value: 'SYS_ADMIN', label: 'SYS_ADMIN (시스템 관리자)' },
  { value: 'ROLE_EMP_BASE', label: 'ROLE_EMP_BASE (전사 임직원 기본)' },
  { value: 'ROLE_HR_ADMIN', label: 'ROLE_HR_ADMIN (조직/인사 관리자)' },
  { value: 'ROLE_SEC_ADMIN', label: 'ROLE_SEC_ADMIN (권한 관리자)' },
  { value: 'ROLE_CSM_OPR', label: 'ROLE_CSM_OPR (콘텐츠 운영자)' },
  { value: 'ROLE_AUDITOR', label: 'ROLE_AUDITOR (감사 담당자)' },
  { value: 'ROLE_ADM_BOARD', label: 'ROLE_ADM_BOARD (게시판·소통 관리자)' },
  { value: 'APPROVAL_MGR', label: 'APPROVAL_MGR (전자결재 운영자)' },
  { value: 'ROLE_STD_REV', label: 'ROLE_STD_REV (데이터표준 검토)' },
  { value: 'ROLE_SEC_AUDIT', label: 'ROLE_SEC_AUDIT (보안감사)' },
  { value: 'ROLE_DATA_MGR', label: 'ROLE_DATA_MGR (데이터 관리자)' },
  { value: 'ROLE_AUDIT_VIEW', label: 'ROLE_AUDIT_VIEW (운영감사 열람)' },
  { value: 'ROLE_PARTNER', label: 'ROLE_PARTNER (협력사 담당자)' },
  { value: 'ROLE_TEMP', label: 'ROLE_TEMP (임시 업무 역할)' },
])

const items = routes.filter((route) => route.group && !route.hidden && !route.headerMenu)
/** 포털 구분을 반영한 메뉴 트리: [{ group, items: [{ code, title }] }]. */
export function menuTree(portal = '') {
  return menuGroups.filter((group) => !portal || group.audience === portal)
    .map((group) => ({ group: { code: group.code, title: group.title, audience: group.audience }, items: items.filter((route) => route.group === group.code).map((route) => ({ code: route.code, title: route.title, group: group.code })) }))
    .filter((node) => node.items.length)
}
const titleByCode = new Map(items.map((route) => [route.code, route.title]))
// 조회·현황·통계·이력 성격의 화면은 등록·수정·삭제 버튼이 없다. [주의] 메뉴 정의에 기능 목록이 생기면 그 값으로 대체한다.
const READ_ONLY_TITLE = /(조회|현황|통계|이력|대시보드|로그|모니터링)/
/** 화면에 해당 기능 버튼이 있는지(없으면 매트릭스에서 [ - ] 비활성). 조회·엑셀은 항상 있다. */
export function supportsTitle(title, key) {
  if (key === 'M') return /(인사|사용자|사원|부서|개인|성명|연락처)/.test(title ?? '')
  if (key !== 'C' && key !== 'U' && key !== 'D') return true
  return !READ_ONLY_TITLE.test(title ?? '')
}
export const supportsKey = (code, key) => supportsTitle(titleByCode.get(code), key)
const allItems = () => menuTree().flatMap((node) => node.items.map((item) => ({ ...item, audience: node.group.audience })))

/** 행위가 하나라도 있으면 노출을 켜고, 노출이 없으면 행위를 모두 지운다(정합성 보정). */
export function normalize(keys) {
  const next = new Set(keys)
  if (ACTION_KEYS.some((key) => next.has(key))) next.add('access')
  if (!next.has('access')) ACTION_KEYS.forEach((key) => next.delete(key))
  return next
}

const seedRole = (role) => {
  const grants = new Map()
  for (const item of allItems()) {
    let keys = []
    if (role === 'SYS_ADMIN') keys = ['access', ...ACTION_KEYS]
    else if (role === 'ROLE_EMP_BASE' && item.audience === 'user') keys = ['access', 'R']
    else if (role === 'ROLE_ADM_BOARD' && item.group === 'CSM') keys = ['access', 'R', 'C', 'U', 'D']
    else if (role === 'APPROVAL_MGR' && item.group === 'APR_ADMIN') keys = ['access', 'R', 'C', 'U', 'X']
    else if (role === 'ROLE_STD_REV' && item.group === 'DVP') keys = ['access', 'R']
    else if (role === 'ROLE_SEC_AUDIT' && item.group === 'OAM') keys = ['access', 'R', 'X']
    grants.set(item.code, new Set(keys.filter((key) => key === 'access' || supportsKey(item.code, key))))
  }
  return grants
}
const copyGrants = (grants) => new Map([...grants].map(([code, keys]) => [code, new Set(keys)]))

const USERS = Object.freeze([
  { id: 'u1', name: '홍길동', empNo: '20210315', dept: '디지털혁신팀', roles: ['ROLE_EMP_BASE', 'ROLE_STD_REV'], groups: [{ name: '차세대TF그룹 (GRP_NEXT_GEN)', roles: [] }], personal: [{ menu: 'CSM_NOTI_MGT', keys: ['access', 'R', 'C', 'U'], to: '2026-12-31', label: '공지사항등록' }] },
  { id: 'u2', name: '박인사', empNo: '20220512', dept: '인사총무팀', roles: ['ROLE_EMP_BASE'], groups: [], personal: [] },
  { id: 'u3', name: '이게시', empNo: '20200101', dept: '기업문화팀', roles: ['ROLE_EMP_BASE', 'ROLE_ADM_BOARD'], groups: [], personal: [] },
])

/**
 * @name createMenuPermissionPreview
 * @returns {Object} roles/get/save/copy/changeCount/users/effective
 */
export function createMenuPermissionPreview() {
  const saved = new Map()
  const modifiedMeta = new Map() // 역할 → 최종 저장 시각(미리보기용, 서버 이력 아님)
  const load =(role) => { if (!saved.has(role)) saved.set(role, seedRole(role)); return saved.get(role) }
  const roleName = (code) => MENU_ROLES.find((role) => role.value === code)?.label.split(' ')[0] ?? code
  return {
    roles: () => MENU_ROLES, users: () => USERS.map((user) => ({ id: user.id, name: user.name, empNo: user.empNo, dept: user.dept })),
    get: (role) => copyGrants(load(role)),
    /** 변경된 메뉴 수(저장본과 비교). */
    changeCount(role, draft) {
      const base = load(role)
      return [...draft].filter(([code, keys]) => [...keys].sort().join() !== [...(base.get(code) ?? [])].sort().join()).length
    },
    /** 변경 사유(필수, 감사 이력)와 함께 저장한다. */
    save(role, draft, reason) {
      const text = String(reason ?? '').trim()
      if (!text || text.length > MAX_REASON) throw new Error(`변경 사유를 1~${MAX_REASON}자로 입력해 주세요.`)
      saved.set(role, new Map([...draft].map(([code, keys]) => [code, normalize(keys)])))
      modifiedMeta.set(role, new Date())
    },
    /** 미리보기 세션에서 마지막으로 저장한 시각(없으면 null). */
    modifiedAt: (role) => modifiedMeta.get(role) ?? null,
    /** 타 역할의 권한을 초안으로 복사한다(저장 전 확인용). */
    copy: (source) => copyGrants(load(source)),
    /** 사용자별 최종 노출: 역할+그룹+개인 예외를 합산하고 메뉴별 권한 출처를 남긴다. */
    effective(userId) {
      const user = USERS.find((item) => item.id === userId)
      if (!user) throw new Error('사용자를 선택해 주세요.')
      const sources = [...user.roles.map((code) => ({ kind: '역할', text: `${roleName(code)}` })), ...user.groups.map((g) => ({ kind: '그룹', text: g.name })), ...user.personal.map((p) => ({ kind: '개인예외', text: `${p.label}(~${p.to})` }))]
      const merged = new Map()
      const add = (code, keys, source) => { const cur = merged.get(code) ?? { keys: new Set(), sources: [] }; keys.forEach((k) => cur.keys.add(k)); if (!cur.sources.includes(source)) cur.sources.push(source); merged.set(code, cur) }
      user.roles.forEach((role) => load(role).forEach((keys, code) => { if (keys.has('access')) add(code, keys, roleName(role)) }))
      user.personal.forEach((p) => add(p.menu, p.keys, '개인예외권한'))
      const tree = menuTree().map((node) => ({ ...node, items: node.items.map((item) => ({ ...item, perm: merged.get(item.code) ? { keys: [...normalize(merged.get(item.code).keys)], sources: merged.get(item.code).sources } : null })) }))
      return { user: { name: user.name, empNo: user.empNo, dept: user.dept }, sources, tree }
    },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 권한은 메뉴 코드 → 키 집합(노출·R·C·U·D·X)으로 보관하고, 저장 전 normalize 로 노출·행위 모순을 없앤다.
 * - 데이터 흐름: 화면 초안(draft) 편집 → changeCount 로 대기 건수 → save(사유 필수) → saved. 사용자 미리보기는 역할·개인 예외를 합집합으로 만든다.
 * - 개선점: [주의] 화면의 노출·버튼 제어는 편의이며 실제 접근 차단은 서버 권한 검사가 담당한다. 엑셀(다운로드) 권한은 개인정보 감사 대상이므로 별도 열로 분리했다.
 *   TODO:[개선안] 버튼 단위 세부 권한(일괄다운·조기마감 등)은 메뉴 정의의 특수 권한 목록으로 확장한다.
 * [초보자 핵심 개념]
 * 1) 합집합 권한: 여러 역할·그룹·예외가 있으면 허용된 권한은 모두 더해지고, 출처를 함께 보여 줘야 원인을 추적할 수 있다.
 * 2) 정합성 보정: "메뉴가 안 보이는데 등록 버튼만 허용" 같은 모순은 저장 전에 자동으로 정리한다.
 */
