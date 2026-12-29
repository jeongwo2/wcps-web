/**
 * @fileName calendar-board.js
 * @description 달력의 한국어 로케일과 날짜 격자·선택 플러그인을 고정하고 업무 콜백은 화면에서 받는다.
 * @dependencies ../../vendor/fullcalendar/fullcalendar.min.js
 */
import { Calendar, dayGridPlugin, interactionPlugin, koLocale } from '../../../vendor/fullcalendar/fullcalendar.min.js'

/**
 * @description 로컬 FullCalendar에 날짜 격자·드래그 플러그인과 한국어 설정을 적용한다.
 * @사용처 pages/myw/todo-cal-screen.js에서 가져와 사용.
 */
export function createCalendar(root, options) {
  return new Calendar(root, { ...options, plugins: [dayGridPlugin, interactionPlugin], locale: koLocale })
}

/*
 * [코드 리뷰]
 * - 기능: FullCalendar 를 한국어·날짜 격자·날짜 선택 플러그인으로 고정해 생성한다. 일정 데이터·클릭 처리는 화면이 옵션으로 넣는다.
 * - 데이터 흐름: 화면(options) → new Calendar(root, {...options, 고정 플러그인·로케일}) → 달력 인스턴스.
 * - 개선점: 인스턴스 해제(destroy)는 호출 화면의 정리 함수에서 한다.
 * [초보자 핵심 개념]
 * 1) 래퍼(wrapper): 외부 라이브러리 설정을 한 곳에 모아 화면마다 같은 모양을 보장한다.
 * 2) 전개 연산자: {...options, plugins} 는 화면 옵션을 복사한 뒤 뒤쪽 값으로 덮어쓴다(플러그인은 항상 고정).
 */
