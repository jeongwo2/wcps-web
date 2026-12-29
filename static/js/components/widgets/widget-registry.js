/**
 * @fileName widget-registry.js
 * @description data-widget이 지정된 컨트롤만 보강하고 DOM 제거·페이지 종료 시 위젯을 해제한다.
 * @dependencies date-picker.js, select-box.js, rich-editor.js
 */
const factories = {
  /**
   * @description 날짜 입력 위젯 모듈을 지연 로드해 대상 컨트롤에 연결한다.
   * @사용처 factories.date-picker 호출부.
   */
  'date-picker': async (node) => (await import('../form/date-picker.js')).mountDatePicker(node),
  /**
   * @description 검색형 선택 위젯 모듈을 지연 로드해 대상 컨트롤에 연결한다.
   * @사용처 factories.select-box 호출부.
   */
  'select-box': async (node) => (await import('../form/select-box.js')).mountSelectBox(node),
  /**
   * @description 본문 편집기 모듈을 지연 로드해 대상 컨트롤에 연결한다.
   * @사용처 factories.rich-editor 호출부.
   */
  'rich-editor': async (node) => (await import('../form/rich-editor.js')).mountRichEditor(node),
}

/** data-widget 지정 컨트롤만 보강한다. 화면에서 직접 만든 위젯의 수명은 해당 화면이 관리한다. */
export function initializeWidgets(root, { signal } = {}) {
  const widgets = new Map()
  let disposed = false
  /**
   * @description 현재 DOM 또는 조회 조건을 다시 확인해 화면·위젯 상태를 갱신한다.
   * @사용처 같은 파일의 initializeWidgets().
   */
  const refresh = () => {
    for (const [node, widget] of widgets) {
      if (!root.contains(node)) { widgets.delete(node); widget?.dispose() }
    }
    for (const node of root.querySelectorAll('[data-widget]')) {
      const factory = factories[node.dataset.widget]
      if (!factory || widgets.has(node)) continue
      widgets.set(node, null)
      void factory(node).then((widget) => {
        if (disposed || signal?.aborted || !widgets.has(node)) widget.dispose()
        else widgets.set(node, widget)
      }).catch(() => {
        // 보강 실패로 기본 입력 컨트롤까지 사용할 수 없게 만들지 않고 상태만 기록한다.
        if (!disposed && root.contains(node)) node.dataset.widgetError = 'true'
      })
    }
  }
  const observer = new MutationObserver(refresh)
  /**
   * @description 현재 화면·위젯의 요청, 이벤트 또는 인스턴스를 정리한다.
   * @사용처 같은 파일의 initializeWidgets().
   */
  const dispose = () => {
    if (disposed) return
    disposed = true
    observer.disconnect()
    for (const widget of widgets.values()) widget?.dispose()
    widgets.clear()
    signal?.removeEventListener('abort', dispose)
  }
  if (signal?.aborted) { dispose(); return dispose }
  observer.observe(root, { childList: true, subtree: true })
  signal?.addEventListener('abort', dispose, { once: true })
  refresh()
  return dispose
}

/*
 * [코드 리뷰]
 * - 기능: HTML 의 data-widget 속성(date-picker·select-box·rich-editor)이 있는 요소를 위젯으로 보강하고, 화면 종료·요소 제거 시 해제한다.
 * - 데이터 흐름: initializeWidgets(root) → data-widget 탐색 → factories 호출 → Map 에 보관
 *   → MutationObserver 가 DOM 변화 시 refresh → 종료 시 일괄 dispose.
 * - 개선점: 위젯 종류를 늘릴 때는 factories 에 추가하고 같은 mount/dispose 계약을 지킨다.
 *   위젯 생성이 실패하면 data-widget-error 만 표시하고 기본 입력은 유지한다.
 * [초보자 핵심 개념]
 * 1) 선언적 위젯: HTML 에 이름만 적으면 JS 가 찾아서 기능을 붙인다.
 * 2) MutationObserver: DOM 이 바뀔 때마다 알려 주는 브라우저 기능. 나중에 추가된 요소도 위젯으로 만든다.
 */
