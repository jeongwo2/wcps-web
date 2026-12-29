/**
 * @fileName admin-home-screen.js
 * @description 관리자 홈에서 운영 지표·내 결재 대기·최근 오류·일정과 관리 메뉴를 제공한다.
 * @사용처 home-screen.js의 관리자 분기. HTTP 통신은 기존 Service와 저장소에 위임한다.
 * @history 2026.12.27 화면 배치 정리(안내 통합, 2열 재배치)
 * @history 2026.11.20 영역별 재조회가 다른 조회 완료를 기다리지 않도록 개선
 */
import { element } from '../../common/dom.js'
import { todayKey } from '../../common/date.js'
import { panel } from '../../components/ui/panel.js'
import { actionButton } from '../../components/form/button.js'
import { dataGrid } from '../../components/kit/screen-kit.js'
import { routes, navGroups } from '../../config/menu-routes.js'
import { getSession } from '../../core/auth/session.js'
import { checkRouteAccess } from '../../core/auth/route-guard.js'
import { createPortalService, NOT_CONNECTED } from '../../features/portal/portal-service.js'
import { createApiStore, formatDateTime } from '../../features/admin/api-store.js'
import { loadRoleMetrics } from '../../features/portal/dashboard-api.js'
import { dashboardSample } from './dashboard-sample-data.js'

