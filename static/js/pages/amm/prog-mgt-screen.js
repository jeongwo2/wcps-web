/**
 * @fileName prog-mgt-screen.js
 * @description 프로그램 관리(AMM_PROG_MGT) 화면 조립: 조회조건, 목록, 상세(탭 4개), 하단 저장 영역. 탭 내용과 팝업은 prog-mgt/ 폴더의 파일이 그린다.
 * @see 관리자 > 권한·메뉴 > 프로그램 관리 (AMM_PROG_MGT), 설계서 docs/03_Screen_Design/admin/AMM_PROG_MGT_ProgramApiManagement.md
 * @중요기능 목록→상세 선택, 탭별 편집 + 한 번에 저장(변경 n건·입력 확인 n건), 사용중지·삭제 사유 확인, 목록 접기
 * @dependencies prog-mgt/*(탭·팝업·변경 계산), features/admin/preview-store.js, api-store.js
 * @연계API access/programs (미리보기 모드는 메모리 데이터)
 * @history 2026.12.25 설계서(탭 구조·변경 건수·팝업) 기준으로 재작성, 탭·팝업은 prog-mgt/ 로 분리
 */
import { element } from '../../common/dom.js'
import { selectControl, formInput, withAllOption, wrappedFormField } from '../../components/form/form-field.js'
import { badge, createFeedback, dataGrid, pageHeader, paginate, pager } from '../../components/kit/screen-kit.js'
import { createModal } from '../../components/ui/modal.js'
import { downloadBlob } from '../../components/widgets/download.js'
import { createPreviewStore, withUnique } from '../../features/admin/preview-store.js'
import { createApiStore } from '../../features/admin/api-store.js'
import { openReasonDialog, openUnsavedDialog } from './menu-tree/dialogs.js'
import { renderApiTab } from './prog-mgt/api-tab.js'
import { renderBasicTab } from './prog-mgt/basic-tab.js'
import {
  apiChangedCount, basicChangedLabels, blankDraft, changedLabels, copyDraft, makeDraft, revokeSummary, toSaveRow, validate,
} from './prog-mgt/changes.js'
import { BUSINESSES, PAGE_SIZE, PREVIEW_PROGRAMS, SYSTEM_REQUIRED, TABS, TYPES, label, options } from './prog-mgt/constants.js'
import { openApiFinder, openConfirmDialog, openHelp } from './prog-mgt/dialogs.js'
import { describeButtonChanges, linkedMenuCount, renderHistoryTab, renderLinkedTab } from './prog-mgt/view-tabs.js'

/** 미리보기 모드에서만 쌓는 변경이력(코드 → 이력 배열). 서버 연동 시에는 histories API 를 쓴다. */
const previewHistory = new Map()

const apiCountOf = (row) => (row.type === 'BAT' ? '-' : (row.mappings || []).length)
const statusBadge = (row) => badge(row.useYn === 'Y' ? '사용' : '중지', row.useYn === 'Y' ? '' : 'is-warning')

