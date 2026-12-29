/**
 * @fileName admin-kit.js
 * @description 관리자 목록 화면(검색·페이징·상세·등록/수정·삭제·행 동작·CSV)을 설정만으로 구성한다.
 * @see pages/uom, pages/amm, pages/cim, pages/csm, pages/oam 의 설정형 화면
 * @중요기능 검색폼 생성, 목록·페이징, 모달 상세/등록/수정, 삭제 확인, 사용자 정의 행 동작, CSV 다운로드
 * @dependencies ../common/dom.js, ./button.js, ./list-toolbar.js, ./form-field.js, ./modal.js
 *               ./screen-kit.js, ./download.js, ../common/csv.js, ../common/validate.js
 *               ../config/constants.js
 * @연계API 없음; config.store 가 제공하는 list/get/save/remove 를 호출한다. (store 는 화면이 주입)
 * @history 2026.11.14 설정 기반 관리자 목록 화면 공통 키트 신규 작성
 */
import { element } from '../../common/dom.js'
import { actionButton } from '../form/button.js'
import { standardizeListToolbar } from '../list/list-toolbar.js'
import { formInput, selectControl, withAllOption, wrappedFormField } from '../form/form-field.js'
import { createModal } from '../ui/modal.js'
import { createFeedback, dataGrid, pageHeader, renderPagination, paginate } from './screen-kit.js'
import { downloadCsv } from '../widgets/download.js'
import { hasMaxLength, isRequired } from '../../common/validate.js'
import { SERVICE_UNAVAILABLE_MESSAGE } from '../../config/constants.js'

export const USE_OPTIONS = Object.freeze([{ value: 'Y', label: '사용' }, { value: 'N', label: '미사용' }])

/**
 * @name col
 * @description 행의 한 컬럼을 그대로 보여주는 열 정의를 만든다. (화면 설정 파일 간소화)
 * @param {string} title - 열 제목
 * @param {string} key - 행 객체의 속성명
 * @returns {Object} dataGrid 열 정의
 */
export const col = (title, key) => ({ title, /**
   * @description 목록의 표시값 또는 DOM 요소를 만든다.
   * @사용처 col() 내부 col.render 호출부.
   */
  
   render: (row) => String(row[key] ?? '') })

// 코드값 → 표시 이름 변환의 원본은 common/format.js 이며, 기존 import 경로 유지를 위해 다시 내보낸다.
export { optionLabel } from '../../common/format.js'

/**
 * @name cellText
 * @description 열 render 결과가 노드여도 CSV·상세 표시에 쓸 문자열로 바꾼다.
 * @param {string|Node} value - render 결과
 * @returns {string} 문자열
 */
const cellText = (value) => (value instanceof globalThis.Node ? value.textContent : String(value ?? ''))

/**
 * @name validateFields
 * @description 필드 정의(필수·길이·숫자 범위·형식)로 입력값을 서버 검증 전에 확인한다.
 * @param {Object[]} fields - 필드 정의
 * @param {Object} input - 입력값
 * @returns {void}
 * @throws {Error} 규칙을 어긴 첫 항목의 안내 문구
 */
export function validateFields(fields, input) {
  fields.forEach((field) => {
    const value = input[field.name]
    const empty = value === '' || value === null || value === undefined || Number.isNaN(value)
    if (field.required && (empty || !isRequired(value))) throw new Error(`${field.label}을(를) 입력해 주세요.`)
    if (empty) return
    if (field.type === 'number') {
      if (!Number.isInteger(value) || value < (field.min ?? 0) || value > (field.max ?? 2147483647)) {
        throw new Error(`${field.label}은(는) ${field.min ?? 0}~${field.max ?? 2147483647} 사이 정수로 입력해 주세요.`)
      }
    } else if (!hasMaxLength(value, field.max ?? 200)) {
      throw new Error(`${field.label}은(는) ${field.max ?? 200}자 이내로 입력해 주세요.`)
    }
    if (field.pattern && !field.pattern.test(String(value))) throw new Error(field.patternMessage || `${field.label} 형식이 올바르지 않습니다.`)
    if (field.options && !field.options.some((option) => option.value === value)) throw new Error(`${field.label}을(를) 선택해 주세요.`)
  })
}

/**
 * @name mountRecordScreen
 * @description 설정(config)에 맞춰 관리자 목록 화면을 그린다.
 * @param {Object} options - container, preview, signal, route 와 화면 설정 config
 * @returns {Function} 화면 종료 시 사용하는 정리 함수
 */
