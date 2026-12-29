/**
 * @fileName map-usr-service.js
 * @description 사용자별 권한 검색·적용기간·복사를 검증한다.
 * @see map-usr.js
 * @중요기능 권한 중복·기간 검증, 같은 부서 사용자에 권한 복사
 * @dependencies ../users/user-api.js, ../../common/date.js, ../../common/validate.js
 * @연계API system/users, system/departments/options
 * @history 2026.11.20 기존 사용자 권한 API 연결
 *          2026.11.14 미리보기 및 권한 검증 주석 정리
 */
import { createUserApi } from '../users/user-api.js'
import { formatDate } from '../../common/date.js'
import { hasMaxLength } from '../../common/validate.js'
import { createUnwrapper } from '../../common/api-response.js'

/**
 * @description 권한 할당 목록을 복사해 편집값과 원본 상태를 분리한다.
 * @사용처 같은 파일의 detail(), save(), 이벤트·목록 콜백.
 */
const cloneAssignments = (items) => items.map((item) => ({ ...item }))

/**
 * @description 서버 응답의 성공 여부를 확인하고 업무 데이터 부분을 반환한다.
 * @사용처 같은 파일의 departments(), search().
 */
const unwrap = createUnwrapper('사용자별 권한 조회 응답을 확인해 주세요.', { strict: true })

/**
 * @description 사용자별 권한 할당 화면에 필요한 미리보기 목록과 연결값을 만든다.
 * @사용처 같은 파일의 createUserAuthorityService().
 */
function previewData() {
  return {
    users: [
      { userId: 1001, loginId: 'admin', userNm: '시스템관리자', deptId: 1, deptNm: '본사', positionCode: '부장', statusCode: 'ACTIVE' },
      { userId: 1002, loginId: 'developer', userNm: '개발담당자', deptId: 2, deptNm: '개발팀', positionCode: '대리', statusCode: 'ACTIVE' },
      { userId: 1003, loginId: 'general', userNm: '일반사용자', deptId: 3, deptNm: '운영팀', positionCode: '대리', statusCode: 'ACTIVE' },
      { userId: 1004, loginId: 'developer2', userNm: '개발담당자2', deptId: 2, deptNm: '개발팀', positionCode: '사원', statusCode: 'ACTIVE' },
    ],
    departments: [{ deptId: 1, deptNm: '본사' }, { deptId: 2, deptNm: '개발팀' }, { deptId: 3, deptNm: '운영팀' }],
    systems: [
      { sysId: 1, sysCode: 'WCP', sysNm: '웹 공통관리 플랫폼' },
      { sysId: 2, sysCode: 'SCM', sysNm: '공급망 관리' },
      { sysId: 3, sysCode: 'ERP', sysNm: '전사 자원관리' },
    ],
    roles: [
      { authorGrpId: 1, sysId: 1, authorGrpCode: 'SYS_ADMIN', authorGrpNm: '시스템운영자', useYn: 'Y' },
      { authorGrpId: 2, sysId: 1, authorGrpCode: 'SYS_MANAGER', authorGrpNm: '시스템관리자', useYn: 'Y' },
      { authorGrpId: 3, sysId: 1, authorGrpCode: 'SYS_USER', authorGrpNm: '일반사용자', useYn: 'Y' },
      { authorGrpId: 4, sysId: 2, authorGrpCode: 'SCM_VIEWER', authorGrpNm: '공급망 조회자', useYn: 'Y' },
      { authorGrpId: 5, sysId: 3, authorGrpCode: 'ERP_USER', authorGrpNm: '전사 자원 사용자', useYn: 'Y' },
    ],
    assignments: new Map([
      [1001, [{ sysId: 1, authorGrpId: 1, validFrom: '', validTo: '' }]],
      [1002, [{ sysId: 1, authorGrpId: 2, validFrom: '2026-01-01', validTo: '' }, { sysId: 2, authorGrpId: 4, validFrom: '', validTo: '' }]],
      [1003, [{ sysId: 1, authorGrpId: 3, validFrom: '', validTo: '' }]],
      [1004, [{ sysId: 1, authorGrpId: 3, validFrom: '', validTo: '' }]],
    ]),
  }
}

