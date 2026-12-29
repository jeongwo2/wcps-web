/**
 * @fileName my-info-service.js
 * @description 내 정보(USR_MYPAGE_MAIN) 규칙: 인사원천(읽기 전용)과 본인 수정 항목 분리, 알림 채널·즐겨찾기·대결자 개인설정(PREF_JSON), 비밀번호 정책 검증. DOM 을 다루지 않는다.
 * @see pages/myw/prof-mgt-screen.js, pages/myw/prof-pref-screen.js
 * @중요기능 연락처 검증·저장, 알림 매트릭스(웹 필수), 즐겨찾기 최대 6개·순서, 대결 기간 검증, 비밀번호 정책(길이·3종 조합·연속숫자·사번/아이디·최근 3회)
 * @dependencies 없음 (해시는 브라우저 WebCrypto)
 * @연계API 없음 (운영 API·TB_SYS_POLICY 연결 전 미리보기 전용. 비밀번호 원문은 저장·로그하지 않는다)
 * @history 2026.11.23 내 정보 화면정의서 반영 신규 작성
 */

/** 인증 구분. SSO 는 사내 인증포털에서만 비밀번호를 바꾼다. */
export const AUTH_TYPE = Object.freeze({ SSO: 'SSO', LOCAL: 'LOCAL' })
/** 알림 수신 채널. 웹 포털은 필수 수신이다. */
export const CHANNELS = Object.freeze([{ key: 'web', label: '🔔 웹 포털 알림' }, { key: 'mail', label: '📧 사내 메일' }, { key: 'talk', label: '💬 모바일 알림톡' }])
/** 업무 영역별 알림. */
export const NOTICE_AREAS = Object.freeze([
  { key: 'approval', label: '전자결재 (결재도착 · 승인 · 반려)' }, { key: 'schedule', label: '일정관리 · 회의실 예약 알림' },
  { key: 'service', label: '서비스 신청 (담당자 배정 · 처리완료)' }, { key: 'notice', label: '공지사항 (긴급·필독 공지, 설문조사)' },
])
/** 포털 홈 즐겨찾기 후보. */
export const FAVORITE_CANDIDATES = Object.freeze([
  ['draft', '기안작성'], ['approval-wait', '결재 대기함'], ['leave', '휴가·근태 신청'], ['org', '조직도·임직원 찾기'], ['notice', '공지사항'], ['meeting', '회의실 예약'],
  ['library', '사내 자료실'], ['survey', '설문조사'], ['helpdesk', '문의하기(IT 헬프데스크)'], ['gallery', '사내 갤러리'], ['service', '서비스 신청'], ['calendar', '일정관리'],
].map(([key, label]) => Object.freeze({ key, label })))

export const MAX_FAVORITES = 6
const PASSWORD_MIN = 9
const PASSWORD_MAX = 20
const PASSWORD_HISTORY = 3 // 최근 사용 비밀번호 재사용 금지 개수
const MAX_INTRO = 200
const MOBILE_PATTERN = /^01[016789]-\d{3,4}-\d{4}$/
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const defaultPrefs = () => ({
  channels: { approval: { web: true, mail: true, talk: true }, schedule: { web: true, mail: false, talk: false }, service: { web: true, mail: true, talk: false }, notice: { web: true, mail: false, talk: false } },
  favorites: ['draft', 'meeting', 'leave', 'org'],
  delegate: { enabled: false, delegate: '', from: '', to: '' },
})
const clone = (value) => globalThis.structuredClone(value)

/**
 * @name evaluatePassword
 * @description 새 비밀번호 정책 항목별 충족 여부와 보안강도를 계산한다(실시간 표시·제출 검증 공용).
 * @param {string} value - 새 비밀번호
 * @param {{loginId?: string, empNo?: string}} identity - 포함 금지 값
 * @returns {{rules: Array<{id: string, label: string, ok: boolean}>, ok: boolean, strength: string}}
 */
