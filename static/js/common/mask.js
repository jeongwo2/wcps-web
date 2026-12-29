/**
 * @fileName mask.js
 * @description 화면에 표시하는 개인정보(이름·IP·이메일)를 일부 가려서 반환한다.
 * @see 개인정보 접근 이력, 접속 이력 화면
 * @중요기능 이름·IP·이메일 마스킹
 * @dependencies 없음
 * @연계API 없음; 서버 응답의 마스킹(MaskingUtils)을 대체하지 않는다.
 * @history 2026.11.14 신규 작성
 */

/**
 * @name maskName
 * @param {string} value - 이름
 * @returns {string} 가운데 글자를 *로 가린 이름 (예: 홍길동 → 홍*동)
 */
export function maskName(value) {
  const text = String(value ?? '')
  if (text.length <= 1) return text
  if (text.length === 2) return `${text[0]}*`
  return `${text[0]}${'*'.repeat(text.length - 2)}${text.at(-1)}`
}

/**
 * @name maskIp
 * @param {string} value - IPv4 주소
 * @returns {string} 마지막 구간을 가린 IP (예: 10.0.1.25 → 10.0.1.*)
 */
export function maskIp(value) {
  const parts = String(value ?? '').split('.')
  return parts.length === 4 ? `${parts.slice(0, 3).join('.')}.*` : String(value ?? '')
}

/**
 * @name maskEmail
 * @param {string} value - 이메일
 * @returns {string} 아이디 앞 2자만 남긴 이메일
 */
export function maskEmail(value) {
  const [id, domain] = String(value ?? '').split('@')
  if (!domain) return String(value ?? '')
  return `${id.slice(0, 2)}${'*'.repeat(Math.max(id.length - 2, 1))}@${domain}`
}

/*
 * [코드 리뷰]
 * - 기능: 화면 표시용 마스킹. 실제 보호는 서버에서 가린 값을 내려주는 것이 원칙이다.
 * [초보자 핵심 개념]
 * 1) 마스킹은 "보여주는 값"만 바꾼다. 원본이 응답에 있으면 개발자도구에서 보이므로 서버에서 가려야 한다.
 * 2) 개인정보는 최소 노출 원칙: 업무에 필요한 만큼만 보여준다.
 */
