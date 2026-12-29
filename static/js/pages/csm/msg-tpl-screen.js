/**
 * @fileName msg-tpl-screen.js
 * @description 알림 템플릿 목록과 채널별 본문을 관리하고 미리보기·테스트 발송·이력·채널 설정을 제공한다.
 * @see 콘텐츠알림 관리 > 알림 템플릿 관리 (CSM_MSG_TPL)
 * @history 2026.12.28 발송 이력 탭과 템플릿별 조회 연결
 */
import { mountDeliveryHistory } from './msg-hist-screen.js'
import { getSession } from '../../core/auth/session.js'
import { element } from '../../common/dom.js'
import { actionButton, button } from '../../components/form/button.js'
import { alert } from '../../components/ui/alert-dialog.js'
import { createModal } from '../../components/ui/modal.js'
import { pageHeader, renderPagination, paginate } from '../../components/kit/screen-kit.js'
import { formInput, selectControl, withAllOption, wrappedFormField } from '../../components/form/form-field.js'
import { createApiCall } from '../../common/api-response.js'
import { createPreviewStore, withUnique } from '../../features/admin/preview-store.js'

const CHANNELS = [
  { value: 'WEB', label: '웹', name: '웹알림' },
  { value: 'MAIL', label: '메일', name: '메일' },
  { value: 'SMS', label: '문자/알림톡', name: '문자/알림톡' },
  { value: 'PUSH', label: '푸시', name: '푸시' },
]
const NOTIF_TYPES = [
  { value: 'APPR', label: '전자결재 (APPR)' },
  { value: 'LEAVE', label: '휴가 (LEAVE)' },
  { value: 'ATT', label: '근태 (ATT)' },
  { value: 'NOTICE', label: '공지 (NOTICE)', previewOnly: true },
  { value: 'CAL', label: '일정 (CAL)' },
  { value: 'SVC', label: '서비스 (SVC)' },
  { value: 'STD', label: '기준 (STD)' },
  { value: 'BRD', label: '게시판 (BRD)' },
  { value: 'SEC', label: '보안 (SEC)', previewOnly: true },
  { value: 'AUTH', label: '권한 (AUTH)', previewOnly: true },
  { value: 'TASK', label: '업무 (TASK)', previewOnly: true },
]
const VARIABLES = [
  { key: 'recipient_nm', label: '수신자명', sample: '홍길동' },
  { key: 'drafter_nm', label: '기안자', sample: '김기안' },
  { key: 'doc_title', label: '문서제목', sample: '2026년 12월 출장비 정산' },
  { key: 'link_url', label: '바로가기', sample: 'https://portal.corp.co.kr/s/A1b2' },
  { key: 'req_dt', label: '요청일시', sample: '2026-12-13 09:12' },
]

const SEED = [
  { id: 1, tplCode: 'TPL_APPR_REQ', tplName: '결재요청도착', notifType: 'APPR', urgentYn: 'N', useYn: 'Y', channels: ['WEB', 'MAIL', 'SMS'], version: 3, modifier: '김아키', modifiedAt: '2026-12-10 14:22', sendCnt: 1284, failCnt: 3, channelBody: {
    WEB: { useYn: 'Y', title: '결재 요청이 도착했습니다.', body: '#{drafter_nm}님이 "#{doc_title}" 문서의 결재를 요청했습니다.', url: '/pages/apr/doc-view.html?doc_id=#{doc_id}' },
    MAIL: { useYn: 'Y', title: '[기업통합포털] 결재 요청: #{doc_title}', body: '#{recipient_nm}님, 안녕하세요.\n#{drafter_nm}님이 아래 문서의 결재를 요청했습니다.\n문서제목: #{doc_title}\n요청일시: #{req_dt}\n바로가기: #{link_url}' },
    SMS: { useYn: 'Y', title: '', body: '[기업통합포털] #{recipient_nm}님, 새 결재 건이 도착했습니다.\n- 문서제목: #{doc_title} (기안: #{drafter_nm})\n- 바로가기: #{link_url}', talkMode: 'ALIMTALK', talkTplCode: 'KAKAO_WCPS_001', talkStat: 'APPROVED' },
    PUSH: { useYn: 'N', title: '', body: '' },
  } },
  { id: 2, tplCode: 'TPL_APPR_DONE', tplName: '결재최종승인', notifType: 'APPR', urgentYn: 'N', useYn: 'Y', channels: ['WEB', 'MAIL'], version: 2, modifier: '이승인', modifiedAt: '2026-12-08 10:12', sendCnt: 982, failCnt: 1, channelBody: channelBody('결재가 최종 승인되었습니다.') },
  { id: 3, tplCode: 'TPL_SEC_LOCK', tplName: '계정잠금안내', notifType: 'SEC', urgentYn: 'Y', useYn: 'Y', channels: ['MAIL', 'SMS'], version: 5, modifier: '박보안', modifiedAt: '2026-12-12 08:31', sendCnt: 12, failCnt: 0, channelBody: channelBody('계정이 잠겼습니다. 비밀번호를 재설정해 주세요.') },
  { id: 4, tplCode: 'TPL_PWD_INIT', tplName: '임시비번발급', notifType: 'SEC', urgentYn: 'Y', useYn: 'Y', channels: ['MAIL', 'SMS'], version: 4, modifier: '박보안', modifiedAt: '2026-12-11 17:20', sendCnt: 8, failCnt: 0, channelBody: channelBody('임시 비밀번호가 발급되었습니다.') },
  { id: 5, tplCode: 'TPL_TASK_DDAY', tplName: '작업마감독촉', notifType: 'TASK', urgentYn: 'N', useYn: 'Y', channels: ['WEB', 'MAIL'], version: 2, modifier: '최운영', modifiedAt: '2026-12-07 15:06', sendCnt: 420, failCnt: 2, channelBody: channelBody('등록하신 작업의 마감일이 임박했습니다.') },
  { id: 6, tplCode: 'TPL_LEAVE_OK', tplName: '휴가승인안내', notifType: 'LEAVE', urgentYn: 'N', useYn: 'Y', channels: ['WEB', 'PUSH'], version: 3, modifier: '김인사', modifiedAt: '2026-12-06 09:44', sendCnt: 315, failCnt: 1, channelBody: channelBody('휴가 신청이 승인되었습니다.') },
  { id: 7, tplCode: 'TPL_AUTH_EXP', tplName: '권한만료예고', notifType: 'AUTH', urgentYn: 'N', useYn: 'N', channels: ['WEB', 'MAIL'], version: 2, modifier: '이권한', modifiedAt: '2026-12-01 11:25', sendCnt: 76, failCnt: 0, channelBody: channelBody('권한 만료일이 다가옵니다.') },
]
for (let index = 8; index <= 24; index += 1) {
  const type = NOTIF_TYPES[(index - 8) % NOTIF_TYPES.length].value
  SEED.push({ id: index, tplCode: `TPL_SAMPLE_${String(index).padStart(2, '0')}`, tplName: `알림 템플릿 ${index}`, notifType: type, urgentYn: 'N', useYn: index % 9 === 0 ? 'N' : 'Y', channels: index % 3 === 0 ? ['MAIL', 'SMS'] : ['WEB', 'MAIL'], version: 1, modifier: '시스템', modifiedAt: '2026-12-01 09:00', sendCnt: index * 10, failCnt: index % 5 === 0 ? 1 : 0, channelBody: channelBody(`샘플 알림 본문 ${index}`) })
}

