/**
 * @fileName user-fields.js
 * @description 사용자 등록과 수정이 공유하는 필드·검증 기준을 정의한다.
 * @see user-form.js
 * @중요기능 필수값, 최대 글자 수, 이메일 형식 및 아이디 확인 여부
 * @dependencies ../../common/validate.js
 * @연계API 없음; 서버 검증을 대체하지 않는다.
 * @history 2026.11.14 사용자 입력 계약 주석 정리
 */
import { isRequired, hasMaxLength } from '../../common/validate.js'

// 등록과 상세 수정 화면이 함께 사용해야 하는 단일 필드 정의입니다.
export const USER_EDIT_FIELDS = Object.freeze([
  Object.freeze({ key: 'loginId', label: '로그인 ID', required: true, maxLength: 50 }),
  Object.freeze({ key: 'userName', label: '사원명', required: true, maxLength: 100 }),
  Object.freeze({ key: 'employeeNumber', label: '사번', maxLength: 30 }),
  Object.freeze({ key: 'email', label: '이메일', maxLength: 254 }),
  Object.freeze({ key: 'mobile', label: '휴대전화', maxLength: 20 }),
  Object.freeze({ key: 'departmentCode', label: '소속 부서', required: true }),
  Object.freeze({ key: 'positionCode', label: '직급' }),
  Object.freeze({ key: 'jobTitleCode', label: '직책' }),
  Object.freeze({ key: 'accountStatusCode', label: '계정 상태', required: true }),
  Object.freeze({ key: 'useYn', label: '사용 여부', required: true }),
  Object.freeze({ key: 'roleGroupCode', label: '권한그룹', required: true }),
  Object.freeze({ key: 'note', label: '비고', maxLength: 500 }),
])

/**
 * @name validateUser
 * @param {Object} values - 사용자 입력값
 * @param {Object} [options] - 아이디 중복 확인 필요 여부
 * @returns {Object} 필드별 오류 메시지
 */
export function validateUser(values, { requireLoginIdCheck = false } = {}) {
  const errors = Object.fromEntries(
    USER_EDIT_FIELDS.flatMap((field) => {
      const value = values[field.key]
      if (field.required && !isRequired(value))
        return [[field.key, `${field.label}은(는) 필수입니다.`]]
      if (field.maxLength && value && !hasMaxLength(value, field.maxLength)) {
        return [[field.key, `${field.label}은(는) ${field.maxLength}자 이하여야 합니다.`]]
      }
      return []
    }),
  )
  if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
    errors.email = '이메일 형식을 확인해 주세요.'
  }
  // 등록 시 중복 확인이 필요한 상태면 유효한 아이디라도 저장 전 확인을 요청한다.
  if (requireLoginIdCheck && !errors.loginId) {
    errors.loginId = '로그인 ID 중복 확인이 필요합니다.'
  }
  return errors
}

/*
 * [코드 리뷰]
 * - 기능: 사용자 등록·수정이 함께 쓰는 입력 필드 정의(USER_EDIT_FIELDS)와 검증(validateUser)을 한 곳에 둔다.
 * - 데이터 흐름: user-form → validateUser(values) → 오류 메시지 목록 → 없으면 저장 요청.
 * - 개선점: 서버 UserBaseRequest 의 검증 규칙과 어긋나면 화면은 통과해도 서버가 400 을 준다. 규칙을 바꿀 때 양쪽을 함께 수정한다.
 * [초보자 핵심 개념]
 * 1) 필드 정의 데이터화: 필드를 배열로 선언하면 등록·수정 화면이 같은 규칙을 공유한다.
 * 2) 클라이언트 검증의 한계: 사용자 편의용이며 보안 검증은 서버 몫이다.
 */
