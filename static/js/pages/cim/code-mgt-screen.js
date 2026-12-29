/**
 * @fileName code-mgt-screen.js
 * @description 공통코드 그룹·상세 목록의 공통 페이징과 편집 화면을 구성한다.
 * @see 기준정보 관리 > 코드 관리
 * @중요기능 그룹·상세 조회, 미리보기 편집 및 결과 안내
 * @dependencies ../../components/list/list-toolbar.js
 *               ../../features/common-codes/common-code-service.js, ../../components/form/button.js
 *               ../../components/widgets/download.js, ../../common/dom.js, ../../components/form/form-field.js
 *               ../../components/ui/modal.js, ../../common/validate.js, ../../components/kit/screen-kit.js
 * @연계API master/code-groups, {id}/codes, {id}/codes/sort-order
 * @history 2026.11.14 화면과 운영 연계 범위 주석 정리
 * @history 2026.11.18 고정 페이지 문구를 공통 페이징으로 교체하고 페이지 간 정렬순서 입력 유지
 * @history 2026.11.25 유효기간·확장속성(ATTR_1~5) 서버 저장 연결
 */
import { createCommonCodeService } from '../../features/common-codes/common-code-service.js'
import { actionButton } from '../../components/form/button.js'
import { downloadCsv } from '../../components/widgets/download.js'
import { element } from '../../common/dom.js'
import { formInput, inputControl, selectControl, withAllOption, wrappedFormField } from '../../components/form/form-field.js'
import { createModal } from '../../components/ui/modal.js'
import { isRequired } from '../../common/validate.js'
import { applyFeedback, badge, paginate, renderPagination } from '../../components/kit/screen-kit.js'
import { openReasonDialog } from '../amm/menu-tree/dialogs.js'

/** CSV 용 확장속성 5칸 (없으면 빈 문자열) */
const padCsvAttrs = (attrs) => Array.from({ length: 5 }, (_, index) => attrs?.[index] || '')

const useOptions = withAllOption([
  { value: 'Y', label: '사용' },
  { value: 'N', label: '중지' },
])
const GROUP_TYPE_LABELS = Object.freeze({ SYS: '시스템', HR: '인사연동', GEN: '일반' }) // 설계서 ③: 한글 유형명
const TODAY = '2026-12-14' // [확인 필요] 기준일은 서버 기준일 API 연결 후 교체. 현재 화면의 만료 판정 기준과 같다.
const NO_LIMIT = '무기한'

/** 값이 바뀔 때마다 콜백을 부르는 Map: 하단 "변경 n건" 표시를 자동으로 갱신하기 위함. */
class WatchedMap extends Map {
  constructor(onChange) { super(); this.onChange = onChange }
  set(key, value) { super.set(key, value); this.onChange(); return this }
  delete(key) { const result = super.delete(key); this.onChange(); return result }
  clear() { super.clear(); this.onChange() }
}

/**
 * @description 팝업의 레이블과 입력 요소를 공통 폼 필드로 묶는다.
 * @사용처 같은 파일의 openGroupModal(), openDetailModal().
 */
function modalField(label, control, hint = '') {
  const error = element('span', { className: 'field-error', attrs: { 'aria-live': 'polite' } })
  const field = wrappedFormField(label, control, { hint })
  field.append(error)
  return { field, error, control }
}

/**
 * @description 사용 여부 선택용 라디오 그룹을 만든다.
 * @사용처 같은 파일의 openGroupModal(), openDetailModal().
 */
function useRadios(name, value = 'Y') {
  const fieldset = element('fieldset', { className: 'form-radio-field' }, [
    element('legend', { text: '사용 여부 *' }),
  ])
  const controls = ['Y', 'N'].map((item) => {
    const control = inputControl('radio', {
      id: `${name}-${item}`,
      label: item === 'Y' ? '사용' : '중지',
      attrs: { name, value: item, ...(item === value ? { checked: '' } : {}) },
    })
    control.checked = item === value
    fieldset.append(
      element('label', { className: 'form-radio' }, [
        control,
        element('span', { text: item === 'Y' ? '사용' : '중지' }),
      ]),
    )
    return control
  })
  return { fieldset, /**
     * @description 지정 컨트롤에서 현재 입력값을 읽는다.
     * @사용처 useRadios()에서 반환하는 객체의 value() 호출부.
     */
    
     value: () => (controls[1].checked ? 'N' : 'Y') }
}

/**
 * @name mount
 * @param {Object} options - 화면 컨테이너, 미리보기, 취소 신호와 라우트
 * @returns {void}
 */
