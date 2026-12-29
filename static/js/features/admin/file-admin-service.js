/**
 * @fileName file-admin-service.js
 * @description 관리자 첨부파일 목록·통계·논리 삭제 API를 공통 요청으로 호출한다.
 * @사용처 pages/csm/file-mgt-screen.js
 * @연계API admin/files, admin/files/stats, DELETE admin/files/{fileId}
 */
import { unwrapApiResponse } from '../../common/api-response.js'
function assertPage(data) {
  if (!data || !Array.isArray(data.content) || !Number.isSafeInteger(data.totalCount) ||
      !Number.isSafeInteger(data.page) || !Number.isSafeInteger(data.size) || !Number.isSafeInteger(data.totalPages)) {
    throw new Error('첨부파일 목록 응답 형식이 올바르지 않습니다.')
  }
  return data
}

function assertStats(data) {
  if (!data || !Number.isSafeInteger(data.activeCount) || !Number.isSafeInteger(data.deletedCount) ||
      !Number.isSafeInteger(data.activeBytes) || !Array.isArray(data.byRefType) || !Array.isArray(data.byExtension)) {
    throw new Error('첨부파일 현황 응답 형식이 올바르지 않습니다.')
  }
  return data
}

/** @param {Object} options 공통 request 함수와 AbortSignal @returns {Object} 파일 관리 서비스 */
export function createFileAdminService({ request, signal }) {
  if (typeof request !== 'function') throw new TypeError('공통 요청 함수가 필요합니다.')
  async function call(path, options = {}) {
    const response = await request(path, { signal, useResponseMessage: true, ...options })
    return unwrapApiResponse(response, '첨부파일 요청을 처리하지 못했습니다.', { strict: true })
  }
  return {
    async list({ keyword = '', refType = '', deleted = '', page = 1, size = 20 } = {}) {
      const query = new URLSearchParams({ page: String(page), size: String(size) })
      if (keyword) query.set('keyword', keyword)
      if (refType) query.set('refType', refType.toUpperCase())
      if (deleted) query.set('deleted', deleted)
      return assertPage(await call(`admin/files?${query}`))
    },
    async stats() {
      const data = assertStats(await call('admin/files/stats'))
      const usageIsValid = (items) => items.every((row) =>
        typeof row.key === 'string' && Number.isSafeInteger(row.count) && row.count >= 0 &&
        Number.isSafeInteger(row.bytes) && row.bytes >= 0)
      if (!usageIsValid(data.byRefType) || !usageIsValid(data.byExtension)) {
        throw new Error('첨부파일 현황 데이터 형식을 확인할 수 없습니다.')
      }
      return data
    },
    async remove(id) {
      if (!Number.isSafeInteger(Number(id)) || Number(id) <= 0) throw new TypeError('올바른 첨부파일을 선택해 주세요.')
      await call(`admin/files/${encodeURIComponent(id)}`, { method: 'DELETE' })
    },
  }
}

/*
 * [코드 리뷰] 첨부파일 관리 API 계약을 검증하고 실제 파일 경로나 본문을 브라우저에 전달하지 않는다.
 * [초보자 핵심 개념] 목록 응답은 페이지 메타데이터와 현재 페이지 내용으로 함께 검증한다.
 */
