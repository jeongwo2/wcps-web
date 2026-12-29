/**
 * File: request-activity.js
 * 프로그램 목적: 진행 중인 HTTP 요청 수를 한 곳에서 추적해, 조회 버튼의 중복 클릭 방지(aria-busy)가 요청 종료 시점을 알 수 있게 한다.
 * 주요 기능: begin/end 카운터, 0이 되는 순간 구독자 호출.
 * 사용처: core/api-client.js(request 앞뒤), components/form/search-actions.js.
 * 변경이력: 2026-12-24 신규 - 조회 버튼 로딩 표준(aria-busy) 지원
 */
let pending = 0
const idleListeners = new Set()

/** @description 요청 시작을 기록한다. @사용처 api-client.js request(). */
export function beginRequest() { pending += 1 }

/** @description 요청 종료를 기록하고, 모두 끝났으면 구독자에게 알린다. @사용처 api-client.js request()의 finally. */
export function endRequest() {
  pending = Math.max(0, pending - 1)
  if (pending === 0) [...idleListeners].forEach((listener) => listener())
}

/** @description 진행 중인 요청 수를 돌려준다. @사용처 components/form/search-actions.js. */
export const pendingRequests = () => pending

/**
 * @description 진행 중 요청이 모두 끝났을 때 한 번 호출할 함수를 등록한다.
 * @returns {() => void} 등록 해제 함수
 */
export function onRequestsIdle(listener) {
  idleListeners.add(listener)
  return () => idleListeners.delete(listener)
}
