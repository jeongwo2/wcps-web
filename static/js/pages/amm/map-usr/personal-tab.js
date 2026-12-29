/**
 * @fileName personal-tab.js
 * @description [개인 권한] 탭: ⑤ 권한 부여·회수(미부여 / 부여 예정 좌우 목록, [부여 >>] [<< 회수], [선택 기간 연장])과 ⑥ 그룹에서 받은 권한그룹(읽기 전용).
 * @see 화면설계서 AMM_MAP_USR ⑤⑥
 * @dependencies map-usr/pending-changes.js, map-usr/dialogs.js
 * @history 2026.12.25 설계서 v0.5: 개인 예외 표 대신 좌우 목록으로 변경, 역할 추가 팝업 삭제
 */
import { element } from '../../../common/dom.js'
import { selectControl, formInput } from '../../../components/form/form-field.js'
import { badge, dataGrid } from '../../../components/kit/screen-kit.js'
import { EXCEPTION_STATE } from '../../../features/permissions/user-exception-service.js'
import { CHANGE_TYPE } from './pending-changes.js'
import { openCopy, openExtend, shiftDate } from './dialogs.js'

const SYSTEM_OPTIONS = Object.freeze([{ value: 'ADM', label: 'WCP · 웹 공통관리 플랫폼' }, { value: 'USR', label: 'USR · 사용자 포털' }])

/** 부여를 막아야 하는 이유(없으면 빈 문자열) */
function blockedReason(ctx, person) {
  if (person.empNo === ctx.myEmpNo) return '본인 계정에는 권한그룹을 부여할 수 없습니다.'
  if (person.status !== 'ACTIVE') return '정상 계정이 아니라 권한그룹을 부여할 수 없습니다.'
  return ''
}

/** 오른쪽 한 줄의 상태 글자 */
function statusOf(item) {
  if (item.change?.type === CHANGE_TYPE.ADD) return '부여 예정'
  if (item.change?.type === CHANGE_TYPE.EXTEND) return '연장 예정'
  if (item.state === EXCEPTION_STATE.PENDING) return '시작 전'
  if (item.state === EXCEPTION_STATE.SOON) return `D-${item.days}`
  return '사용중'
}

/** 한 칸(체크 + 코드 + 이름 + 상태)을 만든다. */
function itemRow({ key, code, name, note, badges, selected, locked, onToggle }) {
  const box = element('input', { attrs: { type: 'checkbox', 'aria-label': `${name} 선택`, ...(locked ? { disabled: '' } : {}) } })
  box.checked = selected.has(key)
  box.addEventListener('change', () => onToggle(key, box.checked))
  return element('label', { className: `map-usr-pick-row${locked ? ' is-locked' : ''}` }, [
    box,
    element('span', { className: 'map-usr-pick-text' }, [
      element('strong', { text: `${locked ? '잠김 ' : ''}${code}` }), element('span', { text: name }),
      ...(badges.length || note.trim() ? [element('span', { className: 'muted' }, [...badges.map((text) => badge(text)), ` ${note}`])] : []),
    ]),
  ])
}

