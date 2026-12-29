/**
 * @fileName msg-hist-screen.js
 * @description 알림 발송 결과를 조회하고 실패 건을 재발송 요청한다. 템플릿 관리의 발송 이력 탭에서 제공한다.
 * @see 콘텐츠알림 관리 > 알림 템플릿 관리 (CSM_MSG_TPL) > 발송 이력
 * @중요기능 기간 빠른 선택(오늘·7일·1개월), 상태 칩(성공·실패·대기), 수신자 마스킹, 발송 상세·요청 정보 패널, 실패 건 재발송
 * @dependencies ../../components/kit/log-screen-kit.js, ../../features/admin/preview-store.js, ../../features/admin/api-store.js
 *               ../../features/admin/log-helpers.js, ../../components/form/button.js, ../../common/mask.js
 * @연계API oam/notifications/deliveries (조회), oam/notifications/deliveries/{id}/retry (재발송 요청 POST)
 * @history 2026.11.14 화면 신규 구현
 * @history 2026.12.27 설계서 기준 개선: 칩·상세 패널·요청 정보·기간 조건
 * @history 2026.12.28 템플릿 관리의 발송 이력 탭으로 통합
 */
import { createApiCall } from '../../common/api-response.js'
import { mountLogScreen } from '../../components/kit/log-screen-kit.js'
import { createPreviewStore, sampleDateTime } from '../../features/admin/preview-store.js'
import { toast } from '../../components/ui/alert-dialog.js'
import { createApiStore, formatDateTime } from '../../features/admin/api-store.js'
import { actionButton } from '../../components/form/button.js'
import { maskEmail } from '../../common/mask.js'
import { orDash, timeOf } from '../../features/admin/log-helpers.js'

const CHANNELS = [{ value: 'PUSH', label: '푸시' }, { value: 'EMAIL', label: '메일' }, { value: 'SMS', label: '문자' }]
const STATUS = Object.freeze({ SUCCESS: 'SUCCESS', FAIL: 'FAIL', PENDING: 'PENDING' })
const STATUSES = [{ value: STATUS.SUCCESS, label: '성공' }, { value: STATUS.FAIL, label: '실패' }, { value: STATUS.PENDING, label: '대기' }]
const NO_REASON = '-'
const SEED = Array.from({ length: 18 }, (_, index) => ({
  id: index + 1, sentAt: sampleDateTime(index), template: ['TPL_APPR_REQ', 'NOTICE_NEW', 'PASSWORD_EXPIRE'][index % 3], channel: CHANNELS[index % 2 ? 1 : 0].value,
  receiver: `user${(index % 6) + 1}@wcps.example`, status: index % 5 === 0 ? STATUS.FAIL : STATUS.SUCCESS, failReason: index % 5 === 0 ? '수신 서버 응답없음' : NO_REASON,
}))

const labelOf = (items, value) => items.find((item) => item.value === value)?.label || value
/** 수신처가 이메일이면 마스킹하고, 그 외(전화번호 등)는 서버가 내려 준 값을 그대로 쓴다. */
const receiverOf = (row) => (String(row.receiver).includes('@') ? maskEmail(row.receiver) : row.receiver)

/**
 * @name mountDeliveryHistory
 * @param {Object} context - 라우터가 전달한 컨테이너·요청 함수·미리보기·신호·라우트
 * @returns {Object} 템플릿 필터와 정리 함수
 */
