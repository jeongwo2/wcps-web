/** UAM_USER_DTL_POP: 계정·역할·이력. 임시 비밀번호는 별도 모달에서 한 번만 표시한다. */
import { element } from '../../common/dom.js'
import { todayKey } from '../../common/date.js'
import { actionButton } from '../../components/form/button.js'
import { createModal } from '../../components/ui/modal.js'
import { formInput, radioGroupControl, selectControl, wrappedFormField } from '../../components/form/form-field.js'
import { dataGrid, renderPagination } from '../../components/kit/screen-kit.js'

export function createUserDetailPopup({ container, service, signal, onSaved = async () => {}, onClosed = () => {} }) {
  const modal = createModal(), chooser = createModal(), secret = createModal()
  modal.element.classList.add('user-workspace__detail')
  modal.element.dataset.screenId = 'UAM_USER_DTL_POP'
  container.append(modal.element, chooser.element, secret.element)
  let version = 0, busy = false, disposed = false, trigger, current, options, activeTab = 0
  const button = (text, action) => actionButton(text, action, { signal, className: 'button button-secondary' })
  const field = (key, type = 'text', attrs = {}) => formInput(type, { id: `user-detail-${key}`, attrs })
  const p = text => element('p', { text })
  for (const dialog of [modal.element, chooser.element, secret.element]) {
    dialog.addEventListener('cancel', event => { if (busy) event.preventDefault() }, { signal })
    dialog.addEventListener('click', event => { if (busy) { event.preventDefault(); event.stopImmediatePropagation() } }, { signal, capture: true })
  }
  modal.element.addEventListener('close', () => {
    if (disposed) return
    version++; modal.element.querySelector('.modal-body').replaceChildren(); current = undefined
    if (trigger?.isConnected) trigger.focus(); onClosed()
  }, { signal })
  secret.element.addEventListener('close', () => { secret.element.querySelectorAll('input').forEach(input => { input.value = '' }); secret.element.querySelector('.modal-body').replaceChildren() }, { signal })
  function showSecret(result) {
    const input = field('temporary-password', 'text', { readonly: '', autocomplete: 'off', 'aria-label': '임시 비밀번호' })
    input.value = result.temporaryPassword
    secret.open('임시 비밀번호 · 1회 표시', element('div', {}, [p(`${result.loginId} 계정의 임시 비밀번호입니다. 닫으면 다시 조회할 수 없습니다.`), input,
      p('문자·메일 발송은 연결되지 않았습니다. 확인된 본인에게 승인된 경로로 전달하고 로그인 후 변경하도록 안내해 주세요.'), button('확인 후 닫기', () => secret.close())]))
  }
  async function open(id = null, reload = false) {
    if (busy || disposed || signal.aborted) return
    if (!reload) { trigger = document.activeElement; activeTab = 0 }
    const currentVersion = ++version
    const message = element('p', { attrs: { role: 'status', 'aria-live': 'polite' }, text: '계정 정보를 조회하고 있습니다.' })
    if (!modal.element.open) modal.open('사용자 계정 등록 및 상세 관리', message)
    else modal.element.querySelector('.modal-body').replaceChildren(message)
    try {
      const [data, choices] = await Promise.all([id ? service.get(id) : Promise.resolve(null), service.options()])
      if (disposed || currentVersion !== version || !modal.element.open) return
      current = data; options = choices
      render(message)
    } catch (error) { if (!disposed && currentVersion === version) message.textContent = error.message }
  }
  function render(message) {
    const row = current, id = row?.userId
    let selectedEmployee = row?.employeeId || null
    // [설계서 ⑦] 계정유형·인증방식·계정상태는 라디오 묶음이다.
    const type = radioGroupControl('user-detail-account-type', [['STAFF', '정직원(HR연동)'], ['EXTERNAL', '외부/협력사(자체발급)']])
    type.value = row?.employeeId ? 'STAFF' : 'EXTERNAL'
    const controls = {
      loginId: field('login', 'text', { required: '', minlength: '4', maxlength: '50', pattern: '[A-Za-z0-9][A-Za-z0-9._-]{3,49}', autocomplete: 'off' }),
      externalNo: field('external-number', 'text', { maxlength: '30', pattern: '[A-Za-z0-9_-]+' }),
      authTypeCode: radioGroupControl('user-detail-auth', [['SSO', '통합로그인(SSO)'], ['LOCAL', '자체 ID/PW']]),
      useYn: radioGroupControl('user-detail-use', [['Y', '정상'], ['N', '사용중지']]),
      validFrom: field('from', 'date', { required: '' }), validTo: field('to', 'date', { required: '' }),
      userNm: field('name', 'text', { maxlength: '50', required: '' }), userNmEn: field('english', 'text', { maxlength: '100' }),
      deptId: selectControl('user-detail-department', [{ value: '', label: '미지정' }, ...options.departments.map(d => ({ value: String(d.deptId), label: d.deptNm }))]),
      positionCode: selectControl('user-detail-position', [{ value: '', label: '미지정' }, ...options.positions.map(c => ({ value: c.code, label: c.name }))]),
      dutyCode: selectControl('user-detail-duty', [{ value: '', label: '미지정' }, ...options.duties.map(c => ({ value: c.code, label: c.name }))]),
      email: field('email', 'email', { maxlength: '100' }), mobileNo: field('mobile', 'tel', { maxlength: '20' }), extensionTel: field('extension', 'tel', { maxlength: '30' }),
      adminMemo: element('textarea', { className: 'form-control', attrs: { id: 'user-detail-memo', rows: '3', maxlength: '200', placeholder: '예: 차세대 공통플랫폼 구축 담당자' } }),
    }
    Object.entries(controls).forEach(([key, control]) => { control.value = row?.[key] ?? ({ authTypeCode: 'LOCAL', useYn: 'Y', validFrom: todayKey(), validTo: '' }[key] || '') })
    controls.loginId.readOnly = Boolean(id)
    const numberStatus = element('p', { attrs: { role: 'status' } }), loginStatus = element('p', { attrs: { role: 'status' } })
    const staffLabel = element('span', { text: row?.employeeId ? `${row.userNm} (${row.employeeNo})` : '사원을 선택해 주세요.' })
    const employee = button('사원 검색', () => void chooseEmployee())
    const checkLogin = button('아이디 중복확인', async () => {
      const value = controls.loginId.value.trim()
      if (!controls.loginId.reportValidity()) return
      try { const available = await service.checkLogin(value); if (!disposed && value === controls.loginId.value.trim()) loginStatus.textContent = available ? '사용 가능한 ID입니다.' : '이미 사용 중인 ID입니다.' }
      catch (error) { if (!disposed) loginStatus.textContent = error.message }
    }); checkLogin.disabled = Boolean(id)
    const checkNumber = button('사번·관리번호 확인', async () => {
      const staff = type.value === 'STAFF', value = staff ? staffLabel.dataset.number || row?.employeeNo || '' : controls.externalNo.value.trim()
      if (!value) { numberStatus.textContent = '사원을 선택하거나 관리번호를 입력해 주세요.'; return }
      try { const available = await service.checkNumber(value, id, staff); if (!disposed) numberStatus.textContent = available ? '등록 가능한 번호입니다.' : '이미 계정에 연결되었거나 등록할 수 없는 번호입니다.' }
      catch (error) { if (!disposed) numberStatus.textContent = error.message }
    })
    const reset = button('임시 비밀번호 발급', () => void security('reset'))
    const unlock = button('즉시 잠금해제', () => void security('unlock'))
    unlock.disabled = !id || (row.lockYn !== 'Y' && row.statusCode !== 'LOCKED')
    const staffPanel = element('div', {}, [staffLabel, employee])
    // [설계서 ⑦] 입력 행: 왼쪽 레이블(고정 폭) + 오른쪽 컨트롤(여러 개를 한 줄에 나열)
    const row_ = (label, nodes, { required = false } = {}) => element('div', { className: 'user-detail-row' }, [
      element('span', { className: `user-detail-label${required ? ' is-required' : ''}`, text: label }),
      element('div', { className: 'user-detail-control' }, nodes),
    ])
    const profileKeys = [['성명 (국문)', 'userNm'], ['성명 (영문)', 'userNmEn'], ['소속 부서', 'deptId'], ['직급', 'positionCode'], ['직책', 'dutyCode'], ['사내 이메일', 'email'], ['휴대폰 번호', 'mobileNo'], ['사내 내선', 'extensionTel']]
    const names = [['계정 유형', 'type'], ['로그인 ID', 'loginId'], ['관리번호', 'externalNo'], ['인증 방식', 'authTypeCode'], ['계정 상태', 'useYn'], ['유효 시작일', 'validFrom'], ['계정 만료일', 'validTo'], ['관리자 메모', 'adminMemo'], ...profileKeys]
    type.setAttribute('aria-label', '계정 유형')
    names.filter(([, key]) => key !== 'type').forEach(([label, key]) => controls[key].setAttribute('aria-label', label))
    ;['loginId', 'validFrom', 'validTo', 'userNm'].forEach((key) => controls[key].setAttribute('aria-required', 'true'))

    // 계정상태 보조 문구: 잠금 여부와 실패 횟수 (잠금은 선택값이 아니라 결과 상태이므로 문구+[잠금해제] 버튼으로 표시한다)
    const lockText = element('span', { className: 'user-detail-hint', text: row ? `잠금: ${row.lockYn === 'Y' ? '잠김' : '해제'} · 실패 ${row.passwordErrCnt || 0}회` : '' })
    const passwordHint = row ? '' : '비밀번호는 자체 로그인 계정 등록 시 발급합니다.'

    // 관리자 메모 글자 수 (우측 하단 n / 200자)
    const memoCount = element('span', { className: 'user-detail-memo-count', attrs: { 'aria-live': 'polite' } })
    const updateMemoCount = () => { memoCount.textContent = `${controls.adminMemo.value.length} / 200자` }
    controls.adminMemo.addEventListener('input', updateMemoCount, { signal })
    updateMemoCount()
    const memoField = wrappedFormField('관리자 메모', controls.adminMemo, { className: 'form-field user-detail-wide' })
    memoField.append(memoCount)

    const basic = element('div', {}, [
      element('h3', { text: '1. 계정 및 인증 정보' }),
      element('div', { className: 'user-detail-section form-area' }, [
        row_('계정 유형', [type], { required: true }),
        row_('로그인 ID', [controls.loginId, checkLogin, loginStatus], { required: true }),
        row_('사번 / 관리번호', [staffPanel, controls.externalNo, checkNumber, numberStatus], { required: true }),
        row_('인증 방식', [controls.authTypeCode, reset, ...(passwordHint ? [element('span', { className: 'user-detail-hint', text: passwordHint })] : [])], { required: true }),
        row_('계정 상태', [controls.useYn, unlock, lockText], { required: true }),
        row_('계정 유효기간', [
          element('div', { className: 'form-range' }, [controls.validFrom, element('span', { className: 'form-range-sep', text: '~' }), controls.validTo]),
          element('span', { className: 'user-detail-hint', text: '외부/협력사는 종료일 필수' }),
        ], { required: true }),
      ]),
      element('h3', { text: '2. 기본 인사 및 연락처 정보' }),
      p(row?.employeeId ? `정직원(HR) 계정은 인사 항목이 잠깁니다. 재직 상태: ${{ ACTIVE: '재직', ON_LEAVE: '휴직', RETIRED: '퇴사' }[row.employeeStatus] || '확인 필요'}` : '외부 계정은 관리번호와 실제 종료일을 지정해야 합니다.'),
      element('div', { className: 'user-detail-grid form-area' }, [
        ...profileKeys.map(([label, key]) => wrappedFormField(label, controls[key])),
        memoField,
      ]),
    ])
    const selectedRoles = new Set(row?.roles?.map(r => r.authorGrpId) || [])
    const roleChoices = options.roles.map(role => {
      const checkbox = field(`role-${role.authorGrpId}`, 'checkbox', { 'aria-label': role.authorGrpNm })
      checkbox.checked = selectedRoles.has(role.authorGrpId)
      checkbox.addEventListener('change', () => { if (checkbox.checked) selectedRoles.add(role.authorGrpId); else selectedRoles.delete(role.authorGrpId) }, { signal })
      return element('label', { className: 'user-detail-role' }, [checkbox, element('span', { text: role.authorGrpNm })]) // 체크박스 + 역할명 같은 행
    })
    const assignments = element('div', {}, [element('h3', { text: '부여된 역할·권한' }), p('현재 권한은 역할 그룹 기준입니다. 개인 예외 권한은 운영하지 않습니다.'), element('div', { className: 'user-detail-roles form-area' }, roleChoices)])
    const history = element('div'), concurrent = element('div'); assignments.append(element('h3', { text: '겸직 현황' }), concurrent)
    const views = [basic, assignments, history]
    const tabs = element('div', { className: 'user-workspace__tabs', attrs: { role: 'tablist', 'aria-label': '사용자 상세 탭' } })
    const buttons = ['기본정보', '권한/겸직', '최근 접속/변경 이력'].map((label, index) => {
      const tab = button(label, () => switchTab(index)); tab.setAttribute('role', 'tab'); tab.id = `user-detail-tab-${index}`; tab.setAttribute('aria-controls', `user-detail-view-${index}`)
      tab.addEventListener('keydown', event => { if (['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) { event.preventDefault(); const target = event.key === 'Home' ? 0 : event.key === 'End' ? 2 : (index + (event.key === 'ArrowRight' ? 1 : 2)) % 3; switchTab(target); buttons[target].focus() } }, { signal })
      return tab
    }); tabs.append(...buttons)
    function switchTab(index) {
      activeTab = index
      views.forEach((view, i) => { view.hidden = i !== index; view.id = `user-detail-view-${i}`; view.setAttribute('role', 'tabpanel'); view.setAttribute('aria-labelledby', `user-detail-tab-${i}`) })
      buttons.forEach((tab, i) => { tab.setAttribute('aria-selected', String(i === index)); tab.tabIndex = i === index ? 0 : -1 })
    }
    const save = element('button', { className: 'button', text: '저장', attrs: { type: 'submit' } })
    // [설계서 ⑦ 하단] 안내 문구 + 우측 정렬 버튼 [취소] [목록] 【저장】. 취소·목록은 변경이 있으면 버림 확인 후 닫는다.
    let dirty = false
    const closeWithConfirm = () => { if (!dirty || window.confirm('저장하지 않은 변경 내용이 있습니다. 버리고 닫으시겠습니까?')) modal.close() }
    const form = element('form', {}, [tabs, ...views,
      element('p', { className: 'user-detail-notice', text: '! 계정상태를 사용중지로 바꾸면 부여된 역할이 회수되고 기존 로그인 세션이 차단됩니다.' }),
      message, element('div', { className: 'user-detail-footer' }, [button('취소', closeWithConfirm), button('목록', closeWithConfirm), save])])
    for (const eventName of ['input', 'change']) form.addEventListener(eventName, () => { dirty = true }, { signal })
    modal.element.querySelector('.modal-header h2').textContent = row ? `사용자 계정 상세 [${row.loginId} - ${row.userNm}]` : '사용자 계정 등록'
    modal.element.querySelector('.modal-body').replaceChildren(form); message.textContent = ''; switchTab(activeTab)
    function syncType() {
      const staff = type.value === 'STAFF'
      type.disabled = Boolean(row?.employeeId)
      staffPanel.hidden = !staff; controls.externalNo.hidden = staff; employee.disabled = Boolean(id); controls.externalNo.disabled = staff; controls.externalNo.required = !staff
      for (const key of ['userNm', 'userNmEn', 'deptId', 'positionCode', 'dutyCode', 'email', 'mobileNo']) controls[key].disabled = staff
      if (staff && !controls.validTo.value) controls.validTo.value = '9999-12-31'
      if (!staff && controls.validTo.value.startsWith('9999')) controls.validTo.value = ''
      reset.disabled = !id || controls.authTypeCode.value !== 'LOCAL' || row.authTypeCode !== 'LOCAL' || row.useYn === 'N'
    }
    type.addEventListener('change', () => { selectedEmployee = null; syncType() }, { signal }); controls.authTypeCode.addEventListener('change', syncType, { signal }); syncType()
    const openedVersion = version
    if (id) void service.activity(id).then(data => {
      if (disposed || openedVersion !== version) return
      concurrent.replaceChildren(dataGrid([{ title: '부서', render: r => r.department }, { title: '직책', render: r => r.duty }, { title: '유효기간', render: r => `${r.from} ~ ${r.to || '계속'}` }], data.concurrent, { caption: '겸직 현황', emptyText: '등록된 겸직이 없습니다.' }))
      const columns = [{ title: '일시', render: r => r.at?.replace('T', ' ') }, { title: '구분', render: r => ({ LOGIN: '로그인', LOGOUT: '로그아웃', MODIFY: '계정 변경', REGISTER: '등록', UNLOCK: '잠금 해제' })[r.type] || r.type }, { title: '결과', render: r => ({ SUCCESS: '성공', FAIL: '실패' })[r.result] || r.result }]
      history.replaceChildren(element('h3', { text: '최근 접속 이력 (최대 20건)' }), dataGrid(columns, data.logins, { caption: '최근 접속 이력' }), element('h3', { text: '최근 계정 변경 이력 (최대 20건)' }), dataGrid(columns, data.changes, { caption: '최근 변경 이력' }))
    }).catch(error => { if (!disposed && openedVersion === version) history.replaceChildren(p(error.message)) })
    else history.append(p('계정 등록 후 이력을 확인할 수 있습니다.'))
    async function security(action) {
      if (busy || !id) return
      const reason = window.prompt(action === 'reset' ? '비밀번호 초기화 사유를 입력해 주세요.' : '잠금 해제 사유를 입력해 주세요.')
      if (!reason?.trim()) return
      if (!window.confirm(action === 'reset' ? '임시 비밀번호를 발급하고 기존 로그인 세션을 차단하시겠습니까?' : '계정 잠금을 해제하시겠습니까?')) return
      busy = true; form.inert = true
      try {
        const result = action === 'reset' ? await service.reset(row, reason) : await service.unlock([id], reason)
        if (disposed) return
        busy = false; await onSaved(); await open(id, true)
        if (action === 'reset') showSecret(result)
      } catch (error) { if (!disposed) message.textContent = error.message }
      finally { busy = false; form.inert = false }
    }
    form.addEventListener('submit', async event => {
      event.preventDefault(); if (busy) return
      if (type.value === 'STAFF' && !selectedEmployee) { message.textContent = '연결할 사원을 선택해 주세요.'; return }
      const input = Object.fromEntries(Object.entries(controls).map(([key, control]) => [key, control.value.trim()]))
      input.employeeId = type.value === 'STAFF' ? selectedEmployee : null
      input.deptId = input.deptId ? Number(input.deptId) : null; input.authorGrpIds = [...selectedRoles]; input.version = row?.version
      if (input.validFrom > input.validTo || (!input.employeeId && input.validTo.startsWith('9999'))) { message.textContent = '외부 계정은 실제 만료일을 지정하고 유효기간을 확인해 주세요.'; return }
      if (row?.useYn !== 'N' && input.useYn === 'N' && !window.confirm('계정을 중지하고 부여된 역할을 모두 회수하시겠습니까?')) return
      busy = true; form.inert = true; save.disabled = true
      try {
        const result = await service.save(id, input)
        if (disposed) return
        busy = false; await onSaved(); await open(result.userId || id, true)
        if (result.temporaryPassword) showSecret(result)
      } catch (error) { if (!disposed) message.textContent = error.message }
      finally { busy = false; form.inert = false; save.disabled = false }
    }, { signal })
    async function chooseEmployee() {
      if (busy || id) return
      const search = field('employee-search', 'search', { maxlength: '100', 'aria-label': '사원 성명 또는 사번' }), content = element('div'), pager = element('div'), status = p('사원을 검색해 주세요.')
      let requestVersion = 0
      const searchForm = element('form', {}, [search, button('사원 조회', () => void load(1))])
      searchForm.addEventListener('submit', event => { event.preventDefault(); void load(1) }, { signal })
      chooser.open('연결할 사원 선택', element('div', {}, [searchForm, status, content, pager]))
      async function load(page) {
        const currentRequest = ++requestVersion
        try {
          const result = await service.employees(search.value.trim(), page)
          if (disposed || !chooser.element.open || currentRequest !== requestVersion) return
          status.textContent = '사원 선택 후 사번 중복 확인과 저장 시 계정 연결 여부를 다시 검증합니다.'
          content.replaceChildren(...result.content.map(staff => button(`${staff.employeeNm} (${staff.employeeNo}) · ${staff.deptNm}`, () => {
            selectedEmployee = staff.employeeId; staffLabel.textContent = `${staff.employeeNm} (${staff.employeeNo})`; staffLabel.dataset.number = staff.employeeNo
            controls.userNm.value = staff.employeeNm; controls.deptId.value = String(staff.deptId); controls.positionCode.value = staff.positionCode || ''; controls.dutyCode.value = staff.dutyCode || ''
            chooser.close(); employee.focus()
          })))
          renderPagination(pager, { ...result, page, size: 20 }, next => void load(next), () => {}, signal, { pageSizes: [20] })
        } catch (error) { if (!disposed) status.textContent = error.message }
      }
      await load(1)
    }
  }
  return { open, dispose: () => { disposed = true; version++; for (const dialog of [modal.element, chooser.element, secret.element]) { dialog.querySelectorAll('input').forEach(input => { input.value = '' }); dialog.remove() } } }
}
