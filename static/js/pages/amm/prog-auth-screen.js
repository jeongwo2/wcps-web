/**
 * @fileName prog-auth-screen.js
 * @description 역할별로 호출할 수 있는 API 를 체크 표로 설정한다.
 * @see 역할 관리 > 권한설정 > API 권한 (AMM_PROG_AUTH)
 * @중요기능 역할 선택, API별 호출 허용 체크, 전체 선택, 변경 사유 필수 저장
 * @dependencies ../../components/kit/matrix-kit.js
 * @연계API access/roles/options, access/roles/{id}/api-permissions (조회·일괄 저장)
 * @history 2026.11.14 화면 신규 구현
 * @history 2026.11.15 운영 모드를 서버 API 에 연결
 * @history 2026.11.15 한국어 작업 용어와 화면별 API 권한 표 스타일 적용
 */
import { mountMatrixScreen } from '../../components/kit/matrix-kit.js'
import { createUnwrapper } from '../../common/api-response.js'

const CALL_KEY = 'CALL'
const METHOD_LABELS = Object.freeze({
  GET: '조회 (GET)',
  POST: '등록 (POST)',
  PUT: '수정 (PUT)',
  PATCH: '부분 수정 (PATCH)',
  DELETE: '삭제 (DELETE)',
})

/**
 * @description 서버 응답의 성공 여부를 확인하고 업무 데이터 부분을 반환한다.
 * @사용처 같은 파일의 call().
 */
const unwrap = createUnwrapper('API 권한 요청을 처리하지 못했습니다.', { strict: true })

/**
 * @name createLiveAdapter
 * @description 운영 모드용. 권한그룹 목록과 권한그룹별 API 호출 허용 API 를 matrix-kit 어댑터 모양으로 감싼다.
 * @param {Function} request - 공통 HTTP 요청 함수
 * @param {AbortSignal} signal - 화면 종료 취소 신호
 * @returns {Object} init / load / save
 */
function createLiveAdapter(request, signal, managedSubject) {
  /**
   * @description 주입된 공통 요청 함수에 업무 경로·옵션을 전달하고 응답 데이터를 해제한다.
   * @사용처 같은 파일의 init(), load(), save().
   */
  const call = async (path, options = {}) => unwrap(await request(path, { signal, useResponseMessage: true, ...options }))
  /**
   * @description 권한그룹 식별자를 인코딩해 API 호출 권한 경로를 만든다.
   * @사용처 같은 파일의 init(), load(), save().
   */
  const permissionsPath = (roleId) => `access/roles/${encodeURIComponent(roleId)}/api-permissions`
  return {
    /**
     * @description 후속 조회와 편집에 필요한 선택 목록·초기 상태를 준비한다.
     * @사용처 createLiveAdapter()에서 반환하는 객체의 init() 호출부.
     */
    async init() {
      const roles = await call('access/roles/options')
      if (!Array.isArray(roles) || !roles.length) throw new Error('사용 중인 권한그룹이 없습니다.')
      const selected = managedSubject ? roles.find((role) => String(role.authorGrpId) === managedSubject.value) : roles[0]
      if (!selected) throw new Error('선택한 역할의 API 권한을 불러올 수 없습니다.')
      const apis = await call(permissionsPath(selected.authorGrpId)) // 사용 중인 API 전체 목록(허용 여부와 무관)
      return {
        subjects: roles.map((role) => ({ value: String(role.authorGrpId), label: `${role.authorGrpNm} (${role.authorGrpCode})` })),
        items: apis.map((api) => ({
          id: String(api.progId),
          group: METHOD_LABELS[api.httpMethod] || `${api.httpMethod || '기타'} 요청`,
          label: [api.progUrl, api.progNm].filter(Boolean).join(' · '),
        })),
      }
    },
    /**
     * @description 현재 조회 조건으로 데이터를 읽고 목록·상세·오류 상태를 갱신한다.
     * @사용처 createLiveAdapter()에서 반환하는 객체의 load() 호출부.
     */
    async load(roleId) {
      const apis = await call(permissionsPath(roleId))
      return Object.fromEntries(apis.map((api) => [String(api.progId), api.accessYn === 'Y' ? [CALL_KEY] : []]))
    },
    /**
     * @description 신규·기존 항목의 입력값을 저장하고 결과를 반환한다.
     * @사용처 createLiveAdapter()에서 반환하는 객체의 save() 호출부.
     */
    async save(roleId, next) {
      const permissions = Object.entries(next).map(([progId, keys]) => ({ progId: Number(progId), accessYn: keys.includes(CALL_KEY) ? 'Y' : 'N' }))
      await call(permissionsPath(roleId), { method: 'PUT', body: { permissions } })
    },
  }
}

