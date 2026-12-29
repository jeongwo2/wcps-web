/**
 * @fileName menu-integrations-screen.js
 * @description 메뉴 개편에서 통합한 기존 업무 화면을 권한별 탭으로 연결한다.
 * @history 2026.11.17 기존 화면·API를 유지하는 통합 메뉴 진입 추가
 */
import { element } from '../../common/dom.js'
import { createTabs } from '../../components/ui/tabs.js'
import { getSession } from '../../core/auth/session.js'
import { checkRouteAccess } from '../../core/auth/route-guard.js'

const screens = {
  'organization-directory': [
    ['조직도', null, () => import('../cdv/org-dir-screen.js')],
    ['임직원 찾기', 'CDV_ORG_ADDR', () => import('../cdv/addr-screen.js')],
  ],
  'my-profile': [
    ['기본 인사·겸직 정보', null, () => import('../myw/profile-overview-screen.js')],
    ['알림 · 화면 개인설정', null, () => import('../myw/prof-pref-screen.js')],
    ['비밀번호 변경', null, () => import('../myw/prof-mgt-screen.js').then(module => ({ mount: context => module.mount({ ...context, profileSection: 'password' }) }))],
  ],
  logs: [
    ['접속로그', null, () => import('../oam/log-lgn-screen.js')],
    ['접근 차단', 'OAM_LOG_DENY', () => import('../amm/hist-acc-screen.js')],
    ['오류로그', 'OAM_ERR_LOG', () => import('../oam/err-log-screen.js')],
    ['감사로그', 'OAM_LOG_AUDIT', () => import('../amm/hist-chg-screen.js')],
  ],
  appointments: [
    ['발령 이력', null, () => import('../uom/map-trf-screen.js')],
    ['휴직·복직·퇴사', 'UOM_LEAVE_MGT', () => import('../uom/leave-mgt-screen.js')],
  ],
  'personnel-history': [
    ['부서 변경 이력', null, () => import('../uom/org-hist-screen.js')],
    ['사원 변경 이력', 'UAM_USER_HIST', () => import('../uom/user-hist-screen.js')],
  ],
  roles: [
    ['역할·데이터 범위', null, () => import('../amm/role-mgt-screen.js')],
    ['그룹별 권한', 'AMM_MAP_GRP', () => import('../amm/map-grp-screen.js')],
    ['권한그룹', 'UOM_AUTH_GRP', () => import('../uom/auth-grp-screen.js')],
  ],
  systems: [
    ['시스템', null, () => import('../cim/sys-application-screen.js')],
    ['시스템 환경설정', 'CIM_SYS_CFG', () => import('../cim/sys-cfg-screen.js')],
    ['로그인·보안 정책', 'CIM_SEC_POL', () => import('../cim/sec-pol-screen.js')],
    ['파일 업로드 정책', 'CSM_FILE_POL', () => import('../csm/file-pol-screen.js')],
  ],
  codes: [
    ['공통코드', null, () => import('../cim/code-mgt-screen.js')],
    ['업무분류', 'CIM_CAT_TREE', () => import('../cim/cat-tree-screen.js')],
    ['파일 업로드 정책', 'CSM_FILE_POL', () => import('../csm/file-pol-screen.js')],
  ],
}

/**
 * 각 탭은 기존 화면의 권한을 유지한다. 전환 시 요청과 이벤트를 취소해 이전 결과가 섞이지 않게 한다.
 * @param {Object} context - 라우터의 화면 컨텍스트
 * @returns {Function} 탭 화면의 이벤트·요청 정리 함수
 */
