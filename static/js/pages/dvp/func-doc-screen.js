/**
 * @fileName func-doc-screen.js
 * @description 기능·화면 명세(DVP_FUNC_DOC) 조회 전용 화면. 왼쪽 목록, 오른쪽 상세(업무 규칙·연관 API·연관 DB).
 * @see docs/03_Screen_Design/developer/DVP_FUNC_DOC_FunctionScreenSpec.md
 * @중요기능 조건 조회, 주소 상태 복원, 복사, 소스 위치·추적표·도움말 팝업, 단축키
 * @dependencies features/developer/func-doc-service.js, components/kit/screen-kit.js, components/ui/modal.js
 * @연계API func-doc-service.js 참고
 * @history 2026.12.28 신규 작성 (공통 개발자 화면에서 분리)
 */
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { createSpecKit } from './spec-kit.js'
import { panel } from '../../components/ui/panel.js'
import { createModal } from '../../components/ui/modal.js'
import { badge, dataGrid, renderPagination } from '../../components/kit/screen-kit.js'
import { downloadBlob } from '../../components/widgets/download.js'
import { routes } from '../../config/menu-routes.js'
import { checkRouteAccess } from '../../core/auth/route-guard.js'
import { getSession } from '../../core/auth/session.js'
import {
  PAGE_SIZES, TABS, createFuncDocService, createPreviewFuncDocService, parseRules, readState, writeState,
} from '../../features/developer/func-doc-service.js'

const STATUS = { CONFIRMED: ['✔ 확정', ''], DRAFT: ['! 작성중', 'status-LEAVE'], NONE: ['○ 미작성', ''] }
const TAB_TITLES = { rule: '업무 규칙', api: '연관 API', db: '연관 DB' }
const DEBOUNCE_MS = 300

