/**
 * @fileName create-store.js
 * @description 화면 간 공유하는 메모리 상태와 변경 구독을 관리한다.
 * @see session-store.js, menu-store.js
 * @중요기능 상태 조회·병합·구독 해제
 * @dependencies 없음
 * @연계API 없음
 * @history 2026.11.14 상태 구독과 얕은 동결 주석 정리
 */
/**
 * @name createStore
 * @param {Object} initialState - 초기 상태
 * @returns {Object} 상태 조회·변경·구독 함수
 */
export function createStore(initialState) {
  // [주의] 동결은 최상위 객체에만 적용되므로 중첩 데이터는 호출자가 관리한다.
  let state = Object.freeze({ ...initialState })
  const listeners = new Set()
  return {
    /**
     * @description 현재 저장된 메모리 상태를 반환한다.
     * @사용처 createStore()에서 반환하는 객체의 getState() 호출부.
     */
    getState: () => state,
    /**
     * @description 상태 변경값을 반영하고 구독자에게 새 상태를 알린다.
     * @사용처 createStore()에서 반환하는 객체의 setState() 호출부.
     */
    setState(next) {
      state = Object.freeze({ ...state, ...next })
      listeners.forEach((listener) => listener(state))
    },
    /**
     * @description 상태 변경 구독자를 등록하고 구독 해제 함수를 반환한다.
     * @사용처 createStore()에서 반환하는 객체의 subscribe() 호출부.
     */
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 아주 작은 상태 저장소. getState 로 읽고 setState 로 바꾸면 구독자에게 알려 준다.
 * - 데이터 흐름: setState(일부 값) → 기존 상태와 병합 → 구독자 함수 모두 호출.
 * - 개선점: 중첩 객체는 동결되지 않는다. 바꿀 때는 새 객체로 교체한다.
 * [초보자 핵심 개념]
 * 1) 구독(subscribe): 값이 바뀔 때마다 호출할 함수를 등록한다. 반환된 함수를 호출하면 등록이 해제된다.
 * 2) Set: 중복 없는 목록. 같은 구독자를 두 번 등록해도 한 번만 호출된다.
 */
