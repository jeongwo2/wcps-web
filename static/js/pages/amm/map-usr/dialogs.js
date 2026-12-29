/**
 * @fileName dialogs.js
 * @description 사용자별 권한 화면의 팝업: 도움말, ⑦-1 기간 연장, ⑦-2 이 사용자 권한 복사, ⑦-3 변경이력, ⑧-1 변경 내용 저장, ⑧-2 개인 예외 모두 회수.
 *              ⑧-3 저장하지 않은 변경 팝업은 menu-tree/dialogs.js 의 openUnsavedDialog 를 같이 쓴다.
 * @see 화면설계서 AMM_MAP_USR 3) 팝업 화면
 * @dependencies common/dom.js, components/form/form-field.js, components/kit/screen-kit.js
 * @history 2026.12.25 설계서 v0.5: 역할 추가 팝업 삭제, 저장 확인창(기간·열람범위·사유) 추가, 권한 복사·변경이력 형식 변경
 */
import { element } from '../../../common/dom.js'
import { formInput, selectControl } from '../../../components/form/form-field.js'
import { createFeedback } from '../../../components/kit/screen-kit.js'
import { daysBetween } from '../../../features/permissions/user-exception-service.js'
import { CHANGE_TYPE } from './pending-changes.js'

const MIN_REASON = 5 // 설계서 TBD-23: 사유는 5~500자
const MAX_REASON = 500
const MAX_COPY_TARGETS = 50
export const SCOPES = Object.freeze(['부서', '본부', '전사'])
const DAY = 86400000
const MAX_EXTEND_DAYS = 366 // 시작일에서 최대 1년

/** 날짜(YYYY-MM-DD)에 일·월을 더한다. */
export function shiftDate(dateText, { days = 0, months = 0 } = {}) {
  const date = new Date(`${dateText}T00:00:00Z`)
  if (months) date.setUTCMonth(date.getUTCMonth() + months)
  return new Date(date.getTime() + days * DAY).toISOString().slice(0, 10)
}

/** 사유 입력칸: 한 줄 입력 + (n/500) 글자 수 */
function reasonField(id, label) {
  const input = formInput('text', { id, attrs: { maxlength: String(MAX_REASON), 'aria-label': label } })
  const counter = element('small', { className: 'muted', attrs: { 'aria-live': 'polite' }, text: `(0/${MAX_REASON})` })
  input.addEventListener('input', () => { counter.textContent = `(${input.value.length}/${MAX_REASON})` })
  return { input, counter, row: element('div', { className: 'form-field map-usr-reason' }, [element('label', { className: 'form-field-label', text: `* ${label}`, attrs: { for: id } }), input, counter]) }
}

const closeRow = (ctx, confirmButton, note = '') => element('div', { className: 'modal-actions' }, [
  ...(note ? [element('span', { className: 'muted', text: note })] : []),
  ctx.btn('취소', () => ctx.modal.close()), confirmButton,
])
const primary = (text, onClick) => {
  const control = element('button', { className: 'button', text, attrs: { type: 'button' } })
  control.addEventListener('click', onClick)
  return control
}

export function openHelp(ctx) {
  ctx.modal.open('도움말 · 권한별 사용자 관리 (AMM_MAP_USR)', element('div', { className: 'map-usr-help' }, [
    element('h3', { text: '1. 화면설명' }),
    element('p', { text: '직원·외부 인력 한 사람에게 필요한 권한그룹을 기간을 정해 따로 주고, 연장·회수한 뒤 최종 권한을 확인합니다.' }),
    element('h3', { text: '2. 사용법' }),
    element('ol', {}, ['조건을 고르고 [조회]를 누릅니다.', '왼쪽 목록에서 사용자를 선택합니다.', '[개인 권한] 탭에서 미부여 권한그룹을 고르고 [부여 >>]를 누릅니다.',
      '연장·회수한 뒤 하단 【저장】을 누르고, 확인창에서 기간·열람범위·사유를 확인합니다.', '[최종 권한 확인] 탭에서 실제로 쓸 수 있는 메뉴를 확인합니다.'].map((text) => element('li', { text }))),
    element('h3', { text: '3. 용어설명' }),
    element('p', { text: '개인 예외: 한 사람에게 따로 준 권한그룹. 그룹에서 받은 권한그룹: 사용자그룹에서 자동으로 받은 것(여기서 바꿀 수 없음).' }),
    element('p', { text: '[회수필요]: 퇴사·중지 계정에 개인 예외가 남은 상태. [D-n]: 종료까지 n일 남음.' }),
    element('div', { className: 'modal-actions' }, [ctx.btn('닫기', () => ctx.modal.close(), 'button')]),
  ]))
}

