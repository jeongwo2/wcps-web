/**
 * @fileName format.js
 * @description 숫자와 국내 전화·사업자번호의 표시 형식을 변환한다.
 * @see 업무 화면의 값 표시
 * @중요기능 한국어 숫자 서식, 전화번호·사업자번호 하이픈
 * @dependencies Intl.NumberFormat
 * @연계API 없음
 * @history 2026.11.14 입력과 반환 형식 주석 정리
 */
const numberFormatter = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 20 })

/**
 * @name formatNumber
 * @param {number|string} value - 유한한 숫자 또는 숫자 문자열
 * @returns {string} 한국어 숫자 서식
 * @throws {TypeError} 숫자 형식이 유효하지 않은 경우
 */
export function formatNumber(value) {
  if (
    (typeof value !== 'number' && typeof value !== 'string') ||
    (typeof value === 'string' && !/^[+-]?\d+(?:\.\d+)?$/.test(value)) ||
    !Number.isFinite(Number(value))
  ) {
    throw new TypeError('올바른 숫자가 필요합니다.')
  }
  return numberFormatter.format(Number(value))
}

/**
 * @name formatPhone
 * @param {string} value - 숫자와 선택적 하이픈으로 구성된 전화번호
 * @returns {string} 구분자가 적용된 전화번호
 * @throws {TypeError} 전화번호 형식이 유효하지 않은 경우
 */
export function formatPhone(value) {
  if (typeof value !== 'string' || !/^[\d-]+$/.test(value))
    throw new TypeError('전화번호를 확인해 주세요.')
  const digits = value.replaceAll('-', '')
  const pattern = digits.startsWith('02') ? /^(02)(\d{3,4})(\d{4})$/ : /^(0\d{2})(\d{3,4})(\d{4})$/
  if (!pattern.test(digits)) throw new TypeError('전화번호를 확인해 주세요.')
  return digits.replace(pattern, '$1-$2-$3')
}

/**
 * @name formatBusinessNumber
 * @param {string} value - 숫자 10자리 또는 하이픈이 포함된 사업자번호
 * @returns {string} 하이픈이 적용된 사업자번호
 * @throws {TypeError} 번호 형식이 유효하지 않은 경우
 */
export function formatBusinessNumber(value) {
  if (typeof value !== 'string' || !/^(?:\d{10}|\d{3}-\d{2}-\d{5})$/.test(value)) {
    throw new TypeError('사업자번호는 10자리여야 합니다.')
  }
  return value.replaceAll('-', '').replace(/^(\d{3})(\d{2})(\d{5})$/, '$1-$2-$3')
}

/**
 * @name optionLabel
 * @description value/label 목록에서 코드값에 해당하는 표시 이름을 찾는다.
 * @param {Object[]} options - value/label 목록
 * @param {string} value - 코드값
 * @param {*} [fallback=value] - 목록에 없을 때 대신 보여줄 값
 * @returns {string} 표시 이름(없으면 fallback)
 * @사용처 admin-kit.js 재노출, 결재·문의·서비스신청 화면의 상태·유형 표시
 */
export const optionLabel = (options, value, fallback = value) => options.find((option) => option.value === value)?.label || fallback

/*
 * [코드 리뷰]
 * - 기능: 화면 표시용 서식(숫자 콤마, 전화·사업자번호 하이픈). 형식이 틀리면 TypeError 로 호출부에 알린다.
 * - 데이터 흐름: 입력 형식 검증 → 숫자만 추출 → 정규식 치환($1-$2-$3) → 표시 문자열.
 * - 개선점: 서버 FormatUtils 와 규칙이 같아야 한다. 규칙을 바꾸면 양쪽을 함께 수정한다.
 * [초보자 핵심 개념]
 * 1) 정규식 그룹: (\d{3})(\d{2})(\d{5}) 처럼 괄호로 나눈 조각을 $1,$2,$3 으로 다시 배치한다.
 * 2) Intl.NumberFormat: 브라우저 내장 숫자 서식 도구. 'ko-KR' 이면 천 단위 콤마가 붙는다.
 */
