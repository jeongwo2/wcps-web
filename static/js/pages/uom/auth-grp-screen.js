/**
 * @fileName auth-grp-screen.js
 * @description 권한그룹과 메뉴별 기능·데이터 범위를 편집한다.
 * @see 조직 관리 > 권한그룹 관리 (UOM_AUTH_GRP)
 * @중요기능 그룹 조회·저장, 메뉴 권한 편집과 일괄 저장
 * @dependencies ../../common/dom.js, ../../components/form/button.js, ../../components/form/form-field.js
 *               ../../components/kit/screen-kit.js, ../../features/permissions/auth-grp-service.js
 * @연계API access/roles 하위 API (서비스를 통해 호출)
 * @history 2026.11.14 권한 편집과 비동기 흐름 주석 정리
 */
import { element } from '../../common/dom.js'
import { button as uiButton } from '../../components/form/button.js'
import { inputControl as input, wrappedFormField } from '../../components/form/form-field.js'
import { applyFeedback, renderPagination } from '../../components/kit/screen-kit.js'
import { createRoleService } from '../../features/permissions/auth-grp-service.js'

// 메뉴별 조회·등록·수정·삭제·다운로드 허용 여부를 Y/N으로 관리한다.
const permissionFields = [
  ['inquireYn', '조회'],
  ['createYn', '등록'],
  ['updateYn', '수정'],
  ['deleteYn', '삭제'],
  ['exportYn', '다운로드'],
]

// 데이터 접근 범위: 전체, 부서, 본인.
const scopeOptions = [
  ['ALL', '전체 데이터 (ALL)'],
  ['DEPT', '부서 데이터 (DEPT)'],
  ['SELF', '본인 데이터 (SELF)'],
]

/**
 * @description 화면의 공통 버튼 스타일과 수명에 맞는 동작을 연결한 버튼을 만든다.
 * @사용처 같은 파일의 mount(), addTab().
 */
function button(text, className, attrs = {}) {
  return uiButton(text, {
    className: `button ${className || ''}`.trim(),
    attrs,
  })
}

/**
 * @description 레이블과 입력 컨트롤을 화면의 폼 필드 구조로 묶는다.
 * @사용처 같은 파일의 mount().
 */
function field(labelText, control, className = '') {
  return wrappedFormField(labelText, control, {
    className: `form-field${control.required ? ' is-required' : ''} ${className}`.trim(),
  })
}

/**
 * @description 메뉴 목록을 부모별로 연결하고 계층 표시 순서를 만든다.
 * @사용처 같은 파일의 renderPermissionState(), renderMenuRows().
 */
