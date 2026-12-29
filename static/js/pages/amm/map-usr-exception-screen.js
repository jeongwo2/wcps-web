/**
 * @fileName map-usr-exception-screen.js
 * @description 사용자별 권한 관리(AMM_MAP_USR) 화면의 조립 파일. 조회조건·사용자 목록·상세 탭·하단 바를 배치하고
 *              세부 내용은 map-usr/ 폴더의 파일(목록 계산, 탭, 팝업, 저장 전 변경)에 맡긴다.
 * @see 화면설계서 AMM_MAP_USR_UserPermissionMapping.md ①~⑦
 * @dependencies map-usr/{user-list,personal-tab,effective-tab,dialogs,pending-changes,department-picker}.js
 * @연계API 없음 (예외 권한 API 연결 전 미리보기 전용. 운영 모드는 기존 권한그룹 부여 화면을 사용한다)
 * @history 2026.12.25 설계서(v 2026-12-25) 구조로 재작성: 사용자 단위 목록, 저장 전 변경(되돌리기), 2개 탭, 하단 바
 */
import { element } from '../../common/dom.js'
import { createButtonFactory } from '../../components/form/button.js'
import { downloadBlob, downloadCsv } from '../../components/widgets/download.js'
import { formInput, selectControl, wrappedFormField } from '../../components/form/form-field.js'
import { createModal } from '../../components/ui/modal.js'
import { badge, createFeedback, dataGrid, pageHeader, paginate } from '../../components/kit/screen-kit.js'
import { createUserExceptionPreview } from '../../features/permissions/user-exception-service.js'
import { createUserExceptionApi } from '../../features/permissions/user-exception-api.js'
import { createOrganizationService } from '../../features/organization/organization-service.js'
import { createPendingChanges, CHANGE_TYPE } from './map-usr/pending-changes.js'
import { AUTH_STATE, buildUserRows, summarize } from './map-usr/user-list.js'
import { renderPersonalTab } from './map-usr/personal-tab.js'
import { renderEffectiveTab } from './map-usr/effective-tab.js'
import { createDepartmentPicker } from './map-usr/department-picker.js'
import { openExcelDialog, openHelp, openHistory, openRevokeAll, openSaveConfirm } from './map-usr/dialogs.js'
import { openUnsavedDialog } from './menu-tree/dialogs.js'
import { env } from '../../config/env.js'
import { pagePaths } from '../../config/page-paths.js'

const TAB = Object.freeze({ PERSONAL: 'PERSONAL', EFFECTIVE: 'EFFECTIVE' })
const MY_EMP_NO = '20210315' // 로그인한 본인(미리보기 가정). 본인 계정에는 역할을 추가할 수 없다.
const DEFAULT_FILTERS = Object.freeze({ keyword: '', dept: '', accountStatus: '', userType: 'ALL', role: '', expiring: false })
const CHIP = Object.freeze({ ALL: 'ALL', REVOKE: 'REVOKE', SOON: 'SOON' })

/**
 * @param {Object} context - 라우터 컨텍스트(container, route, request, preview, signal)
 * @returns {Function} 정리 함수
 */
