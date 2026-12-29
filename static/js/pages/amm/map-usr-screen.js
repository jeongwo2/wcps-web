/**
 * @fileName: map-usr-screen.js
 * @description: 사용자별 권한 화면의 사용자 선택·권한 편집·모달·진행 상태를 연결합니다.
 * @사용처: 권한·메뉴 관리 > 권한별 사원 (/admin/user-author)
 * @history: 2026-11-13 좌측 사용자 목록·우측 시스템별 권한 편집 구현
 */
import { env } from '../../config/env.js'
import { loadScreenFragment } from '../../core/include.js'
import { createUserAuthorityService, assignmentStatus } from '../../features/permissions/map-usr-service.js'
import { codeLabel } from '../../features/users/user-codes.js'
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { createModal } from '../../components/ui/modal.js'
import { applyFeedback, dataGrid, pager, renderPagination } from '../../components/kit/screen-kit.js'
import { mount as mountExceptions } from './map-usr-exception-screen.js'

let template
const COPY_PAGE_SIZE = 10
const MAX_COPY_TARGETS = 200
/**
 * @description 화면을 마운트하기 전에 필요한 정적 양식과 준비 작업을 완료한다.
 * @사용처 core/router/router.js에서 page.mount() 전에 호출하는 page.prepare().
 */
export async function prepare({ signal }) {
  if (!template) template = await loadScreenFragment({ basePath: env.basePath, signal })
}

/**
 * @description 화면 DOM과 이벤트·조회 흐름을 연결하고 종료 시 사용할 정리 함수를 제공한다.
 * @사용처 core/router/router.js의 page.mount() 및 이 화면을 재사용하는 호출부.
 */
