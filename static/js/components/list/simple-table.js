/**
 * @fileName simple-table.js
 * @description 정적 데이터를 접근성 머리글이 있는 간단한 표로 표시한다.
 * @see 대시보드 등 단순 목록
 * @중요기능 선택적 캡션, 텍스트 셀, 가로 스크롤 영역
 * @dependencies ../common/dom.js
 * @연계API 없음
 * @history 2026.11.14 표 입력과 출력 계약 주석 정리
 */
import { element } from '../../common/dom.js'

/**
 * @name simpleTable
 * @description 정렬·페이징이 필요 없는 표를 생성한다.
 * @param {string[]} headers - 표 머리글
 * @param {Array<Array<*>>} rows - 표 행과 셀 값
 * @param {Object} [options] - 선택적 표 캡션
 * @returns {HTMLElement} 스크롤 영역을 포함한 표
 * @throws {TypeError} 머리글 또는 행 데이터가 배열이 아닌 경우
 */
export function simpleTable(headers, rows, { caption } = {}) {
  if (!Array.isArray(headers) || !Array.isArray(rows)) {
    throw new TypeError('표 머리글과 행 데이터는 배열이어야 합니다.')
  }

  const tableChildren = []
  if (caption) tableChildren.push(element('caption', { text: caption }))
  tableChildren.push(
    element('thead', {}, [
      element(
        'tr',
        {},
        headers.map((header) => element('th', { text: header, attrs: { scope: 'col' } })),
      ),
    ]),
    element(
      'tbody',
      {},
      rows.map((row) =>
        element(
          'tr',
          {},
          row.map((value) => element('td', { text: value })),
        ),
      ),
    ),
  )

  return element('div', { className: 'table-scroll' }, [
    element('table', { className: 'simple-table' }, tableChildren),
  ])
}

/*
 * [코드 리뷰]
 * - 기능: 정적 데이터를 머리글(th scope="col")이 있는 단순 표로 만든다. 검색·정렬·페이징이 필요하면 data-table.js 를 쓴다.
 * - 개선점: 셀 값은 element() 의 text(textContent)로만 넣으므로 HTML 이 실행되지 않는다.
 * [초보자 핵심 개념]
 * 1) th scope="col": 열 머리글임을 표시해 화면낭독기가 셀 의미를 알게 한다.
 * 2) 단순한 것은 단순하게: 기능이 많은 DataTables 대신 가벼운 표를 쓰면 로딩이 빠르다.
 */