export function mountDeliveryHistory(context) {
  let ctx
  const pending = new Set()
  const call = createApiCall(context.request, '재발송 요청을 처리하지 못했습니다.', { signal: context.signal, useResponseMessage: true })
  const store = context.preview
    ? createPreviewStore('CSM_MSG_HIST', SEED)
    : createApiStore({
      request: context.request, signal: context.signal, path: 'oam/notifications/deliveries',
      /** @description 화면 검색 필드를 서버 목록 API 파라미터로 변환한다(수신자는 서버가 마스킹해 제공한 값으로 화면에서 거른다). @사용처 createApiStore() queryOf */
      queryOf: (filters) => ({ tpl_code: filters.template, channel_code: filters.channel, from: filters.fromDate, to: filters.toDate }),
      /** @description 서버 응답 행을 화면 행 형식으로 변환한다. @사용처 createApiStore() rowOf */
      rowOf: (row) => ({ id: row.ntcnHisId, sentAt: formatDateTime(row.sentAt), template: row.tmplCode || '', channel: row.sendTypeCode, receiver: row.receiverAddr || '', status: row.sendStatusCode, failReason: row.errDesc || NO_REASON }),
    })
  const requestRetry = async (row) => {
    if (pending.has(row.id)) return
    pending.add(row.id)
    try {
      if (context.preview) {
        if (!globalThis.confirm('실패한 알림을 다시 발송 요청하시겠습니까?')) return
        await store.patch(row.id, { status: STATUS.PENDING })
      } else {
        const reason = globalThis.prompt('재발송 사유를 5자 이상 입력해 주세요.')?.trim()
        if (!reason) return
        if (reason.length < 5 || reason.length > 300) { void toast('재발송 사유를 5~300자로 입력해 주세요.'); return }
        await call(`oam/notifications/deliveries/${encodeURIComponent(row.id)}/retry`, {
          method: 'POST', body: { reason },
        })
      }
      await ctx?.reload()
    } catch (error) { if (!context.signal?.aborted) void toast(error.message) }
    finally { pending.delete(row.id) }
  }
  // [주의] 성공 건까지 재발송하면 사용자에게 중복 알림이 가므로 실패 건만 재발송할 수 있다.
  const retryAction = (row) => (row.status === STATUS.FAIL
    ? actionButton('재발송', () => void requestRetry(row), { signal: context.signal, className: 'button button-secondary' })
    : document.createTextNode(NO_REASON))
  const dispose = mountLogScreen({ ...context, config: {
    embedded: true, initialFilters: { template: context.templateCode },
    description: '알림 발송 결과를 확인하고 실패 건을 재발송합니다. (최신 100건)',
    entityName: '발송 이력', exportName: 'notification-history', store, dateField: 'sentAt',
    notice: '* 실패 건만 재발송할 수 있습니다. 수신처(메일)는 마스킹해서 보여 줍니다.',
    onReady: (api) => { ctx = api },
    period: { defaultDays: 7, maxDays: 92, limitMessage: '조회 기간은 최대 3개월입니다.', quick: [{ label: '오늘', days: 0 }, { label: '7일', days: 6 }, { label: '1개월', days: 30 }] },
    help: {
      overview: ['알림이 사용자에게 잘 갔는지 채널(푸시·메일·문자)별로 확인하고, 실패한 알림은 다시 보냅니다.'],
      steps: ['[1단계] 기간·채널·수신자를 정하고 [조회]를 누릅니다.', '[2단계] 위의 상태 버튼(성공·실패·대기)으로 결과별로 좁힙니다.', '[3단계] 실패한 행에서 [재발송]을 누르면 발송 대기로 바뀝니다.'],
      terms: ['대기: 재발송을 요청했거나 발송 예정인 상태입니다.', '실패 이유: 오류코드 대신 쉬운 말로 보여 줍니다.'],
    },
    filters: [
      { name: 'channel', label: '채널', type: 'select', options: CHANNELS },
      { name: 'receiver', label: '수신자', max: 100, placeholder: '수신처 일부', match: (row, value) => String(row.receiver).toLowerCase().includes(value.toLowerCase()) },
      { name: 'template', label: '알림 코드', max: 30 },
    ],
    chip: { label: '상태', of: (row) => row.status, items: STATUSES },
    sorts: [{ value: 'desc', label: '요청일시 최신순', compare: (a, b) => timeOf(b.sentAt) - timeOf(a.sentAt) }, { value: 'asc', label: '요청일시 오래된순', compare: (a, b) => timeOf(a.sentAt) - timeOf(b.sentAt) }],
    rowTone: (row) => (row.status === STATUS.FAIL ? 'is-fail' : ''),
    columns: [
      { title: '요청일시', render: (row) => row.sentAt }, { title: '알림 이름', render: (row) => row.template }, { title: '수신자', render: receiverOf },
      { title: '채널', render: (row) => labelOf(CHANNELS, row.channel) }, { title: '상태', render: (row) => labelOf(STATUSES, row.status) },
      { title: '결과 / 실패 이유', render: (row) => orDash(row.failReason) }, { title: '조치', render: retryAction },
    ],
    detail: {
      title: (row) => `${row.template} / ${receiverOf(row)}  [${labelOf(CHANNELS, row.channel)}] [${labelOf(STATUSES, row.status)}]`,
      items: (row) => [['받는 곳', receiverOf(row)], ['채널', labelOf(CHANNELS, row.channel)], ['상태', labelOf(STATUSES, row.status)], ['결과 / 실패 이유', orDash(row.failReason)]],
      note: '시도 회차·보낸 문구·마스킹 해제는 서버 응답에 없어 표시하지 않습니다.',
      side: (row) => ({
        title: '요청 정보',
        items: [['알림 이름', row.template], ['요청일시', row.sentAt], ['발송ID', String(row.id)], ['재발송', row.status === STATUS.FAIL ? '가능' : '불가(실패 건만)']],
        actions: row.status === STATUS.FAIL ? [{ label: '재발송', run: (item) => void requestRetry(item) }] : [],
      }),
    },
  } })
  return { dispose, filterByTemplate: (template) => ctx.openMain({ template }) }
}

/*
 * [코드 리뷰]
 * - 기능: 알림 발송 결과를 상태 칩·상세·요청 정보와 함께 보여 주고 실패 건을 재발송한다.
 * - 데이터 흐름: 검색 → store.list(채널·알림 이름) → 화면에서 기간·수신자·칩 필터 → 목록/상세. 재발송 → 사유와 함께 POST retry → 다시 조회.
 * - 연계: 시도 회차·보낸 문구·읽음 비율·일괄 재발송·마스킹 해제는 서버 API 확장 후 연결한다.
 * [초보자 핵심 개념]
 * 1) 성공 건을 재발송하면 사용자에게 같은 알림이 두 번 가므로 실패 건만 허용한다.
 * 2) 수신처(메일·전화)는 개인정보라 화면에서는 일부를 가려서 보여 준다.
 */
