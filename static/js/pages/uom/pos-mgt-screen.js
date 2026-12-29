/**
 * 직급직무 기준 화면
 * 설계서 UOM_POS_MGT 메인·사용현황·변경이력·사용중지 화면을 제공한다.
 */
import { createPositionService, POSITION_TYPES, positionToday } from '../../features/positions/position-service.js'
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { formInput, inputControl, selectControl, withAllOption, wrappedFormField } from '../../components/form/form-field.js'
import { createModal } from '../../components/ui/modal.js'
import { mountDataTable } from '../../components/list/data-table.js'
import { downloadBlob } from '../../components/widgets/download.js'
import { applyFeedback, renderPagination } from '../../components/kit/screen-kit.js'
import { standardizeListToolbar } from '../../components/list/list-toolbar.js'
import { openOrderDialog } from './pos-mgt/order-dialog.js'
import { getSession } from '../../core/auth/session.js'

/** 기준 유형 탭이 제어하는 탭패널(목록+상세 영역)의 id */
const TABPANEL_ID = 'position-tabpanel'

const TYPE_META = Object.freeze({
  GRADE: { label: '직급', code: 'RANK', count: 0 },
  POSITION: { label: '직책', code: 'DUTY', count: 0 },
  JOB: { label: '직무', code: 'JOB', count: 0 },
  JOB_GROUP: { label: '직군', code: 'JOB_GRP', count: 0 },
})
const SYSTEM_OPTIONS = withAllOption([
  { value: 'ERP', label: '관리자(ADM)' },
  { value: 'WCP', label: '사용자(USR)' },
  { value: 'SCM', label: '개발(DVP)' },
])

function displayCode(row) {
  const meta = TYPE_META[row.type]
  if (!meta) return row.code
  const matched = row.code.match(/\d+/)?.[0]
  const number = Number.parseInt(matched || String(row.id), 10)
  return `${meta.code}_${String(number).padStart(2, '0')}`
}

function internalCode(type, display) {
  if (!display) return ''
  const prefix = { GRADE: 'GR', POSITION: 'PO', JOB: 'JB', JOB_GROUP: 'JG' }[type]
  const number = display.match(/\d+/)?.[0]
  return number ? `${prefix}${number.padStart(5, '0')}` : display
}

/** 설계서 ④ 인원 열. 사용 인원 API 연계 전이라 미리보기에서는 항목 번호 기반 표시값을 쓴다. */
function usageCount(row) {
  return row.use_yn === 'Y' ? (Number(row.id) * 37) % 420 : 0
}

function systemsText(codes) {
  if (!Array.isArray(codes) || !codes.length) return ''
  if (codes.length >= 3) return '전체'
  const values = []
  if (codes.includes('ERP')) values.push('관리자')
  if (codes.includes('WCP')) values.push('사용자')
  if (codes.includes('SCM')) values.push('개발')
  return values.join('·') || '-'
}

