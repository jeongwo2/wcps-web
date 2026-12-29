/**
 * @fileName concurrent-service.js
 * @description 겸직 업무 API와 사용자·부서·직책 선택 정보를 연결한다.
 * @사용처 인사발령 관리 > 겸직 탭(concurrent-screen.js)
 * @연계API admin/concurrent-posts, system/users, system/departments/options, system/employees/code-options
 * @history 2026.11.20 신규 구현
 */
import { createEmployeeService } from '../employees/employee-service.js'
import { createUserAuthorityService } from '../permissions/map-usr-service.js'
import { createPreviewStore } from '../admin/preview-store.js'
import { todayKey } from '../../common/date.js'
import { createApiCall } from '../../common/api-response.js'

const PREVIEW_ROWS = [
  { id: 1, userId: 1002, userName: '개발담당자', deptId: 3, deptName: '운영팀', dutyCode: 'PO00003',
    startDate: '2026-01-01', endDate: '', remark: '운영 업무 지원', active: true },
]

/**
 * @param {Object} options 공통 요청 함수와 화면 수명
 * @returns {Object} 목록·선택 정보·저장·해제 함수
 */
export function createConcurrentService({ request, preview, signal }) {
  const users = createUserAuthorityService({ request, preview, signal })
  const employees = createEmployeeService({ request, preview, signal })
  const memory = preview ? createPreviewStore('UOM_CONCURRENT_MGT', PREVIEW_ROWS) : null
  const call = createApiCall(request, '겸직 요청을 처리하지 못했습니다.', { signal })
  return {
    async options() {
      const [departments, codes] = await Promise.all([users.departments(), employees.codeOptions()])
      if (!Array.isArray(departments) || !Array.isArray(codes)) throw new Error('선택 목록 응답을 확인할 수 없습니다.')
      return { departments, duties: codes.filter((item) => item.groupCode === 'DUTY_CODE') }
    },
    searchUsers(keyword, page = 1) {
      return users.search({ keyword, page, size: 20, statusCode: 'ACTIVE' })
    },
    async list({ deptId = '', activeOnly = false } = {}) {
      if (preview) {
        const today = todayKey()
        const rows = (await memory.list())
          .filter((row) => !deptId || String(row.deptId) === String(deptId))
          .map((row) => ({ ...row, active: row.startDate <= today && (!row.endDate || row.endDate >= today) }))
        return activeOnly ? rows.filter((row) => row.active) : rows
      }
      const query = new URLSearchParams({ activeOnly: String(activeOnly) })
      if (deptId) query.set('deptId', deptId)
      const rows = await call(`admin/concurrent-posts?${query}`)
      if (!Array.isArray(rows)) throw new Error('겸직 목록 응답을 확인할 수 없습니다.')
      return rows
    },
    async save(id, input, labels) {
      const { userId, deptId, dutyCode, startDate, endDate, remark } = input
      if (preview) {
        const today = todayKey()
        await memory.save(id, { ...input, ...labels, active: startDate <= today && (!endDate || endDate >= today) })
        return
      }
      const body = { dutyCode, startDate, endDate: endDate || null, remark: remark || null }
      if (!id) Object.assign(body, { userId, deptId })
      await call(id ? `admin/concurrent-posts/${encodeURIComponent(id)}` : 'admin/concurrent-posts', {
        method: id ? 'PUT' : 'POST', body,
      })
    },
    async remove(id) {
      if (preview) return memory.remove(id)
      await call(`admin/concurrent-posts/${encodeURIComponent(id)}`, { method: 'DELETE' })
    },
  }
}

/*
 * [코드 리뷰] 사용자 검색과 코드 옵션은 기존 서비스를 쓰고 겸직 요청만 화면 전용 서비스에 둔다.
 * [초보자 핵심 개념] 수정 API는 사용자·부서를 바꾸지 않는다. 서버 인가와 기간 중복 검증이 최종 기준이다.
 */
