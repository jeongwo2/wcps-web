/** 운영 스냅샷·오류 상세·버전 조건부 조치 저장. DOM과 화면 수명은 호출자가 관리한다. */
import { todayKey } from '../../common/date.js'

export const actionStatuses = Object.freeze({ OPEN: '미조치', IN_PROGRESS: '원인분석중', CLOSED: '조치완료', IGNORED: '예외무시' })

/** 응답 형식이 계약과 다를 때 쓰는 오류. 화면이 "서버·화면 버전 불일치"로 안내하도록 코드를 붙인다. */
const invalidResponse = (message) => Object.assign(new Error(message), { code: 'INVALID_RESPONSE' })

/**
 * 운영 현황 조회 실패를 원인별 사용자 안내로 바꾼다. 서버 메시지·스택·내부 경로는 노출하지 않고 오류 코드·HTTP 상태만 보조로 덧붙인다.
 * @param {unknown} error 조회 중 발생한 예외(HttpError 또는 일반 Error)
 * @returns {{ message: string, detail: string }} message: 원인·조치 안내, detail: 문의용 오류 코드(예: "HTTP_ERROR · HTTP 403")
 */
export function describeOpsLoadError(error) {
  const code = typeof error?.code === 'string' ? error.code : ''
  const status = Number.isInteger(error?.status) && error.status > 0 ? error.status : 0
  const detail = [code || (error?.name === 'HttpError' ? '' : 'CLIENT_ERROR'), status ? `HTTP ${status}` : ''].filter(Boolean).join(' · ')
  let message
  if (code === 'UNAUTHORIZED' || status === 401) message = '로그인이 만료되었습니다. 다시 로그인한 뒤 이용해 주세요.'
  else if (status === 403) message = '운영 현황은 관리자 권한이 필요합니다. 권한이 필요하면 시스템 관리자에게 요청해 주세요.'
  else if (status === 404) message = '운영 현황 API를 찾을 수 없습니다. 서버 배포 버전이 화면과 맞는지 관리자에게 확인을 요청해 주세요.'
  else if (status === 503) message = '서버가 점검이 필요한 상태입니다(DB 구조 변경 미반영 등). 관리자에게 아래 오류 코드를 알려 DB 변경 적용을 요청해 주세요.'
  else if (code === 'TIMEOUT') message = '서버 응답 시간이 초과되었습니다. 잠시 후 새로고침해 주세요. 반복되면 서버 부하를 확인해야 합니다.'
  else if (code === 'NETWORK_ERROR') message = '서버에 연결하지 못했습니다. 네트워크 연결과 서버 실행 상태를 확인한 뒤 새로고침해 주세요.'
  else if (code === 'ABORTED') message = '요청이 취소되었습니다. 새로고침해 주세요.'
  else if (code === 'INVALID_RESPONSE') message = '서버 응답 형식이 화면과 맞지 않습니다. 화면과 서버의 배포 버전을 확인해 주세요.'
  else if (status >= 500) message = '서버에서 오류가 발생했습니다. 잠시 후 새로고침하고, 반복되면 관리자에게 아래 오류 코드를 알려 주세요.'
  else if (status >= 400) message = '요청을 처리할 수 없습니다. 새로고침해도 반복되면 관리자에게 아래 오류 코드를 알려 주세요.'
  else message = '화면을 표시하는 중 오류가 발생했습니다. 새로고침해도 반복되면 관리자에게 아래 오류 코드를 알려 주세요.'
  return { message: `${message} 서비스 상태는 확인 불가입니다.`, detail }
}

