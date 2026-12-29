/**
 * @fileName data-table.js
 * @description DataTables 공통 표시와 정리 기능을 제공한다.
 * @see 정렬·검색·페이징이 필요한 업무 목록
 * @중요기능 한국어 안내, 기본 텍스트 이스케이프, 인스턴스 해제
 * @dependencies 로컬 DataTables ES Module, 공통 HTML의 CSS 링크
 * @연계API 없음
 * @history 2026.11.14 표 출력 보안과 생명주기 주석 정리
 */

// Node 기반 분석에서는 DOM 전용 플러그인을 실행하지 않는다.
const DataTable = typeof document === 'undefined' ? null : (await import('../../../vendor/datatables/datatables.min.js')).default

/**
 * @name mountDataTable
 * @param {HTMLTableElement} table - 표시할 테이블 요소
 * @param {Object} options - 열 정의, 데이터 및 DataTables 옵션
 * @returns {Object} DataTables 인스턴스와 정리 함수
 * @throws {TypeError} 테이블 요소 또는 열 정의가 유효하지 않은 경우
 */
export function mountDataTable(table, { columns, data = [], ...options }) {
  if (!table || table.tagName !== 'TABLE' || !Array.isArray(columns)) {
    throw new TypeError('테이블 요소와 열 정의가 필요합니다.')
  }
  const instance = new DataTable(table, {
    pageLength: 10,
    language: {
      emptyTable: '조회된 데이터가 없습니다.',
      info: '전체 _TOTAL_건 중 _START_–_END_',
      infoEmpty: '전체 0건',
      lengthMenu: '_MENU_개씩 보기',
      search: '검색:',
      zeroRecords: '검색 결과가 없습니다.',
      paginate: { first: '처음', last: '마지막', next: '다음', previous: '이전' },
    },
    ...options,
    data,
    // [경고] 별도 렌더러가 없는 열은 텍스트로 이스케이프해 HTML 실행을 막는다.
    // 별도 렌더러를 지정한 열의 출력 안전성은 호출자가 확인해야 한다.
    columns: columns.map((column) => ({
      ...column,
      render: column.render ?? DataTable.render.text(),
    })),
  })
  return { instance, /**
     * @description 현재 화면·위젯의 요청, 이벤트 또는 인스턴스를 정리한다.
     * @사용처 pages/uom/emp-mgt-screen.js의 이벤트·목록 콜백, pages/uom/pos-mgt-screen.js의 이벤트·목록 콜백 → 반환 객체의
     * dispose().
     */
    
     dispose: () => instance.destroy() }
}

/*
 * [코드 리뷰]
 * - 기능: DataTables(정렬·검색·페이징) 한국어 설정을 공통 적용한다. 별도 렌더러가 없는 열은 텍스트 이스케이프 렌더러를 쓴다.
 * - 데이터 흐름: 화면(columns, data) → mountDataTable → { instance, dispose }.
 * - 개선점: 열에 render 를 직접 지정하면 XSS 방어는 호출자 책임이다. HTML 문자열을 만들지 않는다.
 * [초보자 핵심 개념]
 * 1) DataTable.render.text(): 값을 HTML 이 아닌 글자로 출력하게 하는 안전 렌더러.
 * 2) 최상위 await: 모듈을 불러올 때 라이브러리 로딩을 기다린다. 서버(Node) 분석 환경에서는 건너뛴다.
 */
