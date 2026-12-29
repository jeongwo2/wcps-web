/**
 * @fileName faq-service.js
 * @description 일반 사용자가 FAQ 목록과 상세 답변을 조회한다.
 * @연계API GET portal/faqs, GET portal/faqs/{faqId}
 */
import { describeFieldErrors } from '../../core/api-client.js'
import { hasMaxLength } from '../../common/validate.js'

/** 서버 검증 오류의 필드명 → 화면 표시 이름 */
const FIELD_LABELS = Object.freeze({ category: '분류', keyword: '검색어', page: '페이지', size: '페이지당 건수' })

export const faqCategories = Object.freeze([
  { value: 'HR', label: '인사' },
  { value: 'GA', label: '총무' },
  { value: 'IT', label: 'IT' },
  { value: 'APR', label: '결재' },
  { value: 'STD', label: '표준' },
  { value: 'SEC', label: '보안' },
])

const previewRows = Object.freeze([
  { id: 2031, category: 'HR', question: '연차 신청 후 날짜를 바꾸거나 취소하려면?', answer: '결재가 끝나기 전이면 결재 현황에서 회수한 뒤 다시 신청합니다.\n승인된 연차는 시작일 전날까지 취소 신청을 올리면 됩니다.\n시작일 당일부터는 인사팀 문의가 필요합니다.', updatedAt: '2026-11-02T09:00:00', views: 1120, helpfulCnt: 48, feedbackCnt: 50, tags: ['연차', '휴가'], attachment: { name: '휴가_취소_안내.pdf', size: '320KB' }, relatedMenu: '/pages/myw/leave.html' },
  { id: 2032, category: 'HR', question: '반차와 반반차는 어떻게 다른가요?', answer: '반차는 4시간, 반반차는 2시간을 사용하는 휴가입니다.', updatedAt: '2026-10-28T09:00:00', views: 1042, helpfulCnt: 83, feedbackCnt: 91, tags: ['연차'] },
  { id: 2033, category: 'HR', question: '남은 연차는 어디서 확인하나요?', answer: '내 업무의 휴가 관리 화면에서 잔여 연차와 사용 내역을 확인할 수 있습니다.', updatedAt: '2026-10-26T09:00:00', views: 986, helpfulCnt: 95, feedbackCnt: 100, tags: ['연차'] },
  { id: 2034, category: 'APR', question: '휴가 결재선을 바꿀 수 있나요?', answer: '결재 진행 전 결재선 관리 화면에서 대결 또는 결재선을 변경할 수 있습니다.', updatedAt: '2026-10-23T09:00:00', views: 412, helpfulCnt: 78, feedbackCnt: 100, tags: ['휴가', '결재선'] },
  { id: 2035, category: 'IT', question: 'VPN 접속이 안 될 때는?', answer: 'VPN 클라이언트를 다시 시작하고 사내 네트워크 인증을 확인해 주세요.', updatedAt: '2026-11-18T09:00:00', views: 1512, helpfulCnt: 92, feedbackCnt: 80, tags: ['VPN', '원격'] },
  { id: 2036, category: 'IT', question: '비밀번호를 잊었을 때는?', answer: '내 정보의 비밀번호 변경 메뉴를 이용하거나 인사팀에 초기화를 요청해 주세요.', updatedAt: '2026-11-17T09:00:00', views: 1463, helpfulCnt: 88, feedbackCnt: 80, tags: ['비밀번호'] },
  { id: 2037, category: 'GA', question: '법인카드 영수증 제출 방법은?', answer: '영수증을 촬영해 비품·법인카드 신청 화면에 첨부해 주세요.', updatedAt: '2026-11-15T09:00:00', views: 1310, helpfulCnt: 90, feedbackCnt: 70, tags: ['법인카드'] },
  { id: 2038, category: 'GA', question: '회의실 예약은 어떻게 변경하나요?', answer: '일정·회의 예약 화면에서 예약을 선택하고 시간을 변경할 수 있습니다.', updatedAt: '2026-11-14T09:00:00', views: 1258, helpfulCnt: 87, feedbackCnt: 70, tags: ['회의실'] },
  { id: 2039, category: 'IT', question: '비밀번호 변경 주기는 어떻게 되나요?', answer: '보안 정책에 따라 비밀번호는 90일마다 변경하는 것을 권장합니다.', updatedAt: '2026-10-30T09:00:00', views: 890, helpfulCnt: 94, feedbackCnt: 60, tags: ['비밀번호'] },
  { id: 2040, category: 'SEC', question: '재택근무 보안 수칙을 알려 주세요.', answer: '인증되지 않은 공유기 사용과 문서 외부 반출을 금지합니다.', updatedAt: '2026-10-29T09:00:00', views: 820, helpfulCnt: 91, feedbackCnt: 40, tags: ['재택근무', '보안'] },
  { id: 2041, category: 'HR', question: '휴가 신청 기간은 언제까지 가능한가요?', answer: '휴가 시작일 전날까지 신청할 수 있으며 당일부터는 인사팀에 문의해 주세요.', updatedAt: '2026-10-27T09:00:00', views: 780, helpfulCnt: 82, feedbackCnt: 50, tags: ['휴가'] },
  { id: 2042, category: 'APR', question: '결재 문서를 회수하려면?', answer: '결재 현황 화면에서 결재 대기 문서를 선택해 회수할 수 있습니다.', updatedAt: '2026-10-25T09:00:00', views: 650, helpfulCnt: 80, feedbackCnt: 50, tags: ['결재'] },
])

