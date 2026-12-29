/**
 * @fileName detail-form.js
 * @description 오른쪽 "부서 상세" 영역: 선택 부서 제목, 부서 기본정보 입력 폼, 하단 작업 버튼(변경이력·삭제·사용중지·취소·저장).
 * @see 화면설계서 UOM_DEPT_MGT ④ ⑥
 * @dependencies helpers.js, components/ui/panel.js, components/form/form-field.js
 * @history 2026.12.25 org-tree-screen.js 에서 분리
 */
import { element } from '../../../common/dom.js'
import { todayKey } from '../../../common/date.js'
import { panel } from '../../../components/ui/panel.js'
import { selectControl, wrappedFormField } from '../../../components/form/form-field.js'
import { DEPT_DESC_MAX_LENGTH, field, flatten, radioGroup } from './helpers.js'

/** 폼 필드(키)와 접근성 이름. 스크린리더가 읽는 이름이라 화면 레이블과 같게 유지한다. */
const ARIA_LABELS = {
  deptCode: '부서코드',
  deptNm: '부서명 (국문)',
  deptNmEn: '부서명 (영문)',
  parentId: '상위부서',
  deptTypeCode: '부서 유형',
  approvalAutoYn: '결재선 자동연동',
  sortOrdr: '정렬 순서',
  portalVisibleYn: '조직도 노출',
  useYn: '사용 여부',
  validFrom: '유효 시작일',
  validTo: '유효 종료일',
  deptDesc: '비고 / 설명',
}

/** HR 연동 부서에서 잠그는 입력들 (인사DB 기준이라 포털에서 바꾸지 못한다). */
const HR_LOCKED_KEYS = ['deptCode', 'deptNm', 'deptNmEn', 'parentId', 'deptTypeCode', 'validFrom', 'validTo', 'useYn']

/** 새 부서 폼의 기본값 */
const defaultValues = () => ({
  parentId: '', deptCode: '', deptNm: '', deptNmEn: '', deptTypeCode: 'TEAM', managerUserId: '',
  approvalAutoYn: 'N', sortOrdr: 1, portalVisibleYn: 'Y', useYn: 'Y', validFrom: todayKey(), validTo: '9999-12-31', deptDesc: '',
})

/**
 * @param {Object} ctx - context.js 가 만든 공유 보따리
 * @returns {Object} headingElement, element(기본정보 패널), editor(form), controls, fill(), discard(), managerName, 버튼들
 */
