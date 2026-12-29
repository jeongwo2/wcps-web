/** UAM_USER_MGT: 유형·보안 상태 요약, 검색, 원클릭 보안 조치와 상세 팝업. */
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { formInput, inputControl, selectControl, wrappedFormField } from '../../components/form/form-field.js'
import { badge, createFeedback, dataGrid, pageHeader, renderPagination } from '../../components/kit/screen-kit.js'
import { panel } from '../../components/ui/panel.js'
import { downloadBlob } from '../../components/widgets/download.js'
import { createModal } from '../../components/ui/modal.js'
import { createUserWorkspaceService, accountState } from '../../features/users/user-workspace-service.js'
import { createOrganizationService } from '../../features/organization/organization-service.js'
import { createUserDetailPopup } from './user-detail-popup.js'
import { mountAccountRequestAdmin } from './account-request-admin.js'

const states = { NORMAL: '정상', LOCKED: '잠금', INACTIVE: '중지·휴직·만료' }
export function mount(context) {
  const { container, route, request, preview, signal } = context
  const lifecycle = new AbortController(), activeSignal = lifecycle.signal
  const service = createUserWorkspaceService({ request, preview, signal: activeSignal })
  const organization = createOrganizationService({ request, preview, signal: activeSignal })
  const departmentModal = createModal()
  const feedback = createFeedback(), summaries = element('div', { className: 'user-workspace__summary', attrs: { 'aria-label': '계정 상태 요약' } })
  const list = element('div'), footer = element('div'), total = element('p', { attrs: { role: 'status' } })
  const keyword = formInput('search', { id: 'user-search', attrs: { minlength: '2', maxlength: '50', placeholder: '성명/사번/로그인ID/이메일', 'aria-label': '사용자 검색어' } })
  const department = formInput('text', { id: 'user-department', value: '전사 전체', attrs: { readonly: '', maxlength: '100', 'aria-label': '소속 부서' } })
  department.dataset.deptId = ''
  const type = selectControl('user-type', [{ value: 'ALL', label: '전체' }, { value: 'STAFF', label: '정직원 · 인사정보 연결' }, { value: 'EXTERNAL', label: '외부·협력사' }], { attrs: { 'aria-label': '계정 유형' } })
  const state = selectControl('user-state', [{ value: 'ALL', label: '전체' }, ...Object.entries(states).map(([value, label]) => ({ value, label }))], { attrs: { 'aria-label': '계정 상태' } })
  const locked = selectControl('user-lock', [{ value: 'ALL', label: '전체' }, { value: 'Y', label: '잠금' }, { value: 'N', label: '정상' }], { attrs: { 'aria-label': '잠금 상태' } })
  const button = (text, action) => actionButton(text, action, { signal: activeSignal, className: 'button button-secondary' })
  const selected = new Set()
  let pageNumber = 1, size = 20, version = 0, disposed = false, loading = false, busy = false, rows = [], filters = {}, loadedFilters
  const unlock = button('선택 잠금해제', () => void security('unlock'))
  const stop = button('선택 사용중지', () => void security('disable'))
  stop.setAttribute('aria-label', '선택 계정중지')
  stop.className = 'button button-danger'
  const excel = button('엑셀', () => void exportList())
  const refresh = button('조회', () => search())
  refresh.className = 'button'
  const create = button('신규', () => { if (!busy) void popup.open() })
  create.setAttribute('aria-label', '신규계정등록')
  create.className = 'button'
  const bulk = button('일괄처리 v', () => {})
  bulk.disabled = true
  bulk.title = '엑셀 일괄 등록 등 업무 범위 확정 후 활성화됩니다.'
  const findDepartment = button('찾기', () => void openDepartmentPicker())
  findDepartment.className = 'button button-secondary user-workspace__department-find'
  const departmentField = element('div', { className: 'user-workspace__department-field' }, [department, findDepartment])
  const help = button('도움말', () => openHelp())
  help.className = 'button button-secondary'
  // [CSS 표준] form.search-box 가 조회폼 4열 그리드이므로 필드를 직접 자식으로 둔다(래퍼 div 를 두면 레이블이 겹친다).
  // 초기화·조회는 공통 .search-actions 표준(우측 끝, 버튼 간 10px)을 쓴다. 검색어 필드는 2칸을 차지한다(CSS: user-workspace__keyword).
  const resetSearch = () => { keyword.value = ''; department.value = '전사 전체'; department.dataset.deptId = ''; type.value = 'ALL'; state.value = 'ALL'; locked.value = 'ALL'; filters = {}; pageNumber = 1; void load() }
  const form = element('form', { className: 'search-box' }, [
    wrappedFormField('소속 부서', departmentField), wrappedFormField('계정 유형', type), wrappedFormField('상태', state), wrappedFormField('잠금', locked),
    wrappedFormField('검색어', keyword, { className: 'form-field user-workspace__keyword' }),
    element('div', { className: 'search-actions' }, [button('초기화', resetSearch), refresh]),
  ])
  const headers = pageHeader(route, '직원·외부 계정 및 보안 상태 관리', preview)
  headers[0].classList.add('user-workspace__page-heading')
  headers[0].append(element('div', { className: 'user-workspace__actions user-workspace__heading-actions', attrs: { role: 'group', 'aria-label': '사용자 관리 화면 도움말' } }, [help]))
  const selectedCount = element('p', { className: 'user-workspace__selected-count', text: '선택 0건', attrs: { role: 'status' } })
  const listHeading = element('div', { className: 'user-workspace__list-heading', attrs: { role: 'group', 'aria-label': '사용자 목록 작업' } }, [excel, bulk, create])
  const selectionBar = element('div', { className: 'user-workspace__selection-bar' }, [
    element('div', { className: 'user-workspace__selection-meta' }, [selectedCount]),
    element('div', { className: 'user-workspace__selection-actions' }, [unlock, stop]),
  ])
  const helpModal = createModal()
  helpModal.element.classList.add('user-workspace__help')
  helpModal.element.dataset.screenId = 'UAM_USER_MGT'
  departmentModal.element.classList.add('user-workspace__department-modal')
  departmentModal.element.dataset.screenId = 'UAM_USER_MGT'
  const listPanel = panel('사용자 목록', [selectionBar, list, footer], { action: listHeading })
  // [설계서 ④] 총 건수·상태별 건수는 제목 오른쪽(같은 줄)에, 선택 건수·선택 작업은 다음 줄에 둔다.
  total.classList.add('user-workspace__total')
  listPanel.querySelector('h2')?.after(total)
  const page = element('div', { className: 'portal-page user-workspace' }, [...headers, feedback.node, summaries, form,
    listPanel, helpModal.element, departmentModal.element])
  container.append(page)
  const popup = createUserDetailPopup({ container: page, service, signal: activeSignal, onSaved: load })
  const disposeRequests = !preview && route?.group === 'UAM' ? mountAccountRequestAdmin({ container, request, signal: activeSignal }) : undefined
  function readFilters() { return { keyword: keyword.value.trim(), deptId: department.dataset.deptId || '', includeSubDepartments: department.dataset.deptId ? 'Y' : 'N', accountType: type.value, accountState: state.value, locked: locked.value } }
  function search() {
    const value = keyword.value.trim()
    if (value && value.length < 2) { feedback.show('검색어는 2자 이상 입력해 주세요.', true); keyword.focus(); return }
    pageNumber = 1; filters = readFilters(); void load()
  }
  function buttons() { unlock.disabled = busy || loading || !selected.size; stop.disabled = busy || loading || !selected.size; excel.disabled = busy || loading || !loadedFilters }
  async function load() {
    if (disposed || busy) return
    const current = ++version; loading = true; selected.clear(); rows = []; loadedFilters = undefined; buttons()
    list.replaceChildren(); footer.replaceChildren(); summaries.replaceChildren(); total.textContent = '사용자 목록을 조회하고 있습니다.'
    try {
      const [data, summary] = await Promise.all([service.list({ ...filters, page: pageNumber, size }), service.summary()])
      if (disposed || current !== version) return
      if (!Array.isArray(data.content) || !Number.isSafeInteger(data.totalCount)) throw new Error('사용자 목록 응답을 확인해 주세요.')
      rows = data.content; loadedFilters = { ...filters }
      summaries.replaceChildren(...[['ALL', '[전체] 등록 계정', summary.total], ['NORMAL', '[정상] 이용 중', summary.normal], ['LOCKED', '[잠금] 로그인 잠금', summary.locked], ['INACTIVE', '[중지] 중지/휴직/만료', summary.inactive]].map(([value, title, count]) => {
        const node = button(title, () => { if (busy) return; state.value = value; filters = readFilters(); pageNumber = 1; void load() })
        node.className = 'user-workspace__summary-card'
        node.replaceChildren(element('span', { className: 'user-workspace__summary-label', text: title }), element('strong', { className: 'user-workspace__summary-count', text: `${Number(count).toLocaleString('ko-KR')}명` }))
        const accessibleTitle = title
          .replace('[전체] ', '전체 ')
          .replace('[정상] ', '정상 ')
          .replace('[잠금] ', '잠금 ')
          .replace('[중지] ', '중지 ')
        node.setAttribute('aria-label', `${accessibleTitle} ${Number(count).toLocaleString('ko-KR')}명`)
        node.setAttribute('aria-pressed', String((filters.accountState || 'ALL') === value)); return node
      }))
      const updateTotal = () => {
        total.textContent = `총 ${data.totalCount.toLocaleString('ko-KR')}건 (정상 ${summary.normal.toLocaleString('ko-KR')} · 잠금 ${summary.locked.toLocaleString('ko-KR')} · 중지 ${summary.inactive.toLocaleString('ko-KR')})`
        selectedCount.textContent = `선택 ${selected.size}건`; buttons()
      }
      const table = dataGrid([
        { title: '선택', render: row => {
          const check = inputControl('checkbox', { label: `${row.loginId} 선택` })
          check.addEventListener('change', () => {
            if (check.checked) selected.add(row.userId)
            else selected.delete(row.userId)
            check.closest('tr')?.classList.toggle('is-selected', check.checked)
            updateTotal()
          }, { signal: activeSignal })
          return check
        } },
        { title: '계정유형', render: row => badge(row.employeeId ? '정직원(HR)' : '외부/협력', 'user-workspace__account-badge') },
        { title: '로그인ID', render: row => element('div', { className: 'user-workspace__identity' }, [element('strong', { text: row.loginId }), element('p', { text: row.employeeId ? row.employeeNo || '사번 미등록' : `${row.externalNo || '관리번호 미등록'} · 만료 ${row.validTo?.startsWith('9999') ? '미지정' : row.validTo || '미지정'}` })]) },
        { title: '성명', render: row => row.userNm },
        { title: '소속부서', render: row => `${row.deptNm || '미지정'}${row.concurrentCount ? ` · 겸직 ${row.concurrentCount}건` : ''}` },
        { title: '직급/직책', render: row => `${row.positionNm || row.positionCode || '-'} / ${row.dutyNm || row.dutyCode || '-'}` },
        { title: '상태', render: row => {
          const status = accountState(row)
          return badge(`${states[status]}${status === 'LOCKED' && row.passwordErrCnt ? `(${row.passwordErrCnt}회)` : ''}`, `user-workspace__status user-workspace__status--${status.toLowerCase()}`)
        } },
        { title: '최근접속', render: row => row.lastLoginAt?.replace('T', ' ').slice(0, 16) || '접속 이력 없음' },
        { title: '관리', render: row => {
          const detail = button('상세', () => { if (!busy) void popup.open(row.userId) })
          detail.setAttribute('aria-label', `${row.loginId} 상세`)
          return element('div', { className: 'user-workspace__row-actions' }, [detail])
        } },
      ], rows, { caption: '직원·외부 사용자 계정 목록' })
      table.classList.add('user-workspace__table')
      const innerTable = table.matches('table') ? table : table.querySelector('table')
      const colgroup = element('colgroup')
      ;[40, 136, 152, 88, 168, 136, 104, 168, 88].forEach((width) => {
        const col = element('col')
        col.setAttribute('width', String(width))
        colgroup.append(col)
      })
      if (innerTable) {
        innerTable.style.tableLayout = 'fixed'
        innerTable.style.width = '100%'
        innerTable.prepend(colgroup)
      }
      list.replaceChildren(table)
      renderPagination(footer, { ...data, page: pageNumber, size }, next => { pageNumber = next; void load() }, next => { size = next; pageNumber = 1; void load() }, activeSignal)
      updateTotal()
    } catch (error) { if (!disposed && current === version) { total.textContent = ''; feedback.show(error.message, true) } }
    finally { if (!disposed && current === version) { loading = false; buttons() } }
  }
  function requireReason(message = '본인 확인 후 처리 사유를 입력해 주세요.') {
    const value = window.prompt(message)?.trim()
    if (!value) feedback.show('처리 사유가 없어 작업을 시작하지 않았습니다.', true)
    return value
  }
  async function openDepartmentPicker() {
    if (busy) return
    const search = formInput('search', { id: 'user-department-search', attrs: { maxlength: '50', placeholder: '부서명 또는 부서코드', 'aria-label': '부서 검색어' } })
    const tree = element('div', { className: 'user-workspace__department-tree', attrs: { 'aria-label': '부서 트리' } })
    const status = element('p', { className: 'muted', attrs: { role: 'status' } })
    const selectAll = button('전사 전체', () => {
      department.value = '전사 전체'
      department.dataset.deptId = ''
      departmentModal.close()
      search.blur()
    })
    selectAll.className = 'button button-secondary user-workspace__department-all'
    const content = element('div', { className: 'user-workspace__department-picker' }, [
      element('form', { className: 'user-workspace__department-search' }, [search,
        element('button', { className: 'button', text: '검색', attrs: { type: 'submit' } })]),
      selectAll,
      status,
      tree,
    ])
    departmentModal.open('소속 부서 선택', content)
    search.focus()
    async function load(keyword = '') {
      status.textContent = '부서 트리를 조회하고 있습니다.'
      tree.replaceChildren()
      try {
        const nodes = await organization.getTree(keyword)
        status.textContent = '부서를 선택하면 선택 부서와 하위 부서를 함께 조회합니다.'
        const renderNodes = (items, level = 0) => items.map(node => {
          const row = element('div', { className: 'user-workspace__department-node' }, [])
          row.style.setProperty('--department-level', String(level))
          const choose = button(`${node.deptNm} (${node.deptCode || '-'})`, () => {
            department.value = node.deptNm
            department.dataset.deptId = String(node.deptId)
            departmentModal.close()
            findDepartment.focus()
          })
          choose.className = 'text-button text-button-link'
          row.append(choose)
          if (node.children?.length) row.append(...renderNodes(node.children, level + 1))
          return row
        })
        tree.replaceChildren(...(nodes.length ? renderNodes(nodes) : [element('p', { className: 'muted', text: '조회된 부서가 없습니다.' })]))
      } catch (error) {
        status.textContent = error.message
      }
    }
    content.querySelector('form').addEventListener('submit', event => {
      event.preventDefault()
      void load(search.value.trim())
    }, { signal: activeSignal })
    await load()
  }
  function openHelp() {
    const trigger = document.activeElement
    helpModal.open('도움말 · 사용자 관리', element('div', { className: 'user-workspace__help-content' }, [
      element('h3', { text: '1. 화면 설명' }),
      element('p', { text: '직원과 외부 협력사의 로그인 계정을 조회하고 등록·수정하며 잠금 해제와 사용중지를 처리합니다.' }),
      element('h3', { text: '2. 따라하기' }),
      element('ol', {}, ['상태 카드를 눌러 해당 상태만 조회합니다.', '부서·계정 유형·상태·잠금·검색어를 입력하고 조회합니다.', '목록의 상세를 눌러 계정 정보를 수정합니다.', '잠금 계정을 선택하고 잠금해제를 실행합니다.', '외부 계정은 신규에서 만료일을 입력합니다.'].map(text => element('li', { text }))),
      element('h3', { text: '3. 용어 설명' }),
      element('p', { text: '정직원(HR)은 인사DB 연동 계정이고, 외부·협력사는 관리자가 직접 발급한 계정입니다. 잠금은 로그인 실패 횟수 초과 상태이며, 사용중지는 권한 회수와 세션 차단이 함께 적용됩니다.' }),
    ]))
    helpModal.element.addEventListener('close', () => { if (trigger?.isConnected) trigger.focus() }, { once: true })
  }
  async function security(action, single) {
    if (busy || loading) return
    const targets = single ? [single] : rows.filter(row => selected.has(row.userId))
    const why = requireReason(); if (!why || !targets.length) return
    if (!window.confirm(action === 'unlock' ? `${targets.length}명 계정의 잠금을 해제하시겠습니까?` : `${targets.length}명 계정을 각각 중지하고 역할을 즉시 회수하시겠습니까? 실패한 건은 결과로 안내합니다.`)) return
    busy = true; buttons()
    try {
      let message
      if (action === 'unlock') {
        const result = await service.unlock(targets.map(row => row.userId), why)
        message = `잠금 해제 ${result.successCount}명 · 제외 ${result.skippedCount}명 · 실패 ${result.failedCount}명`
      } else {
        let success = 0, failure = 0
        for (const row of targets) {
          if (disposed) return
          try { await service.disable(row, why); success++ } catch { failure++ }
        }
        message = `계정 중지 및 역할 회수 ${success}명 · 실패 ${failure}명${failure ? ' (본인 계정·상태 변경 등은 제외됩니다. 다시 조회해 확인하세요.)' : ''}`
      }
      if (disposed) return
      busy = false; await load(); feedback.show(message)
    } catch (error) { if (!disposed) feedback.show(error.message, true) }
    finally { busy = false; if (!disposed) buttons() }
  }
  async function exportList() {
    if (busy || !loadedFilters) return
    const why = requireReason(); if (!why) return
    busy = true; buttons()
    try { const file = await service.export(loadedFilters, why); if (!disposed) downloadBlob(file.blob, file.filename) }
    catch (error) { if (!disposed) feedback.show(error.message, true) }
    finally { busy = false; if (!disposed) buttons() }
  }
  form.addEventListener('submit', event => {
    event.preventDefault()
    search()
  }, { signal: activeSignal })
  void service.options().then(() => {
    if (disposed) return
  }).catch(error => { if (!disposed) feedback.show(`부서 선택 정보를 조회하지 못했습니다. ${error.message}`, true) })
  void load()
  const dispose = () => { disposed = true; version++; popup.dispose(); if (typeof disposeRequests === 'function') disposeRequests(); lifecycle.abort() }
  signal?.addEventListener('abort', dispose, { once: true })
  return dispose
}
