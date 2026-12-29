/**
 * @fileName partner-inq-screen.js
 * @description 거래처 조회(MYW_BP_INQ). 거래처 찾기·상세(읽기 전용)·등록/변경 요청·내 요청·회수.
 * @see docs/03_Screen_Design/general/MYW_BP_INQ_PartnerInquiry.md
 * @dependencies features/partners/partner-inquiry-service.js, ./partner-inq/request-form.js
 * @연계API partner-inquiry-service.js 참고
 * @history 2026.12.28 신규 작성
 */
import { element } from '../../common/dom.js'
import { formatBusinessNumber } from '../../common/format.js'
import { createButtonFactory } from '../../components/form/button.js'
import { formInput, selectControl, withAllOption, wrappedFormField } from '../../components/form/form-field.js'
import { badge, createFeedback, dataGrid, renderPager } from '../../components/kit/screen-kit.js'
import { createModal } from '../../components/ui/modal.js'
import { panel } from '../../components/ui/panel.js'
import { pagePaths } from '../../config/page-paths.js'
import { getSession } from '../../core/auth/session.js'
import {
  REQUEST_STATUS, businessNumberDigits, createInquiryService, createPreviewInquiryService, keywordError, readInquiryState, typeLabel, writeInquiryState,
} from '../../features/partners/partner-inquiry-service.js'
import { BP_TYPES } from '../../features/partners/partner-service.js'
import { createRequestPopup } from './partner-inq/request-form.js'

const businessNumber = (value) => (/^\d{10}$/.test(value || '') ? formatBusinessNumber(value) : value || '-')
const dateTime = (value) => (value ? String(value).replace('T', ' ').slice(0, 16) : '-')
const STATUS_TONE = { REQUESTED: '', APPROVED: '', REJECTED: 'status-LEAVE', CANCELED: 'status-LEAVE' }
const APPROVAL_TABS = { REQUESTED: 'progress', APPROVED: 'completed', REJECTED: 'returned', CANCELED: 'returned' }

