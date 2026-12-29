/**
 * @fileName dashboard-screen.js
 * @description 관리자·개발자 대시보드의 운영 집계와 권한별 바로가기를 표시한다.
 * @see 관리자 홈
 * @중요기능 역할별 서버 집계, 조회 실패 재시도, 권한별 바로가기와 미리보기 통계 분리
 * @dependencies ../../common/dom.js, ../../components/form/button.js, ../../components/ui/panel.js
 *               ../../components/list/simple-table.js, ../../config/menu-routes.js
 *               ../../core/auth/route-guard.js, ../../core/auth/session.js, ../../features/portal/dashboard-api.js
 * @연계API dashboard/admin, dashboard/developer, admin/dashboard (dashboard-api.js 경유)
 * @history 2026.11.14 대시보드 데이터 표시 주석 정리
 * @history 2026.11.18 홈 하위 관리자·운영자 대시보드와 기존 랜딩 표현 구분
 */
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { panel as createPanel } from '../../components/ui/panel.js'
import { simpleTable } from '../../components/list/simple-table.js'
import { routes } from '../../config/menu-routes.js'
import { checkRouteAccess } from '../../core/auth/route-guard.js'
import { getSession } from '../../core/auth/session.js'
import { loadDashboard, loadRoleMetrics } from '../../features/portal/dashboard-api.js'

const numberFormat = new Intl.NumberFormat('ko-KR')
const dateTimeFormat = new Intl.DateTimeFormat('ko-KR', {
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})
const summaryCards = Object.freeze([
  ['total_users', '전체 사용자', '등록된 사용자 계정', 'UAM_USER_MGT'],
  ['active_users', '활성 사용자', '현재 사용 중인 계정', 'UAM_USER_MGT'],
  ['locked_users', '계정 잠금', '확인이 필요한 계정', 'UAM_USER_MGT'],
  ['today_unique_users', '오늘 접속자', '중복을 제외한 접속자', 'OAM_LOG_LGN'],
])
const developerCards = Object.freeze([
  ['todayErrors', '오늘 발생한 오류', '오늘 기록된 오류', 'OAM_ERR_LOG', '건'],
  ['openErrors', '조치 중인 오류', '미처리 또는 조치 진행 중', 'OAM_ERR_LOG', '건'],
  ['failedBatches', '실패한 배치', '최근 실행 결과 기준', 'OAM_BATCH_MGT', '건'],
  ['integration', '외부 연계 이력', '연계 현황', 'OAM_LOG_IF', '건'],
])
const quickMenus = Object.freeze([
  ['UAM_USER_MGT', '사용자 관리', '계정과 사용 상태 관리'],
  ['UOM_EMP_MGT', '사원 관리', '사원 및 인사정보 관리'],
  ['AMM_ROLE_MGT', '권한 역할 관리', '역할과 메뉴 권한 관리'],
  ['CIM_CODE_MGT', '공통코드 관리', '공통 기준정보 관리'],
  ['CSM_NOTI_MGT', '공지사항 관리', '공지 등록과 게시 관리'],
  ['OAM_LOG_LGN', '사용자 접속 이력', '로그인 내역 확인'],
])
const landingActions = Object.freeze([
  ['OAM_LOG_LGN', '접속 이력 확인', '사용자의 로그인 및 접속 기록을 확인합니다.'],
  ['OAM_ERR_LOG', '시스템 오류 확인', '발생한 오류와 조치 상태를 살펴봅니다.'],
  ['CSM_NOTI_MGT', '공지사항 운영', '사용자에게 전달할 공지사항을 관리합니다.'],
])

const operationsMenus = Object.freeze([
  ['AMM_PROG_MGT', '프로그램 관리', '화면과 호출 API 관리'],
  ['AMM_MENU_TREE', '메뉴 관리', '메뉴 구성과 노출 관리'],
  ['OAM_ERR_LOG', '시스템 모니터링', '시스템 오류와 조치 상태 확인'],
  ['OAM_BATCH_MGT', '배치스케줄 관리', '배치 실행 주기와 결과 확인'],
  ['CIM_SYS_MGT', '시스템 관리', '시스템 기준과 환경설정 확인'],
  ['OAM_LOG_LGN', '사용자 접속 이력', '접속 결과 확인'],
])