/**
 * @description 공통 성공 응답을 검증하고 업무 데이터를 반환한다.
 * @사용처 createFaqService()의 목록·상세 조회.
 */
function responseData(response) {
  if (response?.success !== true || response.data === undefined || response.data === null) {
    throw new Error('FAQ 응답을 확인할 수 없습니다.')
  }
  return response.data
}

/** 미리보기 검색 결과를 운영 목록과 같은 형식으로 구성한다. */
function previewList(category, keyword, page, size) {
  const rows = previewRows.filter((row) =>
    (!category || row.category === category) &&
    (!keyword.trim() || `${row.question} ${row.answer}`.toLowerCase().includes(keyword.trim().toLowerCase())))
  return {
    content: rows.slice((page - 1) * size, page * size).map((row) => ({
      id: row.id, category: row.category, question: row.question, answer: null, updatedAt: row.updatedAt,
    })),
    totalCount: rows.length,
    page,
    size,
    totalPages: Math.ceil(rows.length / size),
  }
}

/** 목록 응답의 페이징 구조를 확인한다. */
function validateListResponse(data) {
  if (!Array.isArray(data?.content) || !Number.isSafeInteger(data.totalCount) || data.totalCount < 0 ||
      !Number.isSafeInteger(data.page) || data.page < 1 || !Number.isSafeInteger(data.totalPages) || data.totalPages < 0) {
    throw new Error('FAQ 목록 응답을 확인할 수 없습니다.')
  }
  return data
}

/**
 * @name createFaqService
 * @param {Object} options - 공통 request, 미리보기 여부, 화면 종료 시 취소할 signal
 * @returns {Object} FAQ 목록·상세 조회 함수
 */
export function createFaqService({ request, preview = false, signal } = {}) {
  const call = async (path) => {
    try {
      return responseData(await request(path, { signal, useResponseMessage: true }))
    } catch (error) {
      // 서버 검증 실패는 어느 항목이 왜 틀렸는지 함께 보여 준다(예: "분류: 허용되지 않는 값입니다.")
      const detail = describeFieldErrors(error, FIELD_LABELS)
      if (detail) throw new Error(`${error.message} (${detail})`, { cause: error })
      throw error
    }
  }
  return {
    /**
     * @description 검색 조건과 페이지 정보를 검증해 FAQ 목록을 조회한다.
     * @사용처 pages/cmn/faq-screen.js의 load().
     */
    async list({ category = '', keyword = '', page = 1, size = 10 } = {}) {
      if (category && !faqCategories.some((item) => item.value === category)) throw new Error('FAQ 분류를 확인해 주세요.')
      if (!hasMaxLength(keyword, 50)) throw new Error('검색어는 50자 이하로 입력해 주세요.')
      if (!Number.isInteger(page) || page < 1 || !Number.isInteger(size) || size < 1 || size > 100) {
        throw new Error('목록 페이지 조건을 확인해 주세요.')
      }

      const query = new URLSearchParams({ page: String(page), size: String(size) })
      if (category) query.set('category', category)
      if (keyword.trim()) query.set('keyword', keyword.trim())
      const data = preview
        ? previewList(category, keyword, page, size)
        : await call(`portal/faqs?${query}`)
      return validateListResponse(data)
    },
    /**
     * @description 선택한 FAQ의 답변을 조회한다.
     * @사용처 pages/cmn/faq-screen.js의 openDetail().
     */
    async detail(id) {
      if (id === undefined || id === null || String(id).trim() === '') throw new Error('FAQ를 선택해 주세요.')
      if (preview) {
        const row = previewRows.find((item) => String(item.id) === String(id))
        if (!row) throw new Error('FAQ를 찾을 수 없습니다.')
        return { ...row }
      }
      const data = await call(`portal/faqs/${encodeURIComponent(id)}`)
      if (String(data.id) !== String(id) || typeof data.question !== 'string' || typeof data.answer !== 'string') {
        throw new Error('FAQ 상세 응답을 확인할 수 없습니다.')
      }
      return data
    },
  }
}