export function mount({ container, request, preview, href, signal: routeSignal }) {
  const lifecycle = new AbortController()
  const { signal } = lifecycle
  const service = preview ? createPreviewInquiryService() : createInquiryService({ request, signal })
  const button = createButtonFactory(signal)
  const modal = createModal()
  const cancelModal = createModal()
  const feedback = createFeedback()
  const openRequest = createRequestPopup({
    modal, button, signal, service,
    onExisting(bpId) {
      selectTab('find')
      void showPartner(bpId)
    },
    onDone(result) {
      feedback.show(`요청했습니다. (${result.req_no})`)
      state = { ...state, tab: 'req', reqId: result.req_id }
      requestsLoaded = true
      statusFilter.value = ''
      selectTab('req')
      void loadRequests(1)
      void showRequest(result.req_id)
      void loadPending()
    },
  })
  let state = readInquiryState(window.location.search)
  let listRequest
  let detailRequest
  let requestListGeneration = 0
  let requestDetailGeneration = 0
  const syncUrl = () => window.history.replaceState(window.history.state, '', `${window.location.pathname}${writeInquiryState(state)}`)
  const failed = (error, retry) => element('div', {}, [element('p', { text: error.message }), button('다시 시도', retry)])
  const recent = element('div', { className: 'partner-recent', attrs: { 'aria-label': '최근 본 거래처' } })
  const loginId = getSession().user?.loginId
  const recentKey = !preview && loginId ? `wcps:MYW_BP_INQ:recent:${loginId}` : null
  let viewed = []
  try {
    if (recentKey) {
      const saved = JSON.parse(window.localStorage.getItem(recentKey) || '[]')
      if (Array.isArray(saved)) viewed = saved.filter((row) => Number.isSafeInteger(row?.id) && typeof row.name === 'string').slice(0, 5)
    }
  } catch {
    // 저장소가 차단된 환경에서도 현재 화면의 최근 조회는 유지한다.
  }
  function renderRecent() {
    recent.hidden = viewed.length === 0
    recent.replaceChildren(element('span', { className: 'muted', text: '최근 본 거래처' }),
      ...viewed.map((row) => button(row.name, () => void showPartner(row.id), 'button button-secondary')))
  }
  function recordRecent(id, name) {
    viewed = [{ id, name }, ...viewed.filter((row) => row.id !== id)].slice(0, 5)
    try { if (recentKey) window.localStorage.setItem(recentKey, JSON.stringify(viewed)) }
    catch { /* 비어 있는 영구 저장소는 목록 조회를 막지 않는다. */ }
    renderRecent()
  }

  // ③ 조회 조건
  const keyword = formInput('search', { id: 'inq-keyword', attrs: { maxlength: '50', placeholder: '거래처명·코드·사업자번호' } })
  const typeFilter = selectControl('inq-type', withAllOption([...BP_TYPES]))
  const keywordMessage = element('p', { className: 'field-error', attrs: { id: 'inq-keyword-error', role: 'alert' } })
  keyword.setAttribute('aria-describedby', keywordMessage.id)
  keyword.addEventListener('input', () => {
    keyword.removeAttribute('aria-invalid')
    keywordMessage.textContent = ''
  }, { signal })
  keyword.addEventListener('paste', (event) => {
    const digits = businessNumberDigits(event.clipboardData?.getData('text') ?? '')
    if (digits?.length !== 10) return
    event.preventDefault()
    keyword.value = businessNumber(digits)
    keyword.removeAttribute('aria-invalid')
    keywordMessage.textContent = ''
  }, { signal })
  const searchForm = element('form', { className: 'partner-search-grid', attrs: { 'aria-label': '거래처 검색 조건' } }, [
    wrappedFormField('검색어', keyword), wrappedFormField('구분', typeFilter),
    element('div', { className: 'search-actions' }, [
      button('초기화', () => {
        keyword.value = ''; typeFilter.value = ''; keywordMessage.textContent = ''
        keyword.removeAttribute('aria-invalid')
        state = { ...state, keyword: '', bpType: '', page: 1 }
        syncUrl()
        resetResults()
        keyword.focus()
      }),
      element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } }),
    ]),
  ])
  searchForm.addEventListener('submit', (event) => {
    event.preventDefault()
    keywordMessage.textContent = keywordError(keyword.value)
    if (keywordMessage.textContent) { keyword.setAttribute('aria-invalid', 'true'); keyword.focus(); return }
    keyword.removeAttribute('aria-invalid')
    const digits = businessNumberDigits(keyword.value)
    if (digits?.length === 10) keyword.value = businessNumber(digits)
    state = { ...state, keyword: keyword.value.trim(), bpType: typeFilter.value, page: 1 }
    syncUrl()
    void search()
  }, { signal })

  // ④ 목록 ⑤ 상세
  const count = element('span', { className: 'muted', attrs: { role: 'status' } })
  const list = element('div', { className: 'partner-table', attrs: { 'aria-live': 'polite' } })
  const pages = element('div')
  const detail = element('div')
  const detailAction = element('div', { className: 'partner-page-action partner-detail-action', attrs: { hidden: '' } })
  const detailPanel = panel('거래처 상세', [detail], { action: detailAction })
  const detailTitle = detailPanel.querySelector('h2')
  const back = button('< 목록', () => {
    detailPanel.closest('.partner-split').classList.remove('is-detail')
    list.querySelector('.text-button')?.focus()
  })
  back.classList.add('partner-back')
  detailPanel.prepend(back)
  const emptyDetail = () => {
    detailRequest?.abort()
    detail.closest('.partner-split')?.classList.remove('is-detail')
    detailTitle.textContent = '거래처 상세'
    detailAction.hidden = true
    detailAction.replaceChildren()
    detail.replaceChildren(element('p', { className: 'muted', text: '목록에서 거래처를 고르면 상세 정보가 보입니다.' }))
  }
  function resetResults() {
    listRequest?.abort()
    count.textContent = ''
    pages.replaceChildren()
    list.replaceChildren(element('p', { className: 'muted', text: '검색어나 구분을 정하고 [조회]를 누르세요.' }))
    emptyDetail()
  }
  async function search() {
    listRequest?.abort()
    listRequest = new AbortController()
    const current = listRequest.signal
    count.textContent = '조회 중'
    emptyDetail()
    try {
      const data = await service.search(state, { signal: current })
      if (signal.aborted || current.aborted) return
      count.textContent = `총 ${data.totalCount}건`
      if (!data.totalCount) {
        pages.replaceChildren()
        const digits = businessNumberDigits(state.keyword)
        const byNumber = digits !== null
        const byName = !byNumber && state.keyword && !/^BP\d+$/i.test(state.keyword)
        list.replaceChildren(element('p', { text: '찾는 거래처가 없습니다.' }),
          ...(state.bpType ? [element('p', { className: 'muted', text: '구분을 [전체]로 바꿔 다시 찾아보세요.' })] : []),
          button(byName ? '이 이름으로 등록 요청' : digits?.length === 10 ? '이 번호로 등록 요청' : '등록 요청',
            () => openRequest({ name: byName ? state.keyword : '', number: digits?.length === 10 ? digits : '' }), 'button'))
        return
      }
      list.replaceChildren(dataGrid([
        { title: '코드', render: (row) => row.bp_code },
        { title: '거래처명', render: (row) => element('div', {}, [
          button(row.bp_nm, () => void showPartner(row.bp_id), 'text-button'),
          ...(row.ceo_nm ? [element('small', { className: 'partner-mobile-representative muted', text: `대표 ${row.ceo_nm}` })] : []),
        ]) },
        { title: '사업자번호', render: (row) => businessNumber(row.biz_reg_no) },
        { title: '구분', render: (row) => typeLabel(row.bp_type_code) },
      ], data.content, { caption: '거래처 목록' }))
      renderPager(pages, { page: state.page, totalPages: Math.max(1, data.totalPages ?? Math.ceil(data.totalCount / 20)) }, (next) => { state = { ...state, page: next }; syncUrl(); void search() }, signal)
    } catch (error) {
      if (signal.aborted || current.aborted) return
      count.textContent = ''
      pages.replaceChildren()
      list.replaceChildren(failed(error, () => void search()))
    }
  }
  async function copy(value) {
    try {
      await window.navigator.clipboard.writeText(value)
      feedback.show('복사했습니다.')
    } catch {
      feedback.show('복사하지 못했습니다. 번호를 직접 선택해 복사해 주세요.', true)
    }
  }
  async function showPartner(bpId) {
    detailRequest?.abort()
    detailRequest = new AbortController()
    const current = detailRequest.signal
    try {
      const data = await service.detail(bpId, { signal: current })
      if (signal.aborted || current.aborted) return
      const contact = data.main_contact
      const number = businessNumber(data.biz_reg_no)
      const business = [data.biz_type_nm, data.biz_item_nm].filter(Boolean).join(' / ')
      const address = [data.zip_code ? `(${data.zip_code})` : '', data.addr, data.addr_dtl].filter(Boolean).join(' ')
      const issuance = [
        ['상호', data.bp_nm], ['사업자번호', number], ['대표자', data.ceo_nm], ['업태/종목', business], ['주소', address],
      ].filter(([, value]) => value && value !== '-').map(([label, value]) => `${label} ${value}`).join('\n')
      const rows = [
        ['구분', typeLabel(data.bp_type_code)],
        ['사업자번호', number, data.biz_reg_no ? button('복사', () => void copy(number), 'button button-secondary', { 'aria-label': '사업자번호 복사' }) : null],
        ['대표자', data.ceo_nm],
        ['업태/종목', business],
        ['주소', address, button('발행용 정보 전체 복사', () => void copy(issuance)), 'partner-fact--address'],
        ['대표전화', data.tel_no],
        ['대표 담당자', contact ? [contact.contact_nm, contact.dept_nm ? `(${contact.dept_nm})` : '', contact.tel_no_masked, contact.email].filter(Boolean).join(' ') : ''],
      ]
      detailTitle.replaceChildren(document.createTextNode(data.bp_nm),
        element('small', { className: 'partner-detail-code muted', text: data.bp_code }))
      detailAction.replaceChildren(button('변경 요청', () => openRequest({ original: data }), 'button'))
      detailAction.hidden = false
      detail.replaceChildren(element('dl', { className: 'partner-facts' }, rows.flatMap(([label, value, action, modifier]) => [
        element('dt', { text: label }),
        element('dd', { className: ['partner-fact', modifier].filter(Boolean).join(' ') }, [
          element('span', { text: value || '-' }), ...(action ? [action] : []),
        ]),
      ])))
      detail.closest('.partner-split')?.classList.add('is-detail')
      recordRecent(bpId, data.bp_nm)
      if (back.getClientRects().length) back.focus()
    } catch (error) {
      if (signal.aborted || current.aborted) return
      if (error.status === 404) {
        viewed = viewed.filter((row) => row.id !== bpId)
        renderRecent()
        feedback.show('더 이상 사용하지 않는 거래처입니다.', true)
      } else {
        feedback.show(error.message, true)
      }
    }
  }

  // ⑥ 내 요청
  const statusFilter = selectControl('inq-status', withAllOption(Object.entries(REQUEST_STATUS).map(([value, label]) => ({ value, label }))))
  const requestList = element('div', { className: 'partner-table', attrs: { 'aria-live': 'polite' } })
  const requestPages = element('div')
  const requestDetail = element('div')
  const statusForm = element('form', { className: 'partner-search-grid', attrs: { 'aria-label': '내 요청 조건' } }, [
    wrappedFormField('상태', statusFilter),
    element('div', { className: 'search-actions' }, [element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } })]),
  ])
  statusForm.addEventListener('submit', (event) => { event.preventDefault(); void loadRequests(1) }, { signal })
  async function loadRequests(page) {
    const generation = ++requestListGeneration
    const status = statusFilter.value
    requestList.replaceChildren(element('p', { text: '조회 중' }))
    requestPages.replaceChildren()
    try {
      const data = await service.requests({ status, page })
      if (signal.aborted || generation !== requestListGeneration) return
      requestList.replaceChildren(dataGrid([
        { title: '요청번호', render: (row) => button(row.req_no, () => void showRequest(row.req_id), 'text-button') },
        { title: '요청일시', render: (row) => dateTime(row.created_at) },
        { title: '구분', render: (row) => (row.req_type_code === 'CHANGE' ? '변경' : '신규') },
        { title: '거래처명', render: (row) => row.bp_nm },
        { title: '상태', render: (row) => badge(REQUEST_STATUS[row.status_code] || row.status_code, STATUS_TONE[row.status_code]) },
        { title: '처리일시', render: (row) => dateTime(row.applied_at) },
      ], data.content, { caption: '내 요청', emptyText: '요청 내역이 없습니다.' }))
      renderPager(requestPages, { page, totalPages: Math.max(1, data.totalPages ?? Math.ceil(data.totalCount / 20)) }, (next) => void loadRequests(next), signal)
    } catch (error) {
      if (!signal.aborted && generation === requestListGeneration) requestList.replaceChildren(failed(error, () => void loadRequests(page)))
    }
  }
  async function showRequest(reqId) {
    const generation = ++requestDetailGeneration
    state = { ...state, reqId }
    syncUrl()
    requestDetail.replaceChildren(element('p', { text: '요청 상세를 불러오는 중입니다.', attrs: { role: 'status' } }))
    try {
      const data = await service.requestDetail(reqId)
      if (signal.aborted || generation !== requestDetailGeneration) return
      const item = data.req
      requestDetail.replaceChildren(
        element('h3', { text: `선택: ${item.req_no} (${REQUEST_STATUS[item.status_code] || item.status_code})` }),
        element('p', { text: `요청 사유: ${data.req_reason || item.req_reason || '-'}` }),
        ...(data.reject_reason ? [element('p', { text: `반려 사유: ${data.reject_reason}` })] : []),
        element('div', { className: 'search-actions' }, [
          ...(item.aprv_doc_id ? [element('a', { className: 'button button-secondary', text: '결재 현황 보기',
            attrs: { href: `${href(pagePaths.APR_BOX_DONE)}?tab=${APPROVAL_TABS[item.status_code] || 'progress'}` } })] : []),
          ...(data.cancelable === 'Y' ? [button('회수하기', () => confirmCancel(item))] : []),
        ]),
      )
    } catch (error) {
      if (!signal.aborted && generation === requestDetailGeneration) requestDetail.replaceChildren(failed(error, () => void showRequest(reqId)))
    }
  }
  function confirmCancel(item) {
    const close = button('취소', () => cancelModal.close())
    cancelModal.open('거래처 요청 회수', element('div', {}, [
      element('p', { text: `${item.req_no} 요청을 회수할까요? 결재 대기함에서도 사라집니다.` }),
      element('div', { className: 'modal-actions' }, [
        close, button('회수', () => { cancelModal.close(); void cancel(item) }, 'button button-danger'),
      ]),
    ]))
    close.focus()
  }
  async function cancel(item) {
    requestDetail.querySelectorAll('button').forEach((node) => { node.disabled = true })
    try {
      await service.cancel(item.req_id)
      feedback.show('회수했습니다.')
    } catch (error) {
      feedback.show(error.code === 'BP-E409-REQ-STATE' ? '이미 처리된 요청입니다.' : error.message, true)
    }
    if (signal.aborted) return
    await Promise.all([loadRequests(1), showRequest(item.req_id), loadPending()])
  }

  // ② 탭
  const tabLabels = { find: '거래처 찾기', req: '내 요청' }
  const tabNames = Object.keys(tabLabels)
  const tabButtons = Object.fromEntries(tabNames.map((name) => [name, button(tabLabels[name],
    () => selectTab(name), 'button', { id: `partner-tab-${name}`, role: 'tab', 'aria-controls': `partner-panel-${name}` })]))
  const tablist = element('div', { className: 'page-content-tabs', attrs: { role: 'tablist', 'aria-label': '거래처 조회 구분' } },
    Object.values(tabButtons))
  const panels = {
    find: element('section', { attrs: { id: 'partner-panel-find', role: 'tabpanel', 'aria-labelledby': 'partner-tab-find' } }, [
      recent,
      element('section', { className: 'search-box' }, [searchForm]), keywordMessage,
      element('div', { className: 'partner-split partner-split--find' }, [panel('거래처 목록', [list, pages], { action: count }), detailPanel]),
    ]),
    req: element('section', { attrs: { id: 'partner-panel-req', role: 'tabpanel', 'aria-labelledby': 'partner-tab-req' } },
      [element('section', { className: 'search-box' }, [statusForm]), panel('내 요청', [requestList, requestPages, requestDetail])]),
  }
  let requestsLoaded = false
  function selectTab(name) {
    state = { ...state, tab: name }
    for (const key of tabNames) {
      const selected = key === name
      tabButtons[key].setAttribute('aria-selected', String(selected))
      tabButtons[key].tabIndex = selected ? 0 : -1
      panels[key].hidden = !selected
    }
    syncUrl()
    if (name === 'req') detail.closest('.partner-split')?.classList.remove('is-detail')
    if (name === 'req' && !requestsLoaded) {
      requestsLoaded = true
      void loadRequests(1)
    }
  }
  tablist.addEventListener('keydown', (event) => {
    const current = tabNames.indexOf(state.tab)
    const next = { ArrowLeft: (current + tabNames.length - 1) % tabNames.length,
      ArrowRight: (current + 1) % tabNames.length, Home: 0, End: tabNames.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    selectTab(tabNames[next])
    tabButtons[tabNames[next]].focus()
  }, { signal })

  async function loadPending() {
    try {
      const data = await service.requests({ status: 'REQUESTED', page: 1, size: 1 })
      if (!signal.aborted) tabButtons.req.textContent = data.totalCount ? `내 요청 (결재 중 ${data.totalCount})` : tabLabels.req
    } catch {
      // 건수는 보조 정보라 실패해도 화면은 계속 쓴다.
      if (!signal.aborted) tabButtons.req.textContent = tabLabels.req
    }
  }

  const requestButton = button('+ 등록 요청', () => openRequest(), 'button')
  requestButton.classList.add('partner-request-button')
  container.append(element('div', { className: 'portal-page partner-page' }, [
    element('div', { className: 'management-heading' }, [
      element('h1', { text: '거래처 조회' }),
      element('div', { className: 'search-actions partner-page-action partner-request-actions' }, [requestButton]),
    ]),
    ...(preview ? [element('p', { className: 'notice', text: '미리보기 데이터입니다. 변경 내용은 현재 브라우저 화면에서만 유지됩니다.' })] : []),
    feedback.node, tablist, ...Object.values(panels), modal.element, cancelModal.element,
  ]))
  keyword.value = state.keyword
  typeFilter.value = state.bpType
  resetResults()
  renderRecent()
  if (state.keyword || state.bpType) {
    keywordMessage.textContent = keywordError(keyword.value)
    if (!keywordMessage.textContent) void search()
  }
  selectTab(state.tab)
  if (state.tab === 'req' && state.reqId) void showRequest(state.reqId)
  void loadPending()

  function dispose() {
    if (modal.element.open) modal.close()
    if (cancelModal.element.open) cancelModal.close()
    lifecycle.abort()
    listRequest?.abort()
    detailRequest?.abort()
  }
  routeSignal?.addEventListener('abort', dispose, { once: true })
  return () => { routeSignal?.removeEventListener('abort', dispose); dispose() }
}

/*
 * [코드 리뷰]
 * - 기능: 설계서 ①~⑨. 마스터는 바꾸지 않고 요청만 만든다.
 * [초보자 핵심 개념]
 * 1) 탭 상태를 주소(?tab=)에 남기면 새로 고침해도 같은 탭이 열린다.
 * 2) 마스킹: 개인정보 일부를 * 로 가려 보여 주는 것. 원본은 서버만 가진다.
 */
