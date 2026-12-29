/**
 * @fileName user-mgt-config.js
 * @description 사용자 미리보기 목록의 검색 필드와 표시 열을 정의한다.
 * @see user-mgt.js
 * @중요기능 검색 조건, 검색 대상, 목록 열
 * @dependencies ../../features/users/user-codes.js
 * @연계API 없음
 * @history 2026.11.14 사용자 목록 설정 주석 정리
 */
import { codeLabel, USER_CODEBOOKS } from '../../features/users/user-codes.js'

export const USER_SEARCH_FIELDS = Object.freeze([
  Object.freeze({
    key: 'departmentCode',
    label: '소속 부서',
    codebook: 'departments',
    allLabel: '전체 부서',
  }),
  Object.freeze({
    key: 'accountStatusCode',
    label: '계정 상태',
    codebook: 'accountStatuses',
    allLabel: '전체',
  }),
  Object.freeze({
    key: 'lockStatusCode',
    label: '잠금 상태',
    codebook: 'lockStatuses',
    allLabel: '전체',
  }),
])

export const USER_SEARCH_TARGETS = Object.freeze([
  Object.freeze({ value: 'userName', label: '이름' }),
  Object.freeze({ value: 'loginId', label: '로그인 ID' }),
  Object.freeze({ value: 'employeeNumber', label: '사번' }),
])

export const USER_LIST_COLUMNS = Object.freeze([
  Object.freeze({ key: 'loginId', label: '로그인 ID' }),
  Object.freeze({ key: 'userName', label: '이름' }),
  Object.freeze({
    key: 'departmentCode',
    label: '소속 부서',
    /**
     * @description 목록의 표시값 또는 DOM 요소를 만든다.
     * @사용처 Object.freeze()의 format 옵션.
     */
    format: (value) => codeLabel('departments', value),
  }),
  Object.freeze({ key: 'position', label: '직급 / 직책' }),
  Object.freeze({
    key: 'accountStatusCode',
    label: '계정 상태',
    /**
     * @description 목록의 표시값 또는 DOM 요소를 만든다.
     * @사용처 Object.freeze()의 format 옵션.
     */
    format: (value) => codeLabel('accountStatuses', value),
  }),
  Object.freeze({
    key: 'lockStatusCode',
    label: '잠금 상태',
    /**
     * @description 목록의 표시값 또는 DOM 요소를 만든다.
     * @사용처 Object.freeze()의 format 옵션.
     */
    format: (value) => codeLabel('lockStatuses', value),
  }),
  Object.freeze({ key: 'lastLoginAt', label: '최종 로그인' }),
])

/**
 * @name searchOptions
 * @param {Object} field - 전체 선택 문구와 코드북 이름을 포함한 필드
 * @returns {Object[]} 전체 선택 항목을 포함한 검색 옵션
 */
export function searchOptions(field) {
  return [{ value: '', label: field.allLabel }, ...USER_CODEBOOKS[field.codebook]]
}
