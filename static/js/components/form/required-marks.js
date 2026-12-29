/**
 * @fileName required-marks.js
 * @description 라벨·제목·표 머리글에 글자로 쓴 필수 입력 표시(*)를 빨강으로 통일한다.
 * @see core/page-start.js startPage()
 * @중요기능 1) "* 이름", "이름 *", "(* 필수입력)" 의 * 를 <abbr class="required-mark"> 로 감싼다  2) 나중에 그려지는 화면도 MutationObserver 로 처리
 * @dependencies 없음 (색은 css/components/common.css 의 .required-mark)
 * @연계API 없음
 * @history 2026.12.25 필수 입력 * 표시 빨강 통일(화면마다 글자로 써 둔 * 를 한곳에서 처리) 신규 작성
 */

/** * 가 표시로 쓰인 자리: 글자 시작, 공백, 여는 괄호 바로 뒤이면서 뒤가 끝·공백·닫는 괄호·콜론인 경우. 마스킹(이*정)은 제외된다. */
const MARK_PATTERN = /(^|[\s(])\*(?=$|[\s):])/g
const LABEL_SELECTOR = 'label, legend, th, h3, h4, dt, .form-field-label, .required-note, .employee-required-note'
const MARK_CLASS = 'required-mark'

/** @description 글자 노드 하나를 [앞 글자][빨간 *][뒤 글자] 로 나눈다. @사용처 enhance(). */
function wrapMarks(textNode) {
  const text = textNode.nodeValue
  const parts = []
  let last = 0
  for (const match of text.matchAll(MARK_PATTERN)) {
    const start = match.index + match[1].length
    parts.push(document.createTextNode(text.slice(last, start)))
    const mark = document.createElement('abbr') // span 대신 abbr: 화면별 "span:last-child" 규칙에 걸리지 않고, 접근성 title 도 줄 수 있다.
    mark.title = '필수 입력'
    mark.className = MARK_CLASS
    mark.textContent = '*' // 데이터가 아닌 고정 문자라 textContent 사용(XSS 무관)
    parts.push(mark)
    last = start + 1
  }
  if (!parts.length) return
  parts.push(document.createTextNode(text.slice(last)))
  textNode.replaceWith(...parts)
}

/** @description 컨테이너 안의 라벨류 요소를 찾아 * 를 감싼다. @사용처 installRequiredMarks(). */
function enhance(root) {
  const scopes = root.matches?.(LABEL_SELECTOR) ? [root] : [...(root.querySelectorAll?.(LABEL_SELECTOR) ?? [])]
  scopes.forEach((scope) => {
    const walker = document.createTreeWalker(scope, globalThis.NodeFilter.SHOW_TEXT)
    const targets = []
    while (walker.nextNode()) {
      const node = walker.currentNode
      if (node.parentElement?.classList.contains(MARK_CLASS) || !node.nodeValue.includes('*')) continue
      targets.push(node)
    }
    targets.forEach(wrapMarks)
  })
}

/**
 * @name installRequiredMarks
 * @param {{signal?: AbortSignal}} [options] - 화면 종료 신호(종료되면 관찰을 멈춘다)
 * @사용처 core/page-start.js startPage().
 */
export function installRequiredMarks({ signal } = {}) {
  enhance(document)
  const observer = new MutationObserver((records) => {
    records.forEach((record) => record.addedNodes.forEach((node) => { if (node.nodeType === 1) enhance(node) }))
  })
  observer.observe(document.body, { childList: true, subtree: true })
  signal?.addEventListener('abort', () => observer.disconnect(), { once: true })
}

/*
 * [코드 리뷰]
 * - 기능: 화면 JS 가 라벨 글자에 직접 쓴 * 를 빨강 span 으로 바꿔, 개별 화면 수정 없이 한곳에서 색을 통일한다.
 * - 데이터 흐름: startPage → installRequiredMarks → 현재 DOM 처리 + 이후 추가되는 노드 처리 → 글자 노드 분할.
 * - 개선점: TODO:[개선안] 새 화면은 formField 의 is-required 클래스(CSS ::after)를 쓰면 이 보정이 필요 없다. 라벨이 아닌 요소의 * 는 대상이 아니다.
 * [초보자 핵심 개념]
 * 1) MutationObserver: DOM 에 노드가 추가되는 것을 감시하는 브라우저 기능. 화면이 나중에 그려져도 처리할 수 있다.
 * 2) 글자 노드(Text node): 태그 사이의 글자 한 덩어리. 색을 주려면 태그(abbr)로 감싸야 한다.
 */