export function mount({ container, route, preview, signal, request }) {
  const store = preview
    ? withUnique(createPreviewStore('AMM_PROG_CATALOG_V2', PREVIEW_PROGRAMS), 'code', '이미 등록된 프로그램 ID입니다.')
    : createApiStore({
      request, signal, path: 'access/programs', queryOf: () => ({}),
      rowOf: (row) => ({
        id: row.progId, code: row.progCode, name: row.progNm, path: row.progUrl || row.screenUrl || '', menuCode: row.menuCode || '', useYn: row.useYn || 'Y',
        type: row.progType || 'API', business: row.bizCd || row.bizModCode || 'SYS', description: row.progDesc || '', loginReqYn: row.loginReqYn || 'Y',
        buttons: row.buttons || [], updatedAt: row.updatedAt || '', updatedBy: row.updatedBy || '',
        mappings: (row.apiMappings || []).map((item) => ({ name: item.name || item.apiNm || '', method: item.method, path: item.path, action: item.action, audit: item.auditYn === 'Y', useYn: item.useYn || 'Y' })),
        job: row.batchJobId || '', cron: row.batchCron || '',
      }),
      bodyOf: (row, id) => ({
        version: id ? state.rows.find((saved) => saved.id === id)?.updatedAt || null : null,
        progCode: row.code, progNm: row.name, progType: row.type, bizCd: row.business, progUrl: row.path, progDesc: row.description || null,
        loginReqYn: row.loginReqYn, useYn: row.useYn, buttons: row.type === 'SCR' ? row.buttons : null,
        apiMappings: row.type === 'BAT' ? null : row.mappings.map((item) => ({ ...item, auditYn: item.audit ? 'Y' : 'N' })),
      }),
    })

  const feedback = createFeedback()
  const modal = createModal()
  // 화면 상태: rows(목록 원본), selectedId(null 이면 신규), draft(편집 중 값), original(저장된 값), tab(현재 탭)
  const state = { rows: [], selectedId: null, draft: null, original: null, tab: 'basic', page: 1, pageSize: PAGE_SIZE, filter: { type: '', useYn: 'Y', business: '', keyword: '' }, collapsed: false, showErrors: false }
  const isNew = () => state.selectedId === null && state.draft !== null

  // ---------- 조회조건 ----------
  const systemSelect = selectControl('prog-system-search', [{ value: '10', label: 'WCPS 관리자 (ADM)' }, { value: '20', label: '업무 포털 (USR)' }])
  const typeSelect = selectControl('prog-type-search', withAllOption(options(TYPES)))
  const useSelect = selectControl('prog-use-search', [{ value: 'Y', label: '사용' }, { value: 'N', label: '중지' }, { value: '', label: '전체' }])
  const businessSelect = selectControl('prog-business-search', withAllOption(options(BUSINESSES)))
  const keywordInput = formInput('search', { id: 'prog-keyword', attrs: { maxlength: '100', placeholder: '이름/ID/URL' } })
  const businessField = wrappedFormField('업무구분', businessSelect)
  businessField.hidden = true
  const detailToggle = element('button', { className: 'button button-secondary', text: '상세조건 ▾', attrs: { type: 'button', 'aria-expanded': 'false' } })
  const resetButton = element('button', { className: 'button button-secondary', text: '초기화', attrs: { type: 'button' } })
  const searchForm = element('form', { className: 'role-search-form prog-search-form', attrs: { 'aria-label': '프로그램 검색' } }, [
    wrappedFormField('시스템', systemSelect), wrappedFormField('유형', typeSelect), wrappedFormField('사용여부', useSelect), wrappedFormField('프로그램', keywordInput), businessField,
    element('div', { className: 'search-actions' }, [detailToggle, resetButton, element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } })]),
  ])
  detailToggle.addEventListener('click', () => {
    businessField.hidden = !businessField.hidden
    detailToggle.setAttribute('aria-expanded', String(!businessField.hidden))
  }, { signal })
  searchForm.addEventListener('submit', (event) => {
    event.preventDefault()
    state.filter = { type: typeSelect.value, useYn: useSelect.value, business: businessSelect.value, keyword: keywordInput.value.trim().toLowerCase() }
    state.page = 1
    renderList()
  }, { signal })
  resetButton.addEventListener('click', () => {
    systemSelect.value = '10'; typeSelect.value = ''; useSelect.value = 'Y'; businessSelect.value = ''; keywordInput.value = ''
    state.filter = { type: '', useYn: 'Y', business: '', keyword: '' }
    state.page = 1
    renderList()
  }, { signal })

  // ---------- 목록 ----------
  const heading = element('h2')
  const listBox = element('div')
  const pagination = element('div')
  const copyButton = element('button', { className: 'button button-secondary', text: '복사', attrs: { type: 'button' } })
  const newButton = element('button', { className: 'button button-secondary', text: '신규등록', attrs: { type: 'button' } })
  const excelButton = element('button', { className: 'button button-secondary', text: '엑셀', attrs: { type: 'button' } })
  const listPanel = element('section', { className: 'panel role-mgt-list prog-list' }, [
    element('div', { className: 'panel-heading prog-list-heading' }, [heading, element('div', { className: 'toolbar-group' }, [copyButton, newButton, excelButton])]),
    listBox, pagination,
  ])

  const filteredRows = () => state.rows.filter((row) => {
    const { type, useYn, business, keyword } = state.filter
    return (!type || row.type === type) && (!useYn || row.useYn === useYn) && (!business || row.business === business)
      && (!keyword || `${row.code} ${row.name} ${row.path}`.toLowerCase().includes(keyword))
  })

  function renderList() {
    const info = paginate(filteredRows(), state.page, state.pageSize)
    state.page = info.page
    const count = (type) => state.rows.filter((row) => row.type === type).length
    heading.textContent = `총 ${info.total}건 (화면 ${count('SCR')} / API ${count('API')} / 배치 ${count('BAT')})`
    const grid = dataGrid([
      { title: '프로그램명/ID', render: (row) => {
        const open = element('button', { className: 'text-button prog-list-name', attrs: { type: 'button', title: row.updatedAt ? `최종수정 ${row.updatedAt}` : '' } }, [
          element('strong', { text: `${row.id === state.selectedId ? '> ' : ''}${row.name}` }), element('small', { className: 'muted', text: row.code }),
        ])
        open.addEventListener('click', () => selectRow(row), { signal })
        return open
      } },
      { title: '유형', render: (row) => label(TYPES, row.type) },
      { title: '메뉴', render: (row) => (row.type === 'SCR' ? linkedMenuCount(row) : '-') },
      { title: 'API', render: apiCountOf },
      { title: '상태', render: statusBadge },
    ], info.items, { caption: '프로그램 목록', emptyText: '조회 결과가 없습니다. 조건을 바꿔 다시 조회해 주세요.', rowKey: (row) => row.id, selectedKey: state.selectedId })
    listBox.replaceChildren(grid)
    pagination.replaceChildren(pager(info, (next) => { state.page = next; renderList() }, signal, { ariaLabel: '프로그램 목록 페이지', className: 'pagination prog-pager' }))
  }

  // ---------- 상세: 머리말 · 탭 · 본문 · 하단 ----------
  const titleBox = element('div', { className: 'prog-detail-title' })
  const tabBar = element('div', { className: 'role-tabs standard-tabs prog-tabs', attrs: { role: 'tablist', 'aria-label': '프로그램 상세 탭' } })
  const foldButton = element('button', { className: 'button button-secondary', text: '<< 목록 접기', attrs: { type: 'button' } })
  const body = element('div', { className: 'prog-detail-body' })
  const footer = element('div', { className: 'role-mgt-footer prog-footer' })
  const detailPanel = element('section', { className: 'panel prog-detail' }, [
    element('div', { className: 'panel-heading role-detail-heading' }, [titleBox, foldButton]),
    tabBar, body,
  ])
  const split = element('div', { className: 'role-split' }, [listPanel, detailPanel])
  foldButton.addEventListener('click', () => {
    state.collapsed = !state.collapsed
    split.classList.toggle('is-list-collapsed', state.collapsed)
    foldButton.textContent = state.collapsed ? '목록 펼치기 >>' : '<< 목록 접기'
  }, { signal })

  const showEmpty = () => {
    titleBox.replaceChildren(element('h2', { text: '프로그램 상세' }))
    tabBar.replaceChildren()
    body.replaceChildren(element('p', { text: '목록에서 프로그램을 선택하거나 [신규등록]을 눌러 주세요.' }))
    footer.replaceChildren()
  }

  const currentErrors = () => (state.draft ? validate(state.draft, { isNew: isNew() }) : [])
  const changeLabels = () => changedLabels(state.draft, state.original)
  const dirty = () => state.draft !== null && (isNew() || changeLabels().length > 0)

  function renderTitle() {
    const { draft } = state
    const title = isNew() ? '신규 프로그램' : `${draft.name} (${draft.code})`
    titleBox.replaceChildren(
      element('h2', { text: title }),
      badge(label(TYPES, draft.type)), ...(isNew() ? [] : [statusBadge(draft)]),
      element('small', { className: 'muted', text: isNew() ? '신규 등록 중' : `최종수정 ${draft.updatedBy || ''} ${draft.updatedAt || ''}`.trim() }),
    )
  }

  function renderTabs() {
    const { draft } = state
    const counts = { api: draft.mappings.filter((item) => !item.removed).length, menu: linkedMenuCount(draft) }
    const locked = (key) => (isNew() && (key === 'menu' || key === 'history')) || (key === 'api' && draft.type === 'BAT') || (key === 'menu' && draft.type !== 'SCR')
    tabBar.replaceChildren(...TABS.map(([key, text]) => {
      const suffix = `${key === 'api' || key === 'menu' ? ` (${counts[key]})` : ''}${key === 'api' && apiChangedCount(draft) ? ' (변경)' : ''}${key === 'basic' && changeLabelsBasic() ? ' (변경)' : ''}`
      const tab = element('button', {
        className: `button role-tab${key === 'history' ? ' role-tab-end' : ''}${state.tab === key ? ' is-active' : ''}`, text: `${text}${suffix}`,
        attrs: { type: 'button', role: 'tab', 'aria-selected': String(state.tab === key), ...(locked(key) ? { disabled: '', title: isNew() ? '저장한 뒤에 열립니다.' : '이 유형에서는 사용하지 않습니다.' } : {}) },
      })
      tab.addEventListener('click', () => setTab(key), { signal })
      return tab
    }))
  }
  const changeLabelsBasic = () => state.draft && (isNew() || basicChangedLabels(state.draft, state.original).length > 0)

  function setTab(key) {
    state.tab = key
    renderTabs()
    renderBody()
  }

  function renderBody() {
    const { draft } = state
    let node
    if (state.tab === 'api') node = renderApiTab({ draft, onChange, onRerender: rerender, onFindApi: () => openApiFinder(modal, { allRows: state.rows, draft, onAdd: (rows) => { draft.mappings.push(...rows); rerender() } }) })
    else if (state.tab === 'menu') node = renderLinkedTab({ row: state.original, preview })
    else if (state.tab === 'history') node = renderHistoryTab({ history: previewHistory.get(draft.code) || [], preview })
    else node = renderBasicTab({ draft, isNew: isNew(), lockTypeToScreen: Boolean(draft.menuCode), onChange, onTypeChange: changeType })
    body.replaceChildren(node)
    refreshErrors()
  }

  /** 행 수·상태가 바뀌어 표를 다시 그려야 할 때. focusId 가 있으면 그 칸으로 커서를 옮긴다. */
  function rerender(focusId) {
    renderTabs()
    renderBody()
    renderFooter()
    if (typeof focusId === 'string') body.querySelector(`#${focusId}`)?.focus()
  }
  /** 입력 값만 바뀐 경우: 화면 전체를 다시 그리지 않고 하단·탭 이름만 갱신한다. */
  function onChange() {
    renderTabs()
    renderFooter()
    refreshErrors()
  }

  function changeType(next) {
    const { draft } = state
    if (draft.type === next) return
    const apply = () => {
      draft.type = next
      if (next !== 'SCR') draft.buttons = []
      else if (!draft.buttons.length) draft.buttons = ['READ']
      // 배치는 호출 API 가 없다: 저장된 행은 삭제 예정으로, 새로 넣던 행은 바로 뺀다.
      if (next === 'BAT') draft.mappings = draft.mappings.filter((item) => item.orig).map((item) => ({ ...item, removed: true }))
      state.tab = 'basic'
      rerender()
    }
    if (next === 'BAT' && draft.mappings.some((item) => !item.removed)) {
      renderBody() // 라디오를 원래 값으로 되돌려 놓고 확인을 받는다.
      openConfirmDialog(modal, { title: '유형 변경', lines: ['배치 유형으로 바꾸면 호출 API 행이 모두 삭제 예정이 됩니다. 계속할까요?'], confirmText: '배치로 변경', onConfirm: apply })
      return
    }
    apply()
  }

  // ---------- 입력 오류 표시 ----------
  function refreshErrors() {
    const errors = currentErrors()
    body.querySelectorAll('[data-error-for]').forEach((node) => { node.textContent = '' })
    body.querySelectorAll('[aria-invalid]').forEach((node) => node.removeAttribute('aria-invalid'))
    if (!state.showErrors) return
    errors.forEach((error) => {
      const target = body.querySelector(`#${error.id}`)
      target?.setAttribute('aria-invalid', 'true')
      const span = body.querySelector(`[data-error-for="${error.id}"]`) || (error.tab === 'api' ? body.querySelector('[data-error-for="api-summary"]') : null)
      if (span) span.textContent = `${span.textContent}${span.textContent ? ' / ' : ''}${error.message}`
    })
  }
  /** [위치 보기]: 첫 오류가 있는 탭으로 이동해 그 칸에 커서를 둔다. */
  function showFirstError() {
    const [first] = currentErrors()
    if (!first) return
    state.showErrors = true
    if (state.tab !== first.tab) setTab(first.tab)
    else refreshErrors()
    body.querySelector(`#${first.id}`)?.focus()
  }

  // ---------- 하단 저장 영역 ----------
  function renderFooter() {
    if (!state.draft) { footer.replaceChildren(); return }
    const { draft } = state
    const labels = changeLabels()
    const errors = currentErrors()
    const make = (text, className, onClick, attrs = {}) => {
      const control = element('button', { className, text, attrs: { type: 'button', ...attrs } })
      if (onClick) control.addEventListener('click', onClick, { signal })
      return control
    }
    const isStopped = draft.useYn === 'N'
    const required = SYSTEM_REQUIRED.includes(draft.code)
    const hasChange = dirty()
    const left = []
    if (!isNew()) {
      const stop = make(isStopped ? '다시 사용' : '사용중지', 'button button-secondary', () => (isStopped ? resume() : suspend()))
      const remove = make('삭제', 'button button-danger', openDelete)
      stop.disabled = required || hasChange
      remove.disabled = required
      stop.title = required ? '시스템 필수 프로그램은 중지할 수 없습니다.' : hasChange ? '저장하지 않은 변경이 있습니다. 먼저 저장하거나 취소해 주세요.' : ''
      remove.title = required ? '시스템 필수 프로그램은 삭제할 수 없습니다.' : ''
      left.push(stop, remove)
    }
    const status = []
    if (labels.length) status.push(`변경 ${labels.length}건: ${labels.join(', ')}`)
    const infoNode = element('span', { className: 'muted', attrs: { id: 'lblChangeCount', 'aria-live': 'polite' }, text: status.join(' · ') })
    const errorNode = hasChange && errors.length ? [element('span', { className: 'prog-error-count', text: `입력 확인 ${errors.length}건` }), make('위치 보기', 'button button-secondary', showFirstError)] : []
    const save = make('저장', 'button', onSave)
    save.disabled = !hasChange
    save.title = hasChange ? '' : '변경한 내용이 없습니다.'
    footer.replaceChildren(element('div', { className: 'role-detail-actions' }, [
      element('div', { className: 'role-mgt-actions-start' }, left),
      element('div', { className: 'form-actions-end' }, [infoNode, ...errorNode, make('취소', 'button button-secondary', () => reloadSelected()), save]),
    ]))
  }

  // ---------- 저장 · 중지 · 삭제 ----------
  const pushHistory = (code, action, detail, reason = '') => {
    if (!preview) return
    const list = previewHistory.get(code) || []
    list.unshift({ at: new Date().toLocaleString('sv-SE').slice(0, 16), by: '현재 사용자', action, detail, reason })
    previewHistory.set(code, list)
  }

  function onSave() {
    state.showErrors = true
    if (currentErrors().length) { showFirstError(); renderFooter(); return }
    const revoke = isNew() ? [] : revokeSummary(state.draft, state.original)
    if (revoke.length) {
      openConfirmDialog(modal, { title: '권한 회수 확인', lines: [...revoke, '저장하면 위 권한이 함께 회수됩니다.'], confirmText: '권한 회수하고 저장', danger: true, onConfirm: doSave })
      return
    }
    void doSave()
  }

  async function doSave() {
    const row = toSaveRow(state.draft)
    const wasNew = isNew()
    const before = state.original
    try {
      await store.save(wasNew ? undefined : state.selectedId, row)
      if (wasNew) pushHistory(row.code, '등록', `${row.name} (${row.code})`)
      else {
        const detail = [...describeButtonChanges(before.buttons, row.buttons), ...changeLabels().filter((name) => name !== '지원 버튼' && !name.startsWith('호출 API'))].join(' / ') || '호출 API 변경'
        pushHistory(row.code, '수정', detail)
      }
      state.showErrors = false
      feedback.show(preview ? '미리보기 프로그램을 저장했습니다.' : '프로그램을 저장했습니다.')
      await load(row.code)
    } catch (error) { feedback.show(error.message, true) }
  }

  const saveUse = async (useYn, reason, text) => {
    const row = { ...toSaveRow(makeDraft(state.original)), useYn }
    try {
      await store.save(state.selectedId, row)
      pushHistory(row.code, useYn === 'N' ? '사용중지' : '다시 사용', `사용여부: ${useYn === 'N' ? '사용 -> 중지' : '중지 -> 사용'}`, reason)
      feedback.show(text)
      await load(row.code)
    } catch (error) { feedback.show(error.message, true) }
  }
  function suspend() {
    const row = state.original
    openReasonDialog(modal, {
      title: '프로그램 사용중지',
      lines: [`${row.name} (${row.code}) 프로그램을 사용중지합니다.`, `연결 메뉴 ${linkedMenuCount(row)}건    호출 API ${(row.mappings || []).length}건`, '사용중지하면 이 화면이 부르는 API가 바로 막힙니다. 나중에 [다시 사용]으로 되돌릴 수 있습니다.'],
      quick: ['신규 화면으로 대체', '업무 종료', '점검 중'], reasonLabel: '처리 사유', confirmText: '사용중지',
      onConfirm: (reason) => saveUse('N', reason, `“${row.name}” 프로그램을 사용중지했습니다.`),
    })
  }
  function resume() {
    const row = state.original
    openConfirmDialog(modal, { title: '프로그램 다시 사용', lines: ['프로그램 1건을 다시 사용합니다. 연결된 메뉴와 API를 바로 쓸 수 있습니다.'], confirmText: '다시 사용', onConfirm: () => saveUse('Y', '', `“${row.name}” 프로그램을 다시 사용합니다.`) })
  }
  function openDelete() {
    const row = state.original
    if (row.menuCode) {
      openConfirmDialog(modal, {
        title: '프로그램 삭제', lines: [`! 연결 메뉴 ${linkedMenuCount(row)}건이 남아 있어 삭제할 수 없습니다.`, '먼저 연결을 풀거나, 삭제 대신 [사용중지]를 이용해 주세요.'],
        confirmText: '연결 메뉴 보기', onConfirm: () => setTab('menu'),
      })
      return
    }
    openReasonDialog(modal, {
      title: '프로그램 삭제',
      lines: [`프로그램 1건을 삭제합니다. 삭제하면 되돌릴 수 없습니다.  ${row.name} (${row.code})`, `연결 메뉴 ${linkedMenuCount(row)}건    호출 API ${(row.mappings || []).length}건`],
      quick: ['쓰지 않는 프로그램 정리', '중복 등록', '잘못 등록'], reasonLabel: '처리 사유', confirmText: '삭제', danger: true,
      onConfirm: async () => {
        try {
          await store.remove(row.id)
          feedback.show(`“${row.name}” 프로그램을 삭제했습니다.`)
          state.selectedId = null; state.draft = null; state.original = null
          await load()
        } catch (error) { feedback.show(error.message, true) }
      },
    })
  }

  // ---------- 선택 · 신규 · 복사 ----------
  function openDraft({ row = null, draft }) {
    state.selectedId = row ? row.id : null
    state.original = row ? globalThis.structuredClone(row) : null
    state.draft = draft
    state.tab = 'basic'
    state.showErrors = false
    renderList()
    renderTitle()
    renderTabs()
    renderBody()
    renderFooter()
  }
  const reloadSelected = () => {
    const row = state.rows.find((item) => item.id === state.selectedId)
    if (row) openDraft({ row, draft: makeDraft(row) })
    else if (isNew()) openDraft({ draft: blankDraft(state.filter.business || 'AMM') })
  }
  /** 저장하지 않은 변경이 있으면 먼저 물어본다. */
  const guard = (go) => { if (dirty()) openUnsavedDialog(modal, changeLabels().length, go); else go() }
  function selectRow(row) { guard(() => openDraft({ row, draft: makeDraft(row) })) }

  newButton.addEventListener('click', () => guard(() => openDraft({ draft: blankDraft(state.filter.business || 'AMM') })), { signal })
  copyButton.addEventListener('click', () => {
    const row = state.rows.find((item) => item.id === state.selectedId)
    if (!row) { feedback.show('복사할 프로그램을 먼저 선택해 주세요.', true); return }
    guard(() => openDraft({ draft: copyDraft(row) }))
  }, { signal })
  excelButton.addEventListener('click', async () => {
    if (preview) { feedback.show('운영 모드에서 엑셀을 내려받을 수 있습니다.'); return }
    const { type, useYn, business, keyword } = state.filter
    const values = { progType: type, useYn, bizCd: business, keyword }
    const query = new URLSearchParams(Object.entries(values).filter(([, value]) => value))
    excelButton.disabled = true
    try {
      const file = await request(`amm/programs/excel?${query}`, { signal, responseType: 'blob', expectedContentType: 'spreadsheetml.sheet' })
      downloadBlob(file, 'programs.xlsx')
    } catch (error) { feedback.show(error.message || '엑셀을 내려받지 못했습니다.', true) }
    finally { if (!signal?.aborted) excelButton.disabled = false }
  }, { signal })

  async function load(selectCode) {
    try {
      state.rows = await store.list({})
      if (signal.aborted) return
      const found = state.rows.find((row) => row.code === selectCode) || state.rows[0] || null
      renderList()
      if (found) openDraft({ row: found, draft: makeDraft(found) })
      else { state.selectedId = null; state.draft = null; showEmpty() }
    } catch (error) { if (!signal.aborted) feedback.show(error.message, true) }
  }

  // ---------- 도움말 · Ctrl+S ----------
  const helpButton = Array.from(document.querySelectorAll('button')).find((node) => /도움말/.test(node.textContent))
  helpButton?.addEventListener('click', () => openHelp(modal), { signal })
  document.addEventListener('keydown', (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 's' || !dirty()) return
    event.preventDefault()
    onSave()
  }, { signal })

  container.append(element('div', { className: 'portal-page' }, [
    ...pageHeader(route, '화면·API·배치 프로그램을 등록하고, 화면의 지원 버튼과 호출 API를 관리합니다.', preview),
    feedback.node,
    element('div', { className: 'role-mgt-page prog-mgt-page' }, [element('section', { className: 'search-box' }, [searchForm]), split, footer]),
  ]), modal.element)
  renderList()
  showEmpty()
  void load()
  return () => {}
}
