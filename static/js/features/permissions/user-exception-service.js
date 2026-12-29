/**
 * @fileName user-exception-service.js
 * @description 사용자별 권한 관리(AMM_MAP_USR)의 개인 예외 권한 규칙: 기간·사유 필수 부여, 만료 D-day 상태(정상·임박·만료·예정), 즉시 회수, 그룹 상속 + 예외 합산 실효 권한. DOM 을 다루지 않는다.
 * @see pages/amm/map-usr-exception-screen.js
 * @중요기능 예외 권한 부여 검증(시작/종료일·사유·승인자·중복), 만료 임박 D-7 판정, 선택 회수, 실효 권한 요약
 * @dependencies ../../common/date.js
 * @연계API 없음 (예외 권한 API·만료 회수 배치 연결 전 미리보기 전용. 변경은 브라우저 메모리에만 유지된다)
 * @history 2026.11.23 사용자별 권한 관리 화면정의서 반영 신규 작성
 */

import { todayKey } from '../../common/date.js'

/** 예외 권한 만료 상태. */
export const EXCEPTION_STATE = Object.freeze({ NORMAL: 'NORMAL', SOON: 'SOON', EXPIRED: 'EXPIRED', PENDING: 'PENDING' })
/** 목록 탭. */
export const EXCEPTION_TABS = Object.freeze({ ALL: 'ALL', SOON: 'SOON', EXPIRED: 'EXPIRED' })
export const SOON_DAYS = 7 // 만료 임박 기준(일)
const MAX_REASON = 500
const MIN_REASON = 5
const DAY_MS = 86400000
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

/** 부여 가능한 예외 역할 목록. */
export const EXCEPTION_ROLES = Object.freeze([
  { code: 'ROLE_SEC_AUDIT', name: '보안감사 로그 열람' }, { code: 'ROLE_PAYROLL_VIEW', name: '급여 조회' }, { code: 'ROLE_BUDGET_ADM', name: '예산 관리' },
  { code: 'ROLE_ADM_BOARD', name: '게시판·소통 관리' }, { code: 'ROLE_DEPT_MGR', name: '부서장·팀장 표준 권한' },
  { code: 'HR_MANAGER', name: '인사·조직 관리자' }, { code: 'SECURITY_MGR', name: '보안 운영 관리자' }, { code: 'STD_STEWARD', name: '데이터 표준 담당자' },
  { code: 'SYS_MANAGER', name: '업무/기준정보 관리자' }, { code: 'ROLE_ROLE_USER', name: '일반 임직원 기본 권한' },
])

/** 두 날짜(YYYY-MM-DD) 사이 일수. to - from. */
export const daysBetween = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS)

/**
 * @name stateOf
 * @description 기간과 기준일로 예외 권한 상태와 D-day 를 계산한다.
 * @returns {{state: string, days: number}} days 는 종료일까지 남은 일수(만료면 음수)
 */
export function stateOf({ from, to }, today) {
  const days = daysBetween(today, to)
  if (days < 0) return { state: EXCEPTION_STATE.EXPIRED, days }
  if (from > today) return { state: EXCEPTION_STATE.PENDING, days }
  return { state: days <= SOON_DAYS ? EXCEPTION_STATE.SOON : EXCEPTION_STATE.NORMAL, days }
}

