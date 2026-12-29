/**
 * @fileName role-scope-service.js
 * @description 역할(AMM_ROLE_MGT)의 업무 모듈별 행위(조회·등록·수정·삭제·엑셀)와 데이터 조회 범위(Data Scope) 규칙. DOM 을 다루지 않는다.
 * @see pages/amm/role-mgt-screen.js
 * @중요기능 모듈×행위 매트릭스 기본값 생성, 데이터 조회 범위 5단계, 범위·행위 정합성 검증
 * @dependencies 없음
 * @연계API 없음 (모듈별 권한 저장 API 연결 전 미리보기 전용. 운영 모드에서는 매트릭스를 조회·저장하지 않는다)
 * @history 2026.11.23 역할 관리 화면정의서 반영 신규 작성
 */

/** 업무 모듈. */
export const MODULES = Object.freeze([
  { key: 'APPR', label: '전자결재 (APPR)' }, { key: 'ATT', label: '근태·휴가 (ATT)' }, { key: 'ORG', label: '조직·인사 (ORG)' },
  { key: 'BRD', label: '공지·게시판 (BRD)' }, { key: 'SYS', label: '시스템관리 (SYS)' },
])
/** 행위. 역할의 기본 행위 템플릿(act*) 중 모듈별로 나누어 줄 수 있는 5종. */
export const ACTIONS = Object.freeze([
  { key: 'read', label: '조회' }, { key: 'create', label: '등록' }, { key: 'update', label: '수정' }, { key: 'delete', label: '삭제' }, { key: 'excel', label: '엑셀' },
])
/** 데이터 조회 범위(본부-실-팀-파트 조직 구조 기준). */
export const SCOPES = Object.freeze([
  { value: 'ALL', label: '전사전체' }, { value: 'DIV', label: '소속 본부(하위부서 포함)' }, { value: 'DEPT', label: '소속부서(겸직 포함)' },
  { value: 'SELF', label: '본인 데이터만' }, { value: 'NONE', label: '권한없음' },
])
export const NO_SCOPE = 'NONE'

/** 행 하나의 모듈 매트릭스 모양: { APPR: { read, create, update, delete, excel, scope }, ... } */
const emptyCell = () => ({ read: false, create: false, update: false, delete: false, excel: false, scope: NO_SCOPE })

/**
 * @name defaultMatrix
 * @description 역할의 기본 행위 템플릿(act*)과 역할 구분으로 모듈 매트릭스 초기값을 만든다. 시스템관리(SYS) 모듈은 시스템 역할에만 연다.
 * @param {{roleType?: string, actRead?: string, actCreate?: string, actUpdate?: string, actDelete?: string, actExcel?: string}} role
 * @returns {Object} 모듈별 행위·범위
 */
export function defaultMatrix(role = {}) {
  const scope = role.roleType === 'SYS' ? 'ALL' : 'DEPT'
  const flags = { read: role.actRead !== 'N', create: role.actCreate === 'Y', update: role.actUpdate === 'Y', delete: role.actDelete === 'Y', excel: role.actExcel === 'Y' }
  return Object.fromEntries(MODULES.map(({ key }) => [key, key === 'SYS' && role.roleType !== 'SYS' ? emptyCell() : { ...flags, scope }]))
}

/**
 * @description 매트릭스 정합성 검증: 행위를 하나라도 허용하면 범위가 있어야 하고, 범위가 없으면 행위를 허용할 수 없다.
 * @throws {Error} 모듈 값이 올바르지 않거나 범위와 행위가 어긋난 경우
 */
export function validateMatrix(matrix) {
  for (const { key, label } of MODULES) {
    const cell = matrix?.[key]
    if (!cell || !SCOPES.some((scope) => scope.value === cell.scope)) throw new Error(`${label}의 데이터 조회 범위를 선택해 주세요.`)
    const any = ACTIONS.some(({ key: action }) => cell[action] === true)
    if (any && cell.scope === NO_SCOPE) throw new Error(`${label}: 행위를 허용하려면 데이터 조회 범위를 선택해 주세요.`)
    if (!any && cell.scope !== NO_SCOPE) throw new Error(`${label}: 허용한 행위가 없으면 범위를 '권한없음'으로 지정해 주세요.`)
  }
}

/** 미리보기 저장소: 역할 코드별 매트릭스를 메모리에 보관한다(새로고침 전까지 유지). */
export function createScopePreview() {
  const saved = new Map()
  return {
    get: (role) => globalThis.structuredClone(saved.get(role.roleCode) ?? defaultMatrix(role)),
    save(roleCode, matrix) { validateMatrix(matrix); saved.set(roleCode, globalThis.structuredClone(matrix)) },
    remove(roleCode) { saved.delete(roleCode) },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 모듈별 행위·범위를 순수 데이터로 다루고 저장 전에 범위·행위 정합성을 검증한다.
 * - 데이터 흐름: 역할 행 → defaultMatrix(또는 저장본) → 화면 편집 → validateMatrix → 저장소.
 * - 개선점: [주의] 데이터 조회 범위는 서버(Mapper 조건)에서 강제해야 하며 화면 값은 설정 표현일 뿐이다. TODO:[개선안] 모듈별 권한 API(TB_ROLE_MODULE_PERM 등) 연결 시 이 저장소를 API 어댑터로 교체.
 * [초보자 핵심 개념]
 * 1) Data Scope: 같은 '조회' 권한이어도 전사/본부/부서/본인 중 어디까지 보이는지를 따로 정한다.
 * 2) 정합성 검증: 서로 모순되는 설정(행위 허용 + 범위 없음)은 저장 전에 막는다.
 */
