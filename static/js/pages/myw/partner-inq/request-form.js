/**
 * @fileName request-form.js
 * @description ⑦ 거래처 등록·변경 요청 팝업.
 * @see ../partner-inq-screen.js
 * @history 2026.12.28 신규 작성
 */
import { element } from '../../../common/dom.js'
import { formatBusinessNumber } from '../../../common/format.js'
import { isBusinessNumber } from '../../../common/validate.js'
import { wrappedFormField } from '../../../components/form/form-field.js'
import { businessNumberDigits, toRequestBody, validateRequest } from '../../../features/partners/partner-inquiry-service.js'
import { BP_TYPES, NATIONS } from '../../../features/partners/partner-service.js'

// [이름, 라벨, 길이, 필수]
const FIELDS = [
  ['bp_nm', '거래처명', 100, true], ['bp_type_code', '구분', 0, true], ['nation_code', '국가', 0, true], ['biz_reg_no', '사업자번호', 12, false],
  ['ceo_nm', '대표자', 50, true], ['biz_type_nm', '업태', 100], ['biz_item_nm', '종목', 100], ['zip_code', '우편번호', 5], ['addr', '주소', 200], ['addr_dtl', '상세주소', 100],
  ['tel_no', '대표전화', 20], ['contact_nm', '담당자', 50], ['dept_nm', '부서', 100], ['contact_tel', '담당자 전화', 20], ['email', '이메일', 100],
]

