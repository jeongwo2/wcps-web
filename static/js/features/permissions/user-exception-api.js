/**
 * @fileName user-exception-api.js
 * @description 사용자별 권한 관리(AMM_MAP_USR) 운영 모드용 서비스. 화면이 쓰는 동기 방식 인터페이스(미리보기 서비스와 동일)를 유지하면서
 *              서버 API(/api/admin/...)에서 받은 값을 메모리에 담아 두고, 저장·회수·복사만 서버로 보낸다.
 * @see pages/amm/map-usr-exception-screen.js (운영 모드), features/permissions/user-exception-service.js (미리보기 모드)
 * @중요기능 1) 사용자·권한그룹 목록 로드  2) 선택 사용자 상세 로드  3) 변경 저장(PUT)·모두 회수·복사·엑셀
 * @dependencies common/api-response.js, common/date.js, user-exception-service.js(상태 계산)
 * @연계API GET admin/users, GET admin/users/{id}/authorities, GET admin/systems/{sys}/role-groups, PUT admin/users/{id}/authorities,
 *          POST admin/users/{id}/authorities/revoke-all, POST admin/user-authority-copies, POST admin/users/authorities/export, GET system/applications
 * @history 2026.12.25 운영 모드에서도 설계서 화면을 쓰도록 신규 작성
 */

import { createUnwrapper } from '../../common/api-response.js'
import { todayKey } from '../../common/date.js'
import { EXCEPTION_STATE, stateOf } from './user-exception-service.js'

const unwrap = createUnwrapper('사용자별 권한 응답을 확인해 주세요.', { strict: true })
const PAGE_SIZE = 100 // 서버 PageCondition 최대값 [확인 필요]
const SCOPE_LABEL = Object.freeze({ ALL: '전사', DIV: '본부', DEPT: '부서', SELF: '본인' })
const SCOPE_CODE = Object.freeze({ 전사: 'ALL', 본부: 'DIV', 부서: 'DEPT', 본인: 'SELF' })
const DEFAULT_SYSTEM_CODE = 'WCP'

/** snake_case 키를 camelCase 로 바꾼다(서버 관리자 API 는 snake_case JSON). */
function camelize(value) {
  if (Array.isArray(value)) return value.map(camelize)
  if (value === null || typeof value !== 'object') return value
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key.replace(/_([a-z])/g, (_, ch) => ch.toUpperCase()), camelize(item)]))
}

/**
 * @name createUserExceptionApi
 * @param {{request: Function, signal: AbortSignal}} options - 공통 요청 함수와 취소 신호
 * @returns {Object} 미리보기 서비스와 같은 동기 조회 함수 + 비동기 load/loadDetail/saveChanges/revokeAll/copyTo/exportCsv
 */
