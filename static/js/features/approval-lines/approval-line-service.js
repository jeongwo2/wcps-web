/**
 * @fileName approval-line-service.js
 * @description 결재선·대결 관리의 업무 규칙(입력 검사, 대결 상태 계산)과 미리보기 저장소.
 * @see pages/apr/line-mgt-screen.js, 설계서 APR_LINE_MGT_ApprovalLineDelegation.md
 * @중요기능 내 결재선 검증·저장·순서, 대결 겹침·순환·재위임 검사, 대결 상태 계산
 * @see ./approval-line-api.js 운영 API 연결
 * @history 2026.12.28 신규 작성
 */

/** 설계서 1.2 업무 규칙의 상한값. */
export const LIMITS = Object.freeze({ lines: 20, name: 50, approvers: 10, references: 30, proxyDays: 30, reason: 200 })
export const LINE_FORMS = Object.freeze(['일반 품의서', '휴가 신청서', '지출 품의서'])
export const PROXY_STATUS = Object.freeze({ SCHEDULED: '예약', ACTIVE: '진행 중', ENDED: '종료', RELEASED: '해제', CANCELED: '취소' })

const DAY_MS = 86400000
/** 'YYYY-MM-DD' 에 days 일을 더한다. */
export const addDays = (key, days) => new Date(Date.parse(`${key}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)
/** 직접 입력한 날짜(20261224, 2026-12-24)를 'YYYY-MM-DD' 로 바꾼다. 없는 날짜면 빈 문자열. */
export function parseDate(text) {
  const match = /^(\d{4})[-.]?(\d{2})[-.]?(\d{2})$/.exec(String(text).trim())
  if (!match) return ''
  const key = `${match[1]}-${match[2]}-${match[3]}`
  const time = Date.parse(`${key}T00:00:00Z`)
  return Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== key ? '' : key
}
/** 시작일과 종료일을 모두 포함한 일수. */
export const dayCount = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1
/** 요일을 붙인 날짜. 예: 2026-12-28(월) */
export const dateText = (key) => (key ? `${key}(${'일월화수목금토'[new Date(`${key}T00:00:00Z`).getUTCDay()]})` : '')
/** 두 기간이 하루라도 겹치는지. */
const overlaps = (a, b) => a.from <= b.to && b.from <= a.to

/** 대결 상태. 해제·취소는 사용자가 한 일이라 저장된 값이 우선하고, 나머지는 오늘 날짜로 계산한다. */
export function proxyStatus(proxy, today) {
  if (proxy.status) return proxy.status
  if (proxy.stopped) return proxy.stopped
  if (today < proxy.from) return 'SCHEDULED'
  return today > proxy.to ? 'ENDED' : 'ACTIVE'
}
const isLive = (proxy, today) => ['SCHEDULED', 'ACTIVE'].includes(proxyStatus(proxy, today))

/** 결재·합의자(참조 제외). */
export const approversOf = (line) => line.members.filter((member) => member.type !== '참조')

/** 저장 전 결재선 검사. 문제가 없으면 빈 문자열, 있으면 사용자에게 보여 줄 문장을 돌려준다. */
export function lineError(line, lines) {
  const name = line.name.trim()
  if (!name) return '결재선 이름을 입력해 주세요.'
  if (name.length > LIMITS.name) return `결재선 이름은 ${LIMITS.name}자까지 입력할 수 있습니다.`
  if (lines.some((other) => other.id !== line.id && other.name === name)) return '같은 이름의 결재선이 있습니다. 다른 이름을 입력해 주세요.'
  if (!line.id && lines.length >= LIMITS.lines) return `내 결재선은 ${LIMITS.lines}개까지 저장할 수 있습니다. 안 쓰는 결재선을 지우고 다시 저장해 주세요.`
  const approvers = approversOf(line)
  if (!approvers.length) return '결재 또는 합의할 사람을 1명 이상 넣어 주세요.'
  if (approvers.length > LIMITS.approvers) return `결재·합의는 ${LIMITS.approvers}단계까지입니다.`
  if (line.members.length - approvers.length > LIMITS.references) return `참조는 ${LIMITS.references}명까지입니다.`
  return ''
}

/**
 * 대결 지정 전 검사(설계서 1.2). 막아야 하는 것은 errors, 알려만 주는 것은 warnings 에 담는다.
 * @param {Object} input - { id, userId, from, to, reason }
 * @param {Object} context - { today, me, people, proxies(내가 맡긴 것), others(다른 사람이 맡긴 것) }
 */
export function checkProxy(input, { today, me, people, proxies, others }) {
  const errors = []
  const warnings = []
  const user = people.find((person) => person.id === input.userId)
  const before = proxies.find((proxy) => proxy.id === input.id)
  if (!user) errors.push('대신 결재할 사람을 골라 주세요.')
  else if (user.id === me.id || user.status !== '재직') errors.push('본인과 휴직·퇴직자는 고를 수 없습니다.')
  if (!input.from || !input.to) errors.push('기간의 시작일과 종료일을 선택해 주세요.')
  else if (input.to < input.from) errors.push('종료일이 시작일보다 빠릅니다. 날짜를 다시 선택해 주세요.')
  else {
    // 진행 중인 대결을 고칠 때는 이미 지난 시작일을 그대로 둘 수 있다.
    if (input.from < today && before?.from !== input.from) errors.push('시작일은 오늘 이후로 골라 주세요.')
    if (dayCount(input.from, input.to) > LIMITS.proxyDays) errors.push(`대결 기간은 최대 ${LIMITS.proxyDays}일입니다.`)
    const same = proxies.find((proxy) => proxy.id !== input.id && isLive(proxy, today) && overlaps(proxy, input))
    if (same) errors.push(`${dateText(same.from)}~${dateText(same.to)}에 이미 대결이 있습니다. 기간을 바꾸거나 기존 대결을 수정해 주세요.`)
    const theirs = others.filter((proxy) => user && proxy.ownerId === user.id && isLive(proxy, today) && overlaps(proxy, input))
    if (theirs.some((proxy) => proxy.userId === me.id)) errors.push(`${user.name} ${user.position}이(가) 같은 기간에 나에게 대결을 맡겼습니다. 서로 맡길 수는 없습니다.`)
    else if (theirs.length) errors.push(`${user.name} ${user.position}은(는) 이 기간에 다른 사람에게 대결을 맡겼습니다. 다른 사람을 골라 주세요.`)
  }
  if (input.reason.length > LIMITS.reason) errors.push(`사유는 ${LIMITS.reason}자까지 입력할 수 있습니다.`)
  if (user && user.division !== me.division) warnings.push('다른 본부 사람입니다. 문서 열람 범위를 확인해 주세요.')
  return { errors, warnings }
}

/** 미리보기 임직원. 연락처는 내선번호만 둔다(개인정보 최소 노출). */
const PEOPLE = [
  { id: 1, name: '홍길동', division: 'IT본부', dept: '디지털혁신팀', position: '선임', ext: '5200', status: '재직' },
  { id: 2, name: '박민준', division: 'IT본부', dept: '디지털혁신팀', position: '팀장', ext: '5201', status: '재직' },
  { id: 3, name: '김서연', division: '경영지원본부', dept: '경영기획팀', position: '팀장', ext: '6101', status: '재직' },
  { id: 4, name: '이도윤', division: 'IT본부', dept: 'IT본부', position: '본부장', ext: '5100', status: '재직' },
  { id: 5, name: '정하늘', division: 'IT본부', dept: '디지털혁신팀', position: '수석', ext: '5231', status: '재직' },
  { id: 6, name: '정해나', division: '경영지원본부', dept: '경영기획팀', position: '선임', ext: '6104', status: '재직' },
  { id: 7, name: '정한결', division: 'IT본부', dept: '클라우드운영팀', position: '책임', ext: '5310', status: '휴직' },
  { id: 8, name: '최지우', division: 'IT본부', dept: '클라우드운영팀', position: '선임', ext: '5311', status: '재직' },
]

/** 서버 API 가 없을 때 저장을 누르면 보여 주는 문장. */
export const NOT_CONNECTED = '서버에 저장하는 기능이 아직 연결되지 않아 저장할 수 없습니다.'

/**
 * 운영 모드 저장소. 화면은 그대로 쓰되 예시 데이터를 섞지 않고(목록은 비어 있다), 저장은 모두 거절한다.
 * @param {string} today - 'YYYY-MM-DD'
 */
export function createOfflineApprovalLineStore(today) {
  const reject = () => { throw new Error(NOT_CONNECTED) }
  return {
    ...createPreviewApprovalLineStore(today),
    me: { id: 0, name: '', division: '' },
    people: () => [],
    lines: () => [],
    proxies: () => [],
    received: () => [],
    vacation: () => null,
    pendingCount: () => 0,
    saveLine: reject,
    saveOrder: reject,
    saveProxy: reject,
  }
}

/**
 * 미리보기 저장소. 브라우저 메모리에만 저장하며 화면을 벗어나면 처음으로 돌아간다.
 * @param {string} today - 'YYYY-MM-DD'. 예시 기간을 항상 오늘 기준으로 만든다.
 */
export function createPreviewApprovalLineStore(today) {
  const me = PEOPLE[0]
  const copy = (value) => JSON.parse(JSON.stringify(value))
  const member = (id, type) => ({ personId: id, type })
  let sequence = 100
  let recent = [] // 최근 고른 대결자 id(최대 5명)
  let lines = [
    { id: 1, name: '기본 팀장 결재', form: '일반 품의서', isDefault: true, useCount: 41, lastUsed: addDays(today, -18), updatedAt: addDays(today, -25), members: [member(2, '결재'), member(8, '참조')] },
    { id: 2, name: '본부장 결재(경영기획 합의)', form: '일반 품의서', isDefault: false, useCount: 17, lastUsed: addDays(today, -25), updatedAt: addDays(today, -25), members: [member(2, '결재'), member(3, '합의'), member(4, '결재')] },
    { id: 3, name: 'IT 장비 구매', form: '지출 품의서', isDefault: false, useCount: 5, lastUsed: addDays(today, -400), updatedAt: addDays(today, -400), members: [member(7, '결재')] },
  ]
  let proxies = [
    { id: 11, createdAt: `${addDays(today, -1)} 10:20`, userId: 5, from: addDays(today, 7), to: addDays(today, 9), reason: '해외 콘퍼런스 출장', notify: true },
    { id: 10, userId: 6, from: addDays(today, -56), to: addDays(today, -54), reason: '연차 휴가', notify: true },
  ]
  // 다른 사람이 맡긴 대결(ownerId = 맡긴 사람)
  const others = [{ id: 21, ownerId: 4, userId: 1, from: addDays(today, -1), to: addDays(today, 1), reason: '연차 휴가', pending: 2 }]
  const context = () => ({ today, me, people: PEOPLE, proxies, others })

  return {
    today,
    me,
    people: () => copy(PEOPLE),
    person: (id) => PEOPLE.find((item) => item.id === id),
    lines: () => copy(lines),
    proxies: () => copy(proxies),
    received: () => copy(others.filter((proxy) => proxy.userId === me.id)),
    /** 승인된 내 휴가(대결 기간 채우기 안내에 사용). */
    vacation: () => ({ from: addDays(today, 14), to: addDays(today, 16) }),
    pendingCount: () => 3,
    recentPeople: () => copy(recent.map((id) => PEOPLE.find((item) => item.id === id))),
    remember(id) { recent = [id, ...recent.filter((item) => item !== id)].slice(0, 5) },
    check: (input) => checkProxy(input, context()),
    saveLine(draft) {
      const message = lineError(draft, lines)
      if (message) throw new Error(message)
      const saved = { ...copy(draft), id: draft.id || ++sequence, name: draft.name.trim(), updatedAt: today }
      // 양식별 기본 결재선은 1개만 둔다.
      if (saved.isDefault) lines = lines.map((line) => (line.form === saved.form ? { ...line, isDefault: false } : line))
      lines = draft.id ? lines.map((line) => (line.id === saved.id ? saved : line)) : [...lines, saved]
      return copy(saved)
    },
    deleteLine(id) { lines = lines.filter((line) => line.id !== id) },
    saveOrder(ids) { lines = ids.map((id) => lines.find((line) => line.id === id)) },
    saveProxy(input) {
      const { errors } = checkProxy(input, context())
      if (errors.length) throw new Error(errors[0])
      const saved = { ...input, id: input.id || ++sequence, createdAt: input.createdAt || today }
      proxies = input.id ? proxies.map((proxy) => (proxy.id === saved.id ? saved : proxy)) : [saved, ...proxies]
      return copy(saved)
    },
    /** 진행 중이면 '해제', 시작 전이면 '취소'로 남긴다(이력은 지우지 않는다). */
    endProxy(id, at = today) {
      proxies = proxies.map((proxy) => (proxy.id === id ? { ...proxy, stopped: proxyStatus(proxy, today) === 'ACTIVE' ? 'RELEASED' : 'CANCELED', stoppedAt: at } : proxy))
    },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 화면이 쓰는 규칙과 데이터를 한 곳에 모았다. 흐름: 화면 → store(검사 → 저장) → 화면 다시 그리기.
 * - 개선점: 서버 API 가 생기면 store 를 API 호출로 바꾼다. 같은 검사는 서버에서도 반드시 다시 해야 한다.
 * [초보자 핵심 개념]
 * 1) 규칙 분리: 화면 없이 검사 함수만 단위 테스트할 수 있다.
 * 2) 복사본 반환: 화면이 받은 값을 고쳐도 저장 전에는 원본이 바뀌지 않는다.
 */
