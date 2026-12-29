/**
 * @fileName proxy-tab.js
 * @description [대결 설정] 탭(현재 상태·지정 폼·이력)과 [나에게 맡겨진 대결] 탭.
 * @see ../line-mgt-screen.js, ./dialogs.js
 * @중요기능 저장 전 겹침·순환 확인, 공휴일 표시, 지정 확인창, 해제·예약 취소
 * @연계API portal/approvals/proxies
 * @history 2026.12.28 신규 작성
 * @history 2026.12.28 날짜 직접 입력·[달력], 사유 글자 수, 칸별 오류 표시, 이력 10건 페이징, 해제 시각
 */
import { element } from '../../../common/dom.js'
import { actionButton } from '../../../components/form/button.js'
import { formInput, inputControl, selectControl } from '../../../components/form/form-field.js'
import { badge, dataGrid, renderPagination } from '../../../components/kit/screen-kit.js'
import { countBusinessDays, holidayMap } from '../../../features/calendar/business-days.js'
import { LIMITS, PROXY_STATUS, addDays, dateText, dayCount, parseDate, proxyStatus } from '../../../features/approval-lines/approval-line-service.js'
import { openConfirm, openPersonPicker } from './dialogs.js'

/** 미리보기 공휴일. 운영에서는 회사 달력(tb_holiday)을 사용한다. */
const HOLIDAYS = ['2026-01-01', '2026-12-25', '2027-01-01'].map((date) => ({ startDate: date, endDate: date, name: date.endsWith('12-25') ? '성탄절' : '신정' }))
const statusBadge = (status) => badge(PROXY_STATUS[status], status === 'ACTIVE' || status === 'SCHEDULED' ? 'is-important' : 'is-muted')
const periodText = (proxy) => `${dateText(proxy.from)} ~ ${dateText(proxy.to)}`
const isLive = (status) => status === 'ACTIVE' || status === 'SCHEDULED'
/** 화면에 보이는 현재 시각(HH:mm). */
const nowTime = () => new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date())
/** 오류 문장에 해당하는 입력 칸 id. */
const fieldOf = (message) => (/시작일은/.test(message) ? 'proxy-from' : /종료일|기간|이미 대결/.test(message) ? 'proxy-to' : /사유/.test(message) ? 'proxy-reason' : 'proxy-user')

/**
 * @param {Object} options - { store, modal, feedback, signal, onChange(상단 띠·건수 갱신) }
 * @returns {{ element: HTMLElement, fill: Function, end: Function }}
 */