/**
 * ⑦-1 기간 연장. items = 선택한 부여 건 배열(저장된 개인 예외). 확인하면 EXTEND 로 저장 전 변경에 쌓는다.
 */
export function openExtend(ctx, person, items) {
  const latest = items.map((item) => item.to).sort().at(-1)
  const to = formInput('date', { id: 'map-usr-extend-to', value: shiftDate(latest, { months: 1 }) })
  const reason = reasonField('map-usr-extend-reason', '연장 사유')
  const message = createFeedback()
  const quick = (text, offset) => ctx.btn(text, () => { to.value = shiftDate(latest, offset) })
  const ok = primary('연장', () => {
    const text = reason.input.value.trim()
    if (!to.value || to.value <= latest) { message.show('새 종료일은 현재 종료일 다음 날 이후여야 합니다.', true); return }
    if (items.some((item) => daysBetween(item.from, to.value) > MAX_EXTEND_DAYS)) { message.show('종료일은 시작일에서 최대 1년까지 연장할 수 있습니다.', true); return }
    if (text.length < MIN_REASON) { message.show(`연장 사유는 ${MIN_REASON}~${MAX_REASON}자로 입력해 주세요.`, true); return }
    items.forEach((item) => ctx.pending.add({ type: CHANGE_TYPE.EXTEND, grantId: item.id, empNo: item.empNo, roleCode: item.roleCode, roleName: item.roleName, from: item.from, to: to.value, reason: text }))
    ctx.modal.close()
    ctx.rerender()
  })
  ctx.modal.open(`기간 연장 [${person.name} (${person.loginId})]`, element('div', { className: 'map-usr-dialog' }, [
    element('p', { text: `대상 권한그룹  ${items.map((item) => `${item.roleName} (${item.roleCode})`).join(', ')}` }),
    element('p', { className: 'muted', text: `현재 기간  ${items.map((item) => `${item.from} ~ ${item.to} (${Math.max(0, daysBetween(ctx.service.today, item.to))}일 남음)`).join(' / ')}` }),
    element('div', { className: 'toolbar-group' }, [element('label', {}, ['* 새 종료일 ', to]), quick('+7일', { days: 7 }), quick('+1개월', { months: 1 }), element('span', { className: 'muted', text: '현재 종료일 다음 날부터, 시작일에서 최대 1년까지' })]),
    reason.row, message.node,
    closeRow(ctx, ok, '* 연장한 뒤 화면 아래 【저장】을 눌러야 반영됩니다.'),
  ]))
}

/**
 * ⑦-2 이 사용자 권한 복사: 선택한 사용자의 개인 예외를 다른 직원에게 바로 복사한다.
 */
