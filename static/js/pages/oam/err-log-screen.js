/**
 * @fileName err-log-screen.js
 * @description 운영 현황을 상단에 배치하고 시스템 오류 로그와 조치 상태를 관리한다. 설계서 OAM_ERR_LOG 기준 화면.
 * @see 운영감사 관리 > 시스템 모니터링 (OAM_ERR_LOG), docs/03_Screen_Design/admin/OAM_ERR_LOG_SystemMonitoring.md
 * @중요기능 서비스 상태 띠, 자동 갱신, 조치상태 칩(조건 연동), 반복 횟수, 오류 요약·조치 상태 패널, 더블클릭 상세/조치
 * @dependencies ../../components/kit/log-screen-kit.js, ../../features/admin/preview-store.js, ../../features/admin/api-store.js
 *               ../../features/admin/log-helpers.js, ../../features/operations/ops-status-service.js, ./error-detail-popup.js
 * @연계API operation/error-logs(목록·조치), operation/status(서비스 상태), operation/error-logs/{id}(상세)
 * @history 2026.11.14 화면 신규 구현
 * @history 2026.12.28 시스템 모니터링 첫 영역에 운영 현황 통합
 * @history 2026.12.27 설계서 기준 개선: 서비스 상태 띠·자동 갱신·칩·요약/조치 패널
 */
import { mountLogScreen } from '../../components/kit/log-screen-kit.js'
import { createLogPreviewStore, sampleDateTime } from '../../features/admin/preview-store.js'
import { createApiStore, formatDateTime } from '../../features/admin/api-store.js'
import { createOpsStatusService } from '../../features/operations/ops-status-service.js'
import { getSession } from '../../core/auth/session.js'
import { mountOpsStatus } from './ops-status-screen.js'
import { createErrorDetailPopup } from './error-detail-popup.js'
import { actionButton } from '../../components/form/button.js'
import { selectControl } from '../../components/form/form-field.js'
import { element } from '../../common/dom.js'
import { createFeedback } from '../../components/kit/screen-kit.js'
import { goPage, orDash, timeOf } from '../../features/admin/log-helpers.js'

const STATUS = Object.freeze({ UNDONE: 'UNDONE', OPEN: 'OPEN', IN_PROGRESS: 'IN_PROGRESS', CLOSED: 'CLOSED', IGNORED: 'IGNORED' })
const STATUS_ITEMS = [{ value: STATUS.UNDONE, label: '미완료' }, { value: STATUS.OPEN, label: '접수' }, { value: STATUS.IN_PROGRESS, label: '조치중' }, { value: STATUS.CLOSED, label: '완료' }, { value: STATUS.IGNORED, label: '예외무시' }]
const HTTP_ITEMS = [{ value: '4', label: '4xx' }, { value: '5', label: '5xx' }, { value: '504', label: '504' }, { value: '503', label: '503' }]
const SERVICE_LABEL = Object.freeze({ NORMAL: '정상', DELAYED: '지연', DOWN: '장애', UNKNOWN: '미확인' })
const REFRESH_ITEMS = [{ value: '0', label: '끔' }, { value: '30', label: '30초' }, { value: '60', label: '1분' }]
const REPEAT_MIN = 2
const SEC_MS = 1000
const SLOW_STATUSES = ['503', '504']
const SEED = Array.from({ length: 18 }, (_, index) => ({
  id: index + 1, occurredAt: sampleDateTime(index), traceId: `T${String(100000 + index * 37)}`, httpMethod: ['GET', 'POST', 'PUT'][index % 3], uri: ['/api/users', '/api/codes', '/api/approvals'][index % 3],
  errorCode: index % 4 ? 'COM-E500' : 'IF-E504', httpStatus: index % 4 ? '500' : '504', status: index < 5 ? 'OPEN' : index < 9 ? 'IN_PROGRESS' : 'CLOSED', elapsedMs: 120 + index,
}))

const isUndone = (row) => row.status === STATUS.OPEN || row.status === STATUS.IN_PROGRESS
const statusLabel = (row) => STATUS_ITEMS.find((item) => item.value === row.status)?.label || row.status
const requestOf = (row) => `${row.httpMethod} ${row.uri}`.trim()
const fingerprint = (row) => `${row.errorCode}|${row.httpMethod}|${row.uri}`

/** 상단 ②: 서비스 상태 띠와 오늘 오류 건수. 값은 운영 현황 API(operation/status) 원천을 그대로 쓴다. */
function createStatusStrip() {
  const strip = element('section', { className: 'panel log-status-strip', attrs: { 'aria-label': '서비스 상태' } })
  return {
    node: strip,
    /** 서비스 상태 스냅샷으로 띠를 다시 그린다. 실패하면 안내 문구만 보인다. */
    render(snapshot) {
      const badges = snapshot.services.map((service) => element('span', { className: `status-badge log-service is-${String(service.status).toLowerCase()}`,
        text: `[${SERVICE_LABEL[service.status] || service.status}] ${service.name}`, attrs: { title: service.description || '' } }))
      strip.replaceChildren(element('div', { className: 'toolbar-group' }, badges),
        element('p', { text: `오늘 오류 ${snapshot.kpi.errors}건 · 미조치 ${snapshot.kpi.openErrors}건 · 알림 실패 ${snapshot.kpi.notificationFailures}건` }))
    },
    fail() { strip.replaceChildren(element('p', { className: 'muted', text: '서비스 상태를 확인할 수 없습니다.' })) },
  }
}