/**
 * @name assignmentStatus
 * @description 빈 시작일은 즉시, 빈 종료일은 기한 없음을 뜻한다.
 * @param {Object} assignment - 권한 적용 시작일과 종료일
 * @param {string} [today] - 기준일; 생략 시 브라우저 로컬 날짜
 * @returns {string} 만료, 적용 예정 또는 사용중
 * @throws {Error} 날짜가 유효하지 않거나 적용기간이 역전된 경우
 */
export function assignmentStatus(assignment, today = formatDate(new Date(), 'YYYY-MM-DD', null)) {
  const { validFrom, validTo } = assignment
  if (validFrom) formatDate(validFrom)
  if (validTo) formatDate(validTo)
  if (validFrom && validTo && validFrom > validTo) throw new Error('유효 종료일은 시작일보다 빠를 수 없습니다.')
  if (validTo && validTo < today) return '만료'
  if (validFrom && validFrom > today) return '적용 예정'
  return '사용중'
}

/**
 * @name validateAssignments
 * @param {Object[]} assignments - 부여할 시스템별 권한과 기간
 * @param {Object[]} roles - 선택 가능한 권한그룹
 * @returns {void}
 * @throws {Error} 다른 시스템의 권한, 중복 권한 또는 잘못된 기간인 경우
 */
export function validateAssignments(assignments, roles) {
  const ids = new Set()
  for (const assignment of assignments) {
    const role = roles.find((item) => String(item.authorGrpId) === String(assignment.authorGrpId))
    if (!role || String(role.sysId) !== String(assignment.sysId) || (role.useYn !== 'Y' && !assignment.userAuthorId)) {
      throw new Error('사용할 수 없는 권한그룹입니다.')
    }
    if (ids.has(String(assignment.authorGrpId))) throw new Error('같은 권한그룹을 중복 부여할 수 없습니다.')
    ids.add(String(assignment.authorGrpId))
    assignmentStatus(assignment)
  }
}

/**
 * @name createUserAuthorityService
 * @param {Object} options - 요청 함수, 미리보기 여부와 취소 신호
 * @returns {Object} 사용자 검색과 권한 편집 함수 모음
 */