export function openCopy(ctx, person, grants) {
  const people = ctx.service.employees().filter((item) => item.empNo !== person.empNo)
  const target = formInput('text', { id: 'map-usr-copy-target', attrs: { maxlength: '200', placeholder: '성명·로그인ID (쉼표로 구분)', 'aria-label': '권한을 받을 직원' } })
  const from = formInput('date', { id: 'map-usr-copy-from', value: ctx.service.today })
  const to = formInput('date', { id: 'map-usr-copy-to', value: shiftDate(ctx.service.today, { months: 3 }) })
  const reason = reasonField('map-usr-copy-reason', '복사 사유')
  const message = createFeedback()
  const found = () => target.value.split(',').map((word) => word.trim()).filter(Boolean)
    .map((word) => people.find((item) => item.loginId === word || item.name === word || item.empNo === word)).filter(Boolean)
  const foundText = element('span', { className: 'muted', attrs: { role: 'status' } })
  const checks = grants.map((item) => {
    const box = element('input', { attrs: { type: 'checkbox', 'aria-label': `${item.roleName} 복사` } })
    box.checked = true
    return { item, box }
  })
  const resultOf = (item) => {
    const list = found()
    if (!list.length) return '받을 직원을 입력해 주세요'
    const already = list.filter((who) => ctx.service.list({ keyword: who.empNo }).some((g) => g.empNo === who.empNo && g.roleCode === item.roleCode)).length
    return `${list.length - already}명 가능${already ? `, ${already}명 이미 가짐` : ''}`
  }
  const body = element('tbody')
  const draw = () => body.replaceChildren(...checks.map(({ item, box }) => element('tr', {}, [
    element('td', {}, [box]), element('td', { text: `${item.roleName} (${item.roleCode})` }), element('td', { text: item.scope || '본부' }),
    element('td', { text: `${item.from}~${item.to}` }), element('td', { text: resultOf(item) }),
  ])))
  target.addEventListener('input', draw)
  draw()
  const ok = primary('복사', async () => {
    const who = found()
    const picked = checks.filter(({ box }) => box.checked).map(({ item }) => item)
    if (!who.length || who.length > MAX_COPY_TARGETS) { message.show(`권한을 받을 직원을 1~${MAX_COPY_TARGETS}명 입력해 주세요.`, true); return }
    if (!picked.length) { message.show('복사할 권한그룹을 선택해 주세요.', true); return }
    if (!from.value || !to.value || to.value < from.value) { message.show('적용기간을 올바르게 입력해 주세요.', true); return }
    if (reason.input.value.trim().length < MIN_REASON) { message.show(`복사 사유는 ${MIN_REASON}자 이상 입력해 주세요.`, true); return }
    if (ctx.service.copyTo) { // 운영 모드: 서버가 건별 결과(성공·이미 가짐·실패)를 돌려준다
      try {
        const lines = await ctx.service.copyTo({ source: person.empNo, targets: who, grants: picked, from: from.value, to: to.value, reason: reason.input.value.trim() })
        openCopyResult(ctx, lines)
        ctx.rerender()
      } catch (error) { message.show(error.message, true) }
      return
    }
    const results = []
    who.forEach((receiver) => picked.forEach((item) => {
      const base = { who: `${receiver.name} (${receiver.loginId})`, group: item.roleName }
      if (receiver.status !== 'ACTIVE') { results.push({ ...base, result: '실패', note: '정상 계정이 아니라 부여할 수 없습니다.' }); return }
      try {
        ctx.service.grant({ empNo: receiver.empNo, roleCode: item.roleCode, from: from.value, to: to.value, reason: reason.input.value.trim(), scope: item.scope })
        results.push({ ...base, result: '성공', note: `적용기간 ${from.value}~${to.value}` })
      } catch (error) {
        results.push({ ...base, result: /이미/.test(error.message) ? '이미 가짐' : '실패', note: error.message })
      }
    }))
    openCopyResult(ctx, results)
    ctx.rerender()
  })
  ctx.modal.open('이 사용자 권한 복사', element('div', { className: 'map-usr-dialog' }, [
    element('p', { text: `권한을 가져올 직원  ${person.name} (${person.loginId}, ${person.dept})  (선택한 사용자, 바꿀 수 없음)` }),
    element('div', { className: 'form-field' }, [element('label', { className: 'form-field-label', text: '* 권한을 받을 직원', attrs: { for: 'map-usr-copy-target' } }), target, ctx.btn('찾기', () => { const list = found(); foundText.textContent = list.length ? `${list[0].name} (${list[0].loginId})${list.length > 1 ? ` 외 ${list.length - 1}명` : ''}` : '일치하는 직원이 없습니다.'; draw() }), foundText, element('small', { className: 'muted', text: `최대 ${MAX_COPY_TARGETS}명` })]),
    element('div', { className: 'table-scroll' }, [element('table', { className: 'data-table' }, [
      element('thead', {}, [element('tr', {}, ['선택', '복사할 권한그룹 (개인 예외만)', '범위', '원본 기간', '예상 결과'].map((text) => element('th', { text, attrs: { scope: 'col' } })))]),
      body,
    ])]),
    element('div', { className: 'toolbar-group' }, [element('span', { text: '* 적용기간' }), from, '~', to]),
    reason.row, element('p', { className: 'notice', text: '! 【복사】를 누르면 바로 반영됩니다. 이미 가진 권한그룹은 건너뜁니다.' }), message.node,
    closeRow(ctx, ok, `권한그룹 ${grants.length}건`),
  ]))
}

