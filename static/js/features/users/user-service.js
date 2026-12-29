/**
 * @fileName user-service.js
 * @description 사용자 조회·저장 응답을 검증하고 미리보기 데이터를 분리한다.
 * @see 사용자 목록과 상세 화면
 * @중요기능 사용자 조회, 중복 확인, 계정 잠금 해제 및 저장
 * @dependencies ./sample-users.js, ./user-api.js
 * @연계API system/users 및 사용자 검색 조건 API (user-api.js를 통해 호출)
 * @history 2026.11.14 응답·미리보기 처리 주석 정리
 */
import { sampleUsers } from './sample-users.js'
import { createUserApi } from './user-api.js'
import { createUnwrapper } from '../../common/api-response.js'

// 서버 응답이 실패이거나 데이터가 빠진 경우 정상 결과로 취급하지 않는다.
const unwrap = createUnwrapper('사용자 관리 응답을 확인해 주세요.', { strict: true, requireData: true })

/**
 * @name createUserService
 * @param {Object} [options] - 요청 함수, 미리보기 여부와 취소 신호
 * @returns {Object} 사용자 업무 함수 모음
 */
export function createUserService({ request, preview = false, signal } = {}) {
  const api = preview ? null : createUserApi(request)
  return {
    /**
     * @description 검색 조건에 맞는 목록을 조회해 반환한다.
     * @사용처 pages/uom/user-mgt-live.js의 load() → 반환 객체의 list().
     */
    async list(filters) {
      return unwrap(await api.list(filters, signal))
    },
    /**
     * @description 사용자 입력 폼에 필요한 부서·역할·직급·직책 선택 목록을 모은다.
     * @사용처 pages/uom/user-mgt-detail-live.js의 mountLiveUserDetail() → 반환 객체의 options().
     */
    async options() {
      // [확인 필요] codeOptions 실패 시 빈 배열을 반환하지만 unwrap은 성공 응답 객체를 요구한다.
      const [departments, roles, codes, employees] = await Promise.all([api.departments(signal), api.roles(signal), api.codeOptions(signal).catch(() => []), api.employees(signal).catch(() => null)])
      const codeList = unwrap(codes) || []
      return {
        employees: (employees && unwrap(employees)?.content) || [],
        departments: unwrap(departments),
        roles: unwrap(roles),
        positions: codeList.filter((item) => item.groupCode === 'POSI_CODE'),
        duties: codeList.filter((item) => item.groupCode === 'DUTY_CODE'),
      }
    },
    /**
     * @description 선택한 사용자들의 잠금 해제를 사유와 함께 요청한다.
     * @사용처 pages/uom/user-mgt-live.js의 이벤트·목록 콜백 → 반환 객체의 unlock().
     */
    async unlock(userIds, reason) {
      return unwrap(await api.unlock(userIds, reason, signal))
    },
    /**
     * @description 조회 조건에 맞는 다운로드 데이터를 요청하거나 미리보기 파일을 만든다.
     * @사용처 pages/uom/user-mgt-live.js의 이벤트·목록 콜백 → 반환 객체의 export().
     */
    async export(filters, reason) {
      return api.export(filters, reason, signal)
    },
    /**
     * @description 식별자에 해당하는 항목을 조회해 반환한다.
     * @사용처 pages/uom/user-mgt-detail-live.js의 mountLiveUserDetail(),
     * pages/uom/user-mgt-detail-screen.js의 mount() → 반환 객체의 get().
     */
    async get(userId) {
      if (!preview) return unwrap(await api.get(userId, signal))
      // 미리보기 상세는 서버를 호출하지 않고 샘플을 복사해 화면에 제공한다.
      const user = sampleUsers.find((item) => String(item.id) === String(userId))
      if (!user) throw new Error('사용자 정보를 찾을 수 없습니다.')
      return { ...user }
    },
    /**
     * @description 입력한 로그인 ID의 사용 가능 여부를 확인한다.
     * @사용처 pages/uom/user-mgt-detail-live.js의 이벤트·목록 콜백, pages/uom/user-mgt-detail-screen.js의
     * onCheckLoginId() → 반환 객체의 checkLoginId().
     */
    async checkLoginId(loginId, currentUserId = null) {
      if (!preview) {
        const result = unwrap(await api.checkLoginId(loginId, signal))
        return Boolean(result?.available)
      }
      return !sampleUsers.some(
        (item) => item.loginId === loginId && String(item.id) !== String(currentUserId),
      )
    },
    /**
     * @description 신규·기존 항목의 입력값을 저장하고 결과를 반환한다.
     * @사용처 pages/uom/user-mgt-detail-live.js의 이벤트·목록 콜백, pages/uom/user-mgt-detail-screen.js의 이벤트·목록
     * 콜백 → 반환 객체의 save().
     */
    async save(userId, user) {
      if (!preview) return unwrap(await (userId ? api.update(userId, user) : api.create(user)))
      return { ...user, id: userId || 'preview-user' }
    },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 사용자 조회·저장 응답을 검증·정리하고, 미리보기(sample-users)와 운영 API(user-api)를 같은 인터페이스로 제공한다.
 * - 데이터 흐름: 화면 → createUserService → (preview ? sampleUsers : userApi) → 응답 검증 → 화면용 객체.
 * - 개선점: 응답 형식이 어긋나면 TypeError 로 막는다. 서버 응답 규격이 바뀌면 이 파일의 검증을 함께 수정한다.
 * [초보자 핵심 개념]
 * 1) 같은 인터페이스, 다른 구현: preview 와 운영이 같은 함수 이름을 가지면 화면 코드가 분기하지 않아도 된다.
 * 2) 방어적 검증: 외부에서 받은 데이터는 형태를 확인한 뒤 사용한다.
 */