const ROLES = [{ value: 'SYS_ADMIN', label: '최고관리자' }, { value: 'USER_ADMIN', label: '사용자 관리자' }, { value: 'AUDITOR', label: '감사자' }, { value: 'GENERAL', label: '일반사용자' }]
const COLUMNS = [{ key: 'CALL', label: '호출 허용' }]
const ITEMS = [
  { id: 'USER_LIST', group: '조회 (GET)', label: '/api/users · 사용자 목록 조회' }, { id: 'USER_SAVE', group: '등록 (POST)', label: '/api/users · 사용자 등록' },
  { id: 'ROLE_LIST', group: '조회 (GET)', label: '/api/roles · 역할 목록 조회' }, { id: 'LOG_LOGIN', group: '조회 (GET)', label: '/api/logs/login · 접속 이력 조회' },
]

/**
 * @name seedGrants
 * @description 미리보기 호출 허용값을 만든다. 운영 값은 api-permissions 응답을 따른다.
 * @param {string} role - 역할 코드
 * @returns {Object} API ID → 부여 키 배열
 */
function seedGrants(role) {
  return Object.fromEntries(ITEMS.map((item) => [item.id, ['SYS_ADMIN', 'ROLE_SYS_ADMIN'].includes(role) || (role === 'AUDITOR' && item.group === 'GET') ? ['CALL'] : []]))
}

/**
 * @name mount
 * @param {Object} context - 라우터가 전달한 컨테이너·미리보기·신호·라우트
 * @returns {Function} 정리 함수
 */
export function mount(context) {
  context.container.classList.add('api-permission-page')
  const role = context.managedRole
  const managedSubject = role ? {
    value: String(context.preview ? role.roleCode : role.id), label: `${role.roleName} (${role.roleCode})`,
  } : undefined
  const dispose = mountMatrixScreen({ ...context, config: {
    live: (request, signal) => createLiveAdapter(request, signal, managedSubject),
    description: '역할에 필요한 API만 허용하세요. 요청 유형과 주소·기능을 확인하고 변경 사유를 남겨 저장합니다. 메뉴 권한과 별개로 서버에서도 검사합니다.',
    reasonLabel: '변경 사유 (필수 입력)',
    subjectLabel: '역할', managedSubject, subjects: managedSubject ? [managedSubject] : ROLES, items: ITEMS, columns: COLUMNS, seed: seedGrants,
  } })
  return () => {
    dispose()
    context.container.classList.remove('api-permission-page')
  }
}

/*
 * [코드 리뷰]
 * - 기능: 역할별 API 호출 허용 여부를 체크 표로 관리한다. 데이터 흐름: 역할 선택 → 허용 목록 → 체크 → 사유와 저장.
 * - 연계: 운영 API 목록과 호출 허용값은 access/roles/{id}/api-permissions에서 함께 읽는다.
 * [초보자 핵심 개념]
 * 1) 메뉴 권한만 막으면 API 직접 호출로 우회할 수 있어, API 단위 권한 검사가 별도로 필요하다.
 * 2) GET 은 조회, POST/PUT/DELETE 는 변경이므로 조회 전용 역할에는 GET 만 허용한다.
 */