export function mount({ container, request, preview, signal }) {
  const service = createCommonCodeService({ request, preview, signal })
  const modal = createModal()
  let groups = []
  let details = []
  let selectedGroupCode = null
  let selectedDetailIds = new Set()
  let groupPage = 1
  let groupSize = 20
  let detailPage = 1
  let detailSize = 20
  const draftOrders = new Map()
  const draftValues = new WatchedMap(() => updateFooter())
  let detailVersion = 0
  let groupVersion = 0
  let deactivating = false
  let nextDraftId = 0
  const groupPagination = element('div')
  const detailPagination = element('div')

  const feedback = element('p', {
    className: 'feedback feedback-banner',
    attrs: { role: 'status', 'aria-live': 'polite', hidden: '' },
  })
  const groupBody = element('tbody')
  const detailBody = element('tbody')
  const detailSummary = element('span', { className: 'muted', attrs: { 'aria-live': 'polite' } })
  const selectedCount = element('span', { className: 'muted', attrs: { 'aria-live': 'polite' } })
  const detailHeading = element('div', { className: 'code-mgt-detail-title' })
  const attrHeads = [element('th', { attrs: { scope: 'col' } }), element('th', { attrs: { scope: 'col' } })] // 그룹이 정한 속성 이름(차감일수 등)
  const groupTitle = element('h2', { text: '총 0건' })
  const footerBox = element('div', { className: 'role-detail-actions sys-mgt-footer code-mgt-footer' })
  const actionBar = element('div', { className: 'toolbar-group code-mgt-selection' })

  /**
   * @description 업무 처리 결과나 오류 문구를 화면 피드백 영역에 표시한다.
   * @사용처 같은 파일의 loadGroups(), 이벤트·목록 콜백, deactivateIds().
   */
  function report(message = '', error = false) {
    applyFeedback(feedback, message, error)
  }

  /**
   * @description 현재 선택한 그룹 항목을 상태 목록에서 찾는다.
   * @사용처 같은 파일의 renderDetails(), openDetailModal().
   */
  function currentGroup() {
    return groups.find((group) => group.groupCode === selectedGroupCode) || null
  }

  /**
   * @description 선택 코드그룹의 상세코드를 조회해 페이지·선택 상태를 초기화한다.
   * @사용처 같은 파일의 selectGroup(), 이벤트·목록 콜백.
   */
  async function loadDetails() {
    const version = ++detailVersion
    const groupCode = selectedGroupCode
    details = []
    selectedDetailIds = new Set()
    detailPage = 1
    draftOrders.clear()
    draftValues.clear()
    renderDetails()
    try {
      const rows = groupCode ? await service.listDetails(groupCode) : []
      if (signal?.aborted || version !== detailVersion || groupCode !== selectedGroupCode) return
      details = rows
      renderDetails()
    } catch (error) {
      if (!signal?.aborted && version === detailVersion) report(error.message, true)
    }
  }

  /**
   * @description 그룹 선택을 바꾸고 해당 상세 또는 구성원 조회를 이어간다.
   * @사용처 같은 파일의 loadGroups(), 이벤트·목록 콜백.
   */
  async function selectGroup(groupCode) {
    selectedGroupCode = groupCode
    renderGroups()
    await loadDetails()
  }

  /**
   * @description 코드그룹 목록을 조회하고 유지할 선택 항목과 상세를 갱신한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, deactivateIds(), mount().
   */
  async function loadGroups(filters = {}) {
    const version = ++groupVersion
    try {
      const rows = await service.listGroups(filters)
      if (signal?.aborted || version !== groupVersion) return
      groups = rows
      const next = groups.some((group) => group.groupCode === selectedGroupCode)
        ? selectedGroupCode
        : (groups.find((group) => group.groupCode === 'LEAVE_TYPE')?.groupCode || groups[0]?.groupCode || null)
      await selectGroup(next)
    } catch (error) {
      if (!signal?.aborted && version === groupVersion) report(error.message, true)
    }
  }

  /**
   * @description 조회한 코드그룹 목록과 선택 상태를 표시한다.
   * @사용처 같은 파일의 selectGroup(), 이벤트·목록 콜백.
   */
  function renderGroups() {
    const pageInfo = paginate(groups, groupPage, groupSize)
    groupPage = pageInfo.page
    groupBody.replaceChildren(
      ...pageInfo.items.map((group) => {
        const selected = group.groupCode === selectedGroupCode
        const open = actionButton('', () => selectGroup(group.groupCode), { className: 'text-button sys-mgt-system-name', signal, attrs: { 'aria-label': `${group.groupName} 선택` } })
        open.append(element('strong', { text: `${selected ? '> ' : ''}${group.groupName}` }), element('small', { className: 'muted', text: group.groupCode }))
        return element('tr', { className: selected ? 'is-selected' : '' }, [
          element('td', {}, [open]),
          element('td', { text: GROUP_TYPE_LABELS[group.groupType || 'GEN'] }),
          element('td', { text: group.useYn === 'N' ? '중지' : '사용' }),
        ])
      }),
    )
    const usedCount = groups.filter((group) => group.useYn !== 'N').length
    groupTitle.textContent = `총 ${groups.length}건 (사용 ${usedCount} / 중지 ${groups.length - usedCount})`
    renderPagination(groupPagination, { ...pageInfo, size: groupSize }, (page) => {
      groupPage = page
      renderGroups()
    }, (size) => { groupSize = size; groupPage = 1; renderGroups() }, signal, { ariaLabel: '코드그룹 목록 페이지' })
  }

  /** 행의 상태 글자: 신규 / 변경(저장 전 수정) / 기간만료 / 중지 / 사용 (설계서 ⑤). */
  function statusOf(detail) {
    const draft = draftValues.get(detail.id)
    if (detail.isNew) return '신규'
    if (draft && ['codeName', 'sortOrder', 'validTo', 'useYn'].some((key) => String(draft[key] ?? '') !== String(detail[key] ?? ''))) return '변경'
    if (detail.validTo && detail.validTo < TODAY) return '기간만료'
    return detail.useYn === 'N' ? '중지' : '사용'
  }

  /** 선택된 코드 1건(없으면 null). 위로/아래로/상세 같은 한 건 작업에 쓴다. */
  const selectedDetail = () => (selectedDetailIds.size === 1 ? details.find((item) => selectedDetailIds.has(item.id)) ?? null : null)

  /** 선택 줄 버튼과 하단 바를 현재 선택·변경 상태에 맞춘다. */
  function updateDetailSelection() {
    selectedCount.textContent = `선택 ${selectedDetailIds.size}건`
    const one = selectedDetail()
    const picked = details.filter((item) => selectedDetailIds.has(item.id))
    const allNew = picked.length > 0 && picked.every((item) => item.isNew)
    const stopped = one?.useYn === 'N'
    const btn = (text, handler, enabled, className = 'button button-secondary') => { const node = actionButton(text, handler, { className, signal }); node.disabled = !enabled || deactivating; return node }
    actionBar.replaceChildren(
      selectedCount,
      btn('상세', () => openDetailModal(one), Boolean(one) && !one.isNew),
      btn('위로', () => moveSelected(-1), Boolean(one)),
      btn('아래로', () => moveSelected(1), Boolean(one)),
      btn('추가취소', cancelNewRows, allNew),
      stopped ? btn('다시 사용', () => reuseDetail(one), true) : btn('사용중지', deactivateSelected, picked.length > 0 && !allNew, 'button button-danger'),
    )
  }

  /** 하단 고정 바: [변경이력] [화면에 바로 반영] / 변경 n건(추가 a / 수정 b) [취소] 【저장】 */
  function updateFooter() {
    const rows = [...draftValues.values()]
    const added = rows.filter((row) => row.isNew).length
    const modified = rows.length - added
    const count = rows.length
    const disabledButton = (text, title) => { const node = actionButton(text, () => {}, { className: 'button button-secondary', signal }); node.disabled = true; node.title = title; return node }
    const cancel = actionButton('취소', () => void loadDetails(), { className: 'button button-secondary', signal })
    const save = actionButton('저장', saveAll, { className: 'button', signal })
    cancel.disabled = save.disabled = count === 0
    footerBox.replaceChildren(
      element('div', { className: 'toolbar-group' }, [disabledButton('변경이력', '변경이력 API 연결 전입니다.'), disabledButton('화면에 바로 반영', '코드 캐시 반영 API 연결 전입니다. (시스템 관리자 전용)')]),
      element('div', { className: 'form-actions-end' }, [element('span', { className: 'muted', attrs: { role: 'status' }, text: count ? `변경 ${count}건 (추가 ${added} / 수정 ${modified})` : '' }), cancel, save]),
    )
  }

  /** 위로/아래로: 선택한 코드와 바로 위·아래 코드의 정렬순서를 서로 바꾼다(저장 전 변경으로 기록). */
  function moveSelected(step) {
    const one = selectedDetail()
    if (!one) return
    const ordered = [...details].sort((a, b) => Number(draftValues.get(a.id)?.sortOrder ?? a.sortOrder) - Number(draftValues.get(b.id)?.sortOrder ?? b.sortOrder))
    const index = ordered.indexOf(one)
    const other = ordered[index + step]
    if (!other) return
    const orderOf = (row) => Number(draftValues.get(row.id)?.sortOrder ?? row.sortOrder)
    const [first, second] = [orderOf(one), orderOf(other)]
    ;[[one, second], [other, first]].forEach(([row, value]) => {
      const draft = draftValues.get(row.id) || { ...row, attrs: [...(row.attrs || [])] }
      draft.sortOrder = value
      draftValues.set(row.id, draft)
      draftOrders.set(row.id, value)
    })
    renderDetails()
  }

  /** [추가취소]: 아직 저장하지 않은 신규 행만 지운다. */
  function cancelNewRows() {
    details = details.filter((item) => !(item.isNew && selectedDetailIds.has(item.id)))
    selectedDetailIds.forEach((id) => draftValues.delete(id))
    selectedDetailIds = new Set()
    renderDetails()
  }

  async function reuseDetail(detail) {
    try {
      await service.saveDetail(selectedGroupCode, { ...detail, useYn: 'Y' }, detail.id)
      await loadDetails()
      report(`상세코드 ${detail.codeValue}을(를) 다시 사용으로 바꿨습니다.`)
    } catch (error) { report(error.message, true) }
  }

  /** 입력 검사 후 변경된 행을 모두 저장한다. */
  async function saveAll() {
    const groupCode = selectedGroupCode
    const changed = [...draftValues.values()]
    if (!groupCode || !changed.length) { report('저장할 변경사항이 없습니다.', true); return }
    if (changed.some((row) => !/^[A-Z0-9_]{1,20}$/.test(row.codeValue.trim().toUpperCase()) || !row.codeName.trim() || !Number.isInteger(Number(row.sortOrder)) || Number(row.sortOrder) < 1)) { report('상세코드, 코드명과 1 이상의 정렬순서를 확인해 주세요.', true); return }
    try {
      if (service.saveDetails) await service.saveDetails(groupCode, changed)
      else for (const row of changed) await service.saveDetail(groupCode, row, row.isNew ? null : row.id)
      await loadDetails(); report(`상세코드 ${changed.length}건을 저장했습니다.`)
    } catch (error) { report(error.message, true) }
  }

  /** 새 코드 행을 맨 아래에 추가한다. */
  function addRow() {
    if (!currentGroup()) { report('코드그룹을 선택해 주세요.', true); return }
    const row = { id: `new-${++nextDraftId}`, isNew: true, codeValue: '', codeName: '', sortOrder: details.length + 1, useYn: 'Y', description: '', validFrom: '', validTo: '', attrs: ['', '', '', '', ''] }
    details.push(row)
    draftValues.set(row.id, row)
    detailPage = Math.ceil(details.length / detailSize)
    renderDetails()
  }

  /**
   * @description 상세코드 목록을 페이지·선택·정렬 상태와 함께 표시한다.
   * @사용처 같은 파일의 loadDetails(), 이벤트·목록 콜백.
   */
  function renderDetails() {
    const sorted = [...details].sort((a, b) => Number(draftValues.get(a.id)?.sortOrder ?? a.sortOrder) - Number(draftValues.get(b.id)?.sortOrder ?? b.sortOrder))
    const pageInfo = paginate(sorted, detailPage, detailSize)
    detailPage = pageInfo.page
    const group = currentGroup()
    const useCount = details.filter((item) => item.useYn !== 'N' && !(item.validTo && item.validTo < TODAY)).length
    const expiredCount = details.filter((item) => item.validTo && item.validTo < TODAY).length
    detailHeading.replaceChildren(
      group
        ? element('h2', {}, [`${group.groupName} (${group.groupCode}) `, badge(GROUP_TYPE_LABELS[group.groupType || 'GEN']), ' ', badge(group.useYn === 'N' ? '중지' : '사용')])
        : element('strong', { text: '코드그룹을 선택해 주세요.' }),
    )
    detailSummary.textContent = group ? `총 ${details.length}건 (사용 ${useCount} / 기간만료 ${expiredCount})` : ''
    attrHeads.forEach((head, index) => { head.textContent = group?.attrNames?.[index] || `속성${index + 1}` })
    detailBody.replaceChildren(
      ...pageInfo.items.map((detail) => {
        const draft = draftValues.get(detail.id) || { ...detail, attrs: [...(detail.attrs || [])] }
        const bind = (control, assign) => { control.addEventListener('input', () => { assign(control.value); draftValues.set(detail.id, draft); refreshStatusCells() }, { signal }); return control }
        const checkbox = inputControl('checkbox', { label: `${detail.codeName} 선택` })
        checkbox.checked = selectedDetailIds.has(detail.id)
        checkbox.addEventListener('change', () => {
          if (checkbox.checked) selectedDetailIds.add(detail.id)
          else selectedDetailIds.delete(detail.id)
          updateDetailSelection()
        }, { signal })
        const order = inputControl('number', { label: `${detail.codeName} 정렬순서`, value: String(draftOrders.get(detail.id) ?? detail.sortOrder), className: 'form-control sort-control', attrs: { min: '1', step: '1', 'data-order-id': detail.id } })
        // 페이지를 바꿔도 아직 저장하지 않은 정렬순서 입력을 유지한다.
        order.addEventListener('input', () => { draftOrders.set(detail.id, order.value); draft.sortOrder = order.value; draftValues.set(detail.id, draft); refreshStatusCells() }, { signal })
        const name = bind(inputControl('text', { label: `${detail.codeValue} 상세코드명`, className: 'form-control', value: draft.codeName, attrs: { maxlength: '100', required: '' } }), (value) => { draft.codeName = value })
        const codeCell = detail.isNew
          ? bind(formInput('text', { label: '신규 상세코드', value: draft.codeValue, attrs: { maxlength: '20', required: '' } }), (value) => { draft.codeValue = value })
          : element('span', { text: detail.codeValue })
        const attrInput = (index) => bind(formInput('text', { label: `${detail.codeValue} ${group?.attrNames?.[index] || `속성${index + 1}`}`, value: draft.attrs?.[index] || '', attrs: { maxlength: '100' } }), (value) => { draft.attrs = [...(draft.attrs || [])]; draft.attrs[index] = value })
        const validTo = bind(formInput('date', { label: `${detail.codeValue} 유효종료일`, value: draft.validTo || '', attrs: { lang: 'ko-KR', 'aria-label': `${detail.codeValue} 유효종료일 (비우면 ${NO_LIMIT})` } }), (value) => { draft.validTo = value })
        const hrLocked = group?.groupType === 'HR' && !detail.isNew // 인사연동 그룹의 저장된 코드명·사용여부는 읽기 전용
        if (hrLocked) name.readOnly = true
        const status = element('td', { text: statusOf(detail), attrs: { 'data-status-id': String(detail.id) } })
        return element('tr', { className: selectedDetailIds.has(detail.id) ? 'is-selected' : '', attrs: { 'data-detail-id': String(detail.id) } }, [
          element('td', { className: 'checkbox-cell' }, [checkbox]),
          element('td', {}, [name]),
          element('td', {}, [codeCell]),
          ...[0, 1].map((index) => element('td', {}, [attrInput(index)])),
          element('td', {}, [order]),
          element('td', {}, [validTo]),
          status,
        ])
      }),
    )
    if (!details.length) {
      detailBody.append(element('tr', {}, [element('td', { className: 'empty-cell', text: '등록된 상세코드가 없습니다.', attrs: { colspan: '8' } })]))
    }
    updateDetailSelection()
    updateFooter()
    renderPagination(detailPagination, { ...pageInfo, size: detailSize }, (page) => {
      detailPage = page
      selectedDetailIds.clear()
      renderDetails()
    }, (size) => { detailSize = size; detailPage = 1; selectedDetailIds.clear(); renderDetails() }, signal, { ariaLabel: '상세코드 목록 페이지' })
  }

  /** 입력 중에는 표 전체를 다시 그리지 않고 "상태" 칸 글자만 갱신한다(포커스 유지). */
  function refreshStatusCells() {
    detailBody.querySelectorAll('[data-status-id]').forEach((cell) => {
      const detail = details.find((item) => String(item.id) === cell.dataset.statusId)
      if (detail) cell.textContent = statusOf(detail)
    })
  }

  /**
   * @description 공통코드 그룹의 신규·수정 입력 팝업을 연다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  function openGroupModal(group = null, copy = false) {
    const code = inputControl('text', {
      id: 'group-code',
      label: '코드그룹 코드',
      value: copy ? '' : group?.groupCode || '',
      className: 'form-control',
      attrs: { maxlength: '30', required: '', ...(group && !copy ? { disabled: '' } : {}) },
    })
    const name = inputControl('text', {
      id: 'group-name',
      label: '코드그룹명',
      value: group?.groupName || '',
      className: 'form-control',
      attrs: { maxlength: '100', required: '' },
    })
    const description = element('textarea', {
      className: 'form-control',
      attrs: { id: 'group-description', rows: '3', maxlength: '500' },
    })
    description.value = group?.description || ''
    const codeField = modalField(
      '코드그룹 코드 *',
      code,
      group && !copy ? '수정 시 코드는 변경할 수 없습니다.' : '',
    )
    const nameField = modalField('코드그룹명 *', name)
    const descriptionField = modalField('설명', description)
    const use = useRadios('group-use', group?.useYn || 'Y')
    // 확장속성 1~5 용도(상세코드 ATTR_n 값의 의미)
    const attrNameFields = [1, 2, 3, 4, 5].map((number) => modalField(`ATTR_${number} 용도`, inputControl('text', { id: `group-attr-${number}`, className: 'form-control', value: group?.attrNames?.[number - 1] || '', attrs: { maxlength: '50' } })))
    const alert = element('p', { className: 'form-message', attrs: { role: 'alert' } })
    const form = element('form', { className: 'modal-form', attrs: { novalidate: '' } }, [
      codeField.field,
      nameField.field,
      descriptionField.field,
      ...attrNameFields.map((field) => field.field),
      use.fieldset,
      alert,
      element('div', { className: 'modal-actions' }, [
        actionButton('취소', () => modal.close(), { className: 'button button-secondary', signal }),
        element('button', { className: 'button', text: '저장', attrs: { type: 'submit' } }),
      ]),
    ])
    form.addEventListener(
      'submit',
      async (event) => {
        event.preventDefault()
        codeField.error.textContent = isRequired(code.value) ? '' : '코드그룹 코드를 입력해 주세요.'
        nameField.error.textContent = isRequired(name.value) ? '' : '코드그룹명을 입력해 주세요.'
        if (codeField.error.textContent || nameField.error.textContent) return
        try {
          const saved = await service.saveGroup(
            {
              groupCode: code.value,
              groupName: name.value,
              description: description.value,
              useYn: use.value(),
              attrNames: attrNameFields.map((field) => field.control.value),
            },
            copy ? null : group?.groupCode || null,
          )
          modal.close()
          selectedGroupCode = saved.groupCode
          await loadGroups()
          report(`코드그룹 ${saved.groupCode}을(를) 저장했습니다.`)
        } catch (error) {
          alert.textContent = error.message
        }
      },
      { signal },
    )
    modal.open(copy ? '코드그룹 복사' : group ? '코드그룹 수정' : '코드그룹 등록', form)
  }

  /**
   * @description 선택 코드그룹에 속한 상세코드의 신규·수정 팝업을 연다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  function openDetailModal(detail = null) {
    const group = currentGroup()
    if (!group) return
    const code = inputControl('text', {
      id: 'detail-code',
      label: '코드값',
      value: detail?.codeValue || '',
      className: 'form-control',
      attrs: { maxlength: '20', required: '', ...(detail ? { disabled: '' } : {}) },
    })
    const name = inputControl('text', {
      id: 'detail-name',
      label: '코드명',
      value: detail?.codeName || '',
      className: 'form-control',
      attrs: { maxlength: '100', required: '' },
    })
    const order = inputControl('number', {
      id: 'detail-order',
      label: '정렬순서',
      value: String(detail?.sortOrder || details.length + 1),
      className: 'form-control',
      attrs: { min: '1', step: '1', required: '' },
    })
    const description = element('textarea', {
      className: 'form-control',
      attrs: { id: 'detail-description', rows: '3', maxlength: '500' },
    })
    description.value = detail?.description || ''
    const codeField = modalField(
      '코드값 *',
      code,
      detail ? '기존 데이터와 연계되어 코드값은 변경할 수 없습니다.' : '그룹 내 중복 불가',
    )
    const nameField = modalField('코드명 *', name)
    const orderField = modalField('정렬순서 *', order)
    const use = useRadios('detail-use', detail?.useYn || 'Y')
    const validFrom = inputControl('date', { id: 'detail-valid-from', label: '유효기간 시작', value: detail?.validFrom || '', className: 'form-control', attrs: { lang: 'ko-KR', 'aria-label': '유효기간 시작 YYYY-MM-DD' } })
    const validTo = inputControl('date', { id: 'detail-valid-to', label: '유효기간 종료', value: detail?.validTo || '', className: 'form-control', attrs: { lang: 'ko-KR', 'aria-label': '유효기간 종료 YYYY-MM-DD' } })
    const periodField = modalField('유효기간', element('div', { className: 'toolbar-group' }, [validFrom, document.createTextNode(' ~ '), validTo]), '비워 두면 기간 제한이 없습니다.')
    const attrFields = [1, 2, 3, 4, 5].map((number) => modalField(`ATTR_${number}${group.attrNames?.[number - 1] ? ` (${group.attrNames[number - 1]})` : ''}`, inputControl('text', { id: `detail-attr-${number}`, className: 'form-control', value: detail?.attrs?.[number - 1] || '', attrs: { maxlength: '100' } })))
    const alert = element('p', { className: 'form-message', attrs: { role: 'alert' } })
    const form = element('form', { className: 'modal-form', attrs: { novalidate: '' } }, [
      element('p', {
        className: 'selected-summary',
        text: `선택 그룹  ${group.groupCode} · ${group.groupName}`,
      }),
      codeField.field,
      nameField.field,
      orderField.field,
      use.fieldset,
      modalField('설명', description).field,
      periodField.field,
      ...attrFields.map((field) => field.field),
      alert,
      element('div', { className: 'modal-actions' }, [
        actionButton('취소', () => modal.close(), { className: 'button button-secondary', signal }),
        element('button', { className: 'button', text: '저장', attrs: { type: 'submit' } }),
      ]),
    ])
    form.addEventListener(
      'submit',
      async (event) => {
        event.preventDefault()
        codeField.error.textContent = isRequired(code.value) ? '' : '코드값을 입력해 주세요.'
        nameField.error.textContent = isRequired(name.value) ? '' : '코드명을 입력해 주세요.'
        orderField.error.textContent =
          Number(order.value) > 0 ? '' : '정렬순서는 1 이상의 숫자여야 합니다.'
        periodField.error.textContent = validFrom.value && validTo.value && validTo.value < validFrom.value ? '유효기간 종료일은 시작일 이후여야 합니다.' : ''
        if (
          codeField.error.textContent ||
          nameField.error.textContent ||
          orderField.error.textContent ||
          periodField.error.textContent
        )
          return
        try {
          await service.saveDetail(
            group.groupCode,
            {
              codeValue: code.value,
              codeName: name.value,
              sortOrder: order.value,
              useYn: use.value(),
              description: description.value,
              validFrom: validFrom.value,
              validTo: validTo.value,
              attrs: attrFields.map((field) => field.control.value),
            },
            detail?.id || null,
          )
          modal.close()
          await loadGroups()
          report(`상세코드 ${code.value}을(를) 저장했습니다.`)
        } catch (error) {
          alert.textContent = error.message
        }
      },
      { signal },
    )
    modal.open(detail ? '상세코드 수정' : '상세코드 등록', form)
  }

  /**
   * @description 과거 참조를 보존하도록 선택 상세코드를 삭제하지 않고 미사용으로 저장한다.
   * @사용처 같은 파일의 deactivateSelected(), deactivateOne().
   */
  async function deactivateIds(ids, reason = '') {
    if (deactivating || !ids.length) return
    const groupCode = selectedGroupCode
    const targets = details.filter((detail) => ids.includes(detail.id) && detail.useYn !== 'N')
    if (!targets.length) return report('이미 사용중지된 상세코드입니다.')
    deactivating = true
    updateDetailSelection()
    let saved = 0
    try {
      for (const detail of targets) {
        await service.saveDetail(groupCode, { ...detail, useYn: 'N' }, detail.id)
        saved++
      }
      if (!signal?.aborted && selectedGroupCode === groupCode) await loadDetails()
      report(`상세코드 ${saved}건을 사용중지했습니다. 코드값은 유지됩니다. (사유: ${reason})`)
    } catch (error) {
      if (!signal?.aborted && selectedGroupCode === groupCode) await loadDetails()
      report(`${saved}건 사용중지 후 처리를 중단했습니다. ${error.message}`, true)
    } finally {
      deactivating = false
      updateDetailSelection()
    }
  }

  /**
   * @description 현재 선택 항목들의 사용중지를 요청하고 조회 결과를 갱신한다.
   * @사용처 같은 파일의 mount()에서 참조.
   */
  function deactivateSelected() {
    const ids = [...selectedDetailIds]
    openReasonDialog(modal, {
      title: '상세코드 사용중지', lines: [`선택한 상세코드 ${ids.length}건을 사용중지합니다.`, '코드값과 과거 이력은 유지되고, 중지된 코드는 업무 화면에 나오지 않습니다.'],
      quick: ['더 이상 사용하지 않음', '코드 정리'], reasonLabel: '중지 사유', confirmText: '사용중지', danger: true,
      onConfirm: (reason) => deactivateIds(ids, reason),
    })
  }

  // ---------------- ② 조회조건 (1행 3개 + [상세조건 v]에 업무구분·기준일) ----------------
  const keyword = inputControl('search', { id: 'common-code-keyword', label: '그룹명/코드', className: 'form-control', attrs: { placeholder: '그룹명 또는 코드', maxlength: '100' } })
  const useFilter = selectControl('common-code-use', useOptions, { value: 'Y', attrs: { 'aria-label': '사용여부' } }) // 설계서: 기본값 '사용'
  const businessFilter = selectControl('common-code-business', withAllOption([['FIN', '재무'], ['SALE', '영업'], ['PUR', '구매'], ['LOGI', '물류'], ['CS', 'CS'], ['HR', '인사'], ['SYS', '시스템']].map(([value, label]) => ({ value, label }))), { attrs: { disabled: '', title: '업무구분 검색 API가 연결되지 않았습니다.' } })
  const detailFilter = formInput('search', { id: 'common-code-detail-keyword', label: '상세코드명/코드', attrs: { disabled: '', placeholder: '상세코드 검색 미연결', title: '상세코드 검색 API가 연결되지 않았습니다.' } })
  const baseDate = formInput('date', { id: 'common-code-base-date', label: '기준일', value: TODAY, attrs: { lang: 'ko-KR', 'aria-label': '기준일 YYYY-MM-DD' } })
  const moreFields = element('div', { className: 'code-mgt-more', attrs: { hidden: '' } }, [wrappedFormField('업무구분', businessFilter), wrappedFormField('기준일', baseDate)])
  const moreButton = actionButton('상세조건 v', () => { moreFields.hidden = !moreFields.hidden; moreButton.textContent = moreFields.hidden ? '상세조건 v' : '상세조건 ^' }, { className: 'button button-secondary', signal })
  const searchForm = element('form', { className: 'role-search-form sys-mgt-search-form', attrs: { role: 'search' } }, [
    wrappedFormField('그룹명/코드', keyword), wrappedFormField('상세코드명/코드', detailFilter), wrappedFormField('사용여부', useFilter),
    element('div', { className: 'search-actions search-actions-row' }, [moreButton, element('button', { className: 'button button-secondary', text: '초기화', attrs: { type: 'reset' } }), element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } })]),
    moreFields,
  ])
  const currentFilters = () => ({ keyword: keyword.value, useYn: useFilter.value })
  searchForm.addEventListener('submit', (event) => { event.preventDefault(); loadGroups(currentFilters()) }, { signal })
  searchForm.addEventListener('reset', () => { setTimeout(() => loadGroups(currentFilters()), 0) }, { signal }) // reset 이 값을 되돌린 뒤 조회

  // ---------------- ③ 그룹 목록 ----------------
  const groupPanel = element('section', { className: 'panel code-mgt-group-panel' }, [
    element('div', { className: 'panel-heading' }, [groupTitle]),
    element('div', { className: 'toolbar-group sys-mgt-list-actions' }, [
      actionButton('그룹등록', () => openGroupModal(), { className: 'button', signal }),
      actionButton('엑셀', () => report('그룹 목록 엑셀 다운로드는 서버 연동 후 제공됩니다.'), { className: 'button button-secondary', signal }),
    ]),
    element('div', { className: 'table-scroll table-frame section-gap' }, [
      element('table', { className: 'simple-table compact-table' }, [
        element('thead', {}, [element('tr', {}, ['그룹명/코드', '유형', '상태'].map((text) => element('th', { text, attrs: { scope: 'col' } })))]),
        groupBody,
      ]),
    ]),
    groupPagination,
  ])

  // ---------------- ④⑤ 코드 목록 ----------------
  const disabledButton = (text, title) => { const node = actionButton(text, () => {}, { className: 'button button-secondary', signal }); node.disabled = true; node.title = title; return node }
  const excelButton = actionButton('엑셀', () => {
    const rows = [
      ['코드값', '코드명', '정렬순서', '사용 여부', '유효 시작', '유효 종료', 'ATTR_1', 'ATTR_2', 'ATTR_3', 'ATTR_4', 'ATTR_5', '수정일시'],
      ...details.filter((item) => !item.isNew).map((item) => [item.codeValue, item.codeName, item.sortOrder, item.useYn, item.validFrom || '', item.validTo || '', ...padCsvAttrs(item.attrs), item.updatedAt]),
    ]
    downloadCsv(rows[0], rows.slice(1), `${selectedGroupCode || 'codes'}.csv`)
    report('현재 상세코드 목록을 CSV 파일로 내려받았습니다.')
  }, { className: 'button button-secondary', signal })
  const groupButtons = element('div', { className: 'toolbar-group' }, [
    actionButton('그룹수정', () => { if (currentGroup()) openGroupModal(currentGroup()) }, { className: 'button button-secondary', signal }),
    actionButton('그룹복사', () => { if (currentGroup()) openGroupModal(currentGroup(), true) }, { className: 'button button-secondary', signal }),
  ])
  const detailPanel = element('section', { className: 'panel code-mgt-detail-panel' }, [
    element('div', { className: 'map-usr-detail-toolbar' }, [detailHeading, groupButtons]),
    element('div', { className: 'map-usr-detail-toolbar' }, [
      detailSummary,
      element('div', { className: 'toolbar-group' }, [actionButton('코드추가', addRow, { className: 'button', signal }), disabledButton('엑셀 올리기', '엑셀 올리기 API 연결 전입니다.'), excelButton]),
    ]),
    actionBar,
    element('p', { className: 'muted', text: '표에서 바로 고칩니다. 저장한 코드값은 바꿀 수 없습니다.  * 필수입력' }),
    element('div', { className: 'table-scroll table-frame' }, [
      element('table', { className: 'simple-table compact-table detail-code-table' }, [
        element('thead', {}, [element('tr', {}, [
          element('th', { text: '선택', attrs: { scope: 'col' } }), element('th', { text: '코드명 *', attrs: { scope: 'col' } }), element('th', { text: '코드 *', attrs: { scope: 'col' } }),
          ...attrHeads, element('th', { text: '순서', attrs: { scope: 'col' } }), element('th', { text: '종료일', attrs: { scope: 'col' } }), element('th', { text: '상태', attrs: { scope: 'col' } }),
        ])]),
        detailBody,
      ]),
    ]),
    detailPagination,
  ])

  container.append(
    feedback,
    element('div', { className: 'management-page code-management-page' }, [
      element('section', { className: 'search-box' }, [searchForm]),
      element('div', { className: 'code-mgt-split' }, [groupPanel, detailPanel]),
      footerBox,
    ]),
    modal.element,
  )
  updateFooter()
  loadGroups(currentFilters())
}
