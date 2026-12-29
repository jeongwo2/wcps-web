/**
 * @fileName partner-inquiry-service.js
 * @description 거래처 조회(MYW_BP_INQ)·검색 팝업의 API, 주소 상태, 요청 검증. 직원은 찾고 요청만 한다.
 * @see docs/03_Screen_Design/general/MYW_BP_INQ_PartnerInquiry.md, pages/myw/partner-inq-screen.js
 * @연계API portal/partners, portal/partner-requests, com/partners/lookup
 * @history 2026.12.28 신규 작성
 */
import { createApiCall } from '../../common/api-response.js'
import { isBusinessNumber } from '../../common/validate.js'
import { BP_TYPES } from './partner-service.js'

export const PAGE_SIZE = 20
export const REQUEST_STATUS = Object.freeze({ REQUESTED: '결재 중', APPROVED: '반영 완료', REJECTED: '반려', CANCELED: '회수' })
export const PARTNER_FIELDS = Object.freeze(['bp_nm', 'bp_type_code', 'nation_code', 'biz_reg_no', 'ceo_nm', 'biz_type_nm', 'biz_item_nm', 'zip_code', 'addr', 'addr_dtl', 'tel_no'])
export const CONTACT_FIELDS = Object.freeze(['contact_nm', 'dept_nm', 'tel_no', 'email'])

export const typeLabel = (code) => BP_TYPES.find((item) => item.value === code)?.label || code || '-'

/** 숫자만 적힌 검색어나 문서에서 복사한 사업자번호를 판별한다. 거래처명과 코드는 그대로 둔다. */
export function businessNumberDigits(input = '') {
  const value = input.normalize('NFKC').trim().replace(/^사업자\s*(?:등록\s*)?번호\s*[:：]?\s*/, '')
  return /^[\d\s‐‑‒–—―−-]+$/.test(value) ? value.replace(/\D/g, '') : null
}

function inquiryKeyword(input) {
  const value = String(input ?? '').trim()
  return businessNumberDigits(value) ?? value
}

export function readInquiryState(search) {
  const query = new URLSearchParams(search)
  const page = Number(query.get('page'))
  const reqId = Number(query.get('req_id'))
  return {
    tab: query.get('tab') === 'req' ? 'req' : 'find',
    keyword: (query.get('keyword') || '').slice(0, 50),
    bpType: BP_TYPES.some((item) => item.value === query.get('bp_type')) ? query.get('bp_type') : '',
    page: Number.isInteger(page) && page > 0 ? page : 1,
    reqId: Number.isSafeInteger(reqId) && reqId > 0 ? reqId : null,
  }
}

export function writeInquiryState({ tab, keyword, bpType, page, reqId }) {
  const query = new URLSearchParams()
  if (tab === 'req') query.set('tab', 'req')
  if (keyword) query.set('keyword', keyword)
  if (bpType) query.set('bp_type', bpType)
  if (page > 1) query.set('page', String(page))
  if (tab === 'req' && reqId) query.set('req_id', String(reqId))
  const value = query.toString()
  return value ? `?${value}` : ''
}

/** 검색어는 비우거나 2~50자. 숫자만 넣으면 사업자번호로 보고 3자리 이상이어야 한다. */
export function keywordError(keyword) {
  const value = keyword.trim()
  if (!value) return ''
  const digits = businessNumberDigits(value)
  if (digits !== null && digits.length < 3) return '사업자번호는 숫자 3자리 이상 입력해 주세요.'
  if (digits !== null && digits.length > 10) return '사업자번호는 최대 10자리까지 입력할 수 있습니다.'
  return value.length >= 2 ? '' : '검색어는 2자 이상 입력해 주세요.'
}

