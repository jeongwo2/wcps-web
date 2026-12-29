/**
 * @fileName form.js
 * @description 거래처 ④기본 정보 ⑤주소·연락 ⑥담당자 입력 영역.
 * @see ../partner-screen.js
 * @dependencies 공통 element·wrappedFormField·format·validate
 * @history 2026.12.28 신규 작성
 */
import { element } from '../../../common/dom.js'
import { formatBusinessNumber } from '../../../common/format.js'
import { wrappedFormField } from '../../../components/form/form-field.js'
import { MAX_CONTACTS, NATIONS } from '../../../features/partners/partner-service.js'

const FIELDS = {
  basic: [['bp_nm', '거래처명', 100, true], ['bp_type_code', '구분', 0, true], ['nation_code', '국가', 0, true], ['biz_reg_no', '사업자번호', 12], ['ceo_nm', '대표자', 50, true], ['biz_type_nm', '업태', 100], ['biz_item_nm', '종목', 100]],
  address: [['zip_code', '우편번호', 5], ['addr', '주소', 200], ['addr_dtl', '상세주소', 100], ['tel_no', '대표전화', 20]],
}
const CONTACT_COLUMNS = [['contact_nm', '이름', 50], ['dept_nm', '부서', 100], ['tel_no', '전화', 20], ['email', '이메일', 100]]

/**
 * @param {Object} options - button, signal, types(구분 목록), onChange(값이 바뀜), onBizNumber(사업자번호 입력)
 * @returns {Object} node, fill, read, showErrors, focus, setReadOnly
 */