/** 화면을 구성하고 조회·이벤트·타이머를 정리하는 함수를 반환한다. */
export function mount({ container, route, request, preview, href, signal: routeSignal }) {
  const lifecycle = new AbortController()
  const { signal } = lifecycle
  const service = preview ? createPreviewFuncDocService(routes) : createFuncDocService({ request })
  const session = getSession()
  let state = readState(window.location.search)
  let rows = []
  let selected = null
  let listRequest
  let detailRequest
  let debounceTimer
  let envCode = ''

  const kit = createSpecKit(signal)
  const { button, toast, copy, copyButton, note, feedback } = kit
  const modal = createModal()

  const currentUrl = (hash = '') => `${window.location.origin}${window.location.pathname}${writeState(state)}${hash}`
  /** 상태를 주소에 남긴다. push 는 뒤로가기 지점을 만든다. */
  function syncUrl(push = false) {
    window.history[push ? 'pushState' : 'replaceState'](null, '', `${window.location.pathname}${writeState(state)}${window.location.hash}`)
  }

  // ② 조회 조건
  const keyword = element('input', { className: 'form-control', attrs: {
    id: 'func-q', type: 'search', maxlength: '100', placeholder: '화면ID · 화면명 · URL  ( / )',
  } })
  const biz = element('select', { className: 'form-control', attrs: { id: 'func-biz' } })
  const inactive = element('input', { attrs: { id: 'func-inactive', type: 'checkbox' } })
  const bizValues = new Set()
  /** 서버 집계 API 가 없어, 조회된 행의 업무구분을 선택지에 누적한다. */
  function renderBiz() {
    if (state.biz) bizValues.add(state.biz)
    biz.replaceChildren(element('option', { text: '전체', attrs: { value: '' } }),
      ...[...bizValues].sort().map((value) => element('option', { text: value, attrs: { value } })))
    biz.value = state.biz
  }
  /** 조건을 상태로 옮기고 1페이지부터 조회한다. */
  function search() {
    clearTimeout(debounceTimer)
    state = { ...state, q: keyword.value.trim(), biz: biz.value, inactive: inactive.checked, page: 1 }
    syncUrl(true)
    void load()
  }
  const searchButton = button('조회', search, 'button')
  const resetButton = button('초기화', () => {
    keyword.value = ''; biz.value = ''; inactive.checked = false
    search()
  })
  keyword.addEventListener('keydown', (event) => { if (event.key === 'Enter') search() }, { signal })
  for (const control of [biz, inactive]) {
    control.addEventListener('change', () => {
      clearTimeout(debounceTimer)
      debounceTimer = setTimeout(search, DEBOUNCE_MS)
    }, { signal })
  }

  // ③ 목록
  const total = element('span', { className: 'developer-page__count', attrs: { role: 'status' } })
  const quick = element('input', { className: 'form-control', attrs: { id: 'func-quick', type: 'search', 'aria-label': '목록 안 빠른 찾기', placeholder: '목록 안 빠른 찾기' } })
  const list = element('div', { attrs: { 'aria-live': 'polite' } })
  const paging = element('div')
  const exportButton = button('엑셀(추적표)', () => openExport())
  exportButton.disabled = preview
  if (preview) exportButton.title = '미리보기에서는 내려받을 수 없습니다.'
  quick.addEventListener('input', () => renderList(), { signal })

  function renderList() {
    const word = quick.value.trim().toLowerCase()
    list.replaceChildren(dataGrid([
      { title: '화면ID / 화면명', render: (row) => element('div', {}, [
        button(row.screen_id, () => void select(row, true), 'developer-page__title-button'),
        element('div', { className: 'muted', text: row.screen_nm || '' }),
      ]) },
      { title: '상태', render: (row) => badge(...(STATUS[row.spec_status_code] || STATUS.NONE)) },
    ], rows, { caption: '기능·화면 명세 목록', emptyText: '조건에 맞는 화면이 없습니다.', rowKey: (row) => row.screen_id, selectedKey: selected?.screen_id }))
    if (!word) return
    list.querySelectorAll('tbody tr').forEach((tr) => tr.classList.toggle('spec-doc__match', tr.textContent.toLowerCase().includes(word)))
  }
  /** 위·아래 방향키로 행을 옮긴다. */
  list.addEventListener('keydown', (event) => {
    if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return
    const items = [...list.querySelectorAll('.developer-page__title-button')]
    const index = items.indexOf(document.activeElement)
    const next = index + (event.key === 'ArrowDown' ? 1 : -1)
    if (index < 0 || !rows[next]) return
    event.preventDefault()
    void select(rows[next], true).then(() => list.querySelectorAll('.developer-page__title-button')[next]?.focus())
  }, { signal })

  async function load() {
    listRequest?.abort()
    listRequest = new AbortController()
    const current = listRequest.signal
    searchButton.disabled = true
    list.setAttribute('aria-busy', 'true')
    try {
      const data = await service.list(state, current)
      if (signal.aborted || current.aborted) return
      rows = data.list
      rows.forEach((row) => row.biz_mod && bizValues.add(row.biz_mod))
      renderBiz()
      const counts = Object.entries(STATUS).map(([code, [label]]) => [label, rows.filter((row) => row.spec_status_code === code).length])
        .filter(([, count]) => count).map(([label, count]) => `${label} ${count}`).join(' / ')
      total.textContent = `총 ${data.total}건${counts ? ` (이 쪽: ${counts})` : ''}`
      renderPagination(paging, { page: state.page, size: state.size, totalPages: Math.max(1, Math.ceil(data.total / state.size)) },
        (page) => { state = { ...state, page }; syncUrl(true); void load() },
        (size) => { state = { ...state, size, page: 1 }; syncUrl(true); void load() },
        signal, { pageSizes: PAGE_SIZES })
      const target = rows.find((row) => row.screen_id === state.screen) || rows[0]
      if (target) await select(target, false)
      else { selected = null; renderList(); detail.replaceChildren(note('선택할 화면이 없습니다.')) }
    } catch {
      if (signal.aborted || current.aborted) return
      rows = []; selected = null
      total.textContent = ''
      paging.replaceChildren()
      list.replaceChildren(note('목록을 불러오지 못했습니다. 개발자 권한과 환경을 확인한 뒤 다시 조회해 주세요.'))
      detail.replaceChildren()
    } finally {
      if (!signal.aborted && !current.aborted) { searchButton.disabled = false; list.setAttribute('aria-busy', 'false') }
    }
  }

  // ④~⑦ 상세
  const detail = element('div', { className: 'developer-page__detail', attrs: { 'aria-live': 'polite' } })

  /** 선택 화면의 상세를 읽는다. 이전 상세 요청은 취소한다. */
  async function select(row, byUser) {
    detailRequest?.abort()
    detailRequest = new AbortController()
    const current = detailRequest.signal
    selected = row
    state = { ...state, screen: row.screen_id }
    if (byUser) window.history.replaceState(null, '', `${window.location.pathname}${writeState(state)}`)
    else syncUrl()
    renderList()
    detail.replaceChildren(note('상세를 불러오는 중입니다.'))
    try {
      const data = await service.detail(row.prog_id, current)
      if (signal.aborted || current.aborted) return
      renderDetail(data, current)
    } catch {
      if (!signal.aborted && !current.aborted) detail.replaceChildren(note('상세를 불러오지 못했습니다. 목록에서 다시 선택해 주세요.'))
    }
  }

  /** 화면 경로가 등록된 내부 화면일 때만 새 창 링크를 만든다. */
  function openLink(url) {
    if (envCode !== 'DEV' && envCode !== 'STG') return null
    try {
      return element('a', { className: 'button button-secondary', text: `화면 열기(${envCode})`,
        attrs: { href: href(url), target: '_blank', rel: 'noopener noreferrer' } })
    } catch { return null }
  }
  /** 접근 가능한 개발자 화면으로 가는 링크. */
  function screenLink(code, title, query = '') {
    const target = routes.find((entry) => entry.code === code)
    return target && checkRouteAccess(target, session, { preview }).allowed
      ? element('a', { className: 'developer-page__link', text: title, attrs: { href: href(`${target.path}${query}`) } }) : null
  }
  const field = (label, value, ...actions) => [
    element('dt', { text: label }),
    element('dd', {}, [element('code', { text: value || '-' }), ...actions.filter(Boolean)]),
  ]

  function renderDetail(data, current) {
    const header = data.header
    const paths = data.source_path ? [data.source_path] : []
    const tabList = element('div', { className: 'developer-page__actions', attrs: { role: 'group', 'aria-label': '상세 탭' } })
    const tabBody = element('div', { className: 'spec-doc__tab' })
    const cache = {}
    const counts = { rule: parseRules(data.biz_rule_md).filter((item) => !item.heading).length }
    /** 탭 버튼의 선택 표시와 건수를 갱신한다. */
    function renderTabs() {
      tabList.replaceChildren(...TABS.map((tab) => actionButton(
        counts[tab] === undefined ? TAB_TITLES[tab] : `${TAB_TITLES[tab]} ${counts[tab]}`, () => void openTab(tab),
        { signal, className: state.tab === tab ? 'button' : 'button button-secondary', attrs: { 'aria-pressed': String(state.tab === tab), 'data-tab': tab } },
      )), copyButton('이 탭 링크 복사', currentUrl()))
    }
    /** 연관 API·DB 는 처음 열 때만 조회한다. */
    async function openTab(tab) {
      state = { ...state, tab }
      syncUrl()
      renderTabs()
      if (tab === 'rule') { renderRules(tabBody, data.biz_rule_md); return }
      tabBody.replaceChildren(note('불러오는 중입니다.'))
      try {
        cache[tab] ??= await (tab === 'api' ? service.apis(header.prog_id, current) : service.tables(header.prog_id, current))
        if (signal.aborted || current.aborted || state.tab !== tab) return
        counts[tab] = cache[tab].length
        renderTabs()
        if (tab === 'api') renderApis(tabBody, cache.api)
        else renderTables(tabBody, cache.db)
      } catch {
        if (!signal.aborted && !current.aborted && state.tab === tab) tabBody.replaceChildren(note('불러오지 못했습니다. 탭을 다시 선택해 주세요.'))
      }
    }
    detail.replaceChildren(
      element('h3', {}, [element('code', { text: header.screen_id }), ` ${header.screen_nm || ''} `,
        badge(...(STATUS[header.spec_status_code] || STATUS.NONE)), ' ', copyButton('복사', header.screen_id)]),
      ...(header.spec_status_code === 'DRAFT' ? [element('p', { className: 'notice', text: '작성중(변경될 수 있음)' })] : []),
      ...(header.spec_status_code === 'NONE' ? [note('명세가 아직 없습니다.')] : []),
      ...(data.summary ? [element('p', { text: data.summary })] : []),
      element('dl', { className: 'spec-doc__meta' }, [
        ...field('업무구분', header.biz_mod),
        ...field('최종수정', header.updated_at ? header.updated_at.replace('T', ' ').slice(0, 16) : ''),
        ...field('화면 URL', header.screen_url, header.screen_url && copyButton('복사', header.screen_url), header.screen_url && openLink(header.screen_url)),
        ...field('Git 경로', data.source_path, data.source_path && copyButton('소스 위치 복사', data.source_path),
          paths.length ? button(`소스 위치 전체 ${paths.length}`, () => void openSources(header), 'button button-secondary') : null),
      ]),
      tabList, tabBody,
    )
    void openTab(state.tab)
  }

  function renderRules(target, markdown) {
    const rules = parseRules(markdown)
    if (!rules.length) { target.replaceChildren(note('등록된 업무 규칙이 없습니다.')); return }
    target.replaceChildren(...rules.map((rule) => (rule.heading
      ? element('h4', { text: rule.text })
      : element('p', { className: 'spec-doc__rule', attrs: { id: `rule-${rule.number}` } }, [
        element('span', { text: `규칙 ${rule.number}. ${rule.text}` }),
        button('복사', () => void copy(currentUrl(`#rule-${rule.number}`)), 'button button-secondary'),
      ]))))
    const anchor = /^#rule-\d+$/.test(window.location.hash) ? target.querySelector(window.location.hash) : null
    anchor?.scrollIntoView({ block: 'nearest' })
  }
  function renderApis(target, apis) {
    const lines = apis.map((api) => `${api.http_method} ${api.api_path}`)
    target.replaceChildren(
      element('div', { className: 'developer-page__actions' }, [apis.length ? copyButton('API 목록 복사', lines.join('\n')) : null, screenLink('DVP_API_DOC', 'API 명세 화면 →', apis[0] ? `?q=${encodeURIComponent(apis[0].api_path)}` : '')].filter(Boolean)),
      dataGrid([
        { title: '메서드', render: (row) => row.http_method },
        { title: '경로 패턴', render: (row) => element('code', { text: row.api_path }) },
        { title: '요구 행위', render: (row) => row.action_code || '-' },
        { title: '감사', render: (row) => row.audit_yn || '-' },
        { title: '처리', render: (row) => copyButton('복사', `${row.http_method} ${row.api_path}`) },
      ], apis, { caption: '연관 API', emptyText: '연결된 API 가 없습니다.' }))
  }
  function renderTables(target, tables) {
    const names = tables.map((table) => table.table_nm)
    target.replaceChildren(
      note('테이블 연결은 수동 등록 정보입니다.'),
      element('div', { className: 'developer-page__actions' }, [names.length ? copyButton('테이블명 복사', names.join(', ')) : null, screenLink('DVP_DB_DOC', 'DB 명세 화면 →')].filter(Boolean)),
      dataGrid([
        { title: '물리명', render: (row) => element('code', { text: row.table_nm }) },
        { title: '처리', render: (row) => copyButton('복사', row.table_nm) },
      ], tables, { caption: '연관 DB 테이블', emptyText: '연결된 테이블이 없습니다.' }))
  }

  // ⑧⑨ 팝업
  async function openSources(header) {
    try {
      const paths = await service.sources(header.prog_id, signal)
      if (signal.aborted) return
      modal.open(`소스 위치 전체 ${header.screen_id}`, element('div', {}, [
        note('저장소 안의 상대 경로입니다. 다운로드 주소가 아닙니다.'),
        dataGrid([
          { title: '저장소 안 경로', render: (path) => element('code', { text: path }) },
          { title: '처리', render: (path) => copyButton('복사', path) },
        ], paths, { caption: '소스 위치', emptyText: '등록된 소스 위치가 없습니다.' }),
        element('div', { className: 'developer-page__actions' }, [copyButton('전체 경로 복사', paths.join('\n'))]),
      ]))
    } catch { if (!signal.aborted) toast('소스 위치를 불러오지 못했습니다.', true) }
  }
  function openExport() {
    const includeNone = element('input', { attrs: { type: 'checkbox', checked: '' } })
    const download = button('내려받기', async () => {
      download.disabled = true
      try {
        const file = await service.exportFile(state, includeNone.checked, signal)
        if (signal.aborted) return
        downloadBlob(file, 'function-trace.xlsx')
        modal.close()
        toast('추적표를 내려받았습니다.')
      } catch { if (!signal.aborted) { modal.close(); toast('추적표를 내려받지 못했습니다. 조건을 좁혀 다시 시도해 주세요.', true) } }
    }, 'button')
    modal.open('요구사항 추적표 내려받기', element('div', {}, [
      note(`검색어: ${state.q || '없음'} · 업무구분: ${state.biz || '전체'} · 사용중지 ${state.inactive ? '포함' : '제외'}`),
      element('label', {}, [includeNone, ' 미작성 화면 포함']),
      note('최대 10,000건까지 내려받습니다.'),
      element('div', { className: 'developer-page__actions' }, [download]),
    ]))
  }
  function openHelp() {
    modal.open('기능·화면 명세 도움말', element('div', {}, [
      element('p', { text: '화면별 업무 규칙, 연관 API·테이블, 소스 위치를 찾는 조회 전용 화면입니다.' }),
      element('ol', {}, ['조건을 넣고 [조회]를 누릅니다.', '왼쪽 목록에서 화면을 선택합니다.', '업무 규칙·연관 API·연관 DB 탭을 확인합니다.',
        '[복사]로 경로와 규칙 링크를 가져갑니다.', '[링크 복사]로 지금 보는 상태를 공유합니다.'].map((text) => element('li', { text }))),
      element('p', { text: '단축키: / 검색창 · Alt+1~3 탭 · 위/아래 행 이동 · ? 도움말 · Esc 닫기' }),
    ]))
  }

  document.addEventListener('keydown', (event) => {
    if (modal.element.open || event.ctrlKey || event.metaKey) return
    if (event.altKey && /^[1-3]$/.test(event.key)) {
      event.preventDefault()
      detail.querySelector(`[data-tab="${TABS[Number(event.key) - 1]}"]`)?.click()
      return
    }
    if (event.target.closest?.('input, textarea, select, [contenteditable]')) return
    if (event.key === '/') { event.preventDefault(); keyword.focus() }
    else if (event.key === '?') openHelp()
  }, { signal })
  window.addEventListener('popstate', () => {
    state = readState(window.location.search)
    keyword.value = state.q; inactive.checked = state.inactive
    renderBiz()
    void load()
  }, { signal })

  const filter = (label, control) => element('div', {}, [element('label', { text: label, attrs: { for: control.id } }), control])
  container.append(element('div', { className: 'portal-page developer-page spec-doc func-doc' }, [
    kit.header(route, { onCopyLink: () => void copy(currentUrl()), onHelp: openHelp }),
    ...(preview ? [note('미리보기 모드입니다. 등록된 화면 정의만 보여 주며 명세 내용은 만들지 않습니다.')] : []),
    feedback.node,
    panel('조회 조건', [element('div', { className: 'developer-page__filters' }, [
      filter('업무구분', biz), filter('검색어', keyword),
      element('label', {}, [inactive, ' 사용중지 포함']), element('div', { className: 'search-actions' }, [resetButton, searchButton]),
    ])]),
    element('div', { className: 'spec-doc__split' }, [
      panel('명세 목록', [total, element('div', { className: 'developer-page__actions' }, [quick, exportButton]), list, paging]),
      panel('명세 상세', [detail]),
    ]),
    element('p', { className: 'developer-page__note', text: '조회 전용 화면입니다. 데이터 기준은 개발·검증 환경이며 운영 데이터가 아닙니다.' }),
    modal.element,
  ]))

  keyword.value = state.q
  inactive.checked = state.inactive
  renderBiz()
  // 환경 표시는 목록 조회와 무관하므로 실패해도 화면을 막지 않는다.
  void service.env(signal).then((env) => {
    if (signal.aborted || !env?.env_code) return
    envCode = env.env_code
    kit.envBadge(env)
  }).catch(() => {}).finally(() => { if (!signal.aborted) void load() })

  function dispose() {
    lifecycle.abort()
    listRequest?.abort()
    detailRequest?.abort()
    clearTimeout(debounceTimer)
  }
  routeSignal?.addEventListener('abort', dispose, { once: true })
  return () => { routeSignal?.removeEventListener('abort', dispose); dispose() }
}

/*
 * [코드 리뷰]
 * - 기능: 설계서의 ②조건 ③목록 ④상세 ⑤~⑦탭 ⑧⑨팝업을 한 화면에 구성한다. 저장 기능은 없다.
 * - 데이터 흐름: 주소 쿼리 → 목록 → 선택 행 상세 → 탭을 열 때 API·테이블 조회 → 주소 갱신.
 * - 개선점: TODO:[개선안] 서버가 제공하지 않는 요구사항ID·포털·상태 필터·API 명세 ID 는 API 확장 후 추가한다.
 * [초보자 핵심 개념]
 * 1) textContent: 규칙 본문을 HTML 로 해석하지 않아 스크립트가 실행되지 않는다.
 * 2) history.replaceState: 새로 읽지 않고 주소만 바꿔 공유·새로고침 때 같은 상태를 복원한다.
 */
