/**
 * @fileName menu-auth-matrix-screen.js
 * @description 메뉴 권한 관리(AMM_MENU_AUTH) 단일 화면(운영·미리보기 공용). 좌측 역할 목록(Master) + 우측 5종 권한 트리 매트릭스(Detail: 조회(접근)·등록·수정·삭제·엑셀).
 *              데이터 출처는 source 어댑터가 제공한다(운영: 권한그룹 API, 미리보기: 샘플 서비스).
 * @see pages/amm/menu-auth-screen.js(운영 어댑터), pages/amm/menu-auth-preview-screen.js(미리보기 어댑터)
 * @중요기능 트리 3-State 일괄 체크, 조회↔행위 정합성, 기본 역할 잠금, 엑셀 추가 시 변경 사유 모달, 변경 요약·메모, CSV 내보내기
 * @dependencies ../../common/dom.js, ../../components/{button,form-field,screen-kit,modal,download}.js, ../../features/permissions/menu-permission-service.js
 * @연계API source 어댑터 계약: init() → { roles, tree, areas }, load(roleValue) → Map(menuId → Set 키), save(roleValue, Map, reason), 선택 copy 없음(load 재사용)
 * @history 2026.11.24 탭 제거 단일 화면 신규 작성(와이어프레임 AMM_MENU_AUTH 반영)
 */
import { openHistoryDialog } from './menu-tree/dialogs.js'
import { element } from '../../common/dom.js'
import { createButtonFactory } from '../../components/form/button.js'
import { formInput, inputControl, selectControl, withAllOption, wrappedFormField } from '../../components/form/form-field.js'
import { createFeedback, dataGrid, pageHeader, paginate, pager } from '../../components/kit/screen-kit.js'
import { createModal } from '../../components/ui/modal.js'
import { downloadCsv } from '../../components/widgets/download.js'
import { formatMinute } from '../../common/date.js'
import { PERMISSION_COLUMNS, supportsTitle } from '../../features/permissions/menu-permission-service.js'

const KEY_LABEL = { R: '조회', C: '등록', U: '수정', D: '삭제', X: '엑셀', M: '민감정보' }
const COLUMNS = [
  ...PERMISSION_COLUMNS.filter((column) => column.key !== 'access'),
  { key: 'M', label: '민감정보' },
] // 6종: R C U D X M
const ROLE_PAGE_SIZE = 4
const DEFAULT_REASON = '역할 메뉴 권한 변경'
const sameKeys = (a, b) => [...a].sort().join() === [...b].sort().join()
const cloneGrants = (grants) => new Map([...grants].map(([id, keys]) => [id, new Set(keys)]))

/** 저장본 대비 추가·해제된 키를 비고 문구로 만든다. 예) "* 등록 추가 / 엑셀 추가 ★ / 메뉴 숨김". */
function diffNote(saved, now) {
  const notes = []
  for (const key of ['C', 'U', 'D', 'X', 'M']) {
    if (now.has(key) && !saved.has(key)) notes.push(key === 'X' ? '엑셀 추가 ★' : `${KEY_LABEL[key]} 추가`)
    if (!now.has(key) && saved.has(key)) notes.push(`${KEY_LABEL[key]} 해제`)
  }
  if (now.has('R') && !saved.has('R')) notes.unshift('메뉴 노출')
  if (!now.has('R') && saved.has('R')) notes.unshift('메뉴 숨김')
  return notes.length ? `* ${notes.join(' / ')}` : ''
}

/** 트리의 말단(화면) 노드 목록을 한 번만 계산해 둔다. */
const leafCache = new WeakMap()
function leavesOf(node) {
  if (!leafCache.has(node)) leafCache.set(node, node.children.length ? node.children.flatMap(leavesOf) : [node])
  return leafCache.get(node)
}

/**
 * @name mountMenuAuth
 * @param {Object} context - 라우터 컨텍스트(container, route, preview, signal)
 * @param {Object} source - 데이터 어댑터
 * @returns {Function} 정리 함수
 */
