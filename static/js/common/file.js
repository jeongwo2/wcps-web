/**
 * @fileName file.js
 * @description 바이트 크기를 화면에 표시할 파일 용량으로 변환한다.
 * @see 파일 크기 표시
 * @중요기능 1024 단위 변환과 표시 자릿수 조정
 * @dependencies 없음
 * @연계API 없음
 * @history 2026.11.14 파일 크기 계산 기준 주석 정리
 */
/**
 * @name formatFileSize
 * @param {number} bytes - 0 이상의 정수 바이트 수
 * @returns {string} B는 정수, 그 외 단위는 최대 소수 첫째 자리로 표시한 크기
 * @throws {TypeError} 안전한 정수가 아니거나 음수인 경우
 */
export function formatFileSize(bytes) {
  if (!Number.isSafeInteger(bytes) || bytes < 0)
    throw new TypeError('파일 크기는 0 이상의 정수여야 합니다.')
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']
  const index =
    bytes === 0 ? 0 : Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  return `${Number((bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1))} ${units[index]}`
}

/*
 * [코드 리뷰]
 * - 기능: 바이트 수 → "1.5 MB" 같은 표시 문자열. 업로드 크기 제한 검사는 서버가 최종 판단한다.
 * - 데이터 흐름: bytes 검증 → 단위 인덱스 계산(log 1024) → 소수 첫째 자리 반올림 → 문자열.
 * [초보자 핵심 개념]
 * 1) 로그로 단위 구하기: 1024 를 몇 번 나누면 되는지 Math.log(bytes)/Math.log(1024) 로 계산한다.
 * 2) Number(x.toFixed(1)): 12.0 처럼 불필요한 ".0" 을 없애려고 문자열을 다시 숫자로 바꾼다.
 */
