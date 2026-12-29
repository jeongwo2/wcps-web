/**
 * @fileName home-screen.js
 * @description 공통 홈 랜딩 페이지에서 역할별 대시보드와 허용된 업무를 안내한다.
 * @history 2026.11.18 홈과 역할별 대시보드 경로 분리
 */
import { routes } from '../../config/menu-routes.js'
import { getSession } from '../../core/auth/session.js'
import { checkRouteAccess } from '../../core/auth/route-guard.js'
import { element } from '../../common/dom.js'
import { panel } from '../../components/ui/panel.js'
import { resolveDashboardVariant } from './role-dashboard-screen.js'
import { availableDashboardMenus } from './dashboard-screen.js'
import { createPortalService, NOT_CONNECTED } from '../../features/portal/portal-service.js'
import { todayKey } from '../../common/date.js'
import { actionButton } from '../../components/form/button.js'
import { createModal } from '../../components/ui/modal.js'
import { mount as mountAdminHome } from './admin-home-screen.js'
import { mount as mountDeveloper } from '../dvp/developer-screen.js'

const ENTRIES = {
  admin: [
    'UAM_USER_MGT',
    'UOM_EMP_MGT',
    'AMM_ROLE_MGT',
    'CIM_SYS_MGT',
    'CSM_NOTI_MGT',
    'OAM_LOG_LGN',
  ],
  operations: [
    'AMM_PROG_MGT',
    'AMM_MENU_TREE',
    'OAM_ERR_LOG',
    'OAM_BATCH_MGT',
    'CIM_SYS_MGT',
    'OAM_LOG_LGN',
  ],
  personal: [
    'MYW_DASH_MAIN',
    'MYW_TODO_CAL',
    'APR_BOX_WAIT',
    'CMN_NOTI_VIEW',
    'DOC_FILE_LIB',
    'CDV_ORG_DIR',
  ],
}
const LABELS = { admin: '관리자', operations: '개발자', personal: '개인 업무' }

/** 권한 필터를 거친 실제 라우트만 반환한다. 표시 권한은 서버 인가를 대체하지 않는다. */
export function availableHomeMenus(session, preview = false) {
  const variant = preview && !session.user ? 'admin' : resolveDashboardVariant(session)
  return ENTRIES[variant].flatMap((code) => {
    const route = routes.find((entry) => entry.code === code)
    return route && checkRouteAccess(route, session, { preview }).allowed ? [route] : []
  })
}

/**
 * @description 화면 DOM과 이벤트·조회 흐름을 연결하고 종료 시 사용할 정리 함수를 제공한다.
 * @사용처 core/router/router.js의 page.mount() 및 이 화면을 재사용하는 호출부.
 */
