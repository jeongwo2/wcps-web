/**
 * @fileName menu-store.js
 * @description 서버에서 가져온 메뉴의 메모리 상태를 공유한다.
 * @see session.js, layout.js
 * @중요기능 메뉴 조회 전 상태와 빈 메뉴 구분
 * @dependencies ./create-store.js
 * @연계API 없음
 * @history 2026.11.14 메뉴 상태 의미 주석 정리
 */
import { createStore } from './create-store.js'

// null은 서버 메뉴 미조회, []는 조회했지만 허용 메뉴가 없음을 의미한다.
export const menuStore = createStore({ items: null })

/*
 * [코드 리뷰]
 * - 기능: 서버가 내려 준 사용자별 메뉴 목록을 공유한다. null(미조회)과 [](메뉴 없음)을 구분하는 것이 핵심이다.
 * - 데이터 흐름: auth-service 가 setState({ items }) → layout.js 가 구독해 사이드바를 다시 그린다.
 * [초보자 핵심 개념]
 * 1) null 과 빈 배열의 의미 차이를 상태로 표현하면 "로딩 중"과 "권한 없음"을 구분할 수 있다.
 * 2) 스토어 공유: 여러 모듈이 같은 객체를 import 하면 같은 상태를 본다.
 */