function buildMenuTree(menus) {
  const byId = new Map(menus.map((menu) => [String(menu.menuId), { ...menu, children: [] }]))
  const roots = []
  for (const menu of byId.values()) {
    const parent =
      menu.parentMenuId === null || menu.parentMenuId === undefined
        ? null
        : byId.get(String(menu.parentMenuId))
    if (parent && parent !== menu) parent.children.push(menu)
    else roots.push(menu)
  }
  const visited = new Set()
  const rows = []
  /**
   * @description 메뉴와 하위 메뉴를 순회해 계층·순서가 있는 표시 목록에 추가한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  const append = (menu, depth, order) => {
    if (visited.has(String(menu.menuId))) return
    visited.add(String(menu.menuId))
    rows.push({ menu, depth, order: order.join('.') })
    menu.children.forEach((child, index) => append(child, depth + 1, [...order, index + 1]))
  }
  roots.forEach((root, index) => append(root, 0, [index + 1]))
  byId.forEach((menu, index) => append(menu, 0, [roots.length + index + 1]))
  return rows
}

/**
 * @name mount
 * @param {Object} options - 화면 컨테이너, 요청 함수, 미리보기 및 취소 신호
 * @returns {Function} 화면 종료 시 사용하는 정리 함수
 */
export function mount({ container, request, preview, signal }) {
  const service = createRoleService({ request, preview })
  // AbortController로 화면이 재생성될 때 기존 이벤트 연결을 한 번에 해제한다.
  const events = new AbortController()
  let roles = []
  let selectedRoleId = null
  let menuPermissions = []
  let detailGeneration = 0
  let saving = false
  let currentPage = 1
  let rolePageSize = 20
  let permissionsDirty = false
  let activeTab = 'basic'

  const refreshButton = button('새로고침', 'button-secondary')
  const addRoleButton = button('＋ 권한그룹 등록', 'button-primary', {
    'data-action': 'add-role',
  })
  const heading = element('div', { className: 'management-heading' }, [
    element('div', {}, [
      element('h1', { className: 'page-title-visually-hidden', text: '권한그룹 관리', attrs: { tabindex: '-1' } }),
      element('p', {
        className: 'page-description',
        text: '역할별 메뉴·기능 권한과 데이터 조회 범위를 설정합니다.',
      }),
    ]),
    element('div', { className: 'role-heading-actions' }, [addRoleButton, refreshButton]),
  ])
  const feedback = element('p', {
    className: 'feedback feedback-banner role-feedback',
    attrs: { role: 'status', 'aria-live': 'polite' },
  })
  const previewNotice = preview
    ? element('p', {
        className: 'notice',
        text: '미리보기 데이터입니다. 변경 내용은 현재 화면에서만 유지됩니다.',
      })
    : null

  const masterPanel = element('section', {
    className: 'panel',
    attrs: { 'aria-labelledby': 'role-list-heading' },
  })
  const detailPanel = element('section', {
    className: 'panel',
    attrs: { 'aria-labelledby': 'role-detail-heading' },
  })

  const masterHeading = element('div', { className: 'panel-heading' }, [
    element('h2', { text: '권한그룹 목록', attrs: { id: 'role-list-heading' } }),
    element('span', { className: 'muted role-count', attrs: { 'aria-live': 'polite' } }),
  ])
  const searchForm = element('form', {
    className: 'search-grid role-search-grid',
    attrs: { role: 'search', 'aria-label': '권한그룹 검색' },
  })
  const systemFilter = element('select', {
    className: 'form-control',
    attrs: { id: 'role-system-filter', 'aria-label': '대상 시스템', disabled: '' },
  })
  systemFilter.append(element('option', { text: 'WCP 웹 공통관리 플랫폼', attrs: { value: 'WCP' } }))
  const searchInput = input('search', {
    id: 'role-keyword',
    label: '권한그룹명 또는 코드 검색',
    className: 'form-control',
    attrs: { placeholder: '권한그룹명/코드', maxlength: '100' },
  })
  const searchButton = button('검색', 'button-secondary', { type: 'submit' })
  const useFilter = element('select', {
    className: 'form-control',
    attrs: { id: 'role-use-filter', 'aria-label': '사용 여부 검색 조건' },
  })
  ;[
    ['', '전체'],
    ['Y', '사용 (Y)'],
    ['N', '미사용 (N)'],
  ].forEach(([value, text]) => useFilter.append(element('option', { text, attrs: { value } })))
  const resetSearchButton = button('초기화', 'button-secondary', { type: 'reset' })
  searchForm.append(
    field('대상 시스템', systemFilter),
    field('권한그룹명/코드', searchInput),
    field('사용 여부', useFilter),
    element('div', { className: 'search-actions' }, [resetSearchButton, searchButton]),
  )
  const searchBox = element('section', { className: 'search-box' }, [
    element('h2', { className: 'section-title', text: '검색 조건' }),
    searchForm,
  ])

  const groupTableScroll = element('div', { className: 'table-scroll table-frame' })
  const groupTable = element('table', { className: 'simple-table compact-table role-group-table' })
  const groupHead = element('thead')
  const groupHeader = element('tr')
  ;['선택', '그룹코드', '그룹명', '상태'].forEach((title) =>
    groupHeader.append(element('th', { text: title, attrs: { scope: 'col' } })),
  )
  groupHead.append(groupHeader)
  const groupBody = element('tbody')
  groupTable.append(groupHead, groupBody)
  groupTableScroll.append(groupTable)
  const listFooter = element('div', { className: 'list-footer' })
  const listSummary = element('span', { className: 'muted', attrs: { 'aria-live': 'polite' } })
  const listPagination = element('div')
  listFooter.append(listSummary, listPagination)

  const groupForm = element('form', {
    className: 'detail-form-grid bordered-form',
    attrs: { novalidate: '' },
  })
  const formHeading = element('h3', { text: '권한그룹 기본정보' })
  const roleCodeInput = input('text', {
    id: 'role-code',
    label: '권한그룹 코드',
    className: 'form-control',
    attrs: { required: '', maxlength: '20', autocomplete: 'off' },
  })
  const roleNameInput = input('text', {
    id: 'role-name',
    label: '권한그룹명',
    className: 'form-control',
    attrs: { required: '', maxlength: '100' },
  })
  const roleDescriptionInput = element('textarea', {
    className: 'form-control',
    attrs: { id: 'role-description', 'aria-label': '설명', maxlength: '500', rows: '2' },
  })
  const useField = element('fieldset', { className: 'form-radio-field' })
  useField.append(element('legend', { text: '사용 여부' }))
  const useYes = input('radio', {
    id: 'role-use-yes',
    label: '사용',
    attrs: { name: 'role-use-yn', value: 'Y', checked: 'checked' },
  })
  const useNo = input('radio', {
    id: 'role-use-no',
    label: '미사용',
    attrs: { name: 'role-use-yn', value: 'N' },
  })
  useField.append(
    element('label', { className: 'form-radio' }, [useYes, element('span', { text: '사용' })]),
    element('label', { className: 'form-radio' }, [useNo, element('span', { text: '미사용' })]),
  )
  const roleSaveButton = button('그룹 저장', 'button-primary', {
    type: 'submit',
    'data-action': 'save-role',
  })
  groupForm.append(
    formHeading,
    field('코드', roleCodeInput),
    field('그룹명', roleNameInput),
    field('설명', roleDescriptionInput, 'grid-full'),
    useField,
    element('div', { className: 'form-actions-end' }, [roleSaveButton]),
  )

  masterPanel.append(masterHeading, groupTableScroll, listFooter)

  const detailHeading = element('div', { className: 'panel-heading' }, [
    element('h2', { text: '권한그룹 상세', attrs: { id: 'role-detail-heading' } }),
  ])
  const selectedSummary = element('div', {
    className: 'selected-summary group-summary',
    attrs: { 'aria-live': 'polite' },
  })
  const scopeSelect = element('select', {
    className: 'form-control inline-control',
    attrs: { id: 'role-data-scope', 'aria-label': '데이터 접근범위', disabled: '' },
  })
  scopeOptions.forEach(([value, text]) => {
    scopeSelect.append(element('option', { text, attrs: { value } }))
  })
  const scopeField = field('데이터 접근 범위', scopeSelect, 'inline-field')
  const detailToolbar = element('div', { className: 'toolbar' })
  const dirtyIndicator = element('span', {
    className: 'change-status',
    text: '변경사항 없음',
    attrs: { 'aria-live': 'polite' },
  })
  const selectAll = input('checkbox', {
    id: 'role-all-permissions',
    label: '전체 메뉴 권한 선택',
    attrs: { disabled: '' },
  })
  const savePermissionsButton = button('권한 일괄 저장', 'button-primary', {
    'data-action': 'save-permissions',
    disabled: true,
  })
  const resetPermissionsButton = button('선택 메뉴 권한 초기화', 'button-secondary', {
    'data-action': 'reset-selected-permissions',
    disabled: true,
  })
  detailToolbar.append(
    element('label', { className: 'selection-label' }, [
      selectAll,
      element('span', { text: '전체 메뉴 권한 선택' }),
    ]),
    resetPermissionsButton,
    savePermissionsButton,
  )
  const menuSearch = input('search', {
    id: 'role-menu-search',
    label: '메뉴 검색',
    className: 'form-control',
    attrs: { placeholder: '메뉴명 검색', maxlength: '100' },
  })
  const grantedOnly = input('checkbox', {
    id: 'role-granted-only',
    label: '권한 있는 메뉴만 보기',
  })
  const menuFilters = element('div', { className: 'role-menu-filters' }, [
    field('메뉴 검색', menuSearch),
    element('label', { className: 'selection-label' }, [
      grantedOnly,
      element('span', { text: '권한 있는 메뉴만 보기' }),
    ]),
  ])
  const menuTableScroll = element('div', { className: 'table-scroll table-frame' })
  const menuTable = element('table', {
    className: 'simple-table compact-table permission-table',
  })
  const menuHead = element('thead')
  const menuHeader = element('tr')
  ;['선택', '메뉴명', '조회', '등록', '수정', '삭제', '다운로드', '전체'].forEach((title) =>
    menuHeader.append(element('th', { text: title, attrs: { scope: 'col' } })),
  )
  menuHead.append(menuHeader)
  const menuBody = element('tbody')
  menuTable.append(menuHead, menuBody)
  menuTableScroll.append(menuTable)
  const tabList = element('div', {
    className: 'role-tabs',
    attrs: { role: 'tablist', 'aria-label': '권한그룹 상세 항목' },
  })
  const tabPanels = new Map()
  /**
   * @description 상세 편집 탭과 연결된 콘텐츠 패널을 만든다.
   * @사용처 같은 파일의 mount().
   */
  const addTab = (id, title, content) => {
    const tab = button(title, 'role-tab', {
      type: 'button',
      role: 'tab',
      id: `role-tab-${id}`,
      'aria-controls': `role-panel-${id}`,
      'aria-selected': id === activeTab ? 'true' : 'false',
      tabindex: id === activeTab ? '0' : '-1',
      'data-role-tab': id,
    })
    const panel = element(
      'section',
      {
        className: 'role-tab-panel',
        attrs: {
          role: 'tabpanel',
          id: `role-panel-${id}`,
          'aria-labelledby': `role-tab-${id}`,
          tabindex: '0',
        },
      },
      content,
    )
    tabList.append(tab)
    tabPanels.set(id, panel)
  }
  addTab('basic', '기본정보', [groupForm])
  addTab('menus', '메뉴 권한', [
    element('div', { className: 'section-heading' }, [
      element('h3', { text: '메뉴 권한' }),
      dirtyIndicator,
    ]),
    scopeField,
    menuFilters,
    detailToolbar,
    menuTableScroll,
    element('p', {
      className: 'muted change-note',
      text: '※ 메뉴 권한이 없으면 하위 메뉴에 권한을 설정할 수 없습니다.',
    }),
  ])
  addTab('programs', '프로그램·API 권한', [
    element('p', {
      className: 'notice',
      text: '프로그램·API 권한을 관리하는 연계 API가 아직 제공되지 않습니다. 메뉴 권한은 메뉴 권한 탭에서 설정해 주세요.',
    }),
  ])
  addTab('users', '사용자 매핑', [
    element('p', {
      className: 'notice',
      text: '사용자 매핑 및 배정 유효기간은 권한별 사원 기능과 연계 후 제공됩니다.',
    }),
  ])
  detailPanel.append(detailHeading, selectedSummary, tabList, ...tabPanels.values())

  container.append(
    heading,
    ...(previewNotice ? [previewNotice] : []),
    feedback,
    searchBox,
    element('div', { className: 'management-page split-workspace role-workspace' }, [
      masterPanel,
      detailPanel,
    ]),
    element('footer', {
      className: 'management-footer',
      text: '© 2026 WCP Platform. All Rights Reserved.',
    }),
  )

  /**
   * @description 업무 처리 결과나 오류 문구를 화면 피드백 영역에 표시한다.
   * @사용처 같은 파일의 resetSelectedPermissions(), selectRole(), loadRoles().
   */
  function report(message = '', isError = false) {
    applyFeedback(feedback, message, isError)
  }

  /**
   * @description 선택 항목 또는 신규 기본값을 폼 컨트롤에 반영한다.
   * @사용처 같은 파일의 selectRole(), loadRoles(), beginCreate().
   */
  function setForm(role = null) {
    roleCodeInput.value = role?.authorGrpCode || ''
    roleCodeInput.disabled = role?.authorGrpCode === 'SYS_ADMIN'
    roleNameInput.value = role?.authorGrpNm || ''
    roleDescriptionInput.value = role?.authorDesc || ''
    useYes.checked = !role || role.useYn === 'Y'
    useNo.checked = role?.useYn === 'N'
    useNo.disabled = role?.authorGrpCode === 'SYS_ADMIN'
    formHeading.textContent = role ? '권한그룹 기본정보' : '권한그룹 기본정보 · 신규'
  }

  /**
   * @description 권한그룹 조회 결과를 목록 행으로 갱신한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, selectRole(), loadRoles().
   */
  function renderGroupRows() {
    groupBody.replaceChildren()
    const totalPages = Math.max(1, Math.ceil(roles.length / rolePageSize))
    currentPage = Math.min(currentPage, totalPages)
    roles.slice((currentPage - 1) * rolePageSize, currentPage * rolePageSize).forEach((role) => {
      const id = String(role.authorGrpId)
      const select = input('radio', {
        label: `${role.authorGrpNm} 선택`,
        attrs: { name: 'selected-author-group', value: id },
      })
      select.checked = id === String(selectedRoleId)
      select.dataset.roleSelect = id
      const row = element('tr', { className: id === String(selectedRoleId) ? 'is-selected' : '' }, [
        element('td', {}, [select]),
        element('td', { text: role.authorGrpCode }),
        element('td', { text: role.authorGrpNm }),
        element('td', {}, [
          element('span', {
            className: `status-badge ${role.useYn === 'N' ? 'is-unused' : ''}`,
            text: role.useYn === 'Y' ? '사용' : '미사용',
          }),
        ]),
      ])
      groupBody.append(row)
    })
    masterHeading.querySelector('.role-count').textContent = `${roles.length}개`
    listSummary.textContent = `총 ${roles.length}건  |  ${currentPage} / ${totalPages} 페이지`
    renderPagination(listPagination, { page: currentPage, totalPages, size: rolePageSize }, (page) => {
      currentPage = page
      renderGroupRows()
    }, (size) => {
      rolePageSize = size
      currentPage = 1
      renderGroupRows()
    }, events.signal, { ariaLabel: '권한그룹 목록 페이지' })
  }

  /**
   * @description 선택한 노드 아래의 하위 항목을 모아 일괄 처리 대상을 구한다.
   * @사용처 같은 파일의 setSubtreePermission(), 이벤트·목록 콜백.
   */
  function descendantsOf(menuId) {
    const result = []
    const visited = new Set()
    /**
     * @description 메뉴와 하위 메뉴를 순회해 계층·순서가 있는 표시 목록에 추가한다.
     * @사용처 같은 파일의 이벤트·목록 콜백, descendantsOf().
     */
    const append = (id) => {
      if (visited.has(String(id))) return
      visited.add(String(id))
      result.push(id)
      menuPermissions
        .filter((menu) => String(menu.parentMenuId) === String(id))
        .forEach((child) => append(child.menuId))
    }
    append(menuId)
    return result
  }

  /**
   * @description 선택 메뉴와 하위 메뉴에 지정 기능 권한값을 일괄 적용한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  function setSubtreePermission(menuId, fieldName, value) {
    const subtree = new Set(descendantsOf(menuId).map(String))
    menuPermissions.forEach((menu) => {
      if (subtree.has(String(menu.menuId))) menu[fieldName] = value ? 'Y' : 'N'
    })
    if (value) {
      let current = menuPermissions.find((menu) => String(menu.menuId) === String(menuId))
      const visited = new Set()
      while (
        current?.parentMenuId !== null &&
        current?.parentMenuId !== undefined &&
        !visited.has(String(current.parentMenuId))
      ) {
        visited.add(String(current.parentMenuId))
        current = menuPermissions.find(
          (menu) => String(menu.menuId) === String(current.parentMenuId),
        )
        if (current) current[fieldName] = 'Y'
      }
    }
  }

  /**
   * @description 메뉴 권한 선택값에 맞춰 체크 컨트롤의 상태를 갱신한다.
   * @사용처 같은 파일의 renderMenuRows(), resetSelectedPermissions(), 이벤트·목록 콜백.
   */
  function renderPermissionState() {
    const rows = buildMenuTree(menuPermissions)
    rows.forEach(({ menu }) => {
      const row = [...menuBody.querySelectorAll('[data-menu-row]')].find(
        (candidate) => candidate.dataset.menuRow === String(menu.menuId),
      )
      if (!row) return
      const children = menuPermissions.filter(
        (candidate) => String(candidate.parentMenuId) === String(menu.menuId),
      )
      const leafNodes = children.length
        ? descendantsOf(menu.menuId)
            .map((id) =>
              menuPermissions.find((candidate) => String(candidate.menuId) === String(id)),
            )
            .filter(
              (candidate) =>
                candidate &&
                !menuPermissions.some(
                  (child) => String(child.parentMenuId) === String(candidate.menuId),
                ),
            )
        : [menu]
      permissionFields.forEach(([fieldName]) => {
        const values = leafNodes.map((candidate) => candidate[fieldName] === 'Y')
        const checkbox = row.querySelector(`[data-permission="${fieldName}"]`)
        checkbox.checked = values.length > 0 && values.every(Boolean)
        checkbox.indeterminate = values.some(Boolean) && !values.every(Boolean)
      })
      const all = row.querySelector('[data-permission="all"]')
      const values = leafNodes.flatMap((candidate) =>
        permissionFields.map(([fieldName]) => candidate[fieldName] === 'Y'),
      )
      all.checked = values.length > 0 && values.every(Boolean)
      all.indeterminate = values.some(Boolean) && !values.every(Boolean)
    })
    const leaves = menuPermissions.filter(
      (menu) =>
        !menuPermissions.some((child) => String(child.parentMenuId) === String(menu.menuId)),
    )
    const allValues = leaves.flatMap((menu) =>
      permissionFields.map(([fieldName]) => menu[fieldName] === 'Y'),
    )
    selectAll.checked = allValues.length > 0 && allValues.every(Boolean)
    selectAll.indeterminate = allValues.some(Boolean) && !allValues.every(Boolean)
  }

  /**
   * @description 메뉴 계층과 현재 권한 체크 상태를 목록으로 표시한다.
   * @사용처 같은 파일의 setDetail().
   */
  function renderMenuRows() {
    menuBody.replaceChildren()
    if (!selectedRoleId || !menuPermissions.length) {
      const text = selectedRoleId
        ? '설정할 메뉴가 없습니다.'
        : '권한그룹을 선택하면 메뉴 권한을 설정할 수 있습니다.'
      menuBody.append(
        element('tr', {}, [
          element('td', {
            className: 'empty-cell',
            text,
            attrs: { colspan: '8' },
          }),
        ]),
      )
      renderPermissionState()
      return
    }
    buildMenuTree(menuPermissions).forEach(({ menu, depth, order }) => {
      const hasChildren = menuPermissions.some(
        (candidate) => String(candidate.parentMenuId) === String(menu.menuId),
      )
      const label = element('div', { className: 'permission-label' })
      label.style.setProperty('--permission-depth', String(depth))
      label.append(
        element('span', {
          className: hasChildren ? 'permission-icon is-folder' : 'permission-icon',
          text: hasChildren ? '▣' : '•',
          attrs: { 'aria-hidden': 'true' },
        }),
        element('span', { className: 'permission-order', text: order }),
        element('span', { className: 'permission-name', text: menu.menuNm }),
      )
      if (menu.menuPath) {
        label.append(element('span', { className: 'permission-path', text: menu.menuPath }))
      }
      const row = element('tr')
      row.dataset.menuRow = String(menu.menuId)
      const menuSelect = input('checkbox', {
        label: `${menu.menuNm} 메뉴 선택`,
        attrs: { 'data-menu-select': '' },
      })
      menuSelect.dataset.menuId = String(menu.menuId)
      row.append(element('td', { className: 'checkbox-cell' }, [menuSelect]))
      row.append(element('td', { className: 'permission-name-cell' }, [label]))
      permissionFields.forEach(([fieldName, title]) => {
        const control = input('checkbox', {
          label: `${menu.menuNm} ${title} 권한`,
          attrs: { 'data-permission': fieldName },
        })
        control.dataset.menuId = String(menu.menuId)
        row.append(element('td', { className: 'checkbox-cell' }, [control]))
      })
      const all = input('checkbox', {
        label: `${menu.menuNm} 전체 권한`,
        attrs: { 'data-permission': 'all' },
      })
      all.dataset.menuId = String(menu.menuId)
      row.append(element('td', { className: 'checkbox-cell' }, [all]))
      menuBody.append(row)
    })
    applyMenuFilters()
    renderPermissionState()
  }

  /**
   * @description 선택 권한그룹의 상세·메뉴 권한을 편집 상태에 반영한다.
   * @사용처 같은 파일의 selectRole(), loadRoles(), beginCreate().
   */
  function setDetail(detail = null) {
    if (detail) permissionsDirty = false
    menuPermissions = detail?.menus ? detail.menus.map((menu) => ({ ...menu })) : []
    selectedSummary.replaceChildren(
      element('span', { className: 'muted', text: '선택 그룹' }),
      detail?.role
        ? element('strong', { text: `${detail.role.authorGrpCode} · ${detail.role.authorGrpNm}` })
        : element('strong', { text: '선택된 권한그룹 없음' }),
      ...(detail?.role
        ? [
            element('span', {
              className: `status-badge ${detail.role.useYn === 'N' ? 'is-unused' : ''}`,
              text: detail.role.useYn === 'Y' ? '사용 중' : '미사용',
            }),
          ]
        : []),
    )
    dirtyIndicator.textContent = permissionsDirty ? '저장되지 않은 변경사항' : '변경사항 없음'
    dirtyIndicator.classList.toggle('is-dirty', permissionsDirty)
    scopeSelect.value = detail?.role?.dataScopeCode || 'ALL'
    const disabled = !detail
    scopeSelect.disabled = disabled
    selectAll.disabled = disabled
    resetPermissionsButton.disabled = disabled
    savePermissionsButton.disabled = disabled || saving
    renderMenuRows()
    renderTabs()
  }

  /**
   * @description 열려 있는 편집 탭과 현재 선택 상태를 표시한다.
   * @사용처 같은 파일의 setDetail(), activateTab().
   */
  function renderTabs() {
    tabList.querySelectorAll('[data-role-tab]').forEach((tab) => {
      const selected = tab.dataset.roleTab === activeTab
      tab.setAttribute('aria-selected', String(selected))
      tab.tabIndex = selected ? 0 : -1
      tabPanels.get(tab.dataset.roleTab).hidden = !selected
    })
  }

  /**
   * @description 지정 상세 탭을 활성화하고 관련 콘텐츠를 표시한다.
   * @사용처 같은 파일의 beginCreate(), 이벤트·목록 콜백.
   */
  function activateTab(tabId) {
    if (!tabPanels.has(tabId)) return
    activeTab = tabId
    renderTabs()
  }

  /**
   * @description 메뉴명 검색과 권한 보유 여부 조건으로 메뉴 행을 필터링한다.
   * @사용처 같은 파일의 renderMenuRows(), 이벤트·목록 콜백.
   */
  function applyMenuFilters() {
    const keyword = menuSearch.value.trim().toLocaleLowerCase()
    const onlyGranted = grantedOnly.checked
    menuBody.querySelectorAll('[data-menu-row]').forEach((row) => {
      const menu = menuPermissions.find((item) => String(item.menuId) === row.dataset.menuRow)
      const hasGrant = menu && permissionFields.some(([field]) => menu[field] === 'Y')
      const matchesName = row.textContent.toLocaleLowerCase().includes(keyword)
      row.hidden = !matchesName || (onlyGranted && !hasGrant)
    })
  }

  /**
   * @description 선택 메뉴의 권한 체크값을 초기화한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  function resetSelectedPermissions() {
    const selected = [...menuBody.querySelectorAll('[data-menu-select]:checked')]
    if (!selected.length) {
      report('초기화할 메뉴를 먼저 선택해 주세요.', true)
      return
    }
    selected.forEach((control) => {
      permissionFields.forEach(([fieldName]) => {
        setSubtreePermission(control.dataset.menuId, fieldName, false)
      })
      control.checked = false
    })
    renderPermissionState()
    permissionsDirty = true
    dirtyIndicator.textContent = '저장되지 않은 변경사항'
    dirtyIndicator.classList.add('is-dirty')
    report('선택 메뉴의 권한을 초기화했습니다. 권한 일괄 저장을 눌러 반영하세요.')
  }

  /**
   * @description 미저장 변경을 확인한 뒤 선택 권한과 연결 사원·상세를 갱신한다.
   * @사용처 같은 파일의 loadRoles(), 이벤트·목록 콜백.
   */
  async function selectRole(authorGrpId) {
    selectedRoleId = String(authorGrpId)
    const role = roles.find((item) => String(item.authorGrpId) === selectedRoleId)
    setForm(role)
    renderGroupRows()
    setDetail()
    const generation = ++detailGeneration
    try {
      const detail = await service.getRole(selectedRoleId, signal)
      // [주의] 이전 선택의 응답이 늦게 도착해 현재 권한 편집을 덮어쓰지 않게 한다.
      if (generation !== detailGeneration) return
      setDetail(detail)
      report()
    } catch (error) {
      if (generation !== detailGeneration || signal?.aborted) return
      report(error.message || '메뉴 권한을 불러오지 못했습니다.', true)
    }
  }

  /**
   * @description 검색 조건으로 권한그룹 목록을 조회하고 선택·작업 상태를 갱신한다.
   * @사용처 같은 파일의 saveRole(), 이벤트·목록 콜백, mount().
   */
  async function loadRoles({ keyword = '', useYn = '', selectId = null } = {}) {
    const generation = ++detailGeneration
    try {
      roles = (await service.listRoles(keyword, signal)).filter(
        (role) => !useYn || role.useYn === useYn,
      )
      const selectedIndex = selectId
        ? roles.findIndex((role) => String(role.authorGrpId) === String(selectId))
        : -1
      if (selectedIndex >= 0) currentPage = Math.floor(selectedIndex / rolePageSize) + 1
      renderGroupRows()
      const nextId =
        (selectId && roles.find((role) => String(role.authorGrpId) === String(selectId))
          ? String(selectId)
          : null) ||
        (selectedRoleId && roles.some((role) => String(role.authorGrpId) === String(selectedRoleId))
          ? selectedRoleId
          : null) ||
        (roles[0] ? String(roles[0].authorGrpId) : null)
      if (nextId) {
        selectedRoleId = null
        if (generation !== detailGeneration) return
        await selectRole(nextId)
      } else {
        selectedRoleId = null
        setForm()
        setDetail()
      }
      if (!preview) report()
    } catch (error) {
      if (!signal?.aborted) report(error.message || '권한그룹을 불러오지 못했습니다.', true)
    }
  }

  /**
   * @description 기존 상세 선택을 해제하고 신규 권한그룹 입력 상태로 전환한다.
   * @사용처 같은 파일의 mount()에서 참조.
   */
  function beginCreate() {
    detailGeneration++
    selectedRoleId = null
    setForm()
    setDetail()
    renderGroupRows()
    activateTab('basic')
    roleCodeInput.focus()
    report('새 권한그룹 정보를 입력해 주세요.')
  }

  /**
   * @description 권한그룹의 등록·수정 입력을 검증해 저장한다.
   * @사용처 같은 파일의 mount()에서 참조.
   */
  async function saveRole(event) {
    event.preventDefault()
    // [주의] 같은 화면에서 중복 저장 요청이 발생하지 않도록 진행 중 제출을 막는다.
    if (saving) return
    saving = true
    roleSaveButton.disabled = true
    const editingId = selectedRoleId
    try {
      const saved = await service.saveRole(editingId, {
        authorGrpCode: roleCodeInput.value,
        authorGrpNm: roleNameInput.value,
        authorDesc: roleDescriptionInput.value,
        useYn: useNo.checked ? 'N' : 'Y',
      })
      selectedRoleId = String(saved.authorGrpId)
      searchInput.value = ''
      await loadRoles({ selectId: selectedRoleId })
      report(preview ? '미리보기 데이터에 권한그룹을 저장했습니다.' : '권한그룹을 저장했습니다.')
    } catch (error) {
      report(error.message || '권한그룹을 저장하지 못했습니다.', true)
    } finally {
      saving = false
      roleSaveButton.disabled = false
      savePermissionsButton.disabled = !selectedRoleId
    }
  }

  /**
   * @description 선택 권한그룹의 메뉴별 기능·데이터 범위를 저장한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  async function savePermissions() {
    if (!selectedRoleId || saving) return
    saving = true
    savePermissionsButton.disabled = true
    const hadChanges = permissionsDirty
    try {
      await service.savePermissions(selectedRoleId, scopeSelect.value, menuPermissions)
      const selectedRole = roles.find((role) => String(role.authorGrpId) === String(selectedRoleId))
      if (selectedRole) selectedRole.dataScopeCode = scopeSelect.value
      permissionsDirty = false
      dirtyIndicator.textContent = '변경사항 없음'
      dirtyIndicator.classList.remove('is-dirty')
      report(
        preview
          ? `미리보기 메뉴 권한을 저장했습니다${hadChanges ? '' : ' (변경사항 없음)'}.`
          : '메뉴 권한을 저장했습니다.',
      )
    } catch (error) {
      report(error.message || '메뉴 권한을 저장하지 못했습니다.', true)
    } finally {
      saving = false
      savePermissionsButton.disabled = !selectedRoleId
    }
  }

  searchForm.addEventListener(
    'submit',
    (event) => {
      event.preventDefault()
      selectedRoleId = null
      currentPage = 1
      loadRoles({ keyword: searchInput.value.trim(), useYn: useFilter.value })
    },
    { signal: events.signal },
  )
  refreshButton.addEventListener(
    'click',
    async () => {
      currentPage = 1
      await loadRoles({ keyword: searchInput.value.trim(), useYn: useFilter.value })
      report('권한그룹과 메뉴 권한을 새로고침했습니다.')
    },
    { signal: events.signal },
  )
  searchForm.addEventListener(
    'reset',
    () => {
      currentPage = 1
      selectedRoleId = null
      loadRoles()
    },
    { signal: events.signal },
  )
  groupForm.addEventListener('submit', saveRole, { signal: events.signal })
  addRoleButton.addEventListener('click', beginCreate, { signal: events.signal })
  tabList.addEventListener(
    'click',
    (event) => {
      const tab = event.target.closest('[data-role-tab]')
      if (tab) activateTab(tab.dataset.roleTab)
    },
    { signal: events.signal },
  )
  tabList.addEventListener(
    'keydown',
    (event) => {
      const tabs = [...tabList.querySelectorAll('[data-role-tab]')]
      const index = tabs.indexOf(event.target)
      if (index < 0) return
      let next
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length
      else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length
      else if (event.key === 'Home') next = 0
      else if (event.key === 'End') next = tabs.length - 1
      else return
      event.preventDefault()
      activateTab(tabs[next].dataset.roleTab)
      tabs[next].focus()
    },
    { signal: events.signal },
  )
  menuSearch.addEventListener('input', applyMenuFilters, { signal: events.signal })
  grantedOnly.addEventListener('change', applyMenuFilters, { signal: events.signal })
  detailToolbar.addEventListener(
    'click',
    (event) => {
      const action = event.target.closest('[data-action]')?.dataset.action
      if (action === 'save-permissions') savePermissions()
      if (action === 'reset-selected-permissions') resetSelectedPermissions()
    },
    { signal: events.signal },
  )
  container.addEventListener(
    'change',
    (event) => {
      const target = event.target
      if (target.matches('[data-role-select]')) {
        selectRole(target.dataset.roleSelect)
        return
      }
      if (target.matches('[data-menu-select]')) {
        resetPermissionsButton.disabled =
          !selectedRoleId || !menuBody.querySelector('[data-menu-select]:checked')
        return
      }
      if (target === scopeSelect) {
        const role = roles.find((item) => String(item.authorGrpId) === String(selectedRoleId))
        if (role) role.dataScopeCode = scopeSelect.value
        permissionsDirty = true
        dirtyIndicator.textContent = '저장되지 않은 변경사항'
        dirtyIndicator.classList.add('is-dirty')
        return
      }
      if (target === selectAll) {
        menuPermissions.forEach((menu) =>
          permissionFields.forEach(([fieldName]) => {
            menu[fieldName] = target.checked ? 'Y' : 'N'
          }),
        )
        renderPermissionState()
        permissionsDirty = true
        dirtyIndicator.textContent = '저장되지 않은 변경사항'
        dirtyIndicator.classList.add('is-dirty')
        return
      }
      const permission = target.dataset.permission
      if (!permission || !target.dataset.menuId) return
      const fields =
        permission === 'all' ? permissionFields.map(([fieldName]) => fieldName) : [permission]
      fields.forEach((fieldName) =>
        setSubtreePermission(target.dataset.menuId, fieldName, target.checked),
      )
      applyMenuFilters()
      renderPermissionState()
      permissionsDirty = true
      dirtyIndicator.textContent = '저장되지 않은 변경사항'
      dirtyIndicator.classList.add('is-dirty')
    },
    { signal: events.signal },
  )

  feedback.hidden = true
  setForm()
  setDetail()
  renderGroupRows()
  loadRoles()

  return () => {
    detailGeneration++
    events.abort()
  }
}
