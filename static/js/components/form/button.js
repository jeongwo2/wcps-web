/**
 * @fileName button.js
 * @description 공통 버튼 생성과 화면 수명에 맞는 동작 연결을 제공한다.
 * @see 공통 UI 및 업무 화면
 * @중요기능 기본 버튼 유형, 클릭 동작과 이벤트 해제
 * @dependencies ../common/dom.js
 * @연계API 없음
 * @history 2026.11.14 버튼과 이벤트 계약 주석 정리
 */
import { element } from '../../common/dom.js'

/**
 * @name button
 * @param {string} text - 버튼에 표시할 텍스트
 * @param {Object} [options] - 클래스와 HTML 속성
 * @returns {HTMLButtonElement} 생성한 버튼
 */
export function button(text, { className = 'button', attrs = {} } = {}) {
  return element('button', {
    className,
    text,
    attrs: { type: 'button', ...attrs },
  })
}

/**
 * @name actionButton
 * @param {string} text - 버튼에 표시할 텍스트
 * @param {Function} onClick - 클릭 시 실행할 동작
 * @param {Object} [options] - 클래스, 화면 취소 신호와 HTML 속성
 * @returns {HTMLButtonElement} 동작이 연결된 버튼
 * @throws {TypeError} 클릭 동작이 함수가 아닌 경우
 */
export function actionButton(
  text,
  onClick,
  { className = 'text-button', signal, attrs = {} } = {},
) {
  if (typeof onClick !== 'function') throw new TypeError('버튼 동작 함수가 필요합니다.')

  const control = button(text, { className, attrs })
  control.addEventListener('click', onClick, signal ? { signal } : undefined)
  return control
}

/**
 * @name createButtonFactory
 * @description 화면마다 반복하던 `const btn = ...` 한 줄을 대신한다. 화면 종료 신호를 한 번만 넘긴다.
 * @param {AbortSignal} signal - 화면 종료 시 클릭 이벤트를 해제하는 신호
 * @returns {Function} (text, handler, className, attrs) => HTMLButtonElement
 * @사용처 pages/ 의 업무 화면
 */
export function createButtonFactory(signal) {
  return (text, handler, className = 'button button-secondary', attrs = {}) =>
    actionButton(text, handler, { signal, className, attrs })
}

/*
 * [코드 리뷰]
 * - 기능: type="button" 버튼 생성(button)과 클릭 동작 연결(actionButton). signal 을 주면 화면 종료 시 이벤트가 자동 해제된다.
 * - 개선점: form 안의 버튼이 의도치 않게 제출되지 않도록 항상 type="button" 을 명시한다.
 * [초보자 핵심 개념]
 * 1) AbortSignal 옵션: addEventListener 의 { signal } 로 해제 함수를 따로 보관하지 않아도 된다.
 * 2) 기본값 + 구조 분해: { className = 'text-button', signal } = {} 형태로 옵션을 선택 입력으로 받는다.
 */
