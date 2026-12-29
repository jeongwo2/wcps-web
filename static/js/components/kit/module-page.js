/**
 * @fileName module-page.js
 * @description 미구현 메뉴에 공통 준비 안내를 표시한다.
 * @see 아직 구현되지 않은 업무 화면 모듈
 * @중요기능 화면 코드와 미구현 기능 안내
 * @dependencies ../common/dom.js, ./panel.js
 * @연계API 없음
 * @history 2026.11.14 공통 준비 화면 계약 주석 정리
 */
import { element } from '../../common/dom.js'
import { panel } from '../ui/panel.js'

/**
 * @name mountModulePage
 * @description 업무 API를 호출하지 않고 준비 안내만 표시한다.
 * @param {Object} context - 본문 요소와 화면 정의
 * @returns {void}
 */
export function mountModulePage({ container, route }) {
  container.append(
    element('h1', { className: 'page-title-visually-hidden', text: route.title, attrs: { tabindex: '-1' } }),
    panel('화면 준비 중', [
      element('p', {
        text: '화면 골격입니다. 조회·등록·수정·삭제 및 업무 API는 아직 구현되지 않았습니다.',
      }),
      element('p', { className: 'muted', text: `화면 코드: ${route.code}` }),
      element('p', {
        text: 'API 계약과 업무 규칙을 확정한 뒤 이 화면 모듈에 기능을 추가해 주세요.',
      }),
    ]),
  )
}

/*
 * [코드 리뷰]
 * - 기능: 아직 만들지 않은 메뉴에 "화면 준비 중" 안내를 표시한다.
 * - 개선점: 화면이 구현되면 menu-routes.js 의 load 를 실제 화면으로 바꾸고 이 안내는 쓰지 않는다.
 * [초보자 핵심 개념]
 * 1) 자리표시(placeholder) 화면: 메뉴 구조를 먼저 확정하고 화면은 단계적으로 채운다.
 * 2) mount 계약: 화면은 container 에 그리고 필요하면 정리 함수를 반환한다.
 */
