/**
 * @fileName map-grp-screen.js
 * @description 권한을 조회하고 권한별 등록 사원을 관리한다.
 * @see 권한메뉴 관리 > 권한관리 (AMM_MAP_GRP)
 * @중요기능 권한 검색·추가·사용 설정, 사원 추가·회수, 변경 사유 기록
 * @dependencies ../../features/permissions/permission-service.js, ../../components/form/button.js
 *               ../../components/ui/modal.js, ../../components/widgets/download.js, ../../common/dom.js
 *               ../../components/kit/screen-kit.js, ../../components/kit/admin-kit.js, ../../common/csv.js
 * @연계API access/roles, system/users, access/roles/{id}/users
 * @history 2026.11.17 이미지 기준 권한·등록 사원 관리 화면 구현
 */
import { createPermissionService } from '../../features/permissions/permission-service.js'
import { actionButton } from '../../components/form/button.js'
import { createModal } from '../../components/ui/modal.js'
import { downloadCsv } from '../../components/widgets/download.js'
import { element } from '../../common/dom.js'
import { createFeedback, dataGrid, pageHeader, renderPagination, paginate } from '../../components/kit/screen-kit.js'
import { validateFields } from '../../components/kit/admin-kit.js'

const DEFAULT_PAGE_SIZE = 20
const ROLE_FIELDS = [
  { name: 'roleCode', label: '권한코드', required: true, max: 20, pattern: /^[A-Z][A-Z0-9_]{1,19}$/, patternMessage: '영문 대문자·숫자·밑줄 2~20자로 입력해 주세요.' },
  { name: 'roleName', label: '권한명', required: true, max: 100 },
  { name: 'description', label: '비고', type: 'textarea', max: 500 },
]

/**
 * @description 현재 조회·선택 조건의 데이터를 CSV로 만들어 다운로드한다.
 * @사용처 같은 파일의 exportRoles(), exportMembers().
 */
function exportCsv(headers, rows, filename) {
  downloadCsv(headers, rows, filename)
}

/**
 * @name mount
 * @param {Object} context - 라우터 컨테이너·요청 함수·신호·라우트 정보
 * @returns {Function} 화면 종료 시 사용하는 정리 함수
 */