export function evaluatePassword(value, { loginId = '', empNo = '' } = {}) {
  const text = String(value ?? '')
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(text)).length
  const lower = text.toLowerCase()
  const banned = [loginId, empNo].map((v) => String(v).toLowerCase()).filter((v) => v.length >= 3)
  const rules = [
    { id: 'length', label: `${PASSWORD_MIN}~${PASSWORD_MAX}자`, ok: text.length >= PASSWORD_MIN && text.length <= PASSWORD_MAX },
    { id: 'kinds', label: '영문 대/소문자·숫자·특수문자 중 3종 이상', ok: kinds >= 3 },
    { id: 'sequence', label: '연속된 3자리 숫자 없음', ok: !hasSequentialDigits(text) },
    { id: 'identity', label: '사번·아이디 미포함', ok: !banned.some((v) => lower.includes(v)) },
  ]
  const ok = rules.every((rule) => rule.ok)
  const strength = !text ? '' : !ok ? '약함' : text.length >= 12 && kinds === 4 ? '매우 안전' : '안전'
  return { rules, ok, strength }
}

/** 123·321 처럼 증가/감소하는 3자리 숫자 또는 111 같은 반복 숫자가 있는지 검사한다. */
function hasSequentialDigits(text) {
  for (let i = 0; i + 2 < text.length; i++) {
    const [a, b, c] = [text[i], text[i + 1], text[i + 2]].map(Number)
    if ([a, b, c].some(Number.isNaN) || /\D/.test(text.slice(i, i + 3))) continue
    if ((b - a === 1 && c - b === 1) || (a - b === 1 && b - c === 1) || (a === b && b === c)) return true
  }
  return false
}