/**
 * @description 메뉴 정의 중 현재 세션에서 접근할 수 있는 업무만 고른다.
 * @사용처 같은 파일의 availableDashboardMenus(), availableOperationsMenus(), availableLandingActions().
 */
function allowedMenus(definitions, session, preview) {
  return definitions.flatMap(([code, title, description]) => {
    const route = routes.find((entry) => entry.code === code)
    return route && checkRouteAccess(route, session, { preview }).allowed
      ? [{ code, title, description, path: route.path }]
      : []
  })
}

/**
 * @description 현재 사용자에게 표시할 관리자 업무 바로가기를 고른다.
 * @사용처 같은 파일의 mount().
 */
export function availableDashboardMenus(session, preview = false) {
  return allowedMenus(quickMenus, session, preview)
}

/**
 * @description 현재 사용자에게 표시할 운영 업무 바로가기를 고른다.
 * @사용처 같은 파일의 mount().
 */
export function availableOperationsMenus(session, preview = false) {
  return allowedMenus(operationsMenus, session, preview)
}

/**
 * @description 현재 사용자에게 표시할 홈의 주요 업무 동작을 고른다.
 * @사용처 같은 파일의 mount().
 */
export function availableLandingActions(session, preview = false) {
  return allowedMenus(landingActions, session, preview)
}

/**
 * @description 화면 제목·본문·동작을 공통 패널 요소로 구성한다.
 * @사용처 같은 파일의 mount(), render(), loadLiveMetrics().
 */
function panel(title, children, action) {
  return createPanel(title, children, { action, className: 'panel dashboard-panel' })
}

/**
 * @description 배포 경로 변환을 적용한 업무 화면 이동 링크를 만든다.
 * @사용처 같은 파일의 이벤트·목록 콜백, linkTo().
 */
function routeLink(text, path, href, className = 'text-button text-button-link') {
  return element('a', {
    className,
    text,
    attrs: { href: href(path), 'data-router-link': '' },
  })
}

/**
 * @description 대시보드 영역의 빈 결과·조회 실패 상태를 안내 요소로 만든다.
 * @사용처 같은 파일의 trendChart(), systemUsage(), recentLoginTable().
 */
function stateMessage(text, isError = false) {
  return element('div', {
    className: `dashboard-widget-state${isError ? ' is-error' : ''}`,
    text,
    attrs: { role: isError ? 'alert' : 'status' },
  })
}

/**
 * @description 서버 집계값을 표시 가능한 숫자인지 검사해 화면 표시값으로 정리한다.
 * @사용처 같은 파일의 이벤트·목록 콜백.
 */
function safeNumber(value) {
  const number = Number(value)
  return Number.isFinite(number) && number >= 0 ? number : 0
}

// [경고] IP 일부를 화면에서 가린다. 서버의 개인정보 마스킹·접근 통제를 대체하지 않는다.
function maskIp(value) {
  const ip = String(value || '')
  if (ip.includes(':')) return `${ip.split(':').slice(0, 3).join(':')}:****`
  const parts = ip.split('.')
  return parts.length === 4 ? `${parts[0]}.${parts[1]}.***.***` : '***'
}

/**
 * @description 일시를 화면에 표시할 날짜·시간 문자열로 변환한다.
 * @사용처 같은 파일의 이벤트·목록 콜백, render().
 */
function formatDateTime(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '-' : dateTimeFormat.format(date)
}

/**
 * @description 서버 요약 집계값과 관련 화면 링크를 통계 카드로 만든다.
 * @사용처 같은 파일의 render(), loadLiveMetrics().
 */
function statCards(summary, linkTo, cards = summaryCards) {
  return element(
    'div',
    { className: 'card-grid dashboard-stats' },
    cards.map(([key, label, description, code, unit = '명']) => {
      const available = summary?.[key] !== null && summary?.[key] !== undefined &&
        Number.isFinite(Number(summary[key])) && Number(summary[key]) >= 0
      const value = available ? safeNumber(summary[key]) : null
      const card = linkTo('', code, 'panel dashboard-stat dashboard-stat-link') ||
        element('section', { className: 'panel dashboard-stat' })
      if (key === 'locked_users' && value > 0) card.classList.add('is-attention')
      card.setAttribute('aria-label', `${label} ${available ? `${value}${unit}` : '집계 준비 중'}${card.tagName === 'A' ? ', 관리 화면으로 이동' : ''}`)
      card.append(
        element('h2', { text: label }),
        element('p', {
          className: 'dashboard-stat-value',
          text: available ? `${numberFormat.format(value)}${unit}` : '—',
        }),
        element('p', { className: 'muted dashboard-stat-description', text: available ? description : '집계 연동 준비 중' }),
      )
      return card
    }),
  )
}