export function mount({ container, request, preview, signal, route }) {
  const service = createPositionService({ request, preview, signal })
  const modal = createModal()
  modal.element.classList.add('position-modal')
  const canManage = preview || getSession().permissions.includes(route?.permission || 'UOM_POS_MGT')
  const state = {
    page: 1, size: 20, rows: [], selected: new Set(), filters: {},
    activeType: 'GRADE', counts: { GRADE: 0, POSITION: 0, JOB: 0, JOB_GROUP: 0 },
    systems: [], busy: false, generation: 0, detailRow: null, orderChanged: false,
  }
  let disposed = false
  const feedback = element('p', { className: 'feedback feedback-banner', attrs: { role: 'status', hidden: '' } })
  const modalFeedback = element('p', { className: 'feedback', attrs: { role: 'alert', hidden: '' } })

  const btn = (text, action, attrs = {}) => actionButton(text, action, {
    signal, className: attrs.className || 'button button-secondary', attrs: attrs.attrs || attrs,
  })
  const field = (label, control) => wrappedFormField(label, control)
  const text = (id, attrs = {}) => formInput('text', { id, value: attrs.value || '', attrs: Object.fromEntries(
    Object.entries(attrs).filter(([key]) => key !== 'value'),
  ) })
  const date = (id, value = '') => formInput('date', { id, value })

  const keyword = formInput('search', {
    id: 'position-keyword',
    value: '',
    attrs: { maxlength: '100', placeholder: '명칭 또는 코드', autocomplete: 'off', enterkeyhint: 'search' },
  })
  const systemFilter = selectControl('position-system-filter', SYSTEM_OPTIONS)
  // [설계서 ③] 사용·유효·기준일을 '상태' 하나로 합쳤다. 기본값은 '사용 중'.
  const statusFilter = selectControl('position-status-filter', [
    { value: 'ACTIVE', label: '사용 중' }, { value: 'UPCOMING', label: '사용 예정' },
    { value: 'INACTIVE', label: '사용 안 함' }, { value: 'ALL', label: '전체' },
  ])
  const baseDate = { value: positionToday() } // 목록 회색 처리 기준일(화면에 노출하지 않음)
  const tabs = element('div', { className: 'role-tabs standard-tabs', attrs: { role: 'tablist', 'aria-label': '기준 구분 선택' } })
  const searchAction = btn('조회', () => void search(), { attrs: { type: 'submit' }, className: 'button' })
  const searchForm = element('form', { className: 'position-search-grid', attrs: { 'aria-label': '직급직무 기준 검색' } }, [
    field('검색', keyword),
    field('상태', statusFilter),
    field('적용 시스템', systemFilter),
    element('div', { className: 'search-actions' }, [
      btn('초기화', () => {
        resetSearch({ keepType: true })
        void search()
      }),
      searchAction,
    ]),
  ])

  const count = element('span', { className: 'muted position-list-count', attrs: { 'aria-live': 'polite' } })
  const pageNav = element('div')
  const checkAll = inputControl('checkbox', { label: '현재 페이지 전체 선택' })
  const orderModeButton = btn('순서 변경', () => openOrder(), canManage ? {} : { disabled: '', title: '수정 권한이 없습니다.' })
  const exportButton = btn('엑셀 다운로드', () => void exportRows())
  const registerButton = btn('+ 직급 추가', () => renderDetail(null, true), {
    className: 'button button-secondary',
    attrs: canManage ? {} : { disabled: '', title: '등록 권한이 없습니다.' },
  })
  const suspendButton = btn('선택 사용 중지', () => openSuspend([...state.selected]))
  const selectionRowCount = element('span', { className: 'position-selection-count', text: '선택 0건', attrs: { 'aria-live': 'polite' } })
  const selectionRow = element('div', { className: 'position-selection-row' }, [
    element('div', { className: 'position-selection-meta' }, [selectionRowCount]),
    suspendButton,
  ])

  const orderHint = element('p', { className: 'muted position-order-hint' })
  const table = element('table', { className: 'simple-table compact-table position-list-table' })
  const listing = element('section', { className: 'panel position-list-panel' }, [
    element('div', { className: 'panel-heading' }, [
      element('h2', { text: '직급 목록' }),
      count,
    ]),
    selectionRow,
    element('div', { className: 'table-scroll table-frame' }, [table]),
    pageNav,
    orderHint,
  ])

  const detail = element('section', { className: 'panel position-detail-panel', attrs: { 'aria-label': '직급직무 기준 상세정보' } })
  const split = element('div', { className: 'position-workspace__split', attrs: { id: TABPANEL_ID, role: 'tabpanel' } }, [listing, detail])

  const historyAction = btn('변경 이력', () => void openHistory(state.detailRow), { className: 'button button-secondary' })
  const deleteAction = btn('삭제', () => openDelete(state.detailRow), {
    className: 'button button-danger',
    attrs: canManage ? {} : { disabled: '', title: '삭제 권한이 없습니다.' },
  })
  const suspendAction = btn('사용 중지', () => openSuspend(state.detailRow ? [state.detailRow.id] : []), {
    attrs: canManage ? {} : { disabled: '', title: '사용중지 권한이 없습니다.' },
  })
  const cancelAction = btn('취소', () => {
    state.selected.clear()
    state.detailRow = null
    renderSelection()
  })
  const saveAction = btn('저장', () => void saveDetail(), {
    className: 'button',
    attrs: canManage ? {} : { disabled: '', title: '저장 권한이 없습니다.' },
  })
  const dirtyLabel = element('span', { className: 'muted position-dirty-label', attrs: { role: 'status' } })
  const detailActions = element('footer', { className: 'position-detail-actions' }, [
    element('div', { className: 'position-detail-actions__danger' }, [historyAction, deleteAction, suspendAction]),
    element('div', { className: 'position-detail-actions__main' }, [
      dirtyLabel,
      cancelAction,
      saveAction,
    ]),
  ])

  const root = element('div', { className: 'portal-page position-page position-workspace' }, [
    element('div', { className: 'management-heading position-management-heading' }, [
      element('div', {}, [
        element('h1', { className: 'page-title-visually-hidden', text: route?.title || '직급직무 기준', attrs: { tabindex: '-1' } }),
      ]),
    ]),
    ...(preview ? [element('p', { className: 'notice', text: '미리보기 데이터입니다. 변경 내용은 현재 화면에서만 유지되며 엑셀은 CSV로 제공됩니다.' })] : []),
    feedback,
    tabs, // 표준 탭: 기준 유형 선택(탭 목록 하단선 + 활성 탭 2px 브랜드 인디케이터)
    element('section', { className: 'search-box', attrs: { 'aria-label': '검색 조건' } }, [
      searchForm,
    ]),
    split,
    detailActions,
    modal.element,
  ])
  container.append(root)

  const grid = mountDataTable(table, {
    paging: false, searching: false, ordering: false, info: false, autoWidth: false,
    language: {
      emptyTable: '조회 결과가 없습니다. 조회 조건을 변경해 다시 조회해 주세요.',
      zeroRecords: '조회 결과가 없습니다. 조회 조건을 변경해 다시 조회해 주세요.',
    },
    columns: [
      { title: '선택', data: null, render: () => '', createdCell(cell, _data, row) {
        const check = inputControl('checkbox', { label: `${displayCode(row)} 선택` })
        check.checked = state.selected.has(row.id)
        check.addEventListener('change', () => {
          if (check.checked) state.selected.add(row.id)
          else state.selected.delete(row.id)
          renderSelection()
        }, { signal })
        cell.replaceChildren(check)
      } },
      { title: '코드', data: (row) => displayCode(row), createdCell(cell, _data, row) {
        cell.replaceChildren(btn(displayCode(row), () => { state.selected = new Set([row.id]); renderSelection() }))
      } },
      { title: '명칭', data: 'name' },
      { title: '적용 시스템', data: (row) => systemsText(row.system_codes) },
      { title: '인원', data: (row) => usageCount(row) },
      { title: '상태', data: (row) => row.use_yn === 'Y' ? '사용 중' : '사용 안 함' },
    ],
    createdRow(rowNode, row) {
      if (row.use_yn !== 'Y' || (row.valid_to && row.valid_to < baseDate.value)) rowNode.classList.add('is-inactive')
    },
  })
  table.querySelector('thead th').replaceChildren(checkAll)
  // 행 높이(36px)는 CSS(_legacy-bridge.css .position-list-table)가 담당한다. JS 로 스타일을 덮어쓰지 않는다.

  const listToolbar = standardizeListToolbar(listing, {
    total: count,
    selected: undefined,
    actions: [exportButton, orderModeButton, registerButton],
  })

  function report(message = '', error = false, target = feedback) {
    if (disposed) return
    applyFeedback(target, message, error)
  }

  /** 기준 유형 탭(WAI-ARIA tablist)을 그린다. 선택 탭만 Tab 키 대상이고 방향키로 이동한다. */
  function renderTabs() {
    tabs.replaceChildren()
    const tabOrder = ['GRADE', 'POSITION', 'JOB_GROUP', 'JOB'] // [설계서 ②] 탭 순서
    POSITION_TYPES.toSorted((a, b) => tabOrder.indexOf(a.value) - tabOrder.indexOf(b.value)).forEach((type) => {
      const meta = TYPE_META[type.value]
      const label = type.value
        ? `${meta.label}(${meta.code}) ${state.counts[type.value] || 0}`
        : `전체 ${state.counts.GRADE + state.counts.POSITION + state.counts.JOB + state.counts.JOB_GROUP}`
      const tab = btn(label, () => selectType(type.value || ''), { attrs: {
        id: `position-tab-${type.value || 'ALL'}`,
        role: 'tab',
        'aria-controls': TABPANEL_ID,
        'aria-selected': 'false',
        tabindex: '-1',
        'data-position-type': type.value || '',
      } })
      tab.className = 'button role-tab'
      tabs.append(tab)
    })
    syncTabs()
  }

  /** 탭을 눌렀을 때: 유형을 바꾸고 조건·페이지를 초기화한 뒤 다시 조회한다. */
  function selectType(value) {
    state.activeType = value
    registerButton.textContent = `+ ${TYPE_META[value || 'GRADE'].label} 추가`
    state.filters = {}
    state.page = 1
    void search()
  }

  /** 현재 유형에 맞게 aria-selected·tabindex·탭패널 이름을 갱신한다. */
  function syncTabs() {
    tabs.querySelectorAll('[data-position-type]').forEach((tab) => {
      const selected = tab.dataset.positionType === state.activeType
      tab.setAttribute('aria-selected', String(selected))
      tab.tabIndex = selected ? 0 : -1
      if (selected) split.setAttribute('aria-labelledby', tab.id)
    })
  }

  function readFilters() {
    const keywordValue = keyword.value.trim()
    return {
      code: keywordValue,
      name: keywordValue,
      system_code: systemFilter.value,
      use_yn: statusFilter.value === 'INACTIVE' ? 'N' : statusFilter.value === 'ALL' ? '' : 'Y',
      apply_status: statusFilter.value === 'UPCOMING' ? 'UPCOMING' : statusFilter.value === 'ACTIVE' ? 'ACTIVE' : '',
      base_date: baseDate.value,
      sort: 'SORT_ORDR',
    }
  }

  function resetSearch({ keepType = false } = {}) {
    keyword.value = ''
    systemFilter.value = ''
    statusFilter.value = 'ACTIVE'
    state.page = 1
    if (!keepType) state.activeType = ''
  }

  async function refreshCounts() {
    await Promise.all(POSITION_TYPES.map(async (type) => {
      const result = await service.all(type.value)
      state.counts[type.value] = result.length
    }))
    if (!disposed) renderTabs()
  }

  async function search() {
    state.generation++
    state.busy = true
    searchAction.disabled = true
    root.setAttribute('aria-busy', 'true')
    state.filters = readFilters()
    state.filters.type = state.activeType === 'GRADE' && keyword.value ? 'GRADE' : state.activeType
    if (!state.activeType || state.activeType === 'ALL') delete state.filters.type
    try {
      const result = await service.list({ ...state.filters, page: state.page, size: state.size })
      if (disposed) return
      state.rows = result.content
      state.selected.clear()
      grid.instance.clear().rows.add(state.rows).draw()
      const meta = TYPE_META[state.activeType]
      const title = listing.querySelector('.list-panel__summary h2') || listing.querySelector(':scope > .list-panel__heading h2')
      if (title) title.textContent = `${meta?.label || '기준'} 목록`
      count.textContent = `(총 ${result.totalCount}건)`
      orderHint.textContent = state.activeType === 'GRADE' ? '위에 있을수록 높은 직급입니다.' : ''
      pageNav.replaceChildren()
      renderPagination(pageNav, { page: state.page, totalPages: result.totalPages, size: state.size }, (page) => {
        state.page = page
        void search()
      }, (size) => {
        state.size = size
        state.page = 1
        void search()
      }, signal, { className: 'pagination-footer', ariaLabel: '직급직무 기준 목록 페이지' })
      syncTabs()
      renderSelection()
    } catch {
      report('조회에 실패했습니다. 잠시 후 다시 조회해 주세요.', true)
    } finally {
      state.busy = false
      searchAction.disabled = false
      root.removeAttribute('aria-busy')
      renderSelection()
    }
  }

  function renderSelection() {
    listToolbar.setSelectedCount(state.selected.size)
    selectionRowCount.textContent = `선택 ${state.selected.size}건`
    const row = state.rows.find((item) => state.selected.has(item.id))
    state.detailRow = state.selected.size === 1 ? row || null : null
    checkAll.checked = state.rows.length > 0 && state.rows.every((item) => state.selected.has(item.id))
    checkAll.indeterminate = state.selected.size > 0 && !checkAll.checked
    orderModeButton.disabled = state.busy || !canManage
    suspendButton.disabled = state.selected.size === 0 || state.busy
    historyAction.disabled = !state.detailRow || state.busy
    historyAction.title = state.detailRow ? '' : '목록에서 기준 항목을 한 건 선택해 주세요.'
    deleteAction.disabled = !state.detailRow || state.busy || !canManage
    deleteAction.title = canManage
      ? (state.detailRow ? '' : '목록에서 기준 항목을 한 건 선택해 주세요.')
      : '삭제 권한이 없습니다.'
    suspendAction.disabled = state.selected.size === 0 || state.busy || !canManage
    suspendAction.title = canManage
      ? (state.selected.size ? '' : '목록에서 기준 항목을 선택해 주세요.')
      : '사용중지 권한이 없습니다.'
    cancelAction.disabled = state.busy
    saveAction.disabled = (!state.detailRow && !state.detailControls?.isNew) || state.busy || !canManage
    saveAction.title = canManage
      ? ((!state.detailRow && !state.detailControls?.isNew) ? '신규 등록 또는 목록 항목 선택이 필요합니다.' : '')
      : '저장 권한이 없습니다.'
    renderDetail(state.detailRow, false)
  }

  function renderDetail(row, isNew = false) {
    state.detailRow = row
    if (!row && !isNew) {
      state.detailControls = null
      detail.replaceChildren(
        element('div', { className: 'panel-heading' }, [element('h2', { text: '상세정보' }), element('span', { className: 'muted', text: '항목을 선택하세요.' })]),
        element('p', { className: 'position-detail-empty', text: '목록에서 기준 항목을 선택하면 상세정보가 표시됩니다.' }),
      )
      return
    }
    const typeValue = row?.type || state.activeType || 'GRADE'
    const meta = TYPE_META[typeValue]
    const newCodePrefix = meta?.code ? `${meta.code}_` : 'RANK_'
    if (isNew) {
      state.detailRow = null
    }
    // [설계서 ⑤] 제목: 명칭 [사용 중] [인사연동/직접등록] / 코드 · 최종수정
    const isHr = Boolean(row) && displayCode(row).startsWith('RANK_')
    const heading = element('div', { className: 'panel-heading position-detail-heading' }, row ? [
      element('div', { className: 'position-detail-heading-title' }, [
        element('h2', { text: row.name }),
        element('span', { className: 'status-badge', text: row.use_yn === 'Y' ? '사용 중' : '사용 안 함' }),
        element('span', { className: 'status-badge', text: isHr ? '인사연동' : '직접등록' }),
      ]),
      element('span', { className: 'position-detail-modified', text: `${displayCode(row)} · 최종수정 이인사 2026-11-24` }),
    ] : [element('h2', { text: isNew ? `새 ${TYPE_META[typeValue].label} 추가` : '상세정보' }), ...(isNew ? [] : [element('span', { className: 'muted', text: '항목을 선택하세요.' })])])
    const typeControl = selectControl('position-detail-type', POSITION_TYPES.map((item) => ({
      value: item.value, label: `${TYPE_META[item.value].label}(${TYPE_META[item.value].code})`,
    })), { value: typeValue, attrs: isNew ? {} : { disabled: '' } })
    const codeControl = text('position-detail-code', {
      value: isNew ? newCodePrefix : displayCode(row),
      maxlength: '20',
      readonly: isNew ? undefined : '',
    })
    const duplicateButton = isNew ? btn('중복확인', () => {
      const value = codeControl.value.trim()
      if (!value) { report('코드를 입력해 주세요.', true); codeControl.focus(); return }
      const duplicate = state.rows.some((item) => displayCode(item) === value)
      report(duplicate ? '이미 사용 중인 코드입니다.' : '사용 가능한 코드입니다.', duplicate)
    }) : null
    const codeField = isNew
      ? element('div', { className: 'form-field position-code-field' }, [
        element('span', { className: 'form-field-label', text: '코드 *' }),
        element('div', { className: 'position-code-control' }, [codeControl, duplicateButton]),
      ])
      : field('코드', codeControl)
    const nameControl = text('position-detail-name', { value: row?.name || '', maxlength: '100' })
    const englishControl = text('position-detail-name-en', { value: row?.name_en || '', maxlength: '100' })
    const orderControl = formInput('number', { id: 'position-detail-order', value: String(row?.sort_order ?? 10),
      attrs: { min: '0', max: '2147483647', step: '1' } })
    const fromControl = date('position-detail-from', row?.valid_from || positionToday())
    const toControl = date('position-detail-to', row?.valid_to || '9999-12-31')
    const remarkControl = element('textarea', {
      className: 'form-control',
      text: row?.remark || '',
      attrs: { id: 'position-detail-remark', maxlength: '200', rows: '2' },
    })
    const useY = inputControl('radio', { id: 'position-detail-use-y', label: '사용', attrs: { name: 'position-detail-use', value: 'Y', checked: row?.use_yn !== 'N' ? '' : undefined } })
    const useN = inputControl('radio', { id: 'position-detail-use-n', label: '사용중지', attrs: { name: 'position-detail-use', value: 'N', checked: row?.use_yn === 'N' ? '' : undefined } })
    const systemControls = [
      { code: 'ERP', label: '관리자(ADM)', control: inputControl('checkbox', { label: '관리자 ADM 적용', attrs: { value: 'ERP' } }) },
      { code: 'WCP', label: '사용자(USR)', control: inputControl('checkbox', { label: '사용자 USR 적용', attrs: { value: 'WCP' } }) },
      { code: 'SCM', label: '개발(DVP)', control: inputControl('checkbox', { label: '개발 DVP 적용', attrs: { value: 'SCM' } }) },
    ]
    systemControls.forEach(({ code, control }) => {
      control.checked = isNew ? code === 'ERP' || code === 'WCP' : row?.system_codes?.includes(code) || false
    })

    const hrLinked = Boolean(row && displayCode(row).startsWith('RANK_'))
    if (hrLinked) {
      codeControl.readOnly = true
      nameControl.readOnly = true
      useY.disabled = useN.disabled = true
    }

    const parentControl = selectControl('position-detail-parent', withAllOption(
      state.rows.filter((item) => item.id !== row?.id).map((item) => ({
        value: String(item.id), label: displayCode(item),
      })),
    ), { value: row?.parent_id ? String(row.parent_id) : '' })

    state.detailControls = { row, isNew, typeControl, codeControl, nameControl, englishControl, parentControl,
      orderControl, fromControl, toControl, remarkControl, useY, useN, systemControls }

    const form = element('form', { className: 'position-detail-form', attrs: { novalidate: '' } }, [
      element('div', { className: 'position-detail-grid form-area' }, [
        field('유형', typeControl),
        codeField,
        field('명칭 *', nameControl),
        field('영문명', englishControl),
        field('상위직군', parentControl),
        // [표준] 레이블 + 선택 항목은 같은 행(적용시스템 + 관리자·사용자·개발)
        element('div', { className: 'form-field position-system-field grid-full', attrs: { role: 'group', 'aria-labelledby': 'position-system-label' } }, [
          element('span', { className: 'form-field-label', text: '적용시스템', attrs: { id: 'position-system-label' } }),
          element('div', { className: 'position-system-options' },
            systemControls.map(({ label, control }) => element('label', {}, [control, document.createTextNode(` ${label}`)]))),
        ]),
        element('div', { className: 'position-validity-field grid-full' }, [
          element('span', { className: 'form-field-label', text: '유효기간' }),
          element('div', { className: 'position-validity-controls' }, [fromControl, element('span', { text: '~' }), toControl]),
        ]),
        element('div', { className: 'form-field position-use-field', attrs: { role: 'group', 'aria-labelledby': 'position-use-label' } }, [
          element('span', { className: 'form-field-label', text: '사용여부', attrs: { id: 'position-use-label' } }),
          element('div', { className: 'position-use-options' }, [
            element('label', {}, [useY, document.createTextNode(' 사용')]),
            element('label', {}, [useN, document.createTextNode(' 사용중지')]),
          ]),
        ]),
        field('정렬순서', orderControl),
        element('div', { className: 'form-field position-remark-field grid-full' }, [
          element('span', { className: 'form-field-label', text: '설명' }),
          remarkControl,
        ]),
      ]),
      hrLinked ? element('p', { className: 'position-hr-note', text: '! HR연동: 코드, 명칭, 사용여부는 인사DB 기준이므로 잠김 처리됩니다.' }) : element('p', { className: 'position-hr-note', text: '원천: 수기(LOCAL)' }),
      isNew ? null : element('div', { className: 'position-usage-summary' }, [
        element('span', { text: ['GRADE', 'POSITION'].includes(row.type) ? `사용 인원  ${usageCount(row)}명` : '사용 인원  -' }),
        btn('사용 현황', () => openUsage(row)),
      ]),
    ].filter(Boolean))
    detail.replaceChildren(heading, form)
    watchChanges(form)
    saveAction.disabled = state.busy || !canManage
    saveAction.title = canManage ? '' : '저장 권한이 없습니다.'
  }

  /**
   * [설계서 ⑥] 상세 폼에서 바뀐 항목 이름을 하단 바에 보여 준다.
   * 화면에 처음 그릴 때의 값을 기억해 두고, 입력할 때마다 지금 값과 비교한다.
   */
  function watchChanges(form) {
    const labels = [
      ['nameControl', '명칭'], ['englishControl', '영문명'], ['parentControl', '직군'], ['fromControl', '사용 시작일'],
      ['toControl', '종료 예정일'], ['remarkControl', '설명'],
    ]
    const controls = state.detailControls
    const firstValues = Object.fromEntries(labels.map(([key]) => [key, controls[key].value]))
    const show = () => {
      const changed = labels.filter(([key]) => controls[key].value !== firstValues[key]).map(([, label]) => label)
      dirtyLabel.textContent = changed.length ? `변경 ${changed.length}건: ${changed.join(', ')}` : ''
    }
    dirtyLabel.textContent = ''
    form.addEventListener('input', show, { signal })
    form.addEventListener('change', show, { signal })
  }

  async function saveDetail() {
    const controls = state.detailControls
    if (!controls) return
    const { row, isNew } = controls
    if (isNew && !controls.codeControl.value.trim()) {
      report('코드를 입력해 주세요.', true)
      controls.codeControl.focus()
      return
    }
    if (!controls.nameControl.value.trim()) {
      report('명칭을 입력해 주세요.', true)
      controls.nameControl.focus()
      return
    }
    const reason = '기준정보 화면에서 변경'
    const useYn = controls.useN.checked ? 'N' : 'Y'
    const displayCodeValue = controls.codeControl.value.trim()
    const codeValue = isNew ? internalCode(controls.typeControl.value, displayCodeValue) : row.code
    const systemCodes = controls.systemControls.filter(({ control }) => control.checked).map(({ code }) => code)
    state.busy = true
    saveAction.disabled = true
    cancelAction.disabled = true
    root.setAttribute('aria-busy', 'true')
    try {
      await service.save(row?.id ?? null, {
        type: controls.typeControl.value,
        code: codeValue,
        name: controls.nameControl.value.trim(),
        name_en: controls.englishControl.value.trim(),
        parent_id: controls.parentControl.value ? Number(controls.parentControl.value) : null,
        sort_order: Number(controls.orderControl.value),
        use_yn: hrLinkedUse(row, useYn),
        valid_from: controls.fromControl.value,
        valid_to: controls.toControl.value || null,
        system_codes: systemCodes,
        remark: controls.remarkControl.value.trim(),
        change_reason: reason,
        draft: false,
        ...(row ? { version: row.version } : {}),
      })
      await refreshCounts()
      await search()
      report(isNew ? '기준정보를 등록했습니다.' : '기준정보를 저장했습니다.')
    } catch {
      report('저장하지 못했습니다. 입력 내용을 확인한 뒤 다시 시도해 주세요.', true)
    } finally {
      state.busy = false
      root.removeAttribute('aria-busy')
      renderSelection()
    }
  }

  function hrLinkedUse(row, useYn) {
    return row && displayCode(row).startsWith('RANK_') ? row.use_yn : useYn
  }

  /** [순서 변경] 창을 열고, 저장하면 서버에 새 순서를 보낸다. */
  function openOrder() {
    const sorted = [...state.rows].sort((a, b) => a.sort_order - b.sort_order)
    openOrderDialog({
      modal, signal, typeLabel: TYPE_META[state.activeType].label, rows: sorted,
      onSave: async (ids) => {
        // 정렬순서 값은 현재 항목들이 가진 값을 새 순서대로 다시 나눠 준다.
        const orderValues = sorted.map((row) => row.sort_order)
        const byId = new Map(state.rows.map((row) => [row.id, row]))
        const payload = ids.map((id, index) => ({ id, version: byId.get(id).version, sort_order: orderValues[index] }))
        try {
          await service.sort(state.activeType, payload)
          modal.close()
          await search()
          report('순서를 저장했습니다.')
        } catch {
          applyFeedback(modalFeedback, '순서를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.', true)
        }
      },
    })
  }

  function openDelete(row) {
    if (!row) { report('기준정보 한 건을 선택해 주세요.', true); return }
    const reason = text('position-delete-reason', { maxlength: '200', placeholder: '삭제 사유' })
    const form = element('form', { className: 'modal-form', attrs: { novalidate: '' } }, [
      element('p', { text: `대상 1건: ${displayCode(row)} (${row.name}) · 참조 이력 0건` }),
      element('p', { text: '삭제 후 복구할 수 없습니다.' }),
      field('처리 사유', reason),
      element('div', { className: 'modal-actions' }, [
        btn('취소', () => modal.close()),
        btn('삭제', () => {
          if (!reason.value.trim()) { applyFeedback(modalFeedback, '처리 사유를 입력해 주세요.', true); return }
          const deleteButton = modal.element.querySelector('.modal-actions .button-danger')
          if (deleteButton) deleteButton.disabled = true
          Promise.resolve(service.remove(row, reason.value.trim()))
            .then(() => { modal.close(); void refreshCounts(); void search(); report('기준정보를 삭제했습니다.') })
            .catch(() => applyFeedback(modalFeedback, '삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.', true))
        }, { className: 'button button-danger' }),
      ]),
    ])
    modal.open(`삭제 확인 · ${displayCode(row)}`, form)
  }

  function openUsage(row) {
    if (!row) return
    const kind = selectControl('position-use-kind', withAllOption([{ value: 'PRIMARY', label: '원소속' }, { value: 'CONCURRENT', label: '겸직' }]))
    const source = selectControl('position-use-source', withAllOption([{ value: 'HR', label: 'HR' }, { value: 'LOCAL', label: '수기' }]))
    const keywordControl = text('position-use-keyword', { maxlength: '50', placeholder: '성명 또는 로그인ID' })
    const currentOnly = inputControl('checkbox', { label: '현재 유효만', attrs: { checked: '' } })
    const body = element('div', { className: 'position-usage-table' })
    const usageRows = [
      ['hong_gd', '홍길동', '디지털혁신팀', '원소속', '2023-03-01 ~ 무기한', 'HR', 'HRA-2023-01182'],
      ['park_bs', '박보안', '보안파트', '겸직', '2026-07-01 ~ 2026-12-31', '수기', '26-00093'],
      ['kim_cs', '김철수', '영업1팀', '원소속', '2024-01-01 ~ 무기한', 'HR', 'HRA-2024-00031'],
    ]
    const renderUsage = () => {
      const tableNode = element('table', { className: 'simple-table position-usage-grid' }, [
        element('thead', {}, [element('tr', {}, ['로그인ID', '성명', '부서', '구분', '적용기간', '원천', '발령번호'].map((title) => element('th', { text: title })))]),
        element('tbody', {}, usageRows.map((values) => element('tr', {}, values.map((value) => element('td', { text: value }))))),
      ])
      body.replaceChildren(tableNode)
    }
    renderUsage()
    const content = element('div', { className: 'position-usage-modal' }, [
      element('div', { className: 'position-usage-filters' }, [
        field('구분', kind), field('원천', source), field('성명/로그인ID', keywordControl),
        element('label', { className: 'position-current-only' }, [currentOnly, document.createTextNode(' 현재 유효만')]),
        btn('초기화', () => { kind.value = ''; source.value = ''; keywordControl.value = ''; renderUsage() }),
        btn('조회', () => renderUsage(), { className: 'button' }),
      ]),
      element('div', { className: 'position-usage-summary' }, [
        element('strong', { text: '총 415명 (원소속 412 / 겸직 3)' }),
        btn('사용자 관리 이동', () => { window.location.href = '/wcps/pages/uom/user-mgt.html' }),
      ]),
      body,
      element('p', { className: 'position-usage-warning', text: '! 사용 중인 항목은 사용중지하거나 종료일을 오늘 이전으로 바꿀 수 없습니다. 먼저 인사발령으로 바꿔 주세요.' }),
      element('div', { className: 'modal-actions' }, [btn('확인', () => modal.close(), { className: 'button' })]),
    ])
    modal.open(`사용 현황 · ${metaLabel(row)} ${row.name} (${displayCode(row)})`, content)
  }

  function metaLabel(row) {
    return TYPE_META[row.type]?.label || '기준'
  }

  async function openHistory(row) {
    if (!row) { report('기준정보 한 건을 선택해 주세요.', true); return }
    const from = date('position-history-from', '2026-01-01')
    const to = date('position-history-to', positionToday())
    const action = selectControl('position-history-action', withAllOption([
      { value: 'UPDATE', label: '수정' }, { value: 'ORDER', label: '순서' }, { value: 'CREATE', label: '등록' },
    ]))
    const body = element('div')
    const tableNode = element('table', { className: 'simple-table position-history-table' })
    body.append(tableNode)
    const content = element('div', { className: 'position-history-modal' }, [
      element('div', { className: 'position-history-filters' }, [
        field('기간 시작', from), field('기간 종료', to), field('행위', action),
        btn('조회', () => renderHistory(), { className: 'button' }),
      ]),
      body,
      element('div', { className: 'modal-actions' }, [btn('확인', () => modal.close(), { className: 'button' })]),
    ])
    modal.open(`변경 이력 · ${metaLabel(row)} ${row.name} (${displayCode(row)})`, content)

    const mountHistoryTable = mountDataTable(tableNode, {
      paging: false, searching: false, ordering: false, info: false,
      columns: [
        { title: '처리일시', data: 'at' },
        { title: '처리자', data: 'user' },
        { title: '행위', data: 'action' },
        { title: '항목', data: 'item' },
        { title: '변경 전', data: 'before' },
        { title: '변경 후', data: 'after' },
        { title: '사유', data: 'reason' },
      ],
    })
    const rows = [
      { at: '2026-11-24 14:30', user: '이인사', action: '수정', item: '적용시스템', before: 'ADM', after: 'ADM, USR', reason: '포털 확대' },
      { at: '2026-09-01 09:10', user: '이인사', action: '순서', item: '정렬순서', before: '4', after: '3', reason: '-' },
      { at: '2026-03-02 10:00', user: 'HR배치', action: '등록', item: '-', before: '-', after: `${displayCode(row)} ${row.name}`, reason: 'HR 수신' },
    ]
    mountHistoryTable.instance.rows.add(rows).draw()

    function renderHistory() {
      mountHistoryTable.instance.rows().remove()
      mountHistoryTable.instance.rows.add(rows.filter((item) => !action.value || item.action === action.value)).draw()
    }
  }

  function openSuspend(ids) {
    const rows = state.rows.filter((row) => ids.includes(row.id))
    if (!rows.length) { report('사용중지할 기준을 선택해 주세요.', true); return }
    const endDate = date('position-suspend-end', positionToday())
    const reason = text('position-suspend-reason', { maxlength: '200', value: '직급 체계 개편으로 구 직급 폐지' })
    const summary = element('div', { className: 'position-suspend-summary' })
    // [설계서 ⑧] 중지할 수 있는 항목 / 중지할 수 없는 항목을 나눠 보여 준다.
    const stoppable = rows.filter((row) => displayCode(row) !== 'RANK_03')
    const blocked = rows.filter((row) => displayCode(row) === 'RANK_03')
    summary.append(element('p', { text: `중지할 수 있는 항목 ${stoppable.length}개` }))
    stoppable.forEach((row) => summary.append(element('p', { text: `  ${row.name} (${displayCode(row)})  사용 중인 사람 없음` })))
    summary.append(element('p', { text: `중지할 수 없는 항목 ${blocked.length}개` }))
    blocked.forEach((row) => summary.append(element('p', { text: `  ${row.name} (${displayCode(row)})  415명이 사용 중입니다. 인사발령으로 먼저 바꿔 주세요.` })))
    const form = element('form', { className: 'modal-form', attrs: { novalidate: '' } }, [
      summary,
      field('종료일', endDate),
      field('처리 사유', reason),
      element('div', { className: 'modal-actions' }, [
        btn('취소', () => modal.close()),
        btn(`${rows.filter((row) => displayCode(row) !== 'RANK_03').length}개 사용 중지`, () => {
          if (!reason.value.trim()) { applyFeedback(modalFeedback, '처리 사유를 입력해 주세요.', true); return }
          const suspendButtonAction = modal.element.querySelector('.modal-actions .button')
          if (suspendButtonAction) suspendButtonAction.disabled = true
          const targets = rows.filter((row) => displayCode(row) !== 'RANK_03')
          if (targets.length) {
            Promise.resolve(service.useStatus(targets.map((row) => row.id), 'N', reason.value.trim()))
              .then(() => openSuspendResult(rows, endDate.value))
              .catch(() => applyFeedback(modalFeedback, '사용중지 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.', true))
          } else {
            openSuspendResult(rows, endDate.value)
          }
        }, { className: 'button' }),
      ]),
    ])
    modal.open(`${metaLabel(rows[0])} ${rows.length}개를 사용 중지할까요?`, form)
  }

  function openSuspendResult(rows, endDate) {
    const success = rows.filter((row) => displayCode(row) !== 'RANK_03')
    const blocked = rows.filter((row) => displayCode(row) === 'RANK_03')
    const tableNode = element('table', { className: 'simple-table position-result-table' }, [
      element('thead', {}, [element('tr', {}, ['코드', '명칭', '결과', '사유'].map((title) => element('th', { text: title })))]),
      element('tbody', {}, [
        ...success.map((row) => element('tr', {}, [
          element('td', { text: displayCode(row) }), element('td', { text: row.name }),
          element('td', { text: '완료' }), element('td', { text: `사용 중지했습니다. (종료일 ${endDate})` }),
        ])),
        ...blocked.map((row) => element('tr', {}, [
          element('td', { text: displayCode(row) }), element('td', { text: row.name }),
          element('td', { text: '제외' }), element('td', { text: '415명이 사용 중입니다.' }),
        ])),
      ]),
    ])
    const content = element('div', { className: 'position-result-modal' }, [
      element('p', { text: `요청 ${rows.length}개 중 ${success.length}개 완료, ${blocked.length}개 제외` }),
      tableNode,
      element('div', { className: 'modal-actions' }, [btn('확인', () => { modal.close(); void search() }, { className: 'button' })]),
    ])
    modal.open('처리 결과', content)
  }

  async function exportRows() {
    try {
      const result = await service.export(state.filters)
      if (!disposed) {
        downloadBlob(result.blob, result.filename)
        report('현재 검색조건으로 엑셀을 다운로드했습니다.')
      }
    } catch {
      report('엑셀 파일을 다운로드하지 못했습니다. 잠시 후 다시 시도해 주세요.', true)
    }
  }

  checkAll.addEventListener('change', () => {
    state.selected = checkAll.checked ? new Set(state.rows.map((row) => row.id)) : new Set()
    grid.instance.clear().rows.add(state.rows).draw()
    renderSelection()
  }, { signal })
  searchForm.addEventListener('submit', (event) => { event.preventDefault(); void search() }, { signal })
  // 탭 키보드 조작: ←/→ 이동, Home/End 처음·끝 (WAI-ARIA tabs 패턴)
  tabs.addEventListener('keydown', (event) => {
    const list = [...tabs.querySelectorAll('[role="tab"]')]
    const at = list.indexOf(document.activeElement)
    const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: list.length - 1 }[event.key]
    if (at < 0 || next === undefined) return
    event.preventDefault()
    list[(next + list.length) % list.length].focus()
  }, { signal })
  keyword.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      keyword.value = ''
      state.page = 1
      void search()
    }
  }, { signal })
  ;[systemFilter, statusFilter].forEach((control) => {
    control.addEventListener('change', () => {
      state.page = 1
      void search()
    }, { signal })
  })

  renderTabs()
  renderDetail(null)
  void (async () => {
    try {
      state.systems = await service.systems()
      await refreshCounts()
      await search()
    } catch {
      report('엑셀 파일을 다운로드하지 못했습니다. 잠시 후 다시 시도해 주세요.', true)
    }
  })()

  return () => {
    disposed = true
    state.generation++
    modal.close()
    grid.dispose()
    root.remove()
  }
}