/** SHA-256 16진 문자열. 재사용 금지 비교에만 쓰며 원문은 보관하지 않는다. */
async function digest(text) {
  const bytes = await globalThis.crypto.subtle.digest('SHA-256', new globalThis.TextEncoder().encode(text))
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * @name createMyInfoPreview
 * @param {{loginId?: string, name?: string, authType?: string}} [user] - 현재 로그인 사용자
 * @param {{canDelegate?: boolean, today?: string}} [options] - 결재승인자 여부 등
 * @returns {Object} getProfile/saveContact/getPrefs/savePrefs/resetPrefs/changePassword/policy
 */
export function createMyInfoPreview(user = {}, { canDelegate = false, today = new Date().toISOString().slice(0, 10) } = {}) {
  const authType = user.authType === AUTH_TYPE.SSO ? AUTH_TYPE.SSO : AUTH_TYPE.LOCAL
  const hr = Object.freeze({
    empNo: '20210315', name: user.name || '홍길동', position: '책임매니저', duty: '파트장', dept: 'IT본부 › 디지털혁신팀 (D021)', workEmail: 'hong@wcps.co.kr',
    concurrent: [{ label: '겸1', text: '전사 AI추진TF (파트원 · 2026-07-01 ~ 2026-12-31)' }], authType, loginId: user.loginId || 'hong',
  })
  let contact = { mobile: '010-1234-5678', intro: '차세대 공통플랫폼(WCPS) 아키텍처 설계 및 UX 표준화 총괄', photo: '' }
  let prefs = defaultPrefs()
  let lastChanged = '2026-09-01'
  const history = [] // 최근 비밀번호 해시(미리보기 메모리 한정)

  const validateContact = ({ mobile, intro }) => {
    if (!MOBILE_PATTERN.test(String(mobile ?? '').trim())) throw new Error('휴대전화는 010-1234-5678 형식으로 입력해 주세요.')
    if (String(intro ?? '').length > MAX_INTRO) throw new Error(`담당업무 소개는 ${MAX_INTRO}자 이내로 입력해 주세요.`)
  }
  const validatePrefs = (next) => {
    if (next.favorites.length > MAX_FAVORITES) throw new Error(`즐겨찾기는 최대 ${MAX_FAVORITES}개까지 선택할 수 있습니다.`)
    if (new Set(next.favorites).size !== next.favorites.length || next.favorites.some((key) => !FAVORITE_CANDIDATES.some((item) => item.key === key))) throw new Error('즐겨찾기 항목이 올바르지 않습니다.')
    const { enabled, delegate, from, to } = next.delegate
    if (!enabled) return
    if (!canDelegate) throw new Error('대결 설정은 결재승인자만 사용할 수 있습니다.')
    if (!String(delegate).trim()) throw new Error('대결자를 지정해 주세요.')
    if (!DATE_PATTERN.test(from) || !DATE_PATTERN.test(to) || from > to) throw new Error('대결 기간을 확인해 주세요. (시작일 ≤ 종료일)')
  }

  return {
    canDelegate,
    getProfile: () => ({ ...hr, concurrent: hr.concurrent.map((x) => ({ ...x })), ...contact, lastChanged }),
    /** 본인 수정 항목(휴대전화·담당업무·사진)만 저장한다. 인사원천 값은 입력으로 받지 않는다. */
    saveContact(input) {
      validateContact(input)
      contact = { ...contact, mobile: input.mobile.trim(), intro: String(input.intro ?? '').trim() }
    },
    setPhoto(name) { contact = { ...contact, photo: String(name ?? '').slice(0, 100) } },
    getPrefs: () => clone(prefs),
    /** 웹 포털 알림은 항상 수신으로 보정한다(필수). */
    savePrefs(next) {
      const merged = clone(next)
      NOTICE_AREAS.forEach(({ key }) => { merged.channels[key] = { ...merged.channels[key], web: true } })
      validatePrefs(merged)
      prefs = merged
    },
    resetPrefs() { prefs = defaultPrefs() },
    passwordLastChanged: () => lastChanged,
    /**
     * @description 자체 계정 비밀번호 변경. SSO 계정은 거부한다. 최근 3회 재사용을 금지한다.
     * @throws {Error} SSO 계정·정책 위반·확인 불일치·재사용
     */
    async changePassword({ current, next, confirm }) {
      if (authType !== AUTH_TYPE.LOCAL) throw new Error('통합 로그인(SSO) 계정은 통합인증포털에서 비밀번호를 변경해 주세요.')
      if (!current) throw new Error('현재 비밀번호를 입력해 주세요.')
      const result = evaluatePassword(next, { loginId: hr.loginId, empNo: hr.empNo })
      if (!result.ok) throw new Error(`비밀번호 정책을 충족해 주세요: ${result.rules.filter((r) => !r.ok).map((r) => r.label).join(', ')}`)
      if (next === current) throw new Error('새 비밀번호는 현재 비밀번호와 달라야 합니다.')
      if (next !== confirm) throw new Error('새 비밀번호 확인이 일치하지 않습니다.')
      const hash = await digest(next)
      if (history.includes(hash)) throw new Error(`최근 사용한 ${PASSWORD_HISTORY}개 비밀번호는 재사용할 수 없습니다.`)
      history.unshift(hash)
      history.length = Math.min(history.length, PASSWORD_HISTORY)
      lastChanged = today
    },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 인사원천(hr)은 동결 객체로 두고 수정 가능한 contact·prefs 만 변경한다. 정책 검증은 evaluatePassword 하나를 화면 실시간 표시와 제출 검증이 함께 쓴다.
 * - 데이터 흐름: 화면 → service(validate → 메모리 저장) → 화면 재렌더. 비밀번호는 해시만 최근 3회 보관(미리보기 한정)하고 원문은 보관하지 않는다.
 * - 개선점: [주의] 운영에서는 정책 값(TB_SYS_POLICY)·현재 비밀번호 검증·재사용 금지·BCrypt 저장을 모두 서버가 수행해야 한다(이 검증은 편의용).
 *   TODO:[개선안] PREF_JSON 저장 API 연결 시 prefs 구조를 서버 스키마와 맞춘다.
 * [초보자 핵심 개념]
 * 1) 읽기 전용 원천 데이터: HR 연동 값은 화면에서 입력으로 받지 않아 변조 경로 자체를 없앤다.
 * 2) 해시 비교: 비밀번호 재사용 검사는 원문 대신 SHA-256 값을 비교한다.
 */

let shared
/** 탭을 오가도 같은 미리보기 상태를 쓰도록 한 인스턴스를 재사용한다. 로그인 ID 가 바뀌면 새로 만든다. */
export function sharedMyInfoPreview(user, options) {
  if (!shared || shared.loginId !== (user?.loginId || 'hong')) shared = Object.assign(createMyInfoPreview(user, options), { loginId: user?.loginId || 'hong' })
  return shared
}