export function createRequestPopup({ modal, button, signal, service, onDone, onExisting }) {
  let isDirty = () => false

  /** 입력한 내용이 있으면 확인한 뒤 닫는다. [X]·Esc 도 같은 확인을 거친다. */
  const askClose = () => !isDirty() || window.confirm('입력한 내용이 사라집니다. 닫을까요?')
  const closeButton = modal.element.querySelector('.modal-close')
  closeButton.addEventListener('click', (event) => { if (!askClose()) event.stopImmediatePropagation() }, { capture: true, signal })
  modal.element.addEventListener('cancel', (event) => { if (!askClose()) event.preventDefault() }, { signal })
  modal.element.addEventListener('click', (event) => {
    if (event.target === modal.element && !askClose()) event.stopImmediatePropagation()
  }, { capture: true, signal })
  modal.element.addEventListener('close', () => { isDirty = () => false }, { signal })

  return function open({ original = null, name = '', number = '' } = {}) {
    const reqType = original ? 'CHANGE' : 'NEW'
    const contact = original?.main_contact
    // 마스킹된 담당자 전화는 원본이 아니므로 채우지 않는다.
    const initial = { ...Object.fromEntries(FIELDS.map(([key]) => [key, original?.[key] ?? ''])), nation_code: original?.nation_code || 'KR', contact_nm: contact?.contact_nm || '', dept_nm: contact?.dept_nm || '', email: contact?.email || '' }
    if (!original) {
      initial.bp_nm = name
      initial.biz_reg_no = number
    }
    if (/^\d{10}$/.test(initial.biz_reg_no)) initial.biz_reg_no = formatBusinessNumber(initial.biz_reg_no)
    const controls = {}
    const errors = {}
    const changed = {}
    const notice = element('p', { className: 'muted', attrs: { role: 'status' } })
    const options = (items) => items.map((item) => element('option', { text: item.label, attrs: { value: item.value } }))
    let blocked = false
    let checkedNumber = ''
    let checking = false
    let sending = false
    let checkSequence = 0

    const fields = FIELDS.map(([key, label, max, required]) => {
      const id = `request-${key}`
      const control = key === 'bp_type_code' ? element('select', { className: 'form-control', attrs: { id } }, options([{ value: '', label: '선택' }, ...BP_TYPES]))
        : key === 'nation_code' ? element('select', { className: 'form-control', attrs: { id } }, options(NATIONS))
          : element('input', { className: 'form-control', attrs: { id, type: key === 'email' ? 'email' : 'text', maxlength: String(max), autocomplete: 'off', ...(key.includes('tel') ? { inputmode: 'tel' } : {}), ...(key === 'biz_reg_no' || key === 'zip_code' ? { inputmode: 'numeric' } : {}) } })
      control.value = initial[key]
      if (key === 'biz_reg_no' && original) control.readOnly = true
      controls[key] = control
      errors[key] = element('p', { className: 'field-error', attrs: { id: `${id}-error`, role: 'alert' } })
      control.setAttribute('aria-describedby', errors[key].id)
      changed[key] = element('span', { className: 'partner-changed', text: '' })
      const needsMark = required || (key === 'biz_reg_no' && !original && controls.nation_code.value === 'KR')
      if (needsMark) control.setAttribute('aria-required', 'true')
      return element('div', {}, [wrappedFormField(label, control, { className: needsMark ? 'form-field is-required' : 'form-field' }), changed[key], errors[key], ...(key === 'biz_reg_no' ? [notice] : [])])
    })
    const reason = element('textarea', { className: 'form-control', attrs: { id: 'request-reason', rows: '2', maxlength: '200', 'aria-required': 'true', 'aria-describedby': 'partner-reason-count request-reason-error', placeholder: '예: 신규 납품 계약 (5~200자)' } })
    const reasonCount = element('p', { className: 'muted', text: '0 / 200자', attrs: { id: 'partner-reason-count' } })
    errors.req_reason = element('p', { className: 'field-error', attrs: { id: 'request-reason-error', role: 'alert' } })
    controls.req_reason = reason

    const differs = () => FIELDS.filter(([key]) => controls[key].value !== String(initial[key]))
    const read = () => ({
      reqType, bpId: original?.bp_id, updatedAt: original?.updated_at, reqReason: reason.value,
      contactChanged: differs().some(([key]) => ['contact_nm', 'dept_nm', 'contact_tel', 'email'].includes(key)),
      partner: Object.fromEntries(FIELDS.map(([key]) => [key, controls[key].value])),
    })
    isDirty = () => differs().length > 0 || reason.value.trim() !== ''

    const submit = button('결재 요청', () => void send(), 'button')

    /** 신규일 때 10자리가 되면 검증번호 → 중복·요청 중 확인. */
    async function checkNumber() {
      if (original) return
      const digits = businessNumberDigits(controls.biz_reg_no.value)
      const currentNumber = digits ?? controls.biz_reg_no.value.trim()
      if (currentNumber === checkedNumber) return
      checkedNumber = currentNumber
      const sequence = ++checkSequence
      blocked = false
      checking = false
      submit.disabled = sending
      notice.textContent = ''
      errors.biz_reg_no.textContent = ''
      controls.biz_reg_no.removeAttribute('aria-invalid')
      if (digits?.length !== 10 || controls.nation_code.value !== 'KR') return
      if (!isBusinessNumber(digits)) {
        errors.biz_reg_no.textContent = '사업자등록증의 숫자 10자리를 확인해 주세요.'
        controls.biz_reg_no.setAttribute('aria-invalid', 'true')
        return
      }
      checking = true
      submit.disabled = true
      notice.textContent = '사업자등록번호 중복을 확인하는 중입니다.'
      try {
        const found = await service.duplicate(digits)
        if (signal.aborted || sequence !== checkSequence || !body.isConnected) return
        blocked = Boolean(found.duplicated || found.pending)
        submit.disabled = sending || blocked
        notice.textContent = ''
        if (blocked) controls.biz_reg_no.setAttribute('aria-invalid', 'true')
        if (found.duplicated) {
          errors.biz_reg_no.textContent = found.bp_nm ? `이미 등록된 거래처입니다. ${found.bp_nm}` : '이미 등록된 거래처입니다.'
          if (found.bp_id && onExisting) notice.append(button('기존 거래처 보기', () => {
            if (!askClose()) return
            modal.close()
            onExisting(found.bp_id)
          }))
        }
        else if (found.pending) errors.biz_reg_no.textContent = '같은 사업자등록번호의 요청이 결재 중입니다.'
        else notice.textContent = '확인됨: 등록된 거래처가 없습니다.'
      } catch (failure) {
        if (!signal.aborted && sequence === checkSequence) {
          checkedNumber = ''
          notice.textContent = ''
          errors.biz_reg_no.textContent = failure.message
        }
      } finally {
        if (sequence === checkSequence) {
          checking = false
          submit.disabled = blocked || sending
        }
      }
    }

    async function send() {
      if (sending || blocked) return
      if (checking) return
      const values = read()
      const found = validateRequest(values)
      if (original && !differs().length) found.req_reason = '바꾼 항목이 없습니다. 바꿀 내용을 입력해 주세요.'
      if (original && values.contactChanged && !values.partner.contact_nm.trim()) found.contact_nm = '담당자 이름을 입력해 주세요.'
      let first = null
      for (const [key, node] of Object.entries(errors)) {
        node.textContent = found[key] || ''
        if (found[key]) controls[key]?.setAttribute('aria-invalid', 'true')
        else controls[key]?.removeAttribute('aria-invalid')
        if (found[key]) first ??= controls[key]
      }
      if (first) { first.focus(); return }
      if (!original && values.partner.nation_code === 'KR' && !checkedNumber) {
        await checkNumber()
        if (!checkedNumber || blocked || signal.aborted || !body.isConnected) return
      }
      sending = true
      submit.disabled = true
      submit.textContent = '처리 중'
      try {
        const result = await service.createRequest(toRequestBody(values))
        if (signal.aborted) return
        isDirty = () => false
        modal.close()
        onDone(result)
      } catch (failure) {
        if (signal.aborted) return
        errors.req_reason.textContent = failure.message
        submit.disabled = blocked
        submit.textContent = '결재 요청'
      } finally {
        sending = false
      }
    }

    const body = element('div', { className: 'partner-request' }, [
      element('div', { className: 'form-area detail-form-grid', attrs: { role: 'group', 'aria-label': '거래처 요청 입력' } }, [
        ...fields,
        element('div', { className: 'partner-request-reason' }, [
          wrappedFormField('요청 사유', reason, { className: 'form-field is-required' }), reasonCount, errors.req_reason,
        ]),
      ]),
      element('p', { className: 'muted', text: '결재선: 기준정보 담당자 (양식 BP_REQ)' }),
      element('div', { className: 'modal-actions' }, [button('취소', () => { if (askClose()) modal.close() }), submit]),
    ])
    body.addEventListener('input', (event) => {
      if (event.target === reason) reasonCount.textContent = `${reason.value.length} / 200자`
      for (const [key] of FIELDS) changed[key].textContent = original && controls[key].value !== String(initial[key]) ? '변경' : ''
      if (event.target === controls.biz_reg_no) void checkNumber()
    }, { signal })
    body.addEventListener('change', (event) => {
      if (event.target !== controls.nation_code) return
      const required = !original && controls.nation_code.value === 'KR'
      controls.biz_reg_no.closest('.form-field')?.classList.toggle('is-required', required)
      if (required) controls.biz_reg_no.setAttribute('aria-required', 'true')
      else controls.biz_reg_no.removeAttribute('aria-required')
      checkedNumber = ''
      void checkNumber()
    }, { signal })
    if (!original) {
      controls.biz_reg_no.addEventListener('paste', (event) => {
        const digits = businessNumberDigits(event.clipboardData?.getData('text') ?? '')
        if (digits?.length !== 10) return
        event.preventDefault()
        controls.biz_reg_no.value = formatBusinessNumber(digits)
        void checkNumber()
      }, { signal })
      controls.biz_reg_no.addEventListener('blur', () => {
        const digits = businessNumberDigits(controls.biz_reg_no.value)
        if (digits?.length === 10) controls.biz_reg_no.value = formatBusinessNumber(digits)
      }, { signal })
    }
    modal.open(original ? '거래처 변경 요청' : '거래처 등록 요청', body)
    controls.bp_nm.focus()
    if (!original && number) void checkNumber()
  }
}
