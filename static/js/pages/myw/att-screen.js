/**
 * @fileName att-screen.js
 * @description 출퇴근 등록과 내 근태 현황(월별 목록·요약)을 표시한다.
 * @see 내 업무 > 근태관리 (MYW_ATT)
 * @중요기능 출근·퇴근 버튼, 오늘 상태 표시, 월별 근태 표와 지각·조퇴 요약
 * @dependencies ../../features/attendance/attendance-service.js, ../../common/dom.js, ../../components/form/button.js
 *               ../../components/form/form-field.js, ../../components/kit/screen-kit.js
 * @연계API portal/attendance/today, check-in, check-out, ?month=
 * @history 2026.12.28 중복 표시 제거, 이번 주 표는 이번 주만 표시, 퇴근 확인창, 월 조회영역 표준 적용
 * @history 2026.11.20 준비 중 화면을 실제 화면으로 교체
 * @history 2026.11.20 기본 조회 월을 한국 업무일 기준으로 보정
 */
import { attendanceStatusLabels, createAttendanceService } from '../../features/attendance/attendance-service.js'
import { todayKey } from '../../common/date.js'
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { formField, inputControl } from '../../components/form/form-field.js'
import { badge, createFeedback, dataGrid, pageHeader } from '../../components/kit/screen-kit.js'

/** 'T' 로 구분된 서버 일시에서 시:분만 꺼낸다. 값이 없으면 '-'. */
const timeText = (value) => (value ? String(value).slice(11, 16) : '-')
/** 상태 → 배지 색상. 지각·조퇴는 눈에 띄게 표시한다. */
const statusTone = (code) => (code === 'LATE' || code === 'EARLY_LEAVE' ? 'is-important' : '')
const weekdayOf = (key) => new Date(`${key}T00:00:00Z`).getUTCDay()
/** 'YYYY-MM-DD' 뒤에 요일을 붙인다. 예: 2026-12-28(월) */
const dateText = (key) => `${key}(${'일월화수목금토'[weekdayOf(key)]})`
/** 기준일이 속한 주의 월~일 날짜 키. */
const weekKeys = (today) => {
  const monday = new Date(`${today}T00:00:00Z`)
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, index) => new Date(monday.getTime() + index * 86400000).toISOString().slice(0, 10))
}

/**
 * @name mount
 * @param {Object} options - 컨테이너, 미리보기 여부, 취소 신호, 라우트, 공통 request
 * @returns {Function} 화면 종료 시 사용하는 정리 함수
 */