export function createProxyTab({ store, modal, feedback, signal, onChange }) {
  const root = element('div', { className: 'line-proxy' })
  const currentSlot = element('div')
  const formSlot = element('div')
  const historySlot = element('div')
  root.append(currentSlot, formSlot, historySlot)
  const button = (text, run, className = 'button button-secondary', attrs = {}) => actionButton(text, run, { signal, className, attrs })
  const nameOf = (id) => [store.person(id).name, store.person(id).position].filter(Boolean).join(' ')
  let form = emptyForm()
  let period = '1'
  let page = 1
  let pageSize = 10
  let history
  let historyError = ''
  let historyRequest = 0
  let saving = false

  function emptyForm() {
    return { id: null, userId: null, from: '', to: '', reason: '', notify: true }
  }

  /** 총 일수와 그 안의 주말·공휴일을 한 문장으로 만든다. */
  function periodSummary() {
    if (!form.from || !form.to || form.to < form.from) return '시작일 00:00부터 종료일 24:00까지 / 최대 30일'
    if (store.live) return `총 ${dayCount(form.from, form.to)}일`
    const result = countBusinessDays(form.from, form.to, holidayMap(HOLIDAYS))
    const holidays = result.holidays.map((day) => `${dateText(day.date).slice(5)} ${day.name}`).join(', ')
    return `총 ${dayCount(form.from, form.to)}일 (근무일 ${result.business}일${result.weekendDays.length ? `, 주말 ${result.weekendDays.length}일` : ''}${holidays ? `, ${holidays}` : ''})`
  }

  /** 해제(진행 중) 또는 예약 취소. 이력은 남는다. */
  function end(proxy) {
    if (saving) return
    const active = proxyStatus(proxy, store.today) === 'ACTIVE'
    openConfirm(modal, signal, {
      title: active ? '대결 해제 확인' : '대결 예약 취소 확인',
      texts: [
        active ? `${nameOf(proxy.userId)}에게 맡긴 대결을 지금 풉니다.` : `${dateText(proxy.from)}부터 예정된 대결을 취소합니다.`,
        ...(active ? [`${dateText(store.today)} ${nowTime()}부터 대결자가 처리할 수 없습니다.`] : []),
        '이미 대결자가 처리한 문서는 그대로 남습니다.',
      ],
      okText: active ? '지금 해제' : '예약 취소하기',
      onOk: () => commit(async () => {
        await (store.live ? store.endProxy(proxy) : store.endProxy(proxy.id, `${store.today} ${nowTime()}`))
        form = emptyForm()
        feedback.show(active ? '대결을 해제했습니다.' : '대결 예약을 취소했습니다.')
        await refreshAfterSave()
      }),
    })
  }

  /** 예약은 모든 값을, 진행 중은 종료일과 사유만 고친다. */
  function edit(proxy) {
    form = { ...proxy }
    render()
    root.querySelector('#proxy-to')?.focus()
  }

  /** 검사 → 확인창 → 저장. 오류가 있으면 저장하지 않는다. */
  async function commit(action) {
    if (saving) return
    saving = true
    const controls = [...root.querySelectorAll('button:enabled')]
    controls.forEach((button) => { button.disabled = true })
    try {
      await action()
    } catch (error) {
      if (!signal.aborted) feedback.show(error.message, true)
    } finally {
      saving = false
      controls.forEach((button) => { button.disabled = false })
    }
  }

  async function refreshAfterSave() {
    if (signal.aborted) return
    render()
    if (store.live) {
      void loadHistory(true)
      await store.loadCurrent()
      if (signal.aborted) return
      refresh()
    }
    onChange()
  }

  function submit(button) {
    button.disabled = true
    void commit(async () => {
      if (!form.userId || !form.from || !form.to) {
        showFieldError(!form.userId ? '대신 결재할 사람을 골라 주세요.' : '기간의 시작일과 종료일을 선택해 주세요.')
        return
      }
      const input = { ...form }
      const result = await store.check(input)
      if (signal.aborted || JSON.stringify(input) !== JSON.stringify(form) || !root.isConnected) return
      if (result.errors.length) { showFieldError(result.errors[0]); return }
      confirmSave(input, result.wait_cnt ?? store.pendingCount?.())
    }).finally(() => { button.disabled = false })
  }

  function showFieldError(message) {
    feedback.show(message, true)
    const field = root.querySelector(`#${fieldOf(message)}`)
    field?.setAttribute('aria-invalid', 'true')
    field?.focus()
  }

  function confirmSave(input, pendingCount) {
    const user = store.person(input.userId)
    openConfirm(modal, signal, {
      title: input.id ? '대결 변경 확인' : '대결 지정 확인',
      texts: [
        `${nameOf(user.id)}(${user.dept})에게 아래 기간 동안 내 결재를 맡깁니다.`,
        `기간: ${dateText(input.from)} 00:00 ~ ${dateText(input.to)} 24:00 (${dayCount(input.from, input.to)}일)`,
        `맡기는 것: 이 기간에 나에게 오는 결재·합의 (지금 대기 중인 ${pendingCount}건 포함)`,
        `맡기지 않는 것: ${user.name}님이 이미 결재선에 있는 문서`,
        !input.id && input.notify ? `알림: ${user.name}님에게 알림을 보냅니다.` : '알림: 보내지 않습니다.',
        '기간 중에도 내가 직접 결재할 수 있습니다. 일찍 돌아오면 [지금 해제]를 눌러 주세요.',
        `대결자가 처리한 문서에는 "[대결] ${nameOf(user.id)} (원결재: ${store.me.name})"으로 남습니다.`,
      ],
      okText: input.id ? '대결 변경' : '대결 지정',
      onOk: () => commit(async () => {
        await store.saveProxy(input)
        feedback.show(`대결을 ${input.id ? '변경' : '지정'}했습니다.${!store.live ? ' (미리보기: 실제 알림은 보내지 않습니다)' : ''}`)
        form = emptyForm()
        await refreshAfterSave()
      }),
    })
  }

  function renderCurrent(proxies) {
    const live = proxies.filter((proxy) => isLive(proxyStatus(proxy, store.today))).sort((a, b) => a.from.localeCompare(b.from))
    const cards = live.map((proxy) => {
      const status = proxyStatus(proxy, store.today)
      return element('div', { className: 'line-proxy-now' }, [
        statusBadge(status),
        element('p', { text: `${nameOf(proxy.userId)}에게 ${periodText(proxy)} (00:00 ~ 24:00) 대결을 맡깁니다.${status === 'SCHEDULED' ? ` 시작까지 ${dayCount(store.today, proxy.from) - 1}일` : ''}` }),
        element('p', { className: 'muted', text: `사유: ${proxy.reason || '-'} · 지정일 ${proxy.createdAt || '-'}` }),
        element('div', { className: 'line-actions' }, [button('수정', () => edit(proxy)), button(status === 'ACTIVE' ? '지금 해제' : '예약 취소', () => end(proxy))]),
      ])
    })
    return element('section', { className: 'panel' }, [
      element('div', { className: 'panel-heading' }, [element('h2', { text: '현재 대결 상태' })]),
      ...(cards.length ? cards : [element('p', { className: 'muted', text: '지금 대결 중이 아닙니다. 출장이나 휴가 전에 대신 결재할 사람을 정해 두세요.' })]),
    ])
  }

  const hasPlanned = () => !form.id && store.proxies().some((proxy) => isLive(proxyStatus(proxy, store.today)))

  function renderForm() {
    const activeEdit = form.id && proxyStatus(form, store.today) === 'ACTIVE'
    const result = element('ul', { className: 'line-check-list', attrs: { 'aria-live': 'polite' } })
    const summary = element('p', { className: 'muted', text: periodSummary() })
    /** 값이 바뀔 때마다 검사 결과를 다시 보여 준다. 대상과 기간이 다 차기 전에는 비워 둔다. */
    let timer
    let checkRequest = 0
    const refresh = () => {
      summary.textContent = periodSummary()
      clearTimeout(timer)
      const current = ++checkRequest
      result.replaceChildren()
      if (!form.userId || !form.from || !form.to) return
      const inspect = async () => {
        if (signal.aborted || !result.isConnected) return
        try {
          const { errors, warnings, wait_cnt, holidays, days, weekend_days } = await store.check({ ...form })
          if (signal.aborted || current !== checkRequest || !result.isConnected) return
          const rows = [...errors.map((text) => ['오류', text]), ...warnings.map((text) => ['주의', text])]
          if (!errors.length) {
            rows.push(['확인', `겹치는 대결이 없습니다. 지금 결재 대기 중인 ${wait_cnt ?? store.pendingCount?.()}건도 기간이 시작되면 대결자가 처리할 수 있습니다.`])
            if (store.live) summary.textContent = `총 ${days}일 (주말 ${weekend_days}일${holidays.length ? `, ${holidays.map(({ date, name }) => `${dateText(date)} ${name}`).join(', ')}` : ''})`
          }
          result.replaceChildren(...rows.map(([kind, text]) => element('li', { className: `is-${kind === '오류' ? 'error' : kind === '주의' ? 'warning' : 'ok'}`, text: `[${kind}] ${text}` })))
        } catch (error) {
          if (!signal.aborted && current === checkRequest) result.replaceChildren(element('li', { className: 'is-error', text: error.message }))
        }
      }
      timer = setTimeout(inspect, store.live ? 300 : 0)
    }
    const selected = form.userId ? store.person(form.userId) : null
    const affiliation = [selected?.division, selected?.dept].filter(Boolean).join('/')
    const user = formInput('text', { id: 'proxy-user', value: selected ? `${nameOf(selected.id)}${affiliation ? ` (${affiliation})` : ''}` : '', attrs: { readonly: '', placeholder: '[찾기]를 눌러 선택' } })
    const locked = activeEdit ? { disabled: '', title: '진행 중인 대결은 대결자와 시작일을 바꿀 수 없습니다.' } : {}
    const find = button('찾기', () => openPersonPicker(modal, signal, {
      people: store.people?.() ?? [], searchPeople: store.searchPeople, departments: store.departments?.(), me: store.me, recent: store.recentPeople(),
      onPick: (person) => { form.userId = person.id; store.remember(person.id); render() },
    }), 'button button-secondary', locked)
    const clearUser = button('×', () => { form.userId = null; render() }, 'text-button', { 'aria-label': '대결자 지우기', ...(form.userId && !activeEdit ? {} : { disabled: '' }) })

    /** 직접 입력(20261224 가능) 칸과 [달력] 버튼. 둘 중 어느 쪽으로 넣어도 같은 값이 된다. */
    const dateField = (key, id, label, disabled) => {
      const day = element('span', { className: 'muted', text: form[key] ? dateText(form[key]).slice(10) : '' })
      const text = formInput('text', { id, value: form[key], label, attrs: { maxlength: '10', inputmode: 'numeric', placeholder: 'YYYY-MM-DD', ...(disabled ? { disabled: '' } : {}) } })
      const picker = inputControl('date', { label: `${label} 달력`, className: 'line-date-picker', attrs: { tabindex: '-1' } })
      const set = (value) => {
        form[key] = value
        text.value = value
        text.removeAttribute('aria-invalid')
        day.textContent = value ? dateText(value).slice(10) : ''
      }
      /** 하루 대결이 흔하므로 종료일이 비었거나 더 이르면 시작일로 맞춘다. */
      const commit = (raw) => {
        const value = parseDate(raw)
        if (raw && !value) { text.setAttribute('aria-invalid', 'true'); feedback.show('날짜는 2026-12-24 또는 20261224 형식으로 입력해 주세요.', true); form[key] = ''; refresh(); return }
        set(value)
        if (key === 'from' && value && (!form.to || form.to < value)) setEnd(value)
        refresh()
      }
      text.addEventListener('change', () => commit(text.value), { signal })
      picker.addEventListener('change', () => commit(picker.value), { signal })
      const open = button('달력', () => { picker.value = form[key]; picker.showPicker() }, 'button button-secondary', { 'aria-label': `${label} 달력 열기`, ...(disabled ? { disabled: '' } : {}) })
      return { node: element('span', { className: 'line-date' }, [text, day, open, picker]), set }
    }
    const { node: from } = dateField('from', 'proxy-from', '대결 시작일', activeEdit)
    const { node: to, set: setEnd } = dateField('to', 'proxy-to', '대결 종료일', false)
    const count = element('span', { className: 'muted', text: `(${form.reason.length}/${LIMITS.reason}, 대결자에게 보입니다)` })
    const reason = element('textarea', { className: 'form-control', attrs: { id: 'proxy-reason', rows: '1', maxlength: String(LIMITS.reason), placeholder: '예) 해외 출장, 연차 휴가' } })
    reason.value = form.reason
    reason.addEventListener('input', () => { form.reason = reason.value; count.textContent = `(${reason.value.length}/${LIMITS.reason}, 대결자에게 보입니다)`; refresh() }, { signal })
    const notify = inputControl('checkbox', { id: 'proxy-notify' })
    notify.checked = form.notify
    notify.disabled = Boolean(activeEdit)
    notify.addEventListener('change', () => { form.notify = notify.checked }, { signal })
    const row = (label, id, children, required = false) => element('div', { className: `line-field${required ? ' is-required' : ''}` }, [element('label', { text: label, attrs: { for: id } }), ...children])
    refresh()
    return element('section', { className: 'panel' }, [
      element('div', { className: 'panel-heading' }, [element('h2', { text: form.id ? '대결 변경' : '새 대결 지정' }), element('span', { className: 'muted', text: hasPlanned() ? '* 필수 · 예약이 있어 기간이 겹치지 않게 지정해야 합니다.' : '* 필수' })]),
      element('div', { className: 'approval-line-fields line-fields' }, [
        row('대결자', 'proxy-user', [user, clearUser, find], true),
        row('기간', 'proxy-from', [from, element('span', { text: '~' }), to, summary], true),
        row('사유', 'proxy-reason', [reason, count]),
        row('알림', 'proxy-notify', [element('label', { className: 'line-check' }, [notify, element('span', { text: '대결자에게 알림 보내기' })])]),
      ]),
      result,
      element('div', { className: 'line-actions' }, [
        button('입력 지우기', () => { form = emptyForm(); feedback.show(''); render() }),
        button(form.id ? '대결 변경' : '대결 지정', (event) => submit(event.currentTarget), 'button'),
      ]),
    ])
  }

  function renderHistory(proxies) {
    const since = period === 'all' ? '' : addDays(store.today, -365 * Number(period))
    const rows = store.live ? history?.rows ?? [] : proxies.filter((proxy) => proxy.to >= since)
    const total = store.live ? history?.total ?? 0 : rows.length
    const pages = Math.max(1, Math.ceil(total / pageSize))
    const pageBox = element('div')
    renderPagination(pageBox, { page, totalPages: pages, size: pageSize },
      (value) => { page = value; updateHistory() },
      (value) => { pageSize = value; page = 1; updateHistory() }, signal, { pageSizes: [10, 20, 50] })
    const select = selectControl('proxy-period', [{ value: '1', label: '최근 1년' }, { value: '3', label: '최근 3년' }, { value: 'all', label: '전체' }], { value: period })
    select.setAttribute('aria-label', '이력 기간')
    select.addEventListener('change', () => { period = select.value; page = 1; updateHistory() }, { signal })
    return element('section', { className: 'panel' }, [
      element('div', { className: 'panel-heading' }, [element('h2', { text: `내 대결 이력 총 ${total}건` }), select]),
      ...(historyError ? [element('p', { className: 'line-error', text: historyError }), button('다시 시도', () => loadHistory(true))] : []),
      dataGrid([
        { title: '대결자', render: (proxy) => nameOf(proxy.userId) },
        { title: '기간', render: periodText },
        { title: '상태', render: (proxy) => statusBadge(proxyStatus(proxy, store.today)) },
        { title: '사유', render: (proxy) => `${proxy.reason || '-'}${proxy.stoppedAt ? ` (${proxy.stoppedAt} ${PROXY_STATUS[proxy.stopped]})` : ''}` },
        { title: '처리', render: (proxy) => {
          const status = proxyStatus(proxy, store.today)
          if (!isLive(status)) return '-'
          return element('span', { className: 'line-row-actions' }, [button('수정', () => edit(proxy), 'text-button'), button(status === 'ACTIVE' ? '지금 해제' : '예약 취소', () => end(proxy), 'text-button')])
        } },
      ], store.live ? rows : rows.slice((page - 1) * pageSize, page * pageSize), { caption: '내 대결 이력', emptyText: store.live && !history && !historyError ? '대결 이력을 불러오는 중입니다…' : '대결 이력이 없습니다.' }),
      pageBox,
    ])
  }

  function updateHistory() {
    if (store.live) void loadHistory(true)
    else render()
  }

  async function loadHistory(force = false) {
    if (!store.live || (!force && historyRequest)) return
    const generation = ++historyRequest
    history = undefined
    historyError = ''
    historySlot.replaceChildren(renderHistory(store.proxies()))
    try {
      const next = await store.history(period, page, pageSize)
      if (generation !== historyRequest || signal.aborted) return
      history = next
      const lastPage = Math.max(1, Math.ceil(next.total / pageSize))
      if (page > lastPage) { page = lastPage; await loadHistory(true); return }
    } catch (error) {
      if (generation === historyRequest) historyError = error.message
    }
    if (generation === historyRequest && !signal.aborted) historySlot.replaceChildren(renderHistory(store.proxies()))
  }

  function render() {
    refresh()
    formSlot.replaceChildren(renderForm())
  }
  function refresh() {
    const proxies = store.proxies()
    currentSlot.replaceChildren(renderCurrent(proxies))
    historySlot.replaceChildren(renderHistory(proxies))
  }
  render()

  return {
    element: root,
    loadHistory,
    refresh,
    isBusy: () => saving,
    /** 휴가 기간처럼 밖에서 정한 기간을 폼에 채운다. */
    fill(from, to) { form = { ...emptyForm(), from, to, reason: '연차 휴가' }; render() },
    end,
  }
}

