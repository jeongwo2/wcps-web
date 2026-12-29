/**
 * @fileName session.js
 * @description 로그인 사용자와 권한을 메모리 상태에 반영하고 함께 초기화한다.
 * @see auth-service.js, application.js
 * @중요기능 사용자·권한 검증, 세션 설정·초기화
 * @dependencies ../store/session-store.js, ../store/menu-store.js
 * @연계API 없음
 * @history 2026.11.14 세션 검증과 정리 주석 정리
 */
import { sessionStore } from '../store/session-store.js'
import { menuStore } from '../store/menu-store.js'

/**
 * @description 현재 메모리의 로그인 사용자·권한·토큰 상태를 읽는다.
 * @사용처 core/application.js, features/portal/portal-service.js,
 * pages/admin/menu-integrations-screen.js에서 가져와 사용.
 */
export const getSession = () => sessionStore.getState()

/**
 * @name setSession
 * @param {Object} session - 사용자, 문자열 권한 목록 및 선택적 토큰
 * @returns {void}
 * @throws {TypeError} 사용자·권한·토큰 형식이 유효하지 않은 경우
 */
export function setSession({ user, permissions, token = null }) {
  if (
    !user ||
    !Array.isArray(permissions) ||
    permissions.some((item) => typeof item !== 'string')
  ) {
    throw new TypeError('사용자와 권한 목록이 필요합니다.')
  }
  if (token !== null && (typeof token !== 'string' || /[\r\n]/.test(token))) {
    throw new TypeError('올바른 인증 토큰이 필요합니다.')
  }
  sessionStore.setState({
    user: Object.freeze({ ...user }),
    permissions: Object.freeze([...permissions]),
    token,
  })
}

/**
 * @name clearSession
 * @description 인증 해제 시 이전 사용자의 메뉴도 함께 제거한다.
 * @returns {void}
 */
export function clearSession() {
  sessionStore.setState({ user: null, permissions: Object.freeze([]), token: null })
  menuStore.setState({ items: null })
}

/*
 * [코드 리뷰]
 * - 기능: 로그인 사용자·권한·토큰을 메모리 상태에 넣고 지운다. 영구 저장소(localStorage 등)에는 저장하지 않는다.
 * - 데이터 흐름: 로그인 응답 → setSession(검증) → sessionStore → 구독자(메뉴·헤더) 갱신 / 로그아웃 시 clearSession.
 * [초보자 핵심 개념]
 * 1) Object.freeze: 객체를 수정 불가로 만들어 실수로 권한 목록이 바뀌는 것을 막는다.
 * 2) 메모리 세션: 새로고침하면 사라지므로 시작할 때 서버(auth/me)로 다시 복원한다.
 */