export function mount({ container, href, preview, request, signal }) {
  const session = getSession()
  const userHome = new URLSearchParams(window.location.search).get('portal') === 'user'
  const variant = userHome ? 'personal' : preview && !session.user ? 'admin' : resolveDashboardVariant(session)
  if (variant === 'personal') return mountUserHome({ container, href, preview, request, signal, session })
  if (variant === 'admin') return mountAdminHome({ container, href, preview, request, signal })
  const developerHome = routes.find((entry) => entry.code === 'DVP_HOME')
  if (variant === 'operations' && checkRouteAccess(developerHome, session, { preview }).allowed) {
    return mountDeveloper({ container, href, preview, request, signal, route: developerHome })
  }
  const name = session.user?.name || '사용자'
  const dashboard = routes.find((route) => route.code === 'DASHBOARD')
  /**
   * @description 화면 이동 주소와 표시 문구를 가진 링크 요소를 만든다.
   * @사용처 같은 파일의 mount(), 이벤트·목록 콜백.
   */
  const link = (title, description, path) =>
    element(
      'a',
      {
        className: 'landing-action',
        attrs: { href: href(path), 'data-router-link': '' },
      },
      [
        element('strong', { text: title }),
        element('span', { text: description }),
        element('span', { className: 'landing-action-more', text: '바로가기 →' }),
      ],
    )
  const menus = availableHomeMenus(session, preview)
  const adminMenus = variant === 'admin' ? availableDashboardMenus(session, preview) : []
  container.append(
    element('div', { className: 'dashboard' }, [
      element('div', { className: 'dashboard-heading' }, [
        element('div', {}, [
          element('p', { className: 'dashboard-eyebrow', text: '웹 공통 플랫폼 · WCPS' }),
          element('h1', { text: variant === 'operations' ? '개발자 홈' : '관리자 홈', attrs: { tabindex: '-1' } }),
          element('p', { text: `${name}님, 안녕하세요. 필요한 업무를 선택해 시작하세요.` }),
        ]),
        element('div', { className: 'landing-welcome-note' }, [
          element('strong', { text: `${LABELS[variant]} 업무 공간` }),
          element('span', { text: '업무 안내 · 주요 서비스 · 대시보드' }),
        ]),
      ]),
      ...(checkRouteAccess(dashboard, session, { preview }).allowed
        ? [
            panel('나의 대시보드', [
              link('대시보드', `${LABELS[variant]} 현황을 한눈에 확인하세요.`, dashboard.path),
            ]),
          ]
        : []),
      variant === 'admin'
        ? panel('자주 찾는 관리 업무', [
            adminMenus.length
              ? element('nav', { className: 'dashboard-shortcuts', attrs: { 'aria-label': '관리 업무 바로가기' } },
                  adminMenus.map(({ title, description, path }) =>
                    element('a', { className: 'dashboard-shortcut', attrs: { href: href(path), 'data-router-link': '' } }, [
                      element('strong', { text: title }), element('span', { text: description }),
                    ])))
              : element('div', { className: 'dashboard-widget-state', text: '접근 가능한 관리 메뉴가 없습니다.', attrs: { role: 'status' } }),
          ], { className: 'panel dashboard-panel' })
        : panel('주요 업무 바로가기', [
            menus.length
          ? element(
              'div',
              { className: 'landing-actions' },
              menus.map((route) =>
                link(route.title, '권한이 있는 업무 화면으로 이동합니다.', route.path),
              ),
            )
          : element('p', { className: 'muted', text: '현재 이용 가능한 업무 메뉴가 없습니다.' }),
          ]),
    ]),
  )
  return () => {}
}

/**
 * @description 일반 직원 홈에서 공지·결재·오늘 일정·알림을 독립 조회하고 허용된 업무를 안내한다.
 * @사용처 mount()의 personal 분기. 관리자·개발자 홈은 기존 구성을 사용한다.
 */
