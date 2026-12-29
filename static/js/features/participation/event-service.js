/**
 * @fileName event-service.js
 * @description 행사·이벤트(USR_EVENT_LIST) 모집 현황·선착순 신청·예비 대기·취소·마감 규칙. DOM 을 다루지 않는다.
 * @see pages/cdv/event-screen.js
 * @중요기능 모집 상태 계산(모집중·마감임박·정원마감·종료), 신청/대기 전환, 신청 시 개인 일정 등록 표시
 * @dependencies ../../common/date.js
 * @연계API 없음 (행사 운영 API 연결 전 미리보기 전용. 변경 내용은 브라우저 메모리에만 유지된다)
 * @history 2026.11.23 행사·이벤트 화면정의서 반영 신규 작성
 */
/** 행사 유형 코드 → 표시명. 목록 필터와 등록 폼이 함께 쓴다. */
export const EVENT_TYPES = Object.freeze({ CULTURE: '문화', LECTURE: '특강', WELFARE: '복지', VOLUNTEER: '봉사' })
/** 목록 탭 코드. */
export const EVENT_TABS = Object.freeze({ OPEN: 'OPEN', MINE: 'MINE', ENDED: 'ENDED' })
/** 모집 상태 코드. */
export const EVENT_STATE = Object.freeze({ OPEN: 'OPEN', IMMINENT: 'IMMINENT', FULL: 'FULL', SCHEDULED: 'SCHEDULED', CLOSED: 'CLOSED' })
/** 내 참여 상태 코드. */
export const MY_STATE = Object.freeze({ NONE: 'NONE', APPLIED: 'APPLIED', WAITING: 'WAITING' })

const IMMINENT_SEATS = 5
const IMMINENT_RATE = 0.1
const MAX_TITLE = 100

