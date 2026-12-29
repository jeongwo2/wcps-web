/** OAM_STAT_USE: 기간 비교·5대 업무·보고서 중심의 관리자 통계 대시보드. */
import { element } from '../../common/dom.js'
import { todayKey } from '../../common/date.js'
import { actionButton } from '../../components/form/button.js'
import { downloadBlob } from '../../components/widgets/download.js'
import { formInput, inputControl, selectControl, wrappedFormField } from '../../components/form/form-field.js'
import { createFeedback, dataGrid, pageHeader } from '../../components/kit/screen-kit.js'
import { panel } from '../../components/ui/panel.js'
import { mountChart } from '../../components/widgets/chart-viewer.js'
import { createStatisticsService, metrics, sum, change, periodPreset, groupedDays } from '../../features/operations/stat-use-service.js'

const number = value => new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 }).format(value)
const rate = (value, total) => total ? `${(value * 100 / total).toFixed(1)}%` : '집계 없음'
const domains = [['all', '통합 요약'], ['login', '접속통계'], ['posts', '게시글'], ['approval', '전자결재'], ['attendance', '근태'], ['notification', '알림']]
const domainKeys = { login: ['visitors', 'logins', 'loginFailures'], posts: ['posts'], approval: ['submitted', 'approved'], attendance: ['attendance'], notification: ['notifications', 'delivered'] }