export function createDetailForm(ctx) {
  const { state } = ctx

  // ---------- 제목 줄 ----------
  // [설계서 ④] 제목 줄: 부서명 [사용중] [인사연동] / 경로 / 코드 · 최종수정
  const heading = element('h2', { text: '부서를 선택해 주세요.' })
  const useBadge = element('span', { className: 'badge' })
  const origin = element('span', { className: 'badge' })
  const pathText = element('p', { className: 'organization-detail-path' })
  const lastModified = element('span', { className: 'organization-detail-last-modified' })
  const headingElement = element('div', { className: 'organization-detail-heading' }, [
    element('div', { className: 'organization-detail-title' }, [heading, useBadge, origin]),
    pathText,
    element('div', { className: 'organization-detail-meta' }, [lastModified]),
  ])

  // [설계서 ④] 상세 탭: 기본정보 / 소속원 n / 변경이력 (선택한 탭만 보인다)
  const historyPanel = panel('변경이력', [element('p', { className: 'muted', text: '변경 이력 API 연계 후 이용할 수 있습니다.' })], { className: 'panel organization-history-panel' })
  const tabBar = element('div', { className: 'role-tabs standard-tabs', attrs: { role: 'tablist', 'aria-label': '부서 상세 탭' } })
  let activeTab = 'BASIC'
  let memberTotal = 0
  function renderTabs() {
    const labels = [['BASIC', '기본정보'], ['MEMBERS', `소속원 ${memberTotal}`], ['HISTORY', '변경이력']]
    tabBar.replaceChildren(...labels.map(([key, label]) => ctx.button(label, () => { activeTab = key; renderTabs() },
      { className: `button role-tab${activeTab === key ? ' is-active' : ''}`, attrs: { role: 'tab', 'aria-selected': String(activeTab === key), tabindex: activeTab === key ? '0' : '-1' } })))
    basicPanel.hidden = activeTab !== 'BASIC'
    ctx.parts.members.element.hidden = activeTab !== 'MEMBERS'
    historyPanel.hidden = activeTab !== 'HISTORY'
  }

  // ---------- 입력 컨트롤 ----------
  const controls = {
    deptCode: field('code', 'text', { maxlength: '5', required: '', pattern: 'D[0-9]{4}', placeholder: 'D + 숫자 4자리' }),
    deptNm: field('name', 'text', { maxlength: '100', required: '' }),
    deptNmEn: field('english', 'text', { maxlength: '100' }),
    parentId: selectControl('dept-parent', [{ value: '', label: '최상위' }]),
    deptTypeCode: selectControl('dept-type', [['HQ', '본부'], ['DIVISION', '실'], ['TEAM', '팀'], ['PART', '파트'], ['TF', '임시 TF']]
      .map(([value, label]) => ({ value, label }))),
    managerUserId: field('manager', 'hidden'),
    approvalAutoYn: selectControl('dept-approval-auto', [{ value: 'N', label: '미지정' }, { value: 'Y', label: '부서장을 기본 결재자로 지정' }]),
    sortOrdr: field('order', 'number', { min: '0', max: '99999', required: '' }),
    portalVisibleYn: radioGroup('dept-visibility', [['Y', '노출'], ['N', '숨김']]),
    useYn: radioGroup('dept-use', [['Y', '사용'], ['N', '사용중지']]),
    validFrom: field('from', 'date', { required: '' }),
    validTo: field('to', 'date', { required: '' }),
    deptDesc: element('textarea', { className: 'form-control', attrs: { id: 'dept-description', rows: '3', maxlength: String(DEPT_DESC_MAX_LENGTH) } }),
  }
  for (const [key, label] of Object.entries(ARIA_LABELS)) controls[key].setAttribute('aria-label', label)
  for (const key of ['deptCode', 'deptNm', 'sortOrdr', 'validFrom', 'validTo']) controls[key].setAttribute('aria-required', 'true')

  // 설명 글자 수 카운터 (우측 하단 `n / 200자`)
  const descCount = element('span', { className: 'organization-desc-count', attrs: { 'aria-live': 'polite' } })
  const updateDescCount = () => { descCount.textContent = `${controls.deptDesc.value.length} / ${DEPT_DESC_MAX_LENGTH}자` }
  controls.deptDesc.setAttribute('placeholder', '예: 전사 공통플랫폼 구축 및 운영')
  controls.deptDesc.addEventListener('input', updateDescCount, { signal: ctx.signal })

  // ---------- 선택 버튼(상위부서 / 부서장) ----------
  const managerName = element('span', { text: '미지정' })
  const parentChooseButton = ctx.button('상위부서 선택', () => ctx.parts.dialogs.chooseParent())
  const headChooseButton = ctx.button('부서장 선택', () => void ctx.parts.dialogs.chooseHead())

  // ---------- 폼 배치 ----------
  const radioField = (label, group) => element('div', { className: 'form-field' }, [
    element('span', { className: 'form-field-label', text: label }),
    group,
  ])
  const pickerField = (labelNode, controlNodes) => element('div', { className: 'organization-picker-field' }, [
    labelNode,
    element('div', { className: 'organization-picker-control' }, controlNodes),
  ])
  const descField = wrappedFormField('부서 설명', controls.deptDesc, { className: 'form-field organization-wide-field' })
  descField.append(descCount)

  const editor = element('form', { className: 'organization-form' }, [
    element('div', { className: 'organization-form-grid form-area' }, [
      wrappedFormField('부서코드', controls.deptCode),
      wrappedFormField('부서명 (국문)', controls.deptNm),
      wrappedFormField('부서명 (영문)', controls.deptNmEn),
      wrappedFormField('부서 유형', controls.deptTypeCode),
      pickerField(
        element('label', { className: 'form-field-label', text: '상위부서', attrs: { for: controls.parentId.id } }),
        [controls.parentId, parentChooseButton],
      ),
      pickerField(
        element('span', { className: 'form-field-label', text: '부서장 지정' }),
        [managerName, headChooseButton],
      ),
      wrappedFormField('결재선 자동연동', controls.approvalAutoYn),
      radioField('조직도 노출', controls.portalVisibleYn),
      element('div', { className: 'form-field organization-wide-field', attrs: { role: 'group', 'aria-label': '유효기간' } }, [
        element('span', { className: 'form-field-label is-required', text: '유효기간' }),
        element('div', { className: 'form-range' }, [controls.validFrom, element('span', { className: 'form-range-sep', text: '~' }), controls.validTo]),
      ]),
      descField,
    ]),
    controls.managerUserId, // 화면에 안 보이는 hidden 값(부서장 ID)
  ])

  // ---------- 하단 작업 버튼 ----------
  // [설계서 ⑥] 왼쪽은 상태 변경([사용중지]/[다시 사용]), 오른쪽은 변경 N건·[취소]·【저장】. 삭제는 조직도 [더보기]로 옮겼다.
  const suspendButton = ctx.button('사용중지', () => ctx.parts.dialogs.openSuspendConfirm(), { className: 'button button-danger' })
  const resumeButton = ctx.button('다시 사용', () => { controls.useYn.value = 'Y'; void ctx.actions.saveDepartment() })
  const changeCount = element('span', { className: 'muted organization-change-count', attrs: { role: 'status' } })
  const stateNote = element('span', { className: 'muted' })
  const cancelButton = ctx.button('취소', () => {
    if (!state.busy && discard()) fill(state.current || {})
  })
  const saveButton = ctx.button('저장', () => void ctx.actions.saveDepartment(), { className: 'button' })

  const policyTooltip = element('span', {
    className: 'organization-policy-tooltip',
    text: '?',
    attrs: {
      role: 'img',
      'aria-label': '부서 기준정보 권한 안내',
      title: 'HR 연동 부서의 명칭·코드·상위·유형·유효기간·사용 상태는 인사 원천에서 변경합니다. 노출·정렬·부서장·결재 기본설정은 포털에서 관리합니다.',
    },
  })
  // [설계서 ④] HR연동 부서를 선택했을 때만 보이는 잠금 안내
  const hrNotice = element('p', {
    className: 'organization-hr-notice',
    text: '! HR연동 부서: 코드, 부서명, 상위부서, 사용여부는 인사DB 기준입니다(잠김).',
    attrs: { hidden: '', role: 'note' },
  })
  const footerElement = element('div', { className: 'organization-panel-actions organization-editor-actions organization-sticky-actions' }, [
    element('div', { className: 'toolbar-group' }, [suspendButton, resumeButton, stateNote]),
    element('div', { className: 'toolbar-group' }, [changeCount, cancelButton, saveButton]),
  ])
  const basicPanel = panel('부서 기본정보', [policyTooltip, editor, hrNotice], {
    className: 'panel organization-basic-panel',
  })

  // ---------- 이벤트 ----------
  editor.addEventListener('submit', (event) => {
    event.preventDefault()
    void ctx.actions.saveDepartment()
  }, { signal: ctx.signal })
  // 입력이 바뀌면 "저장 안 한 변경" 표시
  let baseline = {}
  const CHANGE_LABELS = { deptNm: '부서명', deptNmEn: '영문명', parentId: '상위부서', deptTypeCode: '유형', approvalAutoYn: '결재선', portalVisibleYn: '노출', validFrom: '시작일', validTo: '종료일', deptDesc: '설명' }
  const updateChangeCount = () => {
    const changed = Object.entries(CHANGE_LABELS).filter(([key]) => String(controls[key].value) !== String(baseline[key])).map(([, label]) => label)
    if (state.managerChanged) changed.push('부서장')
    changeCount.textContent = changed.length ? `변경 ${changed.length}건: ${changed.join(', ')}` : ''
  }
  for (const eventName of ['input', 'change']) {
    editor.addEventListener(eventName, () => { state.dirty = true; updateChangeCount() }, { signal: ctx.signal })
  }
  // 정렬 순서 입력은 트리의 [순서저장] 대기 목록에도 반영한다.
  controls.sortOrdr.addEventListener('change', () => {
    const value = Number(controls.sortOrdr.value)
    const valid = Number.isInteger(value) && value >= 0 && value <= 99999
    if (!state.current || !valid) return
    state.pendingOrder.set(state.current.deptId, { deptId: state.current.deptId, sortOrdr: value, version: state.current.version })
  }, { signal: ctx.signal })

  // ---------- 동작 ----------
  /** 저장 안 한 변경이 있으면 버릴지 묻는다. 버려도 되면 true. */
  function discard() {
    return !state.dirty || window.confirm('저장하지 않은 부서 정보가 있습니다. 입력을 초기화하시겠습니까?')
  }

  /** 상위부서 드롭다운 옵션: 자기 자신과 하위 부서는 제외한다(순환 방지). */
  function fillParentOptions(values) {
    const current = state.current
    const all = flatten(state.allTree)
    const excluded = new Set(
      all.filter((node) => current && (String(node.deptId) === String(current.deptId) || String(node.deptPath || '').includes(`/${current.deptId}/`)))
        .map((node) => String(node.deptId)),
    )
    // 경로(deptPath)가 없는 트리 응답도 자식 연결을 따라 제외한다.
    const own = all.find((node) => String(node.deptId) === String(current?.deptId))
    if (own) flatten([own]).forEach((node) => excluded.add(String(node.deptId)))

    const candidates = all.filter((node) =>
      !excluded.has(String(node.deptId)) && (node.useYn === 'Y' || String(node.deptId) === String(values.parentId)))
    controls.parentId.replaceChildren(
      element('option', { text: '최상위 부서', attrs: { value: '' } }),
      ...candidates.map((node) => element('option', { text: `${node.deptNm} (${node.deptCode})`, attrs: { value: String(node.deptId) } })),
    )
    controls.parentId.value = String(values.parentId || '')
  }

  /** 서버에서 받은 부서 값(또는 빈 값)을 폼·제목·버튼 상태에 반영한다. */
  function fill(values) {
    const defaults = defaultValues()
    const isEmpty = state.mode === 'empty'
    const isEdit = state.mode === 'edit'
    const isHr = values.sourceCode === 'HR'

    for (const [key, control] of Object.entries(controls)) {
      control.value = values[key] ?? defaults[key]
      control.disabled = isEmpty || state.busy
    }
    updateDescCount()
    fillParentOptions(values)
    controls.deptCode.readOnly = isEdit // 등록 후 코드는 읽기 전용
    hrNotice.hidden = !isHr
    if (isHr) HR_LOCKED_KEYS.forEach((key) => { controls[key].disabled = true })

    parentChooseButton.disabled = state.busy || isEmpty || isHr
    headChooseButton.disabled = state.busy || !isEdit
    saveButton.disabled = state.busy || isEmpty
    cancelButton.disabled = state.busy || isEmpty
    const isStopped = values.useYn === 'N'
    suspendButton.hidden = isStopped || !isEdit
    resumeButton.hidden = !isStopped || !isEdit
    suspendButton.disabled = state.busy || !isEdit || isHr
    resumeButton.disabled = state.busy || isHr
    stateNote.textContent = isHr && isEdit ? '인사연동 부서는 상태를 여기서 바꿀 수 없습니다.' : ''
    ctx.parts.tree.setDeleteEnabled(isEdit && !isHr)
    baseline = Object.fromEntries(Object.keys(CHANGE_LABELS).map((key) => [key, controls[key].value]))
    updateChangeCount()

    managerName.textContent = values.managerName || '미지정'
    state.dirty = false
    state.managerChanged = false

    heading.textContent = state.mode === 'create' ? '신규 부서 등록' : values.deptNm ? `${values.deptNm} (${values.deptCode})` : '부서를 선택해 주세요.'
    origin.textContent = isHr ? '인사연동' : isEdit || state.mode === 'create' ? '직접등록' : ''
    useBadge.textContent = isEdit ? (values.useYn === 'N' ? '사용중지' : '사용중') : ''
    useBadge.classList.toggle('badge-muted', !useBadge.textContent)
    pathText.textContent = isEdit ? pathOf(values) : ''
    memberTotal = Number(values.primaryCount || 0) + Number(values.concurrentCount || 0)
    renderTabs()
    origin.classList.toggle('badge-muted', !origin.textContent)
    lastModified.textContent = isEdit && values.updatedAt
      ? `최종수정 ${values.updatedByName || '시스템'} ${String(values.updatedAt).slice(0, 10)}`
      : ''
    ctx.parts.members.showSummary(values)
  }

  /** 회사 > 상위 부서 > 현재 부서 경로 문구. 조직 트리의 상위 연결을 따라 올라간다. */
  function pathOf(values) {
    const byId = new Map(flatten(state.allTree).map((node) => [String(node.deptId), node]))
    const names = []
    for (let node = byId.get(String(values.deptId)); node; node = byId.get(String(node.parentId))) names.unshift(node.deptNm)
    return names.join(' > ')
  }

  /** 저장 중에는 폼을 잠근다. */
  function setInert(value) {
    editor.inert = value
  }

  return {
    headingElement, tabBar, historyPanel, footerElement, element: basicPanel, editor, controls, managerName, saveButton,
    fill, discard, setInert,
  }
}
