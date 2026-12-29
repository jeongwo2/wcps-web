/**
 * @fileName jquery.js
 * @description 레거시 UMD 형식의 jQuery UI가 사용하는 jQuery 인스턴스를 연결한다.
 * @history 2026.11.18 ES Modules와 jQuery UI의 로딩 순서 통합
 */
import jquery from '../../../vendor/jquery/jquery-3.7.1.min.js'

// jQuery UI의 UMD 진입점만 전역 이름을 사용한다. 업무 화면은 이 전역에 의존하지 않는다.
globalThis.jQuery = jquery

export default jquery

/*
 * [코드 리뷰]
 * - 기능: 레거시 UMD 방식 jQuery UI 가 쓸 jQuery 를 연결하는 어댑터. 업무 코드는 jQuery 를 직접 쓰지 않는다.
 * [초보자 핵심 개념]
 * 1) UMD: 전역 변수·AMD·CommonJS 를 모두 지원하는 옛 모듈 방식. ES Module 과 이어 주는 연결 코드가 필요하다.
 * 2) 어댑터: 맞지 않는 두 부품을 이어 주는 얇은 코드.
 */
