/** 회의실 자원·예약·일정 연결의 프런트 미리보기. 운영 API·실제 알림은 호출하지 않는다. */
import { todayKey } from '../../common/date.js'
import { unwrapApiResponse } from '../../common/api-response.js'

const STORAGE_KEY = 'wcps:preview:meeting-reservations:v1'
const ROOMS = [
  { id: 'ROOM-3F-A', title: '대회의실 A', floor: '본관 3층', capacity: 20, equip: ['VIDEO', 'BEAM'], open: '08:00', close: '20:00' },
  { id: 'ROOM-3F-B', title: '중회의실 B', floor: '본관 3층', capacity: 10, equip: ['BEAM'], open: '08:00', close: '20:00' },
  { id: 'ROOM-3F-C', title: '소회의실 C', floor: '본관 3층', capacity: 6, equip: ['MONITOR'], open: '08:00', close: '20:00' },
  { id: 'ROOM-4F-A', title: '스마트룸 1', floor: '본관 4층', capacity: 8, equip: ['VIDEO', 'MONITOR'], open: '08:00', close: '20:00' },
]
const copy = value => globalThis.structuredClone(value)
const conflict = () => Object.assign(new Error('선택한 시간에 이미 예약이 있습니다. 다른 시간이나 회의실을 선택해 주세요.'), { status: 409 })
const MEETING_ERRORS = {
  MEET_001: '사용할 수 있는 회의실을 찾을 수 없습니다. 다시 조회해 주세요.',
  MEET_002: '선택한 시간에 이미 예약이 있습니다. 다른 시간이나 회의실을 선택해 주세요.',
  MEET_003: '예약 날짜와 30분 단위 시작·종료 시각을 운영 시간 내에서 확인해 주세요.',
  MEET_004: '참석 인원이 회의실 수용 인원을 초과합니다.',
  MEET_005: '유효한 참석자를 선택해 주세요.',
  MEET_006: '본인의 예약확정 건 중 지난 예약이 아닌 건만 변경·취소할 수 있습니다.',
}

export function createMeetingApi({ request, signal }) {
  const call = async (path, options = {}) => {
    try {
      const response = await request(path, { signal, useResponseMessage: true, ...options })
      return unwrapApiResponse(response, '회의실 정보를 처리하지 못했습니다.', { strict: true })
    } catch (error) {
      if (signal?.aborted || error.name === 'AbortError') throw error
      const message = error.status === 401 ? '로그인이 필요합니다.'
        : error.status === 403 ? '접근 권한이 없습니다.'
          : error.status >= 500 ? '서버 요청 처리 중 오류가 발생했습니다.'
            : (Object.hasOwn(MEETING_ERRORS, error.code) ? MEETING_ERRORS[error.code] : '') || (error.status === 400 ? '입력 내용을 확인해 주세요.'
              : error.status === 404 ? '예약을 찾을 수 없습니다.'
                : '회의실 정보를 처리하지 못했습니다.')
      throw Object.assign(new Error(message), { status: error.status, code: error.code })
    }
  }
  const normalize = row => ({ ...row, id: String(row.id), roomId: String(row.roomId), owner: row.mine ? 0 : 1, contact: '', attendeeIds: row.attendeeIds || [] })
  return {
    async load(date, view) {
      const [rooms, mine] = await Promise.all([
        call(`portal/meeting-rooms?${new URLSearchParams({ date })}`),
        call(`portal/meeting-reservations?${new URLSearchParams({ view })}`),
      ])
      return { rooms: rooms.map(room => ({ ...room, id: String(room.id), equip: room.equip.map(value => value === 'WEBEX' ? 'VIDEO' : value) })), rows: rooms.flatMap(room => room.reservations.map(normalize)), mine: mine.map(normalize) }
    },
    async save(input, id) {
      const body = { roomId: Number(input.roomId), date: input.date, start: input.start, end: input.end, title: input.title, attendeeIds: input.attendeeIds || [], memo: input.memo, syncCalendar: input.syncCalendar }
      return call(id ? `portal/meeting-reservations/${encodeURIComponent(id)}` : 'portal/meeting-reservations', { method: id ? 'PUT' : 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } })
    },
    async cancel(id) { return call(`portal/meeting-reservations/${encodeURIComponent(id)}`, { method: 'DELETE' }) },
  }
}