export function mount(context) {
  // 설계서(AMM_MAP_USR v0.5) 화면을 미리보기·운영 모드 모두에서 쓴다. 운영 모드는 서버 API 를 연결한다(features/permissions/user-exception-api.js).
  return mountExceptions(context)
  // [주의] 아래 기존 권한그룹 부여 화면은 더 이상 연결되지 않는다. 삭제 승인 전까지 남겨 둔다. TODO:[개선안] 정리
  const { container, request, preview, signal } = context
  // 정적 로컬 마크업만 파싱합니다. 사용자/API 값은 아래 공통 element(textContent)로만 출력합니다.
  const root = template.cloneNode(true).firstElementChild
  const service = createUserAuthorityService({ request, preview, signal })
  const modal = createModal()
  root.append(modal.element)
  container.append(root)
  /**
   * @description 정적 화면 양식에서 data-slot 이름에 해당하는 요소를 찾는다.
   * @사용처 같은 파일의 mount(), updateState(), renderUsers().
   */
  const slot = (name) => root.querySelector(`[data-slot="${name}"]`)
  /**
   * @description 정적 화면 양식에서 data-action 이름에 해당하는 작업 요소를 찾는다.
   * @사용처 같은 파일의 updateState(), mount().
   */
  const action = (name) => root.querySelector(`[data-action="${name}"]`)
  const feedback = slot('feedback')
  const editor = root.querySelector('.ua-editor')
  const system = root.querySelector('#ua-system')
  const form = root.querySelector('.ua-assignment-form')
  const keyword = root.querySelector('#ua-keyword')
  const quickKeyword = root.querySelector('#ua-quick-keyword')
  const roleKeyword = root.querySelector('#ua-role-keyword')
  const bulkValidFrom = root.querySelector('#ua-bulk-valid-from')
  const bulkValidTo = root.querySelector('#ua-bulk-valid-to')
  const department = root.querySelector('#ua-department')
  const status = root.querySelector('#ua-status')
  let users = []
  let current = null
  let roles = []
  let systems = []
  let assignments = []
  let baseline = '[]'
  let busy = false
  let generation = 0
  let page = 1
  let pageSize = 20
  let filters = { keyword: '', deptId: '', statusCode: '' }
  const selectedRoles = { available: new Set(), assigned: new Set() }
  /**
   * @description 현재 편집 상태에 저장하지 않은 변경이 있는지 판정한다.
   * @사용처 같은 파일의 updateState(), withDiscard(), 이벤트·목록 콜백.
   */
  const dirty = () => JSON.stringify(assignments) !== baseline
  /**
   * @description 화면 취소 신호와 함께 이벤트를 등록해 종료 시 자동 해제되게 한다.
   * @사용처 같은 파일의 checkBox(), dateCell(), mount().
   */
  const on = (target, event, handler) => target.addEventListener(event, handler, { signal })

  slot('mode-notice').textContent = preview
    ? '미리보기 데이터입니다. 권한 저장·복사는 현재 화면에서만 유지되며 실제 사용자에게 적용되지 않습니다.'
    : '권한 변경은 실제 사용자에게 적용되며, 저장 사유와 변경 이력이 기록됩니다.'

  /**
   * @description 업무 처리 결과나 오류 문구를 화면 피드백 영역에 표시한다.
   * @사용처 같은 파일의 selectUser(), updateStatus(), search().
   */
  function report(message = '', error = false) {
    applyFeedback(feedback, message, error)
  }

  /**
   * @description 현재 선택·수정·처리 상태에 맞춰 편집 컨트롤과 작업 버튼을 갱신한다.
   * @사용처 같은 파일의 selectUser(), 이벤트·목록 콜백, renderEditor().
   */
  function updateState() {
    editor.disabled = !current || busy
    action('save').disabled = busy || !dirty()
    action('copy').disabled = busy || !current
    root.setAttribute('aria-busy', String(busy))
    // 저장 중 사용자 전환은 응답을 다른 사용자 화면에 반영할 수 있어 차단합니다.
    root.querySelectorAll('.ua-users-table input, .ua-users-table button, .ua-search-form button, .ua-quick-search button, .ua-pagination button, .ua-pagination select').forEach((control) => {
      if (busy) {
        if (!('previousDisabled' in control.dataset)) control.dataset.previousDisabled = String(control.disabled)
        control.disabled = true
      } else if ('previousDisabled' in control.dataset) {
        control.disabled = control.dataset.previousDisabled === 'true'
        delete control.dataset.previousDisabled
      }
    })
    slot('dirty-status').textContent = dirty()
      ? '저장하지 않은 변경사항이 있습니다. 권한 변경은 저장 후 적용됩니다.'
      : '권한 변경은 저장 후 적용됩니다.'
  }

  /** 공통 모달로 덮어쓰기·미저장 변경을 확인하고 취소·Esc 시 기존 화면 상태를 유지합니다. */
  function confirm(heading, message, proceed) {
    modal.open(heading, element('div', {}, [
      element('p', { text: message }),
      element('div', { className: 'ua-actions' }, [
        actionButton('취소', () => modal.close(), { signal, className: 'button button-secondary' }),
        actionButton('확인', () => { modal.close(); proceed() }, { signal, className: 'button' }),
      ]),
    ]))
    modal.element.querySelector('button').focus()
  }

  /**
   * @description 미저장 변경이 있으면 폐기 여부를 확인한 뒤 다음 동작을 실행한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  function withDiscard(proceed) {
    if (dirty()) confirm('미저장 변경 확인', '저장하지 않은 권한 변경을 버리고 이동하시겠습니까?', proceed)
    else proceed()
  }

  /**
   * @description 레이블과 초기 선택값을 가진 체크 컨트롤에 변경 동작을 연결한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  function checkBox(label, selected, change) {
    const input = element('input', { attrs: { type: 'checkbox', 'aria-label': label } })
    input.checked = selected
    on(input, 'change', () => change(input.checked))
    return input
  }

  /**
   * @description 체크 여부에 맞춰 식별자를 선택 집합에 추가하거나 제거한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  function toggle(set, id, checked) {
    if (checked) set.add(id)
    else set.delete(id)
  }

  /**
   * @description 상태 문구와 상태별 클래스를 가진 표시 요소를 만든다.
   * @사용처 같은 파일의 이벤트·목록 콜백, updateStatus().
   */
  function badge(text) {
    return element('span', {
      className: `ua-badge${text === '만료' || text === '잠김' ? ' is-expired' : text === '적용 예정' || text === '휴면' ? ' is-pending' : ''}`,
      text,
    })
  }

  /**
   * @description 선택 부서 또는 검색 조건의 사용자 목록과 조회 상태를 갱신한다.
   * @사용처 같은 파일의 selectUser(), search().
   */
  function renderUsers() {
    slot('users').replaceChildren(...users.map((user) => {
      const selected = current?.userId === user.userId
      const radio = element('input', { attrs: { type: 'radio', name: 'ua-user', 'aria-label': `${user.loginId} 사용자 선택` } })
      radio.checked = selected
      on(radio, 'click', (event) => {
        event.preventDefault()
        if (!selected) withDiscard(() => selectUser(user))
      })
      return element('tr', { className: selected ? 'is-selected' : '' }, [
        element('td', {}, [radio]),
        element('td', {}, [actionButton(user.loginId, () => withDiscard(() => selectUser(user)), { signal, className: 'text-button text-button-link', attrs: { 'aria-pressed': String(selected) } })]),
        element('td', { text: user.userNm }),
        element('td', { text: user.deptNm || '-' }),
      ])
    }))
    if (!users.length) slot('users').append(element('tr', {}, [element('td', { text: '조회된 사용자가 없습니다.', attrs: { colspan: '4' } })]))
  }

  /**
   * @description 선택 사용자의 기본 정보와 권한 편집 상태를 표시한다.
   * @사용처 같은 파일의 selectUser(), search(), mount().
   */
  function renderInfo(user) {
    const statusLabel = user?.statusCode ? codeLabel('accountStatuses', user.statusCode) : '-'
    slot('editor-title').textContent = user ? `선택 사용자 권한 관리 : ${user.userNm} (${user.loginId})` : '선택 사용자 권한 관리'
    slot('user-info').replaceChildren(...[
      ['로그인 ID', user?.loginId], ['성명', user?.userNm],
      ['소속 부서', user?.deptNm], ['직급', user?.positionNm || user?.positionCode],
      ['계정 상태', statusLabel === '-' ? user?.statusCode : statusLabel], ['사용자 ID', user?.userId],
    ].flatMap(([label, value]) => [
      element('dt', { text: label }), element('dd', { text: value ?? '-' }),
    ]))
  }

  /**
   * @description 선택 사용자의 상세·권한 정보를 조회해 편집 대상으로 설정한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, search().
   */
  async function selectUser(user) {
    const ticket = ++generation
    bulkValidFrom.value = ''
    bulkValidTo.value = ''
    current = user
    assignments = []
    roles = []
    systems = []
    baseline = '[]'
    system.replaceChildren()
    renderUsers()
    renderInfo(user)
    renderEditor()
    report('권한 정보를 불러오는 중입니다.')
    busy = true
    updateState()
    try {
      const detail = await service.detail(user.userId)
      if (signal.aborted || ticket !== generation) return
      current = detail.user
      roles = detail.roles
      systems = detail.systems
      assignments = detail.assignments
      baseline = JSON.stringify(assignments)
      system.replaceChildren(...systems.map((item) => element('option', {
        text: `${item.sysCode} · ${item.sysNm}${item.available === false ? ' (사용중지)' : ''}`,
        attrs: { value: item.sysId },
      })))
      const platform = systems.find((item) => item.sysCode === 'WCP' && item.available !== false)
      if (platform) system.value = String(platform.sysId)
      renderInfo(current)
      renderEditor()
      report('')
    } catch (error) {
      if (!signal.aborted && ticket === generation) { current = null; renderUsers(); renderInfo(null); report(error.message, true) }
    } finally {
      if (!signal.aborted && ticket === generation) { busy = false; updateState() }
    }
  }

  /** 좌우 선택은 부여/회수 대상을 뜻하며, 실제 권한 변경은 하단 일괄 저장에서만 확정됩니다. */
  function renderEditor() {
    Object.values(selectedRoles).forEach((set) => set.clear())
    const ids = new Set(assignments.map((item) => item.authorGrpId))
    for (const name of ['available', 'assigned']) {
      const items = roles.filter((role) => String(role.sysId) === system.value &&
        (name === 'assigned' ? ids.has(role.authorGrpId) : role.useYn === 'Y' && !ids.has(role.authorGrpId)))
      slot(name).replaceChildren(...items.map((role) => {
        const label = element('label', { className: 'ua-role-option' }, [
          checkBox(`${name === 'assigned' ? '부여 예정' : '미부여'} ${role.authorGrpCode}`, false, (checked) => toggle(selectedRoles[name], role.authorGrpId, checked)),
          element('span', {}, [element('strong', { text: role.authorGrpCode }), element('span', { text: role.authorGrpNm })]),
        ])
        return name === 'assigned' ? renderAssignedRole(role, label) : label
      }))
      if (!items.length) slot(name).append(element('p', { className: 'muted', text: '권한그룹이 없습니다.' }))
    }
    filterAvailableRoles()
    updateState()
  }

  /** 부여된 역할의 현재 적용 상태를 표시한다. */
  function renderAssignedRole(role, label) {
    const assignment = assignments.find((item) => item.authorGrpId === role.authorGrpId)
    const status = element('span', { attrs: { 'aria-live': 'polite' } })
    try { status.replaceChildren(badge(assignmentStatus(assignment))) }
    catch (error) { status.replaceChildren(badge('기간 오류')); report(error.message, true) }
    return element('div', { className: 'ua-assigned-card' }, [label, status])
  }

  function filterAvailableRoles() {
    const word = roleKeyword.value.trim().toLocaleLowerCase('ko-KR')
    slot('available').querySelectorAll('.ua-role-option').forEach((option) => {
      option.hidden = !option.textContent.toLocaleLowerCase('ko-KR').includes(word)
    })
  }

  /**
   * @description 입력 검색 조건을 반영해 해당 화면의 목록을 다시 조회한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  async function search() {
    const ticket = ++generation
    busy = true
    current = null
    assignments = []
    roles = []
    baseline = '[]'
    renderInfo(null)
    renderEditor()
    report('사용자 목록을 불러오는 중입니다.')
    try {
      const result = await service.search({ ...filters, page, size: pageSize })
      if (signal.aborted || ticket !== generation) return
      users = result.content
      page = result.page
      slot('user-count').textContent = `총 ${result.totalCount}명`
      renderUsers()
      renderPagination(slot('pagination'), { page, totalPages: result.totalPages, size: pageSize }, (target) => {
        withDiscard(() => {
          page = target
          void search()
        })
      }, (size) => {
        withDiscard(() => {
          pageSize = size
          page = 1
          void search()
        })
      }, signal, { className: 'pagination-footer ua-pagination', ariaLabel: '사용자 목록 페이지' })
      busy = false
      updateState()
      if (users.length) await selectUser(users[0])
      else report('조회된 사용자가 없습니다.')
    } catch (error) {
      if (!signal.aborted && ticket === generation) {
        users = []
        renderUsers()
        slot('user-count').textContent = '-'
        slot('pagination').replaceChildren()
        report(error.message, true)
      }
    } finally {
      if (!signal.aborted && ticket === generation) { busy = false; updateState() }
    }
  }

  on(root.querySelector('.ua-search-form'), 'submit', (event) => {
    event.preventDefault()
    withDiscard(() => {
      filters = { keyword: keyword.value.trim(), deptId: department.value, statusCode: status.value }
      page = 1
      void search()
    })
  })
  on(root.querySelector('.ua-search-form'), 'reset', (event) => {
    event.preventDefault()
    withDiscard(() => {
      keyword.value = ''; quickKeyword.value = ''; department.value = ''; status.value = ''
      filters = { keyword: '', deptId: '', statusCode: '' }
      page = 1
      void search()
    })
  })
  on(root.querySelector('.ua-quick-search'), 'submit', (event) => {
    event.preventDefault()
    withDiscard(() => {
      keyword.value = quickKeyword.value.trim()
      filters = { keyword: keyword.value, deptId: department.value, statusCode: status.value }
      page = 1
      void search()
    })
  })
  on(roleKeyword, 'input', filterAvailableRoles)
  on(system, 'change', renderEditor)
  on(action('grant'), 'click', () => {
    if (!selectedRoles.available.size) { report('부여할 권한그룹을 선택해 주세요.', true); return }
    roles.filter((role) => selectedRoles.available.has(role.authorGrpId)).forEach((role) => assignments.push({ sysId: role.sysId, authorGrpId: role.authorGrpId, validFrom: '', validTo: '' }))
    renderEditor()
    report('권한을 부여 예정 목록에 추가했습니다. 저장 후 적용됩니다.')
  })
  on(action('revoke'), 'click', () => {
    if (!selectedRoles.assigned.size) { report('회수할 권한그룹을 선택해 주세요.', true); return }
    assignments = assignments.filter((item) => !selectedRoles.assigned.has(item.authorGrpId))
    renderEditor()
    report('권한을 회수 예정으로 변경했습니다. 저장 후 적용됩니다.')
  })
  on(action('apply-period'), 'click', () => {
    if (!selectedRoles.assigned.size) { report('기간을 적용할 권한그룹을 선택해 주세요.', true); return }
    const period = {
      validFrom: bulkValidFrom.value,
      validTo: bulkValidTo.value,
    }
    try { assignmentStatus(period) }
    catch (error) { report(error.message, true); return }
    assignments.filter((item) => selectedRoles.assigned.has(item.authorGrpId)).forEach((item) => Object.assign(item, period))
    renderEditor()
    report('선택한 권한의 적용기간을 변경했습니다. 저장 후 적용됩니다.')
  })
  on(action('cancel'), 'click', () => withDiscard(() => {
    assignments = JSON.parse(baseline)
    bulkValidFrom.value = ''
    bulkValidTo.value = ''
    renderEditor()
    report('권한 변경을 취소했습니다.')
  }))
  on(form, 'submit', async (event) => {
    event.preventDefault()
    if (busy || !current || !form.reportValidity()) return
    const reason = slot('reason').value.trim()
    if (!reason) { report('권한 변경 사유를 입력해 주세요.', true); slot('reason').focus(); return }
    busy = true
    updateState()
    report('권한을 저장하는 중입니다.')
    try {
      assignments = await service.save(current.userId, assignments, reason)
      if (signal.aborted) return
      baseline = JSON.stringify(assignments)
      slot('reason').value = ''
      bulkValidFrom.value = ''
      bulkValidTo.value = ''
      renderEditor()
      report(preview ? '미리보기 권한을 저장했습니다. 실제 사용자에게는 적용되지 않습니다.' : '권한을 저장했고 변경 이력을 기록했습니다.')
    } catch (error) {
      if (!signal.aborted) report(error.message, true)
    } finally { if (!signal.aborted) { busy = false; updateState() } }
  })
  on(action('copy'), 'click', () => {
    if (dirty()) { report('변경된 권한을 먼저 저장하거나 취소해 주세요.', true); return }
    if (!current.deptId) { report('소속 부서가 없는 사용자는 권한을 복사할 수 없습니다.', true); return }
    if (!assignments.length) { report('복사할 저장된 권한이 없습니다.', true); return }
    const source = current
    const selected = new Map()
    const searchInput = element('input', { className: 'form-control', attrs: { type: 'search', maxlength: '50', placeholder: '성명 또는 로그인 ID', 'aria-label': '복사받을 직원 검색' } })
    const results = element('div')
    const pagination = element('div')
    const summary = element('p', { attrs: { 'aria-live': 'polite' } })
    const notice = element('p', { className: 'notice', attrs: { role: 'status' } })
    let requestSequence = 0
    let appliedKeyword = ''
    const updateSummary = () => {
      summary.textContent = selected.size
        ? `선택 ${selected.size}명: ${[...selected.values()].map((user) => `${user.userNm} (${user.loginId})`).join(', ')}`
        : '복사받을 직원을 선택해 주세요.'
    }
    const findTargets = async (targetPage) => {
      const sequence = ++requestSequence
      notice.setAttribute('role', 'status')
      notice.textContent = '직원 목록을 불러오는 중입니다.'
      results.replaceChildren()
      pagination.replaceChildren()
      try {
        const result = await service.search({ deptId: source.deptId, keyword: appliedKeyword, page: targetPage, size: COPY_PAGE_SIZE })
        if (signal.aborted || sequence !== requestSequence || !results.isConnected) return
        const candidates = result.content.filter((user) => String(user.userId) !== String(source.userId) && String(user.deptId) === String(source.deptId))
        results.replaceChildren(dataGrid([
          { title: '선택', render: (user) => {
            const id = String(user.userId)
            const checkbox = checkBox(`${user.userNm} (${user.loginId}) 복사받을 직원 선택`, selected.has(id), (checked) => {
              if (checked && selected.size >= MAX_COPY_TARGETS) {
                checkbox.checked = false
                notice.textContent = `복사 대상은 최대 ${MAX_COPY_TARGETS}명까지 선택할 수 있습니다.`
                return
              }
              if (checked) selected.set(id, user)
              else selected.delete(id)
              updateSummary()
            })
            return checkbox
          } },
          { title: '성명', render: (user) => user.userNm },
          { title: '로그인 ID', render: (user) => user.loginId },
          { title: '소속 부서', render: (user) => user.deptNm || '-' },
        ], candidates, { caption: '복사받을 직원 목록', emptyText: '이 페이지에 선택할 직원이 없습니다.' }))
        pagination.replaceChildren(pager(result, findTargets, signal, { ariaLabel: '복사 대상 목록 페이지' }))
        notice.textContent = `같은 부서 검색 결과 총 ${result.totalCount}명 중 원본 사용자는 선택할 수 없습니다.`
      } catch (error) {
        if (!signal.aborted && sequence === requestSequence && results.isConnected) {
          notice.setAttribute('role', 'alert')
          notice.textContent = error.message
        }
      }
    }
    const searchForm = element('form', { className: 'ua-quick-search', attrs: { 'aria-label': '복사받을 직원 검색' } }, [
      searchInput, element('button', { className: 'button button-secondary', text: '검색', attrs: { type: 'submit' } }),
    ])
    on(searchForm, 'submit', (event) => { event.preventDefault(); appliedKeyword = searchInput.value.trim(); void findTargets(1) })
    const next = actionButton('복사 내용 확인', () => {
      if (!selected.size) { notice.textContent = '복사받을 직원을 선택해 주세요.'; return }
      const targets = [...selected.values()]
      const message = `${source.userNm} (${source.loginId})의 저장된 전체 시스템 권한과 적용기간을 ${targets.map((user) => `${user.userNm} (${user.loginId})`).join(', ')}에게 복사합니다. 없는 권한만 추가하며, 이미 부여된 권한은 건너뜁니다. 확인하면 즉시 적용됩니다.`
      requestSequence++
      modal.close()
      const copy = actionButton('권한 복사', async () => {
        modal.close()
        busy = true; updateState()
        try {
          const result = await service.copy(source.userId, targets.map((user) => user.userId))
          if (!signal.aborted) report(`권한 복사 결과: 성공 ${result.successCount}건, 중복 건너뜀 ${result.duplicateCount}건, 실패 ${result.failedCount}건.`)
        } catch (error) { if (!signal.aborted) report(error.message, true) }
        finally { if (!signal.aborted) { busy = false; updateState() } }
      }, { signal, className: 'button' })
      const back = actionButton('대상 다시 선택', () => {
        modal.close()
        modal.open('권한을 복사받을 직원 선택', copyContent)
        searchInput.focus()
        void findTargets(1)
      }, { signal, className: 'button button-secondary' })
      modal.open('권한 복사 최종 확인', element('div', {}, [
        element('p', { text: message }), element('div', { className: 'modal-actions' }, [back, copy]),
      ]))
      back.focus()
    }, { signal, className: 'button' })
    const copyContent = element('div', {}, [
      element('p', { text: `복사 원본: ${source.userNm} (${source.loginId}) · ${source.deptNm || '소속 부서'}` }),
      element('p', { className: 'muted', text: '같은 부서의 직원을 검색해 선택하세요. 저장된 전체 시스템 권한이 복사됩니다.' }),
      searchForm, notice, results, pagination, summary,
      element('div', { className: 'modal-actions' }, [actionButton('취소', () => modal.close(), { signal, className: 'button button-secondary' }), next]),
    ])
    modal.open('권한을 복사받을 직원 선택', copyContent)
    updateSummary()
    searchInput.focus()
    void findTargets(1)
  })
  renderInfo(null)
  renderEditor()
  void (async () => {
    try {
      const departments = await service.departments()
      if (signal.aborted) return
      department.append(...departments.map((item) => element('option', { text: item.deptNm, attrs: { value: item.deptId } })))
      await search()
    } catch (error) { if (!signal.aborted) report(error.message, true) }
  })()
  return () => {
    generation += 1
    modal.close()
  }
}