/** ⑦-3 변경이력. 조회 조건과 페이지를 서버에 전달한다. */
export function openHistory(ctx, person) {
  const labels = { UPDATE_PERIOD: '연장', EXPIRE: '만료', GRANT: '부여', REVOKE: '회수' }
  const sample = [
    { authorGrpNm: '물류출고 관리자', actionCode: 'UPDATE_PERIOD', prevValidTo: '2026-12-15', validTo: '2027-01-15', changeReason: '출장 연장', createdBy: '김관리', createdAt: '2026-12-12 10:31' },
    { authorGrpNm: 'CS 상담 담당', actionCode: 'EXPIRE', changeReason: '유효기간 만료', createdBy: '자동처리', createdAt: '2026-09-30 00:10' },
  ]
  const kind = selectControl('map-usr-history-kind', [{ value: '', label: '전체' }, ...Object.entries(labels).map(([value, label]) => ({ value, label }))])
  const fromDate = formInput('date', { id: 'map-usr-history-from', value: shiftDate(ctx.service.today, { months: -3 }) })
  const toDate = formInput('date', { id: 'map-usr-history-to', value: ctx.service.today })
  const size = selectControl('map-usr-history-size', [10, 20, 50].map((n) => ({ value: String(n), label: n + '건' })), { value: '20' })
  const body = element('tbody')
  const message = element('p', { attrs: { role: 'status' } })
  const pageLabel = element('span', { text: '1 / 1' })
  const previous = ctx.btn('<', () => void draw(page - 1))
  const next = ctx.btn('>', () => void draw(page + 1))
  let page = 1
  let latest = 0
  const cell = (text) => element('td', { text })
  const panel = element('div', { className: 'map-usr-dialog' })

  async function draw(requestedPage) {
    const requestNumber = ++latest
    const filters = { fromDate: fromDate.value, toDate: toDate.value, actionCode: kind.value, page: requestedPage, size: Number(size.value) }
    previous.disabled = next.disabled = true
    body.replaceChildren()
    if (!filters.fromDate || !filters.toDate || filters.fromDate > filters.toDate) { message.textContent = '조회 기간을 확인해 주세요.'; return }
    message.textContent = '이력을 불러오는 중입니다.'
    try {
      const data = ctx.service.history
        ? await ctx.service.history(person.empNo, filters)
        : { content: sample.filter((row) => (!filters.actionCode || row.actionCode === filters.actionCode)
          && row.createdAt.slice(0, 10) >= filters.fromDate && row.createdAt.slice(0, 10) <= filters.toDate), page: 1, totalPages: 1 }
      if (requestNumber !== latest || !panel.isConnected || ctx.signal?.aborted) return
      page = data.page || 1
      const totalPages = Math.max(1, data.totalPages)
      pageLabel.textContent = page + ' / ' + totalPages
      previous.disabled = page <= 1
      next.disabled = page >= totalPages
      const offset = (page - 1) * filters.size
      body.replaceChildren(...data.content.map((row, index) => {
        const period = row.prevValidTo && row.validTo && row.prevValidTo !== row.validTo ? row.prevValidTo + ' → ' + row.validTo : ''
        return element('tr', {}, [cell(String(offset + index + 1)), cell(row.authorGrpNm || '-'),
          cell([period, row.changeReason].filter(Boolean).join(' / ') || '-'), cell(labels[row.actionCode] ?? row.actionCode),
          cell(row.createdBy || '-'), cell(row.createdAt?.replace('T', ' ').slice(0, 19) || '-')])
      }))
      message.textContent = data.content.length ? '' : '조건에 맞는 변경이력이 없습니다.'
    } catch (error) {
      if (requestNumber === latest && panel.isConnected && !ctx.signal?.aborted) message.textContent = error.message || '권한 변경이력을 불러오지 못했습니다.'
    }
  }
  const period = (text, months) => ctx.btn(text, () => { fromDate.value = shiftDate(toDate.value || ctx.service.today, { months }); void draw(1) })
  size.addEventListener('change', () => void draw(1), { signal: ctx.signal })
  panel.append(
    element('div', { className: 'toolbar-group' }, [element('span', { text: '기간' }), fromDate, '~', toDate, period('1개월', -1), period('3개월', -3), period('1년', -12), element('label', {}, ['구분 ', kind]), ctx.btn('조회', () => void draw(1), 'button')]),
    element('div', { className: 'table-scroll' }, [element('table', { className: 'data-table' }, [
      element('thead', {}, [element('tr', {}, ['No', '권한그룹명', '바뀐 내용 / 사유', '구분', '처리자', '일시'].map((text) => element('th', { text, attrs: { scope: 'col' } })))]), body,
    ])]),
    message,
    element('div', { className: 'modal-actions' }, [element('div', { className: 'map-usr-pager' }, [size, previous, pageLabel, next]), ctx.btn('닫기', () => ctx.modal.close(), 'button')]),
  )
  ctx.modal.open('권한 변경이력 [' + person.name + ' (' + person.loginId + ')]', panel)
  void draw(1)
}

