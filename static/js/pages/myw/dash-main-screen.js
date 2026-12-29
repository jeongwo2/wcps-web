/**
 * @fileName dash-main-screen.js
 * @description 결재·알림·오늘 할 일·공지를 모아 오늘 처리할 업무를 안내한다.
 * @see 나의 업무 > 업무 대시보드 (MYW_DASH_MAIN)
 * @연계API platform/approvals/waiting, platform/approvals/mine; 나머지는 기존 서비스 연결 범위를 따른다.
 * @history 2026.11.19 업무 요약·바로가기·결재/일정·공지/알림 순의 업무 포털 배치 적용
 * @history 2026.11.18 개인 업무 중심 구성, 영역별 조회 실패와 재조회 처리
 * @history 2026.11.21 오늘 행동 3카드·출퇴근·신청 이력·화면 내 위젯 편집 적용
 */
import { createPortalService, NOT_CONNECTED } from '../../features/portal/portal-service.js'
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { panel } from '../../components/ui/panel.js'
import { createModal } from '../../components/ui/modal.js'
import {
  badge,
  createFeedback,
  pageHeader,
  todayKey,
} from '../../components/kit/screen-kit.js'
import { getSession } from '../../core/auth/session.js'
import { checkRouteAccess } from '../../core/auth/route-guard.js'
import { routes } from '../../config/menu-routes.js'
import { approvalDetail, typeLabel } from '../apr/approval-detail.js'
import { createHelpService } from '../../features/community/help-service.js'
import { createHistoryService } from '../../features/my-page/history-service.js'
import { createAttendanceService } from '../../features/attendance/attendance-service.js'
import { createLeaveService } from '../../features/leave/leave-service.js'
import { addDays } from '../../common/date.js'
import { dataGrid } from '../../components/kit/screen-kit.js'
import { createServiceRequestService, serviceStatuses } from '../../features/systems/svc-req-service.js'

const METRICS = [
  ['waiting', '결재할 문서', 'APR_BOX_WAIT', '결재하기 →'],
  ['items', '오늘 일정', 'MYW_TODO_CAL', '일정 보기 →'],
  ['inquiries', '문의 답변 대기', 'CMN_HELP', '문의 보기 →'],
]

