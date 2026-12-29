/**
 * @fileName common.js
 * @description 전역 필수 라이브러리를 초기화하고 독립 문서의 시작 함수를 제공한다.
 * @see pages의 독립 HTML 문서, page-start.js
 * @중요기능 jQuery·BlockUI·알림 모듈 초기화, 앱 마운트 및 화면 종료 정리
 * @dependencies ../components/lib/jquery.js, ../../vendor/jquery-blockui/jquery.blockUI.min.js
 *               ../../vendor/sweetalert2/sweetalert2.all.min.js, ./page-start.js
 * @연계API 없음
 * @history 2026.11.14 앱 진입점 주석 정리
 */
import '../components/lib/jquery.js'
import '../../vendor/jquery-blockui/jquery.blockUI.min.js'
import '../../vendor/sweetalert2/sweetalert2.all.min.js'
export { startPage } from './page-start.js'

/*
 * [코드 리뷰]
 * - 기능: 모든 독립 HTML 문서가 공통으로 불러오는 진입 파일. 필수 라이브러리를 읽고 startPage 를 내보낸다.
 * - 데이터 흐름: HTML <script type=module> → common.js → jQuery 플러그인 등록 → startPage 호출.
 * [초보자 핵심 개념]
 * 1) 사이드 이펙트 import: `import '경로'` 형태는 가져오는 값 없이 파일을 실행만 한다(플러그인 등록용).
 * 2) re-export: `export { x } from` 은 다른 파일의 함수를 이 파일 이름으로 다시 내보낸다.
 */
