/**
 * @fileName session-store.js
 * @description 로그인 사용자·권한·토큰의 메모리 상태를 보관한다.
 * @see session.js
 * @중요기능 인증 상태 공유
 * @dependencies ./create-store.js
 * @연계API 없음
 * @history 2026.11.14 세션 보관 위치 주석 정리
 */
import { createStore } from './create-store.js'

// 토큰과 사용자 정보는 브라우저 영구 저장소에 보관하지 않는다.
export const sessionStore = createStore({ user: null, permissions: Object.freeze([]), token: null })

/*
 * [코드 리뷰]
 * - 기능: 로그인 사용자·권한·토큰 상태 저장소 인스턴스. 변경은 session.js 의 setSession/clearSession 으로만 한다.
 * - 개선점: 토큰은 메모리에만 둔다(XSS 시 영구 저장소 유출 방지). 저장 위치를 바꾸려면 보안 검토가 필요하다.
 * [초보자 핵심 개념]
 * 1) 단일 진입점: 상태를 바꾸는 길을 하나로 두면 검증이 빠지는 일이 없다.
 * 2) 초기값 동결: permissions 를 빈 배열로 동결해 "아직 로그인하지 않음"을 안전하게 표현한다.
 */
