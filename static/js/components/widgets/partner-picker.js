/**
 * @fileName partner-picker.js
 * @description 공통 '거래처 찾기' 팝업(COM_BP_SEARCH_POP). 값을 돌려주기만 한다.
 * @see docs/03_Screen_Design/general/MYW_BP_INQ_PartnerInquiry.md ⑧
 * @dependencies 공통 element·modal·dataGrid·form-field, partner-inquiry-service.js
 * @연계API GET com/partners/lookup
 * @history 2026.12.28 신규 작성
 */
import { element } from '../../common/dom.js'
import { formatBusinessNumber } from '../../common/format.js'
import { businessNumberDigits, createInquiryService, createPreviewInquiryService, keywordError } from '../../features/partners/partner-inquiry-service.js'
import { BP_TYPES } from '../../features/partners/partner-service.js'
import { createButtonFactory } from '../form/button.js'
import { formInput, selectControl, withAllOption, wrappedFormField } from '../form/form-field.js'
import { dataGrid } from '../kit/screen-kit.js'
import { createModal } from '../ui/modal.js'

/**
 * 거래처를 고르게 한다. 고르면 onSelect({ bp_id, bp_code, bp_nm, biz_reg_no }) 를 부르고 닫는다.
 * @param {Object} options - request 또는 service, preview, keyword, bpType, onSelect
 */
export function openPartnerPicker({ request, service, preview = false, keyword = '', bpType = '', onSelect }) {
  const lifecycle = new AbortController()
  const { signal } = lifecycle
  const api = service || (preview ? createPreviewInquiryService() : createInquiryService({ request, signal }))
  const opener = document.activeElement
  const button = createButtonFactory(signal)
  const modal = createModal()
  const input = formInput('search', { id: 'picker-keyword', attrs: { maxlength: '50', placeholder: '거래처명·코드·사업자번호', 'aria-describedby': 'picker-search-status' } })
  input.value = keyword
  const type = selectControl('picker-type', withAllOption([...BP_TYPES]))
  type.value = bpType
  const message = element('p', { className: 'muted', attrs: { id: 'picker-search-status', role: 'status' } })
  const list = element('div', { className: 'partner-table' })
  const more = button('더 보기', () => void load(false))
  const choose = button('선택', () => pick(), 'button')
  let rows = []
  let page = 1
  let chosen = null
  let conditions
  let loading = false

  function pick() {
    if (!chosen) return
    const { bp_id: id, bp_code: code, bp_nm: name, biz_reg_no: number } = chosen
    modal.close()
    onSelect({ bp_id: id, bp_code: code, bp_nm: name, biz_reg_no: number })
  }
  function select(row) {
    chosen = row
    choose.disabled = false
    list.querySelectorAll('tbody tr').forEach((tr, index) => tr.classList.toggle('is-selected', rows[index] === row))
  }
  function render() {
    list.replaceChildren(dataGrid([
      { title: '코드', render: (row) => row.bp_code },
      { title: '거래처명', render: (row) => {
        const item = button(row.bp_nm, () => select(row), 'text-button')
        item.addEventListener('dblclick', () => { select(row); pick() }, { signal })
        item.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); select(row); pick() } }, { signal })
        return item
      } },
      { title: '사업자번호', render: (row) => (/^\d{10}$/.test(row.biz_reg_no || '') ? formatBusinessNumber(row.biz_reg_no) : '-') },
      { title: '대표자', render: (row) => row.ceo_nm },
    ], rows, { caption: '거래처 검색 결과', emptyText: '찾는 거래처가 없습니다.' }))
  }
  async function load(reset) {
    if (loading) return
    if (reset) {
      const error = input.value.trim() ? keywordError(input.value) : '거래처명·코드·사업자번호 중 하나를 입력해 주세요.'
      if (error) {
        input.setAttribute('aria-invalid', 'true')
        message.textContent = error
        input.focus()
        return
      }
      input.removeAttribute('aria-invalid')
      const digits = businessNumberDigits(input.value)
      if (digits?.length === 10) input.value = formatBusinessNumber(digits)
      conditions = { keyword: digits ?? input.value.trim(), bpType: type.value }
      page = 1
      rows = []
      chosen = null
      choose.disabled = true
      more.hidden = true
      list.replaceChildren()
    }
    loading = true
    more.disabled = true
    message.textContent = '조회 중'
    try {
      const data = await api.lookup({ ...conditions, page })
      if (signal.aborted) return
      rows = [...rows, ...data.content]
      page += 1
      more.hidden = !data.has_next
      message.textContent = ''
      render()
    } catch (failure) {
      if (!signal.aborted) message.textContent = failure.message
    } finally {
      loading = false
      more.disabled = false
    }
  }
  input.addEventListener('paste', (event) => {
    const digits = businessNumberDigits(event.clipboardData?.getData('text') ?? '')
    if (digits?.length !== 10) return
    event.preventDefault()
    input.value = formatBusinessNumber(digits)
    input.removeAttribute('aria-invalid')
    message.textContent = ''
  }, { signal })
  list.addEventListener('keydown', (event) => {
    if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return
    const items = [...list.querySelectorAll('tbody .text-button')]
    const next = items[items.indexOf(document.activeElement) + (event.key === 'ArrowDown' ? 1 : -1)]
    if (next) { event.preventDefault(); next.focus(); next.click() }
  }, { signal })

  const form = element('form', { className: 'search-box partner-picker-search-grid', attrs: { 'aria-label': '거래처 검색 조건' } }, [
    wrappedFormField('검색어', input), wrappedFormField('구분', type),
    element('div', { className: 'search-actions' }, [element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } })]),
  ])
  form.addEventListener('submit', (event) => { event.preventDefault(); void load(true) }, { signal })
  more.hidden = true
  choose.disabled = true
  document.body.append(modal.element)
  modal.element.addEventListener('close', () => { lifecycle.abort(); modal.element.remove(); opener?.focus() }, { once: true })
  modal.open('거래처 찾기', element('div', {}, [
    form, message, list, more,
    element('div', { className: 'modal-actions' }, [button('취소', () => modal.close()), choose]),
  ]))
  if (keyword) void load(true)
}
