/**
 * @fileName constants.js
 * @description 애플리케이션 식별자와 공통 요청 제한 시간을 정의한다.
 * @see api-client.js
 * @중요기능 플랫폼 식별자, 요청 시간 제한
 * @dependencies 없음
 * @연계API 없음
 * @history 2026.11.14 공통 상수 용도 주석 정리
 */
export const APP_ID = 'WCPS'
// 응답이 지연되어 화면이 무기한 대기하지 않도록 기본 제한 시간을 15초로 둔다.
export const REQUEST_TIMEOUT_MS = 15000
export const SERVICE_UNAVAILABLE_MESSAGE = '서비스 준비 중입니다. 현재 이 화면의 업무 기능을 사용할 수 없습니다. 이용 가능 시점은 관리자에게 문의해 주세요.'

/*
 * [코드 리뷰]
 * - 기능: 앱 식별자·요청 제한 시간·"서비스 준비 중" 안내문 등 여러 파일이 공유하는 상수.
 * [초보자 핵심 개념]
 * 1) 매직 값 제거: 15000 같은 숫자를 이름(REQUEST_TIMEOUT_MS)으로 바꿔 의미를 드러내고 한 곳에서 수정한다.
 * 2) ms 단위: 시간 상수는 이름 끝에 단위를 붙여 혼동을 막는다.
 */
