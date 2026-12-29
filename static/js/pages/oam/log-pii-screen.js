/**
 * @fileName log-pii-screen.js
 * @description 누가 어떤 개인정보를 조회·다운로드·출력했는지 감사 목적으로 조회한다(읽기 전용). 설계서 OAM_LOG_PII 기준 화면.
 * @see 운영감사 관리 > 개인정보 접근 이력 (OAM_LOG_PII), docs/03_Screen_Design/admin/OAM_LOG_PII_PersonalInfoAccessHistory.md
 * @중요기능 기간 빠른 선택(전월 포함), 유형 칩, 사유 적정성 판정, 업무시간 외 조회, 과다 조회 탐지 탭, 사유·소명 패널
 * @dependencies ../../components/kit/log-screen-kit.js, ../../features/admin/preview-store.js
 *               ../../features/admin/api-store.js, ../../features/admin/log-helpers.js, ../../components/form/button.js
 * @연계API operation/personal-data-access-logs (최신 100건: 접근자·유형·기간 검색)
 * @history 2026.11.15 화면 신규 구현
 * @history 2026.12.27 설계서 기준 개선: 칩·상세·사유 판정·과다 조회 탐지
 */
import { mountLogScreen } from '../../components/kit/log-screen-kit.js'
import { createLogPreviewStore, sampleDateTime } from '../../features/admin/preview-store.js'
import { createApiStore, formatDateTime } from '../../features/admin/api-store.js'
import { EMPTY, clip, isOffHours, orDash, previousMonthRange, timeOf } from '../../features/admin/log-helpers.js'
import { actionButton } from '../../components/form/button.js'

const ACTIONS = [{ value: 'VIEW', label: '조회' }, { value: 'EXPORT', label: '다운로드' }, { value: 'PRINT', label: '출력' }]
const REASON_MIN_LENGTH = 10 // 설계서: 사유가 10자 미만이면 부적정 의심
const REASON_STATE = Object.freeze({ OK: 'OK', NONE: 'NONE', WEAK: 'WEAK' })
const REASON_ITEMS = [{ value: REASON_STATE.OK, label: '사유 있음' }, { value: REASON_STATE.NONE, label: '사유 없음' }, { value: REASON_STATE.WEAK, label: '부적정 의심' }]
const REASON_LABEL = { OK: '적정', NONE: '사유없음', WEAK: '사유의심' }
const SEED = Array.from({ length: 24 }, (_, index) => ({
  id: index + 1, accessedAt: sampleDateTime(index), accessor: index % 2 ? 'admin' : 'hr_manager', target: `USER:${1001 + (index % 5)}`, action: ACTIONS[index % 3].value,
  purpose: ['고객 문의 대응', '', '확인'][index % 3], menu: '사용자 통합 관리', result: 'SUCCESS', ip: '10.0.1.*',
}))

/** 사유 문장으로 적정성(적정·없음·의심)을 판정한다. 최종 판정은 서버 정책을 따른다. */
function reasonStateOf(row) {
  const text = String(row.purpose || '').trim()
  if (!text) return REASON_STATE.NONE
  return text.length < REASON_MIN_LENGTH ? REASON_STATE.WEAK : REASON_STATE.OK
}

/** 탭 ⑧ 과다 조회 탐지: 열람자별 접근 건수를 집계해 기준 건수 이상인 열람자를 보인다. */
function buildHeavyReaders(rows, values, ctx) {
  const min = Number(values.minCount || 10)
  const byUser = new Map()
  rows.forEach((row) => byUser.set(row.accessor, [...(byUser.get(row.accessor) || []), row]))
  const list = [...byUser].map(([accessor, items]) => ({
    accessor, total: items.length, off: items.filter((row) => isOffHours(row.accessedAt)).length, last: [...items].sort((a, b) => timeOf(b.accessedAt) - timeOf(a.accessedAt))[0].accessedAt,
    counts: ACTIONS.map((action) => items.filter((row) => row.action === action.value).length),
  })).filter((item) => item.total >= min).sort((a, b) => b.total - a.total)
  return {
    summary: `과다 조회 열람자 ${list.length}명  기준: 조회 기간 안 ${min}건 이상`,
    columns: [
      { title: '열람자', render: (item) => item.accessor }, { title: '전체', render: (item) => String(item.total) },
      ...ACTIONS.map((action, index) => ({ title: action.label, render: (item) => String(item.counts[index]) })),
      { title: '시간외', render: (item) => String(item.off) }, { title: '마지막 접근', render: (item) => clip(item.last) },
      { title: '관리', render: (item) => actionButton('이력', () => ctx.openMain({ accessor: item.accessor }), { className: 'text-button' }) },
    ],
    rows: list,
  }
}

