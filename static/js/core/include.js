/**
 * @fileName include.js
 * @description 동일 출처의 공통 HTML 조각과 화면 양식을 정제해 가져오고 레이아웃 조립 완료를 알린다.
 * @dependencies ./security.js
 */
import { sanitizeLayout } from './security.js'

const layoutContracts = {
  header: {
    tag: 'HEADER',
    root: 'header.app-header',
    slots: {
      brand: 'a.brand', title: 'span.app-title', 'menu-toggle': 'button.sidebar-toggle',
      tools: 'div.header-tools', 'area-toggle': 'button.area-toggle', status: 'span.session-status',
      login: 'a.button', logout: 'button.button',
    },
  },
  sidebar: {
    tag: 'ASIDE',
    root: 'aside.app-sidebar#app-sidebar',
    slots: {
      navigation: 'nav[aria-label="주 메뉴"]', home: 'a.menu-home-link',
      'dashboard-list': 'ul.menu-list', dashboard: 'a.menu-link',
      audience: 'h2.menu-audience-title', 'menu-groups': 'div',
    },
  },
  footer: { tag: 'FOOTER', root: 'footer.app-footer', slots: { title: 'span' } },
}

/**
 * @description 공통 레이아웃 준비 완료 이벤트를 발행해 후속 초기화에 알린다.
 * @사용처 core/page-start.js에서 가져와 사용.
 */
export function announceLayoutReady(root) {
  document.dispatchEvent(new CustomEvent('layout:ready', { detail: { root } }))
}

/**
 * 헤더·사이드바·푸터만 병렬로 가져와 정제하고 공통 레이아웃 구조를 확인한다.
 * @param {Object} options - 배포 컨텍스트와 문서 종료 시 취소할 signal
 * @returns {Promise<Object>} layout.js에서 조립할 header·sidebar·footer 요소
 */
export async function loadLayoutFragments({ basePath, signal }) {
  const base = new URL(basePath, window.location.origin)
  if (base.origin !== window.location.origin) throw new TypeError('공통 레이아웃은 같은 출처에서만 불러올 수 있습니다.')
  const entries = await Promise.all(Object.entries(layoutContracts).map(async ([name, contract]) => {
    const url = new URL(`pages/_layout/${name}.html`, base)
    const response = await fetch(url, { signal, credentials: 'same-origin', redirect: 'error', headers: { Accept: 'text/html' } })
    if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) throw new Error('공통 레이아웃을 불러오지 못했습니다.')
    const fragment = sanitizeLayout(await response.text())
    const node = fragment.firstElementChild
    const invalidSlot = Object.entries(contract.slots).some(([slot, selector]) => {
      const matches = node?.querySelectorAll(`[data-layout-slot="${slot}"]`)
      return matches?.length !== 1 || !matches[0].matches(selector)
    })
    if (node?.tagName !== contract.tag || !node.matches(contract.root) ||
      fragment.childElementCount !== 1 || invalidSlot) {
      throw new Error('공통 레이아웃 구조가 올바르지 않습니다.')
    }
    return [name, node]
  }))
  return Object.fromEntries(entries)
}

/**
 * 권한별 사용자 화면의 고정 양식만 읽는다. 외부 입력으로 HTML 경로를 받지 않는다.
 * @param {Object} options - 배포 컨텍스트와 화면 종료 시 취소할 signal
 * @returns {Promise<DocumentFragment>} 정제된 양식 원본; 화면은 복제해서 사용한다.
 */
export async function loadScreenFragment({ basePath, signal }) {
  const response = await fetch(new URL('pages/amm/_partials/map-usr.html', new URL(basePath, window.location.origin)), {
    signal, credentials: 'same-origin', redirect: 'error', headers: { Accept: 'text/html' },
  })
  if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) throw new Error('화면 양식을 불러오지 못했습니다.')
  return sanitizeLayout(await response.text())
}

/*
 * [코드 리뷰]
 * - 기능: 헤더·사이드바·푸터 HTML 조각을 가져와 정제하고, 필요한 구조(슬롯)가 맞는지 검증한 뒤 레이아웃 조립에 넘긴다.
 * - 데이터 흐름: fetch(pages/_layout/*.html) → sanitizeLayout → layoutContracts 로 구조 검사 → { header, sidebar, footer }.
 * - 개선점: 조각 HTML 을 고치면 layoutContracts(선택자 목록)도 함께 바꿔야 한다. 어긋나면 화면이 "준비하지 못했습니다"로 멈춘다.
 * [초보자 핵심 개념]
 * 1) Promise.all: 여러 요청을 동시에 보내고 모두 끝나면 결과를 한꺼번에 받는다(순차 요청보다 빠르다).
 * 2) 계약(contract) 검증: 외부에서 읽은 조각이 약속한 모양인지 확인하고 아니면 사용하지 않는다.
 */
