/**
 * @fileName partner-screen.js
 * @description 거래처 관리(CIM_BP_MGT). 조회 조건, 목록, 상세 입력, 저장·사용중지·이력·엑셀.
 * @see docs/03_Screen_Design/admin/CIM_BP_MGT_PartnerManagement.md
 * @중요기능 주소 상태 복원, 이탈 확인, 사업자번호 검증·중복 확인, 동시 수정 안내
 * @dependencies features/partners/partner-service.js, ./partner/form.js, ./partner/popups.js
 * @연계API partner-service.js 참고
 * @history 2026.12.28 신규 작성
 */
import { element } from '../../common/dom.js'
import { formatBusinessNumber } from '../../common/format.js'
import { isBusinessNumber } from '../../common/validate.js'
import { createButtonFactory } from '../../components/form/button.js'
import { wrappedFormField, selectControl, formInput, withAllOption } from '../../components/form/form-field.js'
import { badge, createFeedback, dataGrid, renderPager, todayKey } from '../../components/kit/screen-kit.js'
import { createModal } from '../../components/ui/modal.js'
import { panel } from '../../components/ui/panel.js'
import { downloadBlob } from '../../components/widgets/download.js'
import {
  USE_OPTIONS, createPartnerService, createPreviewPartnerService, emptyPartner, isDirty, readPartnerState, toBody, toForm, validatePartner, writePartnerState,
} from '../../features/partners/partner-service.js'
import { createPartnerForm } from './partner/form.js'
import { createPartnerPopups } from './partner/popups.js'

const DUP_DELAY_MS = 300
const displayNumber = (value) => (/^\d{10}$/.test(value || '') ? formatBusinessNumber(value) : value || '-')

