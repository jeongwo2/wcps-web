/**
 * @fileName todo-cal-screen.js
 * @description 달력 왼쪽·선택 날짜 목록 오른쪽의 분할 화면에서 본인 일정과 할일을 관리한다.
 * @see 나의 업무 > 일정 할 일 (MYW_TODO_CAL)
 * @중요기능 월·주·일 조회, 날짜 더블클릭 등록, 일정 클릭 수정·드래그 이동, 완료·삭제
 * @dependencies ../../features/portal/portal-service.js, ../../components/widgets/calendar-board.js
 *               ../../common/dom.js, ../../components/form/button.js, ../../components/ui/modal.js
 *               ../../common/date.js, ../../components/form/form-field.js
 *               ../../components/kit/screen-kit.js
 * @연계API portal/schedules, {id}/date, {id}/completion, {id} (portal-service.js 경유)
 * @history 2026.11.19 일정 클릭·키보드 날짜·시간 수정 팝업 및 실패 입력 보존
 * @history 2026.11.18 준비 상태에서도 달력 유지, 입력 보호 및 오래된 조회 응답 방지
 * @history 2026.11.18 FullCalendar 월간 달력 적용 및 날짜·시간 입력 행 확장
 */
import { createPortalService, NOT_CONNECTED } from '../../features/portal/portal-service.js'
import { createCalendar } from '../../components/widgets/calendar-board.js'
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { createModal } from '../../components/ui/modal.js'
import { formatDate } from '../../common/date.js'
import { formField, formInput, inputControl, selectControl, withAllOption, wrappedFormField } from '../../components/form/form-field.js'
import {
  badge,
  createFeedback,
  pageHeader,
  todayKey,
  toDateKey,
} from '../../components/kit/screen-kit.js'

const KINDS = [
  { value: 'EVENT', label: '일정' },
  { value: 'TODO', label: '할일' },
]
const FILTERS = withAllOption([
  { value: 'open', label: '미완료' },
  { value: 'done', label: '완료' },
])
const CALENDAR_VIEWS = [
  { value: 'dayGridMonth', label: '월간', unit: '달' },
  { value: 'dayGridWeek', label: '주간', unit: '주' },
  { value: 'dayGridDay', label: '일간', unit: '날' },
]

/**
 * @name mount
 * @param {Object} options - 컨테이너, 공통 request, 미리보기 여부, 취소 신호와 라우트
 * @returns {Function} 화면 종료 시 사용하는 정리 함수
 */