/**
 * ⑧-1 변경 내용 저장: 부여 건의 적용기간·열람범위를 확인·수정하고 변경 사유를 받는다.
 * @param {Function} onConfirm - (reason) => void. 확인하면 pending 의 기간·범위를 고쳐 둔 뒤 호출한다.
 */
export function openSaveConfirm(ctx, person, onConfirm) {
  const changes = ctx.pending.all()
  const label = { ADD: '부여', EXTEND: '연장', REVOKE: '회수' }
  const inputs = new Map()
  const body = element('tbody', {}, changes.map((change) => {
    let period = element('span', { text: '-' })
    let scope = element('span', { text: '-' })
    if (change.type === CHANGE_TYPE.ADD) {
      const fromInput = formInput('date', { value: change.from, attrs: { 'aria-label': `${change.roleName} 시작일` } })
      const toInput = formInput('date', { value: change.to, attrs: { 'aria-label': `${change.roleName} 종료일` } })
      const scopeSelect = selectControl(`map-usr-scope-${change.key}`, SCOPES.map((value) => ({ value, label: value })), { value: change.scope || '부서' })
      inputs.set(change.key, { fromInput, toInput, scopeSelect })
      period = element('span', { className: 'toolbar-group' }, [fromInput, '~', toInput])
      scope = scopeSelect
    } else if (change.type === CHANGE_TYPE.EXTEND) {
      period = element('span', { text: `${change.from}~${change.to}` })
      scope = element('span', { text: change.scope || '본부' })
    }
    const note = { ADD: '새로 받음', EXTEND: `종료일 ${change.to}로 변경`, REVOKE: '저장하면 바로 빠집니다' }[change.type]
    return element('tr', {}, [element('td', { text: label[change.type] }), element('td', { text: change.roleName }), element('td', {}, [period]), element('td', {}, [scope]), element('td', { text: note })])
  }))
  const reason = reasonField('map-usr-save-reason', '변경 사유')
  const message = createFeedback()
  const setAll = (offset) => inputs.forEach(({ fromInput, toInput }) => { toInput.value = shiftDate(fromInput.value, offset) })
  const ok = primary('저장', () => {
    const text = reason.input.value.trim()
    for (const change of changes) {
      const field = inputs.get(change.key)
      if (field && (!field.fromInput.value || !field.toInput.value || field.toInput.value < field.fromInput.value || field.toInput.value < ctx.service.today)) {
        message.show(`${change.roleName}: 적용기간을 올바르게 입력해 주세요.`, true); return
      }
    }
    if (text.length < MIN_REASON) { message.show(`변경 사유는 ${MIN_REASON}자 이상 입력해 주세요.`, true); return }
    changes.forEach((change) => {
      const field = inputs.get(change.key)
      if (field) ctx.pending.update(change.key, { from: field.fromInput.value, to: field.toInput.value, scope: field.scopeSelect.value, reason: text })
      else ctx.pending.update(change.key, { reason: text })
    })
    ctx.modal.close()
    onConfirm(text)
  })
  ctx.modal.open('변경 내용 저장', element('div', { className: 'map-usr-dialog' }, [
    element('p', { text: `${person.name} (${person.loginId})의 개인 예외 권한그룹 ${changes.length}건을 저장합니다.` }),
    element('div', { className: 'table-scroll' }, [element('table', { className: 'data-table' }, [
      element('thead', {}, [element('tr', {}, ['구분', '권한그룹', '* 적용기간', '* 열람범위', '바뀌는 내용'].map((text) => element('th', { text, attrs: { scope: 'col' } })))]),
      body,
    ])]),
    ...(inputs.size ? [element('div', { className: 'toolbar-group' }, [element('span', { text: '부여 기간 한 번에 넣기' }), ctx.btn('7일', () => setAll({ days: 7 })), ctx.btn('1개월', () => setAll({ months: 1 })), ctx.btn('3개월', () => setAll({ months: 3 })), element('span', { className: 'muted', text: '기본은 내일부터 1개월입니다.' })])] : []),
    reason.row, message.node, closeRow(ctx, ok),
  ]))
}