/** 화면을 구성하고 정리 함수를 반환한다. */
export function mount({ container, request, preview, signal: routeSignal }) {
  const lifecycle = new AbortController()
  const { signal } = lifecycle
  const service = preview ? createPreviewPartnerService() : createPartnerService({ request, signal })
  const button = createButtonFactory(signal)
  const modal = createModal()
  const feedback = createFeedback()
  const popups = createPartnerPopups({ modal, button, signal, service })
  let state = readPartnerState(window.location.search)
  let rows = []
  let total = 0
  let selected = null // 저장된 거래처 상세. 신규면 null
  let origin = null // 마지막으로 읽은 폼 값. null 이면 상세 영역이 비어 있다.
  let form = null
  let listRequest
  let detailRequest
  let dupTimer
  let saving = false

  const syncUrl = (push = false) => window.history[push ? 'pushState' : 'replaceState'](null, '', `${window.location.pathname}${writePartnerState(state)}`)
  const dirty = () => Boolean(origin && form && isDirty(origin, form.read()))
  const canLeave = async () => !dirty() || popups.confirmDiscard()

  // ② 조회 조건
  const keyword = formInput('search', { id: 'partner-keyword', attrs: { maxlength: '50', placeholder: '명·코드·사업자번호' } })
  const typeFilter = selectControl('partner-type-filter', [{ value: '', label: '전체' }])
  const useFilter = selectControl('partner-use-filter', [...USE_OPTIONS])
  function fillFilters() {
    keyword.value = state.keyword
    typeFilter.value = state.bpType
    useFilter.value = state.useYn
  }
  const searchForm = element('form', { className: 'partner-search-grid', attrs: { 'aria-label': '거래처 검색 조건' } }, [
    wrappedFormField('검색어', keyword), wrappedFormField('구분', typeFilter), wrappedFormField('상태', useFilter),
    element('div', { className: 'search-actions' }, [
      button('초기화', () => { keyword.value = ''; typeFilter.value = ''; useFilter.value = 'Y' }),
      element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } }),
    ]),
  ])
  searchForm.addEventListener('submit', (event) => {
    event.preventDefault()
    state = { ...state, keyword: keyword.value.trim(), bpType: typeFilter.value, useYn: useFilter.value, page: 1 }
    syncUrl(true)
    void loadList()
  }, { signal })

  // ③ 목록
  const count = element('span', { className: 'muted', attrs: { role: 'status' } })
  const list = element('div', { attrs: { 'aria-live': 'polite' } })
  const pages = element('div')
  const excelButton = button('엑셀', () => popups.reason({
    title: '엑셀 내려받기', min: 5, submitText: '내려받기',
    lines: [`대상 ${total}건(현재 조회 조건). 담당자 연락처가 포함될 수 있어 접속기록이 남습니다.`],
    run: async (reason) => {
      downloadBlob(await service.exportFile(state, reason), `partners-${todayKey().replaceAll('-', '')}.xlsx`)
      feedback.show('엑셀을 내려받았습니다.')
    },
  }))
  excelButton.disabled = true

  function renderList() {
    list.replaceChildren(dataGrid([
      { title: '코드', render: (row) => row.bp_code },
      { title: '거래처명', render: (row) => button(row.bp_nm, () => void select(row.bp_id), 'text-button') },
      { title: '사업자번호', render: (row) => displayNumber(row.biz_reg_no) },
      { title: '상태', render: (row) => badge(row.use_yn === 'Y' ? '사용' : '중지', row.use_yn === 'Y' ? '' : 'status-LEAVE') },
    ], rows, { caption: '거래처 목록', emptyText: '조회 결과가 없습니다. 조건을 바꾸거나 [+ 신규 등록]을 누르세요.', rowKey: (row) => row.bp_id, selectedKey: selected?.bp_id }))
  }
  list.addEventListener('keydown', (event) => {
    if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return
    const items = [...list.querySelectorAll('tbody .text-button')]
    const next = items[items.indexOf(document.activeElement) + (event.key === 'ArrowDown' ? 1 : -1)]
    if (next) { event.preventDefault(); next.focus() }
  }, { signal })

  async function loadList() {
    listRequest?.abort()
    listRequest = new AbortController()
    const current = listRequest.signal
    count.textContent = '조회 중'
    excelButton.disabled = true
    try {
      const data = await service.list(state, { signal: current })
      if (signal.aborted || current.aborted) return
      rows = data.content
      total = data.totalCount
      count.textContent = `총 ${total}건`
      excelButton.disabled = !total
      renderList()
      renderPager(pages, { page: state.page, totalPages: Math.max(1, data.totalPages) }, (page) => { state = { ...state, page }; syncUrl(true); void loadList() }, signal)
    } catch (error) {
      if (signal.aborted || current.aborted) return
      rows = []
      count.textContent = ''
      pages.replaceChildren()
      list.replaceChildren(element('p', { text: error.message }), button('다시 시도', () => void loadList()))
    }
  }

  // ④⑤⑥ 상세와 ⑦ 저장 줄
  const detail = element('div')
  const updated = element('span', { className: 'muted' })
  const code = element('code')
  const historyButton = button('변경이력', () => popups.history(selected))
  const useButton = button('사용중지', () => toggleUse())
  const cancelButton = button('취소', () => { form.fill(origin, { create: !selected, locked: false }); refreshButtons() })
  const saveButton = button('저장', () => void save(), 'button')

  function refreshButtons() {
    const changed = dirty()
    historyButton.hidden = useButton.hidden = !selected
    useButton.textContent = selected?.use_yn === 'N' ? '다시 사용' : '사용중지'
    cancelButton.disabled = !changed || saving
    saveButton.disabled = !changed || saving
    saveButton.textContent = saving ? '처리 중' : '저장'
  }
  function showEmpty(message = '왼쪽에서 거래처를 고르거나 [+ 신규 등록]을 누르세요.') {
    selected = null
    origin = null
    state = { ...state, bpId: null }
    detail.replaceChildren(element('p', { className: 'muted', text: message }))
  }
  function showForm(values) {
    origin = values
    code.textContent = selected ? selected.bp_code : '(자동)'
    updated.textContent = selected ? `최종수정 ${String(selected.updated_at).slice(0, 16)} (${selected.updated_by || '-'})` : ''
    form.fill(values, { create: !selected, locked: false })
    detail.replaceChildren(
      element('div', { className: 'partner-detail__head' }, [element('span', {}, ['코드 ', code]), historyButton]),
      form.node,
      element('div', { className: 'partner-detail__actions' }, [updated, element('div', { className: 'search-actions' }, [useButton, cancelButton, saveButton])]),
    )
    refreshButtons()
  }
  async function open(bpId) {
    detailRequest?.abort()
    detailRequest = new AbortController()
    const current = detailRequest.signal
    try {
      const data = await service.detail(bpId, { signal: current })
      if (signal.aborted || current.aborted) return
      selected = data
      state = { ...state, bpId: data.bp_id }
      syncUrl()
      showForm(toForm(data))
      renderList()
    } catch (error) {
      if (signal.aborted || current.aborted) return
      showEmpty(error.message)
      syncUrl()
    }
  }
  async function select(bpId) {
    if (await canLeave()) await open(bpId)
  }
  async function create() {
    if (!(await canLeave())) return
    detailRequest?.abort()
    selected = null
    state = { ...state, bpId: null }
    syncUrl()
    showForm(emptyPartner())
    renderList()
    form.focus()
  }

  /** 신규일 때 사업자번호 10자리가 되면 검증번호를 확인하고 잠시 뒤 중복을 확인한다. */
  function checkNumber() {
    clearTimeout(dupTimer)
    form.dupNotice.replaceChildren()
    if (!form.isNew()) return
    const values = form.read()
    const number = values.biz_reg_no.replaceAll('-', '').trim()
    form.showError('biz_reg_no', '')
    if (number.length !== 10 || values.nation_code !== 'KR') return
    if (!isBusinessNumber(number)) { form.showError('biz_reg_no', '사업자등록번호를 다시 확인해 주세요.'); return }
    dupTimer = setTimeout(() => void showDuplicate(number), DUP_DELAY_MS)
  }
  async function showDuplicate(number) {
    try {
      const found = await service.duplicate(number)
      if (signal.aborted || form.read().biz_reg_no.replaceAll('-', '').trim() !== number || !found?.duplicated) return
      form.dupNotice.replaceChildren(
        element('p', { className: 'field-error', text: `이미 등록된 거래처입니다: ${found.bp_nm}(${found.bp_code})` }),
        button('그 거래처 보기', () => void select(found.bp_id), 'text-button'),
      )
    } catch (error) {
      if (!signal.aborted) form.showError('biz_reg_no', error.message)
    }
  }

  async function save() {
    if (saving) return
    const values = form.read()
    const found = validatePartner(values, { isNew: !selected })
    form.showErrors(found)
    if (Object.keys(found).length) return
    saving = true
    refreshButtons()
    try {
      const result = selected
        ? await service.update(selected.bp_id, toBody(values, selected.updated_at))
        : await service.create(toBody(values))
      if (signal.aborted) return
      origin = null
      await Promise.all([loadList(), open(result.bp_id)])
      feedback.show('저장했습니다.')
    } catch (error) {
      if (signal.aborted) return
      if (error.code === 'BP-E409-DUP') await showDuplicate(values.biz_reg_no.replaceAll('-', '').trim())
      // 서버 검증 필드명(bpNm)을 화면 필드명(bp_nm)으로 바꿔 칸 아래에 보여 준다.
      if (error.fieldErrors?.length) {
        form.showErrors(Object.fromEntries(error.fieldErrors.map(({ field, message }) => [
          field.replace(/\[(\d+)\]/g, '.$1').replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`), message,
        ])))
      }
      feedback.show(error.message, true)
    } finally {
      saving = false
      if (!signal.aborted && origin) refreshButtons()
    }
  }

  function toggleUse() {
    const next = selected.use_yn === 'Y' ? 'N' : 'Y'
    const title = next === 'N' ? '거래처 사용중지' : '거래처 다시 사용'
    popups.reason({
      title, min: 2, submitText: next === 'N' ? '사용중지' : '다시 사용',
      lines: [next === 'N'
        ? `'${selected.bp_nm}(${selected.bp_code})'을 사용중지합니다. 검색 팝업에서 더 이상 고를 수 없으며, 이미 만든 문서에는 그대로 보입니다.`
        : `'${selected.bp_nm}(${selected.bp_code})'을 다시 사용합니다.`,
      ...(dirty() ? ['저장하지 않은 입력은 버려집니다.'] : [])],
      run: async (reason) => {
        await service.changeUse(selected.bp_id, { use_yn: next, reason, updated_at: selected.updated_at })
        const id = selected.bp_id
        origin = null
        await Promise.all([loadList(), open(id)])
        feedback.show(next === 'N' ? '사용중지했습니다.' : '다시 사용합니다.')
      },
    })
  }

  window.addEventListener('beforeunload', (event) => { if (dirty()) event.preventDefault() }, { signal })
  window.addEventListener('popstate', () => {
    state = readPartnerState(window.location.search)
    fillFilters()
    void loadList()
    if (state.bpId && state.bpId !== selected?.bp_id) void open(state.bpId)
  }, { signal })

  container.append(element('div', { className: 'portal-page partner-page' }, [
    element('div', { className: 'management-heading' }, [element('h1', { text: '거래처 관리' })]),
    ...(preview ? [element('p', { className: 'notice', text: '미리보기 데이터입니다. 변경 내용은 현재 브라우저 화면에서만 유지됩니다.' })] : []),
    feedback.node,
    element('section', { className: 'search-box' }, [searchForm]),
    element('div', { className: 'partner-split' }, [
      panel('거래처 목록', [element('div', { className: 'partner-list__tools' }, [count, element('div', { className: 'search-actions' }, [button('+ 신규 등록', () => void create(), 'button'), excelButton])]), list, pages]),
      panel('거래처 정보', [detail]),
    ]),
    modal.element,
  ]))
  fillFilters()
  showEmpty()
  const initialId = readPartnerState(window.location.search).bpId

  // 구분 코드는 입력 폼에도 필요하므로 먼저 읽는다. 실패하면 화면의 기본 구분을 쓴다.
  void service.types().catch(() => null).then((types) => {
    if (signal.aborted) return
    const items = types || [{ value: 'CUSTOMER', label: '매출처' }, { value: 'SUPPLIER', label: '매입처' }, { value: 'BOTH', label: '매출·매입' }]
    typeFilter.replaceChildren(...withAllOption(items).map((item) => element('option', { text: item.label, attrs: { value: item.value } })))
    fillFilters()
    form = createPartnerForm({ button, signal, types: items, onChange: refreshButtons, onBizNumber: checkNumber })
    void loadList()
    if (initialId) void open(initialId)
  })

  function dispose() {
    lifecycle.abort()
    listRequest?.abort()
    detailRequest?.abort()
    clearTimeout(dupTimer)
  }
  routeSignal?.addEventListener('abort', dispose, { once: true })
  return () => { routeSignal?.removeEventListener('abort', dispose); dispose() }
}

/*
 * [코드 리뷰]
 * - 기능: 설계서 ②~⑧ 영역. 버튼 권한(create/update/export)은 화면에 정보가 없어 서버가 403 으로 막는다.
 * - 데이터 흐름: 주소 → 목록 → 상세(origin) → 입력(dirty) → 저장 → 목록·상세 재조회.
 * - 개선점: TODO:[개선안] 세션이 버튼 권한을 주면 [신규 등록]·[저장]·[엑셀]을 숨긴다.
 * [초보자 핵심 개념]
 * 1) dirty: 읽은 값(origin)과 지금 입력이 다른 상태.
 * 2) AbortController: 늦게 도착한 이전 응답이 화면을 덮지 않게 취소한다.
 */
