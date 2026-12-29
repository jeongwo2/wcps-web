/**
 * @fileName partner-service.js
 * @description 거래처 관리(CIM_BP_MGT)의 API 호출, 주소 상태, 입력 검증, 이력 문장 변환.
 * @see pages/cim/partner-screen.js, docs/03_Screen_Design/admin/CIM_BP_MGT_PartnerManagement.md
 * @dependencies ../../common/api-response.js, ../../common/validate.js
 * @연계API cim/partners(목록·상세·중복확인·등록·수정·사용변경·이력·엑셀), com/codes/combo?grp_code=BP_TYPE
 * @history 2026.12.28 신규 작성
 */
import { createApiCall } from '../../common/api-response.js'
import { isBusinessNumber } from '../../common/validate.js'

export const PAGE_SIZE = 20
export const MAX_CONTACTS = 10
export const BP_TYPES = Object.freeze([
  { value: 'CUSTOMER', label: '매출처' }, { value: 'SUPPLIER', label: '매입처' }, { value: 'BOTH', label: '매출·매입' },
])
export const NATIONS = Object.freeze([
  { value: 'KR', label: '대한민국' }, { value: 'US', label: '미국' }, { value: 'CN', label: '중국' }, { value: 'JP', label: '일본' }, { value: 'CA', label: '캐나다' },
])
export const USE_OPTIONS = Object.freeze([{ value: 'Y', label: '사용 중' }, { value: 'N', label: '사용중지' }, { value: 'ALL', label: '전체' }])
const ACTION_LABELS = { CREATE: '등록', INSERT: '등록', UPDATE: '수정', USE: '사용 변경', DELETE: '삭제' }
const FIELD_LABELS = {
  bpNm: '거래처명', bpTypeCode: '구분', nationCode: '국가', ceoNm: '대표자', bizTypeNm: '업태', bizItemNm: '종목',
  zipCode: '우편번호', addr: '주소', addrDtl: '상세주소', telNo: '대표전화', useYn: '사용 여부', stopReason: '중지 사유',
}
export const FORM_FIELDS = Object.freeze(['bp_nm', 'bp_type_code', 'nation_code', 'biz_reg_no', 'ceo_nm', 'biz_type_nm', 'biz_item_nm', 'zip_code', 'addr', 'addr_dtl', 'tel_no'])
const CONTACT_FIELDS = ['contact_nm', 'dept_nm', 'tel_no', 'email', 'main_yn']

/** 주소 쿼리 → 조회 조건. 허용하지 않는 값은 기본값(사용 중, 1페이지)을 쓴다. */
export function readPartnerState(search) {
  const query = new URLSearchParams(search)
  const page = Number(query.get('page'))
  const id = Number(query.get('bp_id'))
  return {
    keyword: (query.get('keyword') || '').slice(0, 50),
    bpType: BP_TYPES.some((item) => item.value === query.get('bp_type')) ? query.get('bp_type') : '',
    useYn: USE_OPTIONS.some((item) => item.value === query.get('use_yn')) ? query.get('use_yn') : 'Y',
    page: Number.isInteger(page) && page > 0 ? page : 1,
    bpId: Number.isSafeInteger(id) && id > 0 ? id : null,
  }
}

export function writePartnerState({ keyword, bpType, useYn, page, bpId }) {
  const query = new URLSearchParams()
  if (keyword) query.set('keyword', keyword)
  if (bpType) query.set('bp_type', bpType)
  if (useYn !== 'Y') query.set('use_yn', useYn)
  if (page > 1) query.set('page', String(page))
  if (bpId) query.set('bp_id', String(bpId))
  const value = query.toString()
  return value ? `?${value}` : ''
}

export const emptyPartner = () => ({ ...Object.fromEntries(FORM_FIELDS.map((name) => [name, ''])), nation_code: 'KR', contacts: [] })

/** 서버 상세를 화면 폼 값(문자열)으로 바꾼다. */
export function toForm(detail) {
  return {
    ...Object.fromEntries(FORM_FIELDS.map((name) => [name, detail[name] ?? ''])),
    contacts: (detail.contacts || []).map((row) => ({ contact_id: row.contact_id, ...Object.fromEntries(CONTACT_FIELDS.map((name) => [name, row[name] ?? ''])) })),
  }
}