/** 같은 메서드 계약으로 운영과 인스턴스 내부 미리보기를 제공한다. 미리보기는 서버에 전송하지 않는다. */
export function createOpsStatusService({ request, signal, preview = false, previewRows = [] }) {
  // 상단 관제의 예제는 아래 오류 목록의 예제와 다른 ID를 사용한다.
  const sampleId = Math.max(0, ...previewRows.map((row) => Number(row.id))) + 1
  const sample = { id: sampleId, traceId: 'preview-error-001', occurredAt: `${todayKey()}T09:24:18.412`, systemName: 'WCPS',
    httpMethod: 'POST', uri: '/api/example', userIp: '10.24.*.*', actor: '운*자', httpStatus: 504, errorCode: 'PREVIEW_504',
    summary: '미리보기 오류입니다. 실제 장애가 아닙니다.', stackSummary: '미리보기에는 원본 스택이 없습니다.',
    status: 'OPEN', memo: '', version: 0, retryAllowed: false, retryReason: '재처리 대상 연계가 등록되지 않았습니다.' }
  const previewDetails = new Map([[sample.id, sample]])
  previewRows.forEach((row) => previewDetails.set(Number(row.id), { ...sample, ...row,
    httpMethod: row.request?.split(' ')[0] || sample.httpMethod, uri: row.request?.split(' ').slice(1).join(' ') || sample.uri,
  }))
  const previewDetail = (id) => {
    const row = previewDetails.get(Number(id))
    if (!row) throw new Error('오류를 찾을 수 없습니다.')
    return row
  }
  const validId = (id) => { if (!Number.isSafeInteger(Number(id)) || Number(id) < 1) throw new TypeError('오류 번호를 확인해 주세요.'); return Number(id) }
  const call = async (path, options = {}) => {
    const response = await request(path, { ...options, signal })
    if (response?.success !== true || response.data === null || response.data === undefined) throw invalidResponse('운영 정보를 확인할 수 없습니다.')
    return response.data
  }
  return {
    async errors() {
      if (preview) return [{ ...sample }]
      const data = await call(`operation/error-logs?${new URLSearchParams({ fromDate: todayKey(), toDate: todayKey(), size: '8' })}`)
      if (!Array.isArray(data?.content)) throw new Error('오류 목록을 확인할 수 없습니다.')
      return data.content
    },
    async snapshot() {
      if (preview) return { generatedAt: new Date().toISOString(),
        services: [{ name: 'WCPS 공통포털', status: 'NORMAL', description: '미리보기 · 실제 측정값이 아닙니다.' },
          { name: 'HR 연계', status: 'NORMAL', description: '미리보기' }, { name: '전자결재 연계', status: 'DELAYED', description: '미리보기 지연 시나리오' },
          { name: 'SSO 통합인증', status: 'UNKNOWN', description: '관측원 미연결' }],
        kpi: { concurrentUsers: null, loginCount: 12, loginSuccess: 11, errors: 1, openErrors: ['OPEN', 'IN_PROGRESS'].includes(sample.status) ? 1 : 0, notificationFailures: 2 },
        hourly: [{ hour: 8, visitors: 4, errors: 0 }, { hour: 9, visitors: 7, errors: 1 }],
        recentErrors: ['OPEN', 'IN_PROGRESS'].includes(sample.status) ? [{ ...sample }] : [],
        channels: [{ channel: 'EMAIL', total: 5, success: 3, failed: 2, pending: 0 }], batches: [] }
      const data = await call('operation/status')
      if (!data?.generatedAt || !data.kpi || !['services', 'hourly', 'recentErrors', 'channels', 'batches'].every((key) => Array.isArray(data[key])) ||
          !['loginCount', 'loginSuccess', 'errors', 'openErrors', 'notificationFailures'].every((key) => Number.isSafeInteger(data.kpi[key]) && data.kpi[key] >= 0)) {
        throw invalidResponse('운영 현황 응답 형식이 올바르지 않습니다.')
      }
      return data
    },
    async detail(id) {
      validId(id)
      if (preview) return { ...previewDetail(id) }
      const row = await call(`operation/error-logs/${encodeURIComponent(id)}`)
      if (String(row.id) !== String(id) || !Number.isSafeInteger(row.version) || row.version < 0 || !Object.hasOwn(actionStatuses, row.status)) throw new Error('오류 상세 응답을 확인할 수 없습니다.')
      return row
    },
    async save(id, action) {
      validId(id)
      if (!Object.hasOwn(actionStatuses, action.status) || typeof action.memo !== 'string' || [...action.memo].length > 1000 ||
          !Number.isSafeInteger(action.version) || action.version < 0) throw new Error('조치 입력값을 확인해 주세요.')
      if (['CLOSED', 'IGNORED'].includes(action.status) && !action.memo.trim()) throw new Error('조치완료·예외무시 시에는 조치 메모를 입력해 주세요.')
      const body = { status: action.status, memo: action.memo.trim(), version: action.version }
      if (!preview) return call(`operation/error-logs/${encodeURIComponent(id)}/action`, { method: 'PATCH', body })
      const row = previewDetail(id)
      if (row.version !== body.version) throw Object.assign(new Error('변경 충돌'), { status: 409 })
      Object.assign(row, body, { version: row.version + 1 })
      return { ...row }
    },
  }
}
