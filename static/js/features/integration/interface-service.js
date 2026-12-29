/** 연계 관제·실패 레코드 재처리 접수. Page는 원본 전문·외부 URL을 실행 입력으로 보내지 않는다. */
import { todayKey } from '../../common/date.js'

export const interfaceStatuses = Object.freeze({ UNKNOWN: '미연결', SUCCESS: '정상', FAILED: '실패', PARTIAL: '부분성공', DELAYED: '지연', RETRY_REQUESTED: '재처리 대기', RUNNING: '처리 중' })
export const interfaceNames = Object.freeze({ HR: '인사·조직', GW: '전자결재', ATT: '근태·휴가', ERP: 'ERP·예산', SSO: 'SSO 인증' })

export function createInterfaceService({ request, preview = false, signal }) {
  const rows = [
    { id: 1, systemCode: 'GW', jobCode: 'IF_APR_002', jobName: '결재 상태 수신', status: 'FAILED', successCount: 0, failedCount: 1, totalCount: 1 },
    { id: 2, systemCode: 'GW', jobCode: 'IF_APR_005', jobName: '휴가 결재 연동', status: 'FAILED', successCount: 0, failedCount: 1, totalCount: 1 },
    { id: 3, systemCode: 'ERP', jobCode: 'IF_ERP_001', jobName: '부서 코드 동기화', status: 'PARTIAL', successCount: 142, failedCount: 3, totalCount: 145 },
    { id: 4, systemCode: 'HR', jobCode: 'IF_HR_001', jobName: '사원 인사발령', status: 'SUCCESS', successCount: 320, failedCount: 0, totalCount: 320 },
  ].map((row, index) => ({ ...row, systemName: interfaceNames[row.systemCode], transactionId: `PREVIEW-TX-${row.id}`, createdAt: `${todayKey()}T09:${String(24 - index * 5).padStart(2, '0')}:18`,
    direction: index === 1 ? 'OUT' : 'IN', pendingCount: 0, attempts: 0, retryLimit: 3 }))
  const records = rows.flatMap((row) => Array.from({ length: row.totalCount }, (_, index) => ({ id: row.id * 1000 + index + 1, runId: row.id,
    businessKey: `마스킹 레코드 ${index + 1}`, status: index < row.failedCount ? 'FAILED' : 'SUCCESS', attempts: 0 })))
  const received = new Map()
  const manual = new Set()
  const attempts = []
  const call = async (path, options = {}) => {
    const response = await request(`operation/interfaces/${path}`, { ...options, signal })
    if (response?.success !== true || response.data === undefined || response.data === null) throw new Error('연계 정보를 확인할 수 없습니다.')
    return response.data
  }
  const id = (value) => { if (!Number.isSafeInteger(Number(value)) || Number(value) < 1) throw new Error('실행 번호를 확인해 주세요.'); return Number(value) }
  return {
    async sources() {
      if (preview) return Object.entries(interfaceNames).map(([code, name]) => ({ code, name, mode: '미리보기', enabled: true, ready: true, retryLimit: 3,
        lastStatus: rows.find((row) => row.systemCode === code)?.status || 'UNKNOWN', lastAt: rows.find((row) => row.systemCode === code)?.createdAt,
        failures: records.filter((record) => record.status === 'FAILED' && rows.some((row) => row.id === record.runId && row.systemCode === code)).length }))
      const data = await call('systems')
      if (!Array.isArray(data)) throw new Error('원천 시스템 응답을 확인할 수 없습니다.')
      return data
    },
    async search(filters) {
      if (!preview) {
        const data = await call(`runs?${new URLSearchParams(filters)}`)
        if (!Array.isArray(data?.content) || !Number.isSafeInteger(data.totalCount)) throw new Error('연계 목록 응답을 확인할 수 없습니다.')
        return data
      }
      const filtered = rows.filter((row) => row.createdAt.slice(0, 10) >= filters.fromDate && row.createdAt.slice(0, 10) <= filters.toDate &&
        (!filters.systemCode || row.systemCode === filters.systemCode) && (!filters.jobCode || row.jobCode === filters.jobCode) &&
        (!filters.keyword || `${row.transactionId} ${row.jobName}`.includes(filters.keyword)) &&
        (filters.state === 'ALL' || (filters.state === 'SUCCESS' ? row.status === 'SUCCESS' : ['FAILED', 'PARTIAL', 'RETRY_REQUESTED'].includes(row.status))))
      return { content: filtered.slice((filters.page - 1) * filters.size, filters.page * filters.size).map((row) => ({ ...row })), totalCount: filtered.length,
        page: Number(filters.page), size: Number(filters.size), totalPages: Math.ceil(filtered.length / filters.size) }
    },
    async detail(runId) {
      id(runId)
      if (!preview) return call(`runs/${encodeURIComponent(runId)}`)
      const row = rows.find((entry) => entry.id === Number(runId))
      if (!row) throw new Error('실행 이력이 없습니다.')
      const list = records.filter((entry) => entry.runId === row.id)
      return { run: { ...row }, requestUrl: '미리보기 · 실제 호출하지 않습니다.', errorCode: row.failedCount ? 'E504' : '',
        traceId: `PREVIEW-TRACE-${row.id}`, errorSummary: row.failedCount ? '미리보기 실패 시나리오' : '정상 처리', ready: true, truncated: list.length > 100,
        requestPayload: { docId: '[마스킹]', empNo: '[마스킹]', status: 'APPROVED' }, responsePayload: { errorCode: 'E504', message: '[마스킹]' },
        records: list.slice(0, 100).map((entry) => ({ ...entry, retryable: entry.status === 'FAILED' && entry.attempts < 3 })),
        attempts: attempts.filter((entry) => entry.runId === row.id).map((entry) => ({ ...entry })) }
    },
    async retry({ runIds, recordIds, requestId }) {
      const body = { requestId, ...(runIds?.length ? { runIds: [...new Set(runIds)].map(id) } : { recordIds: [...new Set(recordIds || [])].map(id) }) }
      if ((!body.runIds?.length && !body.recordIds?.length) || (body.runIds || body.recordIds).length > 100) throw new Error('재처리 대상은 1~100개를 선택해 주세요.')
      if (!preview) return call('retries', { method: 'POST', body })
      if (received.has(requestId)) return received.get(requestId)
      const selected = records.filter((entry) => body.recordIds ? body.recordIds.includes(entry.id) : body.runIds.includes(entry.runId) && entry.status === 'FAILED')
      if (!selected.length || selected.length > 100 || selected.some((entry) => entry.status !== 'FAILED' || entry.attempts >= 3)) throw Object.assign(new Error('재처리 대상 상태가 변경되었습니다.'), { status: 409 })
      selected.forEach((entry) => { entry.status = 'RETRY_REQUESTED'; entry.attempts++ })
      for (const runId of new Set(selected.map((entry) => entry.runId))) {
        const row = rows.find((entry) => entry.id === runId)
        const members = records.filter((entry) => entry.runId === runId)
        Object.assign(row, { status: 'RETRY_REQUESTED', failedCount: members.filter((entry) => entry.status === 'FAILED').length,
          pendingCount: members.filter((entry) => entry.status === 'RETRY_REQUESTED').length, attempts: Math.max(...members.map((entry) => entry.attempts)) })
        attempts.unshift({ runId, type: 'RETRY', status: 'REQUESTED', actor: '미리보기', createdAt: new Date().toISOString() })
      }
      const receipt = { requestId, accepted: selected.length, status: 'REQUESTED' }
      received.set(requestId, receipt)
      return receipt
    },
    async sync(code, requestId) {
      if (!preview) return call(`systems/${encodeURIComponent(code)}/sync`, { method: 'POST', body: { requestId } })
      if (manual.has(code)) throw Object.assign(new Error('이미 동기화 요청이 대기 중입니다.'), { status: 409 })
      manual.add(code)
      return { requestId, accepted: 1, status: 'REQUESTED' }
    },
    test: (code) => preview ? Promise.resolve({ status: 'NORMAL', message: '미리보기 연결 확인입니다. 실제 시스템을 호출하지 않았습니다.' })
      : call(`systems/${encodeURIComponent(code)}/connection-test`, { method: 'POST' }),
  }
}
