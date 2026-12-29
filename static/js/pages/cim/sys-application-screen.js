/**
 * @fileName sys-application-screen.js
 * @description 시스템 관리(CIM_SYS_MGT): 왼쪽 시스템 목록 + 오른쪽 4개 탭(기본정보·환경설정·로그인/보안 정책·파일 업로드 정책)과 하단 저장 바.
 * @see 화면설계서 CIM_SYS_MGT ①~⑧ (docs/03_Screen_Design/admin/CIM_SYS_MGT_SystemManagement.md)
 * @중요기능 1) 시스템 검색·선택·등록·수정  2) 사용중지/다시 사용(사유 확인)  3) 저장 전 변경 안내  4) 탭 2~4는 기존 화면 모듈을 끼워 넣음
 * @dependencies features/systems/system-service.js, ./sys-application/*, pages/amm/menu-tree/dialogs.js(사유·미저장 팝업)
 * @연계API systems, systems/{id}, systems/{id}/operation-summary, systems/code-availability
 * @history 2026.12.26 설계서(2026-12-25 배치 개선) 기준으로 화면 재구성 / 2026.11.13 최초 구현
 */
import { createSystemService } from '../../features/systems/system-service.js'
import { createButtonFactory } from '../../components/form/button.js'
import { downloadBlob } from '../../components/widgets/download.js'
import { element } from '../../common/dom.js'
import { selectControl, withAllOption, wrappedFormField, formInput } from '../../components/form/form-field.js'
import { createModal } from '../../components/ui/modal.js'
import { badge, createFeedback, dataGrid, paginate } from '../../components/kit/screen-kit.js'
import { openReasonDialog, openUnsavedDialog } from '../amm/menu-tree/dialogs.js'
import { createBasicTab } from './sys-application/basic-tab.js'
import { createConfigTab } from './sys-application/config-tab.js'
import { mountEmbeddedTab } from './sys-application/embedded-tab.js'
import { CURRENT_PORTAL_CODES, PAGE_SIZES, PORTAL_TYPES, TAB, TAB_TITLES, portalLabelOf, portalTypeOf } from './sys-application/constants.js'

const SYSTEM_CODE_PATTERN = /^[A-Z0-9_]+$/
const LOAD_SIZE = 100 // 서버 목록을 한 번에 읽는 최대 건수. 이후 검색·쪽 나누기는 화면에서 한다.

/**
 * @name mount
 * @param {Object} context - 라우터가 전달한 컨테이너·요청 함수·미리보기 여부·취소 신호·이동 함수
 * @returns {Function} 화면 종료 시 호출하는 정리 함수
 */