/** @returns {HTMLElement} 개인 권한 탭 내용 */
export function renderPersonalTab(ctx, view) {
  const { person } = view
  const blocked = blockedReason(ctx, person)
  const sel = ctx.selection // { left: Set(roleCode), right: Set(key) } - 사용자를 바꾸면 비운다
  const inheritedCodes = new Set(view.inherited.map((item) => item.roleCode))
  const grantOf = (roleCode) => view.exceptions.find((item) => item.roleCode === roleCode)
  const revokeChange = (roleCode) => ctx.pending.all().find((c) => c.type === CHANGE_TYPE.REVOKE && c.roleCode === roleCode)

  // 오른쪽: 지금 가진 개인 예외(회수 예정 제외) + 부여 예정
  const rightItems = () => [
    ...view.exceptions.filter((item) => !ctx.pending.ofGrant(item.id) || ctx.pending.ofGrant(item.id).type === CHANGE_TYPE.EXTEND).map((item) => {
      const change = ctx.pending.ofGrant(item.id)
      return { ...item, key: `g${item.id}`, to: change?.to ?? item.to, change }
    }),
    ...ctx.pending.addsOf(person.empNo).map((change) => ({ key: `a${change.roleCode}`, id: null, empNo: change.empNo, roleCode: change.roleCode, roleName: change.roleName, from: change.from, to: change.to, scope: change.scope, change, state: EXCEPTION_STATE.NORMAL, days: 0 })),
  ]
  // 왼쪽: 아직 가지지 않은 권한그룹(회수 예정 포함). 그룹으로 이미 받은 것은 잠금.
  const leftItems = () => ctx.service.roles().filter((role) => {
    const grant = grantOf(role.code)
    const pendingAdd = ctx.pending.addsOf(person.empNo).some((c) => c.roleCode === role.code)
    return !pendingAdd && (!grant || revokeChange(role.code))
  }).map((role) => ({ ...role, locked: inheritedCodes.has(role.code), revoked: Boolean(revokeChange(role.code)) }))

  const toggle = (set) => (key, on) => { if (on) set.add(key); else set.delete(key); refreshButtons() }
  const leftBox = element('div', { className: 'map-usr-pick-box', attrs: { role: 'group', 'aria-label': '미부여 권한그룹' } })
  const rightBox = element('div', { className: 'map-usr-pick-box', attrs: { role: 'group', 'aria-label': '부여 예정 권한그룹' } })
  const search = formInput('search', { id: 'map-usr-group-search', attrs: { maxlength: '50', placeholder: '권한그룹명 / ID 검색', 'aria-label': '권한그룹 검색' } })
  const grantButton = ctx.btn('부여 >>', () => {
    const tomorrow = shiftDate(ctx.service.today, { days: 1 })
    sel.left.forEach((code) => {
      const undo = revokeChange(code)
      if (undo) { ctx.pending.undo(undo.key); return }
      const role = ctx.service.roles().find((item) => item.code === code)
      ctx.pending.add({ type: CHANGE_TYPE.ADD, empNo: person.empNo, roleCode: code, roleName: role.name, from: tomorrow, to: shiftDate(tomorrow, { months: 1 }), scope: '부서', reason: '' })
    })
    sel.left.clear(); sel.right.clear()
    ctx.rerender()
  })
  const revokeButton = ctx.btn('<< 회수', () => {
    rightItems().filter((item) => sel.right.has(item.key)).forEach((item) => {
      if (item.change?.type === CHANGE_TYPE.ADD) { ctx.pending.undo(item.change.key); return }
      ctx.pending.add({ type: CHANGE_TYPE.REVOKE, grantId: item.id, empNo: item.empNo, roleCode: item.roleCode, roleName: item.roleName, from: item.from, to: item.to, scope: item.scope })
    })
    sel.left.clear(); sel.right.clear()
    ctx.rerender()
  })
  const extendButton = ctx.btn('선택 기간 연장', () => {
    const targets = rightItems().filter((item) => sel.right.has(item.key) && item.id !== null)
    if (targets.length) openExtend(ctx, person, targets)
  })
  const refreshButtons = () => {
    grantButton.disabled = Boolean(blocked) || [...sel.left].length === 0
    revokeButton.disabled = sel.right.size === 0
    extendButton.disabled = ![...sel.right].some((key) => key.startsWith('g'))
  }
  if (blocked) grantButton.title = blocked

  const drawLeft = () => {
    const word = search.value.trim().toLowerCase()
    leftBox.replaceChildren(...leftItems().filter((item) => !word || `${item.code} ${item.name}`.toLowerCase().includes(word)).map((item) => itemRow({
      key: item.code, code: item.code, name: item.name, note: item.locked ? '[그룹 보유]' : item.revoked ? '[회수 예정]' : '', badges: [], selected: sel.left, locked: item.locked, onToggle: toggle(sel.left),
    })))
  }
  search.addEventListener('input', drawLeft)
  drawLeft()
  rightBox.replaceChildren(...rightItems().map((item) => itemRow({
    key: item.key, code: item.roleCode, name: item.roleName, badges: [statusOf(item)], note: `${item.scope || '본부'} ~${item.to}`, selected: sel.right, locked: false, onToggle: toggle(sel.right),
  })))
  if (!rightItems().length) rightBox.append(element('p', { className: 'muted', text: '부여한 권한그룹이 없습니다. 왼쪽에서 골라 [부여 >>]를 누르세요.' }))
  refreshButtons()

  const system = selectControl('map-usr-system', SYSTEM_OPTIONS, { value: ctx.state.system })
  system.addEventListener('change', () => { ctx.state.system = system.value }) // 대상 시스템을 바꿔도 저장 전 변경은 그대로 둔다

  const groupTable = dataGrid([
    { title: '사용자그룹', render: (item) => item.group || '기본 권한' },
    { title: '권한그룹', render: (item) => element('span', { attrs: { title: item.roleCode }, text: item.desc || item.kind }) },
    { title: '범위', render: (item) => item.scope || '부서' },
    { title: '적용기간', render: (item) => (item.period ?? (item.group ? '2026-11-01~2026-12-31' : '2024-03-01~계속')) },
    { title: '지정', render: (item) => (item.assignedBy ?? (item.group ? '수동' : '인사')) },
  ], view.inherited, { caption: '그룹에서 받은 권한그룹', emptyText: '그룹에서 받은 권한그룹이 없습니다.' })

  const copyButton = ctx.btn('이 사용자 권한 복사', () => openCopy(ctx, person, view.exceptions))
  copyButton.disabled = view.exceptions.length === 0
  return element('div', { className: 'map-usr-tab-body' }, [
    element('section', {}, [
      element('h3', { text: '권한 부여·회수' }),
      element('div', { className: 'form-area' }, [ // [표준] 폼 영역 배경(#F8FAFC)
      element('div', { className: 'map-usr-detail-toolbar' }, [element('label', {}, ['대상 시스템 ', system]), copyButton]),
      ...(blocked ? [element('p', { className: 'muted', text: blocked })] : []),
      element('div', { className: 'map-usr-dual' }, [
        element('div', { className: 'map-usr-pick-panel' }, [element('h4', { text: '미부여 권한그룹' }), search, leftBox]),
        element('div', { className: 'map-usr-dual-buttons' }, [grantButton, revokeButton]),
        element('div', { className: 'map-usr-pick-panel' }, [element('h4', { text: '부여 예정 권한그룹' }), rightBox, element('div', { className: 'toolbar-group' }, [extendButton])]),
      ]),
      element('p', { className: 'muted', text: '종료일이 지나면 다음 날 자동 회수됩니다. 부여·연장·회수는 아래 【저장】 후 반영됩니다.' }),
      ]),
    ]),
    element('section', {}, [
      element('div', { className: 'map-usr-detail-toolbar' }, [
        element('h3', { text: `그룹에서 받은 권한그룹 (${view.inherited.length}건, 읽기 전용)` }),
        ctx.btn('사용자그룹 관리로 이동', () => globalThis.open(ctx.userGroupUrl, '_blank', 'noopener')),
      ]),
      groupTable,
    ]),
  ])
}