function mountUserHome({ container, href, preview, request, signal, session }) {
  const lifecycle = new AbortController()
  const service = createPortalService({ preview, request, signal: lifecycle.signal })
  const modal = createModal()
  const today = todayKey()
  let disposed = false
  const allowed = routes.filter((route) => route.group && !route.hidden &&
    (route.group !== 'DVP' || route.code === 'DVP_STD_REVIEW') &&
    !route.path.startsWith('/admin/') && checkRouteAccess(route, session, { preview }).allowed)
  const date = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', weekday: 'long',
  }).format(new Date())
  /** 홈의 바로가기와 목록에서 기존 라우트의 주소·표시 제목을 재사용한다. */
  function link(code, title, className = 'employee-home__link') {
    const route = allowed.find((entry) => entry.code === code)
    if (!route) return null
    return element('a', { className, text: title || route.nav?.title || route.title,
      attrs: { href: href ? href(route.path) : route.path, 'data-router-link': '' } })
  }
  /** 홈의 상태 메시지를 스크린리더가 읽을 수 있는 문단으로 만든다. */
  const message = (text) => element('p', { className: 'employee-home__empty', text,
    attrs: { role: 'status' } })
  const search = element('input', { className: 'form-control', attrs: {
    id: 'employee-menu-search', type: 'search', placeholder: '찾으시는 업무를 입력하세요', maxlength: '100',
  } })
  const results = element('nav', { className: 'employee-home__services',
    attrs: { 'aria-label': '업무 서비스 검색 결과', 'aria-live': 'polite' } })
  const favorites = element('nav', { className: 'employee-home__favorites', attrs: { 'aria-label': '내 즐겨찾기' } })
  const favoriteCodes = new Set()
  try {
    const identity = session.user?.id ?? session.user?.loginId
    const key = preview ? 'wcps:menu:preview' : `wcps:menu:${identity}`
    const saved = JSON.parse(window.sessionStorage.getItem(key) || 'null')
    if (Array.isArray(saved?.favorites)) saved.favorites.forEach((code) => favoriteCodes.add(code))
  } catch { /* 선택적 메뉴 설정을 읽지 못해도 업무 정보 조회는 계속한다. */ }
  const favoriteLinks = allowed.filter((route) => favoriteCodes.has(route.code))
    .map((route) => link(route.code))
  favorites.append(...(favoriteLinks.length ? favoriteLinks : [message('상단 ‘즐겨찾기·최근 메뉴’에서 자주 쓰는 업무를 등록해 보세요.')]))
  const shortcuts = [
    ['APR_REQ_SUB', '기안 작성', '결재'], ['MYW_ATT', '출퇴근 등록', '근태'],
    ['MYW_LEAVE', '휴가 신청', '휴가'], ['MYW_TODO_CAL', '일정 할 일', '일정'],
    ['DOC_SHR_MGT', '업무 문서함', '문서'], ['DOC_FILE_LIB', '사내 자료실', '자료'],
    ['CDV_ORG_DIR', '조직도', '조직'], ['CMN_HELP', '문의하기', '문의'],
  ].flatMap(([code, title, mark]) => {
    const anchor = link(code, '', 'employee-home__shortcut')
    if (!anchor) return []
    anchor.replaceChildren(element('span', { className: 'employee-home__shortcut-mark', text: mark,
      attrs: { 'aria-hidden': 'true' } }), element('strong', { text: title }))
    return [anchor]
  })
  const definitions = [
    ['notices', '중요 공지·새 소식', 'CMN_NOTI_VIEW', () => service.listNotices(), '등록된 공지가 없습니다.'],
    ['waiting', '내가 결재할 문서', 'APR_BOX_WAIT', () => service.listWaiting(), '결재 대기 문서가 없습니다.'],
    ['items', '오늘 일정·할 일', 'MYW_TODO_CAL', () => service.listItems(today.slice(0, 7)), '오늘 등록된 일정과 할 일이 없습니다.'],
    ['messages', '새 알림', 'CMN_MSG_BOX', () => service.listMessages({ unreadOnly: true }), '읽지 않은 알림이 없습니다.'],
  ]
  const bodies = Object.fromEntries(definitions.map(([key]) => [key,
    element('div', { attrs: { 'data-home-widget': key, 'aria-busy': 'true' } }, [message('불러오는 중입니다.')])]))
  const panels = Object.fromEntries(definitions.map(([key, title, code]) => [key,
    panel(title, [bodies[key]], { className: `panel employee-home__panel employee-home__${key}`,
      action: link(code, '전체 보기') })]))
  const refresh = actionButton('새로고침', () => void load(), {
    className: 'button button-secondary', signal: lifecycle.signal,
  })
  const updated = element('span', { className: 'employee-home__updated', attrs: { role: 'status' } })
  container.append(element('div', { className: 'portal-page employee-home' }, [
    element('header', { className: 'employee-home__welcome' }, [
      element('div', {}, [element('p', { className: 'employee-home__date', text: date }),
        element('h1', { text: '일반사용자 홈', attrs: { tabindex: '-1' } }),
        element('p', { className: 'employee-home__greeting', text: `${session.user?.name || '사용자'}님, 안녕하세요.` }),
        element('p', { text: '오늘의 소식과 챙겨야 할 업무를 확인하세요.' })]),
      element('div', { className: 'employee-home__refresh' }, [updated, refresh]),
    ]),
    ...(preview ? [message('미리보기 예시 데이터입니다. 실제 업무 내역과 다릅니다.')] : []),
    panel('자주 찾는 업무', [element('nav', { className: 'employee-home__shortcuts',
      attrs: { 'aria-label': '자주 찾는 업무' } }, shortcuts.length ? shortcuts : [message('이용 가능한 업무가 없습니다.')])],
    { action: link('MYW_DASH_MAIN', '업무 대시보드 →') }),
    element('div', { className: 'employee-home__columns' }, [
      element('div', { className: 'employee-home__column' }, [panels.notices, panels.waiting]),
      element('div', { className: 'employee-home__column' }, [panels.items, panels.messages,
        panel('내 즐겨찾기', [favorites])]),
    ]),
    panel('전체 업무 찾기', [element('label', { text: '업무 메뉴 검색', attrs: { for: 'employee-menu-search' } }), search, results]),
    modal.element,
  ]))
  /** 전체 업무 찾기에서 접근 가능한 사용자 메뉴를 검색어로 필터링한다. */
  function renderServices() {
    const keyword = search.value.trim().toLocaleLowerCase('ko-KR')
    const matches = allowed.filter((route) => `${route.nav?.title || ''} ${route.title}`.toLocaleLowerCase('ko-KR').includes(keyword))
    results.replaceChildren(...(matches.length ? matches.map((route) => link(route.code)) : [message('검색 결과가 없습니다. 다른 업무명으로 검색해 주세요.')]))
  }
  search.addEventListener('input', renderServices, { signal: lifecycle.signal })
  renderServices()
  /** 각 영역에서 최신 목록을 조회하며 실패한 영역만 다시 조회할 수 있게 한다. */
  async function load(keys = definitions.map(([key]) => key)) {
    if (disposed || refresh.disabled) return
    refresh.disabled = true
    await Promise.allSettled(definitions.filter(([key]) => keys.includes(key)).map(async ([key, , code, query, empty]) => {
      const body = bodies[key]
      body.setAttribute('aria-busy', 'true')
      body.replaceChildren(message('불러오는 중입니다.'))
      try {
        if (!allowed.some((route) => route.code === code)) {
          body.replaceChildren(message('이 정보는 업무 권한 부여 후 확인할 수 있습니다.'))
          return
        }
        let rows = await query()
        if (!Array.isArray(rows)) throw new Error('Invalid list response')
        if (disposed) return
        if (key === 'items') rows = rows.filter((row) => row.date === today && !row.done)
        if (key === 'notices') rows = [...rows].sort((a, b) => Number(b.pinned) - Number(a.pinned) || String(b.createdAt).localeCompare(String(a.createdAt)))
        if (key === 'items') rows = [...rows].sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')))
        body.replaceChildren(rows.length ? element('ul', { className: 'employee-home__list' }, rows.slice(0, 5).map((row) => {
          const title = key === 'notices' ? actionButton(row.title, () => modal.open('공지사항', element('article', {}, [
            element('h3', { text: row.title }), element('p', { text: `${row.author || ''} · ${row.createdAt || ''}` }),
            element('p', { className: 'portal-body', text: row.body || '' }),
          ])), { className: 'employee-home__title', signal: lifecycle.signal }) : link(code, row.title, 'employee-home__title')
          return element('li', {}, [
            element('span', { className: 'employee-home__tag', text: key === 'items' ? row.time || (row.kind === 'TODO' ? '할 일' : '종일') : key === 'notices' ? row.pinned ? '중요' : row.category || '공지' : key === 'waiting' ? row.urgent ? '긴급' : '결재' : '알림' }),
            element('div', { className: 'employee-home__row' }, [title,
              element('span', { className: 'employee-home__meta', text: key === 'items' ? row.memo || '' : key === 'waiting' ? [row.drafterName, row.createdAt || row.arrivedAt].filter(Boolean).join(' · ') : row.createdAt || row.at || '' })]),
          ])
        })) : message(empty))
      } catch (error) {
        if (disposed) return
        body.replaceChildren(message(error?.message === NOT_CONNECTED ? '서비스 연결을 준비하고 있습니다.' : '정보를 불러오지 못했습니다. 다시 조회해 주세요.'))
        body.append(actionButton('다시 조회', () => void load([key]), { className: 'button button-secondary', signal: lifecycle.signal }))
      } finally {
        if (!disposed) body.setAttribute('aria-busy', 'false')
      }
    }))
    if (!disposed) {
      refresh.disabled = false
      updated.textContent = `${new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit' }).format(new Date())} 확인`
    }
  }
  /** 화면 이동 시 진행 중인 요청과 이벤트, 열린 공지 대화상자를 정리한다. */
  function dispose() {
    disposed = true
    lifecycle.abort()
    if (modal.element.open) modal.close()
  }
  signal?.addEventListener('abort', dispose, { once: true })
  void load()
  return () => { signal?.removeEventListener('abort', dispose); dispose() }
}