/**
 * @name mount
 * @param {Object} context - 라우터가 전달한 컨테이너·요청 함수·미리보기·신호·라우트
 * @returns {Function} 정리 함수
 */
export function mount(context) {
  const store = context.preview
    ? createLogPreviewStore('OAM_LOG_PII', SEED, 'accessedAt')
    : createApiStore({
      request: context.request, signal: context.signal, path: 'operation/personal-data-access-logs',
      /** @description 화면 검색 필드를 서버 목록 API 파라미터로 변환한다. @사용처 createApiStore() queryOf */
      queryOf: (filters) => ({ keyword: filters.accessor, code: filters.action, fromDate: filters.fromDate, toDate: filters.toDate }),
      /** @description 서버 응답 행을 화면 행 형식으로 변환한다. @사용처 createApiStore() rowOf */
      rowOf: (row) => ({ id: row.id, accessedAt: formatDateTime(row.accessedAt), accessor: row.accessor, target: `${row.targetType}:${row.targetId}`, action: row.actionCode, purpose: row.purpose || '', menu: row.menuName || '', result: row.result, ip: row.ip }),
    })
  const actionLabel = (row) => ACTIONS.find((item) => item.value === row.action)?.label || row.action
  return mountLogScreen({ ...context, config: {
    description: '개인정보 접근 기록을 조회합니다. 기록은 수정·삭제할 수 없습니다. (최신 100건)',
    entityName: '접근 이력', exportName: 'personal-data-access-log', store,
    notice: '* 조회만 가능한 화면입니다. 사유가 없거나 10자 미만이면 [사유없음]·[사유의심]으로 표시합니다.',
    retentionNote: '보존 기간은 로그 정책을 따릅니다.',
    period: { defaultDays: 7, maxDays: 92, limitMessage: '조회 기간은 최대 3개월입니다.',
      quick: [{ label: '오늘', days: 0 }, { label: '7일', days: 6 }, { label: '30일', days: 29 }, { label: '전월', range: previousMonthRange }] },
    help: {
      overview: ['누가 어떤 화면에서 개인정보를 조회·다운로드·출력했는지 사유와 함께 확인합니다.', '기록은 수정하거나 삭제할 수 없습니다.'],
      steps: ['[1단계] 기간(월간 점검은 [전월])을 고르고 열람자·유형을 정한 뒤 [조회]를 누릅니다.', '[2단계] 목록에서 행을 누르면 접근 상세와 사유·판정이 아래에 나옵니다.', '[3단계] 짧은 시간에 많이 본 사람은 [과다 조회 탐지] 탭에서 봅니다.'],
      terms: ['유형: 조회 / 다운로드 / 출력.', '사유 판정: 사유가 비어 있으면 [사유없음], 10자 미만이면 [사유의심]입니다.', '시간외: 평일 09~18시 밖의 접근입니다.'],
    },
    filters: [
      { name: 'accessor', label: '열람자', max: 50, placeholder: '로그인 ID' },
      { name: 'action', label: '유형', type: 'select', options: ACTIONS },
      { name: 'menu', label: '화면', max: 50, placeholder: '화면 이름', match: (row, value) => String(row.menu).includes(value) },
      { name: 'reason', label: '사유', type: 'select', options: REASON_ITEMS, match: (row, value) => reasonStateOf(row) === value },
      { name: 'offHours', label: '업무시간 외만', type: 'check', match: (row) => isOffHours(row.accessedAt) },
    ],
    chip: { label: '유형', of: (row) => row.action, items: ACTIONS },
    sorts: [{ value: 'desc', label: '접근일시 최신순', compare: (a, b) => timeOf(b.accessedAt) - timeOf(a.accessedAt) }, { value: 'asc', label: '접근일시 오래된순', compare: (a, b) => timeOf(a.accessedAt) - timeOf(b.accessedAt) }],
    rowTone: (row) => (reasonStateOf(row) === REASON_STATE.OK ? '' : 'is-fail'),
    columns: [
      { title: '로그ID', render: (row) => String(row.id) }, { title: '접근일시', render: (row) => row.accessedAt }, { title: '열람자', render: (row) => row.accessor },
      { title: '유형', render: actionLabel }, { title: '화면', render: (row) => orDash(row.menu) }, { title: '정보주체', render: (row) => row.target },
      { title: '사유', render: (row) => orDash(row.purpose) }, { title: '상태', render: (row) => (reasonStateOf(row) === REASON_STATE.OK ? EMPTY : REASON_LABEL[reasonStateOf(row)]) },
    ],
    detail: {
      title: (row) => `로그ID ${row.id}  ${actionLabel(row)}(${row.action})  ${row.accessedAt}`,
      items: (row) => [['열람자', row.accessor], ['화면', orDash(row.menu)], ['정보주체', row.target], ['처리 결과', orDash(row.result)], ['접속IP', orDash(row.ip)], ['시간', isOffHours(row.accessedAt) ? '업무시간 외' : '업무시간 내']],
      note: '개인정보 항목과 추적ID 는 서버 응답에 없어 표시하지 않습니다.',
      side: (row, ctx) => {
        const mine = ctx.rows().filter((item) => item.accessor === row.accessor)
        return {
          title: '사유와 소명',
          items: [['사유', orDash(row.purpose)], ['판정', REASON_LABEL[reasonStateOf(row)]], ['소명', '소명 기능은 서버 연동 후 제공됩니다.'], ['조회 범위 내 같은 열람자', `${mine.length}건 (다운로드 ${mine.filter((item) => item.action === 'EXPORT').length}건)`]],
          actions: [{ label: '소명 요청', run: () => {}, disabledReason: '소명 요청 API 가 연결되지 않았습니다.' }, { label: '같은 열람자 보기', run: () => ctx.openMain({ accessor: row.accessor }) }],
        }
      },
    },
    extraTabs: [{ key: 'heavy', title: '과다 조회 탐지', showCount: true, build: buildHeavyReaders, emptyText: '기준을 넘은 열람자가 없습니다.',
      filters: [{ name: 'minCount', label: '기준 건수', type: 'select', options: [{ value: '5', label: '5건 이상' }, { value: '10', label: '10건 이상' }, { value: '20', label: '20건 이상' }], defaultValue: '10' }],
      note: '조회된 기간의 접근 건수 기준입니다. 소명 요청·관리는 서버 연동 후 제공됩니다.' }],
  } })
}

/*
 * [코드 리뷰]
 * - 기능: 개인정보 접근 기록을 설계서 구성(칩·사유 판정·시간외·과다 조회 탭·상세)으로 조회한다.
 * - 데이터 흐름: 검색 → store.list(서버 조건) → 클라이언트 필터·칩 → 목록/상세. 과다 조회 탭은 같은 결과를 열람자별로 집계한다.
 * - 연계: 정보주체 이름·개인정보 항목·추적ID·소명·월간 점검 기록은 서버 API 확장 후 연결한다.
 * [초보자 핵심 개념]
 * 1) 개인정보 접근 기록은 법적 보관 의무가 있어 수정·삭제를 제공하지 않는다.
 * 2) 대상자 이름은 마스킹해 감사 화면에서도 최소 노출한다.
 */