/**
 * @name mount
 * @param {Object} context - 라우터가 전달한 컨테이너·요청 함수·미리보기·신호·라우트
 * @returns {Function} 정리 함수
 */
export function mount(context) {
  let ctx
  let ops
  // 모니터링에 들어온 뒤 기존 운영 현황 권한을 확인한다. API는 관리자 인가를 다시 검사한다.
  const showOps = context.preview || getSession().permissions.includes('OAM_OPS_STATUS')
  const service = createOpsStatusService({ ...context, previewRows: SEED })
  const popup = createErrorDetailPopup({ container: context.container, signal: context.signal, service, onSaved: async (saved) => {
    if (context.preview && SEED.some((row) => row.id === saved.id)) await store.patch(saved.id, { status: saved.status })
    await Promise.all([ctx?.reload(), ops?.refresh()])
  } })
  const store = context.preview
    ? createLogPreviewStore('OAM_ERR_LOG', SEED, 'occurredAt')
    : createApiStore({
      request: context.request, signal: context.signal, path: 'operation/error-logs',
      /** @description 항목 식별자를 인코딩해 상태 변경 API 경로를 만든다. @사용처 createApiStore() statusPath */
      statusPath: (id) => `operation/error-logs/${encodeURIComponent(id)}/status`,
      /** @description 화면 검색 필드를 서버 목록 API 파라미터로 변환한다(조치상태는 칩과 함께 화면에서 거른다). @사용처 createApiStore() queryOf */
      queryOf: (filters) => ({ keyword: filters.traceId, fromDate: filters.fromDate, toDate: filters.toDate }),
      /** @description 서버 응답 행을 화면 행 형식으로 변환한다. @사용처 createApiStore() rowOf */
      rowOf: (row) => ({ id: row.id, occurredAt: formatDateTime(row.occurredAt), traceId: row.traceId || '', httpMethod: row.httpMethod || '', uri: row.uri || '', errorCode: row.errorCode || '', httpStatus: String(row.httpStatus ?? ''), status: row.status, elapsedMs: row.elapsedMs }),
    })

  // 운영 현황에 접근할 수 없는 사용자는 기존 오류 목록과 서비스 상태 띠를 사용한다.
  const strip = createStatusStrip()
  const feedback = createFeedback()
  const refreshSelect = selectControl('log-auto-refresh', REFRESH_ITEMS)
  let timer = null
  /** 서비스 상태 띠를 다시 불러온다. */
  const loadStrip = async () => { try { strip.render(await service.snapshot()) } catch { strip.fail() } }
  /** 목록과 서비스 상태를 함께 새로 고친다. */
  const refreshAll = () => { if (!showOps) void loadStrip(); void ctx?.reload() }
  const applyInterval = () => {
    if (timer) globalThis.clearInterval(timer)
    const seconds = Number(refreshSelect.value)
    timer = seconds ? globalThis.setInterval(refreshAll, seconds * SEC_MS) : null
  }
  refreshSelect.addEventListener('change', applyInterval, { signal: context.signal })
  const toolbar = element('div', { className: 'toolbar-group log-refresh' }, [element('label', {}, ['자동갱신 ', refreshSelect]), actionButton('오류 목록 새로고침', refreshAll, { signal: context.signal, className: 'button button-secondary' })])

  const opsSlot = showOps ? element('div') : null
  const logHeading = element('h2', { text: '오류 로그', attrs: { tabindex: '-1' } })
  const stop = mountLogScreen({ ...context, config: {
    description: '시스템 오류 로그를 확인하고 처리 상태를 관리합니다. 스택트레이스는 서버 로그에서만 확인합니다. (최신 100건)',
    entityName: '오류 로그', exportName: 'error-log', store, topNodes: [opsSlot || strip.node, logHeading, toolbar, feedback.node],
    notice: '* 미완료 = 접수 + 조치중. 상태 변경은 행을 더블클릭하거나 [상세/조치]에서 합니다.',
    retentionNote: '보존 기간은 로그 정책을 따릅니다.',
    period: { defaultDays: 1, maxDays: 31, limitMessage: '조회 기간은 최대 31일입니다.' },
    help: {
      overview: ['시스템에서 발생한 오류를 모아 보고 조치 상태(접수·조치중·완료·예외무시)를 남깁니다.', '스택트레이스·SQL 같은 민감한 내용은 화면에 표시하지 않습니다.'],
      steps: ['[1단계] 상단 운영 현황 또는 서비스 상태 띠에서 서비스 이상을 확인합니다.', '[2단계] 기간·조치상태·HTTP 조건으로 [조회]합니다.', '[3단계] 행을 더블클릭하거나 [상세/조치]를 눌러 조치 상태와 메모를 남깁니다.'],
      terms: ['미완료: 접수 + 조치중.', '반복: 조회 범위 안에서 같은 오류코드·요청이 발생한 건수.', '추적ID: 사용자 화면의 오류와 서버 로그를 연결하는 값입니다.'],
    },
    filters: [
      { name: 'status', label: '조치상태', type: 'select', options: STATUS_ITEMS, defaultValue: STATUS.UNDONE, match: (row, value) => (value === STATUS.UNDONE ? isUndone(row) : row.status === value) },
      { name: 'http', label: 'HTTP', type: 'select', options: HTTP_ITEMS, match: (row, value) => String(row.httpStatus).startsWith(value) },
      { name: 'keyword', label: '오류코드/요청', max: 100, match: (row, value) => `${row.errorCode} ${row.uri}`.toLowerCase().includes(value.toLowerCase()) },
      { name: 'traceId', label: 'Trace ID', max: 64 },
      { name: 'repeat', label: '반복 오류만', type: 'check', match: (row) => row.repeat >= REPEAT_MIN },
    ],
    enrich: (rows) => rows.map((row) => ({ ...row, repeat: rows.filter((item) => fingerprint(item) === fingerprint(row)).length })),
    chip: { label: '조치상태', filterName: 'status', items: STATUS_ITEMS },
    sorts: [{ value: 'desc', label: '발생일시 최신순', compare: (a, b) => timeOf(b.occurredAt) - timeOf(a.occurredAt) }, { value: 'asc', label: '발생일시 오래된순', compare: (a, b) => timeOf(a.occurredAt) - timeOf(b.occurredAt) }],
    rowTone: (row) => (SLOW_STATUSES.includes(row.httpStatus) ? 'is-lock' : row.status === STATUS.OPEN ? 'is-open' : ''),
    onRowDblClick: (row) => void popup.open(row.id),
    onReady: (api) => { ctx = api; if (!showOps) void loadStrip() },
    columns: [
      { title: '발생일시', render: (row) => row.occurredAt }, { title: 'HTTP', render: (row) => row.httpStatus }, { title: '오류코드', render: (row) => orDash(row.errorCode) },
      { title: '요청 URI', render: requestOf }, { title: 'traceId', render: (row) => orDash(row.traceId) }, { title: '상태', render: statusLabel }, { title: '반복', render: (row) => String(row.repeat) },
      { title: '조치', render: (row) => actionButton('상세/조치', () => void popup.open(row.id), { signal: context.signal, className: 'button button-secondary' }) },
    ],
    detail: {
      title: (row) => `오류ID ${row.id}  HTTP ${row.httpStatus}  ${statusLabel(row)}`,
      items: (row) => [['발생', row.occurredAt], ['요청', requestOf(row)], ['오류코드', orDash(row.errorCode)], ['처리 시간', row.elapsedMs === undefined || row.elapsedMs === null ? '-' : `${row.elapsedMs}ms`], ['추적ID', orDash(row.traceId)]],
      note: '예외 이름·스택·담당자는 [상세/조치] 팝업에서 확인합니다(민감값은 서버가 제거).',
      side: (row) => ({
        title: '조치 상태',
        items: [['현재 상태', `${statusLabel(row)}(${row.status})`], ['같은 유형(조회 범위)', `${row.repeat}건`]],
        actions: [{ label: '상세/조치', run: () => void popup.open(row.id) }, { label: '연계 이력 보기', run: () => goPage('OAM_LOG_IF') }, { label: '배치 이력 보기', run: () => goPage('OAM_BATCH_MGT') }],
      }),
    },
  } })
  if (opsSlot) ops = mountOpsStatus({
    ...context, container: opsSlot, service, popup,
    // 같은 화면의 기존 오류 검색·목록으로 이동해 조회 조건을 유지한다.
    showLogs: () => { logHeading.scrollIntoView(); logHeading.focus({ preventScroll: true }) },
  })
  return () => { if (timer) globalThis.clearInterval(timer); ops?.dispose(); popup.dispose(); stop() }
}

/*
 * [코드 리뷰]
 * - 기능: 오류 로그를 서비스 상태·칩·요약/조치 패널과 함께 조회하고, 조치 팝업으로 상태를 남긴다.
 * - 데이터 흐름: 검색 → store.list → 클라이언트 필터(조치상태·HTTP·반복) → 목록/패널. 운영 현황과 오류 목록은 갱신 주기를 따로 설정할 수 있고, 조치 저장 후에는 양쪽을 갱신한다.
 * - 연계: 시스템명·예외 이름·담당자·시간대별 추이·같은 유형 일괄 반영은 서버 API 확장 후 연결한다.
 * [초보자 핵심 개념]
 * 1) traceId 는 사용자 화면의 오류와 서버 로그를 연결하는 열쇠다.
 * 2) 오류 메시지에는 스택트레이스·SQL·개인정보를 담지 않는다.
 */
