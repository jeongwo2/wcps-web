/**
 * @fileName date.js
 * @description 날짜를 엄격하게 해석하고 화면 표시 형식으로 변환한다.
 * @see 업무 화면과 업무 서비스의 날짜 표시
 * @중요기능 날짜 형식 변환, 일수 계산
 * @dependencies JavaScript Date, Intl (외부 라이브러리 없음)
 * @연계API 없음
 * @history 2026.11.14 날짜 해석과 시간대 주석 정리
 */
/**
 * @description 날짜 입력을 해석하고 유효하지 않은 날짜를 거부해 날짜 연산의 기준값을 만든다.
 * @사용처 같은 파일의 formatDate(), addDays().
 */
function parseDate(value, inputFormat) {
  if (value === null || value === undefined || value === '')
    throw new TypeError('날짜가 필요합니다.')
  // [주의] 입력 형식이 있으면 실제 달력에 없는 날짜가 통과하지 않도록 엄격하게 해석한다.
  if (value instanceof Date) {
    if (!Number.isFinite(value.getTime())) throw new TypeError('올바른 날짜가 필요합니다.')
    return new Date(value.getTime())
  }
  let date
  if (inputFormat) {
    const separator = { 'YYYY-MM-DD': '-', 'YYYY.MM.DD': '.', 'YYYY/MM/DD': '/', YYYYMMDD: '' }[inputFormat]
    if (separator === undefined) throw new TypeError('지원하지 않는 날짜 형식입니다.')
    const pieces = separator ? String(value).split(separator) : [String(value).slice(0, 4), String(value).slice(4, 6), String(value).slice(6)]
    if (pieces.length !== 3 || !/^\d{4}$/.test(pieces[0]) || !pieces.slice(1).every((part) => /^\d{2}$/.test(part))) throw new TypeError('올바른 날짜가 필요합니다.')
    const [year, month, day] = pieces.map(Number)
    date = new Date(0)
    date.setFullYear(year, month - 1, day)
    date.setHours(0, 0, 0, 0)
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) throw new TypeError('올바른 날짜가 필요합니다.')
  } else date = new Date(value)
  if (!Number.isFinite(date.getTime())) throw new TypeError('올바른 날짜가 필요합니다.')
  return date
}

/**
 * @name formatDate
 * @param {*} value - 변환할 날짜
 * @param {string} [format='YYYY-MM-DD'] - 출력 형식
 * @param {string} [inputFormat='YYYY-MM-DD'] - 입력 형식
 * @returns {string} 지정된 형식의 날짜
 * @throws {TypeError} 날짜가 없거나 올바르지 않은 경우
 */
export function formatDate(value, format = 'YYYY-MM-DD', inputFormat = 'YYYY-MM-DD') {
  const date = parseDate(value, inputFormat)
  /**
   * @description 날짜 구성 숫자를 두 자리 문자열로 맞춘다.
   * @사용처 같은 파일의 formatDate().
   */
  const two = (part) => String(part).padStart(2, '0')
  const parts = { YYYY: String(date.getFullYear()).padStart(4, '0'), MM: two(date.getMonth() + 1), DD: two(date.getDate()), HH: two(date.getHours()), mm: two(date.getMinutes()), ss: two(date.getSeconds()) }
  return format.replace(/YYYY|MM|DD|HH|mm|ss/g, (token) => parts[token])
}

/**
 * @name addDays
 * @description 브라우저 로컬 시간대에서 날짜에 정수 일수를 더한다.
 * @param {string} value - YYYY-MM-DD 형식의 날짜
 * @param {number} days - 더할 정수 일수
 * @returns {string} YYYY-MM-DD 형식의 계산 결과
 * @throws {TypeError} 날짜 또는 일수가 올바르지 않은 경우
 */
export function addDays(value, days) {
  if (!Number.isInteger(days)) throw new TypeError('일수는 정수여야 합니다.')
  const date = parseDate(value, 'YYYY-MM-DD')
  date.setDate(date.getDate() + days)
  return formatDate(date)
}

/** 달력의 Date를 브라우저 로컬 날짜로 변환하며 입력 객체는 수정하지 않는다. */
export function toDateKey(date) { return formatDate(date) }
/** 브라우저 시간대와 관계없이 한국 업무 화면의 오늘 날짜를 서울 시간대로 계산한다. */
export function todayKey() { return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date()) }

/**
 * @name formatDateTime
 * @description 서버 일시 문자열(ISO, 예: 2026-11-14T09:11:00.123)을 'YYYY-MM-DD HH:mm:ss' 로 바꾼다(시간대 변환 없음).
 * @param {string} value - 서버 일시
 * @returns {string} 값이 없으면 빈 문자열
 * @사용처 features/admin/api-store.js 를 통한 관리 화면 목록
 */
export const formatDateTime = (value) => String(value ?? '').replace('T', ' ').slice(0, 19)

const KST_DATE_TIME = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })

/**
 * @name formatKstDateTime
 * @description UTC 등 절대시각 값을 서울 시간 기준 'YYYY. MM. DD. 오전/오후 HH:mm' 으로 표시한다.
 * @param {*} value - Date 로 해석 가능한 값
 * @returns {string} 해석할 수 없으면 '-'
 */
export function formatKstDateTime(value) {
  const date = new Date(value)
  return Number.isFinite(date.getTime()) ? KST_DATE_TIME.format(date) : '-'
}

/*
 * [코드 리뷰]
 * - 기능: 날짜 문자열을 엄격히 해석(없는 날짜 거부)하고 형식 변환·일수 더하기·서울 기준 오늘 날짜를 제공한다.
 * - 데이터 흐름: 입력 → parseDate(형식·달력 검증) → Date → formatDate(토큰 치환) → 문자열.
 * - 개선점: 날짜 연산은 브라우저 시간대 기준이다. 서버와 시각을 비교하는 기능은 서버 DateTimeUtils 기준으로 맞춘다.
 * [초보자 핵심 개념]
 * 1) new Date("2026-02-30") 은 오류 없이 3월 2일이 되는 함정이 있어, 해석 후 연·월·일을 다시 비교해 걸러낸다.
 * 2) padStart(2,'0'): 5 → "05" 처럼 자릿수를 맞추는 문자열 메서드.
 */

/**
 * @name formatMinute
 * @description Date 를 사용자 PC 시각 기준 'YYYY-MM-DD HH:mm' 문자열로 바꾼다(저장 직후 "최종 수정" 표시용).
 * @param {Date} date - 변환할 일시
 * @returns {string} 분 단위 일시 문자열
 */
export function formatMinute(date) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
