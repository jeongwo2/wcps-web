/** USR_MEET_RSV: 회의실별 30분 시간표와 내 예약. 운영 API 연결 전 실제 예약·알림은 전송하지 않는다. */
import { element } from '../../common/dom.js'
import { todayKey } from '../../common/date.js'
import { actionButton } from '../../components/form/button.js'
import { inputControl, selectControl, withAllOption, wrappedFormField } from '../../components/form/form-field.js'
import { createFeedback, dataGrid, pageHeader } from '../../components/kit/screen-kit.js'
import { createModal } from '../../components/ui/modal.js'
import { createMeetingApi, createMeetingPreviewStore } from '../../features/calendar/meeting-service.js'

const timeAt = index => `${String(8 + Math.floor(index / 2)).padStart(2, '0')}:${index % 2 ? '30' : '00'}`
const equipLabel = { VIDEO: '화상회의', BEAM: '빔프로젝터', MONITOR: '모니터' }
const koreanDate = value => new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' }).format(new Date(`${value}T12:00:00+09:00`))

export function mount({ container, route, preview, request, signal: parentSignal }) {
  const lifecycle = new AbortController(), signal = lifecycle.signal
  const store = preview ? createMeetingPreviewStore() : null
  const api = !preview && typeof request === 'function' ? createMeetingApi({ request, signal }) : null
  let rooms = store?.rooms() || [], apiRows = [], apiMine = [], loadVersion = 0
  const modal = createModal(), feedback = createFeedback()
  modal.element.classList.add('meeting-modal')
  const button = (text, handler, primary = false) => actionButton(text, handler, { signal, className: primary ? 'button' : 'button button-secondary' })
  const field = (id, type, attrs = {}) => inputControl(type, { id, className: type === 'checkbox' ? '' : 'form-control', attrs })
  const date = field('meeting-date', 'date', { required: '' }); date.value = todayKey()
  let displayedDate = date.value
  const floor = selectControl('meeting-floor', [{ value: '', label: '전 층' }, ...[...new Set(rooms.map(room => room.floor))].map(value => ({ value, label: value }))])
  const capacity = selectControl('meeting-capacity', withAllOption([6, 10, 20].map(value => ({ value: String(value), label: `${value}명 이상` }))))
  const video = field('meeting-video', 'checkbox'), beam = field('meeting-beam', 'checkbox'), available = field('meeting-available', 'checkbox')
  ;[[date, '날짜'], [floor, '층 / 위치'], [capacity, '인원'], [video, '화상회의'], [beam, '모니터 / 빔'], [available, '예약가능만 보기']].forEach(([control, label]) => control.setAttribute('aria-label', label))
  const grid = element('div', { className: 'meeting-timeline-scroll' }), mine = element('div')
  const history = selectControl('meeting-history', [{ value: 'UPCOMING', label: '예정 예약' }, { value: 'PAST', label: '지난 예약' }, { value: 'ALL', label: '전체 (취소 포함)' }])
  const quick = button('회의실 빠른 예약', () => openEditor(), true)
  quick.disabled = !rooms.length
  const today = button('오늘로', () => { date.value = todayKey(); void refresh() })
  const displayedDateLabel = element('span', { className: 'meeting-displayed-date' })
  const availabilitySummary = element('p', { className: 'meeting-availability-summary', attrs: { 'aria-live': 'polite' } })
  const shiftDate = days => {
    const next = new Date(`${date.value || todayKey()}T00:00:00Z`)
    next.setUTCDate(next.getUTCDate() + days)
    date.value = next.toISOString().slice(0, 10)
    void refresh()
  }
  // [조회영역] 1행: 날짜(2칸)·층·인원 / 2행: 조건 체크·초기화·조회. 레이블 80px → 8px → 입력 표준을 따른다.
  const dateField = element('div', { className: 'form-field meeting-date-field', attrs: { role: 'group', 'aria-label': '조회 날짜' } }, [
    element('span', { className: 'form-field-label', text: '날짜' }),
    element('div', { className: 'meeting-date-actions' }, [
      button('‹ 이전 날', () => shiftDate(-1)), date, button('다음 날 ›', () => shiftDate(1)), today,
    ]),
  ])
  date.addEventListener('change', () => { if (date.value) void refresh() }, { signal })
  const reset = button('초기화', () => {
    date.value = todayKey()
    floor.value = ''
    capacity.value = ''
    ;[video, beam, available].forEach(control => { control.checked = false })
    void refresh()
  })
  const query = element('form', { className: 'meeting-search', attrs: { 'aria-label': '회의실 조회 조건' } }, [
    dateField,
    element('div', { className: 'meeting-search-fields' }, [
      wrappedFormField('층 / 위치', floor), wrappedFormField('필요 인원', capacity),
    ]),
    element('div', { className: 'meeting-search-options' }, [
      element('span', { className: 'form-field-label', text: '조건' }),
      ...[[video, '화상회의'], [beam, '모니터 / 빔'], [available, '예약가능만 보기']].map(([control, text]) => element('label', { className: 'form-radio' }, [control, element('span', { text })])),
      element('div', { className: 'search-actions' }, [reset, element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } })]),
    ]),
  ])
  const headers = pageHeader(route, '날짜와 조건을 선택해 빈 시간을 찾고 회의실을 예약하세요.')
  headers[0].append(element('div', { className: 'toolbar-group' }, [quick]))
  container.append(element('div', { className: 'portal-page meeting-page' }, [
    ...headers,
    ...(preview || !api ? [element('p', { className: 'notice', text: preview ? '미리보기입니다. 예약은 이 탭의 브라우저 세션에만 저장되며 실제 회의실 점유·알림 전송은 하지 않습니다.' : '회의실 예약 API가 연결되지 않았습니다. 실제 가용 시간 조회·예약·취소는 연결 후 이용할 수 없습니다.' })] : []),
    feedback.node, element('section', { className: 'search-box meeting-search-panel' }, [query]),
    element('section', { className: 'panel meeting-availability-panel' }, [element('div', { className: 'panel-heading meeting-availability-heading' }, [element('div', {}, [element('h2', { text: '시간대별 회의실 현황' }), displayedDateLabel])]),
      availabilitySummary,
      element('p', { className: 'meeting-legend' }, [element('span', { className: 'meeting-legend-free', text: '예약 가능 · 빈 칸 선택' }), element('span', { className: 'meeting-legend-mine', text: '내 예약 · 선택해 수정' }), element('span', { className: 'meeting-legend-other', text: '다른 예약 · 내용 보기' })]),
      element('p', { className: 'meeting-scroll-hint', text: '시간표를 좌우로 움직여 오전·오후를 확인하세요. 빈 칸을 누르면 30분 예약, 연속으로 끌면 여러 시간 예약이 가능합니다.' }), grid]),
    element('section', { className: 'panel' }, [element('div', { className: 'panel-heading' }, [element('h2', { text: '내 회의실 예약 현황' }), wrappedFormField('예약 구분', history)]), mine]), modal.element,
  ]))
  if (!preview && !api) { reset.disabled = true; query.querySelectorAll('input, select, button').forEach(node => { node.disabled = true }); quick.disabled = today.disabled = history.disabled = true }
  let drag, movingReservation, movePending = false, cancelPending = false, disposed = false, opener
  modal.element.addEventListener('close', () => { if (opener?.isConnected) opener.focus() }, { signal })
  const filteredRooms = () => rooms.filter(room => (!floor.value || room.floor === floor.value) && (!capacity.value || room.capacity >= Number(capacity.value)) && (!video.checked || room.equip.includes('VIDEO')) && (!beam.checked || room.equip.some(value => ['BEAM', 'MONITOR'].includes(value))))
  const occupied = (rows, roomId, index) => rows.find(row => row.roomId === roomId && row.start < timeAt(index + 1) && timeAt(index) < row.end)
  const openSlot = (room, index) => timeAt(index) >= (room.open || '08:00') && timeAt(index + 1) <= (room.close || '20:00')
  const freeSlot = (rows, room, index) => openSlot(room, index) && !occupied(rows, room.id, index)

  function render() {
    if (disposed) return
    quick.disabled = !rooms.length || (!preview && !api)
    drag = undefined
    const rows = store?.list(displayedDate) || apiRows
    const roomRows = filteredRooms().filter(room => !available.checked || Array.from({ length: 24 }, (_, index) => freeSlot(rows, room, index)).some(Boolean))
    const freeCount = roomRows.reduce((count, room) => count + Array.from({ length: 24 }, (_, index) => freeSlot(rows, room, index)).filter(Boolean).length, 0)
    displayedDateLabel.textContent = `${koreanDate(displayedDate)} · 08:00~20:00 / 30분 단위`
    availabilitySummary.textContent = `조회된 회의실 ${roomRows.length}곳 · 예약 가능한 30분 시간대 ${freeCount}칸 · 선택한 날짜의 내 예약 ${rows.filter(row => row.owner === 0 && row.status === 'RSV').length}건`
    const table = element('table', { className: 'meeting-timeline', attrs: { 'aria-label': `${koreanDate(displayedDate)} 회의실 가용 시간표` } }, [
      element('thead', {}, [element('tr', {}, [element('th', { text: '회의실 / 정원', attrs: { scope: 'col' } }), ...Array.from({ length: 24 }, (_, index) => element('th', { className: index % 2 === 0 ? 'meeting-hour-start' : '', text: timeAt(index), attrs: { scope: 'col' } }))])]),
      element('tbody', {}, roomRows.map(room => {
        const cells = [element('th', { attrs: { scope: 'row' } }, [element('strong', { text: room.title }), element('small', { text: `${room.floor} · ${room.capacity}인` }), element('small', { text: room.equip.map(value => equipLabel[value]).join(' · ') })])]
        for (let index = 0; index < 24; index++) {
          const reserved = occupied(rows, room.id, index)
          if (reserved) {
            let span = 1
            while (index + span < 24 && occupied(rows, room.id, index + span)?.id === reserved.id) span++
            const node = button(`${reserved.start}~${reserved.end} ${reserved.title}`, () => reserved.owner === 0 ? openEditor(reserved) : showReservation(reserved))
            node.className = `meeting-booking${reserved.owner === 0 ? ' is-mine' : ''}`
            if (reserved.owner === 0 && reserved.status === 'RSV' && reserved.date >= todayKey()) {
              node.draggable = true
              node.dataset.reservation = reserved.id
              node.dataset.room = room.id
              node.dataset.startSlot = String(index)
              node.dataset.slotSpan = String(span)
              node.setAttribute('aria-description', '빈 시간대로 끌어서 회의실과 시간을 변경하거나 클릭하여 예약을 수정할 수 있습니다.')
            }
            node.title = `${reserved.title}\n${reserved.ownerName} (${reserved.department}) · ${reserved.contact}\n${reserved.start}~${reserved.end}`
            cells.push(element('td', { attrs: { colspan: String(span) } }, [node])); index += span - 1
          } else {
            const isOpen = openSlot(room, index)
            const cell = isOpen
              ? field('', 'button', { value: '+', 'aria-label': `${room.title} ${koreanDate(displayedDate)} ${timeAt(index)} 예약`, 'data-room': room.id, 'data-slot': String(index) })
              : element('span', { className: 'meeting-closed', text: '—', attrs: { 'aria-label': '이용 불가 시간' } })
            if (isOpen) cell.className = 'meeting-slot'
            cells.push(element('td', { className: index % 2 === 0 ? 'meeting-hour-start' : '' }, [cell]))
          }
        }
        return element('tr', {}, cells)
      })),
    ])
    grid.replaceChildren(...(roomRows.length ? [table] : [element('p', { className: 'muted', text: rooms.length ? '조건에 맞는 회의실이 없습니다.' : !preview && !api ? '회의실 연결 후 가용 시간이 표시됩니다.' : '조회된 회의실이 없습니다.' })]))
    const reservations = (store?.mine() || apiMine).filter(row => history.value === 'ALL' || (row.status === 'RSV' && (history.value === 'UPCOMING' ? row.date >= todayKey() : row.date < todayKey())))
    mine.replaceChildren(dataGrid([
      { title: '예약 일시', render: row => `${row.date} ${row.start}~${row.end}` },
      { title: '층 / 회의실', render: row => { const room = rooms.find(item => item.id === row.roomId); return `${room?.floor || ''} · ${room?.title || row.roomTitle || '회의실'}${row.syncCalendar ? ' · 일정 연동' : ''}` } },
      { title: '회의 제목', render: row => row.title }, { title: '참석 인원', render: row => `${row.attendees}명` },
      { title: '상태', render: row => ({ RSV: '예약확정', CANCEL: '예약취소', NOSHOW: '미입실' })[row.status] || '상태 확인 필요' },
      { title: '관리', render: row => row.status === 'RSV' && row.date >= todayKey() ? element('div', { className: 'toolbar-group' }, [button('수정', () => openEditor(row)), button('취소', () => cancel(row))]) : '-' },
    ], reservations, { caption: '내 회의실 예약', emptyText: '해당하는 내 예약이 없습니다.' }))
  }
  async function cancel(row, message = feedback) {
    if (cancelPending) return
    if (!globalThis.confirm('회의실 예약 1건을 취소하시겠습니까? 연결된 일정도 함께 제거됩니다.')) return
    cancelPending = true
    const modalContent = modal.element.open ? modal.element.querySelector('.modal-body').firstElementChild : null
    try {
      if (api) await api.cancel(row.id); else store.cancel(row.id)
      if (disposed) return
      if (modalContent && modal.element.open && modal.element.querySelector('.modal-body').firstElementChild === modalContent) modal.close()
      const refreshed = await refresh()
      if (!disposed && refreshed !== null) feedback.show(refreshed ? (preview ? '미리보기 예약을 취소했습니다.' : '예약을 취소했습니다.') : '예약은 취소했지만 목록을 다시 불러오지 못했습니다.', !refreshed)
    } catch (error) {
      if (!disposed) (message === feedback || (message.node.isConnected && modal.element.open) ? message : feedback).show(error.message, true)
    } finally { cancelPending = false }
  }
  function showReservation(row) {
    opener = document.activeElement
    modal.open('회의실 예약 정보', element('div', {}, [element('p', { text: row.title }), element('p', { text: `${row.ownerName} (${row.department}) · ${row.contact}` }), element('p', { text: `${row.date} ${row.start}~${row.end}` }), element('p', { className: 'muted', text: '다른 사용자의 예약은 조회만 가능합니다.' })]))
  }
  function openEditor(row, selection) {
    if ((!preview && !api) || !rooms.length || modal.element.open) return
    opener = document.activeElement
    const room = selectControl('meeting-edit-room', rooms.map(item => ({ value: item.id, label: `${item.floor} · ${item.title} (${item.capacity}인)` })), { value: row?.roomId || selection?.roomId || filteredRooms()[0]?.id })
    const day = field('meeting-edit-date', 'date', { required: '', min: todayKey() }); day.value = row?.date || selection?.date || date.value
    const times = Array.from({ length: 25 }, (_, index) => ({ value: timeAt(index), label: timeAt(index) }))
    const start = selectControl('meeting-start', times.slice(0, -1), { value: row?.start || selection?.start || '09:00' })
    const end = selectControl('meeting-end', times.slice(1), { value: row?.end || selection?.end || '10:00' })
    const title = field('meeting-title', 'text', { required: '', maxlength: '100' }); title.value = row?.title || ''
    const people = field('meeting-people', 'number', { required: '', min: '1', max: '20' }); people.value = String(row?.attendees || 1)
    if (api) { people.readOnly = true; people.title = '현재 참석자 선택 기능은 준비 중입니다.' }
    const sync = field('meeting-sync', 'checkbox'); sync.checked = row?.syncCalendar ?? true
    ;[[room, '회의실'], [day, '예약 날짜'], [start, '시작 시각'], [end, '종료 시각'], [title, '회의 제목'], [people, '참석 인원 (본인 포함)'], [sync, preview ? '내 일정에도 동시 등록 (미리보기)' : '내 일정에도 동시 등록']].forEach(([control, label]) => control.setAttribute('aria-label', label))
    const memo = element('textarea', { className: 'form-control', attrs: { id: 'meeting-memo', maxlength: '1000', rows: '3' } }); memo.value = row?.memo || ''
    const message = createFeedback(), duration = element('p', { className: 'muted' })
    const update = () => {
      const roomInfo = rooms.find(item => item.id === room.value)
      people.max = String(roomInfo.capacity)
      const minutes = value => Number(value.slice(0, 2)) * 60 + Number(value.slice(3))
      const diff = minutes(end.value) - minutes(start.value)
      duration.textContent = diff > 0 ? `총 ${Math.floor(diff / 60)}시간 ${diff % 60}분 · ${roomInfo.equip.map(value => equipLabel[value]).join(' / ')}` : '종료 시각은 시작 시각보다 늦어야 합니다.'
    }
    const form = element('form', { className: 'modal-form' }, [element('div', { className: 'detail-form-grid' }, [
      wrappedFormField('회의실', room), wrappedFormField('예약 날짜', day), wrappedFormField('시작 시각', start), wrappedFormField('종료 시각', end),
      wrappedFormField('회의 제목', title, { className: 'form-field meeting-editor-wide', hint: '필수 · 100자 이내' }),
      wrappedFormField('참석 인원 (본인 포함)', people),
      element('label', { className: 'meeting-sync-option' }, [sync, element('span', { text: preview ? '내 일정에도 동시 등록 (미리보기)' : '내 일정에도 동시 등록' })]),
      wrappedFormField('비고 / 요청', memo, { className: 'form-field meeting-editor-wide', hint: '1000자 이내' }),
    ]), duration, element('p', { className: 'muted', text: '참석자 검색·알림 발송·미입실 자동취소는 운영 서비스 연결 후 제공됩니다.' }), message.node,
    element('div', { className: 'modal-actions' }, [...(row ? [button('예약 취소', () => cancel(row, message))] : []), button('닫기', () => modal.close()), element('button', { className: 'button', text: '예약 확정', attrs: { type: 'submit' } })])])
    ;[room, start, end].forEach(control => control.addEventListener('change', update, { signal })); update()
    let saving = false
    form.addEventListener('submit', async event => {
      event.preventDefault()
      if (saving) return
      saving = true
      const submit = form.querySelector('button[type="submit"]')
      submit.disabled = true
      try {
        const input = { roomId: room.value, date: day.value, start: start.value, end: end.value, title: title.value, attendees: Number(people.value), attendeeIds: row?.attendeeIds || [], memo: memo.value, syncCalendar: sync.checked }
        if (api) await api.save(input, row?.id); else store.save(input, row?.id)
        if (disposed) return
        date.value = day.value
        if (modal.element.open && modal.element.contains(form)) modal.close()
        const refreshed = await refresh()
        if (!disposed && refreshed !== null) feedback.show(refreshed ? (preview ? '미리보기 예약을 저장했습니다. 실제 예약·알림은 전송하지 않았습니다.' : '회의실 예약을 저장했습니다.') : '예약은 저장했지만 목록을 다시 불러오지 못했습니다.', !refreshed)
      } catch (error) {
        if (!disposed) (message.node.isConnected && modal.element.open ? message : feedback).show(error.message, true)
      }
      finally { saving = false; submit.disabled = false }
    }, { signal })
    modal.open(row ? '회의실 예약 수정' : '회의실 예약 등록', form); title.focus()
  }
  grid.addEventListener('pointerdown', event => {
    const slot = event.target.closest('[data-slot]')
    if (!slot || event.button !== 0) return
    slot.focus()
    drag = { roomId: slot.dataset.room, from: Number(slot.dataset.slot), to: Number(slot.dataset.slot) }; event.preventDefault()
  }, { signal })
  grid.addEventListener('pointerover', event => {
    const slot = event.target.closest('[data-slot]')
    if (!drag || !slot || slot.dataset.room !== drag.roomId) return
    drag.to = Number(slot.dataset.slot)
    grid.querySelectorAll('[data-slot]').forEach(node => node.classList.toggle('is-selecting', node.dataset.room === drag.roomId && Number(node.dataset.slot) >= Math.min(drag.from, drag.to) && Number(node.dataset.slot) <= Math.max(drag.from, drag.to)))
  }, { signal })
  document.addEventListener('pointerup', event => {
    if (!drag) return
    const selection = drag; drag = undefined
    grid.querySelectorAll('.is-selecting').forEach(node => node.classList.remove('is-selecting'))
    if (!grid.contains(event.target)) return
    openEditor(null, { roomId: selection.roomId, date: displayedDate, start: timeAt(Math.min(selection.from, selection.to)), end: timeAt(Math.max(selection.from, selection.to) + 1) })
  }, { signal })
  grid.addEventListener('click', event => {
    const slot = event.target.closest('[data-slot]')
    if (slot && event.detail === 0) openEditor(null, { roomId: slot.dataset.room, date: displayedDate, start: timeAt(Number(slot.dataset.slot)), end: timeAt(Number(slot.dataset.slot) + 1) })
  }, { signal })
  grid.addEventListener('dragstart', event => {
    const booking = event.target.closest('[data-reservation]')
    if (!booking || movePending) { event.preventDefault(); return }
    const rows = store?.list(displayedDate) || apiRows
    movingReservation = rows.find(row => row.id === booking.dataset.reservation && row.owner === 0 && row.status === 'RSV')
    if (!movingReservation) { event.preventDefault(); return }
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', movingReservation.id)
    booking.classList.add('is-dragging')
  }, { signal })
  grid.addEventListener('dragover', event => {
    const slot = event.target.closest('[data-slot], [data-reservation]')
    if (!movingReservation || !slot) return
    if (slot.dataset.reservation && slot.dataset.reservation !== movingReservation.id) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    grid.querySelectorAll('.is-drop-target').forEach(node => node.classList.remove('is-drop-target'))
    slot.classList.add('is-drop-target')
  }, { signal })
  grid.addEventListener('dragleave', event => event.target.closest('[data-slot]')?.classList.remove('is-drop-target'), { signal })
  grid.addEventListener('dragend', () => {
    movingReservation = undefined
    grid.querySelectorAll('.is-dragging, .is-drop-target').forEach(node => node.classList.remove('is-dragging', 'is-drop-target'))
  }, { signal })
  grid.addEventListener('drop', async event => {
    const slot = event.target.closest('[data-slot], [data-reservation]'), row = movingReservation
    if (!row || !slot || movePending) return
    if (slot.dataset.reservation && slot.dataset.reservation !== row.id) return
    event.preventDefault()
    movingReservation = undefined
    grid.querySelectorAll('.is-dragging, .is-drop-target').forEach(node => node.classList.remove('is-dragging', 'is-drop-target'))
    const minutes = value => Number(value.slice(0, 2)) * 60 + Number(value.slice(3))
    const rect = slot.getBoundingClientRect()
    const startIndex = slot.dataset.slot !== undefined ? Number(slot.dataset.slot) : Number(slot.dataset.startSlot) + Math.min(Number(slot.dataset.slotSpan) - 1, Math.max(0, Math.floor((event.clientX - rect.left) / rect.width * Number(slot.dataset.slotSpan))))
    const duration = minutes(row.end) - minutes(row.start)
    const endIndex = startIndex + duration / 30
    if (!Number.isInteger(endIndex) || endIndex > 24) { feedback.show('예약 시간이 회의실 운영 시간을 벗어납니다.', true); return }
    const start = timeAt(startIndex), end = timeAt(endIndex)
    const room = rooms.find(item => item.id === slot.dataset.room)
    if (!room || start < room.open || end > room.close) { feedback.show('예약 시간이 선택한 회의실의 운영 시간을 벗어납니다.', true); return }
    if (row.attendees > room.capacity) { feedback.show('선택한 회의실의 정원이 참석 인원보다 적습니다.', true); return }
    const rows = store?.list(displayedDate) || apiRows
    if (rows.some(other => other.id !== row.id && other.roomId === room.id && other.start < end && start < other.end)) {
      feedback.show('선택한 시간에 이미 예약이 있습니다. 다른 시간을 선택해 주세요.', true); return
    }
    movePending = true
    try {
      const input = { ...row, roomId: room.id, start, end, attendeeIds: row.attendeeIds || [] }
      if (api) await api.save(input, row.id); else store.save(input, row.id)
      const refreshed = await refresh()
      if (!disposed && refreshed !== null) feedback.show(refreshed ? (preview ? '미리보기 회의실과 예약 시간을 변경했습니다.' : '회의실과 예약 시간을 변경했습니다.') : '예약은 변경했지만 목록을 다시 불러오지 못했습니다.', !refreshed)
    } catch (error) {
      if (!disposed) feedback.show(error.message, true)
    } finally { movePending = false }
  }, { signal })
  async function refresh() {
    if (!date.value) { feedback.show('조회할 날짜를 선택해 주세요.', true); date.focus(); return false }
    if (!api) { displayedDate = date.value; render(); return true }
    const current = ++loadVersion
    const requestedDate = date.value
    grid.setAttribute('aria-busy', 'true')
    mine.setAttribute('aria-busy', 'true')
    try {
      const data = await api.load(requestedDate, history.value)
      if (disposed || current !== loadVersion) return null
      displayedDate = requestedDate
      rooms = data.rooms; apiRows = data.rows; apiMine = data.mine
      const selectedFloor = floor.value
      floor.replaceChildren(...[{ value: '', label: '전 층' }, ...[...new Set(rooms.map(room => room.floor))].map(value => ({ value, label: value }))].map(item => element('option', { text: item.label, attrs: { value: item.value } })))
      floor.value = selectedFloor
      feedback.show('')
      render()
      return true
    } catch (error) {
      if (disposed || current !== loadVersion) return null
      rooms = []; apiRows = []; apiMine = []
      render()
      feedback.show(error.message, true)
      return false
    } finally {
      if (!disposed && current === loadVersion) {
        grid.removeAttribute('aria-busy')
        mine.removeAttribute('aria-busy')
      }
    }
  }
  ;[floor, capacity, video, beam, available].forEach(control => control.addEventListener('change', render, { signal }))
  query.addEventListener('submit', event => { event.preventDefault(); void refresh() }, { signal })
  history.addEventListener('change', () => { void refresh() }, { signal })
  void refresh()
  const dispose = () => { disposed = true; lifecycle.abort(); if (modal.element.open) modal.close(); modal.element.remove() }
  parentSignal?.addEventListener('abort', dispose, { once: true })
  if (parentSignal?.aborted) dispose()
  return dispose
}
