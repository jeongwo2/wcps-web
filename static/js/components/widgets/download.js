/**
 * @fileName download.js
 * @description Blob을 브라우저 다운로드로 전달하고 임시 URL을 정리한다.
 * @see 파일·엑셀 다운로드 화면
 * @중요기능 파일명 검증, 다운로드 시작 및 객체 URL 해제
 * @dependencies 없음
 * @연계API 없음; 파일 권한과 내용 검증은 서버에서 수행한다.
 * @history 2026.11.14 다운로드 경계와 자원 해제 주석 정리
 */
import { toCsvBlob } from '../../common/csv.js'

/**
 * @name downloadBlob
 * @param {Blob} blob - 다운로드할 데이터
 * @param {string} filename - 경로 구분자가 없는 파일명
 * @returns {void}
 * @throws {TypeError} 데이터 또는 파일명이 유효하지 않은 경우
 */
export function downloadBlob(blob, filename) {
  if (
    !(blob instanceof Blob) ||
    typeof filename !== 'string' ||
    !filename.trim() ||
    /[/\\\r\n]/.test(filename)
  ) {
    throw new TypeError('파일 데이터와 안전한 파일명이 필요합니다.')
  }
  // [경고] 파일명에 경로 구분자나 줄바꿈을 허용하지 않는다.
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.append(anchor)
  try {
    anchor.click()
  } finally {
    anchor.remove()
    // [주의] 브라우저가 다운로드를 시작할 시간을 준 뒤 Blob URL을 해제한다.
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}

/**
 * @name downloadCsv
 * @description 머리글·행을 CSV 로 만들어 바로 내려받는다(수식 삽입 차단은 toCsvBlob 이 처리).
 * @param {string[]} headers - 머리글
 * @param {Array<Array<*>>} rows - 행 데이터
 * @param {string} filename - 경로 구분자가 없는 파일명
 * @returns {void}
 * @사용처 목록 화면의 CSV 다운로드
 */
export function downloadCsv(headers, rows, filename) {
  downloadBlob(toCsvBlob(headers, rows), filename)
}

/*
 * [코드 리뷰]
 * - 기능: 서버에서 받은 Blob 을 브라우저 다운로드로 저장한다. 파일명에 경로 구분자·줄바꿈이 있으면 거부한다.
 * - 데이터 흐름: Blob → URL.createObjectURL → 임시 <a download> 클릭 → 1초 뒤 URL 해제.
 * - 개선점: 파일명은 서버 Content-Disposition 값을 쓰는 것이 원칙이다. 사용자가 입력한 문자열을 그대로 쓰지 않는다.
 * [초보자 핵심 개념]
 * 1) Blob URL: 메모리의 파일 데이터를 가리키는 임시 주소. 다 쓰면 revokeObjectURL 로 해제해야 메모리가 새지 않는다.
 * 2) try / finally: 클릭 중 오류가 나도 임시 요소는 반드시 제거한다.
 */