function channelBody(text) {
  return {
    WEB: { useYn: 'Y', title: text, body: text, url: '/pages/cmn/msg-box.html' },
    MAIL: { useYn: 'Y', title: text, body: `${text}\n바로가기: #{link_url}` },
    SMS: { useYn: 'Y', title: '', body: `[기업통합포털] ${text}`, talkMode: 'ALIMTALK', talkTplCode: '', talkStat: 'REVIEW' },
    PUSH: { useYn: 'N', title: '', body: '' },
  }
}

function clone(value) { return globalThis.structuredClone(value) }
function textBytes(value) { return new TextEncoder().encode(value).length }
function channelLabel(code) { return CHANNELS.find((item) => item.value === code)?.label || code }

const templatePath = 'com/notification-templates'

function mapTemplate({ tpl_id, tpl_code, tpl_nm, notif_type_code, urgent_yn, use_yn, channels,
  channel_body, version, recent_send_cnt, recent_fail_cnt, updated_by_nm, updated_at }) {
  const channelBody = Object.fromEntries(Object.entries(channel_body || {}).map(([code, item]) => [code, {
    useYn: item.use_yn, title: item.title || '', body: item.body || '', url: item.link_url || '',
    talkMode: item.send_mode === 'TALK_FIRST' ? 'ALIMTALK' : 'SMS', talkTplCode: item.talk_tpl_code,
    talkStat: item.talk_stat_code, bodyFmt: item.body_fmt,
  }]))
  return { id: tpl_id, tplCode: tpl_code, tplName: tpl_nm, notifType: notif_type_code, urgentYn: urgent_yn,
    useYn: use_yn, channels: channels || Object.keys(channelBody).filter((code) => channelBody[code].useYn === 'Y'),
    channelBody, version, sendCnt: recent_send_cnt ?? 0, failCnt: recent_fail_cnt ?? 0,
    modifier: updated_by_nm || '-', modifiedAt: updated_at?.replace('T', ' ').slice(0, 16) || '-' }
}

function templateBody(input) {
  return {
    tpl_code: input.tplCode, tpl_nm: input.tplName, notif_type_code: input.notifType,
    urgent_yn: input.urgentYn, version: input.version,
    channel_body: Object.fromEntries(Object.entries(input.channelBody).map(([code, item]) => [code, {
      use_yn: item.useYn, title: item.title, body: item.body, link_url: item.url || undefined,
      body_fmt: item.bodyFmt || undefined,
      send_mode: code === 'SMS' ? (item.talkMode === 'ALIMTALK' ? 'TALK_FIRST' : 'SMS_ONLY') : undefined,
      talk_tpl_code: item.talkTplCode || undefined, talk_stat_code: item.talkStat || undefined,
    }])),
  }
}

function createTemplateStore({ request, signal }) {
  const call = createApiCall(request, '알림 템플릿 요청에 실패했습니다.', { signal, useResponseMessage: true })
  return {
    async list(filters = {}) {
      const query = new URLSearchParams({ size: '100', use_yn: filters.useYn || 'ALL' })
      if (filters.type) query.set('notif_type_code', filters.type)
      if (filters.channel) query.set('channel_code', filters.channel)
      if (filters.urgentYn) query.set('urgent_yn', filters.urgentYn)
      if (filters.keyword) query.set('keyword', filters.keyword)
      return (await call(`${templatePath}?${query}`)).list.map(mapTemplate)
    },
    async get(id) {
      return mapTemplate(await call(`${templatePath}/${encodeURIComponent(id)}`))
    },
    async save(id, input) {
      const saved = await call(id ? `${templatePath}/${encodeURIComponent(id)}` : templatePath,
        { method: id ? 'PUT' : 'POST', body: templateBody(input) })
      return saved.tpl_id
    },
    targets: () => call(`${templatePath}/test-send/targets`),
    testSend(row, input, channels) {
      const body = templateBody(input)
      return call(`${templatePath}/test-send`, { method: 'POST', body: {
        tpl_id: row.id, notif_type_code: body.notif_type_code, channel_body: body.channel_body, channels,
      } })
    },
    config: () => call('com/notification-channels/config'),
    saveConfig: (body) => call('com/notification-channels/config', { method: 'PUT', body }),
    async checkCode(code) {
      return (await call(`${templatePath}/check-code?${new URLSearchParams({ tpl_code: code })}`)).available
    },
    async history(id) {
      return (await call(`${templatePath}/${encodeURIComponent(id)}/histories`)).content
    },
    preview(input) {
      const body = templateBody(input)
      return call(`${templatePath}/preview`, { method: 'POST', body: {
        channel_body: body.channel_body, notif_type_code: body.notif_type_code,
      } })
    },
    patch(id, { useYn, version, reason }) {
      return call(`${templatePath}/use`, { method: 'PATCH', body: { tpl_id: id, use_yn: useYn, version, change_reason: reason } })
    },
  }
}

