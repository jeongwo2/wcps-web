/** 시스템 모니터링 첫 영역. 기존 운영 현황 API의 관측 범위와 기준시각을 표시한다. */
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { panel } from '../../components/ui/panel.js'
import { dataGrid } from '../../components/kit/screen-kit.js'
import { mountChart } from '../../components/widgets/chart-viewer.js'
import { actionStatuses, describeOpsLoadError } from '../../features/operations/ops-status-service.js'
import { routes } from '../../config/menu-routes.js'
import { getSession } from '../../core/auth/session.js'
import { checkRouteAccess } from '../../core/auth/route-guard.js'

const labels = { NORMAL: '🟢 정상', DELAYED: '🟡 지연', DOWN: '🔴 장애', UNKNOWN: '⚪ 미연결' }
const number = (value) => value === null || value === undefined ? '미측정' : new Intl.NumberFormat('ko-KR').format(value)
const clock = (value) => String(value || '').replace('T', ' ').slice(0, 23)

/** 자동 갱신은 완료 후 예약한다. 화면 숨김·종료·모달 편집 중에는 새 요청을 보내지 않는다. */
export function mountOpsStatus({ container, preview, signal, href, service, popup, showLogs }) {
  const lifecycle = new AbortController()
  let disposed = false
  let loading = false
  let detailLoading = false
  let timer
  let chart
  let version = 0
  const button = (text, action) => actionButton(text, action, { signal: lifecycle.signal, className: 'button button-secondary' })
  const feedback = element('p', { attrs: { role: 'status', 'aria-live': 'polite' } })
  const updated = element('p', { text: '기준시각: 확인 중', attrs: { role: 'status' } })
  const interval = element('select', { className: 'form-control', attrs: { id: 'ops-refresh-interval' } },
    [['30000', '30초'], ['60000', '1분'], ['0', '수동']].map(([value, text]) => element('option', { text, attrs: { value } })))
  const refresh = button('새로고침', () => void load())
  const content = element('div', { className: 'ops-status__content', attrs: { 'aria-live': 'polite' } })
  const page = element('section', { className: 'ops-status', attrs: { 'aria-labelledby': 'monitoring-ops-title' } }, [
    element('h2', { attrs: { id: 'monitoring-ops-title' }, text: '운영 현황' }),
    element('div', { className: 'ops-status__toolbar' }, [updated,
      element('label', { text: '자동 갱신', attrs: { for: interval.id } }), interval, refresh]), feedback, content,
  ])
  container.append(page)
  const link = (code, text, query = '') => {
    const target = routes.find((item) => item.code === code)
    if (!target || !checkRouteAccess(target, getSession(), { preview }).allowed) return element('span', { text: '접근 가능한 메뉴가 없습니다.' })
    return element('a', { text, attrs: { href: href ? href(target.path + query) : target.htmlPath + query, 'data-router-link': '' } })
  }
  const open = (row) => { void popup.open(Number(row.id)) }
  async function showTodayErrors() {
    if (loading || disposed || detailLoading || popup.isOpen) return
    detailLoading = true
    try {
      const rows = await service.errors()
      if (disposed) return
      if (rows.length) open(rows[0])
      else feedback.textContent = '금일 오류가 없습니다.'
    } catch { if (!disposed) feedback.textContent = '오류 목록을 확인하지 못했습니다. 로그 조회 메뉴에서 다시 확인해 주세요.' }
    finally { detailLoading = false }
  }
  function schedule() {
    clearTimeout(timer)
    const delay = Number(interval.value)
    if (!disposed && delay && !document.hidden) timer = setTimeout(() => { if (popup.isOpen) schedule(); else void load() }, delay)
  }
  interval.addEventListener('change', schedule, { signal: lifecycle.signal })
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(timer); else if (interval.value !== '0') void load() }, { signal: lifecycle.signal })

  async function load() {
    if (disposed || loading || popup.isOpen) return
    loading = true
    const current = ++version
    clearTimeout(timer)
    refresh.disabled = true
    chart?.dispose(); chart = undefined
    content.setAttribute('aria-busy', 'true')
    content.replaceChildren(element('p', { text: '운영 정보를 조회하고 있습니다.' }))
    updated.textContent = '기준시각: 갱신 중 · 이전 수치는 숨겼습니다.'
    feedback.textContent = ''
    try {
      const data = await service.snapshot()
      if (disposed || current !== version) return
      updated.textContent = `기준시각: ${clock(data.generatedAt)}${preview ? ' · 미리보기' : ' · 한국 표준시'}`
      const systems = element('div', { className: 'ops-status__systems', attrs: { 'aria-label': '핵심 서비스 상태' } }, data.services.map((item) =>
        element('section', { className: 'ops-status__system' }, [element('strong', { text: `${labels[item.status] || labels.UNKNOWN} · ${item.name}` }), element('p', { text: item.description })])))
      const kpi = data.kpi
      const kpis = element('div', { className: 'ops-status__kpis' }, [
        ['현재 동시 접속자', `${number(kpi.concurrentUsers)}${kpi.concurrentUsers === null || kpi.concurrentUsers === undefined ? '' : '명'}`, '실시간 세션 관측원 미연결', null],
        ['금일 누적 로그인', `${number(kpi.loginCount)}건`, kpi.loginCount ? `성공률 ${(100 * kpi.loginSuccess / kpi.loginCount).toFixed(1)}%` : '금일 로그인 기록 없음', null],
        ['금일 애플리케이션 오류', `${number(kpi.errors)}건`, `미조치 ${number(kpi.openErrors)}건 · 오류 건수 클릭 시 금일 최신 오류 상세`, showTodayErrors],
        ['금일 알림 발송 실패', `${number(kpi.notificationFailures)}건`, '발송이력에서 재시도 대상 확인', null],
      ].map(([title, value, hint, action]) => element('section', { className: 'ops-status__kpi' }, [
        element('h3', { text: title }), action ? button(value, () => void action()) : element('strong', { text: value }),
        element('p', { text: hint }), ...(title.includes('알림') && (preview || getSession().permissions.includes('CSM_MSG_HIST'))
          ? [link('CSM_MSG_TPL', '발송 이력 바로가기 →', '?tab=history')] : []),
      ])))
      const canvas = element('canvas', { attrs: { role: 'img', 'aria-label': '금일 시간대별 성공 접속자와 오류 건수 추이' } })
      const trend = panel('시간대별 접속 및 오류 추이', [element('p', { text: '시간대별 성공 로그인 사용자(중복 제거) · 현재 동시 접속자와 다릅니다.' }),
        element('div', { className: 'ops-status__chart' }, [canvas]),
        element('details', {}, [element('summary', { text: '추이 데이터 표 보기' }), dataGrid([
          { title: '시각', render: (row) => `${row.hour}시` }, { title: '접속자', render: (row) => row.visitors }, { title: '오류', render: (row) => row.errors },
        ], data.hourly, { caption: '시간대별 관제 지표' })])])
      const errors = panel('최근 미조치 오류 내역', [dataGrid([
        { title: '발생 시각', render: (row) => clock(row.occurredAt) },
        { title: '오류 · Trace ID', render: (row) => button(`${row.errorCode || '오류'} · ${row.traceId || '추적 ID 없음'}`, () => open(row)) },
        { title: '조치 상태', render: (row) => actionStatuses[row.status] || '미조치' },
      ], data.recentErrors, { caption: '최근 미조치 오류', emptyText: '미조치 오류가 없습니다.' }), button('오류 로그 더보기', showLogs)])
      content.replaceChildren(systems, kpis, element('div', { className: 'ops-status__columns' }, [trend, errors]),
        panel('알림 채널별 발송 및 배치 실행 현황 · 금일', [dataGrid([
          { title: '알림 채널', render: (row) => ({ EMAIL: '이메일', SMS: 'SMS', PUSH: '웹·푸시' })[row.channel] || row.channel },
          { title: '총 요청', render: (row) => row.total }, { title: '성공', render: (row) => row.success },
          { title: '실패', render: (row) => row.failed }, { title: '대기', render: (row) => row.pending },
        ], data.channels, { caption: '금일 알림 발송 현황', emptyText: '금일 발송 요청이 없습니다.' }), dataGrid([
          { title: '배치 작업', render: (row) => row.name }, { title: '최근 실행', render: (row) => clock(row.lastRunAt) },
          { title: '최근 처리 상태', render: (row) => ({ SUCCESS: '🟢 완료', FAIL: '🔴 실패', NONE: '미실행' })[row.status] || row.status },
        ], data.batches, { caption: '금일 배치 최근 실행 상태', emptyText: '금일 실행된 배치가 없습니다.' }),
        element('p', { text: '배치는 작업별 최근 실행 상태입니다. 전체 실행 건수·평균 소요시간은 별도 실행 이력을 확인하세요.' }), link('OAM_BATCH_MGT', '배치 운영 →')]))
      try {
        const mounted = await mountChart(canvas, { type: 'bar', data: { labels: data.hourly.map((row) => `${row.hour}시`), datasets: [
          { type: 'line', label: '접속자(명)', data: data.hourly.map((row) => row.visitors), yAxisID: 'users' },
          { label: '오류(건)', data: data.hourly.map((row) => row.errors), yAxisID: 'errors' },
        ] }, options: { responsive: true, maintainAspectRatio: false, scales: { users: { type: 'linear', beginAtZero: true, position: 'left' }, errors: { type: 'linear', beginAtZero: true, position: 'right', ticks: { precision: 0 } } } } })
        if (disposed || current !== version) mounted.dispose(); else chart = mounted
      } catch { if (!disposed) feedback.textContent = '차트를 표시하지 못했습니다. 추이 데이터 표에서 같은 값을 확인할 수 있습니다.' }
    } catch (error) {
      if (!disposed && current === version) {
        // 원인(권한·연결·시간 초과·서버 오류·응답 형식)별 안내 + 문의용 오류 코드. 텍스트는 textContent 로만 출력한다.
        const { message, detail } = describeOpsLoadError(error)
        content.replaceChildren(element('div', { attrs: { role: 'alert' } }, [
          element('p', { text: `운영 현황을 조회하지 못했습니다. ${message}` }),
          ...(detail ? [element('p', { className: 'ops-status__error-code', text: `오류 코드: ${detail}` })] : []),
        ]))
        updated.textContent = '기준시각: 최신 정보 확인 불가'
      }
    } finally {
      if (!disposed && current === version) { loading = false; refresh.disabled = false; content.setAttribute('aria-busy', 'false'); schedule() }
    }
  }
  function dispose() {
    if (disposed) return
    disposed = true
    signal?.removeEventListener('abort', dispose)
    version += 1
    clearTimeout(timer)
    lifecycle.abort()
    chart?.dispose()
  }
  signal?.addEventListener('abort', dispose, { once: true })
  if (signal?.aborted) dispose(); else void load()
  return { refresh: load, dispose }
}
