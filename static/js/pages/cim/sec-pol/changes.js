/**
 * @fileName changes.js
 * @description 로그인보안 정책 입력값의 변경 목록·강화/완화 판정·범위 검사·권고 기준 비교.
 * @see 화면설계서 CIM_SEC_POL ③~⑥, 3.2 검증 기준
 * @dependencies ./fields.js
 * @history 2026.12.26 신규 작성
 */
import { FIELDS, fieldsOf } from './fields.js'

export const DIRECTION = Object.freeze({ STRONGER: '강화', RELAXED: '완화', NEUTRAL: '' })

/** @returns {string} 강화/완화/'' (strength 가 없는 항목은 표시하지 않는다) */
export function directionOf(field, before, after) {
  if (!field.strength || String(before) === String(after)) return DIRECTION.NEUTRAL
  return field.strength(after) > field.strength(before) ? DIRECTION.STRONGER : DIRECTION.RELAXED
}

/** 현재 입력값(values)과 서버 값(saved)을 비교해 바뀐 항목 목록을 돌려준다. */
export function changesOf(saved, values) {
  return FIELDS.filter((field) => String(saved[field.key]) !== String(values[field.key])).map((field) => ({
    field, before: saved[field.key], after: values[field.key], direction: directionOf(field, saved[field.key], values[field.key]),
  }))
}

/** @returns {string} 항목 하나의 오류 문구(없으면 빈 문자열) */
export function errorOf(field, value, values) {
  if (field.type !== 'number') return ''
  const number = Number(value)
  if (value === '' || !Number.isInteger(number)) return '숫자를 입력해 주세요.'
  const allowed = field.allowed ? field.allowed.includes(number) : number >= field.min && number <= field.max
  if (!allowed) return field.allowed ? '0 또는 3~5 사이로 입력해 주세요.' : `${field.min}~${field.max} 사이로 입력해 주세요.`
  if (field.key === 'warnMinutes' && number >= Number(values.idleMinutes)) return '자동 로그아웃 시간보다 짧게 입력해 주세요.'
  if (field.key === 'pwMax' && number < Number(values.pwMin)) return '최소 길이보다 크게 입력해 주세요.'
  return ''
}

/** 탭별 오류 건수와 첫 오류 항목을 모은다. */
export function errorsOf(values) {
  const list = FIELDS.map((field) => ({ field, message: errorOf(field, values[field.key], values) })).filter((item) => item.message)
  return { list, byTab: (tab) => list.filter((item) => item.field.tab === tab).length }
}

/** 탭 이름 옆 (n) 에 쓸 바뀐 항목 수. */
export const changeCountOf = (changes, tab) => changes.filter((item) => item.field.tab === tab).length

/** 권고 기준 비교(참고용). 기준값은 정보보호 담당 확인 후 확정한다 [확인 필요]. */
export function recommendations(values) {
  const n = (key) => Number(values[key])
  return [
    { text: '3종 8자 또는 2종 10자 이상', ok: (n('pwTypes') >= 3 && n('pwMin') >= 8) || (n('pwTypes') >= 2 && n('pwMin') >= 10) },
    { text: '연속 실패 5회 이하 잠금', ok: n('failLimit') <= 5 },
    { text: '30분 이하 자동 로그아웃', ok: n('idleMinutes') <= 30 },
    { text: '최근 비밀번호 재사용 금지', ok: n('pwReuse') > 0 },
  ]
}

export { fieldsOf }