export function mount({ container, preview, signal, route, request }) {
  const service = createAttendanceService({ request, preview, signal })
  const feedback = createFeedback()
  let disposed = false
  let loadVersion = 0
  let registering = false
  let weekRecords = []
  let todayRecord = null

  const todayBox = element('div', { className: 'attendance-today-status', attrs: { role: 'status', 'aria-live': 'polite' } })
  const serverClock = element('time', { className: 'attendance-server-clock', attrs: { datetime: '' } })
  const workType = element('span', { className: 'attendance-work-type', text: '시차출퇴근제' })
  const todayDate = element('strong', { className: 'attendance-server-date' })
  const monthInput = inputControl('month', {
    id: 'att-month', label: '조회 월', className: 'form-control', value: todayKey().slice(0, 7), attrs: { required: '' },
  })
  const summaryBox = element('p', { className: 'attendance-month-summary', attrs: { role: 'status' } })
  const gridBox = element('div')

  /**
   * @description 오늘 상태 문구를 갱신한다. 출근·퇴근 시각과 상태 이름을 보여 준다.
   * @사용처 같은 파일의 refreshToday(), 출근·퇴근 버튼 처리.
   */
  function formatKstDate(value) {
    const date = value ? new Date(value) : new Date()
    return new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      weekday: 'short',
    }).format(date)
  }

  function updateServerClock() {
    const now = new Date()
    serverClock.textContent = new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(now)
    serverClock.dateTime = now.toISOString()
    todayDate.textContent = formatKstDate(now)
  }

  function showToday(today) {
    todayRecord = today
    const label = attendanceStatusLabels[today.statusCode] ?? today.statusCode
    const checkedIn = Boolean(today.checkInAt)
    const checkedOut = Boolean(today.checkOutAt)
    todayBox.replaceChildren(
      element('div', { className: 'attendance-punch-row' }, [
        element('span', { className: 'attendance-punch-label', text: '출근' }),
        element('strong', { text: timeText(today.checkInAt) }),
        badge(checkedIn ? label : '미등록', checkedIn ? statusTone(today.statusCode) : 'is-muted'),
      ]),
      element('div', { className: 'attendance-punch-row' }, [
        element('span', { className: 'attendance-punch-label', text: '퇴근' }),
        element('strong', { text: timeText(today.checkOutAt) }),
        element('span', { className: 'muted', text: checkedOut ? '퇴근 등록 완료' : checkedIn ? '근무 진행 중' : '출근 후 등록 가능' }),
      ]),
      element('div', { className: 'attendance-policy', text: '소정 근무 09:00~18:00 · 코어타임 10:00~15:00' }),
    )
    checkInButton.disabled = checkedIn || registering
    checkOutButton.disabled = !checkedIn || checkedOut || registering
    checkInButton.textContent = checkedIn ? `출근 완료 ${timeText(today.checkInAt)}` : '출근하기'
    checkOutButton.textContent = checkedOut ? `퇴근 완료 ${timeText(today.checkOutAt)}` : '퇴근하기'
  }

  /** 오늘 상태를 서버에서 다시 읽는다. */
  async function refreshToday() {
    try {
      const today = await service.today()
      if (!disposed) showToday(today)
    } catch (error) {
      if (!disposed && !signal?.aborted) feedback.show(error.message, true)
    }
  }

  /** 이번 주 월~금(주말은 기록이 있을 때만)을 한 줄씩 보여 준다. */
  function renderWeek() {
    const today = todayKey()
    const byDate = new Map(weekRecords.map((row) => [row.workDate, row]))
    if (todayRecord?.checkInAt) byDate.set(todayRecord.workDate, todayRecord)
    const rows = weekKeys(today)
      .filter((key) => byDate.has(key) || (weekdayOf(key) !== 0 && weekdayOf(key) !== 6))
      .map((key) => byDate.get(key) ?? { workDate: key, checkInAt: null, checkOutAt: null, statusCode: 'NONE' })
    const stateOf = (row) => {
      if (row.statusCode !== 'NONE') return badge(attendanceStatusLabels[row.statusCode] ?? row.statusCode, statusTone(row.statusCode))
      if (row.workDate > today) return '-'
      return badge(row.workDate === today ? '미등록' : '기록 없음', 'is-muted')
    }
    weeklyPanel.replaceChildren(
      element('div', { className: 'panel-heading' }, [element('h2', { text: '이번 주 출퇴근' }), element('span', { className: 'muted', text: '한국 시각 기준' })]),
      dataGrid([
        { title: '근무일', render: (row) => `${dateText(row.workDate)}${row.workDate === today ? ' 오늘' : ''}` },
        { title: '출근', render: (row) => timeText(row.checkInAt) },
        { title: '퇴근', render: (row) => timeText(row.checkOutAt) },
        { title: '휴게', render: () => '-' },
        { title: '인정근무', render: (row) => (row.workDate === today && row.checkInAt && !row.checkOutAt ? '근무 중' : '-') },
        { title: '상태', render: stateOf },
        { title: '근무지', render: () => '-' },
        { title: '관리', render: (row) => (row.statusCode === 'NONE' && row.workDate <= today
          ? actionButton('정정 요청', () => feedback.show('근태 정정 요청 화면은 준비 중입니다.', true), { signal, className: 'text-button' })
          : '-') },
      ], rows, { caption: '이번 주 출퇴근 기록', emptyText: '이번 주 근태 기록이 없습니다.' }),
    )
  }

  /** 이번 주가 두 달에 걸치면 두 달을 함께 읽어 이번 주 기록만 남긴다. */
  async function loadWeek() {
    const keys = weekKeys(todayKey())
    try {
      const months = [...new Set([keys[0].slice(0, 7), keys[6].slice(0, 7)])]
      const results = await Promise.all(months.map((month) => service.month(month)))
      if (disposed || signal?.aborted) return
      weekRecords = results.flatMap((result) => (Array.isArray(result.records) ? result.records : [])).filter((row) => keys.includes(row.workDate))
      renderWeek()
    } catch (error) {
      if (!disposed && !signal?.aborted) feedback.show(error.message, true)
    }
  }

  /**
   * @description 선택한 월의 근태 목록과 요약을 조회해 표시한다. 늦게 도착한 응답은 loadVersion 으로 버린다.
   * @사용처 같은 파일의 조회, 출근·퇴근 처리 후, mount().
   */
  async function loadMonth() {
    const current = ++loadVersion
    if (!monthInput.value) { feedback.show('조회할 월을 선택해 주세요.', true); monthInput.focus(); return }
    try {
      const result = await service.month(monthInput.value)
      if (disposed || signal?.aborted || current !== loadVersion) return
      summaryBox.textContent = `출근 ${result.workDays}일 · 지각 ${result.lateCount}회 · 조퇴 ${result.earlyLeaveCount}회`
      gridBox.replaceChildren(dataGrid([
        { title: '근무일', render: (row) => dateText(row.workDate) },
        { title: '출근', render: (row) => timeText(row.checkInAt) },
        { title: '퇴근', render: (row) => timeText(row.checkOutAt) },
        { title: '상태', render: (row) => badge(attendanceStatusLabels[row.statusCode] ?? row.statusCode, statusTone(row.statusCode)) },
      ], result.records, { caption: `${monthInput.value} 근태 현황`, emptyText: '해당 월의 근태 기록이 없습니다.' }))
    } catch (error) {
      if (!disposed && !signal?.aborted && current === loadVersion) feedback.show(error.message, true)
    }
  }

  /**
   * @description 출근 또는 퇴근을 등록하고 오늘 상태와 월 목록을 새로 고친다.
   * @사용처 같은 파일의 출근·퇴근 버튼.
   */
  async function register(action, doneMessage) {
    if (registering || disposed || signal?.aborted) return
    registering = true
    checkInButton.disabled = true
    checkOutButton.disabled = true
    todayBox.setAttribute('aria-busy', 'true')
    try {
      const today = await action()
      if (disposed) return
      showToday(today)
      feedback.show(doneMessage)
      await Promise.all([loadWeek(), loadMonth()])
    } catch (error) {
      if (!disposed && !signal?.aborted) feedback.show(error.message, true)
    } finally {
      registering = false
      if (!disposed && !signal?.aborted) {
        if (todayRecord) showToday(todayRecord)
        todayBox.removeAttribute('aria-busy')
      }
    }
  }

  const checkInButton = actionButton('출근하기', () => register(() => service.checkIn(), '출근을 등록했습니다.'), { className: 'button', signal })
  const checkOutButton = actionButton('퇴근하기', () => {
    // 실수로 누른 퇴근은 화면에서 되돌릴 수 없으므로 한 번 확인한다.
    if (globalThis.confirm(`지금 시각(${serverClock.textContent})으로 퇴근을 등록하시겠습니까?`)) void register(() => service.checkOut(), '퇴근을 등록했습니다.')
  }, { className: 'button button-secondary', signal })
  const tabs = element('div', { className: 'attendance-tabs', attrs: { role: 'tablist', 'aria-label': '근태 정보' } })
  const weeklyPanel = element('section', { className: 'panel attendance-panel', attrs: { role: 'tabpanel', id: 'attendance-weekly-panel' } })
  const monthlyPanel = element('section', { className: 'panel attendance-panel', attrs: { role: 'tabpanel', id: 'attendance-monthly-panel', hidden: '' } })
  const requestPanel = element('section', { className: 'panel attendance-panel', attrs: { role: 'tabpanel', id: 'attendance-request-panel', hidden: '' } })
  let activeTab = 'weekly'

  function renderTabs() {
    const items = [['weekly', '주간 출퇴근'], ['monthly', '월간 근태'], ['request', '근무 신청']]
    tabs.replaceChildren(...items.map(([id, label]) => {
      const tab = actionButton(label, () => {
        activeTab = id
        weeklyPanel.hidden = id !== 'weekly'
        monthlyPanel.hidden = id !== 'monthly'
        requestPanel.hidden = id !== 'request'
        tabs.querySelectorAll('[role="tab"]').forEach((node) => node.setAttribute('aria-selected', 'false'))
        tab.setAttribute('aria-selected', 'true')
        if (id === 'monthly') void loadMonth()
      }, { signal, className: 'attendance-tab', attrs: { role: 'tab', 'aria-selected': String(id === activeTab), 'aria-controls': `attendance-${id}-panel` } })
      return tab
    }))
  }

  renderWeek()

  const monthSearch = element('form', { className: 'search-box attendance-month-search', attrs: { 'aria-label': '월간 근태 조회' } }, [
    formField('조회 월', monthInput),
    element('div', { className: 'search-actions' }, [element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } })]),
  ])
  monthSearch.addEventListener('submit', (event) => { event.preventDefault(); void loadMonth() }, { signal })
  monthInput.addEventListener('change', () => { if (monthInput.value) void loadMonth() }, { signal })

  monthlyPanel.replaceChildren(
    element('div', { className: 'panel-heading' }, [element('h2', { text: '월간 근태 현황' })]),
    monthSearch,
    summaryBox,
    gridBox,
  )

  requestPanel.replaceChildren(element('div', { className: 'attendance-request-state' }, [
    element('strong', { text: '근무 신청 기능 연결 대기' }),
    element('p', { className: 'muted', text: '연장·외근·재택 신청과 결재 연동이 완료되면 신청할 수 있습니다.' }),
    element('span', { className: 'status-badge is-muted', text: '준비 중' }),
  ]))

  renderTabs()
  updateServerClock()
  const clockTimer = window.setInterval(updateServerClock, 1000)
  signal?.addEventListener('abort', () => window.clearInterval(clockTimer), { once: true })
  const mobileCollapsed = window.matchMedia('(width <= 48rem)').matches
  if (mobileCollapsed) document.documentElement.classList.add('sidebar-collapsed')

  const headers = pageHeader(route, '출근·퇴근을 등록하고 주간·월간 근태 현황을 확인합니다.', preview)
  const title = headers[0].querySelector('h1')
  if (title) title.className = 'attendance-page-title'
  container.append(element('div', { className: 'portal-page attendance-page' }, [
    ...headers,
    feedback.node,
    element('div', { className: 'attendance-summary-grid' }, [
      element('section', { className: 'panel attendance-today-card' }, [
        element('div', { className: 'panel-heading' }, [element('h2', { text: '오늘 출퇴근' }), workType]),
        element('div', { className: 'attendance-server-time' }, [todayDate, element('span', { className: 'attendance-server-label' }, [element('span', { text: '서버 시각' }), serverClock])]),
        todayBox,
        element('div', { className: 'attendance-punch-actions' }, [checkInButton, checkOutButton]),
      ]),
      element('section', { className: 'panel attendance-week-card' }, [
        element('div', { className: 'panel-heading' }, [element('h2', { text: '이번 주 근무시간 (주 52시간)' }), element('span', { className: 'status-badge is-muted', text: '집계 준비 중' })]),
        element('div', { className: 'attendance-week-details' }, ['기본 인정', '연장 인정', '잔여 연장'].map((label) => element('div', {}, [element('span', { text: label }), element('strong', { text: '-' })]))),
        element('p', { className: 'muted', text: '근무시간 집계가 연결되면 표시됩니다. 48시간 초과 시 연장 근무를 신중히 관리해 주세요.' }),
      ]),
    ]),
    tabs,
    weeklyPanel,
    monthlyPanel,
    requestPanel,
  ]))

  void refreshToday().then(renderWeek)
  void loadWeek()
  void loadMonth()
  return () => {
    disposed = true
    loadVersion++
    if (mobileCollapsed) document.documentElement.classList.remove('sidebar-collapsed')
  }
}

/*
 * [코드 리뷰]
 * - 기능: 오늘 출퇴근 등록과 월별 근태 조회. 흐름: 버튼 → service.checkIn/checkOut → 오늘 상태·월 목록 갱신.
 * - 중복 클릭은 화면에서 요청 중 버튼 잠금으로 줄이고, 최종 중복·상태 판정은 서버가 처리한다.
 * [초보자 핵심 개념]
 * 1) loadVersion: 조회를 연속으로 눌렀을 때 먼저 보낸 응답이 늦게 와서 화면을 덮어쓰지 않게 번호로 구분한다.
 * 2) 정리 함수: mount 가 반환한 함수를 화면 이동 시 호출해 진행 중인 응답이 사라진 화면을 건드리지 않게 한다.
 */
