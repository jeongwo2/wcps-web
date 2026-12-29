/**
 * @fileName help-service.js
 * @description 문의 입력·응답 검증, 목록 API 미제공 구분과 메모리 미리보기를 제공한다.
 * @see help-screen.js
 * @dependencies ../../common/validate.js, 호출자가 주입한 공통 request
 * @연계API support/inquiries, {id}, {id}/cancel, {id}/close (서버 구현·배포 여부는 별도 확인)
 * @history 2026.11.20 등록·수정의 동일 입력 검증과 본문 구성 통합
 */
import { hasMaxLength, isRequired } from '../../common/validate.js'

export const inquiryCategories = Object.freeze([
  { value: 'IT', label: 'IT' },
  { value: 'HR', label: '인사' },
  { value: 'GA', label: '총무' },
  { value: 'APPR', label: '결재' },
])
export const inquiryStatuses = Object.freeze([
  { value: 'RECEIVED', step: 1, label: '접수' },
  { value: 'IN_PROGRESS', step: 2, label: '처리 중' },
  { value: 'ANSWERED', step: 3, label: '답변 완료' },
  { value: 'CLOSED', step: 4, label: '종료' },
  { value: 'CANCELED', step: 0, label: '취소' },
])

/**
 * @description 필수 문자열의 공백·길이를 검사하고 앞뒤 공백을 제거한다.
 * @사용처 같은 파일의 create(), update().
 */
function requiredText(value, max, label) {
  if (!isRequired(value) || !hasMaxLength(value, max)) {
    throw new Error(`${label}은(는) 1~${max}자로 입력해 주세요.`)
  }
  return value.trim()
}

/**
 * @description [1 단계] 등록·수정에 같은 입력 기준을 적용하고 전송할 업무 필드만 구성한다.
 * @param {Object} input - 문의 유형, 제목, 본문
 * @returns {Object} 유형 코드와 앞뒤 공백을 제거한 제목·본문
 * @throws {Error} 유형 또는 필수 문자열이 유효하지 않은 경우
 * @사용처 같은 파일의 create(), update(). 수정 전용 필드는 호출부에서 추가한다.
 */
function inquiryBody(input) {
  if (!inquiryCategories.some((item) => item.value === input.typeCode)) throw new Error('문의 유형을 선택해 주세요.')
  return {
    typeCode: input.typeCode,
    title: requiredText(input.title, 100, '제목'),
    body: requiredText(input.body, 2000, '문의 내용'),
  }
}

/**
 * @description 공통 성공 응답을 검사하고 업무 데이터를 추출한다.
 * @사용처 같은 파일의 call().
 */
function responseData(response) {
  if (response?.success !== true || !response.data || typeof response.data !== 'object') {
    throw new Error('문의 응답을 확인할 수 없습니다.')
  }
  return response.data
}

/**
 * 미리보기는 서비스 인스턴스 안에서만 유지하며 실제 문의를 전송하지 않는다.
 * @param {Object} options - 공통 request, preview 여부, 화면 종료 시 취소할 signal
 * @returns {Object} list/get/create/update/cancel/close 비동기 함수 모음
 */