export function mountMenuAuth(context, source) {
  const { container, route, preview, signal } = context
  const feedback = createFeedback()
  const modal = createModal()
  const roleBox = element('div', { className: 'menu-auth-role-page' })
  const previewBox = element('div', { className: 'menu-auth-preview-page', attrs: { hidden: '' } })
  const searchParams = new URLSearchParams(globalThis.location?.search ?? '')
  const managedRole = context.managedRole
  const embedded = Boolean(managedRole) || searchParams.get('embed') === 'Y'
  const managedValue = managedRole ? String(preview ? managedRole.roleCode : managedRole.id) : null
  const state = {
    roles: [], tree: [], areas: [], role: '', saved: new Map(), draft: new Map(), counts: new Map(), modified: new Map(),
    area: '', system: 'ADM', business: '', roleName: '', roleType: '', roleUse: 'Y', roleKeyword: '', menuKeyword: '', showDetailConditions: false,
    changedOnly: false, allowedOnly: false, rolePage: 1, collapsed: new Set(),
    tab: 'role', previewUserId: '', includeDraft: false, selectedMenus: new Set(), appliedScope: 'selected', excludeProtected: false,
  }
  let disposed = false
  let loadVersion = 0
  let lockedNoticeTimer = 0
  const btn = createButtonFactory(signal)
  const disabledButton = (text) => { const button = btn(text, () => {}); button.disabled = true; button.title = '해당 기능은 연결되지 않았습니다.'; return button }
  const currentRole = () => state.roles.find((role) => role.value === state.role)
  const isLocked = () => Boolean(currentRole()?.base)
  const keysOf = (id) => state.draft.get(id) ?? new Set()
  const draftSnapshot = () => JSON.stringify(state.tree.flatMap(leavesOf).map((leaf) => [leaf.id, [...keysOf(leaf.id)].sort()]))
  const supported = (nodes, key) => nodes.filter((node) => supportsTitle(node.title, key))
  const fail = (error) => { if (!disposed && !signal?.aborted) feedback.show(error?.message || '요청을 처리하지 못했습니다.', true) }

  /** 말단 메뉴의 권한 토글. 기능 없는 칸은 무시하고, 조회 해제 시 행위를 모두 지우며, 행위 선택 시 조회를 함께 켠다. */
  function toggleLeaf(node, key, checked) {
    if (node.id === 'UAM_USER_DETAIL_HIDDEN') return
    if (!supportsTitle(node.title, key)) return
    const keys = new Set(keysOf(node.id))
    checked ? keys.add(key) : keys.delete(key)
    if (key === 'R' && !checked) keys.clear()
    if (checked) keys.add('R')
    state.draft.set(node.id, keys)
  }
  /** 저장용 사본: 말단은 그대로, 상위 메뉴는 하위 말단의 합집합으로 채운다. */
  function withBranchKeys() {
    const result = cloneGrants(state.draft)
    const fill = (node) => {
      if (!node.children.length) return
      node.children.forEach(fill)
      const union = new Set()
      leavesOf(node).forEach((leaf) => keysOf(leaf.id).forEach((key) => union.add(key)))
      result.set(node.id, union)
    }
    state.tree.forEach(fill)
    return result
  }

  async function selectRole(value) {
    const version = ++loadVersion
    const roleAtRequest = state.role
    const draftAtRequest = draftSnapshot()
    try {
      const grants = await source.load(value)
      if (disposed || version !== loadVersion) return
      if (roleAtRequest !== state.role || draftAtRequest !== draftSnapshot()) {
        feedback.show('조회 중 변경한 권한은 유지했습니다. 다시 선택해 주세요.')
        return
      }
      state.role = value
      state.saved = cloneGrants(grants)
      state.draft = cloneGrants(grants)
      const roleLeaves = state.tree.flatMap(leavesOf)
      state.counts.set(value, roleLeaves.filter((leaf) => state.saved.get(leaf.id)?.has('R')).length)
      feedback.show('')
      renderRole()
    } catch (error) { fail(error) }
  }

  async function doSave(reasonText) {
    if (container.dataset.permissionSaving === 'true') return
    container.dataset.permissionSaving = 'true'
    const submittedDraft = cloneGrants(state.draft)
    try {
      await source.save(state.role, withBranchKeys(), reasonText)
      if (disposed) return
      // 저장 요청 이후에 바뀐 체크는 미저장 변경으로 남긴다.
      state.saved = submittedDraft
      state.modified.set(state.role, new Date())
      state.counts.set(state.role, state.tree.flatMap(leavesOf).filter((leaf) => state.saved.get(leaf.id)?.has('R')).length)
      feedback.show('권한 설정을 저장했습니다.')
      renderRole()
    } catch (error) { fail(error) }
    finally { delete container.dataset.permissionSaving }
  }
  function openReasonModal(excelAdded) {
    const reason = element('textarea', { className: 'form-control', attrs: { rows: '3', maxlength: '200', 'aria-label': '변경 사유' } })
    const error = element('p', { className: 'notice notice-error', attrs: { role: 'alert', hidden: '' } })
    const confirm = btn('저장', () => {
      if (reason.value.trim().length < 5) { error.textContent = '변경 사유를 5자 이상 입력해 주세요.'; error.hidden = false; return }
      modal.close(); void doSave(reason.value.trim())
    }, 'button')
    modal.open('엑셀 권한 변경 사유', element('div', {}, [
      element('p', { text: `엑셀 다운로드 권한 ${excelAdded}건이 추가됩니다. 보안 감사를 위해 변경 사유를 남겨 주세요.` }),
      wrappedFormField('변경 사유 (필수, 5~200자)', reason), error,
      element('div', { className: 'form-actions-end' }, [btn('취소', () => modal.close()), confirm]),
    ]))
  }

  /** 현재 역할의 권한 매트릭스를 CSV 로 내려받는다(말단 메뉴만, 상위 경로 포함). */
  function exportCsv() {
    const rows = []
    const walk = (node, path) => {
      const names = [...path, node.title]
      if (node.children.length) return node.children.forEach((child) => walk(child, names))
      rows.push([names.join(' > '), ...COLUMNS.map((column) => (supportsTitle(node.title, column.key) ? (keysOf(node.id).has(column.key) ? 'Y' : 'N') : '-'))])
    }
    state.tree.forEach((node) => walk(node, []))
    const code = (currentRole()?.code ?? 'role').replaceAll(/[^A-Za-z0-9_-]/g, '_')
    downloadCsv(['메뉴', ...COLUMNS.map((column) => column.label)], rows, `menu-permission-${code}.csv`)
  }

  function renderRole() {
    const role = currentRole()
    if (!role) return
    const locked = isLocked()
    const rerender = () => renderRole()
    const roleLeaves = state.tree.flatMap(leavesOf)
    // 변경 요약: 저장본 대비 추가(새로 켜진 키)·해제(꺼진 키) 건수와 엑셀 추가 건수 (말단 메뉴 기준)
    let pending = 0, added = 0, removed = 0, excelAdded = 0
    roleLeaves.forEach((leaf) => {
      const now = keysOf(leaf.id), base = state.saved.get(leaf.id) ?? new Set()
      if (!sameKeys(now, base)) pending++
      for (const key of Object.keys(KEY_LABEL)) {
        if (now.has(key) && !base.has(key)) { added++; if (key === 'X') excelAdded++ }
        if (!now.has(key) && base.has(key)) removed++
      }
    })
    if (managedRole) container.dataset.permissionDirty = String(pending > 0)
    const isChanged = (leaf) => !sameKeys(keysOf(leaf.id), state.saved.get(leaf.id) ?? [])
    const cellChanged = (leaf, key) => keysOf(leaf.id).has(key) !== (state.saved.get(leaf.id) ?? new Set()).has(key)
    const withMark = (check, changed) => changed ? element('span', { className: 'menu-auth-cell is-changed' }, [check, element('span', { className: 'menu-auth-mark', text: '*', attrs: { 'aria-hidden': 'true' } })]) : check

    // ② 통합 검색 조건 영역
    const system = selectControl('menu-system', [{ value: 'ADM', label: '관리자 포털' }], { value: state.system })
    const area = selectControl('menu-portal', withAllOption(state.areas), { value: state.area })
    const business = selectControl('menu-business', withAllOption(), { value: state.business })
    const roleName = formInput('search', { id: 'menu-role-name', value: state.roleName, attrs: { placeholder: '역할명/ID', maxlength: '50' } })
    const roleType = selectControl('menu-role-type', withAllOption([{ value: 'base', label: '기본' }, { value: 'work', label: '업무' }]), { value: state.roleType })
    const roleUse = selectControl('menu-role-use', [{ value: 'Y', label: '사용' }, { value: 'N', label: '미사용' }, { value: '', label: '전체' }], { value: state.roleUse })
    // 설계서 ③: 대상시스템·역할명/코드·사용여부만 1행, 업무구분·역할유형은 [상세조건](기본 접힘). 메뉴명 찾기는 권한표 위(⑤)로 옮겼다.
    const detailConditions = element('div', { className: 'menu-auth-detail-conditions', attrs: { id: 'menu-auth-detail-conditions' } }, [wrappedFormField('업무구분', business), wrappedFormField('역할유형', roleType)])
    detailConditions.hidden = !state.showDetailConditions
    const detailToggle = btn('상세조건', () => { state.showDetailConditions = !state.showDetailConditions; detailConditions.hidden = !state.showDetailConditions; detailToggle.setAttribute('aria-expanded', String(state.showDetailConditions)) })
    detailToggle.setAttribute('aria-expanded', String(state.showDetailConditions))
    detailToggle.setAttribute('aria-controls', 'menu-auth-detail-conditions')
    const searchForm = element('form', { className: 'role-search-form', attrs: { 'aria-label': '역할 검색' } }, [
      wrappedFormField('대상시스템', system),
      wrappedFormField('역할명/코드', roleName),
      wrappedFormField('사용여부', roleUse),
      detailConditions,
      element('div', { className: 'search-actions' }, [
        detailToggle,
        btn('초기화', () => { Object.assign(state, { system: 'ADM', area: '', business: '', roleName: '', roleType: '', roleUse: 'Y', roleKeyword: '', rolePage: 1 }); rerender() }),
        element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } }),
      ]),
    ])
    searchForm.addEventListener('submit', (event) => {
      event.preventDefault()
      Object.assign(state, { system: system.value, area: area.value, business: business.value, roleName: roleName.value.trim(), roleType: roleType.value, roleUse: roleUse.value, rolePage: 1 })
      rerender()
      roleBox.querySelector('.menu-auth-matrix mark')?.scrollIntoView({ block: 'center' })
    }, { signal })

    // ③ 좌측 마스터: 역할 목록(빠른검색 + 단행 그리드 + 페이징)
    const includes = (role, word) => `${role.name} ${role.code}`.toLowerCase().includes(word.toLowerCase())
    const filteredRoles = state.roles.filter((item) => (item.value === state.role || (includes(item, state.roleKeyword) && includes(item, state.roleName)
      && (!state.roleType || (state.roleType === 'base') === item.base) && (!state.roleUse || (state.roleUse === 'Y') === item.use))))
    const rolePage = paginate(filteredRoles, state.rolePage, ROLE_PAGE_SIZE)
    const menuCount = (item) => item.allMenus ? '전체' : (state.counts.has(item.value) ? `${state.counts.get(item.value)}개` : (item.menuCount === undefined ? '−' : `${item.menuCount}개`))
    const baseCount = filteredRoles.filter((item) => item.base).length
    const workCount = filteredRoles.length - baseCount
    const roleMoveButton = btn('역할 관리로 이동', () => { globalThis.location.assign('/wcps/pages/amm/role-mgt.html') })
    const roles = element('section', { className: 'panel menu-auth-roles' }, [
      element('div', { className: 'menu-auth-role-list-heading' }, [
        element('h2', { text: `총 ${filteredRoles.length}건 (기본 ${baseCount} / 업무 ${workCount})` }),
        roleMoveButton,
      ]),
      dataGrid([
        { title: '역할명/코드', render: (item) => {
          const roleButton = btn('', () => {
            if (item.value === state.role) return
            if (pending && !globalThis.confirm('저장하지 않은 메뉴 권한 변경을 버리시겠습니까?')) return
            void selectRole(item.value)
          }, 'text-button menu-auth-role-item')
          roleButton.setAttribute('aria-current', String(item.value === state.role))
          roleButton.append(element('strong', { text: item.name }), element('small', { text: `${item.code}${item.base ? ' (기본)' : ''}` }))
          return roleButton
        } },
        { title: '메뉴', render: menuCount }, { title: '인원', render: (item) => (item.memberCount === undefined ? '−' : `${item.memberCount}명`) },
      ], rolePage.items, { caption: '역할 목록', rowKey: (item) => item.value, selectedKey: state.role }),
      pager(rolePage, (page) => { state.rolePage = page; rerender() }, signal, { ariaLabel: '역할 목록 페이지 이동', className: 'pagination menu-auth-pager' }),
      element('p', { className: 'muted menu-auth-hint', text: '※ 인원(명) 클릭 시 대상 직원 명단 확인은 연결되지 않았습니다.' }),
      element('p', { className: 'muted menu-auth-hint', text: '※ 새 역할 생성은 역할 관리 화면에서 합니다.' }),
    ])

    // ④ 우측: 트리 매트릭스 (조회(접근)·등록·수정·삭제·엑셀)
    const keywordOn = Boolean(state.menuKeyword)
    const word = state.menuKeyword.toLowerCase()
    const isProtectedMenu = (leaf) => /권한|보안|시스템/.test(`${leaf.title} ${leaf.code ?? ''}`)
    const visibleLeaf = (leaf) =>
      (!state.changedOnly || isChanged(leaf))
      && (!state.allowedOnly || keysOf(leaf.id).has('R'))
      && (!state.excludeProtected || !isProtectedMenu(leaf))
      && (!keywordOn || `${leaf.title} ${leaf.code ?? ''}`.toLowerCase().includes(word))
    const collect = (node, depth) => {
      if (!node.children.length) return visibleLeaf(node) ? [{ node, depth }] : []
      const groups = node.children.map((child) => collect(child, depth + 1)).filter((group) => group.length)
      const childRows = groups.flatMap((group, index) => {
        group[0].last = index === groups.length - 1
        return group
      })
      if (!childRows.length) return []
      const open = keywordOn || !state.collapsed.has(node.id) // 메뉴명 찾기: 일치 그룹 자동 펼침
      return [{ node, depth, branch: true, open }, ...(open ? childRows : [])]
    }
    const rows = state.tree.filter((node) => !state.area || node.area === state.area).flatMap((node) => collect(node, 0))
    const titleCell = (title) => {
      const at = keywordOn ? title.toLowerCase().indexOf(word) : -1
      if (at < 0) return document.createTextNode(title)
      const end = at + word.length
      return element('span', {}, [document.createTextNode(title.slice(0, at)), element('mark', { text: title.slice(at, end) }), document.createTextNode(title.slice(end))])
    }
    const HIDDEN_ID = 'UAM_USER_DETAIL_HIDDEN'
    const editableLeaf = (leaf) => leaf.id !== HIDDEN_ID && !isProtectedMenu(leaf)
    /** 체크박스 한 칸: 미지원·잠금·상속은 disabled 로 구분하고 상태는 checked·indeterminate 로만 표현한다. */
    const stateCheck = (label, { checked = false, indeterminate = false, disabled = false, className = '' } = {}) => {
      const check = inputControl('checkbox', { label })
      check.checked = checked
      check.indeterminate = indeterminate
      check.disabled = disabled
      if (className) check.className = className
      return check
    }
    const checkCell = (child) => element('td', { className: 'menu-auth-check-cell' }, [child])
    const unsupportedCell = (row, column) => checkCell(stateCheck(`${row.node.title} ${column.label} 미지원`, { disabled: true, className: 'is-unsupported' }))

    const selectCell = (row) => {
      const targets = (row.branch ? leavesOf(row.node) : [row.node]).filter(editableLeaf)
      const allSelected = targets.length > 0 && targets.every((leaf) => state.selectedMenus.has(leaf.id))
      const someSelected = targets.some((leaf) => state.selectedMenus.has(leaf.id))
      const check = stateCheck(`${row.node.title} 선택`, { checked: allSelected, indeterminate: someSelected && !allSelected, disabled: targets.length === 0 })
      check.addEventListener('change', () => {
        targets.forEach((leaf) => check.checked ? state.selectedMenus.add(leaf.id) : state.selectedMenus.delete(leaf.id))
        rerender()
      }, { signal })
      return element('td', { className: 'menu-auth-select-cell' }, [check])
    }
    const treeCell = (row) => {
      const connector = element('span', { className: 'menu-auth-connector', text: row.depth ? (row.last ? '└' : '├') : '', attrs: { 'aria-hidden': 'true' } })
      const cell = element('td', { className: 'menu-auth-tree-cell' })
      cell.style.setProperty('--depth', String(row.depth))
      if (!row.branch) {
        cell.append(element('span', { className: 'menu-auth-leaf' }, [connector, element('span', { className: 'menu-auth-toggle-spacer', attrs: { 'aria-hidden': 'true' } }), titleCell(row.node.title)]))
        return cell
      }
      const toggleBranch = btn('', () => {
        row.open ? state.collapsed.add(row.node.id) : state.collapsed.delete(row.node.id)
        rerender()
        roleBox.querySelectorAll('.menu-auth-branch').forEach((item) => { if (item.dataset.nodeId === String(row.node.id)) item.focus() })
      }, 'text-button menu-auth-branch')
      toggleBranch.dataset.nodeId = row.node.id
      toggleBranch.append(element('span', { className: 'menu-auth-toggle', text: row.open ? '−' : '+', attrs: { 'aria-hidden': 'true' } }), titleCell(row.node.title))
      toggleBranch.setAttribute('aria-expanded', String(row.open))
      cell.append(connector, toggleBranch)
      return cell
    }
    const actionCell = (row, column) => {
      if (row.branch) {
        const supportedLeaves = supported(leavesOf(row.node), column.key)
        if (!supportedLeaves.length) return unsupportedCell(row, column)
        const targets = supportedLeaves.filter(editableLeaf)
        const count = supportedLeaves.filter((leaf) => keysOf(leaf.id).has(column.key)).length
        const groupCheck = stateCheck(`${row.node.title} 전체 ${column.label}`, {
          checked: count === supportedLeaves.length, indeterminate: count > 0 && count < supportedLeaves.length, disabled: locked || targets.length === 0,
        })
        groupCheck.addEventListener('change', () => { targets.forEach((leaf) => toggleLeaf(leaf, column.key, groupCheck.checked)); rerender() }, { signal })
        return checkCell(groupCheck)
      }
      if (!supportsTitle(row.node.title, column.key)) return unsupportedCell(row, column)
      if (row.node.id === HIDDEN_ID) {
        if (column.key !== 'R' && column.key !== 'U') return unsupportedCell(row, column)
        return checkCell(stateCheck(`${row.node.title} 상위 권한 상속 ${column.label}`, { disabled: true, className: 'is-inherited' }))
      }
      const lockedLeaf = locked || isProtectedMenu(row.node)
      const check = stateCheck(`${row.node.title} ${column.label}${isProtectedMenu(row.node) ? ' 보호 권한 잠금' : ''}`, {
        checked: keysOf(row.node.id).has(column.key), disabled: lockedLeaf, className: lockedLeaf ? 'is-locked' : '',
      })
      check.addEventListener('change', () => { toggleLeaf(row.node, column.key, check.checked); rerender() }, { signal })
      return checkCell(withMark(check, cellChanged(row.node, column.key)))
    }
    const memoText = (row) => {
      if (row.branch) return locked ? '🔒 잠금 역할' : ''
      if (row.node.id === HIDDEN_ID) return '상위상속(display_yn=N)'
      return isChanged(row.node) ? diffNote(state.saved.get(row.node.id) ?? new Set(), keysOf(row.node.id)) : ''
    }
    const bodyRows = rows.length
      ? rows.map((row) => element('tr', {}, [selectCell(row), treeCell(row), ...COLUMNS.map((column) => actionCell(row, column)), element('td', { className: 'menu-auth-memo', text: memoText(row) })]))
      : [element('tr', {}, [element('td', { className: 'empty-cell', text: '조회된 메뉴가 없습니다.', attrs: { colspan: COLUMNS.length + 3 } })])]

    // 열 머리글 일괄 선택(기능이 있는 메뉴만 대상, 적용범위는 ⑤-1 적용범위 설정과 같다)
    const headerChecks = COLUMNS.map((column) => {
      const scopedLeaves = state.appliedScope === 'selected' ? roleLeaves.filter((leaf) => state.selectedMenus.has(leaf.id)) : roleLeaves
      const targets = supported(scopedLeaves, column.key).filter(editableLeaf)
      const count = targets.filter((leaf) => keysOf(leaf.id).has(column.key)).length
      const check = stateCheck(`${column.label} 열 일괄 선택`, { checked: targets.length > 0 && count === targets.length, indeterminate: count > 0 && count < targets.length, disabled: locked || targets.length === 0 })
      check.addEventListener('change', () => { targets.forEach((leaf) => toggleLeaf(leaf, column.key, check.checked)); rerender() }, { signal })
      return check
    })
    const th = (text, attrs = {}) => element('th', { text, attrs: { scope: 'col', ...attrs } })
    const matrixTable = element('table', { className: 'simple-table compact-table menu-auth-matrix-table' }, [
      element('caption', { text: '역할별 메뉴 및 화면 버튼 권한 트리' }),
      element('colgroup', {}, [
        element('col', { className: 'menu-auth-col-select' }), element('col', { className: 'menu-auth-col-tree' }),
        ...COLUMNS.map(() => element('col', { className: 'menu-auth-col-action' })), element('col', { className: 'menu-auth-col-memo' }),
      ]),
      element('thead', {}, [
        element('tr', {}, [th('선택', { rowspan: '2' }), th('메뉴 구조', { rowspan: '2' }), ...headerChecks.map((check) => element('th', { className: 'menu-auth-head-check', attrs: { scope: 'col' } }, [check])), th('변경 내용', { rowspan: '2' })]),
        element('tr', {}, COLUMNS.map((column) => th(column.label))),
      ]),
      element('tbody', {}, bodyRows),
    ])
    const matrix = element('div', { className: 'table-scroll table-frame menu-auth-matrix' }, [matrixTable])

    // ③ 우측 상단 툴바
    const copySource = selectControl('menu-copy', [{ value: '', label: '역할명/코드 선택' }, ...state.roles.filter((item) => item.value !== state.role && item.use !== false).map((item) => ({ value: item.value, label: `${item.name} (${item.code})` }))], {})
    copySource.addEventListener('change', () => { copyButton.disabled = locked || !copySource.value }, { signal })
    copySource.disabled = locked
    // 메뉴명 찾기(⑤): 서버 호출 없이 화면에서 찾는다. 2자 이상 입력 후 Enter.
    const menuKeywordInput = formInput('search', { id: 'menu-search-keyword', value: state.menuKeyword, attrs: { placeholder: '메뉴명 2자 이상 + Enter', maxlength: '50' } })
    menuKeywordInput.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return
      event.preventDefault()
      const value = menuKeywordInput.value.trim()
      if (value && value.length < 2) { feedback.show('메뉴명은 2자 이상 입력해 주세요.', true); return }
      state.menuKeyword = value
      rerender()
      roleBox.querySelector('.menu-auth-matrix mark')?.scrollIntoView({ block: 'center' })
    }, { signal })
    const changedOnly = inputControl('checkbox', { label: '변경한 메뉴만', attrs: { role: 'switch' } })
    changedOnly.checked = state.changedOnly
    changedOnly.addEventListener('change', () => { state.changedOnly = changedOnly.checked; rerender() }, { signal })
    const allowedOnly = inputControl('checkbox', { label: '허용한 메뉴만', attrs: { role: 'switch' } })
    allowedOnly.checked = state.allowedOnly
    allowedOnly.addEventListener('change', () => { state.allowedOnly = allowedOnly.checked; rerender() }, { signal })
    const protectedExclude = inputControl('checkbox', { label: '보호 메뉴 제외', attrs: { role: 'switch' } })
    protectedExclude.checked = state.excludeProtected
    protectedExclude.addEventListener('change', () => { state.excludeProtected = protectedExclude.checked; rerender() }, { signal })
    const visibleTargetLeaves = roleLeaves.filter((leaf) =>
      (!state.area || state.tree.find((node) => node.area === state.area && leavesOf(node).includes(leaf)))
      && (!state.excludeProtected || !/(권한|보안|시스템)/.test(`${leaf.title} ${leaf.code ?? ''}`)))
    const targetLeaves = state.appliedScope === 'selected'
      ? visibleTargetLeaves.filter((leaf) => state.selectedMenus.has(leaf.id))
      : visibleTargetLeaves
    const preset = (title, apply) => { const button = btn(title, () => { targetLeaves.forEach(apply); rerender() }); button.disabled = locked; return button }
    const selectedScope = inputControl('radio', { label: '선택한 메뉴', attrs: { name: 'menu-auth-applied-scope', value: 'selected' } })
    const expandedScope = inputControl('radio', { label: '펼친 메뉴 모두', attrs: { name: 'menu-auth-applied-scope', value: 'expanded' } })
    selectedScope.checked = state.appliedScope === 'selected'
    expandedScope.checked = state.appliedScope === 'expanded'
    selectedScope.addEventListener('change', () => { if (selectedScope.checked) state.appliedScope = 'selected' }, { signal })
    expandedScope.addEventListener('change', () => { if (expandedScope.checked) state.appliedScope = 'expanded' }, { signal })
    const copyButton = btn('가져오기', async () => {
      if (pending && !globalThis.confirm('저장하지 않은 메뉴 권한 변경을 버리고 가져오시겠습니까?')) return
      const roleAtRequest = state.role
      const draftAtRequest = draftSnapshot()
      try {
        const grants = await source.load(copySource.value)
        if (disposed) return
        if (roleAtRequest !== state.role || draftAtRequest !== draftSnapshot()) {
          feedback.show('조회 중 변경한 권한은 유지했습니다. 다시 가져와 주세요.')
          return
        }
        // 보호 메뉴·숨김 상속 메뉴는 현재 값을 유지하고, 미지원 행위는 가져오지 않는다.
        roleLeaves.filter(editableLeaf).forEach((leaf) => {
          const keys = new Set([...(grants.get(leaf.id) ?? [])].filter((key) => supportsTitle(leaf.title, key)))
          state.draft.set(leaf.id, keys)
        })
        feedback.show('선택한 역할의 권한을 가져왔습니다. 저장해야 반영됩니다.')
        renderRole()
      } catch (error) { fail(error) }
    })
    copyButton.disabled = locked || !copySource.value

    // ⑥ 하단 액션 바 (초기화는 좌측 분리, 저장은 우측 단독)
    const modifiedAt = state.modified.get(state.role)
    const resetButton = btn('모든 권한 해제', () => { if (globalThis.prompt(`「${role.name}」의 모든 메뉴 권한을 해제합니다. 계속하려면 역할코드(${role.code})를 입력하세요.`) !== role.code) return; roleLeaves.forEach((leaf) => state.draft.set(leaf.id, new Set())); rerender() }, 'button button-danger')
    resetButton.disabled = locked
    const saveButton = btn('권한 저장', () => {
      if (!pending) return feedback.show('저장할 변경 사항이 없습니다.')
      excelAdded ? openReasonModal(excelAdded) : void doSave(DEFAULT_REASON)
    }, 'button')
    saveButton.disabled = locked || pending === 0
    const cancelButton = btn('취소', () => { if (pending && !globalThis.confirm('저장하지 않은 메뉴 권한 변경을 취소하시겠습니까?')) return; state.draft = cloneGrants(state.saved); feedback.show('변경을 취소했습니다.'); rerender() })
    cancelButton.disabled = locked
    const footer = element('div', { className: 'menu-auth-actions' }, [
      element('div', { className: 'menu-auth-actions-start' }, [
        resetButton,
      ]),
      element('div', { className: 'form-actions-end' }, [element('span', { className: 'muted', text: `변경 ${pending}건 (허용 ${added} / 해제 ${removed})` }), cancelButton, saveButton]),
    ])
    const exportButton = btn('엑셀', () => { try { exportCsv() } catch (error) { fail(error) } })

    const detailPanel = element('section', { className: 'panel' }, [
      element('div', { className: 'panel-heading role-detail-heading menu-auth-title-row' }, [
        element('h2', { text: `${role.name} (${role.code}) [${role.base ? '기본' : '업무'}] [${role.use === false ? '미사용' : '사용'}]${locked ? ' 🔒' : ''}` }),
        element('span', { className: 'muted', text: modifiedAt ? `최종수정 현재 사용자 ${formatMinute(modifiedAt)}` : '최종수정 이 화면에서 저장한 이력 없음' }),
        source.history
          ? btn('변경이력', () => openHistoryDialog(modal, { name: role.name, id: role.code }, (query) => source.history(role.value, query)))
          : disabledButton('변경이력'),
      ]),
      ...(() => {
        if (!locked) return []
        const lockedNotice = element('p', { className: 'notice', attrs: { role: 'status' }, text: '🔒 <기본> 시스템 필수 역할은 읽기 전용입니다. 권한을 변경할 수 없습니다.' })
        globalThis.clearTimeout(lockedNoticeTimer)
        lockedNoticeTimer = globalThis.setTimeout(() => { lockedNotice.hidden = true }, 5000)
        return [lockedNotice]
      })(),
      ...(pending ? [element('p', { className: 'notice', text: `⚠ 저장 전 변경 ${pending}건 (추가 ${added}건 · 해제 ${removed}건)${excelAdded ? ` / ★ 엑셀 추가 ${excelAdded}건 - 저장 시 변경 사유 필수 입력` : ''}`, attrs: { role: 'alert' } })] : []),
      element('div', { className: 'toolbar-group menu-auth-presets' }, [
        element('span', { className: 'muted', text: `선택 ${state.selectedMenus.size}개  적용할 곳` }),
        element('label', {}, [selectedScope, document.createTextNode(' 선택한 메뉴')]),
        element('label', {}, [expandedScope, document.createTextNode(' 펼친 메뉴 모두')]),
        preset('조회만', (leaf) => state.draft.set(leaf.id, new Set(['R']))),
        preset('등록·수정까지', (leaf) => state.draft.set(leaf.id, new Set(['R', ...['C', 'U'].filter((key) => supportsTitle(leaf.title, key))]))),
        preset('엑셀 켜기', (leaf) => toggleLeaf(leaf, 'X', true)),
        preset('엑셀 끄기', (leaf) => toggleLeaf(leaf, 'X', false)),
      ]),
      element('div', { className: 'toolbar-group menu-auth-menu-find' }, [
        wrappedFormField('메뉴명', menuKeywordInput),
        element('label', {}, [changedOnly, document.createTextNode(' 변경한 메뉴만')]),
        element('label', {}, [allowedOnly, document.createTextNode(' 허용한 메뉴만')]),
        element('label', {}, [protectedExclude, document.createTextNode(' 보호 메뉴 제외')]),
        btn('전체펼침', () => { state.collapsed.clear(); rerender() }),
        btn('전체접기', () => { state.tree.forEach((node) => node.children.length && state.collapsed.add(node.id)); rerender() }),
      ]),
      element('div', { className: 'menu-auth-matrix-heading' }, [
        element('h3', { text: '메뉴 / 버튼 권한 매트릭스' }),
        element('div', { className: 'menu-auth-copy' }, [wrappedFormField('다른 역할 권한', copySource), copyButton]),
      ]),
      matrix,
      element('div', { className: 'menu-auth-matrix-footer' }, [element('span', { className: 'muted', text: '[v] 허용  [ ] 미허용  [~] 하위 일부  - 없는 작업  * 저장 전 변경' }), exportButton]),
    ])
    roleBox.replaceChildren(
      ...(!managedRole ? [element('section', { className: 'search-box' }, [searchForm])] : []),
      element('div', { className: `role-split menu-auth-role-split${embedded ? ' is-embedded' : ''}` }, embedded ? [detailPanel] : [roles, detailPanel]),
      footer,
    )
  }

  roleBox.id = 'menu-auth-role-panel'
  roleBox.setAttribute('role', 'tabpanel')
  previewBox.id = 'menu-auth-preview-panel'
  previewBox.setAttribute('role', 'tabpanel')

  const tabRole = element('button', { className: 'menu-auth-tab is-active', text: '1 역할별 메뉴 권한', attrs: { type: 'button', role: 'tab', 'aria-selected': 'true', 'aria-controls': roleBox.id } })
  const tabPreview = element('button', { className: 'menu-auth-tab', text: '2 사용자 화면 미리보기', attrs: { type: 'button', role: 'tab', 'aria-selected': 'false', 'aria-controls': previewBox.id } })
  const setTab = (tab) => {
    state.tab = tab
    const roleTab = tab === 'role'
    tabRole.classList.toggle('is-active', roleTab)
    tabPreview.classList.toggle('is-active', !roleTab)
    tabRole.setAttribute('aria-selected', String(roleTab))
    tabPreview.setAttribute('aria-selected', String(!roleTab))
    roleBox.hidden = !roleTab
    previewBox.hidden = roleTab
  }
  tabRole.addEventListener('click', () => setTab('role'), { signal })
  tabPreview.addEventListener('click', () => { setTab('preview'); renderPreview() }, { signal })
  const tabBar = element('div', { className: 'menu-auth-tabs', attrs: { role: 'tablist', 'aria-label': '권한 설정 모드' } }, [tabRole, tabPreview])

  const renderPreview = () => {
    previewBox.replaceChildren()
    const users = typeof source.users === 'function' ? source.users() : []
    if (!users.length) {
      previewBox.append(element('p', { className: 'notice', text: '사용자별 실효 권한 조회 API가 연결되기 전까지 미리보기를 사용할 수 없습니다.' }))
      return
    }
    if (!state.previewUserId) state.previewUserId = users[0].id
    const userSelect = selectControl('menu-preview-user', users.map((user) => ({ value: user.id, label: `${user.name} (${user.empNo}) ${user.dept}` })), { value: state.previewUserId })
    const baseDate = formInput('date', { id: 'menu-preview-base-date', value: new Date().toISOString().slice(0, 10) })
    const includeDraft = inputControl('checkbox', { id: 'menu-preview-draft', label: '저장 전 변경 포함', attrs: { checked: state.includeDraft ? '' : undefined } })
    includeDraft.checked = state.includeDraft
    includeDraft.addEventListener('change', () => { state.includeDraft = includeDraft.checked }, { signal })

    const searchForm = element('form', { className: 'menu-auth-preview-search', attrs: { 'aria-label': '사용자 실효 권한 조회 조건' } }, [
      wrappedFormField('사용자', userSelect),
      wrappedFormField('시스템', selectControl('menu-preview-system', [{ value: '', label: '관리자 포털' }], {})),
      wrappedFormField('기준일', baseDate),
      element('label', { className: 'menu-auth-preview-draft', attrs: { for: includeDraft.id } }, [includeDraft, document.createTextNode(' 저장 전 변경 포함')]),
      btn('조회', () => {
        state.previewUserId = userSelect.value
        renderPreview()
      }),
    ])
    let effective
    try {
      effective = typeof source.effective === 'function' ? source.effective(state.previewUserId) : null
    } catch (error) {
      previewBox.append(searchForm, element('p', { className: 'notice notice-error', text: error?.message || '실효 권한을 조회하지 못했습니다.' }))
      return
    }
    if (!effective) {
      previewBox.append(searchForm, element('p', { className: 'notice', text: '사용자별 실효 권한 조회 API가 연결되기 전까지 미리보기를 사용할 수 없습니다.' }))
      return
    }

    const lnbs = effective.tree.map((group) => element('li', {}, [
      element('strong', { text: group.group.title }),
      element('ul', {}, group.items.map((item) => element('li', { text: item.perm ? item.title : `○ ${item.title}` }))),
    ]))
    const lnb = element('section', { className: 'panel menu-auth-preview-lnb' }, [
      element('h2', { text: `${effective.user.name} 관리자 포털 LNB` }),
      element('ul', { className: 'menu-auth-preview-tree' }, lnbs),
    ])
    const matrixRows = effective.tree.flatMap((group) => group.items.map((item) => ({
      name: item.title,
      perm: item.perm,
      sources: item.perm?.sources?.join(', ') || '-',
    })))
    const previewMatrix = dataGrid([
      { title: '메뉴', render: (row) => row.name },
      ...COLUMNS.map((column) => ({
        title: column.label,
        render: (row) => row.perm?.keys?.includes(column.key) ? 'O' : (row.perm ? 'X' : '-'),
      })),
      { title: '부여 경로', render: (row) => row.sources },
    ], matrixRows, { caption: '사용자별 화면 버튼 권한 미리보기' })
    const detail = element('section', { className: 'panel menu-auth-preview-detail' }, [
      element('h2', { text: '화면별 버튼 권한' }),
      previewMatrix,
    ])
    previewBox.append(
      searchForm,
      element('p', { className: 'notice menu-auth-preview-source', text: `권한 출처: ${effective.sources.map((sourceItem) => `${sourceItem.kind} ${sourceItem.text}`).join(' / ') || '없음'}` }),
      element('div', { className: 'menu-auth-preview-split' }, [lnb, detail]),
    )
  }

  const displayRoute = { ...route, title: '권한별 메뉴 접근 설정' }
  tabBar.hidden = embedded && !managedRole
  container.append(element('div', { className: 'portal-page menu-auth-page' }, [
    ...(!managedRole ? pageHeader(displayRoute, '직무 역할별로 화면에 보일 메뉴(조회·접근)와 사용 가능한 기능 버튼(등록·수정·삭제·엑셀)을 설정합니다.', preview) : []),
    tabBar,
    feedback.node,
    roleBox,
    previewBox,
    modal.element,
  ]))
  roleBox.append(element('p', { className: 'muted', text: '권한 정보를 불러오는 중입니다.', attrs: { 'aria-busy': 'true' } }))
  void (async () => {
    try {
      const setup = await source.init()
      if (disposed) return
      Object.assign(state, { roles: setup.roles, tree: setup.tree, areas: setup.areas })
      if (managedRole && preview && !state.roles.some((item) => item.value === managedValue)) {
        state.roles = [...state.roles, { value: managedValue, name: managedRole.roleName, code: managedRole.roleCode,
          base: managedRole.builtin === 'Y', use: managedRole.useYn === 'Y' }]
      }
      const roleId = managedValue ?? searchParams.get('role_id')
      const exact = state.roles.find((item) => String(item.value) === roleId)
      if (managedRole && !exact) throw new Error('선택한 역할의 메뉴 권한을 불러올 수 없습니다.')
      const first = exact ?? state.roles.find((item) => !item.base) ?? state.roles[0]
      if (!first) throw new Error('사용 중인 권한그룹이 없습니다.')
      await selectRole(first.value)
    } catch (error) { roleBox.replaceChildren(); fail(error) }
  })()
  return () => { disposed = true; loadVersion++; globalThis.clearTimeout(lockedNoticeTimer); if (modal.element.open) modal.close() }
}

/*
 * [코드 리뷰]
 * - 기능: 역할 초안(draft)을 편집하고 변경 건수를 실시간 표시한 뒤 저장한다. 엑셀 권한이 새로 추가되면 사유 모달을 거치고, <기본> 역할은 잠근다.
 * - 데이터 흐름: source.init(역할·트리) → selectRole(source.load) → 체크 변경(toggleLeaf) → renderRole → 저장 시 withBranchKeys 로 상위 메뉴 권한을 합산해 source.save.
 * - 개선점: [주의] 화면의 체크는 편의이며 실제 접근 차단은 서버가 수행한다. [ - ] 판정은 메뉴명 기반 추정(supportsTitle)이므로 메뉴 정의에 기능 목록이 생기면 교체한다.
 *   TODO:[개선안] 인원 명단 팝업·변경이력·변경 사유의 감사 로그 저장(API 확장 필요).
 * [초보자 핵심 개념]
 * 1) 어댑터 패턴: 화면은 source 계약만 알고, 운영 API·미리보기 데이터는 어댑터가 감춘다.
 * 2) 3-State 체크박스: 하위 메뉴가 일부만 선택되면 indeterminate(◐)로 표시한다.
 */
