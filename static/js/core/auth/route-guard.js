/**
 * @fileName route-guard.js
 * @description 라우트의 화면 진입 조건을 현재 세션과 비교한다.
 * @see application.js, router.js
 * @중요기능 로그인 상태와 메뉴 권한 확인, 미리보기 분기
 * @dependencies 없음
 * @연계API 없음; 서버의 인증·권한 검사를 대체하지 않는다.
 * @history 2026.11.14 화면 진입 조건 주석 정리
 */
/**
 * @name checkRouteAccess
 * @param {Object} route - 인증 및 메뉴 권한 조건
 * @param {Object} session - 로그인 사용자와 권한 목록
 * @param {Object} [options] - 미리보기 여부
 * @returns {Object} 접근 허용 여부와 거부 사유
 */
export function checkRouteAccess(route, session, { preview = false } = {}) {
  // [경고] 미리보기 예외는 화면 진입만 허용하며 서버 API 권한을 부여하지 않는다.
  if (!route.requiresAuth || preview) return { allowed: true }
  if (!session.user) return { allowed: false, reason: 'unauthenticated' }
  if (route.permission && !session.permissions.includes(route.permission)) {
    return { allowed: false, reason: 'forbidden' }
  }
  return { allowed: true }
}

/*
 * [코드 리뷰]
 * - 기능: 로그인 여부와 메뉴 권한(route.permission)을 세션과 비교해 화면 진입을 허용·거부한다.
 * - 데이터 흐름: route + session → { allowed } 또는 { allowed:false, reason: unauthenticated | forbidden } → router 가 이동.
 * - 개선점: TODO:[개선안] 버튼 단위 권한(등록·수정·삭제)은 서버 응답 기준으로만 신뢰하고 화면에서는 표시 제어에만 쓴다.
 * [초보자 핵심 개념]
 * 1) 가드(Guard): 화면에 들어가기 전에 조건을 검사하는 문지기 함수.
 * 2) 화면 권한 ≠ 데이터 권한: 화면을 숨겨도 API 는 직접 호출할 수 있으므로 서버에서 다시 검사한다.
 */