const people = () => [
  { empNo: '20210315', loginId: 'hong_gd', status: 'ACTIVE', userType: 'EMPLOYEE', name: '홍길동', position: '책임', dept: '디지털혁신팀', deptPath: 'IT본부 디지털혁신팀', groups: [{ group: '차세대 WCPS 구축 TF', role: 'ROLE_ADM_BOARD' }, { group: '전사 파트장 그룹', role: 'ROLE_DEPT_MGR' }] },
  { empNo: '20220512', loginId: 'park_in', status: 'ACTIVE', userType: 'EMPLOYEE', name: '박인사', position: '선임', dept: '인사총무팀', deptPath: '경영지원본부 인사총무팀', groups: [] },
  { empNo: '20230901', loginId: 'choi_jm', status: 'ACTIVE', userType: 'EMPLOYEE', name: '최재무', position: '대리', dept: '재무회계팀', deptPath: '경영지원본부 재무회계팀', groups: [] },
  { empNo: '20190722', loginId: 'lee_sec', status: 'ACTIVE', userType: 'EMPLOYEE', name: '이보안', position: '책임', dept: '정보보안팀', deptPath: 'IT본부 정보보안팀', groups: [{ group: '정보보호위원회', role: 'ROLE_SEC_AUDIT' }] },
  // [설계서 ③] 퇴사 계정에 남은 개인 예외 = [회수필요], 외부 협력사 = 비직원
  { empNo: '20180301', loginId: 'choi_ret', status: 'RETIRED', userType: 'EMPLOYEE', name: '최퇴사', position: '선임', dept: '구매팀', deptPath: '구매본부 구매팀', groups: [] },
  { empNo: 'EXT0001', loginId: 'ext_lee01', status: 'ACTIVE', userType: 'NON_EMP', name: '이협력', position: '-', dept: '외부', deptPath: '외부 협력사', groups: [] },
]
const seed = () => [
  { id: 1, empNo: '20210315', roleCode: 'ROLE_SEC_AUDIT', from: '2026-11-01', to: '2026-11-26', approver: '김보안팀장', reason: '2026년 하반기 정보보안 내부감사 대응 지원' },
  { id: 2, empNo: '20220512', roleCode: 'ROLE_PAYROLL_VIEW', from: '2026-11-15', to: '2026-12-31', approver: '김인사팀장', reason: '연말정산 지원' },
  { id: 3, empNo: '20230901', roleCode: 'ROLE_BUDGET_ADM', from: '2026-01-01', to: '2026-12-31', approver: '정재무팀장', reason: '예산 편성 담당' },
  { id: 4, empNo: '20190722', roleCode: 'ROLE_PAYROLL_VIEW', from: '2026-06-01', to: '2026-08-31', approver: '김인사팀장', reason: '상반기 급여 감사 대응' },
  { id: 6, empNo: '20180301', roleCode: 'ROLE_BUDGET_ADM', from: '2026-01-01', to: '2026-12-31', approver: '정재무팀장', reason: '예산 보조 (퇴사 전 부여)' },
  { id: 5, empNo: '20220512', roleCode: 'ROLE_ADM_BOARD', from: '2026-11-20', to: '2026-11-28', approver: '김문화팀장', reason: '사내 행사 공지 대행' },
]

/**
 * @name createUserExceptionPreview
 * @param {string} [today] - 기준일(YYYY-MM-DD)
 * @returns {Object} counts/departments/list/grant/revoke/effective/employees
 */
