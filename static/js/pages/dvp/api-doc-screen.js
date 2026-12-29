/**
 * @fileName api-doc-screen.js
 * @description API 명세(DVP_API_DOC) 조회 전용 화면. 왼쪽 API 목록, 오른쪽 상세(요청·응답·오류코드·권한/연관).
 * @see docs/03_Screen_Design/developer/DVP_API_DOC_ApiSpec.md
 * @중요기능 조건·드리프트 조회, 주소 상태 복원, 복사, 호출 예시·오류코드 사전·Swagger 팝업, 단축키
 * @dependencies features/developer/api-doc-service.js, ./spec-kit.js
 * @연계API api-doc-service.js 참고
 * @history 2026.12.28 신규 작성 (공통 개발자 화면에서 분리)
 */
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { panel } from '../../components/ui/panel.js'
import { createModal } from '../../components/ui/modal.js'
import { badge, dataGrid, renderPagination } from '../../components/kit/screen-kit.js'
import { routes } from '../../config/menu-routes.js'
import { checkRouteAccess } from '../../core/auth/route-guard.js'
import { getSession } from '../../core/auth/session.js'
import { catalogFor } from '../../features/developer/developer-service.js'
import {
  API_PAGE_SIZES, API_TABS, MAP_STATES, METHODS, SPEC_STATES,
  apiKey, callExample, createApiDocService, createPreviewApiDocService, readApiState, writeApiState,
} from '../../features/developer/api-doc-service.js'
import { createSpecKit } from './spec-kit.js'

const TAB_TITLES = { req: '요청', res: '응답', err: '오류코드', perm: '권한/연관' }
const DEBOUNCE_MS = 300
const SWAGGER_SKIP_KEY = 'wcps.dvp.swaggerConfirmSkipUntil'
const SKIP_DAYS = 30