export function mount(context) {
  const { container, route, signal, preview } = context
  const available = (screens[route.integration] || []).filter(
    ([, permission]) =>
      checkRouteAccess(
        { requiresAuth: true, permission: permission || route.permission },
        getSession(),
        { preview },
      ).allowed,
  )
  let controller
  let cleanup
  let activeContent
  let version = 0
  let disposed = false
  /**
   * @description 통합 탭의 이전 화면 요청·정리 함수·DOM을 해제한다.
   * @사용처 같은 파일의 select(), dispose().
   */
  const clearScreen = () => {
    version++
    controller?.abort()
    cleanup?.()
    cleanup = undefined
    // 숨겨진 이전 화면의 폼 ID와 이벤트 대상도 남기지 않는다.
    activeContent?.replaceChildren()
    activeContent?.removeAttribute('aria-busy')
  }
  // 이전 차단 이력 주소에서 이동해도 기존 차단 메뉴 권한이 있는 경우에만 해당 탭을 연다.
  const wantsDenials = route.integration === 'logs' && new URLSearchParams(globalThis.location?.search).get('tab') === 'access-denials'
  const denialIndex = wantsDenials ? available.findIndex(([, permission]) => permission === 'OAM_LOG_DENY') : -1
  const tabs = createTabs({
    initialIndex: Math.max(0, denialIndex),
    label: `${route.title} 항목`,
    items: available.map(([title]) => title),
    signal,
    beforeSelect: () => !activeContent?.querySelector('[data-profile-dirty="true"]') || globalThis.confirm('저장하지 않은 변경사항이 있습니다. 탭을 이동하시겠습니까?'),
    /**
     * @description 탭 선택 결과를 해당 통합 화면의 비동기 선택 처리에 전달한다.
     * @사용처 mount() 내부 createTabs()의 onSelect 옵션.
     */
    onSelect: (index, content) => { void select(index, content) },
  })
  if (route.integration === 'organization-directory') tabs.element.classList.add('org-directory-tabs')
  // [CSS 표준] 모든 통합 화면 탭은 표준 탭(탭 목록 하단선 + 활성 탭 2px 브랜드 인디케이터, 높이 32px)을 쓴다.
  tabs.element.classList.add('profile-standard-tabs')
  if (wantsDenials && denialIndex < 0) container.append(element('p', {
    className: 'notice', text: '접근 차단 이력을 조회할 권한이 없습니다.', attrs: { role: 'status' },
  }))
  container.append(tabs.element)

  /**
   * @description 선택한 항목을 현재 상태에 반영하고 해당 항목의 상세·목록 처리를 이어간다.
   * @사용처 같은 파일의 onSelect().
   */
  async function select(index, content) {
    if (disposed || signal?.aborted) return
    clearScreen()
    activeContent = content
    controller = new AbortController()
    const tabSignal = controller.signal
    const current = version
    const [title, permission, load] = available[index]
    content.setAttribute('aria-busy', 'true')
    content.replaceChildren(element('p', { text: '화면을 불러오는 중입니다.', attrs: { role: 'status' } }))
    try {
      const page = await load()
      if (disposed || tabSignal.aborted || current !== version) return
      content.replaceChildren()
      cleanup = page.mount({
        ...context,
        container: content,
        signal: tabSignal,
        integratedOrganization: route.integration === 'organization-directory',
        route: { ...route, code: permission || route.code, title: route.integration === 'logs' && permission ? title : route.title, integration: undefined },
      })
    } catch {
      if (!disposed && !tabSignal.aborted && current === version) {
        content.replaceChildren(element('p', {
          text: '화면을 열 수 없습니다. 다른 항목을 선택한 뒤 다시 시도해 주세요.',
          attrs: { role: 'alert' },
        }))
      }
    } finally {
      if (current === version) content.removeAttribute('aria-busy')
    }
  }

  /**
   * @description 현재 화면·위젯의 요청, 이벤트 또는 인스턴스를 정리한다.
   * @사용처 같은 파일의 mount().
   */
  function dispose() {
    if (disposed) return
    disposed = true
    signal?.removeEventListener('abort', dispose)
    clearScreen()
    tabs.dispose()
  }
  signal?.addEventListener('abort', dispose, { once: true })
  if (signal?.aborted) dispose()
  return dispose
}
