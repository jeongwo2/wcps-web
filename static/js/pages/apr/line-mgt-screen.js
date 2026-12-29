/**
 * @fileName line-mgt-screen.js
 * @description 결재선·대결 관리(APR_LINE_MGT): 상단 대결 띠와 탭 3개를 조립한다.
 * @see 설계서 APR_LINE_MGT_ApprovalLineDelegation.md, ./line-mgt/*.js
 * @중요기능 ?tab= 열기, Alt+1~3 탭 이동, Ctrl+S 저장, 저장 전 이탈 확인
 * @연계API portal/approvals/my-lines, portal/approvals/proxies
 * @history 2026.12.28 설계서 기준으로 탭별 파일 분리와 기능 구현
 * @history 2026.12.28 운영 모드에서도 전체 화면 표시(준비 안내만 보이던 문제)
 */
import { todayKey } from '../../common/date.js'
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { createFeedback, pageHeader } from '../../components/kit/screen-kit.js'
import { createModal } from '../../components/ui/modal.js'
import { getSession } from '../../core/auth/session.js'
import { createApprovalLineApi } from '../../features/approval-lines/approval-line-api.js'
import { NOT_CONNECTED, createOfflineApprovalLineStore, createPreviewApprovalLineStore, dateText, proxyStatus } from '../../features/approval-lines/approval-line-service.js'
import { createLinesTab } from './line-mgt/lines-tab.js'
import { createProxyTab, createReceivedTab } from './line-mgt/proxy-tab.js'
import { approvalGuide } from './approval-guide.js'

const TABS = ['lines', 'proxy', 'received']