/** 화면을 구성하고 조회·이벤트·타이머를 정리하는 함수를 반환한다. */
export function mount({ container, route, request, preview, href, signal: routeSignal }) {
  const lifecycle = new AbortController()
  const { signal } = lifecycle
  const service = preview ? createPreviewApiDocService(catalogFor('DVP_API_DOC')) : createApiDocService({ request })
  const session = getSession()
  const kit = createSpecKit(signal)
  const { button, toast, copy, copyButton, note, feedback } = kit
  const modal = createModal()
  let state = readApiState(window.location.search)
  let rows = []
  let selected = null
  let listRequest
  let detailRequest
  let debounceTimer

  // context path(/wcps)는 지금 주소에서 /pages/ 앞부분을 쓴다.
  const baseUrl = `${window.location.origin}${window.location.pathname.split('/pages/')[0]}`
  const currentUrl = () => `${window.location.origin}${window.location.pathname}${writeApiState(state)}`
  /** 상태를 주소에 남긴다. push 는 뒤로가기 지점을 만든다. */
  function syncUrl(push = false) {
    window.history[push ? 'pushState' : 'replaceState'](null, '', `${window.location.pathname}${writeApiState(state)}`)
  }

  // ② 조회 조건
  const select = (id, entries) => element('select', { className: 'form-control', attrs: { id } },
    [['', '전체'], ...entries].map(([value, title]) => element('option', { text: title, attrs: { value } })))
  const moduleSelect = select('api-module', [])
  const method = select('api-method', METHODS.map((value) => [value, value]))
  const spec = select('api-spec', Object.entries(SPEC_STATES))
  const map = select('api-map', Object.entries(MAP_STATES))
  const keyword = element('input', { className: 'form-control', attrs: {
    id: 'api-q', type: 'search', maxlength: '100', placeholder: 'URL · API명 · 화면ID  ( / )',
  } })
  const keywordError = element('p', { className: 'developer-page__note', attrs: { id: 'api-q-error', role: 'alert' } })
  keyword.setAttribute('aria-describedby', 'api-q-error')
  const drift = element('div', { className: 'developer-page__actions' })

  /** 상태 값을 입력칸에 옮긴다. */
  function fillControls() {
    keyword.value = state.q
    moduleSelect.value = state.module
    method.value = state.method
    spec.value = state.spec
    map.value = state.map
  }
  /** 조건을 검사해 상태로 옮기고 1페이지부터 조회한다. */
  function search(changes = {}) {
    clearTimeout(debounceTimer)
    const q = keyword.value.trim()
    keywordError.textContent = q.length === 1 ? '검색어는 2자 이상 입력해 주세요.' : ''
    if (q.length === 1) { keyword.focus(); return }
    state = { ...state, q, module: moduleSelect.value, method: method.value, spec: spec.value, map: map.value, ...changes, api: '', page: 1 }
    fillControls()
    syncUrl(true)
    void load()
  }
  const searchButton = button('조회', () => search(), 'button')
  const resetButton = button('초기화', () => {
    keyword.value = ''; moduleSelect.value = ''; method.value = ''; spec.value = ''; map.value = ''
    search()
  })
  keyword.addEventListener('keydown', (event) => { if (event.key === 'Enter') search() }, { signal })
  for (const control of [moduleSelect, method, spec, map]) {
    control.addEventListener('change', () => {
      clearTimeout(debounceTimer)
      debounceTimer = setTimeout(() => search(), DEBOUNCE_MS)
    }, { signal })
  }
  const swaggerButton = button('Swagger 열기', () => void openSwagger())
  swaggerButton.disabled = preview

  /** 모듈 선택지와 드리프트 요약. 건수는 조건과 무관한 전체 기준이며 0건은 숨긴다. */
  async function loadModules() {
    try {
      const data = await service.modules(signal)
      if (signal.aborted) return
      moduleSelect.replaceChildren(element('option', { text: '전체', attrs: { value: '' } }),
        ...data.modules.map((item) => element('option', { text: `${item.module_code} (${item.api_cnt})`, attrs: { value: item.module_code } })))
      moduleSelect.value = state.module
      drift.replaceChildren(...[
        ['권한 미매핑', data.drift.unmapped, { map: 'UNMAPPED', spec: '' }],
        ['구현 없음', data.drift.not_impl, { map: 'NOT_IMPL', spec: '' }],
        ['명세 없음', data.drift.no_spec, { spec: 'NO_SPEC', map: '' }],
        ['중지', data.drift.disabled, { map: 'DISABLED', spec: '' }],
      ].filter(([, count]) => count > 0).map(([title, count, changes]) => button(`! ${title} ${count}`, () => {
        moduleSelect.value = ''; map.value = changes.map; spec.value = changes.spec
        search()
      })))
    } catch { if (!signal.aborted) drift.replaceChildren(note('드리프트 요약을 불러오지 못했습니다.')) }
  }

  // ③ 목록
  const total = element('span', { className: 'developer-page__count', attrs: { role: 'status' } })
  const quick = element('input', { className: 'form-control', attrs: { type: 'search', 'aria-label': '현재 목록에서 찾기', placeholder: '현재 목록에서 찾기' } })
  const list = element('div', { attrs: { 'aria-live': 'polite' } })
  const paging = element('div')
  const copyList = button('목록 복사', () => void copy(
    rows.map((row) => [row.http_method, row.api_path, row.api_nm || '', row.action_code || ''].join('\t')).join('\n'),
    `${rows.length}건을 복사했습니다.`,
  ))
  quick.addEventListener('input', () => renderList(), { signal })
  const stateBadge = (row) => badge(MAP_STATES[row.map_state] || '미확인', row.map_state === 'MAPPED' || !row.map_state ? '' : 'status-LEAVE')

  function renderList() {
    copyList.disabled = !rows.length
    const word = quick.value.trim().toLowerCase()
    list.replaceChildren(dataGrid([
      { title: '메서드', render: (row) => row.http_method },
      { title: 'URL / API명', render: (row) => element('div', {}, [
        button(row.api_path, () => void choose(row), 'developer-page__title-button'),
        element('div', { className: 'muted', text: row.api_nm || '' }),
      ]) },
      { title: '행위', render: (row) => row.action_code || '-' },
      { title: '상태', render: stateBadge },
    ], rows, { caption: 'API 목록', emptyText: '조건에 맞는 API가 없습니다. 경로 변수 부분을 빼고 다시 찾아 보세요.', rowKey: apiKey, selectedKey: selected ? apiKey(selected) : undefined }))
    if (word) list.querySelectorAll('tbody tr').forEach((tr) => tr.classList.toggle('spec-doc__match', tr.textContent.toLowerCase().includes(word)))
  }
  list.addEventListener('keydown', (event) => {
    if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return
    const items = [...list.querySelectorAll('.developer-page__title-button')]
    const index = items.indexOf(document.activeElement)
    const next = index + (event.key === 'ArrowDown' ? 1 : -1)
    if (index < 0 || !rows[next]) return
    event.preventDefault()
    void choose(rows[next])
    list.querySelectorAll('.developer-page__title-button')[next]?.focus()
  }, { signal })

  async function load() {
    listRequest?.abort()
    detailRequest?.abort()
    listRequest = new AbortController()
    const current = listRequest.signal
    searchButton.disabled = true
    list.setAttribute('aria-busy', 'true')
    try {
      const data = await service.list(state, current)
      if (signal.aborted || current.aborted) return
      rows = data.list
      total.textContent = `총 ${data.total}건`
      renderPagination(paging, { page: state.page, size: state.size, totalPages: Math.max(1, Math.ceil(data.total / state.size)) },
        (page) => { state = { ...state, page, api: '' }; syncUrl(true); void load() },
        (size) => { state = { ...state, size, page: 1, api: '' }; syncUrl(true); void load() },
        signal, { pageSizes: API_PAGE_SIZES })
      const target = rows.find((row) => apiKey(row) === state.api) || rows[0]
      if (target) await choose(target)
      else { selected = null; renderList(); detail.replaceChildren(note('왼쪽 목록에서 API를 고르면 상세가 표시됩니다.')) }
    } catch {
      if (signal.aborted || current.aborted) return
      rows = []; selected = null
      renderList()
      total.textContent = ''
      paging.replaceChildren()
      list.replaceChildren(note('명세 서버에 연결하지 못했습니다. 환경과 개발자 권한을 확인해 주세요.'), button('재시도', () => void load()))
      detail.replaceChildren()
    } finally {
      if (!signal.aborted && !current.aborted) { searchButton.disabled = false; list.setAttribute('aria-busy', 'false') }
    }
  }

  // ④⑤ 상세
  const detail = element('div', { className: 'developer-page__detail', attrs: { 'aria-live': 'polite' } })

  /** 선택한 API 의 상세를 읽는다. 이전 상세 요청은 취소한다. */
  async function choose(row) {
    detailRequest?.abort()
    detailRequest = new AbortController()
    const current = detailRequest.signal
    selected = row
    state = { ...state, api: apiKey(row) }
    syncUrl()
    renderList()
    detail.replaceChildren(note('상세를 불러오는 중입니다.'))
    try {
      const data = await service.detail(row, current)
      if (!signal.aborted && !current.aborted) renderDetail(data)
    } catch {
      if (!signal.aborted && !current.aborted) detail.replaceChildren(note('API가 삭제되었거나 다른 환경에만 있습니다. 목록에서 다시 선택해 주세요.'))
    }
  }

  /** 접근 가능한 개발자 화면으로 가는 링크. */
  function screenLink(code, title, query) {
    const target = routes.find((entry) => entry.code === code)
    return target && checkRouteAccess(target, session, { preview }).allowed
      ? element('a', { className: 'developer-page__link', text: title, attrs: { href: href(`${target.path}${query}`) } }) : null
  }
  /** 권한 미매핑·구현 없음·중지 경고. */
  function warnings(api, data) {
    const messages = {
      UNMAPPED: '권한표에 없는 API입니다. 호출하면 403이 납니다.',
      NOT_IMPL: '권한표에는 있지만 이 환경 서버에서 찾지 못했습니다.',
      DISABLED: '사용중지된 API입니다.',
    }
    if (!messages[api.map_state]) return []
    const requestText = [api.http_method, api.api_path, `추정 행위: ${api.action_code || '-'}`, `화면ID: ${data.prog?.prog_code || '-'}`].join(' / ')
    return [element('p', { className: 'notice', text: `${messages[api.map_state]} ${data.suggested_action || ''}`.trim() }),
      ...(api.map_state === 'UNMAPPED' ? [copyButton('요청 내용 복사', requestText)] : [])]
  }
  const fieldTable = (values, title, caption) => (values?.length
    ? dataGrid([{ title, render: (value) => element('code', { text: value }) }], values, { caption })
    : note('명세가 없습니다.'))

  function renderTab(target, data) {
    const api = data.route
    if (state.tab === 'req') {
      target.replaceChildren(note('서버가 읽은 입력 선언입니다. 필드별 필수·길이·설명과 예시는 아직 제공되지 않습니다.'),
        fieldTable(data.request?.fields, '입력 선언', '요청 입력'))
    } else if (state.tab === 'res') {
      target.replaceChildren(note('응답 래퍼 ApiResponse { code, message, data }. 필드 표와 예시는 아직 제공되지 않습니다.'),
        fieldTable(data.response?.fields, '반환 타입', '응답 형식'))
    } else if (state.tab === 'err') {
      const dictionary = button('공통 오류코드 사전', () => openErrors())
      dictionary.disabled = preview
      target.replaceChildren(note('API별 오류코드 목록은 아직 제공되지 않습니다. 공통 사전에서 확인해 주세요.'), dictionary)
    } else {
      const code = data.prog?.prog_code
      target.replaceChildren(element('dl', { className: 'spec-doc__meta' }, [
        element('dt', { text: '소속 화면' }), element('dd', {}, [element('code', { text: code || '-' }), data.prog?.prog_nm || '',
          ...(code ? [copyButton('화면ID 복사', code), screenLink('DVP_FUNC_DOC', '기능·화면 명세 →', `?q=${encodeURIComponent(code)}&screen=${encodeURIComponent(code)}`)].filter(Boolean) : [])]),
        element('dt', { text: '요구 행위' }), element('dd', { text: api.action_code || '-' }),
        element('dt', { text: '처리기' }), element('dd', { text: data.openapi ? `${data.openapi.tag}.${data.openapi.operation_id}` : '-' }),
      ]), ...[screenLink('DVP_DB_DOC', 'DB 명세 →', ''), screenLink('DVP_STD_INQ', '데이터 사전 →', '')].filter(Boolean))
    }
  }

  function renderDetail(data) {
    const api = data.route
    const tabList = element('div', { className: 'developer-page__actions', attrs: { role: 'group', 'aria-label': '상세 탭' } })
    const tabBody = element('div', { className: 'spec-doc__tab' })
    /** 탭 선택 표시를 갱신하고 내용을 다시 그린다. */
    function openTab(tab) {
      state = { ...state, tab }
      syncUrl()
      tabList.replaceChildren(...API_TABS.map((name) => actionButton(TAB_TITLES[name], () => openTab(name),
        { signal, className: state.tab === name ? 'button' : 'button button-secondary', attrs: { 'aria-pressed': String(state.tab === name), 'data-tab': name } })))
      renderTab(tabBody, data)
    }
    const example = button('호출 예시', () => openExample(api))
    detail.replaceChildren(
      element('h3', {}, [`${api.http_method} `, element('code', { text: api.api_path })]),
      element('p', {}, [`${api.api_nm || ''} `, badge(SPEC_STATES[api.spec_status_code] || '-'), ' ', stateBadge(api)]),
      element('div', { className: 'developer-page__actions' }, [copyButton('URL 복사', api.api_path), example]),
      ...warnings(api, data),
      tabList, tabBody,
    )
    openTab(state.tab)
  }

  // ⑦⑧⑨ 팝업
  function openExample(api) {
    const code = element('pre')
    let kind = 'curl'
    const tabs = element('div', { className: 'developer-page__actions', attrs: { role: 'group', 'aria-label': '예시 종류' } })
    /** 선택한 종류의 예시를 보여 준다. */
    function show(next) {
      kind = next
      code.textContent = callExample(kind, api, baseUrl)
      tabs.replaceChildren(...[['curl', 'cURL'], ['request', '화면 JS']].map(([value, title]) => actionButton(title, () => show(value),
        { signal, className: value === kind ? 'button' : 'button button-secondary', attrs: { 'aria-pressed': String(value === kind) } })))
    }
    show(kind)
    modal.open(`호출 예시 - ${api.http_method} ${api.api_path}`, element('div', { className: 'spec-doc__tab' }, [
      tabs, code, note('토큰·쿠키 값과 운영 주소는 넣지 않습니다. 경로 변수와 본문은 직접 채워 주세요.'),
      button('복사', () => void copy(code.textContent), 'button'),
    ]))
  }
  function openErrors() {
    const input = element('input', { className: 'form-control', attrs: { type: 'search', maxlength: '100', 'aria-label': '오류코드·문구 검색', placeholder: '오류코드 또는 문구' } })
    const result = element('div', { attrs: { 'aria-live': 'polite' } })
    let errorRequest
    /** 오류코드를 조회해 표로 보여 준다. */
    async function find() {
      errorRequest?.abort()
      errorRequest = new AbortController()
      const current = errorRequest.signal
      result.replaceChildren(note('불러오는 중입니다.'))
      try {
        const data = await service.errorCodes(input.value.trim(), current)
        if (signal.aborted || current.aborted) return
        result.replaceChildren(note(`총 ${data.total}건${data.total > data.list.length ? ` (앞 ${data.list.length}건 표시)` : ''}`), dataGrid([
          { title: '오류코드', render: (row) => copyButton(row.code, row.code) },
          { title: 'HTTP', render: (row) => String(row.http_status) },
          { title: '사용자 문구', render: (row) => row.message },
        ], data.list, { caption: '공통 오류코드', emptyText: '조건에 맞는 오류코드가 없습니다.' }))
      } catch { if (!signal.aborted && !current.aborted) result.replaceChildren(note('오류코드를 조회하지 못했습니다.')) }
    }
    input.addEventListener('keydown', (event) => { if (event.key === 'Enter') void find() }, { signal })
    modal.open('공통 오류코드 사전', element('div', {}, [element('div', { className: 'developer-page__actions' }, [input, button('조회', () => void find())]), result]))
    void find()
  }
  /** 같은 출처의 Swagger 만 새 창으로 연다. 안내를 생략하기로 한 기간에는 바로 연다. */
  async function openSwagger() {
    swaggerButton.disabled = true
    try {
      const info = await service.swagger(signal)
      if (signal.aborted) return
      const url = info?.enabled && info.url ? new URL(info.url, window.location.origin) : null
      if (!url || url.origin !== window.location.origin) { toast('이 환경에서는 Swagger가 꺼져 있습니다.', true); return }
      const openWindow = () => window.open(url.href, '_blank', 'noopener,noreferrer')
      if (Number(window.localStorage.getItem(SWAGGER_SKIP_KEY)) > Date.now()) { openWindow(); return }
      const skip = element('input', { attrs: { type: 'checkbox' } })
      modal.open('Swagger 열기', element('div', {}, [
        element('p', {}, [`환경 ${info.env_code} · 주소 `, element('code', { text: url.pathname })]),
        note(info.try_it_out ? 'Try it out 호출 결과는 개발 DB에 실제로 저장됩니다.' : '검증 환경은 읽기 전용으로 사용해 주세요.'),
        element('label', {}, [skip, ` 다음부터 이 안내를 보지 않기 (이 브라우저, ${SKIP_DAYS}일)`]),
        element('div', { className: 'developer-page__actions' }, [button('새 창으로 열기', () => {
          if (skip.checked) window.localStorage.setItem(SWAGGER_SKIP_KEY, String(Date.now() + SKIP_DAYS * 86400000))
          openWindow()
          modal.close()
        }, 'button')]),
      ]))
    } catch { if (!signal.aborted) toast('Swagger 연결 정보를 확인하지 못했습니다.', true) }
    finally { if (!signal.aborted) swaggerButton.disabled = false }
  }
  function openHelp() {
    modal.open('API 명세 도움말', element('div', {}, [
      element('p', { text: '이 환경 서버의 API 목록과 권한 매핑 상태를 확인하는 조회 전용 화면입니다.' }),
      element('ol', {}, ['조건을 넣고 [조회]를 누릅니다. 드리프트 요약을 누르면 문제 API만 봅니다.', '목록에서 API를 선택합니다.', '요청·응답·오류코드·권한 탭을 확인합니다.',
        '[URL 복사]·[호출 예시]로 가져갑니다.'].map((text) => element('li', { text }))),
      element('p', { text: '단축키: / 검색창 · Alt+1~4 탭 · 위/아래 행 이동 · ? 도움말 · Esc 닫기' }),
    ]))
  }

  document.addEventListener('keydown', (event) => {
    if (modal.element.open || event.ctrlKey || event.metaKey) return
    if (event.altKey && /^[1-4]$/.test(event.key)) {
      event.preventDefault()
      detail.querySelector(`[data-tab="${API_TABS[Number(event.key) - 1]}"]`)?.click()
      return
    }
    if (event.target.closest?.('input, textarea, select, [contenteditable]')) return
    if (event.key === '/') { event.preventDefault(); keyword.focus() }
    else if (event.key === '?') openHelp()
  }, { signal })
  window.addEventListener('popstate', () => {
    state = readApiState(window.location.search)
    fillControls()
    void load()
  }, { signal })

  const filter = (label, control) => element('div', {}, [element('label', { text: label, attrs: { for: control.id } }), control])
  container.append(element('div', { className: 'portal-page developer-page spec-doc api-doc' }, [
    kit.header(route, { onCopyLink: () => void copy(currentUrl()), onHelp: openHelp }),
    ...(preview ? [note('미리보기 모드입니다. 저장소 참고 목록만 보여 주며 명세 내용은 만들지 않습니다.')] : []),
    feedback.node,
    panel('조회 조건', [element('div', { className: 'developer-page__filters' }, [
      filter('모듈', moduleSelect), filter('Method', method), filter('명세 상태', spec), filter('매핑 상태', map), filter('검색어', keyword), element('div', { className: 'search-actions' }, [resetButton, searchButton]),
    ]), keywordError, element('div', { className: 'developer-page__actions' }, [drift, swaggerButton])]),
    element('div', { className: 'spec-doc__split' }, [
      panel('API 목록', [total, element('div', { className: 'developer-page__actions' }, [quick, copyList]), list, paging]),
      panel('API 상세', [detail]),
    ]),
    note('조회 전용 화면입니다. 경로·권한 변경은 프로그램 API 관리(AMM_PROG_MGT)에서 합니다.'),
    modal.element,
  ]))

  if (state.module) moduleSelect.append(element('option', { text: state.module, attrs: { value: state.module } }))
  fillControls()
  // 환경 표시와 요약은 목록 조회와 무관하므로 실패해도 화면을 막지 않는다.
  void service.env(signal).then((env) => {
    if (!signal.aborted && env?.env_code) kit.envBadge(env)
  }).catch(() => {}).finally(() => {
    if (signal.aborted) return
    void loadModules()
    void load()
  })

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
 * - 기능: 설계서의 ②조건 ③목록 ④⑤상세 ⑦⑧팝업을 구성한다. 저장 기능은 없다.
 * - 데이터 흐름: 주소 쿼리 → 모듈·목록 → 선택 API 상세 → 탭 표시 → 주소 갱신.
 * - 개선점: TODO:[개선안] 서버가 필드 표·예시·API별 오류코드·동기화를 제공하면 탭에 추가한다.
 * [초보자 핵심 개념]
 * 1) 드리프트: 권한표와 실제 서버 API 가 서로 어긋난 상태.
 * 2) noopener: 새 창이 원래 화면을 조작하지 못하게 연결을 끊는다.
 */
