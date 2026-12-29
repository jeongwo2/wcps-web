/**
 * @fileName search-actions.js
 * @description 조회 패널(.search-actions)의 초기화·조회 버튼 표준을 공통으로 적용한다.
 *  - 초기화: 보조 버튼(button-secondary), type="button" (폼 제출 방지)
 *  - 조회/검색: 주요 버튼(솔리드 브랜드 톤, button-secondary 제거), 클릭 후 요청이 끝날 때까지 aria-busy="true"로 중복 클릭 방지
 * @see css/components/common.css(.search-actions 표준), core/request-activity.js
 * @dependencies ../core/request-activity.js
 * @history 2026.12.24 신규 - 화면별 중복 구현 없이 전 화면 공통 적용
 */
import { pendingRequests, onRequestsIdle } from '../../core/request-activity.js'

const ACTIONS_SELECTOR = '.search-actions'
const RESET_TEXT = /^\s*(초기화|리셋)\s*$/
const SEARCH_TEXT = /^\s*(조회|검색)\s*$/
// 요청이 없는(미리보기·클라이언트 필터) 조회는 이 시간 뒤 바로 해제한다.
const NO_REQUEST_RELEASE_MS = 300
// 서버 응답 지연·오류로 해제 신호가 오지 않아도 버튼이 영구 잠기지 않게 하는 상한.
const MAX_BUSY_MS = 15000

/** @description 버튼 한 개에 역할별 표준 type·클래스를 적용한다. @사용처 enhance(). */
function standardize(control) {
  const text = control.textContent || ''
  if (RESET_TEXT.test(text)) {
    if (control.type !== 'button') control.type = 'button'
    control.classList.add('button-secondary')
  } else if (SEARCH_TEXT.test(text)) {
    control.classList.remove('button-secondary')
    control.dataset.searchAction = 'search'
  }
}

/** @description 컨테이너 안의 버튼을 표준화한다. @사용처 installSearchActions(). */
function enhance(root) {
  const scopes = root.matches?.(ACTIONS_SELECTOR) ? [root] : [...(root.querySelectorAll?.(ACTIONS_SELECTOR) ?? [])]
  scopes.forEach((scope) => scope.querySelectorAll('button').forEach(standardize))
}

/** @description 조회 버튼을 busy 상태로 두고, 요청 종료 또는 상한 시간에 해제한다. @사용처 click 위임 핸들러. */
function holdBusy(control) {
  control.setAttribute('aria-busy', 'true')
  let released = false
  let stopIdle = () => {}
  let noRequestTimer = 0
  let maxTimer = 0
  const release = () => {
    if (released) return
    released = true
    control.removeAttribute('aria-busy')
    stopIdle()
    clearTimeout(noRequestTimer)
    clearTimeout(maxTimer)
  }
  stopIdle = onRequestsIdle(release)
  noRequestTimer = setTimeout(() => { if (pendingRequests() === 0) release() }, NO_REQUEST_RELEASE_MS)
  maxTimer = setTimeout(release, MAX_BUSY_MS)
}

/**
 * @description 문서 전체에 조회 패널 표준을 설치한다(클릭 위임 + 추가되는 DOM 표준화).
 * @param {{ signal?: AbortSignal }} [options] 화면 종료 신호
 * @사용처 core/page-start.js startPage().
 */
export function installSearchActions({ signal } = {}) {
  enhance(document)
  const observer = new MutationObserver((records) => {
    records.forEach((record) => record.addedNodes.forEach((node) => { if (node.nodeType === 1) enhance(node) }))
  })
  observer.observe(document.body, { childList: true, subtree: true })
  // capture 단계에서 먼저 받아, busy 중 재클릭·Enter 재제출을 화면 핸들러보다 앞서 차단한다.
  document.addEventListener('click', (event) => {
    const control = event.target?.closest?.(`${ACTIONS_SELECTOR} button[data-search-action="search"]`) ?? null
    if (!control) return
    if (control.getAttribute('aria-busy') === 'true') {
      event.preventDefault()
      event.stopImmediatePropagation()
      return
    }
    holdBusy(control)
  }, { capture: true, signal })
  signal?.addEventListener('abort', () => observer.disconnect(), { once: true })
}