/** 요청 본문. 앞뒤 공백 제거, 사업자번호는 숫자만, 담당자는 이름이 있을 때 대표 1명으로 보낸다. */
export function toRequestBody({ reqType, bpId, reqReason, partner, updatedAt, contactChanged = true }) {
  const clean = (value) => String(value ?? '').trim()
  const body = Object.fromEntries(PARTNER_FIELDS.map((name) => [name, clean(partner[name])]))
  body.biz_reg_no = (businessNumberDigits(body.biz_reg_no) ?? body.biz_reg_no) || null
  const contact = Object.fromEntries(CONTACT_FIELDS.map((name) => [name, clean(partner[name === 'tel_no' ? 'contact_tel' : name])]))
  body.contacts = reqType === 'CHANGE' && !contactChanged ? null : contact.contact_nm ? [{ ...contact, main_yn: 'Y' }] : []
  if (updatedAt) body.updated_at = updatedAt
  return { req_type_code: reqType, ...(bpId ? { bp_id: bpId } : {}), req_reason: clean(reqReason), partner: body }
}

/** 칸 아래 안내 문구. 서버가 같은 검사를 다시 한다. */
export function validateRequest(form) {
  const errors = {}
  const { partner, req_reason: reason } = toRequestBody(form)
  const required = {
    bp_nm: '거래처명을 입력해 주세요.', bp_type_code: '거래처 구분을 선택해 주세요.',
    nation_code: '국가를 선택해 주세요.', ceo_nm: '대표자명을 입력해 주세요.',
  }
  for (const [name, message] of Object.entries(required)) if (!partner[name]) errors[name] = message
  if (form.reqType === 'NEW' && partner.nation_code === 'KR') {
    if (!partner.biz_reg_no) errors.biz_reg_no = '사업자등록번호를 입력해 주세요.'
    else if (!isBusinessNumber(partner.biz_reg_no)) errors.biz_reg_no = '사업자등록증의 숫자 10자리를 확인해 주세요.'
  }
  if (partner.tel_no && !/^[0-9-]+$/.test(partner.tel_no)) errors.tel_no = "숫자와 '-'만 입력해 주세요."
  if (form.partner.contact_tel && !/^[0-9-]+$/.test(form.partner.contact_tel.trim())) errors.contact_tel = "숫자와 '-'만 입력해 주세요."
  const contactValues = [form.partner.dept_nm, form.partner.contact_tel, form.partner.email]
  if (!String(form.partner.contact_nm || '').trim() && contactValues.some((value) => String(value || '').trim())) errors.contact_nm = '담당자 이름을 입력해 주세요.'
  const email = String(form.partner.email || '').trim()
  if (email && !/^[^\s@]+@[^\s@]+$/.test(email)) errors.email = '이메일 형식을 확인해 주세요.'
  if (reason.length < 5 || reason.length > 200) errors.req_reason = '요청 사유는 5~200자로 입력해 주세요.'
  return errors
}

export function createInquiryService({ request, signal }) {
  const call = createApiCall(request, '처리하지 못했습니다. 잠시 후 다시 시도해 주세요.', { signal, useResponseMessage: true })
  const query = (values) => new URLSearchParams(Object.entries(values).filter(([, value]) => value !== '' && value !== null && value !== undefined).map(([key, value]) => [key, String(value)]))
  const id = (value) => encodeURIComponent(value)
  return {
    search: ({ keyword, bpType, page }, options) => call(`portal/partners?${query({ keyword: inquiryKeyword(keyword), bp_type_code: bpType, page, size: PAGE_SIZE })}`, options),
    detail: (bpId, options) => call(`portal/partners/${id(bpId)}`, options),
    duplicate: (number) => call(`portal/partners/duplicate-check?${query({ biz_reg_no: number })}`),
    createRequest: (body) => call('portal/partner-requests', { method: 'POST', body }),
    requests: ({ status, page, size = PAGE_SIZE }) => call(`portal/partner-requests?${query({ status_code: status, page, size })}`),
    requestDetail: (reqId) => call(`portal/partner-requests/${id(reqId)}`),
    cancel: (reqId) => call(`portal/partner-requests/${id(reqId)}/cancel`, { method: 'POST' }),
    lookup: ({ keyword, bpType, page }) => call(`com/partners/lookup?${query({ keyword: inquiryKeyword(keyword), bp_type_code: bpType, page, size: PAGE_SIZE })}`),
  }
}

