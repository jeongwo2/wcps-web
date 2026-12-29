/**
 * @fileName application.js
 * @description 공통 레이아웃·세션·HTTP·라우터를 조립하고 앱 수명을 관리한다.
 * @see common.js
 * @중요기능 세션 복원, 라우트 권한 검사, 화면 및 구독 정리
 * @dependencies ../config/env.js, ../config/menu-routes.js, ./api-client.js, ./auth/session.js
 *               ./auth/auth-service.js, ./auth/route-guard.js, ./store/session-store.js
 *               ./store/menu-store.js, ./router/router.js, ./layout.js
 * @연계API auth/me, auth/logout (인증 서비스를 통해 호출)
 * @history 2026.11.14 초기화와 해제 흐름 주석 정리
 */
import { env } from '../config/env.js'
import { routes, menuGroups, menuSections, navGroups, navSections } from '../config/menu-routes.js'
import { createHttpClient } from './api-client.js'
import { getSession, clearSession } from './auth/session.js'
import { createAuthService } from './auth/auth-service.js'
import { checkRouteAccess } from './auth/route-guard.js'
import { sessionStore } from './store/session-store.js'
import { menuStore } from './store/menu-store.js'
import { createRouter } from './router/router.js'
import { mountLayout } from './layout.js'

/**
 * @name mountApp
 * @param {HTMLElement} root - 공통 레이아웃을 표시할 요소
 * @param {Object} [options] - include.js가 정제한 공통 HTML 조각
 * @returns {Function} 앱 이벤트와 상태 구독을 해제하는 함수
 * @throws {Error} 마운트 요소가 없는 경우
 */
export function mountApp(root, { fragments } = {}) {
  if (!root) throw new Error('앱 마운트 요소가 필요합니다.')
  // AbortController는 앱 종료 시 세션 복원 등 진행 중인 요청에 취소를 전달한다.
  const lifecycle = new AbortController()
  let routerStarted = false
  let disposed = false
  const layout = mountLayout(root, {
    title: env.appTitle,
    preview: env.preview,
    routes,
    // 사이드바는 표시 전용 구조(navGroups·navSections)를 쓰고, 라우터 context 는 DB 메뉴 계층(menuGroups)을 유지한다.
    groups: navGroups,
    sections: navSections,
    basePath: env.basePath,
    fragments,
    /**
     * @description 로그아웃을 요청하고 화면의 인증 상태와 이동 경로를 정리한다.
     * @사용처 mountApp() 내부 mountLayout()의 onLogout 옵션.
     */
    async onLogout() {
      try {
        await authService.logout()
      } finally {
        if (!disposed) router.navigate('/login', { replace: true })
      }
    },
  })
  const request = createHttpClient({
    basePath: env.basePath,
    enabled: !env.preview,
    /**
     * @description 현재 세션의 인증 토큰을 공통 HTTP 요청 설정에 제공한다.
     * @사용처 mountApp() 내부 createHttpClient()의 getToken 옵션.
     */
    getToken: () => getSession().token,
    /**
     * @description 인증 만료 응답을 받았을 때 세션과 로그인 이동을 처리한다.
     * @사용처 mountApp() 내부 createHttpClient()의 onUnauthorized 옵션.
     */
    onUnauthorized() {
      clearSession()
      if (routerStarted) router.navigate('/login?reason=expired', { replace: true })
    },
  })
  const authService = createAuthService({ request, signal: lifecycle.signal })
  const router = createRouter({
    basePath: env.basePath,
    routes,
    container: layout.content,
    /**
     * @description 현재 라우트의 접근 조건을 세션과 미리보기 설정으로 검사한다.
     * @사용처 mountApp() 내부 createRouter()의 guard 옵션.
     */
    guard: (route) => checkRouteAccess(route, getSession(), { preview: env.preview }),
    context: { request, preview: env.preview, routes, groups: menuGroups, sections: menuSections },
    /**
     * @description 선택된 라우트에 맞춰 공통 레이아웃의 현재 화면 표시를 갱신한다.
     * @사용처 mountApp() 내부 createRouter()의 onRoute 옵션.
     */
    onRoute(route) {
      document.title = `${route?.title || '페이지 없음'} | ${env.appTitle}`
      layout.setActive(route)
    },
  })
  /**
   * @description 새 메뉴 상태를 받아 메뉴 표시를 갱신한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, mountApp(), initialize().
   */
  const updateMenu = () => layout.updateMenu(getSession(), menuStore.getState().items)
  const unsubscribeSession = sessionStore.subscribe(() => {
    updateMenu()
  })
  const unsubscribeMenu = menuStore.subscribe(updateMenu)
  updateMenu()
  // 독립 문서마다 세션을 복원한 뒤 서버 메뉴와 권한을 반영하고 업무 화면을 연다.
  async function initialize() {
    if (!env.preview) {
      try {
        await authService.restore()
      } catch {
        // 복원 실패 시 보호 화면을 인증된 상태로 표시하지 않는다.
        clearSession()
      }
    }
    if (disposed) return
    updateMenu()
    routerStarted = true
    router.start()
  }
  void initialize()

  // 재마운트할 때 전역 이벤트와 구독이 중복되지 않도록 앱 자원을 해제한다.
  return () => {
    disposed = true
    lifecycle.abort()
    unsubscribeSession()
    unsubscribeMenu()
    router.dispose()
    layout.dispose()
    root.replaceChildren()
  }
}

/*
 * [코드 리뷰]
 * - 기능: 앱의 조립 지점. 레이아웃·HTTP 클라이언트·인증 서비스·라우터를 만들어 서로 연결한다.
 * - 데이터 흐름: mountApp → (세션 복원 auth/me) → 메뉴 상태 갱신 → router.start → 화면 mount. 반환된 함수로 전부 해제.
 * - 개선점: 401 처리(onUnauthorized)와 로그아웃 이동이 한 곳에서 일어나므로 정책을 바꿀 때 이 파일만 확인한다.
 * [초보자 핵심 개념]
 * 1) 의존성 조립(조립 루트): 각 모듈은 서로를 직접 만들지 않고, 이 파일이 필요한 것을 만들어 넘겨준다.
 * 2) 구독 해제: 스토어 구독·이벤트는 반환 함수에서 해제해야 화면을 다시 열 때 중복 실행되지 않는다.
 */
