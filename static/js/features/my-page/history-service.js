/**
 * @fileName history-service.js
 * @description 본인 결재·휴가·서비스 신청 이력을 기존 API에서 조회해 연도별로 통합한다.
 * @연계API GET platform/approvals/mine, GET portal/leaves?year=, GET portal/service-requests
 */
import { APPROVAL_EXTRA_TYPE_LABELS, APPROVAL_STATUSES, APPROVAL_TYPES, createPortalService } from '../portal/portal-service.js'
import { createLeaveService, leaveStatusLabels, leaveTypes } from '../leave/leave-service.js'
import { createServiceRequestService, serviceStatuses, serviceTypes } from '../systems/svc-req-service.js'

const approvalStatusLabel = new Map(APPROVAL_STATUSES.map((item) => [item.value, item.label]))
const approvalTypeLabel = new Map([...Object.entries(APPROVAL_EXTRA_TYPE_LABELS), ...APPROVAL_TYPES.map((item) => [item.value, item.label])])
const leaveTypeLabel = new Map(leaveTypes.map((item) => [item.value, item.label]))
const serviceTypeLabel = new Map(serviceTypes.map((item) => [item.value, item.label]))
const serviceStatusLabel = new Map(serviceStatuses.map((item) => [item.value, item.label]))
const combinedStatusLabels = new Map(approvalStatusLabel)
Object.entries(leaveStatusLabels).forEach(([value, label]) => {
  if (!combinedStatusLabels.has(value)) combinedStatusLabels.set(value, label)
})
combinedStatusLabels.set('APPROVED', '승인 완료')
serviceStatuses.forEach(({ value, label }) => {
  if (!combinedStatusLabels.has(value)) combinedStatusLabels.set(value, label)
})

export const historyStatusOptions = Object.freeze(
  [...combinedStatusLabels].map(([value, label]) => Object.freeze({ value, label })),
)

const statusLabel = (value) => combinedStatusLabels.get(value) ?? value

/**
 * @name createHistoryService
 * @param {Object} options - 공통 request, 미리보기 여부, 화면 종료 시 취소할 signal
 * @returns {Object} 연도별 본인 결재·휴가 이력 조회 함수
 */
export function createHistoryService({ request, preview = false, signal } = {}) {
  const portal = createPortalService({ request, preview, signal })
  const leave = createLeaveService({ request, preview, signal })
  const serviceRequests = createServiceRequestService({ request, preview, signal })
  return {
    /**
     * @description 선택 연도의 본인 결재·휴가·서비스 신청 이력을 조회·정렬한다.
     * @사용처 pages/myp/history-screen.js의 load().
     */
    async list(year) {
      const selectedYear = Number(year)
      if (!Number.isInteger(selectedYear) || selectedYear < 2000 || selectedYear > new Date().getFullYear()) {
        throw new Error('조회 연도는 2000년부터 현재 연도까지 입력해 주세요.')
      }
      const [approvals, leaves, requests] = await Promise.all([
        portal.listMyApprovals(),
        leave.list(selectedYear),
        serviceRequests.listMine(),
      ])
      if (!Array.isArray(approvals) || !Array.isArray(leaves) || !Array.isArray(requests)) {
        throw new Error('결재·휴가·서비스 신청 이력 응답을 확인할 수 없습니다.')
      }

      const rows = [
        ...approvals
          .filter((row) => String(row.createdAt ?? '').slice(0, 4) === String(selectedYear))
          .map((row) => ({
            id: `approval-${row.id}`,
            source: 'APPROVAL',
            category: '전자결재',
            date: String(row.createdAt).slice(0, 10),
            title: row.title,
            detail: approvalTypeLabel.get(row.type) ?? row.type,
            status: row.status,
            statusLabel: statusLabel(row.status),
          })),
        ...leaves.map((row) => ({
          id: `leave-${row.id}`,
          source: 'LEAVE',
          category: '휴가',
          date: String(row.createdAt ?? row.startDate).slice(0, 10),
          title: `${leaveTypeLabel.get(row.type) ?? row.type} 신청`,
          detail: row.startDate === row.endDate ? row.startDate : `${row.startDate} ~ ${row.endDate}`,
          status: row.status,
          statusLabel: statusLabel(row.status),
        })),
        ...requests
          .filter((row) => String(row.createdAt ?? '').slice(0, 4) === String(selectedYear))
          .map((row) => ({
            id: `service-${row.id}`,
            source: 'SERVICE',
            category: '서비스 신청',
            date: String(row.createdAt).slice(0, 10),
            title: row.title,
            detail: `${serviceTypeLabel.get(row.type) ?? row.type} · ${row.resultComment || '처리 의견 없음'}`,
            status: row.status,
            statusLabel: serviceStatusLabel.get(row.status) ?? row.status,
          })),
      ]
      return rows.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id))
    },
  }
}