/** @returns {Function} 화면 종료 시 조회·이벤트·대화상자를 정리하는 함수 */
export function mount({ container, preview, route, href, request, signal }) {
  const lifecycle = new AbortController()
  const service = createPortalService({ preview, request, signal: lifecycle.signal })
  const options = { preview, request, signal: lifecycle.signal }
  const inquiries = createHelpService(options)
  const attendance = createAttendanceService(options)
  const leave = createLeaveService(options)
  const history = createHistoryService(options)
  const serviceRequests = createServiceRequestService(options)
  const feedback = createFeedback()
  const modal = createModal()
  const state = Object.fromEntries(
    ['waiting', 'progress', 'messages', 'items', 'notices', 'inquiries', 'history', 'services', 'attendance', 'balance', 'workweek'].map((key) => [
      key,
      { status: 'loading', rows: [] },
    ]),
  )
  let disposed = false
  let filter = 'open'
  let generation = 0
  const today = todayKey()
  const weekStart = addDays(today, -((new Date(`${today}T12:00:00`).getDay() + 6) % 7))
  const greeting = element('p', { className: 'work-dashboard__meta', attrs: { role: 'status' } })
  /**
   * @description 현재 화면·위젯의 요청, 이벤트 또는 인스턴스를 정리한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  const dispose = () => {
    disposed = true
    lifecycle.abort()
    if (modal.element.open) modal.close()
  }
  signal?.addEventListener('abort', dispose, { once: true })
  /**
   * @description 화면 코드에 해당하는 라우트에 현재 세션이 접근 가능한지 검사한다.
   * @사용처 같은 파일의 link(), 이벤트·목록 콜백.
   */
  const canOpen = (code) => {
    const target = routes.find((entry) => entry.code === code)
    return target && checkRouteAccess(target, getSession(), { preview }).allowed
  }
  /**
   * @description 화면 이동 주소와 표시 문구를 가진 링크 요소를 만든다.
   * @사용처 같은 파일의 mount(), 이벤트·목록 콜백.
   */
  const link = (title, code, className = 'text-button text-button-link') => {
    const target = routes.find((entry) => entry.code === code)
    if (!canOpen(code)) return null
    return element('a', {
      className,
      text: title,
      attrs: { href: href ? href(target.path) : target.path, 'data-router-link': '' },
    })
  }
  /**
   * @description 화면의 공통 버튼 스타일과 수명에 맞는 동작을 연결한 버튼을 만든다.
   * @사용처 같은 파일의 mount(), 이벤트·목록 콜백, placeholder().
   */
  const button = (title, action, options = {}) =>
    actionButton(title, action, {
      signal: lifecycle.signal,
      className: 'button button-secondary',
      ...options,
    })
  /**
   * @description 업무 대시보드의 빈 결과 제목과 안내 문구를 표시 요소로 만든다.
   * @사용처 같은 파일의 placeholder(), renderWaiting(), renderNotices().
   */
  const empty = (title, description) =>
    element('div', { className: 'work-dashboard__empty' }, [
      element('strong', { text: title }),
      element('p', { text: description }),
    ])
  /**
   * @description 업무 항목의 부가 설명을 대시보드용 문단으로 만든다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  const meta = (text) => element('p', { className: 'work-dashboard__meta', text })
  /**
   * @description 검색 조건에 맞는 목록을 조회해 반환한다.
   * @사용처 같은 파일의 renderWaiting(), renderNotices(), renderItems().
   */
  const list = (children) => element('ul', { className: 'work-dashboard__list' }, children)
  const body = Object.fromEntries(
    ['waiting', 'notices', 'items', 'messages'].map((key) => [
      key,
      element('div', { attrs: { 'aria-busy': 'true' } }),
    ]),
  )
  const refresh = button('새로고침', () => {
    void load()
  })
  const updated = element('span', {
    className: 'work-dashboard__updated',
    attrs: { role: 'status' },
    text: '업무 정보를 확인하고 있습니다.',
  })
  const metrics = element('div', {
    className: 'work-dashboard__metrics',
    attrs: { 'aria-label': '내 업무 요약' },
  })
  const date = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(new Date())
  const filterButtons = ['open', 'all'].map((value) =>
    button(
      value === 'open' ? '미완료' : '전체',
      () => {
        filter = value
        filterButtons.forEach((entry, index) =>
          entry.setAttribute('aria-pressed', String((index === 0 ? 'open' : 'all') === value)),
        )
        renderItems()
      },
      { attrs: { 'aria-pressed': String(value === filter) } },
    ),
  )
  const todayPanel = panel(
    '오늘 일정·할 일',
    [
      element(
        'div',
        {
          className: 'work-dashboard__filters',
          attrs: { role: 'group', 'aria-label': '오늘 할 일 보기' },
        },
        filterButtons,
      ),
      body.items,
    ],
    { className: 'panel work-dashboard__today', action: link('일정 관리 →', 'MYW_TODO_CAL') },
  )
  const quickLinks = [
    ['결재 작성', 'APR_REQ_SUB', '새 결재 문서 올리기'],
    ['일정·할 일', 'MYW_TODO_CAL', '개인 일정과 할 일 관리'],
    ['전사 자료실', 'DOC_FILE_LIB', '필요한 서식 찾아보기'],
    ['조직도', 'CDV_ORG_DIR', '담당자와 연락처 찾기'],
    ['휴가 신청', 'MYW_LEAVE', '잔여 연차 확인과 휴가 신청'],
    ['문의 등록', 'CMN_HELP', '문의 내역과 답변 확인'],
    ['서비스 신청', 'MYW_SVC_REQ', 'IT·총무·인사 지원 요청'],
  ].flatMap(([title, code, description]) => {
    const anchor = link('', code, 'work-dashboard__shortcut')
    if (!anchor) return []
    anchor.append(
      element('strong', { text: title }),
      element('span', { text: description }),
      element('span', {
        className: 'work-dashboard__arrow',
        text: '↗',
        attrs: { 'aria-hidden': 'true' },
      }),
    )
    return [anchor]
  })
  const page = element('div', { className: 'portal-page work-dashboard' }, [
    ...pageHeader(route, '오늘의 업무, 여기서 시작하세요.', preview),
    element(
      'section',
      { className: 'work-dashboard__welcome', attrs: { 'aria-label': '오늘의 업무 안내' } },
      [
        element('div', { className: 'work-dashboard__identity' }, [
          element('p', {
            className: 'work-dashboard__greeting',
            text: `안녕하세요, ${getSession().user?.name || '사용자'}님.`,
          }),
          element('p', { className: 'work-dashboard__date', text: date }),
          greeting,
        ]),
        element('div', { className: 'work-dashboard__refresh' }, [refresh, updated]),
      ],
    ),
    feedback.node,
    metrics,
    ...(quickLinks.length
      ? [
          panel('자주 찾는 업무', [
            element(
              'nav',
              {
                className: 'work-dashboard__shortcuts',
                attrs: { 'aria-label': '주요 업무 바로가기' },
              },
              quickLinks,
            ),
          ], { className: 'panel work-dashboard__quick' }),
        ]
      : []),
    element('div', { className: 'work-dashboard__content' }, [
      element('div', { className: 'work-dashboard__main' }, [
        panel('지금 확인할 결재', [body.waiting], {
          action: link('결재함 전체 보기 →', 'APR_BOX_WAIT'),
          className: 'panel work-dashboard__approvals',
        }),
        todayPanel,
      ]),
      element('div', { className: 'work-dashboard__side' }, [
        panel('공지사항', [body.notices], {
          action: link('공지 전체 보기 →', 'CMN_NOTI_VIEW'),
          className: 'panel work-dashboard__notices',
        }),
        panel('새 알림', [body.messages], { action: link('알림함 →', 'CMN_MSG_BOX') }),
      ]),
    ]),
    modal.element,
  ])
  container.append(page)

  // 기존 결재·일정의 상세 동작은 아래 펼침 영역에 유지하고 행동 요약을 먼저 배치한다.
  const weeklyBody = element('div', { attrs: { 'aria-live': 'polite' } })
  const attendanceBody = element('div', { attrs: { 'aria-live': 'polite' } })
  const historyBody = element('div', { attrs: { 'aria-live': 'polite' } })
  let attendancePending = false
  const quickPanel = page.querySelector('.work-dashboard__quick')
  const noticesPanel = page.querySelector('.work-dashboard__notices')
  noticesPanel.querySelector('h2').textContent = '중요 공지'
  const detailPanels = element('details', { className: 'work-dashboard__details' }, [
    element('summary', { text: '오늘 일정·결재 상세 펼치기' }),
    page.querySelector('.work-dashboard__main'),
    panel('새 알림', [body.messages], { action: link('알림함 →', 'CMN_MSG_BOX') }),
  ])
  const weeklyPanel = panel('이번 주 진행 현황', [weeklyBody], { action: link('전체 →', 'MYP_HIST') })
  const attendancePanel = panel('출퇴근·휴가', [attendanceBody])
  const historyPanel = panel('내 신청 이력', [historyBody], { action: link('전체 →', 'MYP_HIST') })
  const content = page.querySelector('.work-dashboard__content')
  if (quickPanel) {
    quickPanel.querySelector('h2').textContent = '자주 쓰는 메뉴'
    quickPanel.querySelector('.panel-heading').append(button('즐겨찾기 편집', () => {
      const controls = quickLinks.map((anchor) => {
        const control = element('input', { attrs: { type: 'checkbox' } })
        control.checked = !anchor.hidden
        return { anchor, control, label: element('label', {}, [control, element('span', { text: anchor.querySelector('strong').textContent })]) }
      })
      modal.open('자주 쓰는 메뉴 편집', element('div', { className: 'work-dashboard__preferences' }, [
        meta('선택한 메뉴를 현재 화면에 표시합니다.'), ...controls.map((item) => item.label),
        button('적용', () => { controls.forEach(({ anchor, control }) => { anchor.hidden = !control.checked }); modal.close() }),
      ]))
    }))
  }
  content.replaceChildren(
    element('div', { className: 'work-dashboard__action-row' }, [weeklyPanel, attendancePanel]),
    element('div', { className: 'work-dashboard__action-row' }, [historyPanel, ...(quickPanel ? [quickPanel] : [])]),
    noticesPanel, detailPanels,
  )
  page.querySelector('.work-dashboard__refresh').prepend(button('위젯 편집', () => {
    const widgets = [weeklyPanel, attendancePanel, historyPanel, quickPanel, noticesPanel].filter(Boolean)
    const controls = widgets.map((widget) => {
      const control = element('input', { attrs: { type: 'checkbox' } })
      control.checked = !widget.hidden
      return { widget, control, label: element('label', {}, [control, element('span', { text: widget.querySelector('h2').textContent })]) }
    })
    modal.open('위젯 편집', element('div', { className: 'work-dashboard__preferences' }, [
      meta('현재 화면에 표시할 위젯을 선택하세요. 상단 행동 카드는 항상 표시됩니다.'),
      ...controls.map((item) => item.label),
      button('적용', () => { controls.forEach(({ widget, control }) => { widget.hidden = !control.checked }); modal.close() }),
    ]))
  }))

  /** 영역별 조회 실패를 0건과 구분하며 기존 서비스 결과로 행동 위젯을 갱신한다. */
  function renderActionWidgets() {
    const statusText = (key) => state[key].status === 'loading' ? '확인 중입니다.' : '정보를 조회하지 못했습니다. 새로고침 후 다시 확인해 주세요.'
    const rows = [...state.history.rows, ...state.services.rows.map((row) => ({
      source: 'SERVICE', category: '서비스', title: row.title, date: String(row.createdAt || '').slice(0, 10),
      status: row.status, statusLabel: serviceStatuses.find((entry) => entry.value === row.status)?.label || row.status,
    }))].sort((a, b) => b.date.localeCompare(a.date))
    const weekly = rows.filter((row) => row.date >= weekStart && row.date <= today)
    weeklyBody.replaceChildren(meta(`${weekStart} ~ ${today} · 이번 주 신청일 기준`),
      ...(state.history.status === 'ready' ? ['APPROVAL', 'LEAVE'].map((source) => {
        const entries = weekly.filter((row) => row.source === source)
        return meta(`${source === 'APPROVAL' ? '결재' : '휴가'} · 진행 ${entries.filter((row) => ['PROGRESS', 'REQUESTED'].includes(row.status)).length}건 / 승인 ${entries.filter((row) => row.status === 'APPROVED').length}건`)
      }) : [meta(statusText('history'))]))
    const weeklyServices = weekly.filter((row) => row.source === 'SERVICE')
    weeklyBody.append(meta(state.services.status === 'ready'
      ? `서비스 신청 · 진행 ${weeklyServices.filter((row) => ['REQUESTED', 'IN_PROGRESS'].includes(row.status)).length}건 / 완료 ${weeklyServices.filter((row) => row.status === 'COMPLETED').length}건`
      : `서비스 신청: ${statusText('services')}`))
    historyBody.replaceChildren(state.history.status === 'ready' || state.services.status === 'ready' ? dataGrid([
      { title: '유형', render: (row) => row.category }, { title: '제목', render: (row) => row.title },
      { title: '신청일', render: (row) => row.date }, { title: '상태', render: (row) => row.statusLabel },
    ], rows.filter((row) => row.date.startsWith(today.slice(0, 4))).slice(0, 5), { caption: '최근 내 신청 이력', emptyText: '올해 신청한 이력이 없습니다.' }) : meta(statusText('history')))
    if (state.history.status !== 'ready' || state.services.status !== 'ready') historyBody.append(meta('일부 신청 이력은 조회 중이거나 조회하지 못했습니다.'))
    const record = state.attendance.rows[0]
    attendanceBody.replaceChildren(state.attendance.status === 'ready' && record
      ? meta(`출근 ${record.checkInAt?.slice(11, 16) || '--:--'} | 퇴근 ${record.checkOutAt?.slice(11, 16) || '--:--'}`)
      : meta(statusText('attendance')))
    if (state.workweek.status === 'ready') {
      const completed = state.workweek.rows.filter((row) => row.workDate >= weekStart && row.workDate <= today && row.checkInAt && row.checkOutAt)
      const minutes = completed.reduce((sum, row) => sum + Math.max(0, (Date.parse(row.checkOutAt) - Date.parse(row.checkInAt)) / 60000), 0)
      attendanceBody.append(meta(`이번 주 출퇴근 간 누적 ${Math.floor(minutes / 60)}시간 ${Math.floor(minutes % 60)}분 · 퇴근 완료 기록 기준, 휴게시간 미차감`))
    } else attendanceBody.append(meta(`주간 근태: ${statusText('workweek')}`))
    attendanceBody.append(meta(state.balance.status === 'ready' ? `잔여 연차 ${state.balance.rows[0]?.remaining ?? '—'}일` : `잔여 연차: ${statusText('balance')}`))
    const check = button(record?.checkInAt ? '퇴근하기' : '출근하기', async () => {
      if (attendancePending || refresh.disabled) return
      attendancePending = true
      check.disabled = true
      try {
        await (record?.checkInAt ? attendance.checkOut() : attendance.checkIn())
        if (disposed) return
        feedback.show('등록했습니다.')
        await load(['attendance', 'workweek'])
      } catch { if (!disposed) feedback.show('출퇴근을 등록하지 못했습니다. 근태 현황을 확인한 후 다시 시도해 주세요.', true) }
      finally { attendancePending = false; if (!disposed) renderActionWidgets() }
    })
    check.disabled = attendancePending || refresh.disabled || state.attendance.status !== 'ready' || !record || Boolean(record.checkOutAt) || !canOpen('MYW_ATT')
    attendanceBody.append(element('div', { className: 'work-dashboard__filters' }, [check, link('휴가 신청', 'MYW_LEAVE')].filter(Boolean)))
  }

  /**
   * @description 업무별 조회 상태에 따라 처리 건수와 이동 카드를 갱신한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, load().
   */
  function renderMetrics() {
    metrics.replaceChildren(
      ...METRICS.map(([key, title, code, description]) => {
        const data = state[key]
        const count =
          key === 'items'
            ? data.rows.filter((item) => item.date === today && !item.done)
                .length
            : key === 'inquiries' ? data.rows[0]?.pending ?? 0 : data.rows.length
        const content = [
          element('span', { className: 'work-dashboard__metric-title', text: title }),
          element('span', { className: 'work-dashboard__metric-number' }, [
            element('span', {
              className: 'work-dashboard__metric-value',
              text: data.status === 'ready' ? new Intl.NumberFormat('ko-KR').format(count) : '—',
            }),
            ...(data.status === 'ready'
              ? [element('span', { className: 'work-dashboard__metric-unit', text: '건' })]
              : []),
          ]),
          element('span', {
            className: 'work-dashboard__metric-hint',
            text:
              data.status === 'unavailable'
                ? '준비 중인 정보입니다'
                : data.status === 'error'
                  ? '정보를 확인할 수 없습니다'
                  : data.status === 'loading'
                    ? '확인 중'
                    : `${description} · ${count ? '확인이 필요해요' : '모두 확인했어요'}`,
          }),
        ]
        const anchor = link('', code, 'work-dashboard__metric')
        if (anchor) {
          anchor.append(...content)
          return anchor
        }
        return element('div', { className: 'work-dashboard__metric' }, content)
      }),
    )
    const known = (key) => state[key].status === 'ready'
    const todoCount = state.items.rows.filter((item) => item.date === today && !item.done).length
    greeting.textContent = known('waiting') && known('items')
      ? `오늘 처리할 결재·일정 ${state.waiting.rows.length + todoCount}건${known('messages') ? `, 확인할 소식 ${state.messages.rows.length}건` : ''}이 있습니다.`
      : '오늘 처리할 업무를 확인하고 있습니다. 조회하지 못한 정보는 아래 안내를 확인해 주세요.'
  }
  /**
   * @description 해당 대시보드 영역의 로딩·오류·빈 상태를 표시하고 처리 여부를 반환한다.
   * @사용처 같은 파일의 renderWaiting(), renderNotices(), renderItems().
   */
  function placeholder(key) {
    body[key].setAttribute('aria-busy', String(state[key].status === 'loading'))
    if (state[key].status === 'ready') return false
    body[key].replaceChildren(
      state[key].status === 'loading'
        ? empty('불러오는 중입니다', '잠시만 기다려 주세요.')
        : state[key].status === 'unavailable'
          ? empty('준비 중인 정보입니다', '다른 업무 정보를 먼저 확인해 주세요.')
          : empty('정보를 불러오지 못했습니다', '새로고침으로 다시 확인해 주세요.'),
    )
    if (key === 'waiting' && state[key].status === 'error') {
      body[key].append(button('결재 다시 조회', () => void load(['waiting', 'progress'])))
    }
    return true
  }
  /**
   * @description 결재 대기 문서를 긴급 여부와 표시 조건에 맞춰 목록으로 갱신한다.
   * @사용처 같은 파일의 mount()에서 참조.
   */
  function renderWaiting() {
    if (placeholder('waiting')) return
    const rows = [...state.waiting.rows].sort((a, b) => Number(b.urgent) - Number(a.urgent))
    body.waiting.replaceChildren(
      rows.length
        ? list(
            rows
              .slice(0, 4)
              .map((row) =>
                element('li', { className: 'work-dashboard__row' }, [
                  element('div', { className: 'work-dashboard__row-content' }, [
                    element('div', { className: 'work-dashboard__row-meta' }, [
                      badge(typeLabel(row.type)),
                      ...(row.urgent ? [badge('긴급', 'is-important')] : []),
                    ]),
                    button(
                      row.title,
                      () =>
                        modal.open(
                          '결재 문서 확인',
                          element('div', {}, [
                            ...approvalDetail(row),
                            ...(canOpen('APR_BOX_WAIT')
                              ? [link('결재함에서 처리하기', 'APR_BOX_WAIT', 'button')]
                              : []),
                          ]),
                        ),
                      { className: 'work-dashboard__title-button' },
                    ),
                    meta(`${row.drafterName || '기안자 미표시'} · ${row.createdAt || ''}`),
                  ]),
                  element('span', { className: 'work-dashboard__row-state', text: '검토 대기' }),
                ]),
              ),
          )
        : empty('결재할 문서가 없습니다', '새 결재 요청이 도착하면 이곳에 표시됩니다.'),
    )
  }
  /**
   * @description 조회한 공지를 업무 대시보드의 중요 공지 영역에 표시한다.
   * @사용처 같은 파일의 mount()에서 참조.
   */
  function renderNotices() {
    if (placeholder('notices')) return
    body.notices.replaceChildren(
      state.notices.rows.length
        ? list(
            [...state.notices.rows].sort((a, b) => Number(b.pinned) - Number(a.pinned)).slice(0, 5).map((row) =>
              element('li', { className: 'work-dashboard__row' }, [
                element('div', { className: 'work-dashboard__row-content' }, [
                  element('div', { className: 'work-dashboard__row-meta' }, [
                    badge(
                      row.pinned ? '중요' : row.category || '공지',
                      row.pinned ? 'is-important' : '',
                    ),
                  ]),
                  button(
                    row.title,
                    () =>
                      modal.open(
                        '공지사항',
                        element('article', {}, [
                          element('h3', { text: row.title }),
                          meta(`${row.author || ''} · ${row.createdAt || ''}`),
                          element('p', {
                            className: 'portal-body',
                            text: row.body || '등록된 내용이 없습니다.',
                          }),
                        ]),
                      ),
                    { className: 'work-dashboard__title-button' },
                  ),
                ]),
                element('time', { className: 'work-dashboard__meta', text: row.createdAt || '' }),
              ]),
            ),
          )
        : empty('등록된 공지가 없습니다', '새로운 소식이 등록되면 알려드릴게요.'),
    )
  }
  /**
   * @description 오늘 날짜의 일정·할일을 표시 조건에 맞춰 대시보드에 갱신한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  function renderItems() {
    if (placeholder('items')) return
    const todays = state.items.rows.filter((item) => item.date === today)
    const shown = todays.filter((item) => filter === 'all' || !item.done)
    body.items.replaceChildren(
      shown.length
        ? list(
            shown.map((item) => {
              const control =
                item.kind === 'TODO'
                  ? element('input', {
                      attrs: { type: 'checkbox', 'aria-label': `${item.title} 완료` },
                    })
                  : element('span', { className: 'work-dashboard__event', text: '일정' })
              if (item.kind === 'TODO') {
                control.checked = Boolean(item.done)
                control.addEventListener(
                  'change',
                  async () => {
                    control.disabled = true
                    try {
                      const saved = await service.toggleItem(item.id)
                      if (disposed) return
                      state.items.rows = state.items.rows.map((entry) =>
                        entry.id === saved.id ? saved : entry,
                      )
                      renderItems()
                      renderMetrics()
                      feedback.show(
                        saved.done ? '할 일을 완료했습니다.' : '할 일을 미완료로 변경했습니다.',
                      )
                      filterButtons[0].focus()
                    } catch {
                      if (!disposed) {
                        control.checked = Boolean(item.done)
                        control.disabled = false
                        feedback.show('완료 상태를 변경하지 못했습니다. 다시 시도해 주세요.', true)
                      }
                    }
                  },
                  { signal: lifecycle.signal },
                )
              }
              return element(
                'li',
                { className: `work-dashboard__task${item.done ? ' is-done' : ''}` },
                [
                  control,
                  element('div', {}, [
                    element('strong', { text: item.title }),
                    meta([item.time || '시간 지정 없음', item.memo].filter(Boolean).join(' · ')),
                  ]),
                ],
              )
            }),
          )
        : empty(
            todays.length ? '오늘 할 일을 모두 확인했어요' : '오늘 등록된 일정이 없습니다',
            todays.length
              ? '전체를 선택하면 완료한 할 일도 볼 수 있습니다.'
              : '일정 관리에서 오늘의 할 일을 등록해 보세요.',
          ),
    )
  }
  /**
   * @description 미확인 알림 목록과 조회 상태를 업무 대시보드에 표시한다.
   * @사용처 같은 파일의 mount()에서 참조.
   */
  function renderMessages() {
    if (placeholder('messages')) return
    body.messages.replaceChildren(
      state.messages.rows.length
        ? list(
            state.messages.rows.slice(0, 3).map((row) =>
              element('li', { className: 'work-dashboard__message' }, [
                element('span', {
                  className: 'work-dashboard__unread',
                  attrs: { 'aria-label': '읽지 않음' },
                }),
                element('div', {}, [element('p', { text: row.title }), meta(row.at || '')]),
              ]),
            ),
          )
        : empty('새 알림을 모두 확인했어요', '새로운 알림이 도착하면 표시됩니다.'),
    )
  }
  const renderers = {
    waiting: renderWaiting,
    notices: renderNotices,
    items: renderItems,
    messages: renderMessages,
    /**
     * @description 진행 문서의 별도 렌더링 없이 요약 집계만 사용하는 기본 콜백이다.
     * @사용처 mount() 내부 renderers.progress 호출부.
     */
    progress: () => {},
    inquiries: renderActionWidgets,
    history: renderActionWidgets,
    services: renderActionWidgets,
    attendance: renderActionWidgets,
    balance: renderActionWidgets,
    workweek: renderActionWidgets,
  }
  /**
   * @description 현재 조회 조건으로 데이터를 읽고 목록·상세·오류 상태를 갱신한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, mount().
   */
  async function load(keys = Object.keys(state)) {
    if (refresh.disabled || disposed) return
    refresh.disabled = true
    const current = ++generation
    feedback.show('')
    for (const key of keys) state[key].status = 'loading'
    renderMetrics()
    Object.values(renderers).forEach((render) => render())
    const calls = {
      /**
       * @description 업무 요약에 사용할 본인 결재 대기 문서를 조회한다.
       * @사용처 load() 내부 calls.waiting 호출부.
       */
      waiting: () => service.listWaiting(),
      /**
       * @description 진행 중인 기안 문서 목록을 업무 요약용으로 조회한다.
       * @사용처 load() 내부 calls.progress 호출부.
       */
      progress: () => service.listMyApprovals({ status: 'PROGRESS' }),
      /**
       * @description 업무 요약에 사용할 미확인 알림을 조회한다.
       * @사용처 load() 내부 calls.messages 호출부.
       */
      messages: () => service.listMessages({ unreadOnly: true }),
      /**
       * @description 업무 요약에 사용할 현재 월의 일정·할일을 조회한다.
       * @사용처 load() 내부 calls.items 호출부.
       */
      items: () => service.listItems(today.slice(0, 7)),
      /**
       * @description 업무 요약에 사용할 공지 목록을 조회한다.
       * @사용처 load() 내부 calls.notices 호출부.
       */
      notices: () => service.listNotices(),
      inquiries: async () => {
        const [received, processing] = await Promise.all([
          inquiries.list({ status: 'RECEIVED', size: 1 }), inquiries.list({ status: 'IN_PROGRESS', size: 1 }),
        ])
        return [{ pending: received.totalCount + processing.totalCount }]
      },
      history: () => history.list(Number(today.slice(0, 4))),
      services: () => serviceRequests.listMine(),
      attendance: async () => [await attendance.today()],
      balance: async () => [await leave.balance(Number(today.slice(0, 4)))],
      workweek: async () => {
        const months = [...new Set([weekStart.slice(0, 7), today.slice(0, 7)])]
        const data = await Promise.all(months.map((month) => attendance.month(month)))
        if (!data.every((item) => Array.isArray(item?.records))) throw new Error('근태 응답을 확인할 수 없습니다.')
        return data.flatMap((item) => item.records)
      },
    }
    // 각 조회가 끝나는 즉시 갱신해 한 영역의 오류나 지연이 다른 업무 정보를 가리지 않게 한다.
    await Promise.allSettled(
      keys.map(async (key) => {
        try {
          const rows = await calls[key]()
          if (!Array.isArray(rows)) throw new Error('Invalid list response')
          if (disposed || current !== generation) return
          state[key] = { status: 'ready', rows }
        } catch (error) {
          if (disposed || current !== generation) return
          state[key] = {
            status: error?.message === NOT_CONNECTED ? 'unavailable' : 'error',
            rows: [],
          }
          throw error
        } finally {
          if (!disposed && current === generation) {
            renderers[key]()
            renderMetrics()
          }
        }
      }),
    )
    if (disposed || current !== generation) return
    refresh.disabled = false
    renderActionWidgets()
    updated.textContent = `${new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit' }).format(new Date())} 기준`
    if (Object.values(state).some((data) => ['error', 'unavailable'].includes(data.status))) {
      const failed = Object.values(state).some((data) => data.status === 'error')
      const failedNames = [...METRICS.map(([key, title]) => [key, title]), ['progress', '진행 결재'], ['messages', '알림'],
        ['history', '신청 이력'], ['services', '서비스 신청'], ['attendance', '출퇴근'], ['balance', '연차'], ['workweek', '주간 근태'], ['notices', '공지사항']]
        .filter(([key]) => state[key].status === 'error')
        .map(([, title]) => title)
      const hasAvailableInfo = Object.values(state).some((data) => data.status === 'ready')
      feedback.show(
        failed
          ? `${failedNames.join(' · ')} 정보를 확인하지 못했습니다. ${hasAvailableInfo ? '다른 업무 정보는 이용할 수 있습니다.' : '잠시 후 다시 확인해 주세요.'}`
          : '일부 정보가 아직 준비되지 않았습니다. 확인 가능한 업무부터 이용해 주세요.',
        failed,
      )
    }
  }
  void load()
  return () => {
    signal?.removeEventListener('abort', dispose)
    dispose()
  }
}
