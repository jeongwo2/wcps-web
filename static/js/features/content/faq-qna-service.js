/**
 * @fileName faq-qna-service.js
 * @description 관리자 FAQ와 문의의 상세 및 변경 API를 호출한다.
 * @사용처 faq-qna-mgt-screen.js
 * @history 2026.11.20 관리자 콘텐츠 API 연계
 */
import { createApiStore } from '../admin/api-store.js'
import { createApiCall } from '../../common/api-response.js'

/** 목록과 상세 요청은 공통 HTTP 클라이언트와 서버 인가를 사용한다. */
export function createFaqQnaService({ request, signal }) {
  const call = createApiCall(request, '요청을 처리하지 못했습니다.', { signal })
  const itemPath = (kind, id) => `admin/${kind}/${encodeURIComponent(id)}`
  return {
    faq: createApiStore({
      request, signal, path: 'admin/faqs',
      queryOf: ({ keyword, category }) => ({ keyword, category }),
      rowOf: (row) => row,
      bodyOf: ({ category, question, answer, sortOrder }) => ({ category, question, answer, sortOrder }),
    }),
    inquiries: createApiStore({
      request, signal, path: 'admin/inquiries',
      queryOf: ({ keyword, status }) => ({ keyword, status }),
      rowOf: (row) => row,
    }),
    async detail(kind, id) {
      const data = await call(itemPath(kind, id))
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('상세 응답을 확인할 수 없습니다.')
      return data
    },
    async updateFaq(id, body) {
      await call(itemPath('faqs', id), { method: 'PUT', body })
    },
    async startInquiry(id) {
      await call(`${itemPath('inquiries', id)}/start`, { method: 'PATCH' })
    },
    async answerInquiry(id, answer) {
      await call(`${itemPath('inquiries', id)}/answer`, { method: 'PATCH', body: { answer } })
    },
  }
}

/*
 * [코드 리뷰] 공통 요청과 저장소를 사용하며 상세 응답과 상태 변경을 분리한다.
 * [초보자 핵심 개념] 서버 인가가 최종 권한을 결정한다. 상세 본문은 목록과 별도로 조회한다.
 */
