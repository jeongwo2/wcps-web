/**
 * @fileName tabs.js
 * @description jQuery UI의 탭 키보드 탐색과 수명주기를 ES Module로 제공한다.
 * @dependencies ../common/dom.js
 * @history 2026.11.18 공통 탭 컴포넌트 추가
 */
import { element } from '../../common/dom.js'

let sequence = 0

/**
 * 동일 문서에 여러 탭을 생성해도 ID가 겹치지 않으며, 화면 종료 시 위젯을 해제한다.
 * 업무 데이터 조회·권한 판단은 호출자의 onSelect에서 처리한다.
 * @param {Object} options - 접근성 이름, 탭 이름 목록, 최초 탭 인덱스, 선택 콜백과 취소 신호
 * @returns {Object} 탭 요소와 정리 함수
 */
export function createTabs({ label, items, onSelect, beforeSelect, signal, initialIndex = 0 }) {
  const prefix = `wcps-tabs-${++sequence}`
  const panels = items.map((_, index) =>
    element('section', { attrs: { id: `${prefix}-${index}` } }),
  )
  const list = element(
    'ul',
    { className: 'user-group-tabs', attrs: { 'aria-label': label } },
    items.map((title, index) =>
      element('li', {}, [
        element('a', {
          className: 'button button-secondary',
          text: title,
          attrs: { href: `#${prefix}-${index}` },
        }),
      ]),
    ),
  )
  const root = element('div', { className: 'wcps-tabs' }, [list, ...panels])
  let widget
  let disposed = false
  /**
   * @description 현재 탭 인덱스의 패널을 확인하고 탭 선택 콜백에 전달한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  const select = (index) => {
    if (!disposed && !signal?.aborted && panels[index]) onSelect(index, panels[index])
  }
  /**
   * @description 탭 위젯이 준비되기 전 클릭의 기본 동작을 막는다.
   * @사용처 같은 파일의 createTabs(), 이벤트·목록 콜백, dispose()에서 참조.
   */
  const guardClick = (event) => {
    if (!widget) event.preventDefault()
  }
  root.addEventListener('click', guardClick)
  root.setAttribute('aria-busy', 'true')
  // 브라우저 전용 vendor는 mount 시점에만 로드해 Node의 모듈 분석도 지원한다.
  import('./jquery-ui-tabs.js')
    .then(({ default: jquery }) => {
      if (disposed || signal?.aborted) return
      widget = jquery(root)
      widget
        .off('.wcpsTabs')
        .on('tabsactivate.wcpsTabs', (event) => {
          if (event.target === root) select(widget.tabs('option', 'active'))
        })
      widget.tabs({
        active: initialIndex,
        collapsible: false,
        beforeActivate: () => !beforeSelect || beforeSelect(),
      })
      root.removeAttribute('aria-busy')
      root.removeEventListener('click', guardClick)
      select(initialIndex)
    })
    .catch(() => {
      if (disposed || signal?.aborted) return
      root.removeAttribute('aria-busy')
      root.append(
        element('p', {
          text: '탭 화면을 불러오지 못했습니다. 새로고침해 주세요.',
          attrs: { role: 'alert' },
        }),
      )
    })

  /**
   * @description 현재 화면·위젯의 요청, 이벤트 또는 인스턴스를 정리한다.
   * @사용처 같은 파일의 createTabs().
   */
  function dispose() {
    if (disposed) return
    disposed = true
    signal?.removeEventListener('abort', dispose)
    root.removeEventListener('click', guardClick)
    root.removeAttribute('aria-busy')
    widget?.off('.wcpsTabs')
    if (widget) widget.tabs('destroy')
  }

  signal?.addEventListener('abort', dispose, { once: true })
  if (signal?.aborted) dispose()
  /** 코드에서 탭을 바꾼다(키보드·클릭과 같은 onSelect 흐름). 위젯 준비 전이면 최초 탭만 바꾼다. */
  function activate(index) {
    if (widget) widget.tabs('option', 'active', index)
    else initialIndex = index
  }
  return { element: root, dispose, activate }
}

/*
 * [코드 리뷰]
 * - 기능: 탭 목록·패널을 만들고 jQuery UI 탭으로 키보드 탐색을 제공한다. 탭을 고르면 onSelect(index, 패널)을 호출한다.
 * - 데이터 흐름: createTabs → 마크업 생성 → (비동기) jQuery UI 로드 → 위젯 초기화 → select(0). 로드 전 클릭은 막는다.
 * - 개선점: jQuery UI 는 레거시다. 교체할 때 이 파일의 createTabs 만 바꾸면 화면 코드는 그대로 둘 수 있다.
 * [초보자 핵심 개념]
 * 1) 지연 초기화: 라이브러리 로딩이 끝나기 전에 사용자가 누를 수 있어 가드(guardClick)로 먼저 막는다.
 * 2) 이벤트 네임스페이스(.wcpsTabs): 우리 이벤트만 골라 해제하려고 이름표를 붙인다.
 */
