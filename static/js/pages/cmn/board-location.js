/** 주소에 공유 가능한 목록 조건과 상세 식별자만 저장한다. */
export function boardLocation(defaults) {
  const read = () => {
    const query = new URLSearchParams(window.location.search)
    return Object.fromEntries(Object.entries(defaults).map(([key, fallback]) => {
      const value = query.get(key)
      if (typeof fallback === 'boolean') return [key, value === null ? fallback : value === 'true']
      if (typeof fallback === 'number') {
        const number = Number(value)
        return [key, Number.isSafeInteger(number) && number > 0 ? number : fallback]
      }
      return [key, value ?? fallback]
    }))
  }
  const write = (state, push = false) => {
    const url = new URL(window.location.href)
    for (const [key, fallback] of Object.entries(defaults)) {
      const value = state[key]
      if (value === null || value === undefined || value === fallback || value === '') url.searchParams.delete(key)
      else url.searchParams.set(key, String(value))
    }
    if (url.href !== window.location.href) {
      window.history[push ? 'pushState' : 'replaceState'](window.history.state, '', url)
    }
  }
  return { read, write }
}

/** 선택된 탭만 Tab 순서에 두고, 방향키와 Home/End를 지원한다. */
export function selectBoardTab(tablist, selected) {
  for (const tab of tablist.querySelectorAll('[role="tab"]')) {
    const active = tab === selected
    tab.setAttribute('aria-selected', String(active))
    tab.tabIndex = active ? 0 : -1
  }
}

export function bindBoardTabs(tablist, signal) {
  tablist.addEventListener('keydown', (event) => {
    const tabs = [...tablist.querySelectorAll('[role="tab"]:enabled')]
    const index = tabs.indexOf(event.target)
    if (index < 0) return
    const offsets = { ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowRight: (index + 1) % tabs.length, Home: 0, End: tabs.length - 1 }
    if (!Object.hasOwn(offsets, event.key)) return
    event.preventDefault()
    const tab = tabs[offsets[event.key]]
    tab.focus()
    tab.click()
  }, { signal })
}