/** 서버 없이 화면 흐름을 확인하는 메모리 대체 구현(가상의 값). */
export function createPreviewInquiryService() {
  const partners = [
    { bp_id: 1, bp_code: 'BP00000001', bp_nm: '[예시] 대한정밀', bp_type_code: 'BOTH', nation_code: 'KR', biz_reg_no: '1234567891', ceo_nm: '예시 대표', biz_type_nm: '제조', biz_item_nm: '부품', zip_code: '00000', addr: '서울시 예시구 예시로 1', addr_dtl: '2층', tel_no: '02-000-0000', main_contact: { contact_nm: '예시 담당', dept_nm: '구매팀', tel_no_masked: '010-****-0000', email: 'sample@example.test' } },
  ]
  const requests = []
  const page = (rows, number, size = PAGE_SIZE) => ({ content: rows.slice((number - 1) * size, number * size), totalCount: rows.length, totalPages: Math.ceil(rows.length / size), has_next: rows.length > number * size })
  const match = ({ keyword, bpType }) => {
    const word = inquiryKeyword(keyword).toLowerCase()
    return partners.filter((row) => (!bpType || row.bp_type_code === bpType) &&
      (!word || `${row.bp_nm} ${row.bp_code}`.toLowerCase().includes(word) || (/\d/.test(word) && row.biz_reg_no.startsWith(word.replaceAll('-', '')))))
  }
  const find = (list, key, value) => {
    const row = list.find((item) => item[key] === value)
    if (!row) throw new Error('대상을 찾을 수 없습니다.')
    return row
  }
  return {
    search: async (state) => page(match(state), state.page),
    lookup: async (state) => page(match(state), state.page),
    detail: async (bpId) => ({ ...find(partners, 'bp_id', bpId) }),
    async duplicate(number) {
      const row = partners.find((item) => item.biz_reg_no === number)
      const pending = requests.some((item) => item.status_code === 'REQUESTED' && item.partner.biz_reg_no === number)
      return { duplicated: Boolean(row), pending, bp_id: row?.bp_id, bp_nm: row?.bp_nm }
    },
    async createRequest(body) {
      const reqId = requests.length + 1
      const now = new Date().toISOString().replace('T', ' ').slice(0, 16)
      requests.unshift({ ...body, req_id: reqId, req_no: `REQ-PREVIEW-${String(reqId).padStart(4, '0')}`, bp_nm: body.partner.bp_nm, status_code: 'REQUESTED', created_at: now, applied_at: null, aprv_doc_id: null })
      return { req_id: reqId, req_no: requests[0].req_no, status_code: 'REQUESTED' }
    },
    requests: async ({ status, page: number, size = PAGE_SIZE }) => page(requests.filter((item) => !status || item.status_code === status), number, size),
    async requestDetail(reqId) {
      const row = find(requests, 'req_id', reqId)
      return { req: { ...row }, cancelable: row.status_code === 'REQUESTED' ? 'Y' : 'N', reject_reason: null }
    },
    async cancel(reqId) {
      find(requests, 'req_id', reqId).status_code = 'CANCELED'
      return { req_id: reqId, status_code: 'CANCELED' }
    },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 화면이 DOM 만 다루도록 조회 조건·검증·요청 본문을 여기에 둔다. 담당자 전화는 서버가 가려 내려준다.
 * [초보자 핵심 개념]
 * 1) 마스터는 화면에서 바꾸지 않고 '요청'만 만든다. 반영은 결재 승인 뒤 서버가 한다.
 * 2) 미리보기 대체 구현: 서버 없이 같은 함수 이름으로 화면을 확인한다.
 */