export function createUserAuthorityService({ request, preview = false, signal }) {
  const data = preview ? previewData() : null
  const api = preview ? null : createUserApi(request)
  const loadedAssignments = new Map()
  const loadedRoles = new Map()

  async function loadDetail(userId) {
    const response = unwrap(await request(`access/users/${encodeURIComponent(userId)}/authorities`, { signal }))
    if (!response?.user || !Array.isArray(response.authorities)) {
      throw new Error('사용자 권한 상세 응답을 확인해 주세요.')
    }

    const availableSystems = unwrap(await request('system/applications?useYn=Y', { signal }))
    if (!Array.isArray(availableSystems)) throw new Error('시스템 목록 응답을 확인해 주세요.')
    const systems = availableSystems.map((item) => ({ ...item, available: true }))
    const roleGroups = await Promise.all(systems.map(async (item) => {
      const groups = unwrap(await request(
        `access/systems/${encodeURIComponent(item.sysId)}/role-groups?userId=${encodeURIComponent(userId)}`,
        { signal },
      ))
      if (!Array.isArray(groups)) throw new Error('시스템별 권한그룹 응답을 확인해 주세요.')
      return groups.map((group) => ({ ...group, sysId: item.sysId, sysCode: item.sysCode, sysNm: item.sysNm, useYn: 'Y' }))
    }))

    const assignments = response.authorities.map((item) => ({
      ...item,
      validFrom: item.validFrom || '',
      validTo: item.validTo || '',
    }))
    const roles = roleGroups.flat()
    const roleIds = new Set(roles.map((item) => String(item.authorGrpId)))
    for (const item of response.authorities) {
      if (!systems.some((systemItem) => String(systemItem.sysId) === String(item.sysId))) {
        systems.push({ sysId: item.sysId, sysCode: item.sysCode, sysNm: item.sysNm, available: false })
      }
      if (!roleIds.has(String(item.authorGrpId))) {
        roles.push({ ...item, useYn: 'N' })
        roleIds.add(String(item.authorGrpId))
      }
    }
    loadedAssignments.set(String(userId), cloneAssignments(assignments))
    loadedRoles.set(String(userId), roles)
    return { user: response.user, systems, roles, assignments }
  }

  return {
    /**
     * @description 부서 선택 컨트롤에 사용할 부서 목록을 조회한다.
     * @사용처 pages/amm/map-usr-screen.js의 이벤트·목록 콜백 → 반환 객체의 departments().
     */
    async departments() {
      const items = preview ? data.departments : unwrap(await api.departments(signal))
      if (!Array.isArray(items)) throw new Error('부서 목록 응답을 확인해 주세요.')
      return items.map((item) => ({ ...item }))
    },
    /**
     * @description 입력 검색 조건을 반영해 해당 화면의 목록을 다시 조회한다.
     * @사용처 pages/amm/map-usr-screen.js의 search() → 반환 객체의 search().
     */
    async search({ keyword = '', deptId = '', statusCode = '', page = 1, size = 20 }) {
      if (!hasMaxLength(keyword, 50)) throw new Error('검색어는 50자 이내로 입력해 주세요.')
      if (!preview) {
        const result = unwrap(await api.list({ keyword, deptId, statusCode, page, size }, signal))
        if (!Array.isArray(result?.content) || !Number.isInteger(result.totalPages)) {
          throw new Error('사용자 목록 응답을 확인해 주세요.')
        }
        return result
      }
      const word = keyword.trim().toLocaleLowerCase()
      const users = data.users.filter((user) =>
        (!deptId || String(user.deptId) === String(deptId)) &&
        (!statusCode || user.statusCode === statusCode) &&
        `${user.userNm} ${user.loginId}`.toLocaleLowerCase().includes(word),
      )
      return { content: users.slice((page - 1) * size, page * size).map((user) => ({ ...user })), totalCount: users.length, totalPages: Math.ceil(users.length / size), page, size }
    },
    /**
     * @description 선택 항목의 상세 정보를 운영 API 또는 미리보기 상태에서 읽는다.
     * @사용처 pages/amm/map-usr-screen.js의 selectUser() → 반환 객체의 detail().
     */
    async detail(userId) {
      if (!preview) return loadDetail(userId)
      const user = data.users.find((item) => String(item.userId) === String(userId))
      if (!user) throw new Error('선택한 사용자를 찾을 수 없습니다.')
      return { user: { ...user }, systems: data.systems.map((item) => ({ ...item })), roles: data.roles.map((item) => ({ ...item })), assignments: cloneAssignments(data.assignments.get(Number(userId)) || []) }
    },
    /**
     * @description 신규·기존 항목의 입력값을 저장하고 결과를 반환한다.
     * @사용처 pages/amm/map-usr-screen.js의 이벤트·목록 콜백 → 반환 객체의 save().
     */
    async save(userId, assignments, requestReason = '') {
      if (!preview) {
        const previous = loadedAssignments.get(String(userId))
        if (!previous) throw new Error('저장 전에 사용자 권한을 다시 조회해 주세요.')
        const reason = requestReason.trim()
        if (!reason || !hasMaxLength(reason, 500)) throw new Error('변경 사유를 1~500자로 입력해 주세요.')

        const nextIds = new Set(assignments.filter((item) => item.userAuthorId).map((item) => String(item.userAuthorId)))
        const previousById = new Map(previous.map((item) => [String(item.userAuthorId), item]))
        const changes = []
        validateAssignments(assignments, loadedRoles.get(String(userId)) || [])
        for (const item of assignments) {
          if (!item.userAuthorId) {
            changes.push({
              action: 'GRANT',
              sysId: item.sysId,
              authorGrpId: item.authorGrpId,
              validFrom: item.validFrom || null,
              validTo: item.validTo || null,
            })
            continue
          }
          const original = previousById.get(String(item.userAuthorId))
          if (!original) throw new Error('조회한 권한 정보가 변경되었습니다. 다시 조회해 주세요.')
          if (item.validFrom !== original.validFrom || item.validTo !== original.validTo) {
            changes.push({
              action: 'UPDATE_PERIOD',
              userAuthorId: item.userAuthorId,
              validFrom: item.validFrom || null,
              validTo: item.validTo || null,
              version: item.version,
            })
          }
        }
        for (const item of previous) {
          if (!nextIds.has(String(item.userAuthorId))) {
            changes.push({ action: 'REVOKE', userAuthorId: item.userAuthorId, version: item.version })
          }
        }
        if (!changes.length) throw new Error('저장할 권한 변경사항이 없습니다.')

        unwrap(await request(`access/users/${encodeURIComponent(userId)}/authorities`, {
          method: 'PUT',
          body: { requestReason: reason, changes },
          signal,
        }))
        try {
          return (await loadDetail(userId)).assignments
        } catch {
          loadedAssignments.delete(String(userId))
          throw new Error('권한 변경은 저장됐지만 최신 정보를 불러오지 못했습니다. 사용자를 다시 조회해 주세요.')
        }
      }
      if (!data.users.some((user) => user.userId === Number(userId))) throw new Error('저장할 사용자를 찾을 수 없습니다.')
      validateAssignments(assignments, data.roles)
      data.assignments.set(Number(userId), cloneAssignments(assignments))
      return cloneAssignments(assignments)
    },
    /**
     * 같은 부서의 명시적으로 선택한 사용자에게만 현재 저장된 권한을 복사합니다.
     * 시스템별 권한·기간을 모두 복사하므로 확인창에서 덮어쓰기 범위를 안내해야 합니다.
     */
    async copy(sourceId, targetIds) {
      if (!preview) {
        const assignments = loadedAssignments.get(String(sourceId))
        if (!assignments) throw new Error('복사 전에 원본 사용자의 권한을 다시 조회해 주세요.')
        const authorityIds = assignments.map((item) => item.userAuthorId).filter(Boolean)
        if (!authorityIds.length) throw new Error('복사할 권한이 없습니다.')
        return unwrap(await request('access/user-authority-copies', {
          method: 'POST',
          body: { sourceUserId: sourceId, targetUserIds: targetIds, authorityIds },
          signal,
        }))
      }
      const source = data.users.find((user) => user.userId === Number(sourceId))
      const targets = targetIds.map((id) => data.users.find((user) => user.userId === Number(id)))
      if (!source || !targets.length || targets.some((user) => !user || user.userId === source.userId || !source.deptId || user.deptId !== source.deptId)) {
        throw new Error('선택 사용자와 같은 부서의 다른 부서원을 복사 대상으로 선택해 주세요.')
      }
      const assignments = data.assignments.get(source.userId) || []
      validateAssignments(assignments, data.roles)
      targets.forEach((user) => data.assignments.set(user.userId, cloneAssignments(assignments)))
      return targets.length
    },
    /** 선택한 사용자의 저장된 권한을 서버 엑셀 파일로 내려받는다. */
    async export(userId) {
      return request('access/users/authorities/export', {
        method: 'POST', body: { userIds: [userId] }, responseType: 'blob',
        expectedContentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', signal,
      })
    },
  }
}