export function createUserExceptionApi({ request, signal }) {
  const today = todayKey()
  let sysId = null
  let people = []
  let roles = []
  const details = new Map() // empNo → { person, inherited, exceptions }
  const effectives = new Map() // empNo → 최종 권한 확인 결과
  const get = async (path) => camelize(unwrap(await request(path, { signal })))
  const send = async (path, method, body) => camelize(unwrap(await request(path, { method, body, signal })))
  const userId = (empNo) => encodeURIComponent(empNo)

  const toPerson = (item) => ({
    empNo: String(item.userId), loginId: item.loginId, name: item.userNm, position: '', dept: item.deptNm ?? '', deptPath: item.deptNm ?? '',
    status: item.acctStatus, userType: item.userTypeCode, groups: [], minDaysLeft: item.minDaysLeft, revokeNeeded: Boolean(item.revokeNeeded),
  })
  const toException = (empNo, item) => ({
    id: item.userAuthorId, empNo, roleCode: item.authorGrpCode, roleName: item.authorGrpNm, from: item.validFrom, to: item.validTo,
    scope: SCOPE_LABEL[item.dataScopeCode] ?? '', reason: item.grantReason ?? '', version: item.version, authorGrpId: item.authorGrpId, sysId: item.sysId,
    ...stateOf({ from: item.validFrom, to: item.validTo }, today),
  })

  const api = {
    today,
    summaryOnly: true, // 목록 줄 상태는 서버가 준 만료일·회수필요 값으로 만들고, 권한그룹 조건 필터는 서버 연계 전이라 쓰지 않는다.
    employees: () => people.map((item) => ({ ...item, groups: item.groups.map((g) => ({ ...g })) })),
    departments: () => [...new Set(people.map((item) => item.dept))],
    roles: () => roles,
    list() {
      // 목록 줄의 [D-n]·[회수필요] 계산용 요약. 상세 권한은 사용자를 고른 뒤 loadDetail 이 채운다.
      return people.flatMap((person) => {
        const rows = []
        if (person.minDaysLeft !== null && person.minDaysLeft !== undefined) {
          rows.push({ empNo: person.empNo, roleCode: '', days: person.minDaysLeft, state: person.minDaysLeft <= 7 ? EXCEPTION_STATE.SOON : EXCEPTION_STATE.NORMAL })
        } else if (person.revokeNeeded) rows.push({ empNo: person.empNo, roleCode: '', days: 9999, state: EXCEPTION_STATE.NORMAL })
        return rows
      })
    },
    /** [최종 권한 확인] 탭: 기준일에 유효한 권한그룹·열람범위·메뉴별 작업(서버 계산 결과). 읽기 전에 loadEffective 로 채운다. */
    effectiveDetail: (empNo) => effectives.get(empNo),
    async loadEffective(empNo, baseDate) {
      const data = await get(`admin/users/${userId(empNo)}/effective-authorities?sys_id=${sysId}${baseDate ? `&base_date=${encodeURIComponent(baseDate)}` : ''}`)
      effectives.set(empNo, { ...data, requestedBase: baseDate ?? '' })
    },
    effective(empNo) {
      const person = people.find((item) => item.empNo === empNo)
      if (!person) throw new Error('임직원을 찾을 수 없습니다.')
      const detail = details.get(empNo)
      return { person: { ...person, ...(detail?.person ?? {}) }, inherited: detail?.inherited ?? [], exceptions: detail?.exceptions ?? [] }
    },

    /** 대상 시스템·사용자 목록·권한그룹 목록을 읽는다. */
    async load() {
      const systems = await get('system/applications?useYn=Y')
      const system = systems.find((item) => item.sysCode === DEFAULT_SYSTEM_CODE) ?? systems[0]
      if (!system) throw new Error('사용 가능한 시스템이 없습니다.')
      sysId = system.sysId
      const list = await get(`admin/users?page=1&size=${PAGE_SIZE}&sort=expiring`)
      people = list.items.map(toPerson)
      effectives.clear() // 저장·회수·복사 뒤에는 최종 권한도 다시 읽게 비운다
      if (people.length) {
        const options = await get(`admin/systems/${sysId}/role-groups?user_id=${people[0].empNo}`)
        roles = options.map((item) => ({ code: item.authorGrpCode, name: item.authorGrpNm, id: item.authorGrpId, defaultScope: item.defaultScope }))
      }
      return { total: list.totalCount }
    },
    async history(empNo, { fromDate, toDate, actionCode, page, size }) {
      const query = new URLSearchParams({ fromDate, toDate, page, size })
      if (actionCode) query.set('actionCode', actionCode)
      return get('admin/users/' + userId(empNo) + '/authority-history?' + query)
    },
    /** 선택한 사용자의 개인 예외·그룹에서 받은 권한그룹을 읽어 둔다. */
    async loadDetail(empNo) {
      const data = await get(`admin/users/${userId(empNo)}/authorities?sys_id=${sysId}`)
      const inherited = data.inherited.map((item) => ({
        kind: '그룹', group: item.groupNm, roleCode: item.authorGrpCode, desc: item.authorGrpNm, scope: SCOPE_LABEL[item.dataScopeCode] ?? '',
        period: `${item.validFrom ?? ''}~${item.validTo ?? '계속'}`, assignedBy: item.joinTypeCode === 'HR' ? '인사' : '수동',
      }))
      const exceptions = data.personal.map((item) => toException(empNo, item)).filter((item) => item.state !== EXCEPTION_STATE.EXPIRED)
      const header = data.user
      details.set(empNo, {
        inherited, exceptions,
        person: { deptPath: (header.mainDeptNm ?? header.deptNm ?? '').trim(), groups: inherited.map((item) => ({ group: item.group, role: item.roleCode })), status: header.acctStatus },
      })
    },
    /** 저장 전 변경(부여·연장·회수)을 한 번에 서버로 보낸다. */
    async saveChanges(empNo, changes, reason) {
      const body = changes.map((change) => {
        const found = details.get(empNo)?.exceptions.find((item) => item.id === change.grantId)
        if (change.type === 'ADD') {
          const role = roles.find((item) => item.code === change.roleCode)
          return { action: 'GRANT', sysId, authorGrpId: role.id, dataScopeCode: SCOPE_CODE[change.scope] ?? 'DEPT', validFrom: change.from, validTo: change.to, grantReason: change.reason || reason }
        }
        if (change.type === 'EXTEND') return { action: 'UPDATE_PERIOD', sysId, userAuthorId: change.grantId, validFrom: found?.from, validTo: change.to, reason: change.reason || reason, version: found?.version }
        return { action: 'REVOKE', sysId, userAuthorId: change.grantId, reason, version: found?.version }
      })
      return send(`admin/users/${userId(empNo)}/authorities`, 'PUT', { requestReason: reason, changes: body })
    },
    revokeAll: (empNo, reason) => send(`admin/users/${userId(empNo)}/authorities/revoke-all`, 'POST', { sysId, reason }),
    /** 개인 예외 권한을 다른 직원에게 복사하고 건별 결과 행으로 돌려준다. */
    async copyTo({ source, targets, grants, from, to, reason }) {
      const result = await send('admin/user-authority-copies', 'POST', {
        sourceUserId: Number(source), targetUserIds: targets.map((item) => Number(item.empNo)), authorityIds: grants.map((item) => item.id), validFrom: from, validTo: to, reason,
      })
      const nameOf = (id) => { const found = people.find((item) => item.empNo === String(id)); return found ? `${found.name} (${found.loginId})` : String(id) }
      const roleOf = (id) => roles.find((item) => item.id === id)?.name ?? String(id)
      return result.results.map((line) => ({ who: nameOf(line.targetUserId), group: roleOf(line.authorGrpId), result: line.result === 'SUCCESS' ? '성공' : line.result === 'DUPLICATE' ? '이미 가짐' : '실패', note: line.message ?? '' }))
    },
    /** 현재 조회 조건의 사용자 목록을 사유와 함께 내려받는다(서버가 개인정보 접근 이력을 남긴다). */
    exportUsers: (userIds, reason) => request('admin/users/authorities/export', { method: 'POST', body: { userIds: userIds.map(Number), reason }, signal, responseType: 'blob' }),
  }
  return api
}

/*
 * [코드 리뷰]
 * - 기능: 서버 값을 메모리 캐시로 바꿔 화면의 동기 코드(미리보기와 동일)를 그대로 쓰게 한다.
 * - 데이터 흐름: load(목록) → 사용자 선택 시 loadDetail → 화면 편집은 pending 에만 쌓임 → 저장 시 saveChanges 한 번(PUT).
 * - 개선점: TODO:[개선안] 목록은 최대 100명만 읽는다(페이지·서버 검색 연계). 엑셀 응답 형식·결과 코드 값은 [확인 필요].
 * [초보자 핵심 개념]
 * 1) 캐시: 화면이 그릴 때마다 서버에 묻지 않도록 받아 둔 값. 바뀌면 loadDetail 로 다시 채운다.
 * 2) snake_case → camelCase: 서버 JSON 키(user_id)를 JS 관례(userId)로 바꿔 쓴다.
 */