export function createHelpService({ request, preview = false, signal }) {
  let items = preview ? [
    { inquiryId: 'QNA-20261214-058213', typeCode: 'IT', department: 'IT지원팀', title: 'VPN 접속 시 인증서 오류가 나요', body: 'VPN 접속 시 인증서 오류가 반복됩니다.', statusCode: 'RECEIVED', secret: true, createdAt: '2026-12-14T14:20:00', answeredAt: null, commentCount: 0, version: '2026-12-14T14:20:00', answer: null },
    { inquiryId: 'QNA-20261211-058160', typeCode: 'HR', department: '인사총무팀', title: '육아기 단축근무 신청 서류 문의', body: '단축근무 신청 서류와 제출 기한을 문의드립니다.', statusCode: 'IN_PROGRESS', secret: true, createdAt: '2026-12-11T09:30:00', answeredAt: null, commentCount: 1, version: '2026-12-11T09:30:00', answer: null },
    { inquiryId: 'QNA-20261209-058101', typeCode: 'APPR', department: '경영지원팀', title: '대결자 지정 후 결재 알림이 안 와요', body: '12월 7일부터 출장이라 대결자를 박*수 님으로 지정했습니다.\n그런데 대결자에게 결재 요청 알림이 가지 않는다고 합니다.\n- 언제: 2026-12-08(화) 09:30 이후 상신 문서\n- 어떤 화면: 결재선/대결 관리 > 대결 설정\n- 나온 문구: 없음 (알림함에도 표시 안 됨)', statusCode: 'ANSWERED', secret: true, createdAt: '2026-12-09T14:20:00', answeredAt: '2026-12-10T11:05:00', commentCount: 2, version: '2026-12-10T11:05:00', answer: { body: '대결 기간 시작일이 2026-12-09(수)로 저장되어 있어 8일 문서는 대결 대상이 아니었습니다. 시작일을 12-07로 고쳐 저장하면 이후 문서부터 알림이 갑니다.\n이미 상신된 8일 문서 2건은 결재 현황에서 대결자에게 다시 알림을 눌러 주세요.', answeredAt: '2026-12-10T11:05:00', attachment: '대결_기간_수정방법.pdf (210KB)' }, comments: [
      { id: 1, author: '나(본인)', body: '시작일을 고쳤는데 결재 현황에 대결자에게 다시 알림 버튼이 안 보여요.', at: '2026-12-10T13:40:00' },
      { id: 2, author: '담당자 경영지원팀 이*정', body: '해당 버튼은 결재 대기 문서에만 보입니다. 문서 번호를 알려 주시면 담당자가 직접 다시 보내 드리겠습니다.', at: '2026-12-10T15:12:00', staff: true, newAnswer: true },
    ] },
    { inquiryId: 'QNA-20261203-057988', typeCode: 'GA', department: '총무지원팀', title: '주차 등록 차량 변경', body: '주차 등록 차량을 변경하려고 합니다.', statusCode: 'CLOSED', secret: true, createdAt: '2026-12-03T10:20:00', answeredAt: '2026-12-04T11:00:00', commentCount: 0, version: '2026-12-04T11:00:00', answer: null },
    { inquiryId: 'QNA-20261130-057920', typeCode: 'IT', department: 'IT지원팀', title: '메신저 파일 전송 용량 문의', body: '메신저 파일 전송 용량 제한을 문의합니다.', statusCode: 'CANCELED', secret: false, createdAt: '2026-11-30T13:10:00', answeredAt: null, commentCount: 0, version: '2026-11-30T13:10:00', answer: null },
  ] : []
  let sequence = 0
  /**
   * @description 주입된 공통 요청 함수에 업무 경로·옵션을 전달하고 응답 데이터를 해제한다.
   * @사용처 같은 파일의 list(), get(), create().
   */
  const call = async (path, options = {}) => responseData(await request(path, { ...options, signal }))
  /**
   * @description 미리보기 수정·취소·종료에 동일한 상태와 버전 검사를 적용한다(수정·취소는 접수, 종료는 답변 완료).
   * @사용처 같은 서비스 인스턴스의 update(), cancel(), close().
   */
  function editablePreviewItem(id, version, requiredStatus = 'RECEIVED') {
    const item = items.find((row) => row.inquiryId === id)
    if (!item) throw new Error('문의를 찾을 수 없습니다.')
    if (item.statusCode !== requiredStatus || item.version !== version) throw new Error('문의가 변경되었습니다. 다시 조회해 주세요.')
    return item
  }

  /**
   * @description 같은 밀리초에 변경해도 이전 버전보다 늦은 시각을 반환한다.
   * @사용처 미리보기 update(), cancel().
   */
  const nextPreviewVersion = (item) => new Date(Math.max(Date.now(), Date.parse(item.version) + 1)).toISOString()

  return {
    /**
     * @description 검색 조건에 맞는 목록을 조회해 반환한다.
     * @사용처 pages/cmn/help-screen.js의 load() → 반환 객체의 list().
     */
    async list({ page = 1, size = 10, status = '', keyword = '', category = '', department = '', startDate = '', endDate = '', sort = 'activity' } = {}) {
      if (preview) {
        let rows = items.filter((item) =>
          (!status || item.statusCode === status) &&
          (!category || item.typeCode === category) &&
          (!department || item.department === department) &&
          (!keyword.trim() || `${item.inquiryId} ${item.title} ${item.body}`.toLowerCase().includes(keyword.trim().toLowerCase())) &&
          (!startDate || item.createdAt.slice(0, 10) >= startDate) &&
          (!endDate || item.createdAt.slice(0, 10) <= endDate),
        )
        rows = [...rows].sort((a, b) => sort === 'created'
          ? String(b.createdAt).localeCompare(String(a.createdAt))
          : String(b.answer?.answeredAt || b.comments?.at(-1)?.at || b.updatedAt || b.createdAt).localeCompare(String(a.answer?.answeredAt || a.comments?.at(-1)?.at || a.updatedAt || a.createdAt)))
        return { content: rows.slice((page - 1) * size, page * size), totalCount: rows.length, page, size, totalPages: Math.ceil(rows.length / size) }
      }
      const params = new URLSearchParams({ page: String(page), size: String(size) })
      if (status) params.set('statusCode', status)
      if (keyword.trim()) params.set('keyword', keyword.trim())
      let result
      try {
        result = await call(`support/inquiries?${params}`)
      } catch (error) {
        // 목록 경로의 미제공만 구분한다. 상세의 404는 없는 문의일 수 있다.
        if ([404, 405, 501].includes(error.status)) {
          const unavailable = new Error('문의 접수 기능이 아직 연결되지 않았습니다. 서비스 연결 후 이용해 주세요.', { cause: error })
          unavailable.code = 'INQUIRY_UNAVAILABLE'
          throw unavailable
        }
        throw error
      }
      if (!Array.isArray(result.content) || !Number.isSafeInteger(result.totalCount) ||
          !Number.isSafeInteger(result.page) || !Number.isSafeInteger(result.totalPages)) {
        throw new Error('문의 목록 응답을 확인할 수 없습니다.')
      }
      return result
    },
    /**
     * @description 식별자에 해당하는 항목을 조회해 반환한다.
     * @사용처 pages/cmn/help-screen.js의 openDetail() → 반환 객체의 get().
     */
    async get(id) {
      if (preview) {
        const item = items.find((row) => row.inquiryId === id)
        if (!item) throw new Error('문의를 찾을 수 없습니다.')
        return { ...item }
      }
      return call(`support/inquiries/${id}`)
    },
    /**
     * @description 등록 입력을 처리해 새 항목을 생성한다.
     * @사용처 pages/cmn/help-screen.js의 이벤트·목록 콜백 → 반환 객체의 create().
     */
    async create(input) {
      const body = inquiryBody(input)
      if (preview) {
        const version = new Date().toISOString()
        const categoryDepartment = { IT: 'IT지원팀', HR: '인사총무팀', GA: '총무지원팀', APPR: '경영지원팀' }
        const item = { ...body, inquiryId: `QNA-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${String(58214 + ++sequence).padStart(6, '0')}`, statusCode: 'RECEIVED', department: categoryDepartment[body.typeCode] || '일반지원팀', secret: true, createdAt: version, updatedAt: version, version, answer: null, relatedScreenCode: null, commentCount: 0, comments: [] }
        items = [item, ...items]
        return { id: item.inquiryId, version }
      }
      return call('support/inquiries', { method: 'POST', body })
    },
    /**
     * @description 선택 항목의 변경 입력을 저장한다.
     * @사용처 pages/cmn/help-screen.js의 이벤트·목록 콜백 → 반환 객체의 update().
     */
    async update(id, input) {
      const body = {
        ...inquiryBody(input),
        relatedScreenCode: input.relatedScreenCode || null,
        version: input.version,
      }
      if (preview) {
        const item = editablePreviewItem(id, body.version)
        const version = nextPreviewVersion(item)
        Object.assign(item, body, { version, updatedAt: version })
        return { id, version }
      }
      return call(`support/inquiries/${id}`, { method: 'PUT', body })
    },
    /**
     * @description 선택한 문의의 취소를 요청하고 결과를 반환한다.
     * @사용처 pages/cmn/help-screen.js의 cancelInquiry() → 반환 객체의 cancel().
     */
    async cancel(id, version) {
      if (preview) {
        const item = editablePreviewItem(id, version)
        const updated = nextPreviewVersion(item)
        Object.assign(item, { statusCode: 'CANCELED', updatedAt: updated, version: updated })
        return { id, version: updated }
      }
      return call(`support/inquiries/${id}/cancel`, { method: 'PATCH', body: { version } })
    },
    /**
     * @description 답변 완료 문의를 종료(해결됐어요) 처리한다. 상태는 서버가 CLOSED 로 결정한다.
     * @사용처 pages/cmn/help-screen.js의 closeInquiry() → 반환 객체의 close().
     */
    async close(id, version) {
      if (preview) {
        const item = editablePreviewItem(id, version, 'ANSWERED')
        const updated = nextPreviewVersion(item)
        Object.assign(item, { statusCode: 'CLOSED', updatedAt: updated, version: updated })
        return { id, version: updated }
      }
      return call(`support/inquiries/${id}/close`, { method: 'PATCH', body: { version } })
    },
  }
}

/*
 * [코드 리뷰]
 * - 등록·수정 입력은 inquiryBody → 공통 필수값·길이 검증 → 요청 본문 순서로 처리한다.
 * - 수정 전용 필드와 미리보기 버전 검사는 각 작업에 유지한다. 서버 입력·소유자 검증은 별도로 필요하다.
 * [초보자 핵심 개념]
 * 1) 파일 내부 함수는 export하지 않아 다른 화면의 호출 계약을 늘리지 않는다.
 * 2) 객체 전개는 공통 필드에 수정 전용 필드를 추가하며 원본 입력 객체를 바꾸지 않는다.
 */