export function mount({ container, route, request, preview, signal }) {
  const live = !preview // 운영 모드는 서버 API, 미리보기 모드는 예시 데이터
  const service = live ? createUserExceptionApi({ request, signal }) : createUserExceptionPreview()
  const loadedDetails = new Set() // 서버에서 상세를 이미 읽은 사용자
  const organization = createOrganizationService({ request, preview, signal })
  const modal = createModal()
  const departmentModal = createModal()
  const feedback = createFeedback()
  const pending = createPendingChanges()
  const state = { tab: TAB.PERSONAL, filters: { ...DEFAULT_FILTERS }, chip: CHIP.ALL, empNo: '', page: 1, size: 20, system: 'ADM', detailOpen: false }
  const root = element('div', { className: 'portal-page map-usr-preview-page' })
  const btn = createButtonFactory(signal)
  const ctx = {
    service, modal, feedback, pending, signal, btn, state, myEmpNo: MY_EMP_NO, rerender: () => render(),
    selection: { left: new Set(), right: new Set() }, // ⑤ 좌우 목록에서 체크한 항목(사용자를 바꾸면 비운다)
    userGroupUrl: `${env.basePath}${pagePaths.UAM_USER_GRP.replace(/^\//, '')}`,
  }
  const openDepartmentPicker = createDepartmentPicker({ organization, departmentModal, button: btn, signal, onPick: (name) => { state.filters.dept = name } })

  // ---------------- ② 조회조건 ----------------
  function buildSearchForm() {
    const f = state.filters
    const keyword = formInput('search', { id: 'map-usr-keyword', value: f.keyword, attrs: { maxlength: '50', placeholder: '이름·사번 2자 이상', autocomplete: 'off' } })
    const dept = formInput('text', { id: 'map-usr-dept', value: f.dept || '전사 전체', attrs: { readonly: '', 'aria-label': '소속 부서' } })
    const deptField = element('div', { className: 'user-workspace__department-field' }, [dept, btn('찾기', () => openDepartmentPicker(dept))])
    const accountStatus = selectControl('map-usr-account', [{ value: '', label: '전체' }, { value: 'ACTIVE', label: '정상' }, { value: 'RETIRED', label: '퇴사' }], { value: f.accountStatus })
    const userType = selectControl('map-usr-user-type', [{ value: 'ALL', label: '전체(직원/비직원)' }, { value: 'EMPLOYEE', label: '직원' }, { value: 'NON_EMP', label: '비직원' }], { value: f.userType })
    const role = selectControl('map-usr-role', [{ value: '', label: '전체 권한그룹' }, ...service.roles().map((r) => ({ value: r.code, label: `${r.name} (${r.code})` }))], { value: f.role })

    // 상세조건(사용자 유형·역할)은 기본 접힘
    const detailFields = element('div', { className: 'role-search-detail', attrs: { hidden: '' } }, [wrappedFormField('사용자 유형', userType), wrappedFormField('권한그룹', role)])
    const toggle = btn('상세조건 ▾', () => { detailFields.hidden = !detailFields.hidden })
    const read = () => ({ keyword: keyword.value, dept: dept.value === '전사 전체' ? '' : dept.value, accountStatus: accountStatus.value, userType: userType.value, role: role.value, expiring: false })
    const form = element('form', { className: 'role-search-form map-usr-search-form', attrs: { 'aria-label': '사용자 검색' } }, [
      wrappedFormField('성명/사번/로그인ID', keyword), wrappedFormField('소속부서', deptField), wrappedFormField('계정상태', accountStatus),
      detailFields,
      element('div', { className: 'search-actions search-actions-row' }, [
        toggle,
        btn('초기화', () => { state.filters = { ...DEFAULT_FILTERS }; state.page = 1; render() }),
        element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } }),
      ]),
    ])
    form.addEventListener('submit', (event) => { event.preventDefault(); state.filters = read(); state.page = 1; render() }, { signal })
    return form
  }

  // ---------------- ③ 사용자 목록 ----------------
  function authBadge(row) {
    const tone = row.auth.kind === AUTH_STATE.NONE ? '' : 'is-important'
    return row.auth.kind === AUTH_STATE.NONE ? '-' : badge(row.auth.label, tone)
  }

  function buildListPanel(allRows) {
    const sum = summarize(allRows)
    const rows = state.chip === CHIP.ALL ? allRows : allRows.filter((row) => row.auth.kind === (state.chip === CHIP.REVOKE ? AUTH_STATE.REVOKE_NEEDED : AUTH_STATE.SOON))
    const chip = (key, text, count) => btn(`${text}${count === undefined ? '' : ` ${count}`}`, () => { state.chip = key; state.page = 1; render() }, `button chip${state.chip === key ? ' is-active' : ' button-secondary'}`, { 'aria-pressed': String(state.chip === key) })
    const paged = paginate(rows, state.page, state.size)
    state.page = paged.page
    const grid = dataGrid([
      { title: '성명/ID', render: (row) => {
        const open = btn('', () => selectUser(row.person.empNo), 'text-button map-usr-user-name', { 'aria-label': `${row.person.name} 권한 보기` })
        open.append(element('strong', { text: `${row.person.empNo === state.empNo ? '> ' : ''}${row.person.name}` }), element('small', { className: 'muted', text: row.person.loginId }))
        return open
      } },
      { title: '소속', render: (row) => row.person.dept },
      { title: '권한 상태', render: (row) => authBadge(row) },
    ], paged.items, { caption: '권한을 관리할 사용자 목록', emptyText: '조회된 사용자가 없습니다.', rowKey: (row) => row.person.empNo, selectedKey: state.empNo })
    const pager = element('div')
    const size = selectControl('map-usr-page-size', [10, 20, 50, 100].map((value) => ({ value: String(value), label: `${value}건` })), { value: String(state.size) })
    size.addEventListener('change', () => { state.size = Number(size.value); state.page = 1; render() }, { signal })
    const prev = btn('<', () => { state.page -= 1; render() }, 'button button-secondary', { 'aria-label': '이전 페이지' })
    const next = btn('>', () => { state.page += 1; render() }, 'button button-secondary', { 'aria-label': '다음 페이지' })
    prev.disabled = paged.page <= 1
    next.disabled = paged.page >= paged.totalPages
    pager.append(element('div', { className: 'map-usr-pager' }, [size, prev, element('span', { text: `${paged.page} / ${paged.totalPages}` }), next]))
    return element('section', { className: 'panel map-usr-list-panel' }, [
      element('div', { className: 'panel-heading' }, [element('h2', { text: `사용자 목록 (총 ${sum.total}명)` })]),
      element('div', { className: 'menu-chip-row' }, [chip(CHIP.ALL, '전체'), chip(CHIP.REVOKE, '회수필요', sum.revoke), chip(CHIP.SOON, '만료 임박', sum.soon), btn('엑셀 다운로드', () => openExcelDialog(ctx, rows.length, (reason) => exportExcel(rows, reason)))]),
      grid, pager, element('p', { className: 'muted', text: '* 회수필요, 만료 임박이 먼저 나옵니다.' }),
    ])
  }

  /** 사용자를 바꿀 때 저장 전 변경이 있으면 버릴지 묻는다. */
  function selectUser(empNo) {
    if (empNo === state.empNo) return
    const go = () => { pending.clear(); ctx.selection.left.clear(); ctx.selection.right.clear(); state.empNo = empNo; render() }
    if (pending.count()) { openUnsavedDialog(modal, pending.count(), go); return }
    go()
  }

  // ---------------- ④ 사용자 상세 ----------------
  function buildDetailPanel() {
    if (!state.empNo) return element('section', { className: 'panel map-usr-editor' }, [element('p', { className: 'muted', text: '왼쪽 목록에서 사용자를 선택해 주세요.' })])
    const view = service.effective(state.empNo)
    const { person } = view
    const concurrent = person.groups.length ? `   겸직 ${person.groups[0].group} (~2026-12-31)` : ''
    const tabs = element('div', { className: 'role-tabs standard-tabs', attrs: { role: 'tablist', 'aria-label': '권한 탭' } },
      [[TAB.PERSONAL, '개인 권한'], [TAB.EFFECTIVE, '최종 권한 확인']].map(([key, label]) =>
        btn(label, () => { state.tab = key; render() }, `button role-tab${state.tab === key ? ' is-active' : ''}`, { role: 'tab', 'aria-selected': String(state.tab === key) })))
    return element('section', { className: 'panel map-usr-editor' }, [
      element('div', { className: 'map-usr-detail-toolbar' }, [
        element('h2', {}, [`${person.name} (${person.loginId}) `, badge(person.userType === 'NON_EMP' ? '비직원' : '직원'), ' ', badge(person.status === 'ACTIVE' ? '정상' : '퇴사')]),
      ]),
      element('p', { className: 'muted', text: `${person.deptPath.replace(/ /g, ' > ')} ${person.position}${concurrent}` }),
      tabs,
      state.tab === TAB.PERSONAL ? renderPersonalTab(ctx, view) : renderEffectiveTab(ctx, view),
    ])
  }

  // ---------------- ⑦ 하단 바 ----------------
  function buildFooter() {
    if (state.tab === TAB.EFFECTIVE || !state.empNo) return element('div', { className: 'role-detail-actions map-usr-detail-actions' }, [element('p', { className: 'muted', text: '이 탭은 확인만 합니다. 저장할 내용이 없습니다.' })])
    const count = pending.count()
    const person = service.effective(state.empNo).person
    const revokeAll = btn('개인 예외 모두 회수', revokeAllOfPerson, 'button button-danger')
    revokeAll.disabled = service.effective(state.empNo).exceptions.length === 0
    const cancel = btn('취소', () => { pending.clear(); ctx.selection.left.clear(); ctx.selection.right.clear(); feedback.show('저장 전 변경을 취소했습니다.'); render() })
    const save = btn('저장', () => openSaveConfirm(ctx, person, saveChanges), 'button')
    cancel.disabled = save.disabled = count === 0
    save.title = count ? '' : '변경한 내용이 없습니다.'
    return element('div', { className: 'role-detail-actions map-usr-detail-actions' }, [
      element('div', { className: 'toolbar-group' }, [btn('변경이력', () => openHistory(ctx, person)), revokeAll]),
      element('div', { className: 'form-actions-end' }, [element('span', { className: 'muted', attrs: { role: 'status' }, text: count ? `변경 ${count}건: ${pending.typeCounts()}` : '' }), cancel, save]),
    ])
  }

  function revokeAllOfPerson() {
    const view = service.effective(state.empNo)
    const targets = view.exceptions
    if (!targets.length) { feedback.show('회수할 개인 예외가 없습니다.', true); return }
    openRevokeAll(ctx, view.person, targets.length, async (reason) => {
      if (live) {
        try {
          await service.revokeAll(state.empNo, reason)
          pending.clear()
          feedback.show(`개인 예외 ${targets.length}건을 회수했습니다.`)
          await reloadFromServer()
        } catch (error) { feedback.show(error.message, true); render() }
        return
      }
      try {
        service.revoke(targets.map((item) => item.id))
        pending.clear()
        feedback.show(`개인 예외 ${targets.length}건을 회수했습니다. (사유: ${reason})`)
      } catch (error) { feedback.show(error.message, true) }
      render()
    })
  }

  /** 저장 전 변경을 순서대로 반영한다. 하나라도 실패하면 이유를 보여 주고 남은 변경은 그대로 둔다. */
  async function saveChanges() {
    const summaryText = pending.summary()
    if (live) {
      try {
        const reason = pending.all().map((change) => change.reason).find(Boolean) ?? ''
        await service.saveChanges(state.empNo, pending.all(), reason)
        pending.clear()
        feedback.show(summaryText)
        await reloadFromServer()
      } catch (error) { feedback.show(error.message, true); render() }
      return
    }
    try {
      pending.all().forEach((change) => {
        if (change.type === CHANGE_TYPE.ADD) service.grant({ empNo: change.empNo, roleCode: change.roleCode, from: change.from, to: change.to, reason: change.reason, scope: change.scope })
        if (change.type === CHANGE_TYPE.EXTEND) service.extend(change.grantId, change.to, change.reason)
        if (change.type === CHANGE_TYPE.REVOKE) service.revoke([change.grantId])
        pending.undo(change.key)
      })
      feedback.show(summaryText)
    } catch (error) {
      feedback.show(error.message, true)
    }
    render()
  }

  /** 운영 모드는 서버 엑셀(사유·개인정보 접근 이력 기록), 미리보기는 브라우저 CSV. */
  async function exportExcel(rows, reason) {
    if (!live) { exportCsv(rows); return }
    try {
      const blob = await service.exportUsers(rows.map((row) => row.person.empNo), reason)
      downloadBlob(blob, '사용자별_권한.xlsx')
    } catch (error) { feedback.show(error.message, true) }
  }

  function exportCsv(rows) {
    downloadCsv(['성명', '로그인ID', '사번', '소속', '계정상태', '권한 상태'], rows.map((r) => [r.person.name, r.person.loginId, r.person.empNo, r.person.dept, r.person.status === 'ACTIVE' ? '정상' : '퇴사', r.auth.label]), '사용자별_권한.csv')
  }

  /** 운영 모드: 선택한 사용자의 상세를 서버에서 읽은 뒤 다시 그린다. */
  function loadDetailIfNeeded() {
    if (!live || !state.empNo || loadedDetails.has(state.empNo)) return
    const target = state.empNo
    loadedDetails.add(target)
    service.loadDetail(target).then(() => { if (!signal.aborted) render() }).catch((error) => { loadedDetails.delete(target); feedback.show(error.message, true) })
  }

  /** 운영 모드에서 서버 값이 바뀐 뒤(저장·회수·복사) 목록과 상세를 다시 읽는다. */
  async function reloadFromServer() {
    loadedDetails.clear()
    state.effectiveKey = '' // 최종 권한 탭도 다시 읽게 한다
    await service.load()
    render()
  }

  function render() {
    const rows = buildUserRows(service, state.filters)
    if (!state.empNo && rows.length) state.empNo = rows[0].person.empNo
    loadDetailIfNeeded()
    root.replaceChildren(
      element('div', { className: 'management-heading map-usr-heading' }, [
        element('div', {}, [...pageHeader(route, '사용자에게 권한그룹을 기간을 정해 따로 부여·연장·회수하고, 최종 권한을 확인합니다.', false)]),
      ]),
      feedback.node,
      element('section', { className: 'search-box' }, [buildSearchForm()]),
      element('div', { className: 'map-usr-workspace' }, [buildListPanel(rows), buildDetailPanel()]),
      buildFooter(), modal.element, departmentModal.element,
    )
  }

  container.append(root)
  if (live) {
    root.append(element('p', { className: 'muted', text: '사용자 목록을 불러오는 중입니다.', attrs: { role: 'status' } }))
    service.load().then(render).catch((error) => { root.replaceChildren(element('p', { className: 'form-error', text: error.message, attrs: { role: 'alert' } })) })
  } else render()
  // [도움말(?)]은 화면 머리(공통 레이아웃)에 있다. 그 버튼을 눌러도 이 화면의 도움말이 열리게 연결한다.
  Array.from(document.querySelectorAll('button')).find((node) => /도움말/.test(node.textContent))?.addEventListener('click', () => openHelp(ctx), { signal })
  return () => {
    if (modal.element.open) modal.close()
    if (departmentModal.element.open) departmentModal.close()
    modal.element.remove()
    departmentModal.element.remove()
  }
}

/*
 * [코드 리뷰]
 * - 기능: 사용자 단위 목록(회수필요·임박 우선) → 사용자 선택 → 개인 예외 추가·연장·회수를 "저장 전 변경"으로 모았다가 저장.
 * - 데이터 흐름: 화면 동작 → pending(저장 전 변경) → render() 로 다시 그림 → [저장] 때 service(grant/extend/revoke) 호출.
 * - 개선점: TODO:[개선안] 실제 권한 API 연계, 대상시스템별 역할 분리, 서버 측 본인·퇴사자 추가 차단 검증([주의] 화면 검증만으로는 부족).
 * [초보자 핵심 개념]
 * 1) 저장 전 변경: 바로 저장하지 않고 목록에 모았다가 [저장]에서 한 번에 반영해, [되돌리기]·[취소]가 가능하다.
 * 2) 단일 render(): 상태만 바꾸고 화면은 한 함수로 다시 그려 목록·상세·하단 바가 어긋나지 않게 한다.
 */
