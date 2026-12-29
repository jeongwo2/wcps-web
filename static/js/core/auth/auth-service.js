/**
 * @fileName auth-service.js
 * @description 로그인 결과를 세션·메뉴에 반영하고 인증 상태를 복원한다.
 * @see application.js, 로그인 화면
 * @중요기능 로그인, 프로필 보강, 세션 복원 및 로그아웃
 * @dependencies ../../features/auth/login-api.js, ./session.js, ../store/menu-store.js
 * @연계API auth/login, auth/me, auth/logout
 * @history 2026.11.14 인증 상태 처리 주석 정리
 */
import { createAuthApi } from '../../features/auth/login-api.js'
import { clearSession, setSession } from './session.js'
import { menuStore } from '../store/menu-store.js'

/**
 * @description 서버 응답의 성공 여부를 확인하고 업무 데이터 부분을 반환한다.
 * @사용처 같은 파일의 applyProfile(), login().
 */
function unwrap(response) {
  if (!response || typeof response !== 'object') {
    throw new TypeError('인증 서버 응답 형식을 확인해 주세요.')
  }
  if (response.success === false) {
    throw new Error(response.message || '인증 요청을 처리하지 못했습니다.')
  }
  const data = response.data ?? response
  if (!data || typeof data !== 'object') {
    throw new TypeError('인증 서버 응답 데이터가 필요합니다.')
  }
  return data
}

/**
 * @name safeRedirectPath
 * @description 외부 주소나 역슬래시가 포함된 로그인 이동 경로를 거부한다.
 * @param {*} value - 요청된 이동 경로
 * @param {string} [fallback='/'] - 거부 시 사용할 경로
 * @returns {string} 허용된 경로 또는 대체 경로
 */
export function safeRedirectPath(value, fallback = '/') {
  return typeof value === 'string' && /^\/(?!\/)[^\\#]*$/.test(value) ? value : fallback
}

/**
 * @description 서버 프로필을 검증하고 사용자·권한·메뉴를 메모리 상태에 반영한다.
 * @사용처 같은 파일의 login(), restore().
 */
function applyProfile(response) {
  const data = unwrap(response)
  const source = data.user && typeof data.user === 'object' ? data.user : data
  const userId = source.user_id ?? source.id
  const userName = source.user_name ?? source.name
  if (userId === undefined || typeof userName !== 'string' || !userName) {
    throw new TypeError('로그인 사용자 정보가 올바르지 않습니다.')
  }
  const roles = Array.isArray(data.roles)
    ? data.roles
    : Array.isArray(source.roles)
      ? source.roles
      : []
  const permissions = Array.isArray(data.permissions)
    ? data.permissions
    : Array.isArray(source.permissions)
      ? source.permissions
      : []
  const menus = Array.isArray(data.menu_items)
    ? data.menu_items
    : Array.isArray(data.menus)
      ? data.menus
      : []
  setSession({
    user: {
      id: userId,
      name: userName,
      loginId: source.login_id ?? source.loginId ?? null,
      roles,
    },
    permissions,
    token: typeof data.access_token === 'string' ? data.access_token : null,
  })
  menuStore.setState({ items: menus })
  return { user: source, roles, permissions, menus }
}

/**
 * @name createAuthService
 * @param {Object} options - 공통 요청 함수와 화면 종료 신호
 * @returns {Object} 인증 및 세션 관리 함수 모음
 */
export function createAuthService({ request, signal } = {}) {
  const api = createAuthApi(request)
  return {
    /**
     * @description 입력한 계정으로 로그인을 요청하고 인증 결과를 반환한다.
     * @사용처 pages/lgi/login-screen.js의 이벤트·목록 콜백 → 반환 객체의 login().
     */
    async login(credentials) {
      const loginResponse = await api.login(credentials, signal)
      const loginData = unwrap(loginResponse)
      let profile = applyProfile(loginResponse)
      try {
        profile = applyProfile(await api.me(signal))
      } catch (error) {
        // [주의] 로그인 응답으로 세션을 구성한다. /me 보강 조회가 401이면 세션을 지운다.
        // 그 밖의 보강 조회 실패는 로그인 응답에 포함된 사용자·메뉴 정보를 유지한다.
        if (error?.status === 401 || error?.code === 'UNAUTHORIZED') {
          clearSession()
          throw error
        }
      }
      return {
        ...profile,
        message: loginResponse.message || '로그인되었습니다.',
        redirectPath: safeRedirectPath(loginData.redirect_path),
      }
    },
    /**
     * @description 서버의 현재 사용자 응답으로 메모리 세션을 복원한다.
     * @사용처 core/application.js의 initialize() → 반환 객체의 restore().
     */
    async restore() {
      return applyProfile(await api.me(signal))
    },
    /**
     * @description 서버 로그아웃을 요청하고 메모리 인증 상태를 정리한다.
     * @사용처 core/application.js의 onLogout() → 반환 객체의 logout().
     */
    async logout() {
      try {
        await api.logout(signal)
      } finally {
        // 서버 로그아웃 실패 여부와 무관하게 브라우저 메모리의 세션을 제거한다.
        clearSession()
      }
    },
    /**
     * @description 본인 확인 정보를 포함한 비밀번호 재설정 요청을 접수한다.
     * @사용처 createAuthService()에서 반환하는 객체의 requestPasswordReset() 호출부.
     */
    requestPasswordReset(request) {
      return api.requestPasswordReset(request, signal)
    },
    /**
     * @description 로그인 전 가입·ID 확인·비밀번호 재설정 요청을 접수한다.
     * @사용처 pages/lgi/login-screen.js 의 계정 요청 대화상자.
     */
    submitAccountRequest(request) {
      return api.submitAccountRequest(request, signal)
    },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 로그인·세션 복원·로그아웃을 처리하고 결과를 세션·메뉴 상태에 넣는다. 이동 경로는 내부 경로만 허용한다.
 * - 데이터 흐름: login → auth/login 응답 → applyProfile → auth/me 로 보강(실패해도 로그인 응답 유지, 401 만 세션 폐기) → 이동 경로.
 * - 개선점: 서버 응답 키가 snake_case/camelCase 혼재 대응을 위한 분기가 많다. 응답 규격이 확정되면 한쪽으로 줄인다. (TODO:[개선안])
 * [초보자 핵심 개념]
 * 1) 오픈 리다이렉트 방지: safeRedirectPath 로 로그인 후 이동 주소가 외부 사이트가 되지 않게 한다.
 * 2) try / finally: 서버 로그아웃이 실패해도 finally 에서 브라우저의 세션은 반드시 지운다.
 */
