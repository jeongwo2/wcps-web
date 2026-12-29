/**
 * @fileName permission-service.js
 * @description 권한 목록, 권한별 사원 조회·변경을 화면 API 로 조합한다.
 * @see pages/amm/map-grp.js
 * @중요기능 역할 저장소 재사용, 사원 검색, 일괄 권한 변경 요청, 미리보기 구성원 관리
 * @dependencies ../admin/preview-store.js, ./role-service.js, ../users/user-api.js
 * @연계API access/roles, system/users, access/roles/{id}/users
 */
import { createPreviewStore } from '../admin/preview-store.js'
import { createRoleStore } from './role-service.js'
import { createUserApi } from '../users/user-api.js'
import { createUnwrapper } from '../../common/api-response.js'

const DEFAULT_PAGE_SIZE = 20
const PREVIEW_USERS = [
  { userId: 100001, loginId: '100001', userNm: '윤세진', deptNm: 'SW컨설팅팀', dutyCode: '프로젝트 컨설팅', useYn: 'Y' },
  { userId: 100002, loginId: '100002', userNm: '김민준', deptNm: '개발팀', dutyCode: '웹 개발', useYn: 'Y' },
  { userId: 100003, loginId: '100003', userNm: '박서연', deptNm: '운영팀', dutyCode: '서비스 운영', useYn: 'Y' },
]
const PREVIEW_MEMBERS = [
  { id: 1, roleId: 1, userId: 100001 },
  { id: 2, roleId: 2, userId: 100002 },
]

/**
 * @description 서버 응답의 성공 여부를 확인하고 업무 데이터 부분을 반환한다.
 * @사용처 같은 파일의 assignedUsers(), candidates(), saveMembership().
 */
const unwrap = createUnwrapper('권한 사원 요청을 처리하지 못했습니다.', { strict: true })

/**
 * @description 사용자 조회 행에서 권한관리 사원 목록에 필요한 필드를 추출한다.
 * @사용처 같은 파일의 saveMembership().
 */
function employeeOf(user) {
  return {
    userId: user.userId,
    employeeCode: user.loginId || String(user.userId),
    employeeName: user.userNm,
    department: user.deptNm || '',
    duty: user.dutyNm || user.dutyCode || '',
  }
}

/**
 * @description 입력 검색어와 일치하는 미리보기 사원 후보를 고른다.
 * @사용처 같은 파일의 candidates().
 */
function filterPreviewUsers(keyword) {
  const search = String(keyword || '').trim().toLocaleLowerCase()
  return PREVIEW_USERS.filter((user) => `${user.loginId} ${user.userNm}`.toLocaleLowerCase().includes(search))
}

/**
 * @name createPermissionService
 * @param {Object} options - 요청 함수·화면 취소 신호·미리보기 여부
 * @returns {Object} 역할 저장소와 사원 검색·권한 변경 함수
 */
export function createPermissionService({ request, signal, preview }) {
  const roles = createRoleStore({ request, signal, preview })
  const userApi = preview ? null : createUserApi(request)
  const members = preview ? createPreviewStore('AMM_ROLE_USERS', PREVIEW_MEMBERS) : null
  return {
    roles,
    /**
     * @description 권한에 연결된 사원을 조회해 목록 형식으로 반환한다.
     * @사용처 pages/amm/map-grp-screen.js의 loadMembers() → 반환 객체의 assignedUsers().
     */
    async assignedUsers(roleId, keyword = '') {
      if (preview) {
        const linked = await members.list({ roleId })
        const word = String(keyword).trim().toLocaleLowerCase()
        const rows = linked
          .map((item) => PREVIEW_USERS.find((user) => user.userId === item.userId))
          .filter((user) => user && `${user.loginId} ${user.userNm}`.toLocaleLowerCase().includes(word))
          .map(employeeOf)
        return { content: rows, totalCount: rows.length }
      }
      const content = []
      let page = 1
      let totalPages = 1
      let totalCount = 0
      do {
        const data = unwrap(await userApi.list({ authorGrpId: roleId, keyword, page, size: 100 }, signal))
        if (!Array.isArray(data?.content) || !Number.isInteger(data.totalPages)) throw new Error('권한 사원 목록 응답 형식이 올바르지 않습니다.')
        content.push(...data.content.map(employeeOf))
        totalPages = data.totalPages
        totalCount = data.totalCount
        page += 1
      } while (page <= totalPages)
      return { content, totalCount }
    },
    /**
     * @description 사원명·ID 검색 조건에 맞는 연결 후보를 페이지 단위로 조회한다.
     * @사용처 pages/amm/map-grp-screen.js의 searchCandidates() → 반환 객체의 candidates().
     */
    async candidates(keyword = '', page = 1, size = DEFAULT_PAGE_SIZE) {
      if (preview) {
        const rows = filterPreviewUsers(keyword).map(employeeOf)
        const start = (page - 1) * size
        return { content: rows.slice(start, start + size), page, totalCount: rows.length, totalPages: Math.ceil(rows.length / size) }
      }
      const data = unwrap(await userApi.list({ keyword, useYn: 'Y', page, size }, signal))
      if (!Array.isArray(data?.content) || !Number.isInteger(data.totalPages)) throw new Error('사원 목록 응답 형식이 올바르지 않습니다.')
      return { ...data, content: data.content.map(employeeOf) }
    },
    /**
     * @description 선택 권한의 사원 연결 변경을 저장한다.
     * @사용처 pages/amm/map-grp-screen.js의 saveChanges() → 반환 객체의 saveMembership().
     */
    async saveMembership(roleId, { addUserIds, removeUserIds, requestReason }) {
      if (preview) {
        const linked = await members.list({ roleId })
        const removeIds = new Set(removeUserIds)
        for (const item of linked.filter((entry) => removeIds.has(entry.userId))) await members.remove(item.id)
        const currentIds = new Set(linked.filter((entry) => !removeIds.has(entry.userId)).map((entry) => entry.userId))
        for (const userId of addUserIds) {
          if (currentIds.has(userId)) throw new Error('이미 해당 권한에 등록된 사원입니다.')
          const user = PREVIEW_USERS.find((item) => item.userId === userId)
          if (!user) throw new Error('선택한 사원을 찾을 수 없습니다.')
          await members.save(null, { roleId: Number(roleId), userId, employee: employeeOf(user) })
          currentIds.add(userId)
        }
        return { grantedCount: addUserIds.length, revokedCount: removeUserIds.length }
      }
      const data = unwrap(await request(`access/roles/${encodeURIComponent(roleId)}/users`, {
        method: 'PUT',
        body: { addUserIds, removeUserIds, requestReason },
        signal,
        useResponseMessage: true,
      }))
      return data
    },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 권한그룹 목록과 권한별 사원 조회·추가·회수를 한 화면용 API(access/roles ...)로 조합한다.
 * - 데이터 흐름: map-grp.js → createPermissionService → role-service·user-api 조합 → 화면용 목록.
 * - 개선점: 권한 변경은 관리 권한이 있는 사용자만 가능하며 서버가 최종 검사한다. 화면은 표시만 제어한다.
 * [초보자 핵심 개념]
 * 1) 서비스 조합(Composition): 여러 API 를 한 화면이 한 번에 쓰도록 묶는다.
 * 2) 최소 권한 원칙: 필요한 권한만 부여하고 회수는 즉시 반영한다.
 */
