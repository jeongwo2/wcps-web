/**
 * @fileName router.js
 * @description 독립 HTML 문서를 한 번 마운트하고 다음 화면은 실제 문서 요청으로 이동한다.
 * @history 2026.11.18 History API 라우팅을 MPA 문서 이동으로 전환
 */
import { element } from '../../common/dom.js'
import { pageHref } from '../navigation-paths.js'

/**
 * @description 문서 경로와 라우트를 연결하고 화면 진입·이동·종료를 관리한다.
 * @사용처 core/application.js에서 가져와 사용.
 */
export function createRouter({ basePath, routes, container, guard, onRoute = () => {}, context = {}, onNavigate }) {
  const base = basePath.replace(/\/?$/, '/')
  let cleanup
  let controller
  let generation = 0
  let disposed = false
  let started = false
  /**
   * @description 논리 화면 경로를 배포 컨텍스트 아래 실제 HTML 주소로 변환한다.
   * @사용처 같은 파일의 navigate(), message().
   */
  const href = (path) => pageHref(path, base, routes)

  /**
   * @description 현재 화면의 요청과 정리 함수를 종료해 이전 화면 작업을 해제한다.
   * @사용처 같은 파일의 navigate(), render(), dispose().
   */
  function release() {
    generation++
    controller?.abort()
    cleanup?.()
    cleanup = undefined
  }
  /**
   * @description 현재 화면을 정리한 뒤 대상 HTML 문서로 이동한다.
   * @사용처 같은 파일의 render().
   */
  function navigate(path, { replace = false } = {}) {
    if (disposed) return
    const destination = href(path)
    release()
    // 다음 HTML은 새 문서에서 시작하므로 현재 화면의 요청과 정리 함수를 먼저 종료한다.
    disposed = true
    if (onNavigate) return onNavigate(destination, { replace })
    window.location[replace ? 'replace' : 'assign'](destination)
  }
  /**
   * @description 라우터의 오류·안내 제목과 문구 및 홈 이동 링크를 본문에 표시한다.
   * @사용처 같은 파일의 render().
   */
  function message(title, text) {
    container.replaceChildren(
      element('h1', { text: title, attrs: { tabindex: '-1' } }),
      element('p', { className: 'notice', text }),
      element('a', { text: '홈으로 이동', attrs: { href: href('/') } }),
    )
  }
  /**
   * @description 현재 URL의 라우트와 접근 조건을 확인하고 화면 모듈을 준비·마운트한다.
   * @사용처 같은 파일의 start().
   */
  async function render() {
    if (disposed) return
    release()
    const current = generation
    controller = new AbortController()
    const signal = controller.signal
    const pathname = window.location.pathname
    const path = pathname === base + 'index.html' ? '/' : pathname.startsWith(base) ? '/' + pathname.slice(base.length).replace(/\/$/, '') : null
    const route = routes.find((entry) => entry.path === path || entry.htmlPath === path || entry.aliases?.includes(path))
    try {
      container.setAttribute('aria-busy', 'true')
      const errorStatus = document.documentElement?.dataset.errorStatus
      if (['403', '404', '500'].includes(errorStatus)) {
        const title = { 403: '접근 권한이 없습니다', 404: '페이지를 찾을 수 없습니다', 500: '요청을 처리하지 못했습니다' }[errorStatus]
        onRoute({ code: 'ERROR_' + errorStatus, title })
        message(title, errorStatus === '403' ? '관리자에게 화면 접근 권한을 문의해 주세요.' : '주소를 확인하거나 잠시 후 다시 시도해 주세요.')
        return
      }
      onRoute(route)
      if (!route) { message('페이지를 찾을 수 없습니다', '주소를 확인하거나 메뉴에서 화면을 선택해 주세요.'); return }
      const access = guard(route)
      if (!access.allowed) {
        navigate(access.reason === 'unauthenticated' ? '/login?returnTo=' + encodeURIComponent(route.path + window.location.search) : '/pages/error/403.html', { replace: true })
        return
      }
      container.replaceChildren(element('p', { text: '화면을 불러오는 중입니다.', attrs: { role: 'status' } }))
      const page = await route.load()
      // 별도 정적 양식이 필요한 화면은 준비를 마친 뒤 동기 mount 계약으로 연결한다.
      await page.prepare?.({ signal })
      if (disposed || signal.aborted || current !== generation) return
      container.replaceChildren()
      const result = page.mount({ ...context, container, route, signal, navigate, href })
      if (result !== undefined && typeof result !== 'function') throw new TypeError('mount는 정리 함수 또는 undefined를 반환해야 합니다.')
      cleanup = result
    } catch {
      if (!disposed && current === generation) {
        controller.abort()
        message('화면을 열 수 없습니다', '새로고침 후 다시 시도해 주세요.')
      }
    } finally {
      if (!disposed && current === generation) {
        container.removeAttribute('aria-busy')
        container.querySelector('h1')?.focus({ preventScroll: true })
      }
    }
  }
  return {
    href, navigate, refresh: render,
    /**
     * @description 필요한 초기 데이터와 화면 초기화 흐름을 시작한다.
     * @사용처 core/application.js의 initialize() → 반환 객체의 start().
     */
    start() { if (started || disposed) return; started = true; return render() },
    /**
     * @description 현재 화면·위젯의 요청, 이벤트 또는 인스턴스를 정리한다.
     * @사용처 core/application.js의 이벤트·목록 콜백 → 반환 객체의 dispose().
     */
    dispose() { if (disposed) return; disposed = true; release() },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 현재 주소에 맞는 화면 모듈을 찾아 권한을 확인하고 mount 한다. 다른 화면으로 갈 때는 실제 문서 이동(MPA)을 한다.
 * - 데이터 흐름: render → 경로→route 찾기 → guard(권한) → route.load() → page.mount() → cleanup 보관 → 종료 시 release.
 * - 개선점: 권한 검사는 화면 보호용이다. 데이터 보호는 서버 API 권한이 최종이다.
 * [초보자 핵심 개념]
 * 1) generation(세대 번호): 화면이 바뀔 때마다 1씩 올려, 늦게 도착한 이전 화면의 비동기 결과를 버리는 데 쓴다.
 * 2) 정리 함수 계약: mount 는 해제 함수를 반환하고, 화면을 떠날 때 router 가 반드시 호출한다.
 */
