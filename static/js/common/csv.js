/**
 * @fileName csv.js
 * @description 화면 목록을 엑셀에서 열 수 있는 CSV 문자열로 변환한다.
 * @see admin-kit.js (목록 CSV 다운로드)
 * @중요기능 쉼표·따옴표 이스케이프, CSV 수식 삽입 차단, 한글 깨짐 방지 BOM
 * @dependencies 없음
 * @연계API 없음; 대용량·서버 권한이 필요한 다운로드는 서버 엑셀 API 사용
 * @history 2026.11.14 신규 작성
 */

// 엑셀이 수식으로 해석하는 시작 문자. 앞에 ' 를 붙여 문자열로 고정한다. (CSV Injection 방어)
const FORMULA_START = /^[=+\-@\t\r]/

/**
 * @name escapeCsvCell
 * @description 셀 하나를 CSV 규칙에 맞게 안전한 문자열로 바꾼다.
 * @param {*} value - 셀 값
 * @returns {string} 따옴표로 감싼 안전한 셀 문자열
 */
export function escapeCsvCell(value) {
  let text = value === null || value === undefined ? '' : String(value)
  // [주의] 사용자가 입력한 값이 =cmd| 같은 수식이면 다운로드 파일을 여는 순간 실행될 수 있다.
  if (FORMULA_START.test(text)) text = `'${text}`
  return `"${text.replaceAll('"', '""')}"`
}

/**
 * @name toCsv
 * @param {string[]} headers - 머리글
 * @param {Array<Array<*>>} rows - 행 데이터
 * @returns {string} BOM 이 포함된 CSV 문자열
 */
export function toCsv(headers, rows) {
  const lines = [headers, ...rows].map((line) => line.map(escapeCsvCell).join(','))
  return `﻿${lines.join('\r\n')}`
}

// CSV Blob 의 MIME 타입. 화면마다 문자열을 복제하지 않도록 한 곳에서 관리한다.
const CSV_MIME_TYPE = 'text/csv;charset=utf-8'

/**
 * @name toCsvBlob
 * @description 머리글·행을 CSV Blob 으로 바꾼다. downloadBlob(toCsvBlob(...), 파일명) 형태로 쓴다.
 * @param {string[]} headers - 머리글
 * @param {Array<Array<*>>} rows - 행 데이터
 * @returns {Blob} BOM 이 포함된 UTF-8 CSV Blob
 * @사용처 목록 화면의 CSV 다운로드(역할·휴일·그룹 구성원 등)
 */
export function toCsvBlob(headers, rows) {
  return new Blob([toCsv(headers, rows)], { type: CSV_MIME_TYPE })
}

/*
 * [코드 리뷰]
 * - 기능: 목록 → CSV 문자열. 데이터 흐름: 화면 columns.text → toCsv → Blob → downloadBlob.
 * - 개선점: 수만 건 이상은 브라우저 메모리를 쓰므로 서버 스트리밍 엑셀(ExcelUtils)로 전환한다.
 * [초보자 핵심 개념]
 * 1) CSV Injection: 셀이 = + - @ 로 시작하면 엑셀이 수식으로 실행하므로 앞에 ' 를 붙인다.
 * 2) BOM(﻿): 엑셀이 UTF-8 한글을 깨뜨리지 않게 알려주는 파일 맨 앞 표식이다.
 */
