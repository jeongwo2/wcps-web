/**
 * @fileName login-api.js
 * @description 로그인·세션 조회 및 인증 관련 요청을 공통 통신 모듈에 전달한다.
 * @see auth-service.js
 * @중요기능 CSRF 선조회, 로그인·로그아웃·세션 조회
 * @dependencies 공통 HTTP 요청 함수
 * @연계API auth/csrf, auth/login, auth/me, auth/logout, auth/password-reset-requests
 * @history 2026.11.14 인증 API 계약 주석 정리
 */
/**
 * @description 로그인 요청에 필요한 ID와 비밀번호의 입력 형식을 검사한다.
 * @사용처 같은 파일의 login().
 */
function assertCredentials(credentials) {
  if (
    !credentials ||
    typeof credentials.loginId !== 'string' ||
    typeof credentials.password !== 'string'
  ) {
    throw new TypeError('로그인 ID와 비밀번호가 필요합니다.')
  }
}

/**
 * @name createAuthApi
 * @param {Function} request - 공통 HTTP 요청 함수
 * @returns {Object} 인증 요청 함수 모음
 * @throws {TypeError} 공통 요청 함수가 아닌 경우
 */
export function createAuthApi(request) {
  if (typeof request !== 'function') throw new TypeError('공통 요청 함수가 필요합니다.')
  async function submitAccountRequest(submission, signal) {
    if (!submission || typeof submission !== 'object') {
      throw new TypeError('계정 요청 정보가 필요합니다.')
    }
    await request('auth/csrf', { signal })
    return request('auth/account-requests', {
      method: 'POST',
      body: submission,
      signal,
      useResponseMessage: true,
    })
  }

  return {
    /**
     * @description 입력한 계정으로 로그인을 요청하고 인증 결과를 반환한다.
     * @사용처 core/auth/auth-service.js의 login() → 반환 객체의 login().
     */
    async login(credentials, signal) {
      assertCredentials(credentials)
      // 로그인도 상태 변경 요청이므로 먼저 서버가 발급한 CSRF 쿠키를 준비한다.
      await request('auth/csrf', { signal })
      return request('auth/login', {
        method: 'POST',
        body: {
          login_id: credentials.loginId,
          password: credentials.password,
          remember_me: credentials.rememberMe === true,
        },
        signal,
        useResponseMessage: true,
        // 로그인 실패 401은 기존 세션 만료 이동 대신 로그인 폼에서 안내한다.
        skipUnauthorizedHandler: true,
      })
    },
    /**
     * @description 서버 로그아웃을 요청하고 메모리 인증 상태를 정리한다.
     * @사용처 core/auth/auth-service.js의 logout() → 반환 객체의 logout().
     */
    logout(signal) {
      return request('auth/logout', { method: 'POST', signal })
    },
    /**
     * @description 서버에서 현재 로그인 사용자를 조회한다.
     * @사용처 core/auth/auth-service.js의 login(), core/auth/auth-service.js의 restore() → 반환 객체의 me().
     */
    me(signal) {
      return request('auth/me', { signal })
    },
    /**
     * @description 본인 확인용 정보를 포함한 비밀번호 재설정 요청을 접수한다.
     * @사용처 core/auth/auth-service.js의 requestPasswordReset() → 반환 객체의 requestPasswordReset().
     */
    submitAccountRequest,
    /**
     * @description 비밀번호 재설정 요청 유형을 지정해 공통 계정 요청 API로 전달한다.
     * @사용처 core/auth/auth-service.js의 requestPasswordReset().
     */
    requestPasswordReset(details, signal) {
      if (!details || typeof details !== 'object') {
        throw new TypeError('비밀번호 재설정 요청 정보가 필요합니다.')
      }
      return submitAccountRequest({
        ...details,
        request_type_code: 'PASSWORD_RESET',
      }, signal)
    },
  }
}