/** 저장 요청 본문. 앞뒤 공백을 없애고 사업자번호는 숫자만 보낸다. updated_at 은 받은 문자열 그대로 보낸다. */
export function toBody(form, updatedAt) {
  const clean = (value) => String(value ?? '').trim()
  const body = Object.fromEntries(FORM_FIELDS.map((name) => [name, clean(form[name])]))
  body.biz_reg_no = body.biz_reg_no.replaceAll('-', '') || null
  body.contacts = form.contacts.map((row) => ({
    ...(row.contact_id ? { contact_id: row.contact_id } : {}),
    ...Object.fromEntries(CONTACT_FIELDS.map((name) => [name, clean(row[name])])),
  }))
  return updatedAt ? { ...body, updated_at: updatedAt } : body
}

export const isDirty = (origin, form) => JSON.stringify(toBody(origin)) !== JSON.stringify(toBody(form))

/** 칸 아래에 보여 줄 오류. 키는 필드명 또는 contacts.{행}.{필드}. 서버가 같은 검사를 다시 한다. */
export function validatePartner(form, { isNew }) {
  const errors = {}
  const body = toBody(form)
  const required = { bp_nm: '거래처명', bp_type_code: '구분', nation_code: '국가', ceo_nm: '대표자명' }
  for (const [name, label] of Object.entries(required)) if (!body[name]) errors[name] = `${label}을(를) 입력해 주세요.`
  if (isNew && body.nation_code === 'KR') {
    if (!body.biz_reg_no) errors.biz_reg_no = '사업자등록번호를 입력해 주세요.'
    else if (!isBusinessNumber(body.biz_reg_no)) errors.biz_reg_no = '사업자등록번호를 다시 확인해 주세요.'
  }
  if (body.tel_no && !/^[0-9-]+$/.test(body.tel_no)) errors.tel_no = "숫자와 '-'만 입력해 주세요."
  body.contacts.forEach((row, index) => {
    if (!row.contact_nm) errors[`contacts.${index}.contact_nm`] = '담당자 이름을 입력해 주세요.'
    if (row.tel_no && !/^[0-9-]+$/.test(row.tel_no)) errors[`contacts.${index}.tel_no`] = "숫자와 '-'만 입력해 주세요."
    if (row.email && !/^[^\s@]+@[^\s@]+$/.test(row.email)) errors[`contacts.${index}.email`] = '이메일 형식을 확인해 주세요.'
  })
  if (body.contacts.length && body.contacts.filter((row) => row.main_yn === 'Y').length !== 1) errors.contacts = '대표 담당자를 1명 선택해 주세요.'
  return errors
}

/** 이력 한 건을 사람이 읽는 문장으로 바꾼다. 서버는 값 대신 바뀐 항목 이름을 남긴다. */
export function historyText(item) {
  const action = ACTION_LABELS[item.action_code] || item.action_code || '-'
  let after = null
  try { after = JSON.parse(item.after_val) } catch { /* 500자에서 잘린 기록은 항목을 알 수 없다. */ after = null }
  const fields = (after?.changedFields || []).map((name) => FIELD_LABELS[name] || name)
  if (after?.contactsChanged) fields.push('담당자')
  const changed = fields.length ? `${fields.join(', ')} 변경` : ''
  return { action, detail: [changed, item.change_reason ? `사유: ${item.change_reason}` : ''].filter(Boolean).join(' · ') || `${action} 처리` }
}

export function createPartnerService({ request, signal }) {
  const call = createApiCall(request, '처리하지 못했습니다. 잠시 후 다시 시도해 주세요.', { signal, useResponseMessage: true })
  const filters = ({ keyword, bpType, useYn }) => ({ ...(keyword ? { keyword } : {}), ...(bpType ? { bp_type_code: bpType } : {}), use_yn: useYn })
  const id = (value) => `cim/partners/${encodeURIComponent(value)}`
  return {
    async types() {
      const codes = await call('com/codes/combo?grp_code=BP_TYPE')
      return codes?.length ? codes.map((item) => ({ value: item.value, label: item.name })) : [...BP_TYPES]
    },
    list: (state, options) => call(`cim/partners?${new URLSearchParams({ ...filters(state), page: String(state.page), size: String(PAGE_SIZE) })}`, options),
    detail: (bpId, options) => call(id(bpId), options),
    duplicate: (number, options) => call(`cim/partners/duplicate-check?${new URLSearchParams({ biz_reg_no: number })}`, options),
    create: (body) => call('cim/partners', { method: 'POST', body }),
    update: (bpId, body) => call(id(bpId), { method: 'PUT', body }),
    changeUse: (bpId, body) => call(`${id(bpId)}/use`, { method: 'PATCH', body }),
    histories: (bpId, page) => call(`${id(bpId)}/histories?page=${page}&size=${PAGE_SIZE}`),
    exportFile: (state, reason) => request('cim/partners/export', { method: 'POST', body: { reason, ...filters(state) }, responseType: 'blob', useResponseMessage: true, signal }),
  }
}

