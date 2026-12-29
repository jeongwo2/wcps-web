/**
 * @fileName user-leave-service.js
 * @description 휴직·복직·퇴사 신청 API(system/user-leaves)를 mountRecordScreen 저장소 모양(list/save)으로 연결한다.
 * @사용처 pages/uom/leave-mgt-screen.js
 * @연계API system/user-leaves (GET 목록, POST 등록, POST {id}/approval·rejection·cancellation)
 * @history 2026.12.22 미리보기 전용 화면을 실제 API 호출로 연결
 */
import { createApiCall } from '../../common/api-response.js'

const PAGE_SIZE = 100 // 서버 PageCondition.MAX_SIZE
const MAX_PAGES = 20 // 화면 전체 로드 상한(2,000건). 초과분은 검색 조건으로 좁혀 조회한다.
const ACTION_PATH = Object.freeze({ approve: 'approval', reject: 'rejection', cancel: 'cancellation' })

/** 서버 응답 행을 화면 열 이름(employeeNumber 등)으로 바꾼다. */
const toRow = (item) => ({
  id: item.leaveId,
  employeeNumber: item.loginId,
  employeeName: item.userNm,
  deptNm: item.deptNm,
  leaveType: item.leaveTypeCode,
  reasonCode: item.reasonCode ?? '',
  reasonDetail: item.reasonDetail ?? '',
  startDate: item.startDate,
  endDate: item.endDate ?? '',
  status: item.statusCode,
  decidedAt: item.decidedAt ? String(item.decidedAt).replace('T', ' ').slice(0, 19) : '',
})

/**
 * @param {Object} options - request: 공통 요청 함수, preview: 미리보기 여부, signal: 화면 수명, previewStore: 미리보기 저장소
 * @returns {Object} list / save / decide
 */
export function createUserLeaveService({ request, preview, signal, previewStore }) {
  const call = createApiCall(request, '휴직·복직·퇴사 요청을 처리하지 못했습니다.', { signal })
  return {
    async list(filters = {}) {
      if (preview) return previewStore.list(filters)
      const rows = []
      for (let page = 1; page <= MAX_PAGES; page += 1) {
        const query = new URLSearchParams({ page: String(page), size: String(PAGE_SIZE) })
        if (filters.keyword) query.set('keyword', filters.keyword)
        if (filters.leaveType) query.set('leaveTypeCode', filters.leaveType)
        if (filters.status) query.set('statusCode', filters.status)
        const data = await call(`system/user-leaves?${query}`)
        if (!data || !Array.isArray(data.content)) throw new Error('휴직·복직·퇴사 목록 응답을 확인할 수 없습니다.')
        rows.push(...data.content.map(toRow))
        if (page >= data.totalPages) break
      }
      return rows
    },
    async save(id, input) {
      if (preview) return previewStore.save(id, input)
      // 서버 요청은 로그인 ID 기준이다. 빈 사유·종료일은 null 로 보낸다(서버 @Pattern 이 빈 문자열을 거부).
      const body = {
        loginId: String(input.employeeNumber || '').trim(),
        leaveTypeCode: input.leaveType,
        reasonCode: input.reasonCode || null,
        reasonDetail: input.reasonDetail || null,
        startDate: input.startDate,
        endDate: input.endDate || null,
      }
      const saved = await call('system/user-leaves', { method: 'POST', body })
      return saved?.leaveId
    },
    /**
     * @description 승인·반려·취소를 처리한다. 미리보기에서는 상태값만 바꾼다.
     * @param {Object} row - 대상 행  @param {'approve'|'reject'|'cancel'} action  @param {string} previewStatus - 미리보기 상태
     */
    async decide(row, action, previewStatus) {
      if (preview) return previewStore.patch(row.id, { status: previewStatus })
      await call(`system/user-leaves/${encodeURIComponent(row.id)}/${ACTION_PATH[action]}`, { method: 'POST' })
    },
  }
}

/*
 * [코드 리뷰] 화면은 저장소(list/save)와 승인 처리(decide)만 호출하고, 서버 응답 변환과 페이지 순회는 이 서비스가 맡는다.
 * [초보자 핵심 개념] 승인 시 사원 상태가 서버에서 바뀌므로 화면은 결과 목록을 다시 조회해 상태를 보여준다.
 */