export function mount({ container, preview, signal, route, request }) {
  const headers = pageHeader(route, '자주 쓰는 결재선을 저장하고, 자리를 비울 때 대신 결재할 사람을 정합니다.', preview)
  const title = headers[0].querySelector('h1')
  if (title) title.className = 'line-page-title'
  const root = element('div', { className: 'portal-page approval-line-page' }, headers)
  container.append(root)
  const today = todayKey()
  const live = !preview && typeof request === 'function'
  const store = live
    ? createApprovalLineApi({ today, request, signal, me: getSession().user ?? {} })
    : (preview ? createPreviewApprovalLineStore : createOfflineApprovalLineStore)(today)
  if (!live && !preview) root.append(element('p', { className: 'line-offline', text: `${NOT_CONNECTED} 지금은 화면 구성만 확인할 수 있습니다.` }))
  const feedback = createFeedback()
  const modal = createModal()
  const banner = element('div', { className: 'line-banner', attrs: { role: 'status' } })
  const vacation = element('div', { className: 'line-vacation' })
  const tablist = element('div', { className: 'line-tabs', attrs: { role: 'tablist', 'aria-label': '결재선 및 대결 관리' } })
  const panel = element('div', { attrs: { role: 'tabpanel', id: 'line-panel' } })
  const requested = new URLSearchParams(window.location.search).get('tab')
  let active = TABS.includes(requested) ? requested : 'lines'
  const shared = { store, modal, feedback, signal, onChange: () => renderHeader() }
  const lines = createLinesTab(shared)
  const proxy = createProxyTab(shared)
  let received
  let pending = false

  /** 상단 띠(진행 중·예약), 휴가 안내, 탭 이름의 건수를 다시 그린다. */
  function renderHeader() {
    const proxies = store.proxies()
    const current = proxies.find((item) => proxyStatus(item, store.today) === 'ACTIVE')
    const planned = proxies.find((item) => proxyStatus(item, store.today) === 'SCHEDULED')
    const nameOf = (id) => `${store.person(id).name} ${store.person(id).position}`
    banner.classList.toggle('is-active', Boolean(current))
    banner.hidden = active !== 'lines' && !current
    banner.replaceChildren(...(current
      ? [element('span', { text: `[!] 지금 대결 중: ${nameOf(current.userId)}이(가) ${dateText(current.to)} 24:00까지 내 결재를 대신 처리할 수 있습니다.` }),
        actionButton('지금 해제', () => proxy.end(current), { signal, className: 'button button-secondary' })]
      : [element('span', { text: planned ? `지금 대결 중이 아닙니다. 예약: ${dateText(planned.from)}부터 ${nameOf(planned.userId)}` : '지금 대결 중이 아닙니다. 출장이나 휴가 전에 [대결 설정] 탭에서 대신 결재할 사람을 정할 수 있습니다.' })]))
    // 휴가가 있는데 그 기간 대결이 없으면 채우기를 권한다.
    const leave = store.vacation()
    const covered = leave && proxies.some((item) => ['ACTIVE', 'SCHEDULED'].includes(proxyStatus(item, store.today)) && item.from <= leave.from && leave.to <= item.to)
    vacation.hidden = !leave || covered
    if (leave) vacation.replaceChildren(element('span', { text: `${dateText(leave.from)} ~ ${dateText(leave.to)} 휴가가 있습니다.` }),
      actionButton('대결 기간 채우기', () => { if (select('proxy')) proxy.fill(leave.from, leave.to) }, { signal, className: 'text-button' }))
    const counts = { lines: store.lines().length, proxy: proxies.filter((item) => ['ACTIVE', 'SCHEDULED'].includes(proxyStatus(item, store.today))).length, received: store.received().length, ...store.counts?.() }
    const labels = { lines: '내 결재선', proxy: '대결 설정(대신 결재)', received: '나에게 맡겨진 대결' }
    const focused = tablist.contains(document.activeElement)
    tablist.replaceChildren(...TABS.map((id) => actionButton(`${labels[id]} ${id === 'proxy' && counts.proxy ? `${current ? '진행 중' : '예약'} ` : ''}${counts[id]}`, () => select(id), {
      signal, className: 'line-tab', attrs: { role: 'tab', id: `line-tab-${id}`, 'aria-selected': String(id === active), 'aria-controls': 'line-panel', tabindex: id === active ? '0' : '-1' },
    })))
    if (focused) tablist.querySelector(`#line-tab-${active}`)?.focus()
  }

  async function load() {
    if (pending) return
    pending = true
    state.replaceChildren()
    const timer = setTimeout(() => {
      state.replaceChildren(element('p', { text: '결재선과 대결 정보를 불러오는 중입니다…' }))
    }, 300)
    try {
      const results = await Promise.allSettled([store.loadLines(), store.loadForms(), store.loadCurrent(), store.loadDepartments()])
      if (signal.aborted) return
      if (results[0].status === 'fulfilled') await lines.reload()
      proxy.refresh()
      renderHeader()
      const failed = results.find((result) => result.status === 'rejected')
      if (failed) throw failed.reason
      state.replaceChildren()
    } catch (error) {
      if (!signal.aborted) state.replaceChildren(element('p', { className: 'line-error', text: error.message }),
        actionButton('다시 시도', load, { signal, className: 'button button-secondary' }))
    } finally {
      clearTimeout(timer)
      pending = false
    }
  }

  const state = element('div', { attrs: { role: 'status' } })

  /** 탭을 바꾼다. 저장하지 않은 결재선 변경이 있으면 먼저 묻는다. 바뀌면 true. */
  function select(id) {
    if (id !== active && (lines.isBusy() || proxy.isBusy())) return false
    if (id !== active && active === 'lines' && lines.hasUnsaved()) {
      if (!globalThis.confirm('저장하지 않은 변경이 있습니다. 버리고 이동하시겠습니까?')) return false
      lines.discard()
    }
    active = id
    banner.hidden = id !== 'lines' && !banner.classList.contains('is-active')
    vacation.classList.toggle('line-vacation-inactive', id !== 'lines')
    if (id === 'received') received ||= createReceivedTab(shared)
    if (id === 'proxy') proxy.loadHistory()
    panel.replaceChildren((id === 'lines' ? lines : id === 'proxy' ? proxy : received).element)
    panel.setAttribute('aria-labelledby', `line-tab-${id}`)
    feedback.show('')
    renderHeader()
    const url = new URL(window.location.href)
    url.searchParams.set('tab', id)
    window.history.replaceState(window.history.state, '', url)
    return true
  }

  // 좌우 방향키로 탭을 옮긴다(키보드 접근성).
  tablist.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
    if (!step) return
    event.preventDefault()
    const next = TABS[(TABS.indexOf(active) + step + TABS.length) % TABS.length]
    if (select(next)) tablist.querySelector(`#line-tab-${next}`).focus()
  }, { signal })
  document.addEventListener('keydown', (event) => {
    if (modal.element.open) return
    const tab = event.altKey && TABS[Number(event.key) - 1]
    if (tab) { event.preventDefault(); select(tab) }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's' && active === 'lines') { event.preventDefault(); lines.save() }
  }, { signal })
  window.addEventListener('beforeunload', (event) => { if (lines.hasUnsaved()) event.preventDefault() }, { signal })

  root.append(feedback.node, state, banner, tablist, vacation, panel, approvalGuide('APR_LINE_MGT'), modal.element)
  select(active)
  if (live) {
    void load()
    void store.loadVacation().then(() => { if (!signal.aborted) renderHeader() })
  }
  return () => { if (modal.element.open) modal.close(); lines.close() }
}

/*
 * [코드 리뷰]
 * - 기능: 화면 조립만 담당하고 탭 내용은 line-mgt/ 아래 파일이 만든다.
 * - 데이터 흐름: 탭 → store → onChange → 상단 띠·탭 건수 갱신.
 * [초보자 핵심 개념]
 * 1) signal: 화면을 벗어나면 등록한 이벤트가 한 번에 해제된다.
 * 2) role="tab": 화면낭독기와 키보드 사용자가 탭으로 알아볼 수 있다.
 */