export function createPartnerForm({ button, signal, types, onChange, onBizNumber }) {
  const controls = {}
  const errors = {}
  let contacts = []
  let readOnly = false
  let isNew = true
  const contactBody = element('tbody')
  const contactError = element('p', { className: 'field-error', attrs: { role: 'alert' } })
  const dupNotice = element('div', { attrs: { 'aria-live': 'polite' } })

  const options = (items) => items.map((item) => element('option', { text: item.label, attrs: { value: item.value } }))
  function control(name, max) {
    const id = `partner-${name}`
    if (name === 'bp_type_code') return element('select', { className: 'form-control', attrs: { id } }, options([{ value: '', label: '선택' }, ...types]))
    if (name === 'nation_code') return element('select', { className: 'form-control', attrs: { id } }, options(NATIONS))
    return element('input', { className: 'form-control', attrs: { id, type: 'text', maxlength: String(max), autocomplete: 'off' } })
  }
  const field = ([name, label, max, required]) => {
    controls[name] = control(name, max)
    errors[name] = element('p', { className: 'field-error', attrs: { id: `partner-${name}-error`, role: 'alert' } })
    controls[name].setAttribute('aria-describedby', `partner-${name}-error`)
    return element('div', {}, [
      wrappedFormField(label, controls[name], { className: required ? 'form-field is-required' : 'form-field' }),
      errors[name], ...(name === 'biz_reg_no' ? [dupNotice] : []),
    ])
  }
  const section = (title, children) => element('section', {}, [element('h3', { text: title }), ...children])
  const addButton = button('+ 행 추가', () => {
    contacts.push({ contact_nm: '', dept_nm: '', tel_no: '', email: '', main_yn: contacts.length ? 'N' : 'Y' })
    renderContacts()
    contactBody.querySelector('tr:last-child input[type="text"]')?.focus()
    onChange()
  })

  function renderContacts() {
    addButton.disabled = readOnly || contacts.length >= MAX_CONTACTS
    contactBody.replaceChildren(...contacts.map((row, index) => {
      const main = element('input', { attrs: { type: 'radio', name: 'partner-main', 'aria-label': `${index + 1}행 대표 담당자` } })
      main.checked = row.main_yn === 'Y'
      main.disabled = readOnly
      main.addEventListener('change', () => { contacts.forEach((item, at) => { item.main_yn = at === index ? 'Y' : 'N' }); onChange() }, { signal })
      const cells = CONTACT_COLUMNS.map(([name, label, max]) => {
        const input = element('input', { className: 'form-control', attrs: { type: 'text', maxlength: String(max), 'aria-label': `${index + 1}행 ${label}`, 'data-error': `contacts.${index}.${name}` } })
        input.value = row[name] || ''
        input.readOnly = readOnly
        input.addEventListener('input', () => { row[name] = input.value; onChange() }, { signal })
        return element('td', {}, [input])
      })
      const remove = button('×', () => {
        contacts.splice(index, 1)
        if (contacts.length && !contacts.some((item) => item.main_yn === 'Y')) contacts[0].main_yn = 'Y'
        renderContacts()
        onChange()
      })
      remove.setAttribute('aria-label', `${index + 1}행 삭제`)
      remove.disabled = readOnly
      return element('tr', {}, [element('td', {}, [main]), ...cells, element('td', {}, [remove])])
    }))
  }

  const node = element('div', { className: 'partner-form' }, [
    section('기본 정보', [element('div', { className: 'detail-form-grid' }, FIELDS.basic.map(field))]),
    section('주소·연락', [element('div', { className: 'detail-form-grid' }, FIELDS.address.map(field))]),
    section('담당자', [addButton, element('div', { className: 'partner-contacts' }, [element('table', { className: 'simple-table' }, [
      element('caption', { className: 'visually-hidden', text: '담당자' }),
      element('thead', {}, [element('tr', {}, ['대표', '* 이름', '부서', '전화', '이메일', '삭제'].map((text) => element('th', { text, attrs: { scope: 'col' } })))]),
      contactBody,
    ])]), contactError]),
  ])

  node.addEventListener('input', (event) => {
    if (event.target === controls.biz_reg_no) onBizNumber()
    onChange()
  }, { signal })
  node.addEventListener('change', (event) => { if (event.target === controls.nation_code) onBizNumber(); onChange() }, { signal })

  return {
    node,
    dupNotice,
    fill(values, { create, locked }) {
      isNew = create
      readOnly = locked
      for (const [name, item] of Object.entries(controls)) {
        let value = values[name] ?? ''
        if (name === 'biz_reg_no' && /^\d{10}$/.test(value)) value = formatBusinessNumber(value)
        if (item.tagName === 'SELECT' && value && ![...item.options].some((option) => option.value === value)) item.append(element('option', { text: value, attrs: { value } }))
        item.value = value
        item.disabled = item.tagName === 'SELECT' && locked
        if (item.tagName === 'INPUT') item.readOnly = locked || (name === 'biz_reg_no' && !create)
      }
      contacts = values.contacts.map((row) => ({ ...row }))
      dupNotice.replaceChildren()
      this.showErrors({})
      renderContacts()
    },
    read: () => ({ ...Object.fromEntries(Object.entries(controls).map(([name, item]) => [name, item.value])), contacts }),
    isNew: () => isNew,
    showError(name, message) { errors[name].textContent = message },
    /** 칸 아래에 오류를 보여 주고 첫 오류 칸으로 이동한다. */
    showErrors(found) {
      let first = null
      for (const [name, target] of Object.entries(errors)) {
        target.textContent = found[name] || ''
        controls[name].toggleAttribute('aria-invalid', Boolean(found[name]))
        if (found[name]) first ??= controls[name]
      }
      const contactKeys = Object.keys(found).filter((key) => key === 'contacts' || key.startsWith('contacts.'))
      contactError.textContent = [...new Set(contactKeys.map((key) => found[key]))].join(' ')
      if (contactKeys[0]) first ??= contactBody.querySelector(`[data-error="${contactKeys[0]}"]`) || addButton
      first?.focus()
    },
    focus: () => controls.bp_nm.focus(),
  }
}

/*
 * [코드 리뷰]
 * - 기능: 입력칸 생성·값 채우기·읽기·오류 표시. 저장 여부 판단은 화면 파일이 한다.
 * [초보자 핵심 개념]
 * 1) readOnly: 값은 보이고 복사할 수 있지만 고칠 수 없는 상태.
 * 2) 이벤트 위임: 영역 하나에 이벤트를 걸어 안쪽 입력 전체를 감시한다.
 */
