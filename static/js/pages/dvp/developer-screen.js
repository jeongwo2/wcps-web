/**
 * @fileName developer-screen.js
 * @description 개발 홈·작업·명세 카탈로그·표준 신청 초안·로컬 모의 검증 화면을 구성한다.
 * @사용처 DVP 메뉴. 운영 연계가 없는 PR·빌드·표준 승인 결과를 임의로 생성하지 않는다.
 */
import { element } from '../../common/dom.js'
import { todayKey } from '../../common/date.js'
import { actionButton } from '../../components/form/button.js'
import { panel } from '../../components/ui/panel.js'
import { createFeedback, dataGrid } from '../../components/kit/screen-kit.js'
import { createModal } from '../../components/ui/modal.js'
import { downloadBlob } from '../../components/widgets/download.js'
import { routes, developerScreens } from '../../config/menu-routes.js'
import { resolveDeveloperView } from '../../features/developer/developer-views.js'
import { checkRouteAccess } from '../../core/auth/route-guard.js'
import { getSession } from '../../core/auth/session.js'
import { createPortalService, NOT_CONNECTED } from '../../features/portal/portal-service.js'
import { catalogFor, searchCatalog, createDeveloperCatalogService, createDeveloperWorkService, toWorkRows, countDue } from '../../features/developer/developer-service.js'
import { mountStandards } from './standard-screen.js'

const descriptions = {
  DVP_HOME: '오늘 챙길 개발 업무와 자주 찾는 명세를 한곳에서 확인하세요.',
  DVP_MY_TASK: '담당 개발 작업·결함·PR 검토·표준 보완 업무를 기한과 상태로 확인하세요.',
  DVP_DEV_SCHEDULE: '개발 일정 화면은 삭제되었습니다.',
  DVP_FUNC_DOC: '화면 코드·명칭으로 구현 화면과 정의서 위치를 찾아보세요.',
  DVP_API_DOC: '현재 저장소의 API 적용 예제와 계약 문서 위치를 확인하세요.',
  DVP_DB_DOC: '테이블 정의와 컬럼·제약조건의 기준 소스를 찾아보세요.',
  DVP_IF_DOC: '송수신·동기화·실패 처리 기준을 확인할 문서를 안내합니다.',
  DVP_STD_INQ: '표준 용어·단어·도메인·코드를 검색하고 용어의 사용처를 확인하세요.',
  DVP_STD_REQ: '표준 신청 내역·검토 의견을 확인하고 등록 신청 또는 보완 후 재신청하세요.',
  DVP_STD_REVIEW: '업무 정의·검토 의견을 확인할 업무 담당자 공간입니다.',
  DVP_UI_KIT: '공통 모듈의 소스 위치와 적용 방법을 찾아보세요.',
  DVP_GUIDE: '로컬 실행부터 소스 구조·검증 명령까지 빠르게 확인하세요.',
  DVP_DEV_LOG: '개발·검증 환경의 추적 ID로 확인할 정보를 정리합니다.',
  DVP_MOCK_TEST: '외부 요청 없이 브라우저 안에서 정상·지연·오류 응답 표시를 검증합니다.',
}