const sample = () => [
  { id: 5, type: 'CULTURE', title: '2026 송년 문화 데이: 뮤지컬 관람', place: '블루스퀘어 (본사 셔틀 운행)', startDate: '2026-12-18', startTime: '19:00', endDate: '2026-12-18', deadline: '2026-12-16', deadlineTime: '18:00', applyFrom: '2026-12-07', applyFromTime: '09:00', capacity: 50, applied: 48, waiting: 0, waitlistMax: 20, organizer: '기업문화팀 (김문화 선임 · 내선 5410)', cost: 0, closed: false,
    description: '한 해 동안 수고하신 임직원을 위한 연말 뮤지컬 단체관람입니다.\n관람 좌석: R석 지정좌석 (당일 18:00부터 로비 데스크에서 티켓 배부)\n신청 마감 후 무단 불참 시 차기 문화행사 신청이 제한될 수 있습니다.', attachment: '2026_송년_문화데이_좌석배치_및_셔틀안내.pdf' },
  { id: 4, type: 'LECTURE', title: '생성형 AI 업무 자동화 실습', place: '본사 3층 대강당', startDate: '2026-12-17', startTime: '14:00', endDate: '2026-12-17', deadline: '2026-12-15', deadlineTime: '18:00', applyFrom: '2026-12-07', applyFromTime: '09:00', capacity: 30, applied: 22, waiting: 0, waitlistMax: 20, organizer: '인사팀 (이교육 책임 · 내선 5120)', cost: 0, closed: false,
    description: '업무에 바로 쓰는 생성형 AI 활용법을 실습합니다. 개인 노트북을 지참해 주세요.' },
  { id: 3, type: 'VOLUNTEER', title: '사랑의 연탄 나눔 봉사', place: '성남시 수정구 (봉사 4시간)', startDate: '2026-12-19', startTime: '09:30', endDate: '2026-12-19', deadline: '2026-12-17', deadlineTime: '18:00', applyFrom: '2026-12-07', applyFromTime: '09:00', capacity: 40, applied: 15, waiting: 0, waitlistMax: 20, organizer: '기업문화팀 (김문화 선임 · 내선 5410)', cost: 0, closed: false,
    description: '지역 취약계층에 연탄을 전달하는 봉사활동입니다. 작업복과 장갑은 현장에서 지급합니다.' },
  { id: 2, type: 'WELFARE', title: '임직원 종합건강검진 추가 예약', place: '지정 검진센터 (강남/판교)', startDate: '2026-12-21', startTime: '', endDate: '2026-12-30', deadline: '2026-12-18', deadlineTime: '18:00', applyFrom: '2026-12-07', applyFromTime: '09:00', capacity: 100, applied: 100, waiting: 3, waitlistMax: 20, organizer: '총무팀 (박복지 선임 · 내선 5230)', cost: 0, closed: false,
    description: '정원 초과 시 예비 대기로 접수되며 앞선 신청자가 취소하면 자동으로 확정됩니다.' },
  { id: 1, type: 'CULTURE', title: '2027 신년 타운홀 미팅', place: '본사 1층 강당 + 화상 중계', startDate: '2027-01-08', startTime: '16:00', endDate: '2027-01-08', deadline: '2026-12-30', deadlineTime: '18:00', applyFrom: '2026-12-21', applyFromTime: '09:00', capacity: 200, applied: 0, waiting: 0, waitlistMax: 20, organizer: '경영지원팀', cost: 0, closed: false,
    description: '신년 타운홀 미팅 행사입니다.' },
  { id: 15, type: 'LECTURE', title: '실무 엑셀 자동화 기초', place: '본사 3층 대강당', startDate: '2026-12-04', startTime: '14:00', endDate: '2026-12-04', deadline: '2026-12-02', deadlineTime: '18:00', capacity: 30, applied: 30, waiting: 0, organizer: '인사팀', cost: 0, closed: true, description: '행사가 종료되었습니다.' },
  { id: 14, type: 'CULTURE', title: '가을 사내 음악회', place: '본사 1층 강당', startDate: '2026-11-20', startTime: '19:00', endDate: '2026-11-20', deadline: '2026-11-18', deadlineTime: '18:00', capacity: 150, applied: 120, waiting: 0, organizer: '기업문화팀', cost: 0, closed: true, description: '행사가 종료되었습니다.' },
  { id: 13, type: 'VOLUNTEER', title: '하천 정화 봉사(우천 취소)', place: '탄천 산책로', startDate: '2026-11-14', startTime: '09:00', endDate: '2026-11-14', deadline: '2026-11-12', deadlineTime: '18:00', capacity: 40, applied: 25, waiting: 0, organizer: '기업문화팀', cost: 0, closed: true, canceled: true, description: '우천으로 취소된 행사입니다.' },
  ...[
    ['가족 초청 크리스마스 마술쇼', 'CULTURE', '본사 1층 강당', '2026-12-24', 150, 120],
    ['가을 사내 음악회', 'CULTURE', '본사 1층 강당', '2026-10-20', 150, 130],
    ['실무 엑셀 자동화 기초', 'LECTURE', '본사 3층 대강당', '2026-10-15', 30, 30],
    ['사내 동아리 박람회', 'CULTURE', '본사 로비', '2026-09-30', 200, 180],
    ['보건의 날 건강 캠페인', 'WELFARE', '본사 복지센터', '2026-09-20', 100, 88],
    ['지역 사회 나눔 봉사', 'VOLUNTEER', '성남시 수정구', '2026-09-12', 40, 40],
    ['신입사원 조직문화 특강', 'LECTURE', '본사 대강당', '2026-08-28', 80, 75],
    ['여름 사내 워크숍', 'CULTURE', '분당 교육센터', '2026-08-15', 120, 100],
    ['업무복지 금융 상담의 날', 'WELFARE', '본사 복지센터', '2026-08-10', 60, 50],
    ['하반기 보안교육', 'LECTURE', '본사 3층 대강당', '2026-07-30', 300, 280],
    ['사내 달리기 챌린지', 'VOLUNTEER', '탄천 산책로', '2026-07-20', 100, 92],
    ['하계 휴게공간 개방 행사', 'CULTURE', '본사 옥상', '2026-07-10', 100, 70],
  ].map(([title, type, place, startDate, capacity, applied], index) => ({
    id: 38 - index,
    type,
    title,
    place,
    startDate,
    startTime: '18:00',
    endDate: startDate,
    deadline: startDate,
    deadlineTime: '18:00',
    capacity,
    applied,
    waiting: 0,
    organizer: '기업문화팀',
    cost: 0,
    closed: true,
    description: '행사가 종료되었습니다.',
  })),
]