/** 서버 없이 화면 흐름을 확인하는 메모리 대체 구현. 가상의 값이며 새로 고치면 사라진다. */
export function createPreviewPartnerService() {
  let sequence = 2
  const stamp = () => new Date().toISOString().replace('T', ' ').slice(0, 23)
  const rows = [
    { ...emptyPartner(), bp_id: 1, bp_code: 'BP00000001', bp_nm: '[예시] 대한정밀', bp_type_code: 'BOTH', biz_reg_no: '1234567891', ceo_nm: '예시 대표', use_yn: 'Y', updated_at: '2026-12-28 09:00:00.000', updated_by: 'preview', contacts: [{ contact_id: 1, contact_nm: '예시 담당', dept_nm: '구매', tel_no: '', email: 'sample@example.test', main_yn: 'Y' }] },
    { ...emptyPartner(), bp_id: 2, bp_code: 'BP00000002', bp_nm: '[예시] 서부 유통', bp_type_code: 'CUSTOMER', nation_code: 'US', ceo_nm: '예시 대표', use_yn: 'N', updated_at: '2026-12-28 09:00:00.000', updated_by: 'preview' },
  ]
  const find = (bpId) => {
    const row = rows.find((item) => item.bp_id === bpId)
    if (!row) throw new Error('거래처를 찾을 수 없습니다.')
    return row
  }
  return {
    types: async () => [...BP_TYPES],
    async list({ keyword, bpType, useYn, page }) {
      const word = keyword.trim().toLowerCase()
      const found = rows.filter((row) => (useYn === 'ALL' || row.use_yn === useYn) && (!bpType || row.bp_type_code === bpType) &&
        (!word || `${row.bp_nm} ${row.bp_code}`.toLowerCase().includes(word) || (/\d/.test(word) && String(row.biz_reg_no).startsWith(word.replaceAll('-', '')))))
      return { content: found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), totalCount: found.length, totalPages: Math.ceil(found.length / PAGE_SIZE) }
    },
    detail: async (bpId) => JSON.parse(JSON.stringify(find(bpId))),
    async duplicate(number) {
      const row = rows.find((item) => item.biz_reg_no === number)
      return { duplicated: Boolean(row), bp_id: row?.bp_id, bp_code: row?.bp_code, bp_nm: row?.bp_nm }
    },
    async create(body) {
      sequence += 1
      const row = { ...body, bp_id: sequence, bp_code: `BP${String(sequence).padStart(8, '0')}`, use_yn: 'Y', updated_at: stamp(), updated_by: 'preview' }
      rows.push(row)
      return { bp_id: row.bp_id, bp_code: row.bp_code }
    },
    async update(bpId, body) { Object.assign(find(bpId), body, { updated_at: stamp() }); return { bp_id: bpId } },
    async changeUse(bpId, body) { Object.assign(find(bpId), { use_yn: body.use_yn, updated_at: stamp() }); return { use_yn: body.use_yn } },
    histories: async () => ({ content: [], totalCount: 0, totalPages: 0 }),
    exportFile: async () => { throw new Error('미리보기에서는 엑셀을 내려받을 수 없습니다.') },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 화면이 DOM 만 다루도록 조회 조건, 값 변환, 검증, 이력 문장을 여기에 둔다.
 * - 데이터 흐름: 주소 → readPartnerState → list/detail → toForm → (입력) → validatePartner → toBody → create/update.
 * - 개선점: TODO:[개선안] 국가 목록은 공통코드가 정해지면 조회로 바꾼다.
 * [초보자 핵심 개념]
 * 1) 낙관적 잠금: 읽은 updated_at 을 함께 보내, 그사이 다른 사람이 고쳤으면 저장을 거절하게 한다.
 * 2) 화면 검증은 편의용이며 권한과 값의 최종 판단은 서버가 한다.
 */