/** [나에게 맡겨진 대결] 탭. 상태를 고르고 [조회]를 눌러 거른다. */
export function createReceivedTab({ store, signal }) {
  const root = element('section', { className: 'panel' })
  const status = selectControl('received-status', [{ value: 'live', label: '진행/예약' }, { value: 'done', label: '종료' }, { value: 'all', label: '전체' }], { value: 'live' })
  const table = element('div')
  const heading = element('h2')
  const pageBox = element('div')
  let applied = 'live'
  let page = 1
  let size = 10
  let generation = 0
  const render = (rows, total) => {
    heading.textContent = `나를 대결자로 지정한 내역 총 ${total}건`
    table.replaceChildren(dataGrid([
      { title: '원래 결재자', render: (proxy) => {
        const owner = store.person(proxy.ownerId)
        return [owner.name, owner.position, owner.dept && `(${owner.dept})`].filter(Boolean).join(' ')
      } },
      { title: '기간', render: periodText },
      { title: '상태', render: (proxy) => statusBadge(proxyStatus(proxy, store.today)) },
      { title: '사유', render: (proxy) => proxy.reason || '-' },
      { title: '대기 문서', render: (proxy) => (proxyStatus(proxy, store.today) === 'ACTIVE' ? `${proxy.pending}건` : '-') },
      { title: '이동', render: (proxy) => (proxyStatus(proxy, store.today) === 'ACTIVE'
        ? element('a', { className: 'button button-secondary', text: '대기 문서 보기', attrs: { href: `./box-wait.html?filter=proxy&from_user=${encodeURIComponent(proxy.ownerId)}` } })
        : '-') },
    ], rows, { caption: '나에게 맡겨진 대결', emptyText: '나를 대결자로 지정한 내역이 없습니다.' }))
    if (store.live) renderPagination(pageBox, { page, size, totalPages: Math.max(1, Math.ceil(total / size)) },
      (value) => { page = value; void load() }, (value) => { size = value; page = 1; void load() }, signal, { pageSizes: [10, 20, 50] })
  }
  async function load() {
    if (!store.live) {
      const rows = store.received().filter((proxy) => applied === 'all' || (applied === 'live') === isLive(proxyStatus(proxy, store.today)))
      render(rows, rows.length)
      return
    }
    const current = ++generation
    table.setAttribute('aria-busy', 'true')
    table.replaceChildren(element('p', { text: '맡겨진 대결을 불러오는 중입니다…', attrs: { role: 'status' } }))
    pageBox.replaceChildren()
    try {
      const { rows, total } = await store.loadReceived(applied, page, size)
      if (current === generation && !signal.aborted) render(rows, total)
    } catch (error) {
      if (current === generation && !signal.aborted) table.replaceChildren(
        element('p', { text: error.message, className: 'line-error', attrs: { role: 'alert' } }),
        actionButton('다시 시도', load, { signal, className: 'button button-secondary' }),
      )
    } finally {
      if (current === generation) table.removeAttribute('aria-busy')
    }
  }
  const searchRows = () => { applied = status.value; page = 1; void load() }
  const search = element('form', { className: 'search-box line-received-search', attrs: { 'aria-label': '맡겨진 대결 조회' } }, [
    element('div', { className: 'line-field' }, [element('label', { text: '상태', attrs: { for: 'received-status' } }), status]),
    element('div', { className: 'search-actions' }, [
      actionButton('초기화', () => { status.value = 'live'; searchRows() }, { signal, className: 'button button-secondary' }),
      element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } }),
    ]),
  ])
  search.addEventListener('submit', (event) => { event.preventDefault(); searchRows() }, { signal })
  heading.textContent = '나를 대결자로 지정한 내역'
  root.append(element('div', { className: 'panel-heading line-received-heading' }, [heading, search]), table, pageBox,
    element('p', { className: 'muted', text: '대결 기간에 원래 결재자의 결재 대기 문서는 내 결재 대기함의 [대결]에 함께 나옵니다.' }),
    element('p', { className: 'muted', text: '대결을 맡을 수 없다면 원래 결재자에게 직접 알려 주세요. 이 화면에서는 거절할 수 없습니다.' }))
  void load()
  return { element: root }
}

/*
 * [코드 리뷰]
 * - 기능: 대결 지정·변경·해제와 받은 대결 조회. 흐름: 폼 → store.check → 확인창 → store.saveProxy → 다시 그리기.
 * [초보자 핵심 개념]
 * 1) 저장 전 검사: 입력 중에도 같은 check 함수를 불러 미리 알려 준다.
 * 2) 상태는 계산: 예약·진행·종료는 오늘 날짜로 계산해 따로 저장하지 않는다.
 */
