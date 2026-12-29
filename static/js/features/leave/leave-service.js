/**
 * @fileName leave-service.js
 * @description 연차 현황·휴가 신청·취소와 관리자 승인·반려 API 호출, 미리보기 데이터를 제공한다.
 * @see pages/myw/leave-screen.js
 * @중요기능 잔여일 조회, 신청 입력 검증, 신청 목록, 취소, 처리 대기 목록·승인·반려
 * @dependencies ../../common/validate.js, 호출자가 주입한 공통 request
 * @연계API portal/leaves (balance, ?year=, calc, 신청, {id}/cancel, pending, {id}/decision)
 * @history 2026.11.20 신규 작성
 */
import { hasMaxLength } from '../../common/validate.js'
import { createUnwrapper } from '../../common/api-response.js'

export const leaveTypes = Object.freeze([
  { value: 'ANNUAL', label: '연차' },
  { value: 'HALF_AM', label: '오전 반차' },
  { value: 'HALF_PM', label: '오후 반차' },
])
export const leaveStatusLabels = Object.freeze({
  REQUESTED: '승인 대기',
  APPROVED: '승인',
  REJECTED: '반려',
  CANCELED: '취소',
})

/**
 * @description 공통 성공 응답에서 업무 데이터를 꺼낸다.
 * @사용처 같은 파일의 call().
 */
const unwrap = createUnwrapper('휴가 응답을 확인할 수 없습니다.', { strict: true })

/**
 * @description 신청 입력을 검사해 서버로 보낼 값을 만든다. 일수·신청자·상태는 서버가 정하므로 보내지 않는다.
 * @param {Object} input - 유형, 시작일, 종료일, 사유
 * @returns {Object} 서버 요청 본문
 * @throws {Error} 필수값 누락·형식 오류(서버 검증을 대체하지 않는다)
 */
export function buildLeaveRequest(input) {
  const type = leaveTypes.some((item) => item.value === input.type) ? input.type : null
  if (!type) throw new Error('휴가 유형을 선택해 주세요.')
  if (!input.startDate) throw new Error('시작일을 선택해 주세요.')
  const half = type !== 'ANNUAL'
  const endDate = half ? input.startDate : input.endDate
  if (!endDate) throw new Error('종료일을 선택해 주세요.')
  if (endDate < input.startDate) throw new Error('종료일은 시작일보다 빠를 수 없습니다.')
  const reason = (input.reason ?? '').trim()
  if (!hasMaxLength(reason, 500)) throw new Error('사유는 500자 이하로 입력해 주세요.')
  return { type, startDate: input.startDate, endDate, reason }
}

/**
 * @name createLeaveService
 * @param {Object} options - 공통 request, 미리보기 여부, 화면 종료 시 취소할 signal
 * @returns {Object} balance / list / create / cancel / pending / decide 비동기 함수 모음
 */
export function createLeaveService({ request, preview = false, signal }) {
  const call = async (path, options = {}) => unwrap(await request(path, { useResponseMessage: true, signal, ...options }))
  // 미리보기는 서비스 인스턴스 안에서만 유지한다.
  const previewRows = []
  let sequence = 0
  return {
    /** 해당 연도 내 연차 현황. */
    async balance(year) {
      if (!preview) return call(`portal/leaves/balance?year=${year}`)
      const used = previewRows.filter((row) => row.status === 'APPROVED').reduce((sum, row) => sum + row.days, 0)
      const pending = previewRows.filter((row) => row.status === 'REQUESTED').reduce((sum, row) => sum + row.days, 0)
      return { year, total: 15, used, pending, remaining: 15 - used - pending }
    },
    /** 해당 연도(시작일 기준) 내 신청 목록. */
    async list(year) {
      if (!preview) return call(`portal/leaves?year=${year}`)
      return previewRows.filter((row) => row.startDate.startsWith(String(year)))
    },
    /** 신청. 입력 검증 후 서버가 일수를 계산한다. */
    async create(input) {
      const body = buildLeaveRequest(input)
      if (!preview) return call('portal/leaves', { method: 'POST', body })
      const days = body.type === 'ANNUAL' ? 1 : 0.5
      sequence += 1
      const row = { id: sequence, applicantName: null, type: body.type, startDate: body.startDate, endDate: body.endDate,
        days, reason: body.reason, status: 'REQUESTED', decidedBy: null, decidedAt: null, decisionComment: null, createdAt: new Date().toISOString() }
      previewRows.unshift(row)
      return row
    },
    /** 신청 전 미리보기(차감 일수·신청 후 잔여·중복). 저장하지 않는다. */
    async calc({ type, startDate, endDate }) {
      if (!preview) return call(`portal/leaves/calc?type=${encodeURIComponent(type)}&startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`)
      const half = type !== 'ANNUAL'
      let days = 0.5
      if (!half) {
        const start = new Date(`${startDate}T00:00:00+09:00`)
        const end = new Date(`${endDate || startDate}T00:00:00+09:00`)
        days = 0
        for (let date = new Date(start); date <= end; date.setDate(date.getDate() + 1)) {
          const weekday = date.getDay()
          if (weekday !== 0 && weekday !== 6) days += 1
        }
      }
      const used = previewRows.filter((row) => row.status === 'APPROVED').reduce((sum, row) => sum + row.days, 0)
      const pending = previewRows.filter((row) => row.status === 'REQUESTED').reduce((sum, row) => sum + row.days, 0)
      const remainingBefore = 15 - used - pending
      const overlapped = previewRows.some((row) =>
        ['REQUESTED', 'APPROVED'].includes(row.status) &&
        row.startDate <= (endDate || startDate) &&
        row.endDate >= startDate)
      return { type, startDate, endDate, days, remainingBefore, remainingAfter: remainingBefore - days, allowed: remainingBefore >= days && !overlapped, overlapped }
    },
    /** 내 신청 취소. */
    async cancel(id) {
      if (!preview) return call(`portal/leaves/${id}/cancel`, { method: 'PATCH' })
      const row = previewRows.find((item) => item.id === id)
      if (row) row.status = 'CANCELED'
      return null
    },
    /** 처리 대기 목록(관리자). 관리자가 아니면 403 오류가 난다. */
    async pending() {
      if (!preview) return call('portal/leaves/pending')
      return []
    },
    /** 승인·반려(관리자). 반려는 사유가 필요하다. */
    async decide(id, decision, comment = '') {
      if (decision === 'REJECT' && !comment.trim()) throw new Error('반려 사유를 입력해 주세요.')
      if (!preview) return call(`portal/leaves/${id}/decision`, { method: 'PATCH', body: { decision, comment: comment.trim() } })
      return null
    },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 휴가 API 호출과 신청 입력 검증을 한 곳에 모은다. 화면은 경로·응답 형식을 모른다.
 * - 데이터 흐름: leave-screen → buildLeaveRequest(검증) → createLeaveService.create → portal/leaves → 화면 갱신.
 * - 개선점: 일수·잔여 계산은 서버가 한다. 화면은 표시만 하고 계산 결과를 서버로 보내지 않는다(위조 방지).
 * [초보자 핵심 개념]
 * 1) 서버가 계산: 화면이 일수를 계산해 보내면 조작할 수 있다. 서버가 날짜로 다시 계산한다.
 * 2) 날짜 문자열 비교: yyyy-MM-dd 형식은 문자열 비교로도 날짜 순서가 맞아 간단히 시작·종료일을 비교할 수 있다.
 */
