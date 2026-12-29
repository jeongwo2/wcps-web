/**
 * @fileName banner-mgt-service.js
 * @description 배너·팝업 관리자 API와 목록 화면 사이의 데이터 계약을 처리한다.
 * @사용처 banner-mgt-screen.js
 * @history 2026.11.20 신규 구현
 */
import { createApiCall } from '../../common/api-response.js'

/** 관리자 API는 배열 목록을 반환하며 변경 요청에는 지정된 필드만 보낸다. */
export function createBannerService({ request, signal }) {
  const path = 'admin/banners'
  const call = createApiCall(request, '요청을 처리하지 못했습니다.', { signal })
  return {
    async list({ type = '' } = {}) {
      const data = await call(type ? `${path}?${new URLSearchParams({ type })}` : path)
      if (!Array.isArray(data)) throw new Error('배너 목록 응답을 확인할 수 없습니다.')
      return data
    },
    async save(id, input) {
      const { type, position, title, content, linkUrl, startDate, endDate, sortOrder } = input
      await call(id ? `${path}/${encodeURIComponent(id)}` : path, {
        method: id ? 'PUT' : 'POST',
        body: { type, position, title, content, linkUrl, startDate, endDate, sortOrder },
      })
    },
    async remove(id) {
      await call(`${path}/${encodeURIComponent(id)}`, { method: 'DELETE' })
    },
  }
}

/*
 * [코드 리뷰] 화면 입력을 API 필드로 제한하고 공통 요청 함수에 전달한다.
 * [초보자 핵심 개념] 목록 배열과 페이징 응답은 다르다. 변경 요청의 CSRF와 서버 인가는 공통 계층이 담당한다.
 */