/**
 * @name createEventPreview
 * @description 행사 목록·신청 상태를 메모리에서 관리하는 미리보기 서비스를 만든다.
 * @param {string} [today] - 기준일(YYYY-MM-DD). 테스트·미리보기에서 고정할 때만 지정한다.
 * @returns {Object} list/counts/detail/apply/cancel/close/create/participants/calendar
 */
export function createEventPreview(today = '2026-12-13') {
  const events = sample()
  const mine = new Map([
    [4, { status: MY_STATE.APPLIED, waitNo: 0, shuttle: 'SHUTTLE', memo: '', appliedAt: '2026-12-11 09:02' }],
    [2, { status: MY_STATE.WAITING, waitNo: 2, shuttle: '', memo: '', appliedAt: '2026-12-10 13:40' }],
    [13, { status: MY_STATE.APPLIED, waitNo: 0, shuttle: '', memo: '', appliedAt: '2026-11-10 10:00' }],
  ])
  const calendar = new Set() // 개인 일정(#20 TB_SCHED)에 등록된 행사 id
  let nextId = Math.max(...events.map((row) => row.id)) + 1

  const stateOf = (row) => {
    if (row.applyFrom && row.applyFrom > today) return EVENT_STATE.SCHEDULED
    if (row.closed || row.deadline < today) return EVENT_STATE.CLOSED
    const left = row.capacity - row.applied
    if (left <= 0) return EVENT_STATE.FULL
    return left <= IMMINENT_SEATS || left / row.capacity <= IMMINENT_RATE ? EVENT_STATE.IMMINENT : EVENT_STATE.OPEN
  }
  const view = (row) => {
    const entry = mine.get(row.id)
    return {
      ...row, state: stateOf(row), remaining: Math.max(0, row.capacity - row.applied),
      my: entry ? { ...entry } : { status: MY_STATE.NONE }, inCalendar: calendar.has(row.id),
    }
  }
  const tabOf = (row) => {
    const tabs = []
    if (row.state !== EVENT_STATE.CLOSED && row.endDate >= today) tabs.push(EVENT_TABS.OPEN)
    if (row.my.status !== MY_STATE.NONE) tabs.push(EVENT_TABS.MINE)
    if (row.state === EVENT_STATE.CLOSED || row.endDate < today) tabs.push(EVENT_TABS.ENDED)
    return tabs
  }
  const find = (id) => {
    const row = events.find((item) => item.id === id)
    if (!row) throw new Error('행사를 찾을 수 없습니다.')
    return row
  }

  return {
    /** 탭별 건수(탭 라벨용). */
    counts() {
      const rows = events.map(view)
      return {
        [EVENT_TABS.OPEN]: rows.filter((row) => tabOf(row).includes(EVENT_TABS.OPEN)).length,
        [EVENT_TABS.MINE]: rows.filter((row) => tabOf(row).includes(EVENT_TABS.MINE)).length,
        [EVENT_TABS.ENDED]: 15,
      }
    },
    /** 탭·유형·키워드(행사명·장소·주관부서) 조건으로 목록을 만든다. 행사 일시 오름차순. */
    list({ tab = EVENT_TABS.OPEN, type = '', keyword = '' } = {}) {
      const word = String(keyword).trim().toLocaleLowerCase('ko-KR')
      return events.map(view)
        .filter((row) => tabOf(row).includes(tab) && (!type || row.type === type)
          && (!word || `${row.title} ${row.place} ${row.organizer}`.toLocaleLowerCase('ko-KR').includes(word)))
        .sort((a, b) => tab === EVENT_TABS.ENDED
          ? String(b.startDate).localeCompare(String(a.startDate))
          : tab === EVENT_TABS.MINE
            ? String(a.startDate).localeCompare(String(b.startDate))
            : String(a.deadline).localeCompare(String(b.deadline)))
    },
    detail: (id) => view(find(id)),
    /**
     * @description 선착순 신청. 정원이 찼으면 예비 대기로 접수한다. 확정 신청은 개인 일정에 자동 등록한다.
     * @throws {Error} 마감·중복 신청·필수 옵션 누락
     */
    apply(id, { shuttle = '', memo = '' } = {}) {
      const row = find(id)
      if (stateOf(row) === EVENT_STATE.CLOSED) throw new Error('모집이 마감된 행사입니다.')
      if (stateOf(row) === EVENT_STATE.SCHEDULED) throw new Error('신청 시작 전 행사입니다.')
      if (mine.has(id)) throw new Error('이미 신청한 행사입니다.')
      if (row.type === 'CULTURE' && !shuttle) throw new Error('셔틀버스 탑승 여부를 선택해 주세요.')
      if (String(memo).length > 200) throw new Error('비고는 200자 이내로 입력해 주세요.')
      if (row.applied >= row.capacity) {
        row.waiting += 1
        mine.set(id, { status: MY_STATE.WAITING, waitNo: row.waiting, shuttle, memo })
        return view(row)
      }
      row.applied += 1
      mine.set(id, { status: MY_STATE.APPLIED, waitNo: 0, shuttle, memo })
      calendar.add(id)
      return view(row)
    },
    /** 신청·대기 취소. 확정자가 취소하면 대기 1번이 확정되어 정원은 유지된다. */
    cancel(id) {
      const row = find(id)
      const entry = mine.get(id)
      if (!entry) throw new Error('취소할 신청 내역이 없습니다.')
      if (stateOf(row) === EVENT_STATE.CLOSED) throw new Error('마감된 행사는 취소할 수 없습니다.')
      mine.delete(id)
      calendar.delete(id)
      if (entry.status === MY_STATE.WAITING) row.waiting = Math.max(0, row.waiting - 1)
      else if (row.waiting > 0) row.waiting -= 1 // 대기자 자동 확정(알림 발송은 운영 API 범위)
      else row.applied -= 1
      return view(row)
    },
    /** [담당자] 모집 마감. */
    close(id) { find(id).closed = true; return view(find(id)) },
    /** [담당자] 행사 개설. 입력값은 호출 화면이 형식 검증한 뒤 전달한다. */
    create(input) {
      const title = String(input.title ?? '').trim()
      if (!title || title.length > MAX_TITLE) throw new Error(`행사명은 1~${MAX_TITLE}자로 입력해 주세요.`)
      if (!EVENT_TYPES[input.type]) throw new Error('행사 유형을 선택해 주세요.')
      const capacity = Number(input.capacity)
      if (!Number.isInteger(capacity) || capacity < 1 || capacity > 10000) throw new Error('모집 정원은 1~10000명으로 입력해 주세요.')
      if (!input.startDate || !input.deadline || input.deadline > input.startDate) throw new Error('신청 마감일은 행사일 이전이어야 합니다.')
      const row = { id: nextId++, type: input.type, title, place: String(input.place ?? '').trim(), startDate: input.startDate, startTime: input.startTime ?? '', endDate: input.startDate,
        deadline: input.deadline, capacity, applied: 0, waiting: 0, organizer: String(input.organizer ?? '').trim() || '기업문화팀', cost: '', closed: false, description: String(input.description ?? '').trim() }
      events.push(row)
      return view(row)
    },
    /** [담당자] 신청자 명단(미리보기는 본인 신청만 포함). */
    participants(id) {
      const row = find(id)
      const entry = mine.get(id)
      return entry ? [{ name: '나(미리보기)', status: entry.status, waitNo: entry.waitNo, shuttle: entry.shuttle, memo: entry.memo, title: row.title }] : []
    },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 모집 상태는 저장하지 않고 정원·마감일·담당자 마감 플래그로 매번 계산한다(상태 불일치 방지).
 * - 데이터 흐름: 화면 → apply/cancel → 메모리 events·mine 갱신 → view() 로 파생 값(state·remaining·my) 계산 → 화면 렌더.
 * - 개선점: 운영 API 연결 시 apply/cancel 의 동시성(선착순)은 서버 트랜잭션·락으로 보장하고 이 파일은 API 어댑터로 교체한다.
 * [초보자 핵심 개념]
 * 1) 파생 상태: 원본 값(정원·신청 수)에서 화면 상태를 계산하면 갱신 누락 버그가 줄어든다.
 * 2) 선착순 대기: 정원이 차면 대기 번호를 주고, 취소가 생기면 대기 1번이 확정된다.
 */