/** ⑧-2 개인 예외 모두 회수 */
export function openRevokeAll(ctx, person, count, onConfirm) {
  const reason = reasonField('map-usr-revoke-reason', '회수 사유')
  const message = createFeedback()
  const radio = (value, text, checked) => {
    const input = element('input', { attrs: { type: 'radio', name: 'map-usr-revoke-scope', value } })
    input.checked = checked
    return element('label', { className: 'prog-radio-label' }, [input, ` ${text}`])
  }
  const ok = primary(`${count}건 회수`, () => {
    const text = reason.input.value.trim()
    if (text.length < MIN_REASON) { message.show(`회수 사유는 ${MIN_REASON}자 이상 입력해 주세요.`, true); return }
    ctx.modal.close()
    onConfirm(text)
  })
  ctx.modal.open('개인 예외 모두 회수', element('div', { className: 'map-usr-dialog' }, [
    element('p', { text: `${person.name} (${person.loginId})의 개인 예외 권한그룹을 모두 회수합니다. 되돌리려면 권한그룹을 다시 부여해야 합니다.` }),
    element('div', { className: 'toolbar-group' }, [element('span', { text: '* 회수 범위' }), radio('ALL', `전체 시스템 ${count}건`, true), radio('WCP', `WCP만 ${count}건`, false)]),
    element('p', { className: 'muted', text: '그룹에서 받은 권한그룹은 그대로 남습니다.' }),
    reason.row, message.node, closeRow(ctx, ok),
  ]))
}

/** ⑧-5 처리 결과 (이 사용자 권한 복사) */
export function openCopyResult(ctx, results) {
  const count = (name) => results.filter((row) => row.result === name).length
  const ok = ctx.btn('확인', () => ctx.modal.close(), 'button')
  ctx.modal.open('처리 결과 (이 사용자 권한 복사)', element('div', { className: 'map-usr-dialog' }, [
    element('p', { text: `전체 요청 ${results.length}건  |  성공 ${count('성공')}건  |  이미 가짐 ${count('이미 가짐')}건  |  실패 ${count('실패')}건` }),
    element('div', { className: 'table-scroll' }, [element('table', { className: 'data-table' }, [
      element('thead', {}, [element('tr', {}, ['No', '받을 직원', '권한그룹', '결과', '사유'].map((text) => element('th', { text, attrs: { scope: 'col' } })))]),
      element('tbody', {}, results.map((row, index) => element('tr', {}, [String(index + 1), row.who, row.group, row.result, row.note].map((text) => element('td', { text }))))),
    ])]),
    element('div', { className: 'modal-actions' }, [ok]),
  ]))
}

/** ⑧-4 엑셀 내려받기: 개인정보가 들어 있어 사유를 받고 이력을 남긴다. */
export function openExcelDialog(ctx, count, onConfirm) {
  const reason = reasonField('map-usr-excel-reason', '받는 사유')
  const message = createFeedback()
  const ok = primary('내려받기', () => {
    const text = reason.input.value.trim()
    if (text.length < MIN_REASON) { message.show(`받는 사유는 ${MIN_REASON}~${MAX_REASON}자로 입력해 주세요.`, true); return }
    ctx.modal.close()
    onConfirm(text)
  })
  ctx.modal.open('엑셀 내려받기', element('div', { className: 'map-usr-dialog' }, [
    element('p', { text: `현재 조회 조건의 사용자 ${count}명을 엑셀로 내려받습니다. 개인정보가 들어 있어 이력이 남습니다.` }),
    reason.row, message.node, closeRow(ctx, ok),
  ]))
}
