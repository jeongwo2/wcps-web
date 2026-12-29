/**
 * @fileName panel.js
 * @description 제목과 본문, 선택적 동작을 공통 패널로 구성한다.
 * @see 업무 화면과 대시보드
 * @중요기능 패널 제목·본문·동작 배치
 * @dependencies ../common/dom.js
 * @연계API 없음
 * @history 2026.11.14 패널 사용 계약 주석 정리
 */
import { element } from '../../common/dom.js'

/**
 * @name panel
 * @param {string} title - 패널 제목
 * @param {Node[]} [children] - 패널 본문 노드
 * @param {Object} [options] - 선택 동작과 클래스
 * @returns {HTMLElement} 구성된 패널
 */
export function panel(title, children = [], { action, className = 'panel' } = {}) {
  const heading = element('div', { className: 'panel-heading' }, [element('h2', { text: title })])
  if (action) heading.append(action)

  return element('section', { className }, [heading, ...children])
}

/*
 * [코드 리뷰]
 * - 기능: 제목·(선택) 동작 영역·본문을 가진 공통 패널 마크업을 만든다.
 * [초보자 핵심 개념]
 * 1) 컴포넌트 함수: 같은 모양의 UI 를 함수로 만들어 재사용한다.
 * 2) 시맨틱 마크업: section·h2 로 구조를 나타내 화면낭독기가 이해하게 한다.
 */