/**
 * @description 대시보드 추이 목록을 날짜·값 기준의 시각화 요소로 만든다.
 * @사용처 같은 파일의 render().
 */
function trendChart(items) {
  if (!Array.isArray(items) || !items.length) return stateMessage('표시할 데이터가 없습니다.')
  const values = items.map((item) => safeNumber(item.unique_users))
  const max = Math.max(...values, 1)
  const width = 600
  const height = 170
  const step = items.length > 1 ? width / (items.length - 1) : width / 2
  const points = values.map((value, index) => {
    const x = items.length > 1 ? index * step : step
    return `${x},${height - (value / max) * (height - 20)}`
  })
  const chart = element('div', {
    className: 'dashboard-trend',
    attrs: {
      role: 'img',
      'aria-label': `접속자 추이: ${items.map((item, index) => `${item.date} ${values[index]}명`).join(', ')}`,
    },
  })
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`)
  svg.setAttribute('preserveAspectRatio', 'none')
  svg.setAttribute('aria-hidden', 'true')
  const line = document.createElementNS(ns, 'polyline')
  line.setAttribute('points', points.join(' '))
  line.setAttribute('class', 'dashboard-trend-line')
  svg.append(line)
  chart.append(svg)
  const labels = [items[0], items[Math.floor((items.length - 1) / 2)], items.at(-1)]
  return element('div', {}, [
    chart,
    element(
      'div',
      { className: 'dashboard-chart-labels', attrs: { 'aria-hidden': 'true' } },
      labels.map((item) => element('span', { text: String(item.date).slice(5).replace('-', '.') })),
    ),
  ])
}

/**
 * @description 시스템별 이용 건수와 비중을 대시보드 표시 요소로 만든다.
 * @사용처 같은 파일의 render().
 */
function systemUsage(items) {
  if (!Array.isArray(items) || !items.length) return stateMessage('표시할 데이터가 없습니다.')
  const total = items.reduce((sum, item) => sum + safeNumber(item.user_count), 0)
  if (!total) return stateMessage('표시할 데이터가 없습니다.')
  const colors = ['var(--color-brand)', '#5d8dcc', '#91add4', '#cbd9ed']
  let offset = 0
  const stops = items.map((item, index) => {
    const start = offset
    offset += (safeNumber(item.user_count) / total) * 100
    return `${colors[index % colors.length]} ${start}% ${offset}%`
  })
  const donut = element(
    'div',
    {
      className: 'dashboard-donut',
      attrs: {
        role: 'img',
        'aria-label': items
          .map((item) => `${item.system_name || item.system_code || '기타'} ${item.user_count}명`)
          .join(', '),
      },
    },
    [element('span', { text: `${numberFormat.format(total)}명` })],
  )
  donut.style.background = `conic-gradient(${stops.join(', ')})`
  const legend = element(
    'ul',
    { className: 'dashboard-legend' },
    items.map((item, index) =>
      element('li', {}, [
        element('span', {
          className: 'dashboard-legend-color',
          attrs: {
            'aria-hidden': 'true',
            style: `background:${colors[index % colors.length]}`,
          },
        }),
        element('span', {
          text: `${item.system_name || item.system_code || '기타'} ${Math.round((safeNumber(item.user_count) / total) * 100)}%`,
        }),
      ]),
    ),
  )
  return element('div', { className: 'dashboard-usage' }, [donut, legend])
}

/**
 * @description 최근 접속 데이터의 시간·사용자·결과를 표로 만든다.
 * @사용처 같은 파일의 render().
 */
function recentLoginTable(items) {
  if (!Array.isArray(items) || !items.length) return stateMessage('표시할 데이터가 없습니다.')
  const rows = items.map((item) => [
    item.user_name ? `${item.user_name} (${item.user_id || '-'})` : item.user_id || '-',
    formatDateTime(item.logged_at),
    maskIp(item.ip_address),
    item.result === 'SUCCESS' ? '성공' : '실패',
  ])
  return simpleTable(['사용자', '접속시간', 'IP 주소', '결과'], rows, {
    caption: '최근 사용자 접속 이력',
  })
}

/**
 * @description 중요 공지의 제목·날짜·이동 동작을 대시보드 목록으로 만든다.
 * @사용처 같은 파일의 render().
 */
function noticeList(items) {
  if (!Array.isArray(items) || !items.length) return stateMessage('표시할 데이터가 없습니다.')
  return element(
    'ul',
    { className: 'simple-list simple-list-divided dashboard-notices' },
    items.map((item) =>
      element('li', {}, [
        element('span', { className: 'dashboard-notice-category', text: item.category || '공지' }),
        element('span', { text: item.title || '-' }),
        ...(item.is_important
          ? [element('span', { className: 'status-badge is-important', text: '중요' })]
          : []),
      ]),
    ),
  )
}

/**
 * @description 접근 가능한 업무 메뉴를 바로가기 링크 목록으로 만든다.
 * @사용처 같은 파일의 mount().
 */
function shortcuts(menus, href) {
  if (!menus.length) return stateMessage('접근 가능한 관리 메뉴가 없습니다.')
  return element('nav', { className: 'dashboard-shortcuts', attrs: { 'aria-label': '관리 업무 바로가기' } },
    menus.map(({ title, description, path }) => {
      const link = routeLink('', path, href, 'dashboard-shortcut')
      link.append(element('strong', { text: title }), element('span', { text: description }))
      return link
    }))
}

/**
 * @description 운영 업무의 설명과 화면 이동 동작을 카드로 만든다.
 * @사용처 같은 파일의 mount().
 */
function operatingActions(actions, href) {
  if (!actions.length) return stateMessage('접근 가능한 운영 업무가 없습니다.')
  return element('div', { className: 'landing-actions' }, actions.map(({ title, description, path }) => {
    const link = routeLink('', path, href, 'landing-action')
    link.append(
      element('strong', { text: title }),
      element('span', { text: description }),
      element('span', { className: 'landing-action-more', text: '업무 바로가기 →' }),
    )
    return link
  }))
}

/**
 * @description 즐겨찾기 중 현재 접근 가능한 화면의 링크를 만든다.
 * @사용처 같은 파일의 render().
 */
function favorites(items, session, preview, href) {
  const links = Array.isArray(items) ? items.flatMap((item) => {
    const route = routes.find((entry) => entry.code === item.menu_code ||
      entry.path === item.path || entry.aliases?.includes(item.path))
    if (!route || !checkRouteAccess(route, session, { preview }).allowed) return []
    return [routeLink(item.title || route.title, route.path, href, 'dashboard-favorite')]
  }) : []
  return links.length
    ? element('nav', { className: 'dashboard-favorites', attrs: { 'aria-label': '즐겨찾기 메뉴' } }, links)
    : stateMessage('등록된 즐겨찾기가 없습니다.')
}

/**
 * @description 화면 DOM과 이벤트·조회 흐름을 연결하고 종료 시 사용할 정리 함수를 제공한다.
 * @사용처 core/router/router.js의 page.mount() 및 이 화면을 재사용하는 호출부.
 */
export function mount({ container, request, preview, href, signal, route, variant = 'admin' }) {
  const dashboardView = route?.code === 'DASHBOARD'
  const dashboardTitle = variant === 'operations' ? '개발자 대시보드' : '관리자 대시보드'
  let period = '7d'
  let generation = 0
  const session = getSession()
  const menus = variant === 'operations' ? availableOperationsMenus(session, preview) : availableDashboardMenus(session, preview)
  const actions = availableLandingActions(session, preview)
  /**
   * @description 화면 코드에 대응하는 라우트의 접근 여부를 확인해 이동 링크를 만든다.
   * @사용처 같은 파일의 render().
   */
  const linkTo = (text, code, className) => {
    const route = routes.find((entry) => entry.code === code)
    return route && checkRouteAccess(route, session, { preview }).allowed
      ? routeLink(text, route.path, href, className)
      : null
  }
  const date = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: 'long', day: 'numeric', weekday: 'long',
  }).format(new Date())
  const name = typeof session.user?.name === 'string' ? session.user.name.trim() : ''
  const body = element('div', { className: 'dashboard-body', attrs: { 'aria-live': 'polite' } })
  const liveBody = element('div', { className: 'dashboard-live', attrs: { 'aria-live': 'polite' } })
  const feedback = element('p', { className: 'dashboard-feedback', attrs: { role: 'status' } })
  const updatedAt = element('span', { className: 'dashboard-updated', text: '최종 갱신: -' })
  const periodSelect = element(
    'select',
    {
      className: 'form-control',
      attrs: { id: 'dashboard-period', 'aria-label': '접속 추이 기간' },
    },
    [
      element('option', { text: '최근 7일', attrs: { value: '7d' } }),
      element('option', { text: '최근 30일', attrs: { value: '30d' } }),
      element('option', { text: '최근 90일', attrs: { value: '90d' } }),
    ],
  )
  const refreshButton = actionButton('새로고침', () => load(), {
    signal,
    className: 'button button-secondary',
    attrs: { 'aria-label': '현재 기간 대시보드 새로고침' },
  })

  container.append(
    element('div', { className: dashboardView ? 'dashboard dashboard--overview' : 'dashboard' }, [
      element('div', { className: 'dashboard-heading' }, [
        element('div', {}, [
          element('p', { className: 'dashboard-eyebrow', text: date }),
          element('h1', { text: dashboardView ? dashboardTitle : name ? `안녕하세요, ${name}님` : '안녕하세요, 운영 담당자님', attrs: { tabindex: '-1' } }),
          element('p', {
            className: 'muted',
            text: '웹 공통 플랫폼 운영에 필요한 업무를 이곳에서 편리하게 시작하세요.',
          }),
        ]),
        element('div', { className: 'landing-welcome-note' }, [
          element('strong', { text: '오늘의 운영 업무' }),
          element('span', { text: '계정 · 조직 · 권한 · 시스템' }),
        ]),
      ]),
      element('div', { className: 'dashboard-body' }, dashboardView ? [
        ...(preview && variant === 'admin' ? [element('div', { className: 'dashboard-status' }, [element('p', { className: 'dashboard-sample', text: '미리보기 예시 데이터입니다. 실제 운영 현황이 아닙니다.' }),
          element('div', { className: 'dashboard-controls' }, [updatedAt,
            element('label', { text: '조회 기간', attrs: { for: 'dashboard-period' } }), periodSelect, refreshButton]), feedback]), body,
        ] : preview
          ? [panel('업무 현황', [stateMessage('개발자 현황은 운영 환경에서 확인할 수 있습니다.')])]
          : [liveBody]),
        panel(variant === 'operations' ? '운영 업무 바로가기' : '관리 업무 바로가기', [shortcuts(menus, href)]),
        panel('운영 업무 살펴보기', [operatingActions(actions, href)]),
      ] : [
        panel('자주 찾는 관리 업무', [shortcuts(menus, href)]),
        panel('운영 업무 살펴보기', [operatingActions(actions, href)]),
        ...(preview ? [element('details', { className: 'panel landing-preview' }, [
          element('summary', { text: '운영 현황 예시 보기' }),
          element('p', { className: 'dashboard-sample', text: '미리보기 예시 데이터입니다. 실제 운영 현황이 아닙니다.' }),
          element('div', { className: 'dashboard-controls' }, [
            updatedAt,
            element('label', { text: '조회 기간', attrs: { for: 'dashboard-period' } }),
            periodSelect,
            refreshButton,
          ]),
          feedback,
          body,
        ])] : []),
      ]),
    ]),
  )

  /**
   * @description 데이터 조회 중임을 표시하고 이전 결과와 안내를 정리한다.
   * @사용처 같은 파일의 load().
   */
  function showLoading() {
    feedback.textContent = '대시보드 데이터를 불러오는 중입니다.'
    refreshButton.disabled = true
    periodSelect.disabled = true
    body.setAttribute('aria-busy', 'true')
    body.replaceChildren(
      element(
        'div',
        { className: 'card-grid dashboard-stats' },
        summaryCards.map(([, label]) =>
          element('section', { className: 'panel dashboard-skeleton' }, [
            element('span', { className: 'sr-only', text: `${label} 불러오는 중` }),
          ]),
        ),
      ),
    )
  }

  /**
   * @description 현재 상태를 기준으로 화면 표시와 선택·작업 상태를 갱신한다.
   * @사용처 같은 파일의 load().
   */
  function render(data) {
    body.replaceChildren(
      statCards(data?.summary, linkTo),
      element('div', { className: 'dashboard-columns dashboard-columns-wide' }, [
        panel(
          '최근 접속 이력',
          [recentLoginTable(data?.recent_logins)],
          linkTo('전체 보기 →', 'OAM_LOG_LGN'),
        ),
        panel(
          '시스템 공지',
          [noticeList(data?.notices)],
          linkTo('공지 관리 →', 'CSM_NOTI_MGT'),
        ),
      ]),
      panel('즐겨찾기', [favorites(data?.favorites, session, preview, href)]),
      element('div', { className: 'dashboard-columns' }, [
        panel(`접속 추이 · ${period === '7d' ? '7일' : period === '30d' ? '30일' : '90일'}`, [
          trendChart(data?.login_trend),
        ]),
        panel('시스템별 사용 현황', [systemUsage(data?.system_users)]),
      ]),
    )
    updatedAt.textContent = `최종 갱신: ${formatDateTime(data?.generated_at)}`
  }

  /**
   * @description 현재 조회 조건으로 데이터를 읽고 목록·상세·오류 상태를 갱신한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, mount().
   */
  async function load() {
    const current = ++generation
    showLoading()
    try {
      const data = await loadDashboard({ request, preview, period, signal })
      if (signal.aborted || current !== generation) return
      render(data)
      feedback.textContent = ''
    } catch (error) {
      if (signal.aborted || current !== generation) return
      body.replaceChildren(
        element('section', { className: 'panel dashboard-load-error' }, [
          stateMessage(error.message || '대시보드 데이터를 조회하지 못했습니다.', true),
          actionButton('다시 시도', () => load(), {
            signal,
            className: 'button button-secondary',
          }),
        ]),
      )
      feedback.textContent = '조회에 실패했습니다.'
    } finally {
      if (current === generation && !signal.aborted) {
        refreshButton.disabled = false
        periodSelect.disabled = false
        body.removeAttribute('aria-busy')
      }
    }
  }

  /**
   * @description 선택 역할의 서버 집계를 읽고 로딩·실패·재시도 상태를 표시한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, mount().
   */
  async function loadLiveMetrics() {
    liveBody.setAttribute('aria-busy', 'true')
    liveBody.replaceChildren(stateMessage('운영 현황을 불러오는 중입니다.'))
    try {
      const data = await loadRoleMetrics({ request, variant, signal })
      if (signal.aborted) return
      const summary = variant === 'admin' ? {
        total_users: data.totalUsers,
        active_users: data.activeUsers,
        locked_users: data.lockedUsers,
        today_unique_users: data.todayUniqueUsers,
      } : data
      liveBody.replaceChildren(statCards(summary, linkTo, variant === 'admin' ? summaryCards : developerCards))
    } catch {
      if (signal.aborted) return
      liveBody.replaceChildren(panel('업무 현황', [
        stateMessage('운영 현황을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.', true),
        actionButton('다시 시도', () => { void loadLiveMetrics() }, { signal, className: 'button button-secondary' }),
      ]))
    } finally {
      if (!signal.aborted) liveBody.removeAttribute('aria-busy')
    }
  }

  periodSelect.addEventListener(
    'change',
    () => {
      period = periodSelect.value
      load()
    },
    { signal },
  )
  if (preview && variant === 'admin') {
    load()
  } else if (dashboardView && !preview) {
    void loadLiveMetrics()
  }
  return () => generation++
}

/*
 * [코드 리뷰] 권한이 있는 관리 메뉴만 홈에 표시하며 미리보기 통계는 별도로 구분한다.
 * [초보자 핵심 개념] 라우트 권한 검사는 메뉴 표시용이며 서버 인가를 대신하지 않는다.
 * DOM 텍스트는 공통 element가 textContent로 설정한다.
 */