export function createMeetingPreviewStore({ storage, today = todayKey() } = {}) {
  if (storage === undefined) { try { storage = globalThis.sessionStorage } catch { /* 브라우저 저장소가 차단되면 화면 내 미리보기만 제공한다. */ } }
  let reservations = [
    { id: 'RSV-DEMO-1', roomId: 'ROOM-3F-A', date: today, start: '10:00', end: '11:30', title: 'DB 검토 회의', owner: 0, ownerName: '미리보기 사용자', department: '디지털혁신팀', contact: '내선 1001', status: 'RSV', syncCalendar: false, attendees: 4, memo: '' },
    { id: 'RSV-DEMO-2', roomId: 'ROOM-3F-A', date: today, start: '14:00', end: '15:30', title: '아키텍처 협의', owner: 1, ownerName: '김담당', department: '개발팀', contact: '내선 1002', status: 'RSV', syncCalendar: false, attendees: 6, memo: '' },
    { id: 'RSV-DEMO-3', roomId: 'ROOM-3F-B', date: today, start: '09:00', end: '10:00', title: '모닝 미팅', owner: 1, ownerName: '박담당', department: '운영팀', contact: '내선 1003', status: 'RSV', syncCalendar: false, attendees: 5, memo: '' },
  ]
  try {
    const saved = JSON.parse(storage?.getItem(STORAGE_KEY) || 'null')
    if (Array.isArray(saved) && saved.every(row => typeof row.id === 'string' && ROOMS.some(room => room.id === row.roomId) && typeof row.date === 'string' && typeof row.title === 'string')) reservations = saved
  } catch { /* 손상된 미리보기 데이터는 실제 데이터와 연결하지 않는다. */ }
  const persist = next => {
    if (!storage) throw new Error('미리보기 예약 저장을 위해 브라우저 세션 저장소를 사용할 수 있어야 합니다.')
    storage.setItem(STORAGE_KEY, JSON.stringify(next))
    reservations = next
  }
  return {
    rooms: () => copy(ROOMS),
    list: date => copy(reservations.filter(row => row.date === date && row.status === 'RSV')),
    mine: () => copy(reservations.filter(row => row.owner === 0).sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`))),
    save(input, id) {
      const room = ROOMS.find(row => row.id === input.roomId)
      const previous = id ? reservations.find(row => row.id === id) : null
      if (id && (!previous || previous.owner !== 0 || previous.status !== 'RSV')) throw new Error('본인의 유효한 예약만 수정할 수 있습니다.')
      const date = new Date(`${input.date}T12:00:00`)
      if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || Number.isNaN(date.getTime()) || date.getFullYear() !== Number(input.date.slice(0, 4)) || date.getMonth() + 1 !== Number(input.date.slice(5, 7)) || date.getDate() !== Number(input.date.slice(8)) || input.date < today) throw new Error('예약 가능한 날짜를 선택해 주세요.')
      if (!room || !/^\d{2}:(00|30)$/.test(input.start) || !/^\d{2}:(00|30)$/.test(input.end) || input.start < room.open || input.end > room.close || input.start >= input.end) throw new Error('08:00~20:00 내에서 30분 단위 시작·종료 시각을 확인해 주세요.')
      const title = String(input.title || '').trim()
      if (!title || [...title].length > 100) throw new Error('회의 제목은 1~100자로 입력해 주세요.')
      if (!Number.isInteger(input.attendees) || input.attendees < 1 || input.attendees > room.capacity) throw new Error(`참석 인원은 1~${room.capacity}명으로 입력해 주세요.`)
      if (String(input.memo || '').length > 1000) throw new Error('비고는 1000자 이하로 입력해 주세요.')
      if (reservations.some(row => row.id !== id && row.roomId === room.id && row.date === input.date && row.status === 'RSV' && row.start < input.end && input.start < row.end)) throw conflict()
      const saved = { id: id || `RSV-${globalThis.crypto.randomUUID()}`, roomId: room.id, date: input.date, start: input.start, end: input.end, title, attendees: input.attendees,
        memo: String(input.memo || '').trim(), syncCalendar: input.syncCalendar === true, owner: 0, ownerName: '미리보기 사용자', department: '디지털혁신팀', contact: '내선 1001', status: 'RSV' }
      persist(id ? reservations.map(row => row.id === id ? saved : row) : [...reservations, saved])
      return copy(saved)
    },
    cancel(id) {
      const row = reservations.find(item => item.id === id)
      if (!row || row.owner !== 0 || row.status !== 'RSV') throw new Error('본인의 예약확정 건만 취소할 수 있습니다.')
      persist(reservations.map(item => item.id === id ? { ...item, status: 'CANCEL' } : item))
    },
  }
}

/** 미리보기 일정 조회에만 연결한다. 회의실 예약은 예약 화면에서 수정·취소한다. */
export function previewMeetingEvents(month) {
  const store = createMeetingPreviewStore()
  const rooms = store.rooms()
  return store.mine().filter(row => row.syncCalendar && row.status === 'RSV' && row.date.startsWith(month)).map(row => ({
    id: `meeting:${row.id}`, kind: 'EVENT', title: row.title, date: row.date, time: row.start, done: false, editable: false,
    memo: `${rooms.find(room => room.id === row.roomId)?.title} · ${row.start}~${row.end} · 회의실 예약 화면에서 수정·취소`,
  }))
}