export function mount({ container, request, preview, signal, route }) {
  const lifecycle = new AbortController()
  const service = createStatisticsService({ request, preview, signal: lifecycle.signal })
  const feedback = createFeedback(), initial = periodPreset('recent')
  const from = formInput('date', { id: 'stats-from', value: initial.from, attrs: { required: '', max: todayKey() } })
  const to = formInput('date', { id: 'stats-to', value: initial.to, attrs: { required: '', max: todayKey() } })
  const department = selectControl('stats-department', [{ value: '', label: '전사 전체' }])
  const workdays = inputControl('checkbox', { id: 'stats-workdays', attrs: { checked: '' } })
  const content = element('div', { className: 'stats-dashboard__content', attrs: { 'aria-live': 'polite' } })
  const status = element('p', { className: 'stats-dashboard__status', attrs: { role: 'status' } })
  let disposed = false, version = 0, renderVersion = 0, report, filters, tab = 'all', exporting = false
  const charts = new Set(), columns = new Set(metrics.map(([key]) => key))
  const button = (text, action) => actionButton(text, action, { signal: lifecycle.signal, className: 'button button-secondary' })
  const excel = button('엑셀 리포트', () => void exportReport())
  const print = button('리포트 인쇄 (PDF 저장)', () => window.print())
  const analyze = button('분석 실행', () => void load())
  const grouping = selectControl('stats-grouping', [{ value: 'day', label: '일자별' }, { value: 'week', label: '주별' }, { value: 'month', label: '월별' }], { attrs: { 'aria-label': '집계 기준' } })
  const grid = element('div')
  const tabs = element('div', { className: 'stats-dashboard__tabs', attrs: { role: 'tablist', 'aria-label': '업무 영역' } })
  const tabButtons = domains.map(([key, label]) => {
    const node = button(label, () => selectTab(key))
    node.id = `stats-tab-${key}`
    node.setAttribute('role', 'tab'); node.setAttribute('aria-controls', 'stats-domain-panel')
    node.addEventListener('keydown', event => {
      const index = tabButtons.indexOf(node)
      const next = event.key === 'ArrowRight' ? (index + 1) % domains.length : event.key === 'ArrowLeft' ? (index + domains.length - 1) % domains.length : event.key === 'Home' ? 0 : event.key === 'End' ? domains.length - 1 : null
      if (next === null) return
      event.preventDefault(); selectTab(domains[next][0]); tabButtons[next].focus()
    }, { signal: lifecycle.signal })
    return node
  })
  tabs.append(...tabButtons)
  content.id = 'stats-domain-panel'; content.setAttribute('role', 'tabpanel')
  const form = element('form', { className: 'search-box stats-dashboard__search', attrs: { 'aria-label': '분석 조건' } }, [
    // [CSS 표준] 조회폼 4열 그리드의 직접 자식으로 배치: 시작일 / 종료일 / 대상 조직 / 평균 기준 / 빠른 기간(3칸) / 분석 실행(우측 끝)
    wrappedFormField('시작일', from), wrappedFormField('종료일', to),
    wrappedFormField('대상 조직 (직속)', department), wrappedFormField('평균 기준', workdays, { hint: '주말·공휴일 제외' }),
    element('div', { className: 'form-field form-field-triple', attrs: { role: 'group', 'aria-label': '기간 빠른 조회' } }, [
      element('span', { className: 'form-field-label', text: '빠른 기간' }),
      element('div', { className: 'form-radio-list' },
        [['recent', '최근 30일'], ['month', '이번달'], ['previous', '전월'], ['quarter', '이번 분기']].map(([key, label]) => button(label, () => {
          const period = periodPreset(key); from.value = period.from; to.value = period.to; void load()
        }))),
    ]),
    element('div', { className: 'search-actions' }, [analyze]),
  ])
  form.addEventListener('submit', event => { event.preventDefault(); void load() }, { signal: lifecycle.signal })
  const page = element('div', { className: 'portal-page stats-dashboard' }, [
    ...pageHeader(route, '기간별 포털 이용 및 업무 통계 분석', preview),
    element('div', { className: 'stats-dashboard__report-actions' }, [excel, print]), form, feedback.node, status, tabs, content,
  ])
  container.append(page)
  function disposeCharts() { renderVersion++; charts.forEach(chart => chart.dispose()); charts.clear() }
  function selectTab(key) {
    tab = key
    tabButtons.forEach((node, index) => { const selected = domains[index][0] === key; node.setAttribute('aria-selected', String(selected)); node.tabIndex = selected ? 0 : -1 })
    content.setAttribute('aria-labelledby', `stats-tab-${key}`)
    if (report) render()
  }
  function paragraph(text) { return element('p', { text }) }
  function total(key, previous = false) { return sum(previous ? report.previousDays : report.days, key) }
  function average() {
    const rows = report.days.filter(day => !report.workdaysOnly || day.workday)
    return rows.length ? number(sum(rows, 'visitors') / rows.length) : '집계 없음'
  }
  function comment() {
    return `${report.from} ~ ${report.to} 기간의 게시글은 ${number(total('posts'))}건(${change(total('posts'), total('posts', true))}), 결재 생성은 ${number(total('submitted'))}건(${change(total('submitted'), total('submitted', true))})입니다. 기간 내 생성 결재의 현재 승인율은 ${rate(total('approved'), total('submitted'))}, 알림 요청의 현재 발송 성공률은 ${rate(total('delivered'), total('notifications'))}입니다.`
  }
  function draw(canvas, config) {
    const current = renderVersion
    void mountChart(canvas, config).then(chart => {
      if (disposed || current !== renderVersion) chart.dispose()
      else charts.add(chart)
    }).catch(() => { if (!disposed && current === renderVersion) canvas.replaceWith(paragraph('차트를 표시하지 못했습니다. 아래 집계표에서 확인해 주세요.')) })
  }
  function renderGrid() {
    if (!report) { grid.replaceChildren(); return }
    const keys = metrics.filter(([key]) => columns.has(key) && (tab === 'all' || domainKeys[tab].includes(key)))
    const rows = [{ date: '합계 (접속자는 일별 인원 합)', ...Object.fromEntries(metrics.map(([key]) => [key, total(key)])) }, ...groupedDays(report.days, grouping.value)]
    grid.replaceChildren(dataGrid([{ title: '기준일자', render: row => row.date }, ...keys.map(([key, label]) => ({ title: label, render: row => number(row[key]) }))], rows, { caption: '기간별 상세 교차 집계표' }))
  }
  function render() {
    disposeCharts()
    const kpis = [['login', '접속 · 일평균 이용자', 'visitors', `${average()}명`], ['posts', '게시글 등록', 'posts'], ['approval', '결재 생성', 'submitted'], ['attendance', '근태 등록', 'attendance'], ['notification', '알림 요청', 'notifications']]
    const cards = element('section', { className: 'stats-dashboard__cards', attrs: { 'aria-label': '핵심 업무 지표' } }, kpis.filter(([key]) => tab === 'all' || key === tab).map(([, label, key, value]) => {
      const previous = report.previousDays.filter(day => !report.workdaysOnly || day.workday)
      const current = report.days.filter(day => !report.workdaysOnly || day.workday)
      const delta = key === 'visitors' ? (current.length && previous.length ? change(sum(current, key) / current.length, sum(previous, key) / previous.length) : '평균 비교 불가') : change(total(key), total(key, true))
      return element('section', { className: 'panel stats-dashboard__card' }, [element('h2', { text: label }), element('p', { className: 'summary-value', text: value || `${number(total(key))}건` }), paragraph(`전기 대비 ${delta}`)])
    }))
    const orgs = report.departments.filter(d => !report.departmentId || d.id === report.departmentId)
    const employees = orgs.reduce((n, d) => n + d.employees, 0), active = orgs.reduce((n, d) => n + d.active, 0)
    const progress = element('progress', { attrs: { max: String(Math.max(employees, 1)), value: String(active), 'aria-label': '기간 활성 이용률' } })
    const copy = button('보고서 문구 복사', () => {
      if (!window.navigator.clipboard?.writeText) { feedback.show('문구를 선택해 직접 복사해 주세요.', true); return }
      void window.navigator.clipboard.writeText(comment()).then(() => feedback.show('보고서 문구를 복사했습니다.')).catch(() => feedback.show('문구를 선택해 직접 복사해 주세요.', true))
    })
    const executive = panel('기간별 핵심 성과 요약', [
      element('h3', { text: '재직자 대비 기간 활성 이용률' }), progress,
      paragraph(`${rate(active, employees)} (${number(active)}/${number(employees)}명)`),
      paragraph('현재 재직·사용 중인 직원 기준, 성공 로그인 재직자 중복 제거. 계정 미발급 재직자도 분모에 포함합니다.'),
      paragraph(`전자결재 승인 ${number(total('approved'))}건 · 승인율 ${rate(total('approved'), total('submitted'))}`),
      paragraph(`근태 등록 ${number(total('attendance'))}건 · 전기 대비 ${change(total('attendance'), total('attendance', true))}`),
      paragraph(`알림 성공 ${number(total('delivered'))}건 · 성공률 ${rate(total('delivered'), total('notifications'))}`),
      element('h3', { text: '자동 분석 코멘트' }), paragraph(comment()), copy,
      paragraph('체류시간·조회 메뉴 수·결재 리드타임·게시글 열람률: 집계 원천 미수집'),
    ])
    const chartsBox = element('div', { className: 'stats-dashboard__quadrants' })
    const chartDefinitions = [
      ['login', '접속 추이 (일별 중복 제거)', 'line', report.days.map(d => d.date), [{ label: '접속자', data: report.days.map(d => d.visitors), borderColor: '#2563eb', backgroundColor: '#2563eb' }]],
      ['approval', '생성 결재의 현재 승인 현황', 'bar', ['생성', '승인'], [{ label: '결재', data: [total('submitted'), total('approved')], backgroundColor: '#16a34a' }]],
      ['posts', '게시글 등록 추이', 'bar', report.days.map(d => d.date), [{ label: '게시글', data: report.days.map(d => d.posts), backgroundColor: '#7c3aed' }]],
      ['attendance', '근태·알림 실행 현황', 'bar', ['근태', '알림 요청', '알림 성공'], [{ label: '건수', data: [total('attendance'), total('notifications'), total('delivered')], backgroundColor: '#0891b2' }]],
    ]
    const pending = []
    for (const [key, title, type, labels, datasets] of chartDefinitions) {
      if (tab !== 'all' && key !== tab && !(tab === 'notification' && key === 'attendance')) continue
      const canvas = element('canvas', { attrs: { role: 'img', 'aria-label': `${title} · 수치는 상세 집계표 참조` } })
      chartsBox.append(panel(title, [element('div', { className: 'stats-dashboard__chart' }, [canvas])]))
      pending.push([canvas, { type, data: { labels, datasets }, options: { responsive: true, maintainAspectRatio: false, animation: false, scales: { y: { beginAtZero: true } } } }])
    }
    const organization = panel('부서별 포털 활용도 (직속 재직자 기준)', orgs.map(d =>
      element('div', { className: 'stats-dashboard__organization' }, [element('strong', { text: d.name }), element('progress', { attrs: { max: String(Math.max(d.employees, 1)), value: String(d.active), 'aria-label': `${d.name} 활용도` } }), element('span', { text: `${rate(d.active, d.employees)} (${d.active}/${d.employees}명)` })])))
    const settings = element('details', { className: 'stats-dashboard__column-settings' }, [element('summary', { text: '열 설정' }), ...metrics.map(([key, label]) => {
      const checkbox = inputControl('checkbox', { attrs: columns.has(key) ? { checked: '' } : {} })
      checkbox.addEventListener('change', () => { if (checkbox.checked) columns.add(key); else columns.delete(key); renderGrid() }, { signal: lifecycle.signal })
      return wrappedFormField(label, checkbox)
    })])
    content.replaceChildren(cards, element('div', { className: 'stats-dashboard__columns' }, [executive, element('div', {}, [chartsBox, organization])]),
      panel('기간별 상세 교차 집계표', [element('div', { className: 'stats-dashboard__controls' }, [wrappedFormField('집계 기준', grouping), settings]),
        paragraph('주·월별 접속자는 일별 인원의 합입니다. 기간 활성 이용자와 다릅니다. 엑셀은 전체 열과 전기 원자료를 포함합니다.'), grid]),
      panel('집계 기준', [paragraph('총 건수는 주말·공휴일을 포함합니다. 근무일 옵션은 일평균 접속자 계산에만 적용합니다. 공휴일은 등록된 공휴일 달력 기준입니다.'),
        paragraph('결재: 기간 내 생성된 임시 저장 제외 문서의 현재 상태. 알림: 기간 내 요청 건의 현재 발송 상태. 근태: 근무일 기준 등록 건수. 조직은 현재 소속의 직속 부서 기준입니다.')]))
    renderGrid()
    pending.forEach(([canvas, config]) => draw(canvas, config))
  }
  grouping.addEventListener('change', renderGrid, { signal: lifecycle.signal })
  async function load() {
    if (disposed || exporting) return
    const current = ++version
    report = undefined; filters = undefined; disposeCharts()
    excel.disabled = true; print.disabled = true
    content.replaceChildren(); content.setAttribute('aria-busy', 'true')
    status.textContent = '통계를 불러오는 중입니다.'; feedback.show('')
    const nextFilters = { from: from.value, to: to.value, departmentId: department.value, workdaysOnly: workdays.checked }
    try {
      const data = await service.report(nextFilters)
      if (disposed || current !== version) return
      report = data; filters = nextFilters
      const selected = department.value
      department.replaceChildren(element('option', { text: '전사 전체', attrs: { value: '' } }), ...data.departments.map(d => element('option', { text: d.name, attrs: { value: String(d.id) } })))
      department.value = selected
      status.textContent = `${data.from} ~ ${data.to} 조회 결과 · 전기 ${data.previousFrom} ~ ${data.previousTo} · 기준시각 ${data.generatedAt.replace('T', ' ')} (KST)${preview ? ' · 미리보기 데이터' : ''}`
      render(); excel.disabled = false; print.disabled = false
    } catch (error) {
      if (!disposed && current === version) { status.textContent = ''; feedback.show(error.message || '통계를 조회하지 못했습니다.', true) }
    } finally { if (!disposed && current === version) content.setAttribute('aria-busy', 'false') }
  }
  async function exportReport() {
    if (!report || exporting) return
    exporting = true; excel.disabled = true
    try {
      const file = await service.export(filters, report)
      if (!disposed) { downloadBlob(file.blob, file.filename); feedback.show(preview ? '미리보기 자료를 CSV로 내려받았습니다.' : '조회 조건의 최신 원자료를 엑셀로 내려받았습니다.') }
    } catch (error) { if (!disposed) feedback.show(error.message || '다운로드하지 못했습니다.', true) }
    finally { exporting = false; if (!disposed) excel.disabled = !report }
  }
  selectTab('all'); void load()
  const dispose = () => { disposed = true; version++; disposeCharts(); lifecycle.abort() }
  signal?.addEventListener('abort', dispose, { once: true })
  return dispose
}