export function mount(context) {
  const { signal, route } = context
  const service = createPermissionService(context)
  const modal = createModal()
  const feedback = createFeedback()
  const roleUseChanges = new Map()
  const newRoles = []
  const pendingAdds = new Map()
  const pendingRemoves = new Set()
  const selectedMemberIds = new Set()
  let roles = []
  let selectedRoleId = null
  let members = []
  let roleFilterField = 'roleName'
  let roleKeyword = ''
  let useFilter = ''
  let memberPage = 1
  let memberPageSize = DEFAULT_PAGE_SIZE
  let loading = false
  let disposed = false
  let memberGeneration = 0

  const nameField = element('select', { className: 'form-control', attrs: { 'aria-label': '권한 검색 항목' } }, [
    element('option', { text: '권한명', attrs: { value: 'roleName' } }),
    element('option', { text: '권한코드', attrs: { value: 'roleCode' } }),
  ])
  const keywordField = element('input', { className: 'form-control', attrs: { type: 'search', maxlength: '100', placeholder: '검색어', 'aria-label': '권한 검색어' } })
  const searchForm = element('form', { className: 'detail-form-grid search-grid', attrs: { 'aria-label': '권한 검색' } })
  const roleCount = element('span', { className: 'muted', attrs: { 'aria-live': 'polite' } })
  const roleList = element('div')
  const memberCount = element('span', { className: 'muted', attrs: { 'aria-live': 'polite' } })
  const memberList = element('div')
  const memberFooter = element('div', { className: 'list-footer' })
  const reasonField = element('textarea', {
    className: 'form-control',
    attrs: { rows: '2', maxlength: '500', 'aria-label': '권한 변경 사유', placeholder: '사원 권한 변경 사유를 입력해 주세요.' },
  })
  const saveButton = actionButton('저장', () => void saveChanges(), { signal, className: 'button' })
  const addMemberButton = actionButton('추가', () => void openMemberPicker(), { signal, className: 'button button-secondary' })
  const revokeMemberButton = actionButton('회수', revokeSelectedMembers, { signal, className: 'button button-secondary' })

  /**
   * @description 권한 목록의 사용 여부 검색용 라디오 컨트롤과 레이블을 만든다.
   * @사용처 같은 파일의 mount().
   */
  const radioFilter = (value, label, checked = false) => {
    const control = element('input', { attrs: { type: 'radio', name: 'permission-use-filter', value } })
    control.checked = checked
    return element('label', { className: 'form-field-inline' }, [control, element('span', { text: label })])
  }
  const roleTools = element('div', { className: 'toolbar-group' }, [
    actionButton('추가', openRoleEditor, { signal, className: 'button button-secondary' }),
    actionButton('취소', cancelRoleChanges, { signal, className: 'button button-secondary' }),
    actionButton('엑셀다운로드', exportRoles, { signal, className: 'button button-secondary' }),
  ])
  const memberTools = element('div', { className: 'toolbar-group' }, [
    addMemberButton,
    revokeMemberButton,
    actionButton('취소', cancelMemberChanges, { signal, className: 'button button-secondary' }),
    actionButton('엑셀다운로드', exportMembers, { signal, className: 'button button-secondary' }),
  ])

  searchForm.append(
    element('div', { className: 'form-field' }, [element('span', { className: 'form-field-label', text: '검색항목' }), nameField]),
    element('div', { className: 'form-field' }, [element('span', { className: 'form-field-label', text: '권한명' }), keywordField]),
    element('div', { className: 'form-field', attrs: { role: 'radiogroup', 'aria-label': '사용여부' } }, [
      element('span', { className: 'form-field-label', text: '사용여부' }),
      element('div', { className: 'form-radio-list' }, [
        radioFilter('', '전체', true), radioFilter('Y', '사용'), radioFilter('N', '미사용'),
      ]),
    ]),
    element('div', { className: 'search-actions' }, [element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } })]),
  )

  const root = element('div', { className: 'portal-page permission-admin-page' }, [
    ...pageHeader(route, '권한과 권한별 등록 사원을 관리합니다.', context.preview),
    feedback.node,
    element('section', { className: 'search-box' }, [
      element('h2', { className: 'section-title', text: '검색항목' }),
      searchForm,
    ]),
    element('section', { className: 'panel' }, [
      element('div', { className: 'panel-heading' }, [element('h2', { text: '권한' }), roleCount, roleTools]),
      roleList,
    ]),
    element('section', { className: 'panel' }, [
      element('div', { className: 'panel-heading' }, [element('h2', { text: '권한별 등록사원' }), memberCount, memberTools]),
      memberList,
      memberFooter,
      element('div', { className: 'detail-form-grid permission-reason' }, [
        element('label', { className: 'form-field grid-full' }, [
          element('span', { className: 'form-field-label', text: '변경 사유' }),
          reasonField,
        ]),
      ]),
      element('div', { className: 'modal-actions' }, [saveButton]),
    ]),
    modal.element,
  ])
  context.container.append(root)

  /**
   * @description 사원 연결 목록에 저장 대기 변경이 있는지 검사한다.
   * @사용처 같은 파일의 updateButtons(), selectRole(), saveChanges().
   */
  const dirtyMembers = () => pendingAdds.size > 0 || pendingRemoves.size > 0
  /**
   * @description 권한 목록에 저장하지 않은 변경이 있는지 판정한다.
   * @사용처 같은 파일의 updateButtons(), 이벤트·목록 콜백.
   */
  const dirtyRoles = () => roleUseChanges.size > 0 || newRoles.length > 0
  /**
   * @description 현재 선택 식별자에 해당하는 권한 항목을 찾는다.
   * @사용처 같은 파일의 updateButtons().
   */
  const activeRole = () => roles.find((role) => String(role.id) === String(selectedRoleId))
  /**
   * @description 저장 대기 변경값이 있으면 우선하고 없으면 원래 사용 여부를 반환한다.
   * @사용처 같은 파일의 updateButtons(), 이벤트·목록 콜백.
   */
  const useYnOf = (role) => roleUseChanges.get(String(role.id)) ?? role.useYn

  /**
   * @description 조회·편집·선택 상태에 맞춰 작업 버튼의 활성 여부를 갱신한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, renderRoles(), renderMembers().
   */
  function updateButtons() {
    const selected = activeRole()
    addMemberButton.disabled = loading || !selected || useYnOf(selected) !== 'Y'
    revokeMemberButton.disabled = loading || selectedMemberIds.size === 0
    saveButton.disabled = loading || (!dirtyRoles() && !dirtyMembers())
    root.setAttribute('aria-busy', String(loading))
  }

  /**
   * @description 권한 목록과 선택·편집 상태를 표시한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, selectRole(), loadRoles().
   */
  function renderRoles() {
    const visibleRoles = [
      ...roles,
      ...newRoles,
    ].filter((role) => (!useFilter || (roleUseChanges.get(String(role.id)) ?? role.useYn) === useFilter))
    roleCount.textContent = `총 ${visibleRoles.length}건`
    roleList.replaceChildren(dataGrid([
      {
        title: '상태',
        /**
         * @description 「상태」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderRoles() 내부 dataGrid()의 render 옵션.
         */
        render: (role) => {
          const control = element('input', { attrs: { type: 'checkbox', 'aria-label': `권한 ${role.roleName} 선택` } })
          control.checked = String(role.id) === String(selectedRoleId)
          control.addEventListener('change', () => {
            if (String(role.id).startsWith('draft-')) {
              control.checked = false
              feedback.show('신규 권한을 저장한 뒤 사원을 등록할 수 있습니다.', true)
              return
            }
            void selectRole(control.checked ? role.id : null)
          }, { signal })
          return control
        },
      },
      { title: '권한코드', /**
         * @description 「권한코드」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderRoles() 내부 dataGrid()의 render 옵션.
         */
        
         render: (role) => role.roleCode },
      { title: '권한명', /**
         * @description 「권한명」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderRoles() 내부 dataGrid()의 render 옵션.
         */
        
         render: (role) => role.roleName },
      {
        title: '사용여부',
        /**
         * @description 「사용여부」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderRoles() 내부 dataGrid()의 render 옵션.
         */
        render: (role) => {
          const control = element('input', { attrs: { type: 'checkbox', 'aria-label': `${role.roleName} 사용여부` } })
          control.checked = (roleUseChanges.get(String(role.id)) ?? role.useYn) === 'Y'
          control.disabled = String(role.id).startsWith('draft-') || role.builtin === 'Y'
          control.addEventListener('change', () => {
            roleUseChanges.set(String(role.id), control.checked ? 'Y' : 'N')
            renderRoles()
            updateButtons()
          }, { signal })
          return control
        },
      },
      { title: '비고', /**
         * @description 「비고」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderRoles() 내부 dataGrid()의 render 옵션.
         */
        
         render: (role) => role.description || '-' },
    ], visibleRoles, {
      emptyText: '조회된 권한이 없습니다.',
      /**
       * @description 목록의 선택 상태를 연결할 행 식별자를 반환한다.
       * @사용처 renderRoles() 내부 dataGrid()의 rowKey 옵션.
       */
      rowKey: (role) => String(role.id),
      selectedKey: selectedRoleId === null ? undefined : String(selectedRoleId),
    }))
    updateButtons()
  }

  /**
   * @description 추가·회수 대기 변경을 반영해 현재 표시할 연결 사원 목록을 만든다.
   * @사용처 같은 파일의 renderMembers(), exportMembers().
   */
  function visibleMembers() {
    return [
      ...members.filter((user) => !pendingRemoves.has(user.userId)),
      ...[...pendingAdds.values()].filter((user) => !members.some((item) => item.userId === user.userId)),
    ]
  }

  /**
   * @description 그룹 또는 권한에 연결된 구성원 목록을 표시한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, loadMembers(), selectRole().
   */
  function renderMembers() {
    const visible = visibleMembers()
    const pageInfo = paginate(visible, memberPage, memberPageSize)
    memberPage = pageInfo.page
    memberCount.textContent = `총 ${visible.length}건`
    memberList.replaceChildren(dataGrid([
      {
        title: '상태',
        /**
         * @description 「상태」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderMembers() 내부 dataGrid()의 render 옵션.
         */
        render: (user) => {
          const control = element('input', { attrs: { type: 'checkbox', 'aria-label': `권한 사원 ${user.employeeCode} 선택` } })
          control.checked = selectedMemberIds.has(user.userId)
          control.addEventListener('change', () => {
            if (control.checked) selectedMemberIds.add(user.userId)
            else selectedMemberIds.delete(user.userId)
            updateButtons()
          }, { signal })
          return control
        },
      },
      { title: '사원코드', /**
         * @description 「사원코드」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderMembers() 내부 dataGrid()의 render 옵션.
         */
        
         render: (user) => user.employeeCode },
      { title: '사원명', /**
         * @description 「사원명」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderMembers() 내부 dataGrid()의 render 옵션.
         */
        
         render: (user) => user.employeeName },
      { title: '조직', /**
         * @description 「조직」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderMembers() 내부 dataGrid()의 render 옵션.
         */
        
         render: (user) => user.department || '-' },
      { title: '담당업무', /**
         * @description 「담당업무」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderMembers() 내부 dataGrid()의 render 옵션.
         */
        
         render: (user) => user.duty || '-' },
    ], pageInfo.items, { emptyText: '등록된 사원이 없습니다.' }))
    renderPagination(memberFooter, { ...pageInfo, size: memberPageSize }, (page) => {
      memberPage = page
      renderMembers()
    }, (size) => {
      memberPageSize = size
      memberPage = 1
      renderMembers()
    }, signal, { className: 'pagination-footer list-footer', ariaLabel: '권한 사원 페이지' })
    updateButtons()
  }

  /**
   * @description 선택 권한의 연결 사원을 조회하고 최신 요청의 결과만 반영한다.
   * @사용처 같은 파일의 selectRole(), loadRoles().
   */
  async function loadMembers(roleId) {
    const ticket = ++memberGeneration
    loading = true
    updateButtons()
    try {
      const result = await service.assignedUsers(roleId)
      if (disposed || ticket !== memberGeneration) return
      members = result.content
      selectedMemberIds.clear()
      memberPage = 1
      renderMembers()
      feedback.show('')
    } catch (error) {
      if (!disposed && ticket === memberGeneration) {
        members = []
        renderMembers()
        feedback.show(error.message, true)
      }
    } finally {
      if (!disposed && ticket === memberGeneration) { loading = false; updateButtons() }
    }
  }

  /**
   * @description 미저장 변경을 확인한 뒤 선택 권한과 연결 사원·상세를 갱신한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  async function selectRole(roleId) {
    if (dirtyMembers()) {
      feedback.show('사원 변경사항을 저장하거나 취소한 뒤 권한을 선택해 주세요.', true)
      renderRoles()
      return
    }
    selectedRoleId = roleId === null ? null : String(roleId)
    renderRoles()
    if (selectedRoleId === null) {
      members = []
      renderMembers()
      return
    }
    await loadMembers(roleId)
  }

  /**
   * @description 검색 조건으로 권한그룹 목록을 조회하고 선택·작업 상태를 갱신한다.
   * @사용처 같은 파일의 saveChanges(), 이벤트·목록 콜백, mount().
   */
  async function loadRoles() {
    loading = true
    updateButtons()
    try {
      roles = await service.roles.list({
        [roleFilterField]: roleKeyword,
        useYn: '',
      })
      if (disposed) return
      if (!roles.some((role) => String(role.id) === String(selectedRoleId))) {
        selectedRoleId = roles[0]?.id ?? null
      }
      renderRoles()
      if (selectedRoleId !== null) await loadMembers(selectedRoleId)
      else { members = []; renderMembers() }
    } catch (error) {
      if (!disposed) {
        roles = []
        renderRoles()
        feedback.show(error.message, true)
      }
    } finally {
      if (!disposed) { loading = false; updateButtons() }
    }
  }

  /**
   * @description 저장 대기 중인 권한 추가·사용 여부 변경을 버리고 목록을 갱신한다.
   * @사용처 같은 파일의 mount()에서 참조.
   */
  function cancelRoleChanges() {
    roleUseChanges.clear()
    newRoles.splice(0)
    renderRoles()
    feedback.show('권한 목록의 미저장 변경을 취소했습니다.')
  }

  /**
   * @description 구성원 추가·회수 대기값과 선택 상태를 초기화한다.
   * @사용처 같은 파일의 mount()에서 참조.
   */
  function cancelMemberChanges() {
    pendingAdds.clear()
    pendingRemoves.clear()
    selectedMemberIds.clear()
    renderMembers()
    feedback.show('사원 목록의 미저장 변경을 취소했습니다.')
  }

  /**
   * @description 현재 권한 목록과 사용 여부를 CSV 파일로 내려받는다.
   * @사용처 같은 파일의 mount()에서 참조.
   */
  function exportRoles() {
    exportCsv(['권한코드', '권한명', '사용여부', '비고'], [
      ...roles.map((role) => [role.roleCode, role.roleName, useYnOf(role) === 'Y' ? '사용' : '미사용', role.description]),
      ...newRoles.map((role) => [role.roleCode, role.roleName, role.useYn === 'Y' ? '사용' : '미사용', role.description]),
    ], 'permissions.csv')
  }

  /**
   * @description 현재 표시하는 연결 사원 목록을 CSV 파일로 내려받는다.
   * @사용처 같은 파일의 mount()에서 참조.
   */
  function exportMembers() {
    exportCsv(['사원코드', '사원명', '조직', '담당업무'], visibleMembers().map((user) => [
      user.employeeCode, user.employeeName, user.department, user.duty,
    ]), 'permission-members.csv')
  }

  /**
   * @description 신규 권한 입력 폼을 열고 저장 대기 목록에 반영할 값을 수집한다.
   * @사용처 같은 파일의 mount()에서 참조.
   */
  function openRoleEditor() {
    const controls = ROLE_FIELDS.map((field, index) => {
      const control = element(field.type === 'textarea' ? 'textarea' : 'input', {
        className: 'form-control',
        attrs: {
          id: `permission-role-field-${index}`,
          ...(field.type === 'textarea' ? { rows: '3' } : { type: 'text' }),
          maxlength: String(field.max),
          'aria-label': field.label,
        },
      })
      return { field, control }
    })
    const useYn = element('select', { className: 'form-control', attrs: { 'aria-label': '사용여부' } }, [
      element('option', { text: '사용', attrs: { value: 'Y' } }),
      element('option', { text: '미사용', attrs: { value: 'N' } }),
    ])
    const form = element('form', { className: 'modal-form', attrs: { novalidate: '' } }, [
      element('div', { className: 'detail-form-grid' }, [
        ...controls.map(({ field, control }) => element('label', { className: `form-field${field.type === 'textarea' ? ' grid-full' : ''}` }, [
          element('span', { className: 'form-field-label', text: field.label }), control,
        ])),
        element('label', { className: 'form-field' }, [element('span', { className: 'form-field-label', text: '사용여부' }), useYn]),
      ]),
      element('div', { className: 'modal-actions' }, [
        actionButton('취소', () => modal.close(), { signal, className: 'button button-secondary' }),
        element('button', { className: 'button', text: '추가', attrs: { type: 'submit' } }),
      ]),
    ])
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      const input = Object.fromEntries(controls.map(({ field, control }) => [field.name, control.value.trim()]))
      input.useYn = useYn.value
      try {
        validateFields([...ROLE_FIELDS, { name: 'useYn', label: '사용여부', required: true, options: [{ value: 'Y' }, { value: 'N' }] }], input)
        if ([...roles, ...newRoles].some((role) => role.roleCode.toLowerCase() === input.roleCode.toLowerCase())) {
          throw new Error('이미 등록된 권한코드입니다.')
        }
        newRoles.push({ ...input, id: `draft-${Date.now()}`, builtin: 'N' })
        modal.close()
        renderRoles()
        feedback.show('신규 권한을 추가했습니다. 저장을 눌러 반영해 주세요.')
      } catch (error) {
        feedback.show(error.message, true)
      }
    }, { signal })
    modal.open('권한 추가', form)
  }

  /**
   * @description 연결할 사원을 검색·선택하는 팝업을 연다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  async function openMemberPicker() {
    const search = element('input', { className: 'form-control', attrs: { type: 'search', maxlength: '50', placeholder: '사원코드 또는 사원명', 'aria-label': '사원 검색어' } })
    const resultBox = element('div')
    const feedbackBox = element('p', { className: 'feedback', attrs: { role: 'status', 'aria-live': 'polite' } })
    const selection = new Map()
    let page = 1
    let pageSize = DEFAULT_PAGE_SIZE
    let totalPages = 1
    const form = element('form', { className: 'detail-form-grid search-grid', attrs: { 'aria-label': '사원 검색' } }, [
      element('label', { className: 'form-field' }, [element('span', { className: 'form-field-label', text: '사원 검색' }), search]),
      element('button', { className: 'button button-secondary', text: '조회', attrs: { type: 'submit' } }),
    ])
    const content = element('div', {}, [form, feedbackBox, resultBox])

    /**
     * @description 팝업 검색 조건과 페이지에 맞는 사원 후보를 조회한다.
     * @사용처 같은 파일의 이벤트·목록 콜백, openMemberPicker().
     */
    async function searchCandidates(nextPage = 1) {
      page = nextPage
      feedbackBox.textContent = '사원 목록을 조회하고 있습니다.'
      try {
        const result = await service.candidates(search.value.trim(), page, pageSize)
        page = result.page || page
        totalPages = Math.max(1, result.totalPages)
        const assignedIds = new Set([...members.map((user) => user.userId), ...pendingAdds.keys()])
        const candidates = result.content.filter((user) => !assignedIds.has(user.userId) || pendingRemoves.has(user.userId))
        resultBox.replaceChildren(dataGrid([
          {
            title: '선택',
            /**
             * @description 「선택」 열의 표시값 또는 DOM 요소를 만든다.
             * @사용처 searchCandidates() 내부 dataGrid()의 render 옵션.
             */
            render: (user) => {
              const control = element('input', { attrs: { type: 'checkbox', 'aria-label': `사원 ${user.employeeCode} 추가 선택` } })
              control.checked = selection.has(user.userId)
              control.addEventListener('change', () => {
                if (control.checked) selection.set(user.userId, user)
                else selection.delete(user.userId)
              }, { signal })
              return control
            },
          },
          { title: '사원코드', /**
             * @description 「사원코드」 열의 표시값 또는 DOM 요소를 만든다.
             * @사용처 searchCandidates() 내부 dataGrid()의 render 옵션.
             */
            
             render: (user) => user.employeeCode },
          { title: '사원명', /**
             * @description 「사원명」 열의 표시값 또는 DOM 요소를 만든다.
             * @사용처 searchCandidates() 내부 dataGrid()의 render 옵션.
             */
            
             render: (user) => user.employeeName },
          { title: '조직', /**
             * @description 「조직」 열의 표시값 또는 DOM 요소를 만든다.
             * @사용처 searchCandidates() 내부 dataGrid()의 render 옵션.
             */
            
             render: (user) => user.department || '-' },
          { title: '담당업무', /**
             * @description 「담당업무」 열의 표시값 또는 DOM 요소를 만든다.
             * @사용처 searchCandidates() 내부 dataGrid()의 render 옵션.
             */
            
             render: (user) => user.duty || '-' },
        ], candidates, { emptyText: '추가할 사원이 없습니다.' }))
        const navigation = element('div')
        renderPagination(navigation, { page, totalPages, size: pageSize }, (target) => {
          void searchCandidates(target)
        }, (size) => {
          pageSize = size
          void searchCandidates(1)
        }, signal, { className: 'pagination-footer list-footer', ariaLabel: '권한그룹 구성원 후보 페이지' })
        resultBox.append(navigation)
        feedbackBox.textContent = `${result.totalCount}건 조회`
      } catch (error) {
        resultBox.replaceChildren()
        feedbackBox.textContent = error.message
        feedbackBox.classList.add('is-error')
      }
    }

    form.addEventListener('submit', (event) => { event.preventDefault(); void searchCandidates(1) }, { signal })
    const apply = actionButton('추가', () => {
      selection.forEach((user, userId) => {
        if (pendingRemoves.has(userId)) pendingRemoves.delete(userId)
        else pendingAdds.set(userId, user)
      })
      selectedMemberIds.clear()
      memberPage = 1
      modal.close()
      renderMembers()
      feedback.show(`${selection.size}명을 추가 대기 목록에 담았습니다. 저장 후 반영됩니다.`)
    }, { signal, className: 'button' })
    content.append(element('div', { className: 'modal-actions' }, [
      actionButton('닫기', () => modal.close(), { signal, className: 'button button-secondary' }),
      apply,
    ]))
    modal.open('권한 사원 추가', content)
    await searchCandidates()
  }

  /**
   * @description 선택 사원을 추가 대기에서 제외하거나 회수 대기로 표시한다.
   * @사용처 같은 파일의 mount()에서 참조.
   */
  function revokeSelectedMembers() {
    if (!selectedMemberIds.size) return
    for (const userId of selectedMemberIds) {
      if (pendingAdds.has(userId)) pendingAdds.delete(userId)
      else pendingRemoves.add(userId)
    }
    selectedMemberIds.clear()
    renderMembers()
    feedback.show('선택 사원을 회수 대기 목록에 담았습니다. 저장 후 반영됩니다.')
  }

  /**
   * @description 저장 대기 변경을 검증해 저장하고 관련 목록과 기준 상태를 갱신한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  async function saveChanges() {
    if (loading) return
    if (dirtyMembers() && !reasonField.value.trim()) {
      feedback.show('사원 권한 변경 사유를 입력해 주세요.', true)
      reasonField.focus()
      return
    }
    loading = true
    updateButtons()
    let phase = '권한 정보'
    try {
      for (const [id, useYn] of [...roleUseChanges]) {
        const role = roles.find((item) => String(item.id) === id)
        if (role) await service.roles.save(role.id, { ...role, useYn })
        roleUseChanges.delete(id)
      }
      for (const role of [...newRoles]) {
        await service.roles.save(null, role)
        newRoles.splice(newRoles.indexOf(role), 1)
      }
      phase = '사원 권한'
      if (dirtyMembers()) {
        if (selectedRoleId === null || String(selectedRoleId).startsWith('draft-')) {
          throw new Error('저장된 권한을 선택해 주세요.')
        }
        await service.saveMembership(selectedRoleId, {
          addUserIds: [...pendingAdds.keys()],
          removeUserIds: [...pendingRemoves],
          requestReason: reasonField.value.trim(),
        })
        pendingAdds.clear()
        pendingRemoves.clear()
        selectedMemberIds.clear()
        reasonField.value = ''
      }
      await loadRoles()
      feedback.show('권한 변경사항을 저장했습니다.')
    } catch (error) {
      feedback.show(`${phase} 저장 중 오류가 발생했습니다. ${error.message}`, true)
      await loadRoles()
    } finally {
      if (!disposed) { loading = false; updateButtons() }
    }
  }

  searchForm.addEventListener('submit', (event) => {
    event.preventDefault()
    if (dirtyMembers() || dirtyRoles()) {
      feedback.show('미저장 변경을 저장하거나 취소한 뒤 조회해 주세요.', true)
      return
    }
    roleFilterField = nameField.value
    roleKeyword = keywordField.value.trim()
    useFilter = searchForm.querySelector('input[type="radio"]:checked')?.value || ''
    void loadRoles()
  }, { signal })
  for (const radio of searchForm.querySelectorAll('input[type="radio"]')) {
    radio.addEventListener('change', () => {
      if (radio.checked) { useFilter = radio.value; renderRoles() }
    }, { signal })
  }
  void loadRoles()
  return () => {
    disposed = true
    memberGeneration += 1
    if (modal.element.open) modal.close()
  }
}

/*
 * [코드 리뷰]
 * - 데이터 흐름: 권한 검색 → 역할 선택 → 등록 사원 조회 → 추가·회수 대기 → 변경 사유와 함께 저장.
 * - 재사용 공통 모듈: 권한 저장소, 사용자 API, DOM·모달·표·페이징·CSV 다운로드.
 * - 권한 변경은 서버에서 관리자·사용자·권한그룹을 다시 검증하고 사용자별 이력을 한 트랜잭션으로 기록한다.
 * [초보자 핵심 개념]
 * 1) 화면의 대기 목록은 저장 전 변경분을 분리해 취소할 수 있게 한다.
 * 2) 권한 변경 사유와 이력은 나중에 누가 왜 권한을 바꿨는지 확인하는 근거다.
 */
