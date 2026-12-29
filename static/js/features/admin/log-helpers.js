/**
 * @fileName log-helpers.js
 * @description 운영감사 이력 화면(접속·개인정보·감사·차단)이 함께 쓰는 표시·판정 보조 함수.
 * @see components/kit/log-screen-kit.js, pages/oam/log-lgn-screen.js, log-pii-screen.js, pages/amm/hist-*.js
 * @중요기능 일시 비교, 업무시간 외 판정(평일 09~18시), 화면 이동, 전월 기간 계산
 * @dependencies ../../config/env.js, ../../config/page-paths.js, ../../common/date.js
 * @history 2026.12.27 설계서(관리자 30종) 기준 이력 화면 개선 시 신규 작성
 */
import { env } from '../../config/env.js'
import { pagePaths } from '../../config/page-paths.js'
import { addDays, todayKey } from '../../common/date.js'

export const EMPTY = '-'
const WORK_START_HOUR = 9
const WORK_END_HOUR = 18
const SATURDAY = 6

/** 값이 비어 있으면 '-' 로 바꾼다. */
export const orDash = (value) => (value === undefined || value === null || value === '' ? EMPTY : value)

/** 'YYYY-MM-DD HH:mm:ss' 문자열의 'MM-DD HH:mm' 부분만 잘라 낸다(목록 표시용). */
export const clip = (text) => String(text || EMPTY).slice(5, 16)

/**
 * @name timeOf
 * @description 행의 일시 문자열을 밀리초로 바꾼다.
 * @param {string} value - 'YYYY-MM-DD HH:mm:ss'
 * @returns {number} 밀리초(해석 불가면 NaN)
 */
export const timeOf = (value) => Date.parse(String(value).replace(' ', 'T'))

/**
 * @name isOffHours
 * @description 업무시간(평일 09~18시) 밖인지 판정한다. 일시 문자열은 서울 시각으로 보고 문자열에서 직접 읽는다.
 * @param {string} value - 'YYYY-MM-DD HH:mm:ss'
 * @returns {boolean} 업무시간 밖이면 true
 */
export function isOffHours(value) {
  const date = new Date(String(value).replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) return false
  const hour = date.getHours()
  const day = date.getDay()
  return day === 0 || day === SATURDAY || hour < WORK_START_HOUR || hour >= WORK_END_HOUR
}

/**
 * @name goPage
 * @description 화면 코드로 다른 관리자 화면을 연다(배포 경로 기준).
 * @param {string} code - page-paths.js 의 화면 코드
 * @returns {void}
 * @throws {Error} 등록되지 않은 화면 코드
 */
export function goPage(code) {
  if (!pagePaths[code]) throw new Error('이동할 화면을 찾을 수 없습니다.')
  globalThis.location.assign(`${env.basePath}${pagePaths[code].replace(/^\//, '')}`)
}

/**
 * @name previousMonthRange
 * @description 지난달 1일~말일을 구한다(월간 점검 [전월] 버튼용).
 * @returns {{from: string, to: string}} YYYY-MM-DD 범위
 */
export function previousMonthRange() {
  const first = `${todayKey().slice(0, 8)}01`
  const to = addDays(first, -1)
  return { from: `${to.slice(0, 8)}01`, to }
}

/*
 * [코드 리뷰]
 * - 기능: 이력 화면 4종이 같은 규칙(시간외·전월·이동)을 한 곳에서 쓰도록 모았다.
 * - 개선점: TODO:[개선안] 업무시간 기준(09~18)을 시스템 설정값으로 받는다(설계서 '확인 필요').
 * [초보자 핵심 개념]
 * 1) Date.getDay(): 0=일요일 … 6=토요일.
 */
