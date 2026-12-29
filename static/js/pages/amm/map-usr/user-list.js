/**
 * @fileName user-list.js
 * @description 사용자 목록(③)에 쓸 행 만들기: 필터 적용, 권한 상태 계산, 정렬(회수필요 → 만료 임박 → 성명).
 * @see 화면설계서 AMM_MAP_USR ② 조회조건, ③ 사용자 목록
 * @history 2026.12.25 신규 작성
 */
import { EXCEPTION_STATE, SOON_DAYS } from '../../../features/permissions/user-exception-service.js'

export const AUTH_STATE = Object.freeze({ REVOKE_NEEDED: 'REVOKE', SOON: 'SOON', NONE: 'NONE' })
const ACCOUNT_ACTIVE = 'ACTIVE'

/**
 * 사람 한 명의 권한 상태를 계산한다.
 * - 퇴사·중지 계정에 개인 예외가 남아 있으면 [회수필요]
 * - 예외 중 7일 이내 만료가 있으면 [D-n]
 */
function authStateOf(person, grants) {
  const live = grants.filter((g) => g.state !== EXCEPTION_STATE.EXPIRED)
  if ((person.status !== ACCOUNT_ACTIVE || person.revokeNeeded) && live.length) return { kind: AUTH_STATE.REVOKE_NEEDED, label: '회수필요', days: -1 }
  const soon = live.filter((g) => g.state === EXCEPTION_STATE.SOON).sort((a, b) => a.days - b.days)[0]
  if (soon) return { kind: AUTH_STATE.SOON, label: `D-${soon.days}`, days: soon.days }
  return { kind: AUTH_STATE.NONE, label: '-', days: Number.MAX_SAFE_INTEGER }
}

/**
 * @param {Object} service - createUserExceptionPreview() 결과
 * @param {Object} filters - keyword, dept, accountStatus, userType, role, expiring
 * @returns {Array} 화면에 그릴 행 목록(정렬 완료)
 */
export function buildUserRows(service, filters) {
  const grantsByPerson = Map.groupBy(service.list({ tab: 'ALL' }), (g) => g.empNo)
  const word = filters.keyword.trim().toLocaleLowerCase('ko-KR')
  return service.employees()
    .map((person) => {
      const grants = grantsByPerson.get(person.empNo) ?? []
      return { person, grants, auth: authStateOf(person, grants) }
    })
    .filter(({ person, grants, auth }) => {
      if (word && !`${person.name} ${person.empNo} ${person.loginId}`.toLocaleLowerCase('ko-KR').includes(word)) return false
      if (filters.dept && person.dept !== filters.dept) return false
      if (filters.accountStatus && person.status !== filters.accountStatus) return false
      if (filters.userType !== 'ALL' && person.userType !== filters.userType) return false
      if (filters.role && !service.summaryOnly && !grants.some((g) => g.roleCode === filters.role)) return false
      if (filters.expiring && !(auth.kind === AUTH_STATE.SOON && auth.days <= SOON_DAYS)) return false
      return true
    })
    .sort((a, b) => a.auth.days - b.auth.days || a.person.name.localeCompare(b.person.name, 'ko'))
}

/** 목록 위 요약 문구용 건수 */
export function summarize(rows) {
  return {
    total: rows.length,
    soon: rows.filter((row) => row.auth.kind === AUTH_STATE.SOON).length,
    revoke: rows.filter((row) => row.auth.kind === AUTH_STATE.REVOKE_NEEDED).length,
  }
}
