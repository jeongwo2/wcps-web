/**
 * @fileName role-dashboard-screen.js
 * @description 홈 하위 대시보드에서 관리자·운영자·개인 업무 화면을 선택한다.
 * @see 대시보드 (DASHBOARD)
 * @중요기능 운영자·일반사용자 대시보드 선택, 비동기 화면 해제
 * @dependencies ../../core/auth/session.js, ../../common/dom.js
 * @연계API 선택한 대시보드 모듈의 기존 API 계약
 * @history 2026.11.17 역할별 홈 화면 연결
 * @history 2026.11.18 공통 홈과 대시보드 분리 및 개발자·운영자 유형 구분
 */
import { getSession } from '../../core/auth/session.js'
import { element } from '../../common/dom.js'

/**
 * @description 권한 코드가 관리자 영역에 해당하는지 판정한다.
 * @사용처 같은 파일의 hasAdminAccess()에서 참조.
 */
const isAdminPermission = (permission) =>
  /^(UAM|UOM|AMM|CIM|CSM|OAM)_/.test(permission) || permission === 'APR_CFG'

/**
 * @description 입력 권한 코드 목록에 관리자 영역 권한이 포함되어 있는지 판정한다.
 * @사용처 tests/unit/pages/das/role-dashboard.test.js의 관리자 권한 판별 검증.
 */
export const hasAdminAccess = (permissions) => permissions.some(isAdminPermission)

/** 화면 유형만 결정하며 역할·메뉴 접근 권한을 새로 부여하지 않는다. */
export function resolveDashboardVariant(session) {
  const roles = (Array.isArray(session.user?.roles) ? session.user.roles : [])
    .filter((role) => typeof role === 'string')
    .map((role) => role.toUpperCase().replace(/^ROLE_/, ''))
  if (roles.includes('SYS_ADMIN')) return 'admin'
  if (roles.includes('DEVELOPER') || roles.includes('DEV')) return 'operations'
  return 'personal'
}

/**
 * @name mount
 * @param {Object} context - 라우터가 전달한 화면 컨텍스트
 * @returns {Function} 화면 종료 시 대시보드를 정리하는 함수
 */
export function mount(context) {
  const { container, preview, signal } = context
  const session = getSession()
  // 일반사용자 메뉴에서 열면(?portal=user) 업무 대시보드를 보여 준다.
  const variant = new URLSearchParams(window.location.search).get('portal') === 'user' ? 'personal' : preview && !session.user ? 'admin' : resolveDashboardVariant(session)
  let disposed = false
  let cleanup

  const load = variant !== 'personal' ? import('./dashboard-screen.js') : import('../myw/dash-main-screen.js')

  void load
    .then((page) => {
      if (disposed || signal?.aborted) return
      cleanup = page.mount({
        ...context,
        variant,
        route:
          variant === 'personal'
            ? { ...context.route, title: '일반사용자 대시보드' }
            : context.route,
      })
    })
    .catch(() => {
      if (disposed || signal?.aborted) return
      container.replaceChildren(
        element('h1', { text: '대시보드를 열 수 없습니다.', attrs: { tabindex: '-1' } }),
        element('p', { className: 'notice', text: '새로고침 후 다시 시도해 주세요.' }),
      )
    })

  return () => {
    disposed = true
    cleanup?.()
  }
}