export function mountRecordScreen({ container, preview, signal, route, config }) {
  const {
    description, store, filters = [], columns, fields = [], defaults = () => ({}), rowActions = [],
    pageSize = 20, exportName, entityName = '항목', canDelete = fields.length > 0, canCreate = fields.length > 0, canEdit = fields.length > 0,
    deleteInEditorOnly = false, canDeleteRow = () => true,
    detailTitle = () => `${entityName} 상세`, headerLinks = [], searchTitle = '검색 조건',
  } = config
  const feedback = createFeedback()
  const modal = createModal()
  const state = { rows: [], page: 1, size: pageSize }
  let disposed = false

  // [1 단계] 검색 폼: 설정의 filters 를 입력 컨트롤로 만든다.
  const filterControls = filters.map((filter, index) => {
    const id = `${route?.code || 'admin'}-filter-${index}`
    const control = filter.type === 'select'
      ? selectControl(id, withAllOption(filter.options))
      : formInput(filter.type === 'date' ? 'date' : 'search', { id, attrs: filter.type === 'date' ? {} : { maxlength: String(filter.max ?? 100) } })
    return { filter, control }
  })
  const searchForm = element('form', { className: 'detail-form-grid search-grid', attrs: { 'aria-label': `${entityName} 검색` } }, [
    ...filterControls.map(({ filter, control }) => wrappedFormField(filter.label, control)),
    element('div', { className: 'search-actions grid-full' }, [element('button', { className: 'button', text: '검색', attrs: { type: 'submit' } })]),
  ])
  if (/^CSM_/.test(String(route?.code || document.documentElement.dataset.pageCode || ''))) {
    searchForm.classList.add('csm-search-grid')
  }
  if (/^CDV_/.test(String(route?.code || document.documentElement.dataset.pageCode || ''))) {
    searchForm.style.setProperty('width', '100%', 'important')
    searchForm.style.setProperty('max-width', '100%', 'important')
    searchForm.style.setProperty('grid-template-columns', '248px 248px 248px 248px', 'important')
    searchForm.style.setProperty('column-gap', '20px', 'important')
    searchForm.style.setProperty('row-gap', '10px', 'important')
    searchForm.querySelectorAll('.form-field').forEach((field, index) => {
      field.style.width = '248px'
      field.style.display = 'grid'
      field.style.gridTemplateColumns = '80px 160px'
      field.style.columnGap = '8px'
      field.style.alignItems = 'center'
      const label = field.querySelector('.form-field-label')
      if (label) { label.style.width = '80px'; label.style.minWidth = '80px'; label.style.whiteSpace = 'nowrap' }
      const control = field.querySelector('.form-control')
      if (control) { control.style.width = '160px'; control.style.maxWidth = '160px'; control.style.height = '32px' }
      if (index === 3) field.style.gridColumn = '4'
    })
    const actions = searchForm.querySelector('.search-actions')
    if (actions) { actions.style.gridColumn = '4'; actions.style.gridRow = '2'; actions.style.justifySelf = 'end'; actions.style.gap = '10px' }
  }
  const listBox = element('div')
  const footer = element('div', { className: 'list-footer' })
  const count = element('span', { className: 'muted', attrs: { 'aria-live': 'polite' } })
  const headerActions = element('div', { className: 'toolbar-group' })
  if (canCreate) headerActions.append(actionButton(`${entityName} 등록`, () => openEditor(), { signal, className: 'button' }))
  // headerLinks: [{label, run}] 다른 화면으로 이동하는 보조 버튼(예: [부서 관리로 이동])
  headerLinks.forEach((link) => headerActions.append(actionButton(link.label, link.run, { signal, className: 'button button-secondary' })))
  if (exportName) headerActions.append(actionButton('CSV 다운로드', () => exportCsv(), { signal, className: 'button button-secondary' }))

  const listPanel = element('section', { className: 'panel' }, [
    element('div', { className: 'panel-heading' }, [element('h2', { text: `${entityName} 목록` }), count, headerActions]),
    listBox,
    footer,
  ])
  container.append(element('div', { className: 'portal-page' }, [
    ...pageHeader(route, description, preview),
    feedback.node,
    ...(filters.length ? [element('section', { className: 'search-box', attrs: { 'aria-label': '검색 조건' } }, [
      ...(searchTitle ? [element('h2', { className: 'section-title', text: searchTitle })] : []), searchForm,
    ])] : []),
    listPanel,
    modal.element,
  ]))
  if (/^CDV_/.test(String(route?.code || document.documentElement.dataset.pageCode || ''))) {
    const searchBox = container.querySelector('.search-box')
    if (searchBox) {
      searchBox.style.width = '100%'
      searchBox.style.maxWidth = '100%'
      searchBox.style.padding = '12px'
      searchBox.style.boxSizing = 'border-box'
    }
    const strongSearchForm = searchBox?.querySelector('.search-grid')
    if (strongSearchForm) {
      strongSearchForm.style.width = '100%'
      strongSearchForm.style.maxWidth = '100%'
      strongSearchForm.style.gridTemplateColumns = '248px 248px 248px 248px'
      strongSearchForm.style.columnGap = '20px'
      strongSearchForm.style.rowGap = '10px'
      strongSearchForm.style.boxSizing = 'border-box'
      strongSearchForm.querySelectorAll('.form-field').forEach((field) => {
        field.style.width = '248px'
        field.style.maxWidth = '248px'
        field.style.display = 'grid'
        field.style.gridTemplateColumns = '80px 160px'
        field.style.columnGap = '8px'
        field.style.alignItems = 'center'
        const label = field.querySelector('.form-field-label')
        if (label) { label.style.width = '80px'; label.style.minWidth = '80px'; label.style.whiteSpace = 'nowrap' }
        const control = field.querySelector('.form-control')
        if (control) { control.style.width = '160px'; control.style.maxWidth = '160px'; control.style.height = '32px' }
      })
      const actions = strongSearchForm.querySelector('.search-actions')
      if (actions) { actions.style.gridColumn = '4'; actions.style.gridRow = '2'; actions.style.justifySelf = 'end'; actions.style.gap = '10px' }
    }
  }
  standardizeListToolbar(listPanel, {
    total: count,
    actions: [...headerActions.querySelectorAll('button')],
    remove: [headerActions],
  })

  /** 필터 컨트롤 값을 { 이름: 값 } 으로 모은다. */
  const currentFilters = () => {
    const values = Object.fromEntries(filterControls.map(({ filter, control }) => [filter.name, control.value.trim()]))
    if (values.fromDate && values.toDate && values.fromDate > values.toDate) {
      throw new Error('조회 시작일은 종료일보다 늦을 수 없습니다.')
    }
    return values
  }

  // [2 단계] 목록 렌더링: 현재 쪽 항목만 표로 그리고 행 끝에 관리 버튼을 붙인다.
  function renderList() {
    const info = paginate(state.rows, state.page, state.size)
    state.page = info.page
    const manage = {
      title: '관리',
      /**
       * @description 「관리」 열의 표시값 또는 DOM 요소를 만든다.
       * @사용처 renderList() 내부 manage.render 호출부.
       */
      render: (row) => {
        const box = element('span', { className: 'toolbar-group' }, [
          actionButton(canEdit ? '수정' : '상세', () => (canEdit ? openEditor(row) : openDetail(row)), { signal, attrs: { 'aria-label': `${entityName} ${canEdit ? '수정' : '상세'}` } }),
        ])
        rowActions.filter((action) => !action.visible || action.visible(row)).forEach((action) => box.append(
          actionButton(action.label, () => void runAction(action, row), { signal, className: action.danger ? 'text-button danger-link' : 'text-button', attrs: action.disabled?.(row) ? { disabled: '' } : {} }),
        ))
        if (canDelete && !deleteInEditorOnly) box.append(actionButton('삭제', () => void runAction({ label: '삭제', /**
           * @description 「삭제」 작업 실행 전 사용자에게 보여줄 확인 문구를 만든다.
           * @사용처 render() 내부 runAction()의 confirm 옵션.
           */
          
           confirm: () => `${entityName}을(를) 삭제하시겠습니까?`, /**
              * @description 「삭제」 작업에 연결된 저장소 동작을 실행한다.
              * @사용처 render() 내부 runAction()의 run 옵션.
              */
             
           run: (target) => store.remove(target.id), message: '삭제했습니다.' }, row), { signal, className: 'text-button danger-link' }))
        return box
      },
    }
    count.textContent = `전체 ${info.total}건`
    listBox.replaceChildren(dataGrid([...columns, manage], info.items, { emptyText: '조회된 데이터가 없습니다.' }))
    if (/^(CSM|CDV)_/.test(String(route?.code || document.documentElement.dataset.pageCode || ''))) {
      const table = listBox.querySelector('table')
      if (table) {
        table.style.minWidth = '48rem'
        table.style.tableLayout = 'fixed'
        table.querySelectorAll('thead th,tbody td').forEach((cell) => {
          cell.style.height = '36px'
          cell.style.boxSizing = 'border-box'
          cell.style.padding = '4px 6px'
        })
        table.querySelectorAll('thead th').forEach((head) => {
          head.style.position = 'sticky'
          head.style.top = '0'
          head.style.zIndex = '4'
          head.style.background = 'var(--color-surface)'
        })
      }
      const frame = listBox.closest('.table-scroll')
      if (frame) {
        frame.style.overflowX = 'auto'
        frame.style.overflowY = 'auto'
        frame.style.maxHeight = '28rem'
      }
    }
    renderPagination(footer, { ...info, size: state.size }, (page) => {
      state.page = page
      renderList()
    }, (size) => {
      state.size = size
      state.page = 1
      renderList()
    }, signal, { ariaLabel: `${entityName} 목록 페이지` })
  }

  /**
   * @description 현재 조회 조건으로 데이터를 읽고 목록·상세·오류 상태를 갱신한다.
   * @사용처 같은 파일의 runAction(), 이벤트·목록 콜백, mountRecordScreen().
   */
  async function load() {
    try {
      const rows = await store.list(currentFilters())
      if (disposed) return
      state.rows = rows
      headerActions.querySelectorAll('button').forEach((button) => { button.disabled = false })
      feedback.show('')
    } catch (error) {
      if (disposed) return
      state.rows = []
      feedback.show(error.message, true)
      if (error.message === SERVICE_UNAVAILABLE_MESSAGE) {
        count.textContent = ''
        listBox.replaceChildren()
        footer.replaceChildren()
        headerActions.querySelectorAll('button').forEach((button) => { button.disabled = true })
        return
      }
    }
    renderList()
  }

  /**
   * @description 선택한 행의 동작을 실행하고 결과에 맞춰 안내와 목록을 갱신한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  async function runAction(action, row) {
    try {
      if (action.beforeConfirm && !(await action.beforeConfirm(row))) return
      if (action.confirm && !globalThis.confirm(action.confirm(row))) return
      await action.run(row)
      if (disposed) return
      await load()
      feedback.show(action.message || '처리했습니다.')
    } catch (error) {
      if (!disposed) feedback.show(error.message, true)
    }
  }

  // [2 단계] 상세: 필드가 없는 조회 전용 화면에서 행 전체를 읽기 전용으로 보여준다.
  function openDetail(row) {
    modal.open(detailTitle(row), element('div', { className: 'detail-form-grid' }, (config.detailColumns || columns).map((column) => element('div', { className: 'form-field' }, [
      element('span', { className: 'form-field-label', text: column.title }),
      element('span', { className: 'form-field-value portal-body', text: cellText(column.render(row)) }),
    ]))))
  }

  // [3 단계] 등록/수정: 필드 정의로 폼을 만들고, 저장 전 클라이언트 검증 → store.save → 목록 갱신.
  function openEditor(row) {
    const editing = Boolean(row)
    const seed = editing ? row : defaults()
    const controls = fields.map((field, index) => {
      const id = `${route?.code || 'admin'}-field-${index}`
      let control
      if (field.type === 'select') control = selectControl(id, field.options, { value: seed[field.name] })
      else if (field.type === 'textarea') control = element('textarea', { className: 'form-control', attrs: { id, rows: '4', maxlength: String(field.max ?? 200) } })
      else control = formInput(field.type === 'number' ? 'number' : field.type || 'text', { id, attrs: { maxlength: String(field.max ?? 200) } })
      if (field.type !== 'select') control.value = seed[field.name] ?? ''
      if (field.required) control.required = true
      if (editing && field.readonlyOnEdit) control.disabled = true
      return { field, control }
    })
    const message = createFeedback()
    const initialValues = controls.map(({ control }) => control.value)
    /**
     * @description 현재 입력과 저장 기준값을 비교해 저장하지 않은 변경 여부를 판정한다.
     * @사용처 같은 파일의 이벤트·목록 콜백.
     */
    const hasUnsavedChanges = () => controls.some(({ control }, index) => control.value !== initialValues[index])
    const newButton = actionButton('신규', () => {
      if (hasUnsavedChanges() && !globalThis.confirm('작성 중인 내용은 저장되지 않습니다. 신규 입력으로 전환할까요?')) return
      modal.close()
      openEditor()
    }, { signal, className: 'button button-secondary', attrs: canCreate ? {} : { disabled: '' } })
    const saveButton = element('button', {
      className: 'button',
      text: '저장',
      attrs: { type: 'submit', ...((editing ? canEdit : canCreate) ? {} : { disabled: '' }) },
    })
    const cancelButton = actionButton('취소', () => modal.close(), {
      signal,
      className: 'button button-secondary',
    })
    const deleteButton = actionButton('삭제', async () => {
      if (!editing || !canDelete || !canDeleteRow(row)) return
      if (!globalThis.confirm(`${entityName}을(를) 삭제하시겠습니까?`)) return
      newButton.disabled = true
      saveButton.disabled = true
      deleteButton.disabled = true
      cancelButton.disabled = true
      try {
        await store.remove(row.id)
        if (disposed) return
        modal.close()
        await load()
        feedback.show('삭제했습니다.')
      } catch (error) {
        if (!disposed) message.show(error.message, true)
      } finally {
        if (!disposed) {
          newButton.disabled = !canCreate
          saveButton.disabled = !(editing ? canEdit : canCreate)
          deleteButton.disabled = !(editing && canDelete && canDeleteRow(row))
          cancelButton.disabled = false
        }
      }
    }, {
      signal,
      className: 'button button-danger',
      attrs: editing && canDelete && canDeleteRow(row) ? {} : { disabled: '' },
    })
    const form = element('form', { className: 'modal-form', attrs: { novalidate: '' } }, [
      message.node,
      element('div', { className: 'detail-form-grid' }, controls.map(({ field, control }) => wrappedFormField(field.label, control, { className: field.wide ? 'form-field grid-full' : 'form-field', hint: field.hint }))),
      element('div', { className: 'modal-actions' }, [
        newButton,
        saveButton,
        deleteButton,
        cancelButton,
      ]),
    ])
    form.addEventListener('submit', async (event) => {
      event.preventDefault()
      const input = {}
      controls.forEach(({ field, control }) => {
        // 수정 시 읽기 전용(disabled) 값은 화면에서 바뀌지 않았으므로 기존 값을 유지한다.
        input[field.name] = field.type === 'number' ? (control.value === '' ? null : Number(control.value)) : control.value.trim()
      })
      newButton.disabled = true
      saveButton.disabled = true
      deleteButton.disabled = true
      cancelButton.disabled = true
      try {
        validateFields(fields, input)
        config.beforeSave?.(input, row)
        await store.save(row?.id, input)
        if (disposed) return
        modal.close()
        await load()
        feedback.show(editing ? '수정했습니다.' : '등록했습니다.')
      } catch (error) {
        if (!disposed) message.show(error.message, true)
      } finally {
        if (!disposed) {
          newButton.disabled = !canCreate
          saveButton.disabled = !(editing ? canEdit : canCreate)
          deleteButton.disabled = !(editing && canDelete)
          cancelButton.disabled = false
        }
      }
    }, { signal })
    modal.open(`${entityName} ${editing ? '수정' : '등록'}`, form)
  }

  /**
   * @description 현재 조회·선택 조건의 데이터를 CSV로 만들어 다운로드한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  function exportCsv() {
    const rows = state.rows.map((row) => columns.map((column) => cellText(column.render(row))))
    downloadCsv(columns.map((column) => column.title), rows, `${exportName}.csv`)
  }

  searchForm.addEventListener('submit', (event) => { event.preventDefault(); state.page = 1; void load() }, { signal })
  void load()
  return () => { disposed = true; if (modal.element.open) modal.close() }
}

/*
 * [코드 리뷰]
 * - 기능: config(필터·열·필드·행동작) → 검색/목록/모달 CRUD/CSV. 화면 파일은 설정과 샘플 데이터만 가진다.
 * - 데이터 흐름: 검색 submit → store.list → state.rows → paginate → dataGrid.
 *   저장은 validateFields → store.save → load.
 * - 개선점: TODO:[개선안] 서버 페이징(totalCount) 연계 시 paginate 를 서버 값으로 교체, 대량 CSV 는 서버 엑셀 API 사용.
 * [초보자 핵심 개념]
 * 1) 설정 기반(Configuration-driven) UI: 같은 모양의 화면을 코드 복사 대신 설정 객체로 만들어 유지보수 비용을 줄인다.
 * 2) 클라이언트 검증은 편의 기능일 뿐, 보안 검증은 반드시 서버(Bean Validation)에서 다시 한다.
 */