/** 관리자 홈의 표시·독립 조회를 시작하고 화면 종료 시 요청과 이벤트를 정리한다. */
export function mount({ container, href, preview, request, signal }) {
  const lifecycle = new AbortController()
  const session = getSession()
  const today = todayKey()
  const service = createPortalService({ preview, request, signal: lifecycle.signal })
  let disposed = false
  const inFlight = new Set()
  let adminHomeRequest
  const allowed = routes.filter((route) => !route.hidden && checkRouteAccess(route, session, { preview }).allowed)
  /** 기존 라우트의 권한을 통과한 링크만 생성한다. */
  function link(code, title, className = 'admin-home__link', query = '') {
    const route = allowed.find((entry) => entry.code === code)
    return route ? element('a', { className, text: title || route.nav?.title || route.title,
      attrs: { href: href(route.path + query), 'data-router-link': '' } }) : null
  }
  /** 조회 상태와 빈 결과 안내에 공통 스타일을 적용한다. */
  const message = (text) => element('p', { className: 'admin-home__empty', text, attrs: { role: 'status' } })
  const metrics = element('div', { className: 'admin-home__metrics', attrs: { 'data-admin-widget': 'metrics' } })
  const waiting = element('div', { attrs: { 'data-admin-widget': 'waiting' } })
  const errors = element('div', { attrs: { 'data-admin-widget': 'errors' } })
  const schedule = element('div', { attrs: { 'data-admin-widget': 'schedule' } })
  const audit = element('div', { attrs: { 'data-admin-widget': 'audit' } })
  const waitingCount = element('strong', { text: '—' })
  const errorCount = element('strong', { text: '—' })
  const auditStore = preview ? null : createApiStore({
    request, signal: lifecycle.signal, path: 'operation/authority-histories',
    queryOf: () => ({}), rowOf: (row) => row,
  })
  const search = element('input', { className: 'form-control', attrs: {
    id: 'admin-home-search', type: 'search', placeholder: '사용자, 메뉴, 공통코드 등 관리 업무 검색', maxlength: '100',
  } })
  const directory = element('div', { className: 'admin-home__directory', attrs: { 'aria-live': 'polite' } })
  const updated = element('span', { className: 'admin-home__meta', attrs: { role: 'status' } })
  const periodStatus = element('p', { className: 'admin-home__meta', attrs: { role: 'status' } })
  let periodDays = 1
  let periodVersion = 0
  const periods = [[1, '오늘'], [7, '7일'], [30, '30일']].map(([days, title]) =>
    actionButton(title, () => { periodDays = days; void loadPeriod() }, {
      signal: lifecycle.signal, className: 'button button-secondary', attrs: { 'aria-pressed': String(days === periodDays) },
    }))
  const refresh = actionButton('현황 새로고침', () => {
    adminHomeRequest = undefined
    void load()
    void loadPeriod()
  }, { signal: lifecycle.signal,
    className: 'button button-secondary' })
  const quick = [
    ['UAM_USER_MGT', '사용자 관리', '계정 등록·사용 중지'], ['UOM_DEPT_MGT', '조직·부서 관리', '조직 트리·소속 관리'],
    ['AMM_ROLE_MGT', '역할·권한 관리', '역할·메뉴 접근 설정'], ['AMM_MENU_TREE', '메뉴 관리', '메뉴 트리·표시 순서'],
    ['CIM_CODE_MGT', '공통코드 관리', '전사 코드 기준 관리'], ['CSM_NOTI_MGT', '공지사항 관리', '전사·부서 소식 배포'],
  ].flatMap(([code, title, description]) => {
    const anchor = link(code, title, 'admin-home__shortcut')
    if (!anchor) return []
    anchor.replaceChildren(element('strong', { text: title }), element('span', { text: description }))
    return [anchor]
  })
  const auditTab = actionButton('주요 변경 이력', () => setAuditTab(false), { signal: lifecycle.signal, className: 'button button-secondary' })
  const errorTab = actionButton('최근 오류', () => setAuditTab(true), { signal: lifecycle.signal, className: 'button button-secondary' })
  const quickTab = actionButton('빠른 실행', () => setQuickTab(false), { signal: lifecycle.signal, className: 'button button-secondary' })
  const operationsTab = actionButton('운영 업무 바로가기', () => setQuickTab(true), { signal: lifecycle.signal, className: 'button button-secondary' })
  const quickPanel = element('nav', { className: 'admin-home__shortcuts', attrs: { 'aria-label': '자주 찾는 관리 업무' } }, quick.length ? quick : [message('접근 가능한 관리 업무가 없습니다.')])
  const operationsPanel = element('nav', { className: 'admin-home__operations', attrs: { 'aria-label': '운영 업무 바로가기', hidden: '' } }, [
    link('DASHBOARD', '운영 현황·통계 대시보드'), link('OAM_LOG_LGN', '접속로그 조회'),
    link('OAM_LOG_AUDIT', '감사로그 조회'), link('OAM_BATCH_MGT', '배치 실행·재처리'),
    ...(preview || session.permissions.includes('CSM_MSG_HIST')
      ? [link('CSM_MSG_TPL', '알림 발송 이력', undefined, '?tab=history')] : []),
  ].filter(Boolean))
  function setAuditTab(showErrors) {
    audit.hidden = showErrors
    errors.hidden = !showErrors
    auditTab.setAttribute('aria-pressed', String(!showErrors))
    errorTab.setAttribute('aria-pressed', String(showErrors))
  }
  function setQuickTab(showOperations) {
    quickPanel.hidden = showOperations
    operationsPanel.hidden = !showOperations
    quickTab.setAttribute('aria-pressed', String(!showOperations))
    operationsTab.setAttribute('aria-pressed', String(showOperations))
  }
  setAuditTab(false)
  setQuickTab(false)
  container.append(element('div', { className: 'portal-page admin-home' }, [
    element('header', { className: 'admin-home__welcome' }, [
      element('div', {}, [element('p', { className: 'admin-home__eyebrow', text: '기업형 통합 포털 · 관리자' }),
        element('h1', { text: '관리자 홈', attrs: { tabindex: '-1' } }),
        element('p', { text: `${session.user?.name || '운영 담당자'}님, 오늘 확인할 운영 업무를 모았습니다.` })]),
      element('div', { className: 'admin-home__tools' }, [
        element('time', { text: new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', weekday: 'long' }).format(new Date()), attrs: { datetime: today } }),
        element('div', { className: 'admin-home__tools', attrs: { role: 'group', 'aria-label': '로그인 통계 기간' } }, periods),
        updated, refresh,
      ]),
    ]),
    element('div', { className: 'admin-home__status' }, [
      ...(preview ? [message('미리보기 예시입니다. 실제 운영 지표와 오류 내역은 운영 환경에서 확인해 주세요.')] : []),
      periodStatus,
      message('연동 전: 시스템 상태(헬스체크) · 잠금 계정/권한 신청 목록 · 배치 실행 목록'),
    ]),
    metrics,
    element('div', { className: 'admin-home__columns' }, [
      panel('내 처리 대기', [waiting], { action: link('UAM_USER_MGT', '사용자 관리 →') }),
      panel('오늘 일정·할 일', [schedule], { action: link('MYW_TODO_CAL', '일정 관리 →') }),
    ]),
    element('div', { className: 'admin-home__columns' }, [
      panel('최근 주요 변경 이력 · 최근 오류', [element('div', { className: 'admin-home__tabs' }, [auditTab, errorTab]), audit, errors], { action: link('OAM_LOG_AUDIT', '전체보기 →') }),
      panel('관리자 빠른 실행 · 운영업무', [element('div', { className: 'admin-home__tabs' }, [quickTab, operationsTab]), quickPanel, operationsPanel], { action: link('OAM_BATCH_MGT', '배치 관리 →') }),
    ]),
    panel('전체 관리 업무', [element('div', { className: 'admin-home__search' }, [element('label', { text: '관리 메뉴 검색', attrs: { for: 'admin-home-search' } }), search]), directory]),
  ]))
  /** 요청한 5개 관리자 업무 영역별로 접근 가능한 메뉴를 검색해 표시한다. */
  function renderDirectory() {
    const keyword = search.value.trim().toLocaleLowerCase('ko-KR')
    const groups = navGroups.filter((group) => group.audience === 'admin').flatMap((group) => {
      const entries = allowed.filter((route) => route.nav?.group === group.code &&
        `${route.nav.title} ${route.title}`.toLocaleLowerCase('ko-KR').includes(keyword))
      if (!entries.length) return []
      return [element('nav', { className: 'admin-home__category', attrs: { 'aria-label': group.title } }, [
        element('h3', { text: group.title }), ...entries.sort((a, b) => a.nav.order - b.nav.order).map((route) => link(route.code)),
      ])]
    })
    directory.replaceChildren(...(groups.length ? groups : [message('검색 결과가 없습니다. 다른 관리 업무명으로 검색해 주세요.')]))
  }
  search.addEventListener('input', renderDirectory, { signal: lifecycle.signal })
  renderDirectory()
  async function loadPeriod() {
    const version = ++periodVersion
    periods.forEach((button, index) => button.setAttribute('aria-pressed', String([1, 7, 30][index] === periodDays)))
    if (!allowed.some((route) => route.code === 'DASHBOARD')) {
      periodStatus.textContent = '로그인 기간 통계를 조회할 권한이 없습니다.'
      return
    }
    if (preview) {
      periodStatus.textContent = '기간 선택은 로그인 통계에만 적용됩니다. 미리보기에서는 실제 통계를 조회하지 않습니다.'
      return
    }
    const days = periodDays
    periodStatus.textContent = '로그인 기간 통계를 불러오는 중입니다.'
    try {
      const response = await request(`admin/statistics?days=${days}`, { signal: lifecycle.signal })
      const logins = response?.data?.logins
      if (response?.success !== true || !Array.isArray(logins) || logins.some((row) =>
        !Number.isSafeInteger(row.success) || row.success < 0 || !Number.isSafeInteger(row.fail) || row.fail < 0)) {
        throw new Error('로그인 기간 통계 응답이 올바르지 않습니다.')
      }
      if (disposed || version !== periodVersion) return
      const success = logins.reduce((sum, row) => sum + row.success, 0)
      const fail = logins.reduce((sum, row) => sum + row.fail, 0)
      periodStatus.textContent = `최근 ${days}일 로그인: 성공 ${success.toLocaleString('ko-KR')}건 · 실패 ${fail.toLocaleString('ko-KR')}건. 기간 선택은 이 통계에만 적용됩니다.`
    } catch {
      if (!disposed && version === periodVersion) periodStatus.textContent = '로그인 기간 통계를 불러오지 못했습니다. 새로고침해 주세요.'
    }
  }
  /** 목록 항목은 업무 화면으로 연결하고 서버의 제목은 텍스트로만 표시한다. */
  function list(rows, code, titleOf, metaOf, empty) {
    return dataGrid([
      { title: '내용', render: (row) => link(code, titleOf(row), 'admin-home__row-title') || titleOf(row) },
      { title: '상세', render: metaOf },
    ], rows.slice(0, 5), { caption: code === 'APR_BOX_WAIT' ? '내 결재 대기 목록' : code === 'OAM_ERR_LOG' ? '최근 오류 목록' : '오늘 일정 목록', emptyText: empty })
  }
  async function getAdminHome() {
    if (preview) return {
      pending: { leaveRequests: 4, standardRequests: 2, inquiries: 3, failedBatches: 1 },
      todayLogins: 142,
      recentErrors: [],
    }
    if (!adminHomeRequest) {
      adminHomeRequest = request('admin/home', { signal: lifecycle.signal }).then((response) => {
        const data = response?.data
        const pending = data?.pending
        const counts = [pending?.leaveRequests, pending?.standardRequests, pending?.inquiries, pending?.failedBatches, data?.todayLogins]
        if (response?.success !== true || !Array.isArray(data?.recentErrors) ||
            counts.some((value) => !Number.isSafeInteger(value) || value < 0)) {
          throw new Error('관리자 홈 응답을 확인할 수 없습니다.')
        }
        return data
      }).catch((error) => {
        adminHomeRequest = null
        throw error
      })
    }
    return adminHomeRequest
  }
  const tasks = [
    ['metrics', metrics, 'DASHBOARD', async () => {
      const [data, homeResult] = await Promise.all([
        preview ? Promise.resolve({
          totalUsers: dashboardSample.summary.total_users, activeUsers: dashboardSample.summary.active_users,
          lockedUsers: dashboardSample.summary.locked_users, todayUniqueUsers: dashboardSample.summary.today_unique_users,
        }) : loadRoleMetrics({ request, variant: 'admin', signal: lifecycle.signal }),
        getAdminHome().catch(() => null),
      ])
      return element('div', { className: 'admin-home__metric-grid' }, [
        ['금일 접속자', data.todayUniqueUsers, 'OAM_LOG_LGN', '오늘의 고유 접속 사용자'],
        ['잠금 계정', data.lockedUsers, 'UAM_USER_MGT', '권한 신청 대기 건수 미연결'],
        ['배치 실패', homeResult?.pending.failedBatches, 'OAM_BATCH_MGT', homeResult ? '실패 배치 건수' : '배치 집계 조회 실패'],
        ['보안 · 감사 경보', null, 'OAM_LOG_AUDIT', '경보 집계 미연결'],
      ].map(([title, value, code, description]) => element('section', { className: 'admin-home__metric' }, [
        element('span', { text: title }), element('strong', { text: value === null || value === undefined ? '—' : new Intl.NumberFormat('ko-KR').format(value) }),
        element('span', { className: 'admin-home__meta', text: description }),
        ...(link(code, '상세 보기 →') ? [link(code, '상세 보기 →')] : []),
      ])))
    }],
    ['waiting', waiting, 'APR_BOX_WAIT', async () => {
      const [rows, home] = await Promise.all([service.listWaiting(), getAdminHome()])
      if (!disposed) waitingCount.textContent = `${new Intl.NumberFormat('ko-KR').format(rows.length)} 건`
      const pending = home.pending
      const counters = [
        ['휴가 신청', pending.leaveRequests], ['표준 신청', pending.standardRequests],
        ['문의', pending.inquiries], ['실패 배치', pending.failedBatches], ['오늘 로그인', home.todayLogins],
      ].map(([label, count]) => element('section', { className: 'admin-home__metric' }, [
        element('span', { text: label }), element('strong', { text: new Intl.NumberFormat('ko-KR').format(count) }),
      ]))
      return element('div', {}, [
        element('p', { className: 'admin-home__meta', text: '전체 운영 대기 건수와 내 결재함은 집계 기준이 다릅니다.' }),
        element('div', { className: 'admin-home__counters', attrs: { 'aria-label': '관리자 운영 대기 현황' } }, counters),
        element('h3', { text: '내가 결재할 문서' }),
        list(rows, 'APR_BOX_WAIT', (row) => row.title,
          (row) => `${row.urgent ? '긴급 · ' : ''}${row.drafterName || ''} · ${row.createdAt || ''}`,
          '내가 처리할 결재 문서가 없습니다.'),
      ])
    }],
    ['errors', errors, 'OAM_ERR_LOG', async () => {
      if (preview) return message('오류 목록은 운영 환경에서 조회합니다. ‘오류 관리’에서 화면 예시를 확인할 수 있습니다.')
      const home = await getAdminHome()
      if (!disposed) errorCount.textContent = `${new Intl.NumberFormat('ko-KR').format(home.recentErrors.length)} 건`
      return list(home.recentErrors, 'OAM_ERR_LOG',
        (row) => `${row.errorCode || '오류'} · ${row.status ?? '상태 미상'}`,
        (row) => `${formatDateTime(row.occurredAt)} · ${row.processStatus || '상태 미상'} · ${row.method || ''} ${row.url || ''} · ${row.traceId || ''}`,
        '최근 오류가 없습니다.')
    }],
    ['schedule', schedule, 'MYW_TODO_CAL', async () => list((await service.listItems(today.slice(0, 7)))
      .filter((row) => row.date === today && !row.done).sort((a, b) => String(a.time || '').localeCompare(String(b.time || ''))),
    'MYW_TODO_CAL', (row) => row.title, (row) => `${row.time || (row.kind === 'TODO' ? '할 일' : '종일')} · ${row.memo || ''}`, '오늘 등록된 일정과 할 일이 없습니다.')],
    ['audit', audit, 'OAM_LOG_AUDIT', async () => {
      if (preview) return message('권한 변경 이력은 운영 환경에서 조회합니다.')
      const rows = await auditStore.list()
      return dataGrid([
        { title: '일시', render: (row) => formatDateTime(row.changedAt) },
        { title: '대상 사용자', render: (row) => row.targetLoginId || '-' },
        { title: '구분', render: (row) => ({ GRANT: '부여', UPDATE_PERIOD: '기간 변경', REVOKE: '회수' }[row.actionCode] || row.actionCode || '-') },
        { title: '역할', render: (row) => row.roleName || row.roleCode || '-' },
      ], rows.slice(0, 5), { caption: '최근 권한 변경 이력', emptyText: '권한 변경 이력이 없습니다.' })
    }],
  ]
  /** 조회 실패를 영역별로 격리하고 실패한 영역만 다시 조회할 수 있게 한다. */
  async function load(keys = tasks.map(([key]) => key)) {
    if (disposed) return
    const selected = tasks.filter(([key]) => keys.includes(key) && !inFlight.has(key))
    if (!selected.length) return
    selected.forEach(([key]) => inFlight.add(key))
    if (selected.some(([key]) => key === 'waiting')) waitingCount.textContent = '—'
    if (selected.some(([key]) => key === 'errors')) errorCount.textContent = '—'
    refresh.disabled = true
    await Promise.allSettled(selected.map(async ([key, body, code, query]) => {
      body.setAttribute('aria-busy', 'true')
      body.replaceChildren(message('불러오는 중입니다.'))
      try {
        if (!allowed.some((route) => route.code === code)) {
          body.replaceChildren(message('해당 업무 권한이 있는 관리자만 확인할 수 있습니다.'))
          return
        }
        const content = await query()
        if (!disposed) body.replaceChildren(content)
      } catch (error) {
        if (disposed) return
        body.replaceChildren(message(error?.message === NOT_CONNECTED ? '서비스 연결을 준비하고 있습니다.' : '정보를 불러오지 못했습니다. 다시 조회해 주세요.'),
          actionButton('다시 조회', () => void load([key]), { className: 'button button-secondary', signal: lifecycle.signal }))
      } finally {
        inFlight.delete(key)
        if (!disposed) {
          body.setAttribute('aria-busy', 'false')
          refresh.disabled = inFlight.size > 0
        }
      }
    }))
    if (!disposed) updated.textContent = '최근 확인 ' + new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit' }).format(new Date())
  }

  /*
   * [코드 리뷰] 권한을 확인한 운영 정보와 관리 메뉴를 표시하며, 조회 실패는 영역별로 분리한다.
   * 데이터 흐름: 공통 API·포털 서비스 → 영역별 조회 → 텍스트와 권한을 확인한 링크.
   * [초보자 핵심 개념] 비동기 조회는 서로 다른 시간에 끝난다. Set은 조회 중인 영역의 중복 요청을 막는다.
   */
  /** 화면 이동 후 이전 요청이 DOM을 갱신하지 못하도록 요청과 이벤트를 종료한다. */
  function dispose() { disposed = true; periodVersion++; lifecycle.abort() }
  signal?.addEventListener('abort', dispose, { once: true })
  void load()
  void loadPeriod()
  return () => { signal?.removeEventListener('abort', dispose); dispose() }
}