export function mount(context) {
  const { container, request, preview, signal, navigate } = context
  const service = createSystemService({ request, preview, signal })
  const modal = createModal()
  const feedback = createFeedback()
  const state = {
    systems: [], filters: { keyword: '', portalType: '', useYn: '' }, page: 1, size: 20,
    selectedId: null, isNew: false, tab: TAB.BASIC, collapsed: false, summary: null, baseline: '',
  }
  let basic = null // 현재 [1 기본정보] 탭 (입력값 읽기용)
  let embedded = null // 현재 끼워 넣은 탭 2~4 (정리 함수 보관)
  const btn = createButtonFactory(signal)
  const root = element('div', { className: 'portal-page sys-mgt-page' })
  const footerBox = element('div', { className: 'role-detail-actions sys-mgt-footer' })
  const selected = () => state.systems.find((system) => String(system.sysId) === String(state.selectedId)) ?? null

  // ---------------- 변경 감지 ----------------
  const snapshot = () => JSON.stringify(basic ? basic.read() : {})
  const changeCount = () => (basic && snapshot() !== state.baseline ? 1 : 0)

  /** 저장하지 않은 변경이 있으면 팝업으로 묻고, 없으면 바로 실행한다. */
  function guardUnsaved(go) {
    const count = changeCount()
    if (count) openUnsavedDialog(modal, count, go)
    else go()
  }

  // ---------------- ② 조회조건 ----------------
  function buildSearch() {
    const keyword = formInput('search', { id: 'sys-keyword', value: state.filters.keyword, attrs: { maxlength: '100', placeholder: '시스템명 또는 코드', autocomplete: 'off' } })
    const portal = selectControl('sys-filter-portal', withAllOption(PORTAL_TYPES), { value: state.filters.portalType })
    const use = selectControl('sys-filter-use', withAllOption([{ value: 'Y', label: '사용' }, { value: 'N', label: '중지' }]), { value: state.filters.useYn })
    const form = element('form', { className: 'role-search-form sys-mgt-search-form', attrs: { 'aria-label': '시스템 검색' } }, [
      wrappedFormField('시스템명/코드', keyword), wrappedFormField('포털 유형', portal), wrappedFormField('사용여부', use),
      element('div', { className: 'search-actions search-actions-row' }, [
        btn('초기화', () => guardUnsaved(() => { state.filters = { keyword: '', portalType: '', useYn: '' }; void loadList() })),
        element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } }),
      ]),
    ])
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      guardUnsaved(() => { state.filters = { keyword: keyword.value.trim(), portalType: portal.value, useYn: use.value }; void loadList() })
    }, { signal })
    return element('section', { className: 'search-box' }, [form])
  }

  // ---------------- ③ 시스템 목록 ----------------
  function visibleSystems() {
    const { portalType } = state.filters
    return portalType ? state.systems.filter((system) => portalTypeOf(system) === portalType) : state.systems
  }

  function buildListPanel() {
    const rows = visibleSystems()
    const using = rows.filter((system) => system.useYn === 'Y').length
    const paged = paginate(rows, state.page, state.size)
    state.page = paged.page
    const grid = dataGrid([
      { title: '시스템명/코드', render: (system) => {
        const open = btn('', () => guardUnsaved(() => selectSystem(system.sysId)), 'text-button sys-mgt-system-name', { 'aria-label': `${system.sysNm} 선택` })
        open.append(element('strong', { text: `${String(system.sysId) === String(state.selectedId) ? '> ' : ''}${system.sysNm}` }), element('small', { className: 'muted', text: system.sysCode }))
        return open
      } },
      { title: '유형', render: (system) => portalLabelOf(system) },
      { title: '상태', render: (system) => (system.useYn === 'Y' ? '사용' : badge('중지', 'is-important')) },
    ], paged.items, { caption: '시스템 목록', emptyText: '조건에 맞는 시스템이 없습니다.', rowKey: (system) => system.sysId, selectedKey: state.selectedId })
    const sizeSelect = selectControl('sys-page-size', PAGE_SIZES.map((value) => ({ value: String(value), label: `${value}건` })), { value: String(state.size) })
    sizeSelect.addEventListener('change', () => { state.size = Number(sizeSelect.value); state.page = 1; renderAll() }, { signal })
    const prev = btn('<', () => { state.page -= 1; renderAll() }, 'button button-secondary', { 'aria-label': '이전 페이지' })
    const next = btn('>', () => { state.page += 1; renderAll() }, 'button button-secondary', { 'aria-label': '다음 페이지' })
    prev.disabled = paged.page <= 1
    next.disabled = paged.page >= paged.totalPages
    return element('section', { className: 'panel sys-mgt-list-panel' }, [
      element('h2', { text: `총 ${rows.length}건 (사용 ${using} / 중지 ${rows.length - using})` }),
      element('div', { className: 'toolbar-group sys-mgt-list-actions' }, [btn('시스템 등록', () => guardUnsaved(startNew), 'button'), btn('엑셀', exportSystems)]),
      grid,
      element('div', { className: 'map-usr-pager' }, [sizeSelect, prev, element('span', { text: `${paged.page} / ${paged.totalPages}` }), next]),
    ])
  }

  // ---------------- ④ 시스템 상세 ----------------
  function buildDetailPanel() {
    const system = state.isNew ? { useYn: 'Y' } : selected()
    if (!system) return element('section', { className: 'panel sys-mgt-detail-panel' }, [element('p', { className: 'muted', text: '왼쪽 목록에서 시스템을 선택하거나 [시스템 등록]을 눌러 주세요.' })])
    const title = state.isNew ? '새 시스템 등록' : `${system.sysNm} (${system.sysCode})`
    const tabs = element('div', { className: 'role-tabs standard-tabs', attrs: { role: 'tablist', 'aria-label': '시스템 상세 탭' } },
      Object.values(TAB).map((key) => {
        const tab = btn(TAB_TITLES[key], () => switchTab(key), `button role-tab${state.tab === key ? ' is-active' : ''}`, { role: 'tab', 'aria-selected': String(state.tab === key) })
        tab.disabled = state.isNew && key !== TAB.BASIC // 새 시스템은 저장한 뒤 2~4 탭이 열린다.
        return tab
      }))
    const collapse = btn(state.collapsed ? '목록 펼치기 >>' : '<< 목록 접기', () => { state.collapsed = !state.collapsed; renderAll() })
    const body = element('div', { className: 'sys-mgt-tab-host' })
    disposeEmbedded()
    if (state.tab === TAB.BASIC) {
      basic = createBasicTab({
        system, isNew: state.isNew, signal, summary: state.summary, onChange: updateFooter, onOpenDomain: openDomain, onCheckCode: checkCode,
        links: { roleGroup: () => navigate(`/admin/author-group?sysId=${system.sysId}`), security: () => switchTab(TAB.SECURITY), config: () => switchTab(TAB.CONFIG) },
      })
      state.baseline = snapshot()
      body.append(basic.node)
    } else if (state.tab === TAB.CONFIG) {
      basic = null
      body.append(createConfigTab({ context: { ...context, systemId: system.sysId }, modal, feedback }).node)
    } else {
      basic = null
      embedded = mountEmbeddedTab(state.tab, { ...context, systemId: system.sysId, systemName: system.sysNm })
      body.append(embedded.node)
    }
    return element('section', { className: 'panel sys-mgt-detail-panel' }, [
      element('div', { className: 'map-usr-detail-toolbar' }, [
        element('h2', {}, [title, ' ', ...(state.isNew ? [] : [badge(system.useYn === 'Y' ? '사용' : '중지')])]), collapse,
      ]),
      tabs, body,
    ])
  }

  function disposeEmbedded() {
    embedded?.dispose()
    embedded = null
  }

  function switchTab(key) {
    if (key === state.tab) return
    guardUnsaved(() => { state.tab = key; renderAll() })
  }

  // ---------------- ④-2 하단 바 ----------------
  function updateFooter() {
    const system = selected()
    const left = []
    if (!state.isNew && system) {
      const stopped = system.useYn === 'N'
      const stop = btn(stopped ? '다시 사용' : '사용중지', () => (stopped ? reuseSystem(system) : stopSystem(system)), stopped ? 'button button-secondary' : 'button button-danger')
      if (!stopped && CURRENT_PORTAL_CODES.includes(system.sysCode)) { // 지금 접속 중인 관리자 포털은 막고 이유를 툴팁으로
        stop.disabled = true
        stop.title = '지금 접속 중인 관리자 포털은 사용중지할 수 없습니다.'
      }
      left.push(stop)
    }
    if (state.tab === TAB.CONFIG && !state.isNew) { // 설계서 ④-2: 환경설정 탭은 [변경이력] [화면에 바로 반영]
      left.push(btn('변경이력', () => modal.open('설정 변경이력', element('div', { className: 'map-usr-dialog' }, [element('p', { className: 'muted', text: '변경이력 API 연계 전입니다. [확인 필요]' }), element('div', { className: 'modal-actions' }, [btn('닫기', () => modal.close())])]))),
        btn('화면에 바로 반영', () => feedback.show('설정 바로 반영은 서버 캐시 API 연계 후 사용할 수 있습니다. [확인 필요]', true)))
    }
    if (state.tab !== TAB.BASIC && !state.isNew) {
      footerBox.replaceChildren(element('div', { className: 'toolbar-group' }, left), element('p', { className: 'muted', text: state.tab === TAB.CONFIG ? '설정은 [설정등록]과 [수정] 창에서 1건씩 저장합니다.' : '이 탭의 변경은 탭 안에서 저장합니다.' }))
      return
    }
    const count = changeCount() || (state.isNew ? 1 : 0)
    const cancel = btn('취소', cancelChanges)
    const save = btn('저장', saveSystem, 'button')
    cancel.disabled = save.disabled = count === 0
    footerBox.replaceChildren(
      element('div', { className: 'toolbar-group' }, left),
      element('div', { className: 'form-actions-end' }, [element('span', { className: 'muted', attrs: { role: 'status' }, text: count ? `변경 ${count}건` : '' }), cancel, save]),
    )
  }

  // ---------------- 동작 ----------------
  function renderAll() {
    if (!container.contains(root)) return
    root.replaceChildren(
      feedback.node, buildSearch(),
      element('div', { className: `map-usr-workspace sys-mgt-workspace${state.collapsed ? ' is-list-collapsed' : ''}` }, [buildListPanel(), buildDetailPanel()]),
      footerBox, modal.element,
    )
    updateFooter()
  }

  async function loadList() {
    try {
      const { keyword, useYn } = state.filters
      const result = await service.list({ keyword, useYn, page: 1, size: LOAD_SIZE })
      if (signal.aborted) return
      state.systems = result.items
      state.page = 1
      if (!state.isNew && !selected() && state.systems.length) await selectSystem(state.systems[0].sysId)
      else renderAll()
    } catch (error) { feedback.show(error.message || '시스템 목록을 불러오지 못했습니다.', true) }
  }

  async function selectSystem(sysId) {
    state.selectedId = sysId
    state.isNew = false
    state.tab = TAB.BASIC
    state.summary = null
    renderAll()
    try {
      const [detail, summary] = await Promise.all([service.get(sysId), service.getSummary(sysId)])
      if (signal.aborted || String(state.selectedId) !== String(sysId)) return
      state.systems = state.systems.map((system) => (String(system.sysId) === String(sysId) ? { ...system, ...detail } : system))
      state.summary = summary
      renderAll()
    } catch (error) { feedback.show(error.message || '시스템 상세 정보를 불러오지 못했습니다.', true) }
  }

  function startNew() {
    state.selectedId = null
    state.isNew = true
    state.tab = TAB.BASIC
    state.summary = null
    renderAll()
    basic?.focusCode()
  }

  function cancelChanges() {
    if (state.isNew) { state.isNew = false; state.selectedId = state.systems[0]?.sysId ?? null }
    feedback.show('저장 전 변경을 취소했습니다.')
    renderAll()
  }

  /** 접속 주소(http/https만)를 새 창으로 연다. */
  function openDomain() {
    const value = basic?.read().domainUrl
    try {
      const target = new URL(value)
      if (!['http:', 'https:'].includes(target.protocol)) throw new TypeError('http, https 주소만 열 수 있습니다.')
      window.open(target.href, '_blank', 'noopener,noreferrer')
    } catch { feedback.show('http 또는 https 주소를 확인해 주세요.', true) }
  }

  /** 시스템 코드를 입력 칸에서 벗어날 때 중복 여부를 문구로 돌려준다. */
  async function checkCode(code) {
    if (!code) return ''
    if (!SYSTEM_CODE_PATTERN.test(code)) return '영문 대문자, 숫자, 밑줄만 입력할 수 있습니다.'
    try { return (await service.checkCode(code, null)) ? '사용할 수 있는 코드입니다.' : '이미 사용 중인 코드입니다. 다른 코드를 넣으세요.' } catch { return '' }
  }

  /** 저장 전 입력 검사. 문제가 있으면 안내 문구를, 없으면 빈 문자열을 돌려준다. */
  function validate(input) {
    if (!input.sysNm) return '시스템명을 입력해 주세요.'
    if (!SYSTEM_CODE_PATTERN.test(input.sysCode)) return '시스템 코드는 영문 대문자, 숫자, 밑줄만 입력할 수 있습니다.'
    if (!input.domainUrl) return ''
    try { return ['http:', 'https:'].includes(new URL(input.domainUrl).protocol) ? '' : 'http 또는 https 주소를 입력해 주세요.' } catch { return 'http 또는 https 주소를 입력해 주세요.' }
  }

  async function saveSystem() {
    const input = basic.read()
    const problem = validate(input)
    if (problem) { feedback.show(problem, true); return }
    try {
      if (state.isNew && !(await service.checkCode(input.sysCode, null))) { feedback.show('이미 등록된 시스템 코드입니다.', true); return }
      const current = selected()
      const saved = await service.save(current?.sysId, { ...input, useYn: current?.useYn ?? 'Y', version: current?.version })
      state.isNew = false
      state.selectedId = saved.sysId
      feedback.show('시스템 정보를 저장했습니다.')
      await loadList()
      await selectSystem(saved.sysId)
    } catch (error) { feedback.show(error.message || '시스템 정보를 저장하지 못했습니다.', true) }
  }

  function stopSystem(system) {
    openReasonDialog(modal, {
      title: '시스템 사용중지', lines: [`${system.sysNm} (${system.sysCode}) 시스템을 사용중지합니다.`, '중지하면 이 시스템의 로그인·메뉴·API가 막힐 수 있습니다. [확인 필요]'],
      quick: ['더 이상 사용하지 않음', '연계 종료'], reasonLabel: '중지 사유', confirmText: '사용중지', danger: true,
      onConfirm: (reason) => changeUse(system, 'N', reason),
    })
  }

  function reuseSystem(system) {
    openReasonDialog(modal, {
      title: '시스템 다시 사용', lines: [`${system.sysNm} (${system.sysCode}) 시스템을 다시 사용합니다.`], quick: ['연계 재개'], reasonLabel: '사유', confirmText: '다시 사용',
      onConfirm: (reason) => changeUse(system, 'Y', reason),
    })
  }

  async function changeUse(system, useYn, reason) {
    try {
      await service.save(system.sysId, { sysCode: system.sysCode, sysNm: system.sysNm, domainUrl: system.domainUrl || null, sysDesc: system.sysDesc || null, useYn, version: system.version })
      feedback.show(`시스템을 ${useYn === 'N' ? '사용중지' : '다시 사용'}했습니다. (사유: ${reason})`)
      await loadList()
      await selectSystem(system.sysId)
    } catch (error) { feedback.show(error.message || '상태를 바꾸지 못했습니다.', true) }
  }

  async function exportSystems() {
    try {
      const result = await service.export({ ...state.filters, page: 1, size: LOAD_SIZE })
      if (!signal.aborted) downloadBlob(result.blob, result.fileName)
    } catch (error) { feedback.show(error.message || '시스템 목록을 내려받지 못했습니다.', true) }
  }

  container.append(root)
  void loadList()
  return () => {
    disposeEmbedded()
    if (modal.element.open) modal.close()
    modal.element.remove()
  }
}

/*
 * [코드 리뷰]
 * - 기능: 설계서 ①~⑧ 구조(조회조건·목록 3:7 상세·4탭·하단 바)를 한 화면으로 조립한다. 탭 2~4는 기존 화면 모듈을 그대로 끼워 쓴다.
 * - 데이터 흐름: 조회 → state.systems → renderAll()(목록·상세·하단 바를 다시 그림) / 입력 변경 → updateFooter()만 호출(입력 중 포커스 유지).
 * - 개선점: TODO:[개선안] 포털 유형·정렬순서는 서버 필드가 확정되면 저장 요청에 포함한다. 탭 2의 시스템별 필터링·민감값 보기는 환경설정 API 확정 후 연결한다.
 * [초보자 핵심 개념]
 * 1) state 와 render: 화면에 보이는 값은 state 에 모아 두고, 바뀌면 renderAll() 로 통째로 다시 그리면 이해하기 쉽다.
 * 2) 정리 함수(dispose): 탭에 끼워 넣은 화면의 이벤트·요청을 탭을 바꿀 때 해제해야 중복 동작이 생기지 않는다.
 */
