/**
 * @fileName validate.js
 * @description 화면에서 재사용하는 필수값·길이·사업자번호 검증을 제공한다.
 * @see 로그인 및 업무 입력 검증
 * @중요기능 공백 필수값, 유니코드 글자 수, 사업자번호 검증
 * @dependencies 없음
 * @연계API 없음; 서버 입력 검증을 대체하지 않는다.
 * @history 2026.11.14 공통 검증 기준 주석 정리
 */
/**
 * @name isRequired
 * @param {*} value - 검사할 입력값
 * @returns {boolean} null이 아니고 공백을 제외한 값이 있으면 true
 */
export function isRequired(value) {
  return value !== null && value !== undefined && String(value).trim().length > 0
}

/**
 * @name hasMaxLength
 * @param {*} value - 길이를 검사할 문자열
 * @param {number} maxLength - 허용할 최대 코드 포인트 수
 * @returns {boolean} 문자열이 최대 길이 이하이면 true
 * @throws {TypeError} 최대 길이가 음수 또는 정수가 아닌 경우
 */
export function hasMaxLength(value, maxLength) {
  if (!Number.isInteger(maxLength) || maxLength < 0)
    throw new TypeError('최대 길이를 확인해 주세요.')
  return typeof value === 'string' && [...value].length <= maxLength
}

/**
 * @name isBusinessNumber
 * @param {*} value - 숫자 10자리 또는 하이픈이 포함된 사업자번호
 * @returns {boolean} 형식과 검증 숫자가 맞으면 true
 */
export function isBusinessNumber(value) {
  if (typeof value !== 'string' || !/^(?:\d{10}|\d{3}-\d{2}-\d{5})$/.test(value)) return false
  const digits = value.replaceAll('-', '').split('').map(Number)
  if (digits.every((digit) => digit === 0)) return false
  // 검증 숫자 앞의 아홉 자리에 가중치를 적용해 마지막 자리가 맞는지 확인한다.
  const weights = [1, 3, 7, 1, 3, 7, 1, 3, 5]
  const sum =
    weights.reduce((total, weight, index) => total + digits[index] * weight, 0) +
    Math.floor((digits[8] * 5) / 10)
  return (10 - (sum % 10)) % 10 === digits[9]
}

/*
 * [코드 리뷰]
 * - 기능: 입력 화면의 즉시 검증(필수·길이·사업자번호). 보안 검증은 서버가 반드시 다시 한다.
 * - 데이터 흐름: 입력값 → 형식(정규식) 확인 → 가중치 합계로 검증 숫자 비교 → true/false.
 * [초보자 핵심 개념]
 * 1) 클라이언트 검증은 사용자 편의용: 개발자도구로 우회할 수 있어 서버 검증을 대체하지 못한다.
 * 2) [...value].length: 이모지 같은 문자를 한 글자로 세기 위해 코드 포인트 단위로 쪼개 길이를 잰다.
 */