export function mount({ container, preview, signal: parentSignal, route, request }) {
  const lifecycle = new AbortController()
  const signal = lifecycle.signal
  const service = createPortalService({ preview, request, signal })
  const feedback = createFeedback()
  const formFeedback = createFeedback()
  formFeedback.node.classList.add('grid-full')
  const registrationModal = createModal()
  const moveModal = createModal()
  moveModal.element.classList.add('todo-registration')
  let moveFocusId
  registrationModal.element.classList.add('todo-registration')
  let registrationTrigger
  const today = todayKey()
  const state = {
    selected: today,
    items: [],
    filter: '',
    tab: 'schedule',
    status: 'loading',
  }
  let disposed = false
  let generation = 0
  let mutating = false
  let calendarWidget
  let currentRange
  let pendingLoad = Promise.resolve()
  let expanded = false
  let lastMove
  let listView = false
  let calendarPanel
  const calendarList = element('ul', { className: 'simple-list simple-list-divided', attrs: { hidden: '', 'aria-label': '기간별 일정 목록' } })
  const layers = new Map()
  const miniCalendar = element('div', { className: 'todo-mini-calendar', attrs: { 'aria-label': '날짜 빠른 선택' } })
  const layerOf = item => item.layer || (['DEPT', 'ALL'].includes(item.scopeCd) ? item.scopeCd : ['LEAVE', 'HOLIDAY'].includes(item.kind) ? item.kind : 'MY')
  const canEdit = item => layerOf(item) === 'MY' && item.editable !== false && !['LEAVE', 'HOLIDAY'].includes(item.kind)
  /**
   * @description 현재 화면·위젯의 요청, 이벤트 또는 인스턴스를 정리한다.
   * @사용처 같은 파일의 mount(), 이벤트·목록 콜백.
   */
  const dispose = () => {
    if (disposed) return
    disposed = true
    if (document.fullscreenElement === calendarPanel) void document.exitFullscreen().catch(() => {})
    lifecycle.abort()
    if (registrationModal.element.open) registrationModal.close()
    if (moveModal.element.open) moveModal.close()
    calendarWidget?.destroy()
  }
  parentSignal?.addEventListener('abort', dispose, { once: true })
  if (parentSignal?.aborted) dispose()

  const monthLabel = element('h2', {
    className: 'portal-month-label',
    attrs: { 'aria-live': 'polite' },
  })
  const calendar = element('div', {
    className: 'todo-fullcalendar',
    attrs: {
      role: 'region',
      'aria-label': '월간 달력 영역',
      'data-calendar-library': 'fullcalendar',
    },
  })
  const listTitle = element('h2')
  const listCount = element('span', { className: 'muted', attrs: { 'aria-live': 'polite' } })
  const list = element('ul', {
    className: 'simple-list simple-list-divided portal-item-list',
    attrs: { 'aria-label': '선택 날짜 일정 목록', tabindex: '0' },
  })
  const listDetails = element('details', { className: 'todo-query-results', attrs: { open: '' } }, [
    element('summary', { className: 'todo-list-toggle' }, [listTitle]),
    list,
  ])
  const todoList = element('ul', { className: 'simple-list simple-list-divided', attrs: { 'aria-label': '내 할 일' } })
  const todoCount = element('span', { className: 'muted', attrs: { 'aria-live': 'polite' } })
  const todoRange = element('span', { className: 'muted', attrs: { 'aria-live': 'polite' } })
  const quickTitle = formInput('text', { id: 'todo-quick-title', attrs: { maxlength: '100', required: '', placeholder: '새 할 일 입력 후 Enter' } })
  const quickForm = element('form', { className: 'todo-quick-form' }, [
    wrappedFormField('새 할 일', quickTitle), element('button', { className: 'button', text: '추가', attrs: { type: 'submit' } }),
  ])
  quickForm.addEventListener('submit', event => {
    event.preventDefault()
    const title = quickTitle.value.trim()
    if (!title) return
    void act(async () => { await service.addItem({ kind: 'TODO', title, date: todayKey(), time: '', memo: '' }); quickTitle.value = '' }, '할 일을 등록했습니다.')
  }, { signal })
  const undo = actionButton('이동 실행취소', async () => {
    if (!lastMove || mutating) return
    const previous = lastMove
    const current = state.items.find(item => item.id === previous.id)
    if (!current || !canEdit(current)) return
    if (await moveItem(current, previous, undefined, false)) { lastMove = undefined; undo.hidden = true }
  }, { signal, className: 'button button-secondary todo-undo', attrs: { hidden: '' } })
  const filterSelect = selectControl('todo-filter', FILTERS)
  const queryDate = inputControl('date', {
    id: 'todo-query-date',
    className: 'form-control',
    value: today,
    attrs: { required: '', min: '0001-01-01', max: '9999-12-31' },
  })
  const controls = {
    kind: selectControl('todo-kind', KINDS),
    title: inputControl('text', {
      id: 'todo-title',
      className: 'form-control',
      attrs: { maxlength: '100', required: '', placeholder: '일정 또는 할일 제목을 입력하세요.' },
    }),
    date: inputControl('date', {
      id: 'todo-date',
      className: 'form-control',
      value: today,
      attrs: { required: '' },
    }),
    time: formInput('time', { id: 'todo-time', }),
    memo: element('textarea', {
      className: 'form-control',
      attrs: { id: 'todo-memo', maxlength: '500', rows: '6', placeholder: '장소, 준비사항 등 필요한 내용을 입력하세요.' },
    }),
  }
  const form = element(
    'form',
    { className: 'detail-form-grid', attrs: { 'aria-label': '일정·할일 등록', novalidate: '' } },
    [
      formFeedback.node,
      wrappedFormField('구분', controls.kind, { className: 'form-field grid-full' }),
      wrappedFormField('제목', controls.title, { className: 'form-field grid-full' }),
      wrappedFormField('날짜', controls.date, { className: 'form-field grid-full' }),
      wrappedFormField('시간(선택)', controls.time, { className: 'form-field grid-full' }),
      wrappedFormField('메모(선택)', controls.memo, { className: 'form-field grid-full' }),
      element('div', { className: 'search-actions grid-full' }, [
        actionButton('취소', () => registrationModal.close(), { signal, className: 'button button-secondary' }),
        element('button', { className: 'button', text: '등록', attrs: { type: 'submit' } }),
      ]),
    ],
  )

  const prevButton = actionButton('이전 달', () => calendarWidget?.prev(), {
    signal,
    className: 'button button-secondary',
  })
  const nextButton = actionButton('다음 달', () => calendarWidget?.next(), {
    signal,
    className: 'button button-secondary',
  })
  const todayButton = actionButton(
    '오늘',
    () => {
      selectDate(today)
      calendarWidget?.gotoDate(today)
    },
    { signal, className: 'button button-secondary' },
  )
  const viewButtons = CALENDAR_VIEWS.map((view) => actionButton(view.label, () => {
    listView = false; calendar.hidden = false; calendarList.hidden = true
    listViewButton.setAttribute('aria-pressed', 'false')
    calendarWidget.changeView(view.value, state.selected)
  }, {
    signal,
    className: 'button button-secondary',
    attrs: { 'data-calendar-view': view.value, 'aria-pressed': String(view.value === 'dayGridMonth') },
  }))
  const listViewButton = actionButton('목록', () => {
    listView = true; calendar.hidden = true; calendarList.hidden = false
    viewButtons.forEach(button => button.setAttribute('aria-pressed', 'false'))
    listViewButton.setAttribute('aria-pressed', 'true'); render()
  }, { signal, className: 'button button-secondary', attrs: { 'aria-pressed': 'false' } })
  const displayEvent = inputControl('checkbox', { id: 'todo-display-event', attrs: { checked: '' } })
  const displayTodo = inputControl('checkbox', { id: 'todo-display-todo', attrs: { checked: '' } })
  const displayCompleted = inputControl('checkbox', { id: 'todo-display-completed', attrs: { checked: '' } })
  const displayControls = [displayEvent, displayTodo, displayCompleted]
  const layerControls = element('div', { className: 'todo-layer-controls' }, [
    element('span', { className: 'todo-layer-label', text: '표시' }),
    ...[['MY', '내 일정', true], ['DEPT', '부서', false], ['ALL', '전사', false], ['LEAVE', '휴가', false], ['HOLIDAY', '공휴일', false]].map(([key, label, available]) => {
      const control = inputControl('checkbox', { attrs: { checked: '', ...(!available ? { disabled: '' } : {}) } })
      layers.set(key, control)
      control.addEventListener('change', render, { signal })
      return element('label', { className: `todo-layer-option todo-layer-${key.toLowerCase()}` }, [control, element('span', { text: label })])
    }),
    actionButton('전체 켜기', () => {
      layers.forEach(control => { if (!control.disabled) control.checked = true })
      displayEvent.checked = true
      displayTodo.checked = true
      render()
    }, { signal, className: 'text-button' }),
  ])
  const miniCalendarDetails = element('details', { className: 'todo-period-picker' }, [
    element('summary', { className: 'todo-period-label', attrs: { 'aria-label': '기간 선택' } }, [monthLabel]),
    miniCalendar,
  ])
  const sizeButton = actionButton('키우기', () => {
    expanded = !expanded
    workspace.classList.toggle('is-expanded', expanded)
    sizeButton.textContent = expanded ? '줄이기' : '키우기'
    sizeButton.setAttribute('aria-pressed', String(expanded))
    calendarWidget?.setOption('dayMaxEvents', expanded ? 6 : 3)
    calendarWidget?.updateSize()
  }, {
    signal,
    className: 'button button-secondary',
    attrs: { 'aria-pressed': 'false', 'aria-controls': 'todo-calendar-workspace' },
  })
  const fullscreenButton = actionButton('전체보기', async () => {
    try {
      if (document.fullscreenElement === calendarPanel) await document.exitFullscreen()
      else if (calendarPanel.requestFullscreen) await calendarPanel.requestFullscreen()
      else feedback.show('이 브라우저에서는 전체 화면을 지원하지 않습니다.', true)
    } catch {
      feedback.show('전체 화면을 열 수 없습니다. 브라우저 설정을 확인해 주세요.', true)
    }
  }, { signal, className: 'button button-secondary', attrs: { 'aria-pressed': 'false', 'aria-controls': 'todo-calendar-panel' } })
  document.addEventListener('fullscreenchange', () => {
    const active = document.fullscreenElement === calendarPanel
    fullscreenButton.textContent = active ? '닫기' : '전체보기'
    fullscreenButton.setAttribute('aria-pressed', String(active))
    calendarWidget?.updateSize()
  }, { signal })
  const queryForm = element('form', {
    className: 'todo-query-form',
    attrs: { 'aria-label': '일정 조회 조건' },
  }, [
    element('h2', { text: '일정 조회' }),
    formField('조회 날짜', queryDate, { className: 'todo-query-field' }),
    formField('완료 상태', filterSelect, { className: 'todo-query-field' }),
    listCount,
    element('div', { className: 'search-actions' }, [
      element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } }),
    ]),
  ])
  registrationModal.element.querySelector('.modal-body').append(form)
  const queryDetails = element('details', { className: 'todo-query-details' }, [
    element('summary', { text: '조회 조건' }), queryForm,
  ])
  const registerButton = actionButton('일정 등록', (event) => {
    openRegistration(state.selected, event.currentTarget)
  }, { signal, className: 'button' })
  const todoDetails = element('details', { className: 'todo-section-details todo-tasks-details', attrs: { open: '' } }, [
    element('summary', {}, [element('span', { text: '내 할 일' }), todoCount]),
    element('div', { className: 'todo-range-toolbar' }, [
      todoRange,
      actionButton('이전 기간', () => calendarWidget?.prev(), { signal, className: 'button button-secondary' }),
      actionButton('다음 기간', () => calendarWidget?.next(), { signal, className: 'button button-secondary' }),
    ]),
    quickForm, todoList,
  ])
  const scheduleTab = actionButton('내 일정', () => setTab('schedule'), {
    signal, className: 'todo-tab', attrs: { role: 'tab', 'aria-selected': 'true', 'aria-controls': 'todo-calendar-workspace' },
  })
  const departmentTab = actionButton('부서 일정', () => {}, {
    signal, className: 'todo-tab', attrs: { role: 'tab', 'aria-selected': 'false', disabled: '', title: '부서 일정 조회 연동 후 이용할 수 있습니다.' },
  })
  const todoTab = actionButton('내 할 일', () => setTab('todo'), {
    signal, className: 'todo-tab', attrs: { role: 'tab', 'aria-selected': 'false', 'aria-controls': 'todo-calendar-workspace' },
  })
  const rightHandle = element('div', { className: 'todo-resize-handle', attrs: { role: 'separator', tabindex: '0', 'aria-label': '오른쪽 영역 너비 조절', 'aria-orientation': 'vertical', 'aria-valuemin': '220', 'aria-valuemax': '480', 'aria-valuenow': '300' } })
  const workspace = element('div', {
    className: 'todo-calendar-workspace',
    attrs: { id: 'todo-calendar-workspace' },
  }, [
    calendarPanel = element('section', { className: 'panel todo-calendar-panel', attrs: { id: 'todo-calendar-panel' } }, [
      element('div', { className: 'todo-calendar-toolbar' }, [
        element('div', { className: 'todo-calendar-navigation' }, [
          todayButton, prevButton, nextButton, miniCalendarDetails,
        ]),
        element('div', { className: 'toolbar-group' }, [...viewButtons, listViewButton, registerButton]),
      ]),
      element('div', { className: 'todo-calendar-view-toolbar' }, [
        layerControls,
        element('div', { className: 'toolbar-group todo-calendar-size-controls' }, [sizeButton, fullscreenButton]),
      ]),
      queryDetails,
      element('div', { className: 'todo-calendar-options' }, [
        element('fieldset', { className: 'todo-display-filters' }, [
          element('legend', { className: 'visually-hidden', text: '달력 표시 항목' }),
          element('label', { className: 'todo-display-option todo-display-event', attrs: { for: displayEvent.id } }, [
            displayEvent, element('span', { text: '일정' }),
          ]),
          element('label', { className: 'todo-display-option todo-display-todo', attrs: { for: displayTodo.id } }, [
            displayTodo, element('span', { text: '할일' }),
          ]),
          element('label', { className: 'todo-display-option', attrs: { for: displayCompleted.id } }, [
            displayCompleted, element('span', { text: '완료된 할일 표시' }),
          ]),
        ]),
        element('p', {
          className: 'muted todo-calendar-help',
          text: '날짜 클릭: 목록 선택 · 빈 날짜 더블클릭: 등록 · 일정 막대를 끌어 이동하면 자동 저장 · 모바일: 길게 눌러 이동',
        }),
      ]),
      calendar,
      calendarList,
      registrationModal.element,
      moveModal.element,
    ]),
    rightHandle, element('section', {
      className: 'panel todo-list-panel', attrs: { 'aria-label': '선택 날짜 일정 목록 영역' },
    }, [listDetails, todoDetails]),
  ])

  function setTab(tab) {
    state.tab = tab
    workspace.classList.toggle('is-todo-view', tab === 'todo')
    scheduleTab.setAttribute('aria-selected', String(tab === 'schedule'))
    todoTab.setAttribute('aria-selected', String(tab === 'todo'))
    listDetails.hidden = tab === 'todo'
    render()
    if (tab === 'schedule') calendarWidget?.updateSize()
    else quickTitle.focus()
  }

  function setupResize(handle, side, initial, minimum, maximum) {
    let width = initial, dragging
    const update = value => {
      const available = workspace.clientWidth - 360
      width = Math.max(minimum, Math.min(maximum, Math.max(minimum, available), Math.round(value)))
      workspace.style.setProperty(`--todo-${side}-width`, `${width}px`)
      handle.setAttribute('aria-valuenow', String(width))
      calendarWidget?.updateSize()
    }
    handle.addEventListener('pointerdown', event => {
      if (event.button !== 0) return
      dragging = { x: event.clientX, width }
      handle.setPointerCapture(event.pointerId)
      event.preventDefault()
    }, { signal })
    handle.addEventListener('pointermove', event => {
      if (dragging) update(dragging.width - (event.clientX - dragging.x))
    }, { signal })
    handle.addEventListener('pointerup', () => { dragging = undefined }, { signal })
    handle.addEventListener('pointercancel', () => { dragging = undefined }, { signal })
    handle.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
      event.preventDefault()
      const direction = event.key === 'ArrowRight' ? 1 : -1
      update(event.key === 'Home' ? minimum : event.key === 'End' ? maximum : width - direction * 10)
    }, { signal })
  }
  setupResize(rightHandle, 'right', 300, 220, 480)

  container.append(
    element('div', { className: 'portal-page todo-calendar-page' }, [
      ...pageHeader(route, '일정과 할일을 달력에서 확인하고 날짜별로 관리합니다.', preview),
      feedback.node,
      undo,
      element('div', { className: 'todo-tabs', attrs: { role: 'tablist', 'aria-label': '일정관리 보기' } }, [scheduleTab, departmentTab, todoTab]),
      workspace,
    ]),
  )

  /**
   * @description 선택 날짜로 일정 등록 폼을 열고 작성 중인 입력과 초점을 관리한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  function openRegistration(key, trigger) {
    if (state.status !== 'ready' || mutating) return
    const hasDraft = controls.title.value.trim() || controls.memo.value.trim() || controls.time.value
    if (hasDraft && controls.date.value !== key &&
        !globalThis.confirm('작성 중인 일정의 날짜를 선택한 날짜로 변경하시겠습니까?')) return
    controls.date.value = key
    registrationTrigger = trigger
    if (!registrationModal.element.open) {
      formFeedback.show('')
      registrationModal.open('일정·할일 등록', form)
    }
    controls.title.focus()
  }

  /**
   * @description 일정 등록 팝업을 연 요소로 초점을 돌려주고 없으면 날짜 조회 입력으로 이동한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  function restoreRegistrationFocus() {
    const target = registrationTrigger?.isConnected && !registrationTrigger.matches(':disabled')
      ? registrationTrigger : queryDate
    target.focus({ preventScroll: true })
  }

  // 기존 이동 API만 사용해 제목·메모·완료 상태를 보존한다.
  function openMove(item) {
    if (state.status !== 'ready' || mutating || !canEdit(item)) return
    moveFocusId = String(item.id)
    const date = inputControl('date', {
      id: 'todo-edit-date', value: item.date, className: 'form-control',
      attrs: { required: '', min: '0001-01-01', max: '9999-12-31' },
    })
    const time = inputControl('time', {
      id: 'todo-edit-time', value: item.time || '', className: 'form-control',
    })
    const errors = createFeedback()
    const editor = element('form', { className: 'form-grid' }, [
      element('p', { className: 'grid-full', text: item.title }),
      wrappedFormField('변경 날짜', date),
      wrappedFormField('변경 시간(선택)', time, { className: 'grid-full' }),
      element('p', { className: 'muted grid-full', text: '시간을 비우면 종일 일정으로 변경합니다. 달력에서 다른 날짜로 끌어 이동할 수도 있습니다.' }),
      errors.node,
      element('div', { className: 'search-actions grid-full' }, [
        actionButton('취소', () => moveModal.close(), { signal, className: 'button button-secondary' }),
        element('button', { className: 'button', text: '변경 저장', attrs: { type: 'submit' } }),
      ]),
    ])
    editor.addEventListener('submit', async (event) => {
      event.preventDefault()
      if (mutating) return
      errors.show('')
      const saved = await moveItem(item, { date: date.value, time: time.value })
      if (disposed) return
      if (saved) moveModal.close()
      else errors.show('변경을 저장하지 못했습니다. 입력 내용을 확인한 뒤 다시 시도해 주세요.', true)
    }, { signal })
    moveModal.open('일정 날짜·시간 수정', editor)
    date.focus()
  }

  /**
   * @description 일정·할일 종류와 완료 표시 조건에 따라 달력에 표시할 항목을 고른다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  function matchesDisplay(item) {
    if (!layers.get(layerOf(item))?.checked) return false
    if (item.kind === 'EVENT' ? !displayEvent.checked : !displayTodo.checked) return false
    if (item.kind === 'TODO' && item.done && !displayCompleted.checked) return false
    return !state.filter || (state.filter === 'done' ? item.done : !item.done)
  }

  /**
   * @description 현재 조회 조건으로 데이터를 읽고 목록·상세·오류 상태를 갱신한다.
   * @사용처 같은 파일의 datesSet(), act(), moveItem().
   */
  async function load() {
    if (disposed) return
    const current = ++generation
    const months = []
    const cursor = new Date(`${currentRange.start}T12:00:00`)
    cursor.setDate(1)
    // 주·월 보기의 앞뒤 달도 같은 월별 API로 읽어 경계 날짜의 일정을 빠뜨리지 않는다.
    while (toDateKey(cursor) < currentRange.end) {
      months.push(formatDate(cursor, 'YYYY-MM'))
      cursor.setMonth(cursor.getMonth() + 1)
    }
    state.status = 'loading'
    state.items = []
    setEditable(false)
    render()
    try {
      const groups = await Promise.all(months.map((month) => service.listItems(month)))
      if (disposed || current !== generation) return
      state.items = groups.flat()
      layers.forEach((control, key) => { control.disabled = key !== 'MY' && !state.items.some(item => layerOf(item) === key) })
      state.status = 'ready'
      setEditable(!mutating)
      feedback.show('')
    } catch (error) {
      if (disposed || current !== generation) return
      state.items = []
      const unavailable = error?.message === NOT_CONNECTED
      state.status = unavailable ? 'unavailable' : 'error'
      feedback.show(
        unavailable
          ? '개인 일정·할 일 기능을 준비하고 있습니다. 달력은 확인할 수 있으며, 등록 기능은 준비 후 이용할 수 있습니다.'
          : '일정을 불러오지 못했습니다. 다른 달로 이동하거나 잠시 후 다시 확인해 주세요.',
        !unavailable,
      )
    }
    render()
    setEditable(state.status === 'ready' && !mutating)
  }

  // 조회되지 않은 상태에서 저장하거나 준비 중인 기능을 반복 호출하지 않도록 한다.
  function setEditable(enabled) {
    calendar.setAttribute('aria-busy', String(state.status === 'loading' || mutating))
    for (const root of [form, list, todoList, quickForm, moveModal.element]) {
      root.querySelectorAll('input, select, textarea, button').forEach((control) => {
        control.disabled = !enabled || control.dataset.readonly === 'true'
      })
    }
    queryForm.querySelectorAll('input, select, button').forEach((control) => {
      control.disabled = mutating
    })
    filterSelect.disabled = !enabled
    registerButton.disabled = !enabled
    undo.disabled = !enabled
    registrationModal.element.querySelector('.modal-close').disabled = mutating
    for (const control of [prevButton, nextButton, todayButton, sizeButton, listViewButton, ...viewButtons, ...displayControls]) {
      control.disabled = mutating
    }
    calendarWidget?.setOption('eventStartEditable', enabled)
  }

  /**
   * @description 달력에서 선택한 날짜를 조회 컨트롤·목록·선택 표시와 동기화한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, navLinkDayClick(), dateClick().
   */
  function selectDate(key, focus = false) {
    if (mutating) return
    listDetails.open = true
    state.selected = key
    queryDate.value = key
    render()
    if (focus)
      calendar.querySelector(`[data-calendar-date="${key}"]`)?.focus({ preventScroll: true })
  }

  /**
   * @description 월·주·일 달력과 날짜 선택·일정 클릭·드래그 이동 이벤트를 연결한다.
   * @사용처 같은 파일의 mount().
   */
  function mountCalendar() {
    if (disposed || parentSignal?.aborted) return
    calendarWidget = createCalendar(calendar, {
      initialView: 'dayGridMonth',
      views: {
        dayGridMonth: { dayHeaderFormat: { weekday: 'short' } },
        dayGridWeek: { dayHeaderFormat: { weekday: 'short', month: 'numeric', day: 'numeric' } },
        dayGridDay: { dayHeaderFormat: { weekday: 'long', month: 'long', day: 'numeric' } },
      },
      initialDate: today,
      timeZone: 'local',
      headerToolbar: false,
      height: 'auto',
      firstDay: 0,
      fixedWeekCount: false,
      showNonCurrentDates: true,
      dayMaxEvents: 3,
      weekNumbers: false,
      navLinks: true,
      editable: true,
      eventStartEditable: false,
      eventDurationEditable: false,
      eventDisplay: 'block',
      dragScroll: true,
      longPressDelay: 500,
      eventDragMinDistance: 6,
      /**
       * @description 일정 드래그 중임을 표시해 달력의 끌기 상태 스타일을 적용한다.
       * @사용처 mountCalendar() 내부 createCalendar()의 eventDragStart 옵션.
       */
      eventDragStart: () => calendar.classList.add('is-dragging'),
      /**
       * @description 일정 드래그 상태 표시를 해제한다.
       * @사용처 mountCalendar() 내부 createCalendar()의 eventDragStop 옵션.
       */
      eventDragStop: () => calendar.classList.remove('is-dragging'),
      /**
       * @description 달력 표시 범위와 제목·조회 날짜를 맞춘 뒤 필요한 월별 일정을 조회한다.
       * @사용처 mountCalendar() 내부 createCalendar()의 datesSet 옵션.
       */
      datesSet: (info) => {
        currentRange = { start: toDateKey(info.start), end: toDateKey(info.end) }
        if (state.selected < currentRange.start || state.selected >= currentRange.end) {
          state.selected = toDateKey(info.view.currentStart)
        }
        queryDate.value = state.selected
        monthLabel.textContent = info.view.title
        todoRange.textContent = `${info.view.title} 조회 기간의 할 일`
        viewButtons.forEach((button) => {
          button.setAttribute('aria-pressed', String(button.dataset.calendarView === info.view.type))
        })
        const { unit } = CALENDAR_VIEWS.find((view) => view.value === info.view.type)
        prevButton.textContent = `이전 ${unit}`
        nextButton.textContent = `다음 ${unit}`
        pendingLoad = load()
      },
      /**
       * @description 날짜 링크를 선택하면 해당 날짜를 선택하고 일간 보기로 이동한다.
       * @사용처 mountCalendar() 내부 createCalendar()의 navLinkDayClick 옵션.
       */
      navLinkDayClick: (date) => {
        if (mutating) return
        selectDate(toDateKey(date))
        calendarWidget.changeView('dayGridDay', toDateKey(date))
      },
      /**
       * @description 이동한 일정의 날짜·시간을 저장하고 저장할 수 없으면 원래 위치로 돌린다.
       * @사용처 mountCalendar() 내부 createCalendar()의 eventDrop 옵션.
       */
      eventDrop: (info) => {
        const item = state.items.find((entry) => String(entry.id) === info.event.id)
        if (!item || !canEdit(item) || !info.event.start) {
          info.revert()
          feedback.show('이동할 일정을 확인할 수 없습니다. 다시 조회해 주세요.', true)
          return
        }
        void moveItem(item, {
          date: toDateKey(info.event.start),
          time: info.event.allDay ? '' : formatDate(info.event.start, 'HH:mm'),
        }, info.revert)
      },
      eventTimeFormat: { hour: '2-digit', minute: '2-digit', hour12: false },
      /**
       * @description 한 번 클릭한 날짜를 선택해 오른쪽 일정 목록을 갱신한다.
       * @사용처 mountCalendar() 내부 createCalendar()의 dateClick 옵션.
       */
      dateClick: (info) => {
        const key = info.dateStr.slice(0, 10)
        selectDate(key)
      },
      /**
       * @description 선택한 일정의 날짜·시간 수정 팝업을 연다.
       * @사용처 mountCalendar() 내부 createCalendar()의 eventClick 옵션.
       */
      eventClick: (info) => {
        const item = state.items.find((entry) => String(entry.id) === info.event.id)
        if (!item || mutating) return
        selectDate(item.date)
        openMove(item)
      },
      /**
       * @description 달력 일정 요소에 식별자·조작 안내와 키보드 초점 설정을 적용한다.
       * @사용처 mountCalendar() 내부 createCalendar()의 eventDidMount 옵션.
       */
      eventDidMount: (info) => {
        info.el.dataset.scheduleId = info.event.id
        info.el.title = `${info.event.title}\n${info.event.startEditable ? '클릭하면 날짜·시간 수정, 다른 날짜로 끌어 놓으면 이동·저장됩니다.' : '읽기 전용 일정입니다.'}`
        info.el.tabIndex = 0
      },
      /**
       * @description 날짜 셀에 날짜 식별자와 화면용 클래스를 연결한다.
       * @사용처 mountCalendar() 내부 createCalendar()의 dayCellDidMount 옵션.
       */
      dayCellDidMount: (info) => {
        info.el.dataset.calendarDate = toDateKey(info.date)
        info.el.classList.add('todo-calendar-date')
      },
      /**
       * @description 일정 종류와 완료 상태에 맞는 달력 표시 클래스를 반환한다.
       * @사용처 mountCalendar() 내부 createCalendar()의 eventClassNames 옵션.
       */
      eventClassNames: (info) => [
        ...(info.event.extendedProps.kind === 'TODO' ? ['todo-calendar-event-todo'] : []),
        ...(info.event.extendedProps.done ? ['todo-calendar-event-done'] : []),
      ],
      // 서버 제목은 HTML 템플릿으로 삽입하지 않는다.
      eventContent: (info) => ({
        domNodes: [
          element('span', {
            className: 'todo-calendar-event-text',
            text: `${info.timeText ? `${info.timeText} ` : ''}${info.event.title}`,
          }),
        ],
      }),
    })
    calendarWidget.render()
    calendar.addEventListener('dragover', event => { if (event.dataTransfer?.types.includes('application/x-wcps-todo')) event.preventDefault() }, { signal })
    calendar.addEventListener('drop', event => {
      const id = event.dataTransfer?.getData('application/x-wcps-todo')
      const cell = event.target.closest('[data-calendar-date]')
      const item = state.items.find(row => String(row.id) === id && row.kind === 'TODO')
      if (!item || !cell || !canEdit(item)) return
      event.preventDefault()
      void moveItem(item, { date: cell.dataset.calendarDate, time: item.time || '' })
    }, { signal })
    calendar.addEventListener('dblclick', (event) => {
      // 일정·탐색 링크의 동작과 날짜 빈 영역의 등록 동작을 분리한다.
      if (event.target.closest('.fc-event, a, button')) return
      const cell = event.target.closest('[data-calendar-date]')
      if (!cell || mutating) return
      selectDate(cell.dataset.calendarDate)
      openRegistration(cell.dataset.calendarDate, cell)
    }, { signal })
    calendar.addEventListener(
      'keydown',
      (event) => {
        const schedule = event.target.closest('[data-schedule-id]')
        if (schedule && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault()
          const item = state.items.find((entry) => String(entry.id) === schedule.dataset.scheduleId)
          if (item) openMove(item)
          return
        }
        const cell = event.target.closest('[data-calendar-date]')
        if (!cell || event.target !== cell) return
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          selectDate(cell.dataset.calendarDate, true)
          openRegistration(cell.dataset.calendarDate, cell)
          return
        }
        const cells = [...calendar.querySelectorAll('[data-calendar-date]')]
        const index = cells.indexOf(cell)
        const weekday = new Date(`${cell.dataset.calendarDate}T12:00:00`).getDay()
        const targets = {
          ArrowLeft: index - 1,
          ArrowRight: index + 1,
          ArrowUp: index - 7,
          ArrowDown: index + 7,
          Home: index - weekday,
          End: index + (6 - weekday),
        }
        if (!Object.hasOwn(targets, event.key)) return
        event.preventDefault()
        const target = cells[Math.max(0, Math.min(cells.length - 1, targets[event.key]))]
        cells.forEach((entry) => {
          entry.tabIndex = entry === target ? 0 : -1
        })
        target.focus()
      },
      { signal },
    )
  }

  /**
   * @description 표시 필터에 맞는 일정을 달력에 반영하고 선택 날짜의 접근성 상태를 갱신한다.
   * @사용처 같은 파일의 render().
   */
  function renderCalendar() {
    if (!calendarWidget || disposed) return
    calendarWidget.batchRendering(() => {
      calendarWidget.setOption(
        'events',
        state.items.filter(matchesDisplay).map((item) => ({
          id: String(item.id),
          title: `${item.kind === 'TODO' ? '할일' : '일정'} · ${item.title}`,
          start: `${item.date}${item.time ? `T${item.time}:00` : ''}`,
          allDay: !item.time,
          startEditable: canEdit(item),
          durationEditable: false,
          extendedProps: { dateKey: item.date, kind: item.kind, done: item.kind === 'TODO' && item.done },
        })),
      )
    })
    const grid = calendar.querySelector('[role="grid"]')
    grid?.setAttribute('role', 'grid')
    const viewName = { dayGridMonth: '월간', dayGridWeek: '주간', dayGridDay: '일간' }[calendarWidget.view.type]
    grid?.setAttribute('aria-label', `${viewName} 달력`)
    calendar.setAttribute('aria-label', `${viewName} 달력 영역`)
    const cells = [...calendar.querySelectorAll('.fc-daygrid-day[data-date]')]
    cells.forEach((cell, index) => {
      const key = cell.getAttribute('data-date')
      cell.dataset.calendarDate = key
      cell.classList.add('todo-calendar-date')
      const selected = key === state.selected
      cell.setAttribute('role', 'gridcell')
      cell.classList.toggle('is-selected', selected)
      cell.setAttribute('aria-selected', String(selected))
      cell.tabIndex = selected || (index === 0 && !cells.some((entry) => entry.dataset.date === state.selected)) ? 0 : -1
    })
  }

  /**
   * @description 현재 상태를 기준으로 화면 표시와 선택·작업 상태를 갱신한다.
   * @사용처 같은 파일의 load(), selectDate(), moveItem().
   */
  function render() {
    renderCalendar()
    renderMiniCalendar()
    if (listView) {
      const rows = state.items.filter(matchesDisplay).sort((a, b) => `${a.date}${a.time || ''}`.localeCompare(`${b.date}${b.time || ''}`))
      calendarList.replaceChildren(...(rows.length ? rows.map(item => element('li', { className: 'portal-item' }, [
        element('span', { className: 'muted', text: `${item.date} ${item.time || '종일'}` }),
        actionButton(item.title, () => { selectDate(item.date); if (canEdit(item)) openMove(item) }, { signal, className: 'text-button' }),
        ...(!canEdit(item) ? [element('span', { text: '읽기 전용' })] : []),
      ])) : [element('li', { className: 'muted', text: state.status === 'ready' ? '기간 내 일정이 없습니다.' : '일정 목록을 확인할 수 없습니다.' })]))
    }

    listTitle.textContent = `${state.selected} 목록`
    if (state.status !== 'ready') {
      listCount.textContent = ''
      const text =
        state.status === 'loading'
          ? '일정을 불러오는 중입니다.'
          : state.status === 'unavailable'
            ? '일정·할 일 정보를 준비하고 있습니다.'
            : '선택한 날짜의 일정을 확인할 수 없습니다.'
      list.replaceChildren(element('li', { className: 'muted', text }))
      todoList.replaceChildren(element('li', { className: 'muted', text: '할 일은 일정 조회가 완료된 후 표시됩니다.' }))
      todoCount.textContent = ''
      return
    }
    const visible = state.items.filter(
      (item) =>
        item.date === state.selected &&
        matchesDisplay(item) && item.kind !== 'TODO',
    )
    listCount.textContent = `총 ${visible.length}건`
    list.replaceChildren(
      ...(visible.length
        ? visible.map(itemRow)
        : [element('li', { className: 'muted', text: '해당 날짜에 표시할 항목이 없습니다.' })]),
    )
    const todos = state.items.filter(item => item.kind === 'TODO' && (state.tab === 'todo' || item.date === state.selected) && matchesDisplay(item))
    todoCount.textContent = `${todos.filter(item => item.done).length} / ${todos.length} 완료`
    todoList.replaceChildren(...(todos.length ? todos.map(item => {
      const check = inputControl('checkbox', { label: `${item.title} 완료`, attrs: item.done ? { checked: '' } : {} })
      check.addEventListener('change', () => void act(() => service.toggleItem(item.id)), { signal })
      const row = itemRow(item)
      row.prepend(check)
      if (!canEdit(item)) row.querySelectorAll('input, button').forEach(control => { control.dataset.readonly = 'true'; control.disabled = true })
      row.draggable = canEdit(item) && !item.done
      row.addEventListener('dragstart', event => { event.dataTransfer.setData('application/x-wcps-todo', String(item.id)); event.dataTransfer.effectAllowed = 'move' }, { signal })
      return row
    }) : [element('li', { className: 'muted', text: '선택 날짜의 할 일이 없습니다.' })]))
  }

  function renderMiniCalendar() {
    const selected = new Date(`${state.selected}T12:00:00`)
    const start = new Date(selected.getFullYear(), selected.getMonth(), 1, 12)
    start.setDate(start.getDate() - start.getDay())
    miniCalendar.replaceChildren(element('strong', { text: `${selected.getFullYear()}년 ${selected.getMonth() + 1}월` }),
      element('div', { className: 'todo-mini-grid' }, [
        ...['일', '월', '화', '수', '목', '금', '토'].map(text => element('span', { text })),
        ...Array.from({ length: 42 }, (_, index) => {
          const date = new Date(start); date.setDate(start.getDate() + index)
          const key = toDateKey(date)
          return actionButton(String(date.getDate()), () => { if (mutating) return; selectDate(key); calendarWidget?.gotoDate(key) }, {
            signal, className: `text-button${date.getMonth() !== selected.getMonth() ? ' muted' : ''}`,
            attrs: { 'aria-label': `${key} 선택`, 'aria-pressed': String(key === state.selected) },
          })
        }),
      ]))
  }

  /**
   * @description 일정·할일 항목의 제목과 날짜 수정·완료·삭제 동작을 목록 행으로 만든다.
   * @사용처 같은 파일의 render()에서 참조.
   */
  function itemRow(item) {
    const done = item.kind === 'TODO' && item.done
    const title = element('span', {
      className: `portal-item-title${done ? ' is-done' : ''}`,
      text: `${item.time ? `${item.time} ` : ''}${item.title}`,
    })
    const actions = element('div', { className: 'toolbar-group' })
    if (canEdit(item)) actions.append(actionButton('날짜·시간 수정', () => openMove(item), {
      signal, className: 'text-button', attrs: { 'data-schedule-id': String(item.id) },
    }))
    const moveDate = inputControl('date', {
      id: `todo-move-date-${item.id}`, value: item.date, className: 'form-control',
      attrs: { required: '', min: '0001-01-01', max: '9999-12-31' },
    })
    const moveTime = inputControl('time', {
      id: `todo-move-time-${item.id}`, value: item.time || '', className: 'form-control',
    })
    const moveForm = element('form', { className: 'todo-move-form' }, [
      wrappedFormField('변경 날짜', moveDate),
      wrappedFormField('변경 시간(선택)', moveTime),
      element('button', { className: 'button button-secondary', text: '이동 저장', attrs: { type: 'submit' } }),
    ])
    moveForm.addEventListener('submit', (event) => {
      event.preventDefault()
      void moveItem(item, { date: moveDate.value, time: moveTime.value })
    }, { signal })
    const moveDetails = element('details', { className: 'todo-item-move' }, [
      element('summary', { text: '날짜 변경' }),
      moveForm,
    ])
    if (item.kind === 'TODO') {
      actions.append(
        actionButton(
          item.done ? '완료 취소' : '완료',
          () => act(() => service.toggleItem(item.id)),
          { signal, className: 'text-button' },
        ),
      )
    }
    if (canEdit(item)) actions.append(
      actionButton(
        '삭제',
        () => {
          if (globalThis.confirm('이 항목을 삭제하시겠습니까?'))
            void act(() => service.removeItem(item.id), '삭제했습니다.')
        },
        { signal, className: 'text-button danger-link' },
      ),
    )
    const row = element('li', { className: 'portal-item' }, [
      badge(item.kind === 'TODO' ? '할일' : '일정', item.kind === 'TODO' ? '' : 'status-LEAVE'),
      title,
      ...(canEdit(item) ? [moveDetails] : [element('span', { className: 'muted', text: '읽기 전용' })]),
      actions,
    ])
    if (item.memo)
      row.append(element('p', { className: 'muted portal-item-memo', text: item.memo }))
    return row
  }

  /**
   * @description 다른 변경 작업을 차단한 뒤 일정 작업을 실행하고 목록을 재조회한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  async function act(task, message = '') {
    if (state.status !== 'ready' || mutating) return
    mutating = true
    setEditable(false)
    try {
      await task()
      if (disposed) return
      await load()
      if (state.status === 'ready') feedback.show(message)
    } catch (error) {
      if (!disposed) {
        if (error.status === 404) {
          await load()
          if (!disposed) feedback.show('해당 일정을 더 이상 변경할 수 없습니다. 목록을 새로 조회했습니다. 일정을 확인한 뒤 다시 시도해 주세요.', true)
        } else feedback.show(error.message, true)
      }
    } finally {
      mutating = false
      if (!disposed) setEditable(state.status === 'ready')
    }
  }

  /**
   * 날짜·시간만 저장하고 나머지 속성은 서버가 반환한 일정으로 유지한다.
   * @param {Object} item - 이동 전 일정
   * @param {{date: string, time: string}} input - 변경 날짜와 선택적 시간
   * @param {Function} [revert] - 드래그 저장 실패 시 원래 위치로 되돌리는 FullCalendar 콜백
   * @returns {Promise<boolean|undefined>} 저장 완료는 true, 작업 차단·실패·화면 종료는 undefined
   */
  async function moveItem(item, input, revert, remember = true) {
    if (state.status !== 'ready' || mutating || !canEdit(item)) {
      revert?.()
      feedback.show('현재 작업이 끝난 뒤 다시 이동해 주세요.', true)
      return
    }
    mutating = true
    setEditable(false)
    feedback.show('일정 날짜·시간을 저장하고 있습니다.')
    let updated = false
    try {
      const saved = await service.moveItem(item.id, input)
      if (disposed) return
      if (remember) { lastMove = { id: item.id, date: item.date, time: item.time || '' }; undo.hidden = false }
      state.items = state.items.map((entry) => entry.id === item.id ? saved : entry)
      state.selected = input.date
      listDetails.open = true
      queryDate.value = input.date
      updated = true
    } catch (error) {
      if (!disposed) {
        revert?.()
        if (error.status === 404) {
          await load()
          if (!disposed) feedback.show('이동할 일정을 찾을 수 없어 목록을 새로 조회했습니다. 일정이 삭제되었거나 이동 기능이 서버에 반영되지 않았을 수 있습니다.', true)
        } else feedback.show(error.message, true)
      }
      return
    } finally {
      mutating = false
      if (!disposed) {
        if (updated || revert) render()
        setEditable(state.status === 'ready')
      }
    }
    if (input.date < currentRange.start || input.date >= currentRange.end) {
      calendarWidget.gotoDate(input.date)
      await pendingLoad
    }
    if (!disposed && state.status === 'ready') feedback.show('일정 날짜·시간을 변경했습니다.')
    return true
  }

  moveModal.element.addEventListener('cancel', (event) => {
    if (mutating) event.preventDefault()
  }, { signal })
  moveModal.element.addEventListener('click', (event) => {
    if (mutating && event.target === moveModal.element) {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
  }, { signal, capture: true })
  moveModal.element.addEventListener('close', () => {
    if (disposed) return
    const target = [...calendar.querySelectorAll('[data-schedule-id]')]
      .find((node) => node.dataset.scheduleId === moveFocusId)
    const focusTarget = target || queryDate
    focusTarget.focus({ preventScroll: true })
  }, { signal })

  queryForm.addEventListener('submit', (event) => {
    event.preventDefault()
    if (mutating) return
    selectDate(queryDate.value)
    if (state.selected < currentRange.start || state.selected >= currentRange.end) {
      calendarWidget.gotoDate(state.selected)
    } else {
      pendingLoad = load()
    }
  }, { signal })
  displayControls.forEach((control) => control.addEventListener('change', render, { signal }))
  registrationModal.element.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return
    event.preventDefault()
    if (!mutating) registrationModal.close()
  }, { signal })
  registrationModal.element.addEventListener('cancel', (event) => {
    if (mutating) event.preventDefault()
  }, { signal })
  registrationModal.element.addEventListener('click', (event) => {
    if (mutating && event.target === registrationModal.element) {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
  }, { signal, capture: true })
  registrationModal.element.addEventListener('close', () => {
    if (!disposed && !mutating) restoreRegistrationFocus()
  }, { signal })

  filterSelect.addEventListener(
    'change',
    () => {
      state.filter = filterSelect.value
      render()
    },
    { signal },
  )
  form.addEventListener(
    'submit',
    async (event) => {
      event.preventDefault()
      if (state.status !== 'ready' || mutating) return
      const input = {
        kind: controls.kind.value,
        title: controls.title.value,
        date: controls.date.value,
        time: controls.time.value,
        memo: controls.memo.value,
      }
      mutating = true
      setEditable(false)
      formFeedback.show('')
      let saved = false
      try {
        await service.addItem(input)
        if (disposed) return
        saved = true
        registrationModal.close()
        state.selected = input.date
        listDetails.open = true
        form.reset()
        controls.date.value = input.date
        queryDate.value = input.date
        if (input.date < currentRange.start || input.date >= currentRange.end) {
          calendarWidget.gotoDate(input.date)
          await pendingLoad
        } else await load()
        if (!disposed && state.status === 'ready') feedback.show('등록했습니다.')
      } catch (error) {
        if (!disposed) formFeedback.show(error.message, true)
      } finally {
        mutating = false
        if (!disposed) {
          setEditable(state.status === 'ready')
          if (saved) restoreRegistrationFocus()
        }
      }
    },
    { signal },
  )

  mountCalendar()
  return () => {
    parentSignal?.removeEventListener('abort', dispose)
    dispose()
  }
}

/*
 * [코드 리뷰]
 * - 기능: 상단 조회, 좌측 달력·우측 목록(좁은 화면은 세로), 더블클릭 등록과 일정 이동·수정.
 * - 흐름: 날짜 범위 → 월별 조회 → 날짜 선택 → 목록. 이동 저장 실패는 복원하고 404는 재조회한다.
 * [초보자 핵심 개념]
 * 1) disposed 플래그: 화면을 떠난 뒤 늦게 도착한 응답이 사라진 화면을 건드리지 않게 막는다.
 * 2) AbortSignal 로 이벤트를 등록하면 화면 종료 시 한 번에 해제되어 메모리 누수를 막는다.
 */