/** DVP 라우트별 화면을 구성하고 조회·이벤트·타이머의 생명주기를 정리한다. */
export function mount(context) {
  const { container, route, preview, request, href, navigate } = context
  const session = getSession()
  /** 화면 코드의 진입 권한을 확인한다. */
  const canOpen = (targetCode) => {
    const target = routes.find((entry) => entry.code === targetCode)
    return Boolean(target) && checkRouteAccess(target, session, { preview }).allowed
  }
  const view = resolveDeveloperView(route.code, window.location.search, canOpen)
  if (view.redirect) {
    navigate(view.redirect, { replace: true })
    return () => {}
  }
  const lifecycle = new AbortController()
  const signal = lifecycle.signal
  // 탭을 고르면 그 탭의 화면 코드로 내용을 그린다. 제목은 대표 화면(route)을 유지한다.
  const code = view.code
  let disposed = false
  let timer
  let cleanup
  const service = createPortalService({ preview, request, signal })
  const catalogService = createDeveloperCatalogService({ request, signal })
  const workService = createDeveloperWorkService({ request, signal })
  const feedback = element('p', { className: 'developer-page__feedback', attrs: { role: 'status', 'aria-live': 'polite' } })
  /** 업무 화면의 버튼에 공통 수명과 스타일을 연결한다. */
  const button = (title, action, className = 'button button-secondary') => actionButton(title, action, { signal, className })
  /** 접근이 허용된 DVP 화면으로 이동하는 링크를 만든다. */
  function link(targetCode, title) {
    const target = routes.find((entry) => entry.code === targetCode)
    return target && checkRouteAccess(target, session, { preview }).allowed
      ? element('a', { className: 'developer-page__link', text: title || target.title, attrs: { href: href(target.path), 'data-router-link': '' } }) : null
  }
  /** 안내 문구를 상태 영역으로 표시한다. */
  const note = (text) => element('p', { className: 'developer-page__note', text })
  const content = element('div', { className: 'developer-page__content' })
  container.append(element('div', { className: 'portal-page developer-page' }, [
    element('header', { className: `developer-page__heading${code === 'DVP_HOME' ? ' developer-page__heading--home' : ''}` }, [
      element('div', {}, [element('p', { className: 'developer-page__eyebrow', text: '기업형 통합 포털 · 개발자' }),
        element('h1', { text: route.code === 'DVP_HOME' ? '개발자 홈' : route.title, attrs: { tabindex: '-1' } }), element('p', { className: 'page-description', text: descriptions[code] || '' })]),
      element('code', { className: 'developer-page__code', text: code }),
    ]),
    ...(preview ? [note('미리보기 모드입니다. 개인 일정은 예시 데이터이며 실제 프로젝트·PR·빌드 정보가 아닙니다.')] : []),
    ...(view.tabs.length > 1 ? [element('nav', { className: 'developer-page__actions', attrs: { 'aria-label': `${route.title} 탭` } },
      view.tabs.map((tab) => element('a', { className: tab.code === code ? 'button' : 'button button-secondary', text: tab.title,
        attrs: { href: href(tab.path), ...(tab.code === code ? { 'aria-current': 'page' } : {}) } })))] : []),
    feedback, content,
  ]))

  /** 저장소 내 경로·명령을 복사하며 클립보드 접근 실패를 안내한다. */
  async function copy(text) {
    try { await window.navigator.clipboard.writeText(text); if (!disposed) feedback.textContent = '복사했습니다.' }
    catch { if (!disposed) feedback.textContent = '자동 복사를 사용할 수 없습니다. 표시된 내용을 선택해 복사해 주세요.' }
  }
  /** 검색 가능한 명세·가이드 목록과 선택한 자료의 상세 내용을 표시한다. */
  function mountCatalog() {
    let rows = catalogFor(code)
    const search = element('input', { className: 'form-control', attrs: { id: 'dvp-keyword', type: 'search', maxlength: '100', placeholder: '명칭, 화면 코드, 테이블명, 소스 경로 검색' } })
    const category = element('select', { className: 'form-control', attrs: { id: 'dvp-category' } }, [
      element('option', { text: '전체 분류', attrs: { value: '' } }),
      ...[...new Set(rows.map((row) => row.category))].map((value) => element('option', { text: value, attrs: { value } })),
    ])
    const count = element('span', { className: 'developer-page__count', attrs: { role: 'status' } })
    const list = element('div')
    const detail = element('div', { className: 'developer-page__detail', attrs: { 'aria-live': 'polite' } }, [note('목록에서 자료를 선택하면 내용과 소스 위치를 확인할 수 있습니다.')])
    let selected
    /** 선택 항목을 읽기 전용 상세 패널에 안전한 텍스트로 표시한다. */
    async function select(row) {
      selected = row.id
      detail.replaceChildren(element('h3', { text: row.title, attrs: { tabindex: '-1' } }), element('code', { text: row.id }),
        note(row.description), element('h4', { text: '저장소 내 위치' }), element('pre', { text: row.source }),
        button('소스 위치 복사', () => void copy(row.source)),
        element('h4', { text: '사용 방법·확인 사항' }), element('pre', { text: row.detail || row.description }))
      render()
      detail.querySelector('h3')?.focus()
      if (code === 'DVP_DB_DOC' && row.live) {
        const tableName = row.id
        try {
          const table = await catalogService.table(tableName)
          if (!disposed && selected === tableName) detail.append(element('h4', { text: '컬럼·키·인덱스' }), element('pre', { text: JSON.stringify(table, null, 2) }))
        } catch { if (!disposed && selected === tableName) detail.append(note('테이블 상세를 불러오지 못했습니다. 목록 항목을 다시 선택해 주세요.')) }
      }
      if (row.docId) {
        try {
          const doc = await catalogService.doc(row.docId)
          if (!disposed && selected === row.id) detail.append(element('h4', { text: '등록 문서 본문' }), element('pre', { text: doc.content || '등록된 본문이 없습니다.' }))
        } catch { if (!disposed && selected === row.id) detail.append(note('문서 본문을 불러오지 못했습니다. 다시 선택해 주세요.')) }
      }
    }
    /** 입력한 검색어·분류와 선택 상태를 목록에 반영한다. */
    function render() {
      const filtered = searchCatalog(rows, search.value, category.value)
      count.textContent = `${filtered.length}건 / 전체 ${rows.length}건`
      list.replaceChildren(dataGrid([
        { title: '코드', render: (row) => row.id },
        { title: '자료명', render: (row) => button(row.title, () => void select(row), 'developer-page__title-button') },
        { title: '분류', render: (row) => row.category },
      ], filtered, { caption: '개발 자료 검색 결과', rowKey: (row) => row.id, selectedKey: selected }))
    }
    search.addEventListener('input', render, { signal })
    category.addEventListener('change', render, { signal })
    const reset = button('초기화', () => { search.value = ''; category.value = ''; selected = undefined; detail.replaceChildren(note('자료를 선택해 주세요.')); render(); search.focus() })
    content.append(panel('자료 찾기', [element('div', { className: 'developer-page__filters' }, [
      element('div', {}, [element('label', { text: '검색어', attrs: { for: 'dvp-keyword' } }), search]),
      element('div', {}, [element('label', { text: '분류', attrs: { for: 'dvp-category' } }), category]),
      element('div', { className: 'search-actions' }, [reset]),
    ]), note('저장소에 있는 문서·소스의 참조 목록입니다. 최신 승인본과 상세 계약은 해당 원본을 확인하세요.')]),
    element('div', { className: 'developer-page__split' }, [panel('조회 결과', [count, list]), panel('자료 상세', [detail])]))
    render()
    if (['DVP_DB_DOC', 'DVP_IF_DOC', 'DVP_UI_KIT', 'DVP_GUIDE'].includes(code)) {
      const state = note('현재는 저장소 참고 자료를 표시합니다. 개발·검증 환경에서 서버 명세를 조회할 수 있습니다.')
      const server = button('서버 명세 조회', async () => {
        server.disabled = true
        state.textContent = '현재 환경의 서버 명세를 불러오는 중입니다.'
        try {
          const result = await catalogService.list(code)
          if (disposed) return
          rows = result
          search.value = ''; category.value = ''; selected = undefined
          category.replaceChildren(element('option', { text: '전체 분류', attrs: { value: '' } }), ...[...new Set(rows.map((row) => row.category))].map((value) => element('option', { text: value, attrs: { value } })))
          detail.replaceChildren(note('서버 명세에서 항목을 선택해 주세요.'))
          state.textContent = '현재 환경의 서버 명세입니다. 등록 문서는 첫 100건을 표시하며 서버의 개발자 권한 검증이 적용됩니다.'
          render()
        } catch { if (!disposed) state.textContent = '서버 명세를 조회하지 못했습니다. 환경 활성화·개발자 권한을 확인해 주세요. 현재 목록은 저장소 참고 자료입니다.' }
        finally { if (!disposed) server.disabled = false }
      })
      server.disabled = preview
      const actions = element('div', { className: 'developer-page__actions' }, [server])
      content.querySelector('section')?.append(state, ...(preview ? [note('미리보기에서는 서버 명세를 조회하지 않습니다.')] : []), actions)
    }
  }

  /** 저장소의 실제 공통 컴포넌트를 모의 데이터로 실행한다. 서버 데이터는 변경하지 않는다. */
  function mountUiKit() {
    const examples = [
      { id: 'GRID', title: '조회 목록', source: 'static/js/components/kit/screen-kit.js',
        code: "dataGrid([{ title: '코드', render: row => row.code }, { title: '코드명', render: row => row.name }], rows, { caption: '공통 코드 예시' })" },
      { id: 'FEEDBACK', title: '상태·오류 안내', source: 'static/js/components/kit/screen-kit.js',
        code: "const feedback = createFeedback()\nfeedback.show('저장했습니다.')\nfeedback.show('다시 시도해 주세요.', true)" },
      { id: 'MODAL', title: '확인 대화상자', source: 'static/js/components/ui/modal.js',
        code: "const modal = createModal()\nroot.append(modal.element)\nmodal.open('확인', document.createTextNode('내용'))" },
    ]
    const search = element('input', { className: 'form-control', attrs: { id: 'ui-kit-search', type: 'search', placeholder: '예제명·컴포넌트 검색' } })
    const scenario = element('select', { className: 'form-control', attrs: { id: 'ui-kit-scenario' } }, [
      ['normal', '정상'], ['empty', '빈 목록'], ['error', '오류 안내'],
    ].map(([value, title]) => element('option', { text: title, attrs: { value } })))
    const list = element('div')
    const previewBox = element('div', { attrs: { 'aria-live': 'polite' } })
    const codeBox = element('pre')
    const sourceBox = element('p', { className: 'developer-page__note' })
    const modal = createModal()
    const feedbackExample = createFeedback()
    let selected = examples[0]
    function renderPreview() {
      const mode = scenario.value
      previewBox.replaceChildren()
      feedbackExample.show()
      if (selected.id === 'GRID') {
        if (mode === 'error') feedbackExample.show('목록을 조회하지 못했습니다. 다시 조회해 주세요.', true)
        else previewBox.append(dataGrid([
          { title: '코드', render: (row) => row.code }, { title: '코드명', render: (row) => row.name },
        ], mode === 'empty' ? [] : [{ code: 'ACTIVE', name: '활성' }, { code: 'LOCKED', name: '잠금' }],
        { caption: '공통 코드 예시', emptyText: '조회된 코드가 없습니다.' }))
      } else if (selected.id === 'FEEDBACK') feedbackExample.show(mode === 'error' ? '다시 시도해 주세요.' : mode === 'empty' ? '조회된 데이터가 없습니다.' : '저장했습니다.', mode === 'error')
      else previewBox.append(button('대화상자 열기', () => modal.open('확인', element('p', { text: '공통 대화상자 예시입니다.' }))))
      codeBox.textContent = selected.code
      sourceBox.textContent = `실제 소스: ${selected.source} · 모의 응답이며 서버 검증 결과가 아닙니다.`
    }
    function renderList() {
      const keyword = search.value.trim().toLocaleLowerCase('ko-KR')
      const filtered = examples.filter((item) => `${item.title} ${item.id} ${item.source}`.toLocaleLowerCase('ko-KR').includes(keyword))
      list.replaceChildren(dataGrid([
        { title: '예제', render: (row) => button(`${row.id} · ${row.title}`, () => { selected = row; renderPreview() }) },
        { title: '소스', render: (row) => row.source },
      ], filtered, { caption: '공통 UI 예제', emptyText: '검색 결과가 없습니다.' }))
    }
    search.addEventListener('input', renderList, { signal })
    scenario.addEventListener('change', renderPreview, { signal })
    content.append(panel('공통 UI 동작 예제', [
      note('현재 WCPS의 공통 컴포넌트를 브라우저에서 실행합니다. 저장·권한·API 오류는 모의 응답입니다.'),
      element('div', { className: 'developer-page__filters' }, [
        element('div', {}, [element('label', { text: '예제 검색', attrs: { for: 'ui-kit-search' } }), search]),
        element('div', {}, [element('label', { text: '응답 상태', attrs: { for: 'ui-kit-scenario' } }), scenario]),
      ]),
      element('div', { className: 'developer-page__split' }, [panel('예제 목록', [list]), panel('미리보기', [feedbackExample.node, previewBox])]),
      panel('코드 예제', [sourceBox, codeBox, button('코드 복사', () => void copy(selected.code))]),
      modal.element,
    ]))
    renderList()
    renderPreview()
  }

  /** 개인 일정 Service를 이용해 개발 홈 요약 또는 내 할 일 목록을 조회한다. */
  function mountWork() {
    const month = element('input', { className: 'form-control', attrs: { id: 'dvp-month', type: 'month', value: todayKey().slice(0, 7), required: '' } })
    const status = element('select', { className: 'form-control', attrs: { id: 'dvp-status' } }, [
      ['open', '미완료'], ['all', '전체'], ['late', '기한 초과'], ['today', '오늘 마감'], ['done', '완료'],
    ].map(([value, title]) => element('option', { text: title, attrs: { value } })))
    const list = element('div', { attrs: { 'aria-live': 'polite' } })
    const serverSummary = element('div')
    const metrics = element('div', { className: 'developer-page__metrics' })
    let rows = []
    let home
    /** 현재 조회 월의 개인 업무를 기한과 상태 조건으로 필터링한다. */
    function render() {
      const today = todayKey()
      const due = countDue(rows, today, home)
      metrics.replaceChildren(...[
        ['오늘 마감', due.dueToday],
        ['기한 초과', due.overdue],
        ['PR 검토 대기', home?.prReviewPending ?? '미연계'], ['최근 빌드', home?.recentBuilds?.[0]?.status || (home ? '없음' : '미연계')],
      ].map(([title, value]) => element('section', { className: 'developer-page__metric' }, [element('span', { text: title }), element('strong', { text: String(value) })])))
      const scoped = rows.filter((row) => !row.date || row.date.startsWith(month.value))
      const filtered = (code === 'DVP_HOME' ? scoped.filter((row) => !row.done && row.date >= today) : scoped.filter((row) => row.kind === 'TODO').filter((row) =>
        status.value === 'all' || (status.value === 'done' ? row.done : status.value === 'late' ? !row.done && row.date && row.date < today : status.value === 'today' ? !row.done && row.date === today : !row.done)))
        .sort((a, b) => a.date.localeCompare(b.date) || String(a.time || '').localeCompare(String(b.time || '')))
      list.replaceChildren(dataGrid([
        { title: '기한', render: (row) => row.date }, { title: '업무', render: (row) => row.title },
        { title: '유형', render: (row) => ({ TASK: '개발 작업', DEFECT: '결함', PR_REVIEW: 'PR 검토', STD_SUPPLEMENT: '표준 보완' })[row.type] || (row.kind === 'TODO' ? '할 일' : '일정') },
        { title: '상태', render: (row) => row.done ? '완료' : row.date && row.date < today ? '기한 초과' : row.status === 'IN_PROGRESS' ? '진행 중' : '미완료' },
        { title: '메모', render: (row) => row.memo || '—' },
      ], code === 'DVP_HOME' ? filtered.slice(0, 5) : filtered, { caption: '조회 월의 개인 개발 업무', emptyText: '조회 월에 조건에 맞는 개인 업무가 없습니다.' }))
      if (home && code === 'DVP_HOME') serverSummary.replaceChildren(
        panel('프로젝트 주요 일정 · 앞으로 14일', [(home.upcomingMilestones || []).length ? dataGrid([
          { title: '일자', render: (row) => row.date }, { title: '프로젝트', render: (row) => row.projectName }, { title: '일정', render: (row) => row.title },
        ], home.upcomingMilestones, { caption: '다가오는 프로젝트 마일스톤' }) : note('다가오는 프로젝트 일정이 없습니다.')]),
        panel('최근 빌드 결과', [dataGrid([
          { title: '프로젝트', render: (row) => row.projectName }, { title: '빌드', render: (row) => row.buildNo },
          { title: '결과', render: (row) => row.status }, { title: '완료 시각', render: (row) => row.finishedAt },
        ], home.recentBuilds || [], { caption: '등록된 최근 빌드 결과', emptyText: '등록된 빌드 결과가 없습니다.' })]),
      )
    }
    const refresh = button('조회', () => void load())
    /** 실패를 빈 결과와 구분하고 이전 월의 데이터가 섞이지 않게 조회를 갱신한다. */
    async function load() {
      if (refresh.disabled || !month.reportValidity()) return
      refresh.disabled = true
      month.disabled = true
      list.setAttribute('aria-busy', 'true')
      list.replaceChildren(note('개인 업무를 불러오는 중입니다.'))
      try {
        // 개인 할 일 조회가 실패해도 담당 개발 업무는 보여 준다.
        const [result, todos] = preview ? [await service.listItems(month.value), []]
          : await Promise.all([workService.tasks(), workService.todos().catch(() => null)])
        if (disposed) return
        if (!preview && code === 'DVP_HOME') home = await workService.home()
        if (disposed) return
        rows = preview ? result : toWorkRows(result, todos ?? [])
        feedback.textContent = todos ? '' : '일정관리에 등록한 할 일을 불러오지 못했습니다. 다시 조회해 주세요.'
        render()
      } catch (error) {
        if (!disposed) { metrics.replaceChildren(note('업무 요약을 확인할 수 없습니다.')); list.replaceChildren(note(error?.message === NOT_CONNECTED ? '개인 업무 서비스 연결을 준비하고 있습니다.' : '업무를 불러오지 못했습니다. 조회 버튼으로 다시 시도해 주세요.')) }
      } finally { if (!disposed) { refresh.disabled = false; month.disabled = false; list.setAttribute('aria-busy', 'false') } }
    }
    status.addEventListener('change', render, { signal })
    content.append(note(preview ? '미리보기 기한 요약은 선택한 월의 개인 할 일 기준입니다. 프로젝트·PR·빌드는 예시로 생성하지 않습니다.' : '목록은 선택한 월의 담당 개발 업무와 일정관리에 등록한 할 일입니다. 할 일은 일정관리에서 등록·수정합니다.'), metrics,
      panel(code === 'DVP_HOME' ? '다가오는 일정·업무' : '내 할 일 조회', [element('div', { className: 'developer-page__filters' }, [
        element('div', {}, [element('label', { text: '조회 월', attrs: { for: 'dvp-month' } }), month]),
        ...(code !== 'DVP_HOME' ? [element('div', {}, [element('label', { text: '상태', attrs: { for: 'dvp-status' } }), status])] : []), refresh,
        ...[link('MYW_TODO_CAL', '할 일 등록·수정 →')].filter(Boolean),
      ]), list]), serverSummary)
    if (code === 'DVP_HOME') content.append(panel('자주 찾는 개발 자료', [element('nav', { className: 'developer-page__shortcuts', attrs: { 'aria-label': '개발 자료 바로가기' } },
      developerScreens.filter((entry) => ['DVP_FUNC_DOC', 'DVP_API_DOC', 'DVP_DB_DOC', 'DVP_STD_INQ', 'DVP_UI_KIT', 'DVP_GUIDE'].includes(entry.code))
        .map((entry) => link(entry.code)).filter(Boolean))]))
    void load()
  }

  /** 서버에 전송하지 않는 표준 신청 초안을 작성하고 JSON 파일로 내려받는다. */
  function mountStandardRequest() {
    content.append(panel(code === 'DVP_STD_REVIEW' ? '표준 검토 업무' : '내 표준 신청 내역', [
      note('미리보기에서는 표준 신청·검토 API를 호출하지 않습니다. 실제 접수·보완·승인·반려 내역은 운영 환경에서 확인하세요.'),
      note('승인 여부는 서버에서 검증해야 하며 아래 초안은 컬럼 정의에 사용할 승인 표준이 아닙니다.'),
    ]))
    if (code === 'DVP_STD_REVIEW') return
    const form = element('form', { className: 'developer-page__form' })
    const fields = [['name', '표준 용어', 'text'], ['word', '영문명', 'text'], ['domain', '도메인', 'text'], ['description', '업무 정의·신청 사유', 'textarea']].map(([name, title, type]) => {
      const input = element(type === 'textarea' ? 'textarea' : 'input', { className: 'form-control', attrs: { id: `dvp-${name}`, name, ...(type === 'text' ? { type } : { rows: '4' }), required: '', maxlength: name === 'description' ? '1000' : '100' } })
      form.append(element('div', {}, [element('label', { text: title, attrs: { for: `dvp-${name}` } }), input]))
      return [name, input]
    })
    form.append(element('button', { className: 'button', text: '미전송 초안 내려받기', attrs: { type: 'submit' } }))
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      if (!form.reportValidity()) return
      const draft = Object.fromEntries(fields.map(([name, input]) => [name, input.value.trim()]))
      if (Object.values(draft).some((value) => !value)) { feedback.textContent = '공백만 입력할 수 없습니다.'; return }
      downloadBlob(new Blob([JSON.stringify({ status: 'UNSENT_DRAFT', ...draft }, null, 2)], { type: 'application/json' }), 'standard-request-draft.json')
      feedback.textContent = '초안 파일을 내려받았습니다. 서버에 접수되지 않았습니다.'
    }, { signal })
    content.append(panel('표준 신청 초안 · 미전송', [form, note('입력 내용은 현재 화면에서만 유지됩니다. 화면 이동 전 초안을 내려받아 주세요.')]))
  }

  /** 로컬 응답 시나리오만 검증하며 외부 시스템에 요청하지 않는다. */
  function mountMock() {
    const select = element('select', { className: 'form-control', attrs: { id: 'dvp-scenario' } }, ['정상 응답', '지연 응답', '오류 응답'].map((title, index) => element('option', { text: title, attrs: { value: String(index) } })))
    const result = element('pre', { className: 'developer-page__mock-result', text: '시나리오를 선택한 뒤 실행하세요.', attrs: { role: 'status' } })
    const run = button('로컬 모의 검증 실행', () => {
      const scenario = select.value
      run.disabled = true
      select.disabled = true
      result.setAttribute('aria-busy', 'true')
      result.textContent = scenario === '1' ? '지연 응답을 기다리는 중입니다. (2초)' : '로컬 응답을 확인하는 중입니다.'
      timer = setTimeout(() => {
        if (disposed) return
        result.textContent = JSON.stringify(scenario === '2' ? { success: false, code: 'MOCK_ERROR', message: '의도한 오류 시나리오입니다.', localOnly: true } : { success: true, data: { message: '로컬 모의 응답입니다.' }, localOnly: true }, null, 2)
        result.setAttribute('aria-busy', 'false')
        run.disabled = false
        select.disabled = false
      }, scenario === '1' ? 2000 : 100)
    }, 'button')
    const cancel = button('실행 취소', () => { clearTimeout(timer); run.disabled = false; select.disabled = false; result.setAttribute('aria-busy', 'false'); result.textContent = '실행을 취소했습니다.' })
    content.append(panel('응답 시나리오 검증', [note('브라우저의 로딩·성공·실패 표시 예제입니다. 실제 API 또는 외부 연계 검증 결과가 아닙니다.'),
      element('label', { text: '응답 시나리오', attrs: { for: 'dvp-scenario' } }), select,
      element('div', { className: 'developer-page__actions' }, [run, cancel]), result]))
  }

  if (['DVP_HOME', 'DVP_MY_TASK'].includes(code)) mountWork()
  else if (code === 'DVP_DEV_SCHEDULE') {
    content.append(note(descriptions.DVP_DEV_SCHEDULE))
  } else if (['DVP_STD_REQ', 'DVP_STD_REVIEW', 'DVP_STD_INQ'].includes(code) && !preview) {
    cleanup = mountStandards({ container: content, code, service: workService, signal })
  } else if (['DVP_STD_REQ', 'DVP_STD_REVIEW'].includes(code)) mountStandardRequest()
  else if (code === 'DVP_MOCK_TEST') mountMock()
  else if (code === 'DVP_DEV_LOG') {
    const trace = element('input', { className: 'form-control', attrs: { id: 'dvp-trace', type: 'text', maxlength: '128', placeholder: '오류 응답의 trace_id 또는 X-Trace-Id' } })
    const result = element('pre', { attrs: { role: 'status' } })
    content.append(panel('개발·검증 로그 확인', [note('개발·검증 환경 전용 로그 API와 환경 주소가 아직 설정되지 않았습니다. 운영 로그를 자동 조회하지 않습니다.'),
      element('label', { text: '요청 추적 ID', attrs: { for: 'dvp-trace' } }), trace,
      button('확인 항목 정리', () => { const value = trace.value.trim(); result.textContent = value ? `추적 ID: ${value}\n확인 환경: 개발 또는 검증\n확인 항목: 요청 시각, 응답 오류코드, 연계 송수신 결과\n서버 조회는 실행되지 않았습니다.` : '요청 추적 ID를 입력해 주세요.' }), result]))
  } else if (code === 'DVP_UI_KIT') { mountCatalog(); mountUiKit() }
  else mountCatalog()

  /** 화면 종료 시 요청·달력·로컬 검증 타이머를 정리한다. */
  function dispose() { disposed = true; clearTimeout(timer); lifecycle.abort(); cleanup?.() }
  context.signal?.addEventListener('abort', dispose, { once: true })
  return () => { context.signal?.removeEventListener('abort', dispose); dispose() }
}
