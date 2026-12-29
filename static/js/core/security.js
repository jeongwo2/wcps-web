/**
 * @fileName security.js
 * @description 편집 본문과 공통 레이아웃의 허용 범위를 구분해 DOM 조각으로 정제한다.
 * @dependencies ../../vendor/dompurify/dompurify.min.js
 */
import DOMPurify from '../../vendor/dompurify/dompurify.min.js'

/** 본문에 필요한 태그·속성만 허용하고, 호출자가 문자열로 재해석할 필요 없는 DOM 조각을 반환한다. */
export function sanitizeRichText(html) {
  return DOMPurify.sanitize(String(html ?? ''), {
    RETURN_DOM_FRAGMENT: true,
    ALLOWED_TAGS: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'ul', 'ol', 'li', 'blockquote', 'h2', 'h3', 'h4', 'pre', 'code', 'a', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'span'],
    ALLOWED_ATTR: ['href', 'title', 'colspan', 'rowspan'],
    ALLOW_DATA_ATTR: false,
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'template', 'form', 'svg', 'math'],
  })
}

/** 공통 조각의 DOM 연결용 ID·data 속성은 유지하고 스크립트·인라인 스타일은 제거한다. */
export function sanitizeLayout(html) {
  return DOMPurify.sanitize(String(html), {
    RETURN_DOM_FRAGMENT: true, USE_PROFILES: { html: true },
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'base', 'link', 'template'],
    FORBID_ATTR: ['srcdoc', 'style'],
  })
}

/*
 * [코드 리뷰]
 * - 기능: HTML 을 DOM 으로 바꾸기 전에 DOMPurify 로 위험한 태그·속성을 제거한다. 본문용과 레이아웃용 두 규칙이 있다.
 * - 데이터 흐름: 문자열 HTML → DOMPurify.sanitize → DocumentFragment → 호출자가 append.
 * - 개선점: 허용 태그를 늘릴 때는 XSS 점검(ZAP) 대상으로 보고한다. 문자열이 아닌 DOM 조각을 돌려주는 점을 유지한다.
 * [초보자 핵심 개념]
 * 1) XSS: 입력된 <script> 등이 화면에서 실행되는 공격. 허용 목록(화이트리스트)에 있는 태그만 남겨 막는다.
 * 2) DocumentFragment: 화면에 붙이기 전의 임시 DOM 묶음. 문자열로 다시 바꾸지 않아 변조 틈이 줄어든다.
 */
