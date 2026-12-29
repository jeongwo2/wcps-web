/**
 * @fileName jquery-ui-tabs.js
 * @description 로컬 jQuery UI 모듈의 기본 내보내기를 탭 래퍼에 전달한다.
 * @see tabs.js
 * @dependencies ../../vendor/jquery-ui/jquery-ui.min.js
 */
export { default } from '../../../vendor/jquery-ui/jquery-ui.min.js'

/*
 * [코드 리뷰]
 * - 기능: jQuery UI 탭 모듈의 기본 내보내기를 tabs.js 에 전달하는 얇은 연결 파일.
 * [초보자 핵심 개념]
 * 1) 지연 로드: tabs.js 가 mount 시점에만 import 하므로 Node 같은 비브라우저 환경의 모듈 분석을 방해하지 않는다.
 * 2) 라이브러리 격리: 레거시 라이브러리를 이 파일 한 곳에서만 참조해 교체하기 쉽게 한다.
 */