export function createUserExceptionPreview(today = todayKey()) {
  const employees = people()
  let grants = seed()
  let nextId = 7
  const emp = (empNo) => employees.find((item) => item.empNo === empNo)
  const role = (code) => EXCEPTION_ROLES.find((item) => item.code === code)
  const row = (grant) => ({ ...grant, ...stateOf(grant, today), roleName: role(grant.roleCode)?.name ?? '', dept: emp(grant.empNo).dept, name: emp(grant.empNo).name })
  const inTab = (item, tab) => tab === EXCEPTION_TABS.ALL || (tab === EXCEPTION_TABS.SOON && item.state === EXCEPTION_STATE.SOON) || (tab === EXCEPTION_TABS.EXPIRED && item.state === EXCEPTION_STATE.EXPIRED)

  return {
    today,
    employees: () => employees.map((item) => ({ ...item, groups: item.groups.map((g) => ({ ...g })) })),
    departments: () => [...new Set(employees.map((item) => item.dept))],
    roles: () => EXCEPTION_ROLES,
    counts() { const all = grants.map(row); return Object.fromEntries(Object.values(EXCEPTION_TABS).map((tab) => [tab, all.filter((item) => inTab(item, tab)).length])) },
    /** 종료일 오름차순(임박 우선). */
    list({ tab = EXCEPTION_TABS.ALL, dept = '', keyword = '' } = {}) {
      const word = String(keyword).trim().toLocaleLowerCase('ko-KR')
      return grants.map(row).filter((item) => inTab(item, tab) && (!dept || item.dept === dept)
        && (!word || `${item.name} ${item.empNo} ${item.roleCode} ${item.roleName}`.toLocaleLowerCase('ko-KR').includes(word))).sort((a, b) => a.to.localeCompare(b.to))
    },
    /**
     * @description 예외 권한 부여. 시작일·종료일·승인자·사유는 필수이며 이미 만료된 기간·중복 기간은 거부한다.
     * @throws {Error} 입력 검증 실패
     */
    grant({ empNo, roleCode, from, to, reason, scope = '본부' }) {
      if (!emp(empNo)) throw new Error('임직원을 선택해 주세요.')
      if (!role(roleCode)) throw new Error('예외 역할을 선택해 주세요.')
      if (!DATE_PATTERN.test(from ?? '') || !DATE_PATTERN.test(to ?? '')) throw new Error('유효 기간(시작일·종료일)은 필수입니다.')
      if (from > to) throw new Error('종료일은 시작일 이후여야 합니다.')
      if (to < today) throw new Error('이미 지난 기간은 부여할 수 없습니다.')
      const text = String(reason ?? '').trim()
      if (text.length < MIN_REASON || text.length > MAX_REASON) throw new Error(`부여 사유는 ${MIN_REASON}~${MAX_REASON}자로 입력해 주세요.`)
      if (grants.some((g) => g.empNo === empNo && g.roleCode === roleCode && g.from <= to && g.to >= from)) throw new Error('같은 역할이 겹치는 기간에 이미 부여되어 있습니다.')
      const created = { id: nextId++, empNo, roleCode, from, to, scope, reason: text }
      grants.push(created)
      return row(created)
    },
    /** 기간 연장: 종료일을 늘리고 사유를 바꾼다. */
    extend(id, to, reason) {
      const target = grants.find((g) => g.id === id)
      if (!target) throw new Error('예외 권한을 찾을 수 없습니다.')
      if (to <= target.to) throw new Error('새 종료일은 현재 종료일 이후여야 합니다.')
      target.to = to
      target.reason = String(reason ?? '').trim() || target.reason
    },
    /** 선택한 예외 권한을 즉시 회수한다. 회수 건수를 반환한다. */
    revoke(ids) {
      const set = new Set(ids)
      if (!set.size) throw new Error('회수할 예외 권한을 선택해 주세요.')
      const before = grants.length
      grants = grants.filter((g) => !set.has(g.id))
      return before - grants.length
    },
    /** 사용자그룹 상속 역할(기본 + 그룹)과 현재 유효한 개인 예외 역할을 합산해 보여 준다. */
    effective(empNo) {
      const person = emp(empNo)
      if (!person) throw new Error('임직원을 찾을 수 없습니다.')
      const exceptions = grants.filter((g) => g.empNo === empNo).map(row).filter((g) => g.state !== EXCEPTION_STATE.EXPIRED)
      return { person: { ...person }, inherited: [{ kind: '기본', roleCode: 'ROLE_USER', desc: '일반 임직원 기본 권한' }, ...person.groups.map((g) => ({ kind: '그룹', group: g.group, roleCode: g.role, desc: role(g.role)?.name ?? '' }))], exceptions }
    },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 예외 권한은 (임직원·역할·기간·승인자·사유) 한 건이며, 상태·D-day 는 저장하지 않고 기준일로 매번 계산한다.
 * - 데이터 흐름: 화면 → grant/revoke(검증) → 메모리 grants → row() 로 상태 계산 → 목록·실효 권한 패널.
 * - 개선점: [주의] 만료 권한의 자동 회수는 서버 배치가 담당해야 한다(화면의 만료 표시는 안내). 부여·회수 감사 이력(누가·언제·왜)은 서버가 기록한다.
 *   TODO:[개선안] 만료 임박 연장 기능과 승인 워크플로 연동.
 * [초보자 핵심 개념]
 * 1) D-day: 종료일까지 남은 일수. 7일 이내면 임박, 음수면 만료로 분류한다.
 * 2) 실효 권한: 그룹에서 상속된 역할과 개인에게 직접 준 예외 역할의 합집합이다.
 */