export function mount(context) {
  const store = context.preview
    ? withUnique(createPreviewStore('CSM_MSG_TPL_DESIGN', clone(SEED)), 'tplCode', '이미 등록된 알림 코드입니다.')
    : createTemplateStore(context)
  const types = context.preview ? NOTIF_TYPES : NOTIF_TYPES.filter((item) => !item.previewOnly)
  const modal = createModal()
  const previewModal = createModal()
  const testModal = createModal()
  const historyModal = createModal()
  const canViewDeliveries = context.preview || getSession().permissions.includes('CSM_MSG_HIST')
  const wantsDeliveries = new URLSearchParams(globalThis.location?.search).get('tab') === 'history'
  let deliveryHistory
  let templateLoaded = false
  const disableModal = createModal()
  const state = { rows: [], page: 1, size: 20, selectedId: null, current: null, dirty: false, activeTab: 'TPL', activeChannel: 'SMS', saving: false }
  const page = element('div', { className: 'msg-tpl-page' })
  page.append(...pageHeader(context.route, '업무 이벤트별 웹·메일·문자·푸시 알림 문구를 관리합니다.', context.preview))
  page.append(modal.element, previewModal.element, testModal.element, historyModal.element, disableModal.element)

  const heading = element('div', { className: 'msg-tpl-heading' })
  const help = actionButton('도움말', () => openHelp(), { signal: context.signal, className: 'button button-secondary' })
  heading.append(help)
  page.append(heading)

  const tabs = element('div', { className: 'msg-tpl-tabs', attrs: { role: 'tablist', 'aria-label': '알림 문구 관리 탭' } })
  const tabsByKey = new Map([
    ['TPL', { label: '알림 문구 관리', panel: 'msg-tpl-template-view' }],
    ['CHNL', { label: '채널 공통 설정', panel: 'msg-tpl-channel-view' }],
    ...(canViewDeliveries ? [['HIST', { label: '발송 이력', panel: 'msg-tpl-delivery-view' }]] : []),
  ])
  for (const [key, tab] of tabsByKey) {
    tab.control = actionButton(tab.label, () => switchTab(key), { signal: context.signal, className: 'msg-tpl-tab',
      attrs: { id: `msg-tpl-tab-${key.toLowerCase()}`, role: 'tab', 'aria-controls': tab.panel } })
    tab.view = element('div', { className: tab.panel, attrs: {
      id: tab.panel, role: 'tabpanel', 'aria-labelledby': tab.control.id, hidden: '',
    } })
    tabs.append(tab.control)
  }
  page.append(tabs, ...[...tabsByKey.values()].map((tab) => tab.view))
  const tplView = tabsByKey.get('TPL').view
  const chnlView = tabsByKey.get('CHNL').view
  if (wantsDeliveries && !canViewDeliveries) page.insertBefore(element('p', {
    className: 'notice', text: '발송 이력을 조회할 권한이 없습니다.', attrs: { role: 'status' },
  }), tabs)

  const feedback = element('p', { className: 'feedback', attrs: { role: 'status', hidden: '' } })
  tplView.append(feedback)
  const searchBox = element('section', { className: 'msg-tpl-search-box' })
  searchBox.append(element('h2', { className: 'section-title', text: '조회 조건' }))
  const searchForm = element('form', { className: 'msg-tpl-search-grid', attrs: { 'aria-label': '알림 검색' } })
  const search = {
    notifType: selectControl('msg-tpl-filter-type', withAllOption(types)),
    channel: selectControl('msg-tpl-filter-channel', withAllOption(CHANNELS)),
    keyword: formInput('search', { id: 'msg-tpl-filter-keyword', attrs: { maxlength: '100', placeholder: '알림명 또는 코드' } }),
    urgentYn: selectControl('msg-tpl-filter-urgent', withAllOption([{ value: 'N', label: '일반' }, { value: 'Y', label: '긴급보안' }])),
    useYn: selectControl('msg-tpl-filter-use', [{ value: 'Y', label: '사용' }, { value: 'N', label: '중지' }, { value: '', label: '전체' }]),
  }
  // 설계서 ②: 자주 쓰는 3개(알림명/코드·알림유형·사용여부)만 1행, 보내는 곳·긴급여부는 [상세조건] 안(기본 접힘)
  const detailFields = element('div', { className: 'msg-tpl-detail-conditions', attrs: { hidden: '', id: 'msg-tpl-detail-conditions' } }, [
    wrappedFormField('보내는 곳', search.channel), wrappedFormField('긴급여부', search.urgentYn),
  ])
  const detailToggle = actionButton('상세조건', () => {
    detailFields.hidden = !detailFields.hidden
    detailToggle.setAttribute('aria-expanded', String(!detailFields.hidden))
  }, { signal: context.signal, className: 'button button-secondary', attrs: { 'aria-expanded': 'false', 'aria-controls': 'msg-tpl-detail-conditions' } })
  searchForm.append(
    wrappedFormField('알림명/코드', search.keyword),
    wrappedFormField('알림유형', search.notifType),
    wrappedFormField('사용여부', search.useYn),
    detailFields,
  )
  const searchActions = element('div', { className: 'search-actions' })
  searchActions.append(detailToggle, actionButton('초기화', resetSearch, { signal: context.signal, className: 'button button-secondary' }), actionButton('조회', () => void load(), { signal: context.signal, className: 'button' }))
  searchForm.append(searchActions)
  searchForm.addEventListener('submit', (event) => { event.preventDefault(); void load() }, { signal: context.signal })
  searchBox.append(searchForm)
  tplView.append(searchBox)

  const workspace = element('div', { className: 'msg-tpl-workspace' })
  const listPanel = element('section', { className: 'panel msg-tpl-list-panel' })
  const editorPanel = element('section', { className: 'panel msg-tpl-editor-panel' })
  workspace.append(listPanel, editorPanel)
  tplView.append(workspace)

  const listHeading = element('div', { className: 'msg-tpl-list-heading' })
  const count = element('span', { className: 'msg-tpl-count', attrs: { 'aria-live': 'polite' } })
  listHeading.append(count)
  const listActions = element('div', { className: 'msg-tpl-list-actions' })
  listActions.append(
    actionButton('엑셀', () => void exportExcel(), { signal: context.signal, className: 'button button-secondary', attrs: { id: 'btnExcel' } }),
    actionButton('신규등록', startCreate, { signal: context.signal, className: 'button', attrs: { id: 'btnTplAdd' } }),
  )
  listHeading.append(listActions)
  listPanel.append(listHeading)
  const grid = element('div', { className: 'msg-tpl-grid' })
  const pager = element('div', { className: 'msg-tpl-pager' })
  listPanel.append(grid, pager)

  const editor = element('form', { className: 'msg-tpl-editor', attrs: { 'aria-label': '알림 상세 편집' } })
  editorPanel.append(editor)
  renderChannelSettings()
  context.container.append(page)

  tabs.addEventListener('keydown', (event) => {
    const keys = [...tabsByKey.keys()]
    const index = keys.indexOf(state.activeTab)
    const next = { ArrowLeft: (index + keys.length - 1) % keys.length, ArrowRight: (index + 1) % keys.length, Home: 0, End: keys.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    switchTab(keys[next])
    tabsByKey.get(keys[next]).control.focus()
  }, { signal: context.signal })

  // 처음 선택된 탭만 조회한다. 탭을 오가는 동안 편집 입력과 이력 검색 조건을 유지한다.
  function switchTab(value, templateCode = '') {
    if (!tabsByKey.has(value)) return
    state.activeTab = value
    for (const [key, tab] of tabsByKey) {
      const selected = value === key
      tab.control.setAttribute('aria-selected', String(selected))
      tab.control.tabIndex = selected ? 0 : -1
      tab.view.hidden = !selected
    }
    if (value === 'TPL' && !templateLoaded) {
      templateLoaded = true
      void load()
    }
    if (value === 'CHNL' && !context.preview) void loadChannelConfig()
    if (value === 'HIST') {
      if (!deliveryHistory) deliveryHistory = mountDeliveryHistory({ ...context, container: tabsByKey.get(value).view, templateCode })
      else if (templateCode) deliveryHistory.filterByTemplate(templateCode)
    }
  }

  function resetSearch() {
    search.notifType.value = ''
    search.channel.value = ''
    search.keyword.value = ''
    search.urgentYn.value = ''
    search.useYn.value = 'Y'
  }
  async function load() {
    feedback.hidden = true
    try {
      const all = await store.list({ type: search.notifType.value, channel: search.channel.value,
        urgentYn: search.urgentYn.value, useYn: search.useYn.value, keyword: search.keyword.value.trim() })
      const keyword = search.keyword.value.trim().toLowerCase()
      state.rows = all.filter((row) =>
        (!search.notifType.value || row.notifType === search.notifType.value) &&
        (!search.channel.value || row.channels.includes(search.channel.value)) &&
        (!search.urgentYn.value || row.urgentYn === search.urgentYn.value) &&
        (!search.useYn.value || row.useYn === search.useYn.value) &&
        (!keyword || row.tplCode.toLowerCase().includes(keyword) || row.tplName.toLowerCase().includes(keyword)),
      )
      state.page = 1
      renderList()
      // 설계서: 목록 첫 알림을 기본 선택해 오른쪽 상세를 비워 두지 않는다.
      if (state.rows.length && !state.selectedId) void selectRow(state.rows[0].id)
    } catch {
      feedback.hidden = false
      feedback.textContent = '알림 목록을 불러오지 못했습니다.'
      feedback.classList.add('is-error')
      grid.replaceChildren(element('p', { className: 'msg-tpl-error', text: '처리하지 못했습니다. 잠시 후 다시 시도해 주세요.' }))
      grid.append(actionButton('재시도', () => void load(), { signal: context.signal, className: 'button button-secondary' }))
    }
  }
  function renderList() {
    const used = state.rows.filter((row) => row.useYn === 'Y').length
    count.textContent = `총 ${state.rows.length}건 (사용 ${used} / 중지 ${state.rows.length - used})`
    if (!state.rows.length) {
      grid.replaceChildren(element('p', { className: 'msg-tpl-empty', text: '조회 결과가 없습니다. 조건을 바꿔 다시 조회해 주세요.' }))
      pager.replaceChildren()
      if (!state.current) renderEditorEmpty()
      return
    }
    const info = paginate(state.rows, state.page, state.size)
    state.page = info.page
    const table = element('table', { className: 'msg-tpl-table' })
    table.append(element('thead', {}, [element('tr', {}, [
      element('th', { text: '알림명', attrs: { scope: 'col' } }), element('th', { text: '보내는 곳', attrs: { scope: 'col' } }), element('th', { text: '상태', attrs: { scope: 'col' } }),
    ])]))
    const body = element('tbody')
    info.items.forEach((row) => {
      const tr = element('tr')
      if (row.id === state.selectedId) tr.classList.add('is-selected')
      if (row.useYn === 'N') tr.classList.add('is-disabled')
      tr.tabIndex = 0
      tr.append(
        element('td', {}, [element('span', { text: `${row.urgentYn === 'Y' ? '(긴급)' : ''}${row.tplName}`, className: row.urgentYn === 'Y' ? 'msg-tpl-urgent' : '' })]),
        element('td', { text: row.channels.map((code) => ({ WEB: '웹', MAIL: '메일', SMS: '문자', PUSH: '푸시' })[code]).join('·') }),
        element('td', { text: row.useYn === 'Y' ? '사용' : '중지' }),
      )
      tr.addEventListener('click', () => void selectRow(row.id), { signal: context.signal })
      tr.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); void selectRow(row.id) } }, { signal: context.signal })
      body.append(tr)
    })
    table.append(body)
    grid.replaceChildren(element('div', { className: 'table-scroll', attrs: { tabindex: '0' } }, [table]))
    renderPagination(pager, { ...info, size: state.size }, (page) => { state.page = page; renderList() }, (size) => { state.size = size; state.page = 1; renderList() }, context.signal, { ariaLabel: '알림 목록 페이지 이동' })
  }
  async function selectRow(id) {
    if (state.dirty && !window.confirm('저장하지 않은 변경이 있습니다. 다른 알림으로 이동하시겠습니까?')) return
    const row = await store.get(id)
    state.selectedId = id
    state.current = clone(row)
    state.dirty = false
    renderList()
    renderEditor(row, false)
  }
  function startCreate() {
    if (state.dirty && !window.confirm('저장하지 않은 변경이 있습니다. 새 알림을 작성하시겠습니까?')) return
    const row = { id: null, tplCode: 'TPL_', tplName: '', notifType: 'APPR', urgentYn: 'N', useYn: 'Y', channels: ['WEB'], version: 0, modifier: '', modifiedAt: '', sendCnt: 0, failCnt: 0, channelBody: channelBody('') }
    state.selectedId = null
    state.current = clone(row)
    state.dirty = true
    renderList()
    renderEditor(row, true)
  }
  function renderEditorEmpty() {
    state.current = null
    editor.replaceChildren(element('div', { className: 'msg-tpl-empty-editor', text: '왼쪽 목록에서 알림을 선택하거나 [신규등록]을 누르세요.' }))
  }
  function renderEditor(row, createMode) {
    editor.replaceChildren()
    state.activeChannel = row.channels[0] || 'WEB'
    const header = element('div', { className: 'msg-tpl-editor-header' })
    const mode = element('span', { className: 'status-badge', text: createMode ? '등록 모드' : '수정 모드' })
    header.append(mode, element('span', { className: 'muted', text: createMode ? '' : `version ${row.version} · 최종수정 ${row.modifier || '-'} ${row.modifiedAt || ''}` }))
    editor.append(header)

    const basic = element('div', { className: 'msg-tpl-basic-grid form-area' })
    const code = formInput('text', { id: 'txtTplCode', attrs: { maxlength: '50', readonly: !createMode ? '' : undefined, value: row.tplCode } })
    code.readOnly = !createMode
    const type = selectControl('cboTplNotifType', types, { value: row.notifType })
    const name = formInput('text', { id: 'txtTplNm', attrs: { maxlength: '100', value: row.tplName } })
    const urgent = element('fieldset', { className: 'msg-tpl-radio-field' }, [element('legend', { text: '긴급여부' }),
      radio('rdoUrgentN', 'urgentYn', 'N', '일반', row.urgentYn === 'N'), radio('rdoUrgentY', 'urgentYn', 'Y', '긴급보안', row.urgentYn === 'Y')])
    urgent.querySelectorAll('input').forEach((input) => { input.disabled = row.urgentYn === 'Y' && !context.preview }) // preview mode keeps controls demonstrable
    const channels = element('fieldset', { className: 'msg-tpl-channel-checks' })
    channels.append(element('legend', { text: '발송채널' }))
    CHANNELS.forEach((channel) => {
      const input = formInput('checkbox', { id: `chkChannel${channel.value}`, attrs: { value: channel.value } })
      input.checked = row.channels.includes(channel.value)
      if (channel.value === 'PUSH') input.disabled = true
      const label = wrappedFormField(channel.label, input, { className: 'msg-tpl-check-field' })
      channels.append(label)
    })
    const use = element('fieldset', { className: 'msg-tpl-radio-field' }, [element('legend', { text: '사용여부' }),
      radio('rdoUseY', 'useYn', 'Y', '사용', row.useYn === 'Y'), radio('rdoUseN', 'useYn', 'N', '중지', row.useYn === 'N')])
    use.querySelectorAll('input').forEach((input) => { input.disabled = !createMode && row.useYn === 'Y' })

    const codeField = element('div', { className: 'msg-tpl-code-field' }, [wrappedFormField('알림 코드', code)])
    if (createMode) codeField.append(actionButton('중복확인', async () => {
      const available = context.preview ? !(await store.list({})).some((item) => item.tplCode === code.value.trim())
        : await store.checkCode(code.value.trim())
      feedback.hidden = false
      feedback.textContent = available ? '사용 가능한 알림 코드입니다.' : '이미 등록된 알림 코드입니다.'
      feedback.classList.toggle('is-error', !available)
    }, { signal: context.signal, className: 'button button-secondary' }))
    basic.append(codeField, wrappedFormField('알림유형', type), wrappedFormField('알림명', name), urgent, channels, use)
    const recent = element('div', { className: 'msg-tpl-recent' })
    recent.append(element('span', { text: `최근 30일 발송 ${row.sendCnt.toLocaleString()}건 (실패 ${row.failCnt}건)` }))
    if (row.id && canViewDeliveries) recent.append(actionButton('발송 이력 보기', () => {
      switchTab('HIST', row.tplCode)
      tabsByKey.get('HIST').control.focus()
    }, { signal: context.signal, className: 'text-button' }))
    basic.append(recent)
    editor.append(basic)

    const channelTabs = element('div', { className: 'msg-tpl-channel-tabs', attrs: { role: 'tablist', 'aria-label': '채널 본문 탭' } })
    const channelPanel = element('div', { className: 'msg-tpl-channel-panel form-area' })
    CHANNELS.forEach((channel) => {
      const enabled = row.channels.includes(channel.value)
      const tab = button(`${channel.label}${enabled ? '' : '(꺼짐)'}`, { className: `msg-tpl-channel-tab${enabled ? '' : ' is-off'}`, attrs: { role: 'tab', 'aria-selected': String(channel.value === state.activeChannel), 'tabIndex': channel.value === state.activeChannel ? '0' : '-1' } })
      tab.dataset.channel = channel.value
      tab.addEventListener('click', () => { state.activeChannel = channel.value; renderChannelBody(row, channelPanel, channelTabs) }, { signal: context.signal })
      channelTabs.append(tab)
    })
    editor.append(channelTabs, channelPanel)
    renderChannelBody(row, channelPanel, channelTabs)

    const footer = element('div', { className: 'msg-tpl-editor-actions' })
    const historyButton = actionButton('변경이력', () => openHistory(row), { signal: context.signal, className: 'button button-secondary' })
    const disableButton = actionButton('사용중지', () => openDisable(row), { signal: context.signal, className: 'button button-danger' })
    disableButton.disabled = row.urgentYn === 'Y' || row.useYn === 'N'
    const previewButton = actionButton('미리보기', () => openPreview(row, collectInput(row, code, type, name, urgent, channels, use)), { signal: context.signal, className: 'button button-secondary' })
    const testButton = actionButton('테스트 발송(본인)', () => openTest(row, collectInput(row, code, type, name, urgent, channels, use)), { signal: context.signal, className: 'button button-secondary' })
    const cancelButton = actionButton('취소', () => row.id ? void selectRow(row.id) : renderEditorEmpty(), { signal: context.signal, className: 'button button-secondary' })
    const saveButton = button('저장', { className: 'button', attrs: { type: 'submit', id: 'btnSave' } })
    footer.append(element('div', { className: 'msg-tpl-editor-actions-left' }, [historyButton, disableButton]), element('div', { className: 'msg-tpl-editor-actions-right' }, [previewButton, testButton, cancelButton, saveButton]))
    editor.append(footer)

    for (const control of [code, type, name, ...urgent.querySelectorAll('input'), ...channels.querySelectorAll('input'), ...use.querySelectorAll('input')]) {
      control.addEventListener('input', () => { state.dirty = true }, { signal: context.signal })
      control.addEventListener('change', () => { state.dirty = true }, { signal: context.signal })
    }
    editor.addEventListener('submit', (event) => {
      event.preventDefault()
      if (state.saving) return
      void saveEditor(row, collectInput(row, code, type, name, urgent, channels, use), saveButton)
    }, { signal: context.signal })
  }
  function radio(id, name, value, label, checked) {
    const input = formInput('radio', { id, attrs: { name, value } })
    input.checked = checked
    return wrappedFormField(label, input, { className: 'msg-tpl-radio-option' })
  }
  function collectInput(row, code, type, name, urgent, channels, use) {
    const channelBody = clone(row.channelBody)
    const selectedChannels = [...channels.querySelectorAll('input:checked')].map((input) => input.value)
    const urgentValue = [...urgent.querySelectorAll('input:checked')][0]?.value || 'N'
    const useValue = [...use.querySelectorAll('input:checked')][0]?.value || 'Y'
    for (const channel of CHANNELS) {
      const panel = editor.querySelector(`[data-channel-body="${channel.value}"]`)
      if (!panel) continue
      const title = panel.querySelector('[data-field="title"]')
      const body = panel.querySelector('[data-field="body"]')
      const url = panel.querySelector('[data-field="url"]')
      if (title) channelBody[channel.value].title = title.value
      if (body) channelBody[channel.value].body = body.value
      if (url) channelBody[channel.value].url = url.value
      channelBody[channel.value].useYn = selectedChannels.includes(channel.value) ? 'Y' : 'N'
    }
    const talkTpl = editor.querySelector('#txtTalkTplCode')
    if (talkTpl && channelBody.SMS) channelBody.SMS.talkTplCode = talkTpl.value
    return { id: row.id, tplCode: code.value.trim().toUpperCase(), tplName: name.value.trim(), notifType: type.value, urgentYn: urgentValue, useYn: useValue, channels: selectedChannels, channelBody, version: row.version, modifier: row.modifier, modifiedAt: row.modifiedAt }
  }
  function renderChannelBody(row, panel, tabs) {
    panel.replaceChildren()
    tabs.querySelectorAll('.msg-tpl-channel-tab').forEach((tab) => {
      tab.setAttribute('aria-selected', String(tab.dataset.channel === state.activeChannel))
      tab.tabIndex = tab.dataset.channel === state.activeChannel ? 0 : -1
    })
    const body = row.channelBody[state.activeChannel] || { useYn: 'N', title: '', body: '' }
    const section = element('div', { className: 'msg-tpl-channel-body', attrs: { 'data-channel-body': state.activeChannel } })
    if (!row.channels.includes(state.activeChannel)) section.append(element('p', { className: 'msg-tpl-off-warning', text: '채널이 꺼짐 상태입니다. 내용은 유지되지만 발송에 사용되지 않습니다.' }))
    if (state.activeChannel === 'SMS') {
      section.append(element('div', { className: 'msg-tpl-send-mode' }, [
        wrappedFormField('발송방식', selectControl('cboSmsMode', [{ value: 'ALIMTALK', label: '알림톡 우선+실패 시 문자' }, { value: 'SMS', label: '문자만' }], { value: body.talkMode || 'ALIMTALK' })),
        wrappedFormField('알림톡 템플릿코드', formInput('text', { id: 'txtTalkTplCode', attrs: { maxlength: '40', value: body.talkTplCode || '' } })),
        element('span', { className: 'status-badge', text: body.talkStat === 'APPROVED' ? '승인완료' : '심사중' }),
      ]))
    }
    const variableBar = element('div', { className: 'msg-tpl-variable-bar' })
    VARIABLES.forEach((variable) => {
      const chip = actionButton(variable.label, () => insertVariable(variable.key), { signal: context.signal, className: 'text-button msg-tpl-variable-chip', attrs: { title: `#{${variable.key}} 삽입` } })
      variableBar.append(chip)
    })
    section.append(variableBar)
    if (state.activeChannel !== 'SMS') {
      const title = formInput('text', { id: `txt${state.activeChannel}Title`, attrs: { maxlength: state.activeChannel === 'WEB' ? '250' : state.activeChannel === 'MAIL' ? '200' : '50', value: body.title || '' } })
      title.dataset.field = 'title'
      section.append(wrappedFormField(state.activeChannel === 'WEB' ? '웹 제목' : '제목', title, { className: 'msg-tpl-body-field' }))
    }
    const bodyControl = element('textarea', { className: 'form-control msg-tpl-textarea', attrs: { id: `txt${state.activeChannel}Body`, rows: '7', maxlength: state.activeChannel === 'SMS' ? '2000' : '4000' } })
    bodyControl.dataset.field = 'body'
    bodyControl.value = body.body || ''
    section.append(wrappedFormField(state.activeChannel === 'MAIL' ? '메일 본문' : state.activeChannel === 'SMS' ? '문자 본문' : '본문', bodyControl, { className: 'msg-tpl-body-field' }))
    if (state.activeChannel === 'WEB') {
      const url = formInput('text', { id: 'txtWebUrl', attrs: { maxlength: '500', value: body.url || '' } })
      url.dataset.field = 'url'
      section.append(wrappedFormField('이동URL', url, { className: 'msg-tpl-body-field', hint: '내부 경로만 허용 (/pages/...)' }))
    }
    const byteCount = element('p', { className: 'msg-tpl-byte-count', text: '' })
    const updateCount = () => {
      const bytes = textBytes(bodyControl.value)
      byteCount.textContent = state.activeChannel === 'SMS' ? `문자 본문 ${bytes} / 2,000 byte${bytes > 2000 ? ' - 2,000byte를 초과했습니다.' : ''}` : `본문 ${bodyControl.value.length}자`
      byteCount.classList.toggle('is-error', state.activeChannel === 'SMS' && bytes > 2000)
    }
    bodyControl.addEventListener('input', () => { state.dirty = true; updateCount() }, { signal: context.signal })
    section.append(byteCount)
    panel.append(section)
    updateCount()

    function insertVariable(key) {
      if (document.querySelector(':focus') === bodyControl) {
        bodyControl.setRangeText(`#{${key}}`, bodyControl.selectionStart, bodyControl.selectionEnd, 'end')
        bodyControl.dispatchEvent(new Event('input', { bubbles: true }))
        bodyControl.focus()
      }
    }
  }
  async function saveEditor(row, input, saveButton) {
    if (!input.tplCode || !input.tplName) { feedback.hidden = false; feedback.textContent = '알림 코드와 알림명은 필수입니다.'; feedback.classList.add('is-error'); return }
    if (!/^[A-Z][A-Z0-9_]{1,29}$/.test(input.tplCode)) { feedback.hidden = false; feedback.textContent = '템플릿 코드는 영문 대문자로 시작하는 2~30자의 영문 대문자·숫자·밑줄을 입력해 주세요.'; feedback.classList.add('is-error'); return }
    if (!input.channels.length) { feedback.hidden = false; feedback.textContent = '발송 채널을 1개 이상 선택해 주세요.'; feedback.classList.add('is-error'); return }
    const unknown = []
    Object.values(input.channelBody).forEach((channel) => {
      const text = `${channel.title || ''} ${channel.body || ''}`
      for (const match of text.matchAll(/#\{([^}]*)\}/g)) if (!VARIABLES.some((item) => item.key === match[1])) unknown.push(match[1])
    })
    if (context.preview && unknown.length) { feedback.hidden = false; feedback.textContent = `허용되지 않은 치환 변수: ${[...new Set(unknown)].join(', ')}`; feedback.classList.add('is-error'); return }
    if (textBytes(input.channelBody.SMS?.body || '') > 2000) { feedback.hidden = false; feedback.textContent = '문자 본문은 2,000byte를 넘을 수 없습니다.'; feedback.classList.add('is-error'); return }
    if (input.channelBody.WEB?.url && !/^\/pages\//.test(input.channelBody.WEB.url)) { feedback.hidden = false; feedback.textContent = '웹 이동URL은 /pages/로 시작하는 내부 경로만 허용됩니다.'; feedback.classList.add('is-error'); return }
    state.saving = true
    saveButton.disabled = true
    saveButton.textContent = '저장 중...'
    editor.inert = true
    try {
      let id = row.id
      if (id) await store.save(id, { ...input, version: row.version })
      else id = await store.save(null, { ...input, id: null })
      state.dirty = false
      feedback.hidden = false
      feedback.classList.remove('is-error')
      feedback.textContent = '알림을 저장했습니다.'
      await load()
      const saved = await store.get(id)
      state.selectedId = id
      state.current = clone(saved)
      renderList()
      renderEditor(saved, false)
    } catch (error) {
      feedback.hidden = false
      feedback.classList.add('is-error')
      feedback.textContent = error.message || '처리하지 못했습니다.'
    } finally {
      state.saving = false
      editor.inert = false
    }
  }
  async function exportExcel() {
    const csv = ['템플릿코드,템플릿명,알림유형,채널,긴급,사용', ...state.rows.map((row) =>
      [row.tplCode, row.tplName, row.notifType, row.channels.join('|'), row.urgentYn, row.useYn].map((value) => `"${String(value).replaceAll('"', '""')}"`).join(','),
    )].join('\n')
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'notification-template.csv'
    link.click()
    URL.revokeObjectURL(url)
  }
  function openHelp() {
    previewModal.open('알림 문구 관리 도움말', element('div', { className: 'msg-tpl-help' }, [
      element('p', { text: '알림 코드는 업무 서비스가 알림을 찾는 식별자입니다.' }),
      element('p', { text: '본문 변수는 #{키} 형식이며 알림유형별 허용 목록만 사용할 수 있습니다.' }),
      element('p', { text: '긴급보안 알림은 야간 방해금지와 관계없이 즉시 발송됩니다.' }),
      actionButton('닫기', () => previewModal.close(), { signal: context.signal, className: 'button' }),
    ]))
  }
  async function openPreview(row, input) {
    if (!context.preview) {
      try {
        const result = await store.preview(input)
        const channel = result.channels[state.activeChannel] || Object.values(result.channels)[0]
        previewModal.open(`미리보기 · ${row.tplCode || input.tplCode}`, element('div', { className: 'msg-tpl-preview-body' }, [
          element('strong', { text: channel?.title || '' }), element('pre', { text: channel?.body || '' }),
          ...(result.warnings || []).map((warning) => element('p', { text: warning })),
        ]))
      } catch (error) { void alert(error.message) }
      return
    }
    const sample = Object.fromEntries(VARIABLES.map((item) => [item.key, item.sample]))
    const body = renderPreview(input.channelBody[state.activeChannel] || input.channelBody.WEB, state.activeChannel, sample)
    previewModal.open(`미리보기 · ${row.tplCode || input.tplCode}`, element('div', { className: 'msg-tpl-modal-grid' }, [
      element('p', { text: `${row.tplName || input.tplName} · 편집 중 내용 기준, 저장 전` }),
      element('div', { className: 'msg-tpl-preview-sample' }, VARIABLES.map((item) => wrappedFormField(item.label, formInput('text', { id: `preview-${item.key}`, attrs: { value: item.sample } })))),
      element('div', { className: 'msg-tpl-preview-body' }, [element('strong', { text: body.title }), element('pre', { text: body.body })]),
      actionButton('테스트 발송(본인)', () => openTest(row, input), { signal: context.signal, className: 'button button-secondary' }),
    ]))
  }
  function renderPreview(channel, code, sample) {
    let title = channel?.title || ''
    let body = channel?.body || ''
    Object.entries(sample).forEach(([key, value]) => { title = title.replaceAll(`#{${key}}`, value); body = body.replaceAll(`#{${key}}`, value) })
    return { title: title || `${channelLabel(code)} 템플릿`, body }
  }
  async function openTest(row, input) {
    let targets = [
      { code: 'WEB', label: '웹알림함', addr: '로그인 계정', available: input.channels.includes('WEB') },
      { code: 'MAIL', label: '메일', addr: 'oper@corp.co.kr', available: input.channels.includes('MAIL') },
      { code: 'SMS', label: '문자/알림톡', addr: '010-****-1234', available: input.channels.includes('SMS') },
    ].filter((item) => item.available)
    if (!context.preview) {
      try {
        const data = await store.targets()
        targets = data.channels.filter((item) => item.available && input.channels.includes(item.code))
          .map((item) => ({ code: item.code, label: channelLabel(item.code), addr: item.addr_masked || '-' }))
      } catch (error) { void alert(error.message); return }
    }
    const checks = targets.map((target) => {
      const control = formInput('checkbox', { id: `test-${target.code}`, attrs: { value: target.code } })
      control.checked = true
      return wrappedFormField(`${target.label} (${target.addr})`, control, { className: 'msg-tpl-test-target' })
    })
    const status = element('p', { attrs: { role: 'status' } })
    const confirmButton = actionButton('발송', async () => {
      const selected = checks.map((field) => field.querySelector('input')).filter((input) => input?.checked).map((input) => input.value)
      if (!selected.length) { status.textContent = '발송 채널을 1개 이상 선택해 주세요.'; return }
      confirmButton.disabled = true
      try {
        if (context.preview) status.textContent = '미리보기에서 발송 요청을 확인했습니다.'
        else {
          const result = await store.testSend(row, input, selected)
          status.textContent = result.results.map((item) => `${channelLabel(item.channel)}: ${item.status}`).join(' · ')
        }
      } catch (error) { status.textContent = error.message } finally { confirmButton.disabled = false }
    }, { signal: context.signal, className: 'button' })
    testModal.open('테스트 발송(본인)', element('div', { className: 'msg-tpl-modal-grid' }, [
      element('p', { text: `${row.tplCode || input.tplCode} · 수신자는 로그인한 운영자 본인으로 고정됩니다.` }),
      ...checks, status, confirmButton,
    ]))
  }
  async function openHistory(row) {
    let history
    if (!context.preview) {
      try {
        history = (await store.history(row.id)).map((item) => ({
          at: item.changed_at, type: item.change_type, user: item.changed_by_nm, reason: item.change_reason,
        }))
      } catch (error) { void alert(error.message); return }
    } else history = [
      { at: '2026-12-10 14:22', type: 'MODIFY', user: '김아키', reason: '결재 요청 문구 보완' },
      { at: '2026-12-01 09:12', type: 'CREATE', user: '박운영', reason: '템플릿 최초 등록' },
    ]
    const table = element('table', { className: 'msg-tpl-history-table' })
    table.append(element('thead', {}, [element('tr', {}, [element('th', { text: '일시' }), element('th', { text: '구분' }), element('th', { text: '변경자' }), element('th', { text: '사유' })])]))
    table.append(element('tbody', {}, history.map((item) => element('tr', {}, [element('td', { text: item.at }), element('td', { text: item.type }), element('td', { text: item.user }), element('td', { text: item.reason })]))))
    historyModal.open(`변경이력 · ${row.tplCode}`, element('div', { className: 'msg-tpl-history' }, [table]))
  }
  function openDisable(row) {
    if (row.urgentYn === 'Y') { alert('긴급보안 알림은 사용중지할 수 없습니다.') ; return }
    const reason = formInput('text', { id: 'txtDisableReason', attrs: { maxlength: '200', placeholder: '사용중지 사유를 입력해 주세요.' } })
    disableModal.open(`사용중지 확인 · ${row.tplCode}`, element('div', { className: 'msg-tpl-modal-grid' }, [
      element('p', { text: `최근 30일 발송 ${row.sendCnt}건 (실패 ${row.failCnt}건). 사용중지하면 이 템플릿을 사용하는 업무 이벤트 알림이 만들어지지 않습니다.` }),
      wrappedFormField('중지 사유', reason),
      actionButton('사용중지', async () => {
        if (!reason.value.trim()) { reason.focus(); return }
        await store.patch(row.id, { useYn: 'N', version: row.version, reason: reason.value.trim() })
        disableModal.close()
        await load()
        await selectRow(row.id)
      }, { signal: context.signal, className: 'button button-danger' }),
    ]))
  }
  function renderChannelSettings() {
    chnlView.replaceChildren()
    const grid = element('div', { className: 'msg-tpl-config-grid' })
    const channelCard = element('section', { className: 'panel msg-tpl-config-card' }, [element('h2', { text: '채널별 사용 및 발신 기준' })])
    CHANNELS.forEach((channel) => {
      const enabled = formInput('checkbox', { id: `cfg-${channel.value}`, attrs: { checked: channel.value !== 'PUSH' ? '' : undefined } })
      enabled.checked = channel.value !== 'PUSH'
      channelCard.append(wrappedFormField(channel.name, enabled, { className: 'msg-tpl-config-line' }))
      if (channel.value === 'MAIL') channelCard.append(wrappedFormField('발신주소', formInput('email', { id: 'cfgMailAddress', attrs: { value: 'noreply@corp.co.kr' } })), wrappedFormField('발신자명', formInput('text', { id: 'cfgMailName', attrs: { value: '기업통합포털' } })))
      if (channel.value === 'SMS') channelCard.append(wrappedFormField('대표발신번호', formInput('tel', { id: 'cfgSmsNumber', attrs: { value: '02-1234-0000' } })), wrappedFormField('알림톡 발신프로필', formInput('text', { id: 'cfgKakaoProfile', attrs: { value: '@wcps_portal' } })))
      if (channel.value === 'WEB') channelCard.append(wrappedFormField('보관기간', formInput('number', { id: 'cfgWebRetention', attrs: { value: '30', min: '1', max: '365' } })))
    })
    const policyCard = element('section', { className: 'panel msg-tpl-config-card' }, [element('h2', { text: '야간 방해금지 및 재시도 공통 정책' })])
    policyCard.append(
      wrappedFormField('야간 발송 제한', formInput('checkbox', { id: 'cfgQuiet', attrs: { checked: '' } })),
      wrappedFormField('제한 시작', formInput('time', { id: 'cfgQuietStart', attrs: { value: '21:00' } })),
      wrappedFormField('제한 종료', formInput('time', { id: 'cfgQuietEnd', attrs: { value: '08:00' } })),
      wrappedFormField('최대 재시도', formInput('number', { id: 'cfgRetryCount', attrs: { value: '3', min: '0', max: '10' } })),
      wrappedFormField('재시도 간격(분)', formInput('number', { id: 'cfgRetryGap', attrs: { value: '1', min: '1', max: '60' } })),
      wrappedFormField('수동 재발송 최대', formInput('number', { id: 'cfgManualRetry', attrs: { value: '5', min: '1', max: '20' } })),
      wrappedFormField('수신처 마스킹', formInput('checkbox', { id: 'cfgMask', attrs: { checked: '' } })),
      element('p', { className: 'muted', text: '긴급보안 알림은 야간 방해금지 시간에도 즉시 발송됩니다.' }),
    )
    grid.append(channelCard, policyCard)
    const configActions = element('div', { className: 'msg-tpl-config-actions' })
    configActions.append(actionButton('취소', () => switchTab('TPL'), { signal: context.signal, className: 'button button-secondary' }), actionButton('설정 저장', () => void saveChannelConfig(), { signal: context.signal, className: 'button', attrs: { id: 'btnConfigSave' } }))
    chnlView.append(grid, configActions)
  }

  let channelConfig = null
  async function loadChannelConfig() {
    try {
      channelConfig = await store.config()
      const values = {
        cfgMailAddress: 'mail_sender', cfgMailName: 'mail_sender_nm', cfgSmsNumber: 'sms_sender',
        cfgKakaoProfile: 'talk_profile', cfgWebRetention: 'web_keep_days', cfgQuietStart: 'quiet_start_hm',
        cfgQuietEnd: 'quiet_end_hm', cfgRetryCount: 'auto_retry_cnt', cfgRetryGap: 'retry_interval_min',
        cfgManualRetry: 'manual_resend_max',
      }
      Object.entries(values).forEach(([id, key]) => { chnlView.querySelector(`#${id}`).value = channelConfig[key] ?? '' })
      CHANNELS.forEach(({ value }) => { chnlView.querySelector(`#cfg-${value}`).checked = channelConfig.channel_on[value] === 'Y' })
      chnlView.querySelector('#cfgQuiet').checked = channelConfig.quiet_use_yn === 'Y'
      chnlView.querySelector('#cfgMask').disabled = true
    } catch (error) { feedback.hidden = false; feedback.textContent = error.message }
  }

  async function saveChannelConfig() {
    if (context.preview) { feedback.hidden = false; feedback.textContent = '미리보기에서 채널 설정을 확인했습니다.'; return }
    if (!channelConfig) return
    const read = (id) => chnlView.querySelector(`#${id}`).value
    const yn = (id) => chnlView.querySelector(`#${id}`).checked ? 'Y' : 'N'
    feedback.hidden = false
    try {
      await store.saveConfig({
        ...channelConfig, channel_on: Object.fromEntries(CHANNELS.map(({ value }) => [value, yn(`cfg-${value}`)])),
        mail_sender: read('cfgMailAddress'), mail_sender_nm: read('cfgMailName'), sms_sender: read('cfgSmsNumber'),
        talk_profile: read('cfgKakaoProfile'), web_keep_days: Number(read('cfgWebRetention')),
        quiet_use_yn: yn('cfgQuiet'), quiet_start_hm: read('cfgQuietStart'), quiet_end_hm: read('cfgQuietEnd'),
        auto_retry_cnt: Number(read('cfgRetryCount')), retry_interval_min: Number(read('cfgRetryGap')),
        manual_resend_max: Number(read('cfgManualRetry')),
      })
      feedback.textContent = '채널 공통 설정을 저장했습니다.'
      await loadChannelConfig()
    } catch (error) { feedback.textContent = error.message }
  }

  switchTab(wantsDeliveries && canViewDeliveries ? 'HIST' : 'TPL')
  return () => { deliveryHistory?.dispose(); page.remove() }
}
