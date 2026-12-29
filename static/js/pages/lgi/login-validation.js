/**
 * @fileName login-validation.js
 * @description 로그인 입력 누락과 길이 제한을 검사한다.
 * @see login.js 제출 처리
 * @중요기능 아이디·비밀번호 글자 수 검증
 * @dependencies ../../common/validate.js
 * @연계API 없음
 * @history 2026.11.14 입력 제한과 함수 계약 주석 정리
 */
import { isRequired } from '../../common/validate.js'

/**
 * @name validateLogin
 * @description 로그인 요청 전 누락과 길이 제한을 검사한다.
 * @param {Object} credentials - 아이디와 비밀번호 입력값
 * @param {string} credentials.username - 로그인 아이디
 * @param {string} credentials.password - 비밀번호
 * @returns {Object} 오류가 있는 필드의 키와 안내 문구
 */
export function validateLogin({ username, password }) {
  const errors = {}
  // 공백만 입력한 경우 서버 요청 전에 필수값 누락으로 안내한다.
  if (!isRequired(username)) errors.username = '아이디를 입력해 주세요.'
  else if (username.trim().length > 100) errors.username = '아이디는 100자 이내로 입력해 주세요.'
  if (!isRequired(password)) errors.password = '비밀번호를 입력해 주세요.'
  else if (password.length > 64) errors.password = '비밀번호는 64자 이내로 입력해 주세요.'
  return errors
}
