/**
 * @fileName dom.js
 * @description 화면에서 사용할 DOM 요소를 안전한 텍스트 기반으로 생성한다.
 * @see 공통 UI 컴포넌트 및 업무 화면
 * @중요기능 태그·속성·자식 조립, 텍스트 출력
 * @dependencies 없음
 * @연계API 없음
 * @history 2026.11.14 DOM 출력 주석 정리
 */
/**
 * @name element
 * @param {string} tag - 생성할 HTML 태그
 * @param {Object} [options] - 클래스, 텍스트와 속성
 * @param {Node[]} [children] - 추가할 자식 노드
 * @returns {HTMLElement} 생성한 요소
 */
export function element(tag, { className, text, attrs = {} } = {}, children = []) {
  const node = document.createElement(tag)
  if (className) node.className = className
  // [경고] 텍스트는 HTML로 해석하지 않아 입력값이 마크업으로 실행되지 않는다.
  if (text !== undefined) node.textContent = text
  // 생략한 ID를 "undefined"로 직렬화하면 여러 입력의 ID와 레이블 연결이 충돌한다.
  // aria-*의 false는 의미가 있으므로 null/undefined만 생략한다.
  Object.entries(attrs).forEach(([name, value]) => {
    if (value !== undefined && value !== null) node.setAttribute(name, String(value))
  })
  node.append(...children)
  return node
}

/*
 * [코드 리뷰]
 * - 기능: document.createElement 로 요소를 만들고 클래스·텍스트·속성·자식을 한 번에 붙인다.
 * - 데이터 흐름: element(tag, 옵션, 자식들) → 노드 생성 → textContent/속성 설정 → append → 호출한 화면이 DOM 에 삽입.
 * - 개선점: 이벤트 연결은 button.js 등 별도 모듈이 맡는다. 이 함수에 on* 속성을 넣지 않는다(XSS·해제 누락 방지).
 * [초보자 핵심 개념]
 * 1) textContent vs innerHTML: textContent 는 문자를 그대로 보여주고, innerHTML 은 태그로 해석해 XSS 위험이 있다. 이 프로젝트는 textContent 만 쓴다.
 * 2) 전개 연산자(...children): 배열의 원소를 append 의 인자로 하나씩 펼쳐 넘긴다.
 */
