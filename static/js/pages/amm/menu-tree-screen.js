/**
 * @fileName menu-tree-screen.js
 * @description 시스템별 메뉴 트리 조회와 메뉴 상세 편집을 처리한다.
 * @see 권한메뉴 관리 > 메뉴 관리 (AMM_MENU_TREE)
 * @중요기능 메뉴 검색·등록·수정·삭제 및 순서 변경
 * @dependencies ../../common/dom.js, ../../components/form/button.js, ../../components/form/form-field.js
 *               ../../common/validate.js, ../../config/menu-routes.js, ../../features/permissions/menu-tree-api.js
 * @연계API systems, access/systems/{sysId}/menus
 * @history 2026.11.14 메뉴 API와 화면 이벤트 주석 정리
 */
import { element } from '../../common/dom.js'
import { unwrapApiResponse } from '../../common/api-response.js'
import { button as uiButton } from '../../components/form/button.js'
import { formField, wrappedFormField } from '../../components/form/form-field.js'
import { createModal } from '../../components/ui/modal.js'
import { badge } from '../../components/kit/screen-kit.js'
import {
  levelOf, matchesKeyword, openHistoryDialog, openParentPicker, openProgramPicker, openReasonDialog, openUnsavedDialog,
} from './menu-tree/dialogs.js'
import { hasMaxLength, isRequired } from '../../common/validate.js'
import { menuGroups, menuSections, routes } from '../../config/menu-routes.js'
import { createMenuApi } from '../../features/permissions/menu-tree-api.js'

// 미리보기 데이터에서 시스템 메뉴로 취급하는 메뉴 코드(서버 연동 시에는 sys_menu_yn 값을 쓴다)
const SYSTEM_MENU_CODES = ['AMM_ROLE_MGT', 'AMM_MENU_AUTH', 'AMM_PROG_MGT', 'AMM_MENU_TREE', 'CIM_SYS_MGT', 'CIM_CODE_MGT']

const previewSystems = [
  { id: '10', code: 'WCP', name: 'WCP 관리자 플랫폼' },
  { id: '20', code: 'PORTAL', name: 'WCPS 업무 포털' },
]

// AAA BBB CCC: 정렬 순서가 바뀌어도 ID는 유지하고, 상위 이동 때만 하위까지 재채번한다.
function nextPreviewMenuId(parentId, menus) {
  if (parentId !== null && (parentId < 100000000 || parentId % 1000 !== 0)) {
    throw new Error('메뉴는 3레벨까지만 등록할 수 있습니다.')
  }
  const step = parentId === null ? 1000000 : parentId % 1000000 === 0 ? 1000 : 1
  const first = parentId === null ? 101000000 : parentId + step
  const limit = parentId === null ? 1000000000 : parentId + step * 1000
  for (let id = first; id < limit; id += step) {
    if (!menus.some((menu) => menu.id >= id && menu.id < id + step)) return id
  }
  throw new Error('상위 메뉴의 채번 공간을 모두 사용했습니다.')
}

/**
 * @description 메뉴 편집 화면에서 사용할 시스템·메뉴 미리보기 목록을 만든다.
 * @사용처 같은 파일의 모듈 초기화.
 */
function createPreviewMenus() {
  const menus = []
  menuGroups.forEach((group, groupIndex) => {
    const groupId = group.id
    menus.push({
      id: groupId,
      sysId: '10',
      parentId: null,
      code: group.code,
      name: group.title,
      type: 'GROUP',
      url: null,
      sort: groupIndex + 1,
      displayYn: 'Y',
      useYn: 'Y',
      createdAt: '2026-01-01 09:00:00',
      createdBy: 'admin',
      updatedAt: '2026-11-10 14:00:00',
      updatedBy: 'admin',
    })

    if (group.flat) {
      routes
        .filter((route) => route.group === group.code && !route.hidden && !route.headerMenu)
        .forEach((route, routeIndex) =>
          menus.push({
            id: route.id,
            sysId: '10',
            parentId: groupId,
            code: route.code,
            name: route.title,
            type: 'PAGE',
            url: route.path,
            sort: routeIndex + 1,
            displayYn: 'Y',
            useYn: 'Y',
            icon: '',
            description: '',
            createdAt: '2026-11-17 00:00:00',
            createdBy: 'system',
          }),
        )
      return
    }

    menuSections
      .filter((section) => section.group === group.code)
      .forEach((section, sectionIndex) => {
        const sectionId = groupId + (sectionIndex + 1) * 100
        menus.push({
          id: sectionId,
          sysId: '10',
          parentId: groupId,
          code: section.code,
          name: section.title,
          type: 'GROUP',
          url: null,
          sort: sectionIndex + 1,
          displayYn: 'Y',
          useYn: 'Y',
          createdAt: '2026-01-01 09:00:00',
          createdBy: 'admin',
          updatedAt: '2026-11-10 14:00:00',
          updatedBy: 'admin',
        })

        routes
          .filter((route) => route.section === section.code && !route.hidden)
          .forEach((route, routeIndex) => {
            menus.push({
              id: sectionId + (routeIndex + 1) * 10,
              sysId: '10',
              parentId: sectionId,
              code: route.code,
              name: route.title,
              type: 'PAGE',
              url: route.path,
              icon: '',
              sort: routeIndex + 1,
              displayYn: 'Y',
              useYn: 'Y',
              createdAt: '2026-01-01 09:00:00',
              createdBy: 'admin',
              updatedAt: '2026-11-10 14:00:00',
              updatedBy: 'admin',
            })
          })
      })
  })

  menus.push({
    id: 901000000,
    sysId: '20',
    parentId: null,
    code: 'PORTAL_HOME',
    name: '업무 포털',
    type: 'PAGE',
    url: '/',
    sort: 1,
    displayYn: 'Y',
    useYn: 'Y',
    createdAt: '2026-02-01 09:00:00',
    createdBy: 'admin',
    updatedAt: '2026-11-10 14:00:00',
    updatedBy: 'admin',
  })
  return menus
}

const initialMenus = createPreviewMenus()
const initialSelectedId = initialMenus.find((menu) => menu.code === 'UAM_USER_MGT')?.id ?? null

/**
 * @description 서버 응답의 성공 여부를 확인하고 업무 데이터 부분을 반환한다.
 * @사용처 같은 파일의 listFrom(), loadRemoteDetail(), handleSave().
 */
function unwrap(response) {
  if (!response || typeof response !== 'object') {
    throw new Error('메뉴 API 응답 형식을 확인해 주세요.')
  }
  return unwrapApiResponse(response, '메뉴 요청을 처리하지 못했습니다.', { useResponseMessage: true }) ?? response
}

/**
 * @description 서버 응답에서 사용할 목록 배열을 추출한다.
 * @사용처 같은 파일의 loadRemoteMenus(), loadRemoteSystems().
 */
function listFrom(response, keys) {
  const data = unwrap(response)
  if (Array.isArray(data)) return data
  for (const key of keys) {
    if (Array.isArray(data?.[key])) return data[key]
  }
  throw new Error('목록 응답 형식을 확인해 주세요.')
}

/**
 * @description 시스템 조회 응답을 메뉴 편집 화면의 시스템 항목으로 정리한다.
 * @사용처 같은 파일의 loadRemoteSystems()에서 참조.
 */
function normalizeSystem(item) {
  const id = item.sysId ?? item.systemId ?? item.sys_id ?? item.id
  return {
    id: String(id),
    code: item.sysCode ?? item.systemCode ?? item.sys_code ?? item.code ?? String(id),
    name: item.sysNm ?? item.sysName ?? item.systemName ?? item.sys_name ?? item.name ?? '시스템',
  }
}

const apiTypeToScreen = Object.freeze({
  main: 'PAGE',
  group: 'GROUP',
  popup: 'POPUP',
  link: 'LINK',
  PAGE: 'PAGE',
  GROUP: 'GROUP',
  LINK: 'LINK',
})
const screenTypeToApi = Object.freeze({
  PAGE: 'main',
  GROUP: 'group',
  POPUP: 'popup',
  LINK: 'link',
})

/**
 * @description 메뉴 응답의 필드·상태를 편집 화면의 메뉴 항목으로 정리한다.
 * @사용처 같은 파일의 이벤트·목록 콜백, loadRemoteDetail().
 */
export function normalizeMenu(item, sysId) {
  const rawId = item.menuId ?? item.menu_id ?? item.id
  const rawParentId = item.parentMenuId ?? item.parent_menu_id ?? item.parentId ?? null
  return {
    id: Number(rawId),
    sysId: String(item.sysId ?? item.systemId ?? item.sys_id ?? sysId),
    parentId: rawParentId === null || rawParentId === '' ? null : Number(rawParentId),
    code: item.menuCode ?? item.menu_code ?? item.code ?? '',
    name: item.menuNm ?? item.menuName ?? item.menu_name ?? item.name ?? '',
    type:
      apiTypeToScreen[item.menuTypeCode ?? item.menuType ?? item.menu_type ?? item.type] ??
      ((item.menuUrl ?? item.menuPath ?? item.menu_path ?? item.url) ? 'PAGE' : 'GROUP'),
    url: item.menuUrl ?? item.menuPath ?? item.menu_path ?? item.url ?? null,
    icon: item.iconCode ?? item.icon_code ?? item.icon ?? '',
    description: item.menuDesc ?? item.menu_desc ?? item.description ?? '',
    sort: Number(item.sortOrdr ?? item.sortOrder ?? item.sort_order ?? item.sort ?? 1),
    displayYn: item.displayYn ?? item.display_yn ?? 'Y',
    useYn: item.useYn ?? item.use_yn ?? 'Y',
    sysMenuYn: item.sysMenuYn ?? item.sys_menu_yn ?? (['AMM_ROLE_MGT','AMM_MENU_AUTH','AMM_PROG_MGT','AMM_MENU_TREE','CIM_SYS_MGT','CIM_CODE_MGT'].includes(item.menuCode ?? item.menu_code ?? item.code) ? 'Y' : 'N'),
    createdAt: item.createdAt ?? item.created_at ?? '',
    createdBy: item.createdBy ?? item.created_by ?? '',
    updatedAt: item.updatedAt ?? item.updated_at ?? '',
    updatedBy: item.updatedBy ?? item.updated_by ?? '',
    version: item.version ?? null,
  }
}

/**
 * @description 서버 메뉴 트리를 펼쳐 화면에서 편집할 메뉴 목록으로 변환한다.
 * @사용처 같은 파일의 이벤트·목록 콜백, loadRemoteMenus().
 */
function flattenMenuTree(items, sysId, parentId = null, result = []) {
  items.forEach((item) => {
    const normalized = normalizeMenu(
      item.parentMenuId === undefined &&
        item.parent_menu_id === undefined &&
        item.parentId === undefined
        ? { ...item, parentId }
        : item,
      sysId,
    )
    result.push(normalized)
    const children = item.children ?? item.childMenus ?? item.child_menus
    if (Array.isArray(children)) flattenMenuTree(children, sysId, normalized.id, result)
  })
  return result
}

/**
 * @description 현재 메뉴 편집값을 서버 저장 요청 본문으로 변환한다.
 * @사용처 같은 파일의 handleSave().
 */
export function menuPayload(values, current) {
  return {
    parentMenuId: values.parentId,
    menuCode: values.code,
    menuNm: values.name,
    menuTypeCode: screenTypeToApi[values.type],
    menuUrl: values.url || null,
    iconCode: values.icon || null,
    menuDesc: values.description || null,
    sortOrdr: values.sort,
    displayYn: values.displayYn,
    useYn: values.useYn,
    ...(current ? { version: current.version } : {}),
  }
}

/**
 * @description 메뉴의 정렬 기준을 비교해 같은 부모 아래 표시 순서를 정한다.
 * @사용처 같은 파일의 sortedChildren(), loadRemoteMenus(), renderForm()에서 참조.
 */
function compareMenus(left, right) {
  return left.sort - right.sort || left.id - right.id
}

/**
 * @description 화면에서 재사용할 텍스트 형태 작업 버튼을 만든다.
 * @사용처 같은 파일의 mount(), renderTree(), renderForm().
 */
function textButton(text, action, className = 'button button-secondary') {
  return uiButton(text, {
    className,
    attrs: { 'data-action': action },
  })
}

/**
 * @description 레이블과 입력 컨트롤을 화면의 폼 필드 구조로 묶는다.
 * @사용처 같은 파일의 renderForm().
 */
function field(labelText, control, hint) {
  const isControl = ['INPUT', 'SELECT', 'TEXTAREA'].includes(control.tagName)
  if (isControl) {
    const wrapper = formField(labelText, control)
    if (hint) wrapper.append(element('span', { className: 'form-field-hint', text: hint }))
    return wrapper
  }
  const wrapper = element('div', { className: 'form-field' }, [
    element('span', { className: 'form-field-label', text: labelText }),
    control,
  ])
  if (hint) wrapper.append(element('span', { className: 'form-field-hint', text: hint }))
  return wrapper
}

/**
 * @description 화면 편집에 필요한 속성과 초기값을 가진 입력 요소를 만든다.
 * @사용처 같은 파일의 이벤트·목록 콜백, mount(), renderForm().
 */
function inputControl({ id, name, type = 'text', maxLength, min, placeholder }) {
  const attrs = { id, name }
  if (type !== 'radio' && type !== 'checkbox') attrs.class = 'form-control'
  if (type) attrs.type = type
  if (maxLength) attrs.maxlength = maxLength
  if (min !== undefined) attrs.min = min
  if (placeholder) attrs.placeholder = placeholder
  return element('input', { attrs })
}

/**
 * @description 같은 필드에 속한 라디오 선택 컨트롤과 표시 레이블을 만든다.
 * @사용처 같은 파일의 renderForm().
 */
function radioGroup(name, choices, value) {
  const group = element('div', {
    className: 'form-radio-group',
    attrs: {
      role: 'group',
      'aria-label':
        name === 'displayYn' ? '노출 여부' : name === 'useYn' ? '사용 여부' : '메뉴 종류',
    },
  })
  choices.forEach(([choiceValue, labelText]) => {
    const radio = inputControl({ id: `${name}-${choiceValue}`, name, type: 'radio' })
    radio.value = choiceValue
    radio.checked = value === choiceValue
    group.append(
      element('label', { className: 'form-radio', attrs: { for: radio.id } }, [
        radio,
        element('span', { text: labelText }),
      ]),
    )
  })
  return group
}

/**
 * @description 기존 메뉴 또는 신규 기본값을 편집용 초안으로 만든다.
 * @사용처 같은 파일의 mount(), loadRemoteMenus(), renderForm().
 */
function makeDraft(parentId, sort) {
  return {
    id: null,
    parentId,
    code: '',
    name: '',
    type: 'PAGE',
    url: '',
    icon: '',
    sort,
    displayYn: 'Y',
    useYn: 'Y',
    createdAt: '',
    createdBy: '',
    updatedAt: '',
    updatedBy: '',
  }
}

/**
 * @name mount
 * @param {Object} options - 컨테이너, 미리보기, 요청·이동 함수와 취소 신호
 * @returns {Function} 화면 종료 시 이벤트를 해제하는 함수
 */
export function mount({ container, preview, href, request, signal }) {
  const page = element('section', { className: 'management-page menu-management-page' })
  const helpModal = createModal()
  const api = preview ? null : createMenuApi(request)
  let systems = preview ? previewSystems.map((system) => ({ ...system })) : []
  const loadedMenus = initialMenus.map((menu) => ({ ...menu }))
  const state = {
    sysId: systems[0]?.id ?? '',
    menus: preview ? loadedMenus.map((menu) => ({ ...menu })) : [],
    savedMenus: preview ? loadedMenus.map((menu) => ({ ...menu })) : [],
    selectedId: preview ? initialSelectedId : null,
    draft: preview ? null : makeDraft(null, 1),
    message: '',
    messageKind: 'status',
    dirty: false,
    rootCollapsed: false,
    collapsedMenuIds: new Set(),
    sortPending: new Map(),
    filterDisplay: 'ALL',
    filterUse: 'ALL',
    filterKeyword: '',
    gate: false, // 이동·잠금 사유 확인을 마쳤으면 true (다음 저장 한 번에만 유효)
  }
  /**
   * @description 현재 선택한 시스템 항목을 상태 목록에서 찾는다.
   * @사용처 같은 파일의 renderTree().
   */
  const currentSystem = () =>
    systems.find((system) => system.id === state.sysId) || {
      id: '',
      code: '-',
      name: '시스템을 불러오는 중',
    }
  /**
   * @description 현재 선택 시스템에 속한 메뉴 목록을 반환한다.
   * @사용처 같은 파일의 selectedMenu(), sortedChildren(), collectDescendants().
   */
  const systemMenus = () => state.menus.filter((menu) => menu.sysId === state.sysId)
  /**
   * @description 현재 선택된 메뉴 식별자에 해당하는 항목을 찾는다.
   * @사용처 같은 파일의 renderTree(), renderForm(), handleSave().
   */
  const selectedMenu = () => systemMenus().find((menu) => menu.id === state.selectedId) || null
  /**
   * @description 지정 부모에 속한 메뉴를 표시 순서대로 정렬한다.
   * @사용처 같은 파일의 renderBranch(), 이벤트·목록 콜백, renderTree().
   */
  const sortedChildren = (parentId) =>
    systemMenus()
      .filter((menu) => menu.parentId === parentId)
      .sort(compareMenus)

  const systemSelect = element('select', {
    className: 'form-control filter-bar-control',
    attrs: { id: 'cboSys', 'aria-label': '시스템 선택' },
  })
  /**
   * @description 시스템 선택 목록과 현재 선택 상태를 갱신한다.
   * @사용처 같은 파일의 mount(), loadRemoteSystems().
   */
  function renderSystemOptions() {
    systemSelect.replaceChildren(
      ...systems.map((system) =>
        element('option', {
          text: `${system.name} (${system.code})`,
          attrs: { value: system.id },
        }),
      ),
    )
    systemSelect.disabled = !systems.length
    systemSelect.value = state.sysId
  }
  renderSystemOptions()
  const menuSearch = inputControl({
    id: 'txtMenuKeyword',
    name: 'menuSearch',
    type: 'search',
    maxLength: 50,
    placeholder: '메뉴명, 코드 또는 초성',
  })
  menuSearch.classList.add('filter-search-control')
  // [CSS 표준] 필드는 wrappedFormField(레이블 80px + 컨트롤), 버튼은 공통 .search-actions(우측 끝, 10px)로 구성한다.
  const systemPicker = element('form', { className: 'menu-search-form', attrs: { role: 'search', 'data-menu-search': '' } }, [
    wrappedFormField('대상시스템', systemSelect),
    wrappedFormField('메뉴명/코드/초성', menuSearch),
    element('div', { className: 'search-actions' }, [
      element('button', { className: 'button button-secondary', text: '초기화', attrs: { id: 'btnReset', type: 'reset' } }),
      element('button', { className: 'button', text: '조회', attrs: { id: 'btnSearch', type: 'submit' } }),
    ]),
  ])
  const tree = element('section', {
    className: 'panel',
    attrs: { 'aria-labelledby': 'menu-tree-title' },
  })
  const detail = element('section', {
    className: 'panel',
    attrs: { 'aria-labelledby': 'menu-detail-title' },
  })
  const liveMessage = element('p', {
    className: 'feedback',
    attrs: { role: 'status', 'aria-live': 'polite' },
  })
  const columns = element('div', { className: 'split-workspace menu-tree-workspace' }, [tree, detail])
  const footerHost = element('div', { className: 'menu-footer' }) // 설계서 ⑦: 두 패널 아래 전체 폭 하단 영역
  let changeStatusTimer
  const relatedLinks = element('nav', {
    className: 'management-related-links',
    attrs: { 'aria-label': '메뉴 관리 연동 화면' },
  })
  ;[
    ['권한그룹 관리', '/admin/author-group'],
    ['권한별 사원', '/admin/amm/map-usr'],
    ['프로그램관리', '/admin/program'],
  ].forEach(([text, path]) => {
    relatedLinks.append(
      element('a', {
        className: 'text-button text-button-link',
        text,
        attrs: { href: href(path), 'data-router-link': '' },
      }),
    )
  })
  page.append(element('section', { className: 'search-box' }, [systemPicker]), liveMessage, columns, footerHost, helpModal.element)
  container.append(page)

  /**
   * @description 화면 메시지 영역에 처리 결과 또는 오류를 표시한다.
   * @사용처 같은 파일의 loadRemoteDetail(), loadRemoteMenus(), loadRemoteSystems().
   */
  function showMessage(message, kind = 'status') {
    state.message = message
    state.messageKind = kind
    liveMessage.textContent = message
    liveMessage.classList.toggle('is-error', kind === 'alert')
    liveMessage.setAttribute('role', kind === 'alert' ? 'alert' : 'status')
  }

  /**
   * @description 운영 서버에서 선택 메뉴의 상세를 조회하고 최신 선택에 반영한다.
   * @사용처 같은 파일의 loadRemoteMenus(), handleClick().
   */
  async function loadRemoteDetail(menuId) {
    if (preview || menuId === null) return
    try {
      const data = unwrap(await api.getMenu(state.sysId, menuId, signal))
      // [주의] 화면이 종료되었거나 다른 메뉴를 선택했으면 이전 상세를 반영하지 않는다.
      if (signal?.aborted || state.selectedId !== menuId) return
      const detailData = data.menu && typeof data.menu === 'object' ? data.menu : data
      const menu = normalizeMenu(detailData, state.sysId)
      state.menus = state.menus.map((entry) => (entry.id === menu.id ? menu : entry))
      state.savedMenus = state.menus.map((entry) => ({ ...entry }))
      render()
    } catch (error) {
      if (!signal?.aborted)
        showMessage(error.message || '메뉴 상세를 조회하지 못했습니다.', 'alert')
    }
  }

  /**
   * @description 운영 서버에서 선택 시스템의 메뉴를 조회해 편집 목록을 갱신한다.
   * @사용처 같은 파일의 loadRemoteSystems(), handleSave(), handleClick().
   */
  async function loadRemoteMenus(keyword = '', preferredId = null) {
    if (preview || !state.sysId) return
    showMessage('메뉴 정보를 불러오는 중입니다.')
    try {
      const items = listFrom(await api.listMenus(state.sysId, keyword, signal), [
        'menus',
        'items',
        'content',
      ])
      if (signal?.aborted) return
      state.menus = flattenMenuTree(items, state.sysId)
      state.savedMenus = state.menus.map((entry) => ({ ...entry }))
      const preferred = state.menus.find((entry) => entry.id === Number(preferredId))
      const first = preferred || [...state.menus].sort(compareMenus)[0] || null
      state.selectedId = first?.id ?? null
      state.draft = first ? null : makeDraft(null, 1)
      state.dirty = false
      showMessage(
        keyword ? `검색 결과 ${state.menus.length}건을 조회했습니다.` : '메뉴 정보를 조회했습니다.',
      )
      render()
      if (first) await loadRemoteDetail(first.id)
    } catch (error) {
      if (!signal?.aborted) {
        state.menus = []
        state.savedMenus = []
        state.selectedId = null
        state.draft = makeDraft(null, 1)
        showMessage(error.message || '메뉴 정보를 조회하지 못했습니다.', 'alert')
        render()
      }
    }
  }

  /**
   * @description 운영 서버에서 시스템 후보를 읽고 메뉴 조회를 이어간다.
   * @사용처 같은 파일의 mount().
   */
  async function loadRemoteSystems() {
    showMessage('사용 가능한 시스템을 불러오는 중입니다.')
    try {
      systems = listFrom(await api.listSystems(signal), ['systems', 'items', 'content']).map(
        normalizeSystem,
      )
      if (signal?.aborted) return
      state.sysId = systems[0]?.id ?? ''
      renderSystemOptions()
      if (!state.sysId) {
        showMessage('사용 가능한 시스템이 없습니다.', 'alert')
        render()
        return
      }
      await loadRemoteMenus()
    } catch (error) {
      if (!signal?.aborted) {
        systems = []
        state.sysId = ''
        renderSystemOptions()
        showMessage(error.message || '시스템 목록을 조회하지 못했습니다.', 'alert')
        render()
      }
    }
  }

  /**
   * @description 현재 트리와 펼침·선택·조회 상태를 조직도 또는 메뉴 트리에 반영한다.
   * @사용처 같은 파일의 render(), handleClick().
   */
  function renderTree() {
    clearTimeout(changeStatusTimer)
    const total = systemMenus().length
    const hidden = systemMenus().filter((menu) => menu.displayYn === 'N').length
    const unused = systemMenus().filter((menu) => menu.useYn === 'N').length
    // 칩(전체·숨김·사용중지): 누르면 목록을 거른다. 현재 칩은 filterDisplay/filterUse 조합으로 판단한다.
    const activeChip = state.filterDisplay === 'N' ? 'HIDDEN' : state.filterUse === 'N' ? 'UNUSED' : 'ALL'
    const chip = (key, label, count) =>
      element('button', {
        className: `button menu-chip${activeChip === key ? ' is-active' : ' button-secondary'}`,
        text: `${label} ${count}`,
        attrs: { type: 'button', 'data-action': 'filter-chip', 'data-chip': key, 'aria-pressed': String(activeChip === key) },
      })
    const sortCount = state.sortPending.size
    const addMenu = element('details', { className: 'menu-add-menu' }, [
      element('summary', { className: 'button', text: '메뉴 추가 ▾' }),
      element('div', { className: 'menu-add-list' }, [
        textButton('맨 위에 추가', 'add-root'),
        textButton('같은 단계에 추가', 'add-sibling'),
        textButton('하위에 추가', 'add-child'),
        textButton('선택 메뉴 복사', 'copy-menu'),
      ]),
    ])
    const toolbar = element('div', { className: 'menu-tree-head' }, [
      element('div', { className: 'panel-heading' }, [
        element('h2', { text: `메뉴 목록 (총 ${total}개)`, attrs: { id: 'menu-tree-title' } }),
        addMenu,
      ]),
      element('div', { className: 'menu-chip-row' }, [chip('ALL', '전체', total), chip('HIDDEN', '숨김', hidden), chip('UNUSED', '사용중지', unused), ...(sortCount ? [element('span', { className: 'muted', text: `변경 ${sortCount}건` })] : [])]),
      element('div', { className: 'menu-tree-tools' }, [
        element('div', { className: 'toolbar-group' }, [textButton('위로', 'move-up'), textButton('아래로', 'move-down')]),
        element('div', { className: 'toolbar-group' }, [textButton('전체펼침', 'expand-all'), textButton('전체접기', 'collapse-all')]),
      ]),
      ...(sortCount
        ? [element('div', { className: 'menu-sort-status', attrs: { role: 'status' } }, [
          element('span', { text: `! 순서 변경 ${sortCount}건` }),
          textButton('되돌리기', 'undo-sort'),
          textButton('순서저장', 'save-sort', 'button'),
        ])]
        : []),
    ])
    const rootCollapsed = state.rootCollapsed
    const rootRow = element('div', {
      className: `tree-root${state.selectedId === null ? ' is-selected' : ''}`,
    })
    rootRow.append(
      element('span', { className: 'tree-name-cell' }, [
        element('button', {
          className: 'tree-toggle',
          text: rootCollapsed ? '+' : '−',
          attrs: {
            type: 'button',
            'data-action': 'toggle-root',
            'aria-label': `${currentSystem().name} 메뉴 ${rootCollapsed ? '펼치기' : '접기'}`,
            'aria-expanded': String(!rootCollapsed),
          },
        }),
        element('span', {
          className: `tree-icon is-folder${rootCollapsed ? ' is-closed' : ' is-open'}`,
          attrs: { 'aria-hidden': 'true' },
        }),
        element('span', { className: 'tree-name', text: currentSystem().name }),
      ]),
    )
    const treeList = element('ul', {
      className: 'tree-list',
      attrs: { role: 'tree', 'aria-label': `${currentSystem().name} 메뉴` },
    })
    /**
     * @description 메뉴 한 가지와 하위 항목을 펼침·선택 가능한 트리로 만든다.
     * @사용처 같은 파일의 이벤트·목록 콜백, renderTree().
     */
    // 검색어가 있으면 일치하는 메뉴와 그 상위 메뉴만 남긴다(상위가 안 맞아도 하위 일치 항목이 보이도록).
    const visibleByKeyword = new Set()
    systemMenus().forEach((menu) => {
      if (!matchesKeyword(menu, state.filterKeyword)) return
      for (let cursor = menu; cursor; cursor = systemMenus().find((entry) => entry.id === cursor.parentId)) visibleByKeyword.add(cursor.id)
    })
    const renderBranch = (parentId, depth) => {
      const branchMenus = sortedChildren(parentId).filter((menu) => {
        const displayMatch =
          state.filterDisplay === 'ALL' || menu.displayYn === state.filterDisplay
        const useMatch = state.filterUse === 'ALL' || menu.useYn === state.filterUse
        return displayMatch && useMatch && visibleByKeyword.has(menu.id)
      })
      branchMenus.forEach((menu, index, siblings) => {
        const children = sortedChildren(menu.id)
        const hasChildren = children.length > 0
        const isFolder = hasChildren || !menu.url
        const collapsed = state.collapsedMenuIds.has(menu.id)
        const item = element('li', {
          attrs: {
            role: 'none',
          },
        })
        const row = element('div', {
          className: `tree-row${state.selectedId === menu.id ? ' is-selected' : ''}`,
        })
        row.style.setProperty('--tree-depth', String(depth + 1))
        const nameCell = element('div', {
          className: 'tree-name-cell',
        })
        nameCell.append(
          element('span', {
            className: `tree-branch${index === siblings.length - 1 ? ' is-last' : ''}`,
            attrs: { 'aria-hidden': 'true' },
          }),
        )
        if (hasChildren) {
          nameCell.append(
            element('button', {
              className: 'tree-toggle',
              text: collapsed ? '+' : '−',
              attrs: {
                type: 'button',
                'data-action': 'toggle-menu',
                'data-menu-id': menu.id,
                'aria-label': `${menu.name} 하위 메뉴 ${collapsed ? '펼치기' : '접기'}`,
                'aria-expanded': String(!collapsed),
              },
            }),
          )
        } else {
          nameCell.append(element('span', { className: 'tree-toggle-spacer', attrs: { 'aria-hidden': 'true' } }))
        }
        nameCell.append(
          element('span', {
            className: `tree-icon${isFolder ? ` is-folder ${hasChildren && !collapsed ? 'is-open' : 'is-closed'}` : ' is-file'}`,
            attrs: { 'aria-hidden': 'true' },
          }),
          element('button', {
            className: 'tree-node',
            attrs: {
              type: 'button',
              role: 'treeitem',
              'aria-level': depth + 1,
              'aria-selected': String(state.selectedId === menu.id),
              ...(hasChildren ? { 'aria-expanded': String(!collapsed) } : {}),
              'data-action': 'select-menu',
              'data-menu-id': menu.id,
              title: menu.name,
            },
            text: menu.name,
          }),
        )
        const tags = element('span', { className: 'menu-row-tags' }, [
          badge(menu.type === 'GROUP' ? '폴더' : menu.type === 'LINK' ? '링크' : '화면'),
        ])
        if (menu.sysMenuYn === 'Y' || SYSTEM_MENU_CODES.includes(menu.code)) tags.append(badge('시스템'))
        if (menu.displayYn === 'N') tags.append(badge('숨김'))
        if (menu.useYn === 'N') tags.append(badge('사용중지'))
        nameCell.append(tags)
        row.append(
          nameCell,
        )
        item.append(row)
        if (children.length) {
          const nested = element('ul', {
            attrs: { role: 'group', ...(collapsed ? { hidden: '' } : {}) },
          })
          renderBranch(menu.id, depth + 1).forEach((node) => nested.append(node))
          item.append(nested)
        }
        treeList.append(item)
      })
      return [...treeList.children].slice(-sortedChildren(parentId).length)
    }
    renderBranch(null, 0)
    if (
      state.filterKeyword ||
      state.filterDisplay !== 'ALL' ||
      state.filterUse !== 'ALL'
    ) {
      const hasMatch = [...treeList.querySelectorAll('[data-action="select-menu"]')].length > 0
      if (!hasMatch) {
        treeList.append(
          element('li', { attrs: { role: 'none' } }, [
            element('p', {
              className: 'muted',
              text: '조회 결과가 없습니다. 조건을 바꿔 보세요.',
            }),
          ]),
        )
      }
    }
    const items = element('div', { className: 'tree-browser-content' }, [
      rootRow,
      element('div', { className: 'tree-root-children', attrs: state.rootCollapsed ? { hidden: '' } : {} }, [treeList]),
    ])
    tree.replaceChildren(
      toolbar,
      items,
    )
    const siblings = sortedChildren(selectedMenu()?.parentId ?? null)
    const selectedIndex = siblings.findIndex((menu) => menu.id === state.selectedId)
    const up = tree.querySelector('[data-action="move-up"]')
    tree.querySelector('[data-action="copy-menu"]').disabled = state.selectedId === null
    const down = tree.querySelector('[data-action="move-down"]')
    const addChild = tree.querySelector('[data-action="add-child"]')
    const addSibling = tree.querySelector('[data-action="add-sibling"]')
    up.disabled = selectedIndex <= 0
    down.disabled = selectedIndex < 0 || selectedIndex === siblings.length - 1
    const selected = selectedMenu()
    const selectedLevel = selected ? levelOf(selected.id) : 0
    addChild.disabled = state.selectedId === null || selectedLevel >= 3
    if (addChild.disabled && selectedLevel >= 3) {
      addChild.title = '최대 3단계입니다'
    } else {
      addChild.title = '하위 메뉴 추가'
    }
    addSibling.disabled = state.selectedId === null
  }

  /**
   * @description 현재 항목에 맞는 입력 폼과 저장 동작을 화면에 연결한다.
   * @사용처 같은 파일의 render().
   */
  function renderForm() {
    const menu = selectedMenu()
    const draft = state.draft || (menu ? { ...menu, url: menu.url || '' } : makeDraft(null, 1))
    const isNew = !menu
    const form = element('form', {
      className: 'menu-detail-form',
      attrs: { id: 'menu-detail-form', novalidate: '' },
    })
    const fieldGrid = element('div', { className: 'detail-form-grid' })
    const parentSelect = element('select', {
      className: 'form-control',
      attrs: { id: 'parent-menu-id', name: 'parentId' },
    })
    parentSelect.append(element('option', { text: '최상위 메뉴 (없음)', attrs: { value: '' } }))
    const descendants = new Set()
    /**
     * @description 선택 메뉴의 하위 메뉴를 모아 계층 편집 대상을 계산한다.
     * @사용처 같은 파일의 이벤트·목록 콜백, renderForm().
     */
    const collectDescendants = (id) => {
      systemMenus()
        .filter((entry) => entry.parentId === id)
        .forEach((entry) => {
          descendants.add(entry.id)
          collectDescendants(entry.id)
        })
    }
    if (menu) collectDescendants(menu.id)
    systemMenus()
      .filter((entry) => entry.id !== menu?.id && !descendants.has(entry.id))
      .sort(compareMenus)
      .forEach((entry) => {
        const option = element('option', {
          text: `${entry.name} (ID: ${entry.id})`,
          attrs: { value: entry.id },
        })
        option.selected = String(draft.parentId ?? '') === String(entry.id)
        parentSelect.append(option)
      })
    parentSelect.querySelector('option[value=""]').selected = draft.parentId === null
    // 상위메뉴는 이름만 보여 주고(읽기 전용), 값은 숨긴 select 에 둔다. [변경] 팝업이 select 값과 이름을 함께 바꾼다.
    parentSelect.hidden = true
    const parentName = element('span', { className: 'form-field-value', attrs: { id: 'lblParentName' } })
    const showParentName = () => { parentName.textContent = parentSelect.selectedOptions[0]?.textContent.replace(/ \(ID: \d+\)$/, '') || '최상위 메뉴' }
    const parentControl = element('div', { className: 'menu-inline-control' }, [
      parentName,
      parentSelect,
      uiButton('변경', {
        className: 'button button-secondary',
        attrs: { id: 'btnChangeParent', 'data-action': 'change-parent', ...(isNew ? { disabled: '' } : {}) },
      }),
    ])
    showParentName()
    const code = inputControl({
      id: 'menu-code',
      name: 'code',
      maxLength: 80,
      placeholder: '예: UOM_USER_MGT',
    })
    code.value = draft.code
    code.required = true
    code.readOnly = !isNew
    code.title = '시스템 안에서 중복할 수 없습니다. 영문 대문자, 숫자, 밑줄만 3~80자로 사용해 주세요.'
    code.pattern = '[A-Z][A-Z0-9_]{2,79}'
    const name = inputControl({
      id: 'menu-name',
      name: 'name',
      maxLength: 100,
      placeholder: '메뉴명을 입력하세요',
    })
    name.value = draft.name
    name.required = true
    name.title = '1~100자이며 앞뒤 공백은 저장할 때 제거됩니다.'
    const url = inputControl({
      id: 'menu-url',
      name: 'url',
      maxLength: 255,
      placeholder: '예: /admin/uom/user-mgt',
    })
    url.value = draft.url || ''
    url.title = 'PAGE 또는 POPUP은 /로 시작하는 내부 경로, LINK는 https://로 시작하는 외부 주소를 입력합니다.'
    const icon = inputControl({
      id: 'menu-icon',
      name: 'icon',
      maxLength: 50,
      placeholder: '예: user',
    })
    icon.value = draft.icon || ''
    icon.title = '레벨 1·2 메뉴에 사용하는 아이콘 코드입니다.'
    const iconControl = element('div', { className: 'menu-inline-control menu-icon-control' }, [
      icon,
      uiButton('선택', { className: 'button button-secondary', attrs: { id: 'btnIconPick', disabled: '', title: '아이콘 목록은 확인 필요 항목입니다.' } }),
    ])
    const description = element('textarea', {
      className: 'form-control',
      attrs: { id: 'menu-desc', name: 'description', maxlength: '300', rows: '3', placeholder: '메뉴 설명을 입력하세요' },
      text: draft.description || '',
    })
    description.title = '0~300자 메뉴 설명입니다.'
    const sort = inputControl({ id: 'menu-sort', name: 'sort', type: 'number', min: 1 })
    sort.value = String(draft.sort || 1)
    sort.required = true
    sort.title = '같은 부모 메뉴 안에서 사용하는 정렬순서입니다. 일반적으로 위로/아래로 버튼을 사용해 변경합니다.'
    const menuType = radioGroup(
      'menuType',
      [
        ['GROUP', '폴더'],
        ['PAGE', '화면'],
        ['LINK', '링크'],
      ],
      draft.type || (draft.url ? 'PAGE' : 'GROUP'),
    )
    if (menu && systemMenus().some((entry) => entry.parentId === menu.id)) {
      menuType.querySelectorAll('input').forEach((radio) => { radio.disabled = !radio.checked })
      menuType.title = '하위 메뉴가 있으면 메뉴유형을 바꿀 수 없습니다.'
    }
    const menuCodeField = field(
      '메뉴코드',
      code,
      undefined,
    )
    const menuNameField = field('메뉴명', name)
    menuCodeField.classList.add('is-required')
    menuNameField.classList.add('is-required')
    const urlField = field(
      '화면 경로 (URL)',
      url,
    )
    const codeError = element('span', {
      className: 'field-error',
      attrs: { 'data-field-error': 'code' },
    })
    const nameError = element('span', {
      className: 'field-error',
      attrs: { 'data-field-error': 'name' },
    })
    const urlError = element('span', {
      className: 'field-error',
      attrs: { 'data-field-error': 'url' },
    })
    menuCodeField.append(codeError)
    menuNameField.append(nameError)
    urlField.append(urlError)
    const sortField = field('정렬순서', sort)
    const display = radioGroup(
      'displayYn',
      [
        ['Y', '표시'],
        ['N', '숨김'],
      ],
      draft.displayYn,
    )
    display.title = '숨김이면 LNB에서 제외되지만 권한이 있으면 버튼과 URL로 열 수 있습니다.'
    const descriptionCounter = element('small', { className: 'muted', attrs: { 'aria-live': 'polite' }, text: `(${(draft.description || '').length}/300)` })
    description.addEventListener('input', () => { descriptionCounter.textContent = `(${description.value.length}/300)` })
    // [표준] 설명 입력칸 + 글자 수는 같은 행, 입력칸은 최대 폭 (.form-inline-fill)
    const descriptionField = field('메뉴설명', element('div', { className: 'form-inline-fill' }, [description, descriptionCounter]))
    descriptionField.classList.add('menu-wide-field')
    const extraSettings = element('details', { className: 'menu-extra-settings menu-wide-field' }, [
      element('summary', { text: '추가설정 (정렬순서, 아이콘)' }),
      element('div', { className: 'detail-form-grid' }, [sortField, field('아이콘', iconControl)]),
    ])
    const typeField = field('메뉴유형', menuType) // 메뉴유형은 한 행 전체
    const parentField = field('상위메뉴', parentControl) // 상위메뉴는 메뉴유형 다음 행
    typeField.classList.add('menu-wide-field')
    parentField.classList.add('menu-wide-field')
    fieldGrid.append(
      menuNameField,
      menuCodeField,
      typeField,
      parentField,
      descriptionField,
      extraSettings,
    )
    /**
     * @description 메뉴 유형에 따라 URL 입력값과 관련 컨트롤 상태를 조정한다.
     * @사용처 같은 파일의 이벤트·목록 콜백, renderForm().
     */
    const updateUrlState = () => {
      const type = form.querySelector('input[name="menuType"]:checked')?.value || 'PAGE'
      url.disabled = type === 'GROUP'
      url.placeholder = type === 'LINK' ? 'https://example.com' : '예: /admin/uom/user-mgt'
      if (type === 'GROUP') url.value = ''
    }
    form.addEventListener('change', (event) => {
      if (event.target.name === 'menuType') updateUrlState()
    })
    form.append(
      element('div', { className: 'panel-heading' }, [element('h3', { className: 'section-title', text: '1 기본정보' }), element('small', { className: 'muted', text: '* 필수입력' })]),
      fieldGrid,
    )
    updateUrlState()
    const programPicker = uiButton('찾기', { className: 'button button-secondary', attrs: { id: 'btnProgPick', 'data-action': 'pick-program' } })
    const programClear = uiButton('연결 해제', { className: 'button button-secondary', attrs: { id: 'btnProgClear', 'data-action': 'clear-program' } })
    const programCode = menu?.code || '-'
    const programName = menu?.name || '-'
    const screenUrl = menu?.url || '화면 URL 없음'
    const linkField = field('링크 주소', url)
    linkField.hidden = true
    const programSection = element('section', { className: 'menu-program-section' }, [
      element('div', { className: 'panel-heading' }, [
        element('h3', { className: 'section-title', text: '2 연결 화면' }),
        element('a', { className: 'text-button text-button-link', text: '프로그램 관리로 이동', attrs: { href: href('/admin/program'), 'data-router-link': '' } }),
      ]),
      linkField,
      element('div', { className: 'menu-program-grid' }, [
        field('연결 프로그램', element('div', { className: 'menu-inline-control' }, [
          element('input', { className: 'form-control', attrs: { id: 'txtProg', value: menu ? `${programCode} / ${programName}` : '', readonly: '' } }),
          programPicker,
          programClear,
        ])),
        field('화면 주소', element('span', { className: 'form-field-value', attrs: { id: 'lblScreenUrl' }, text: screenUrl })),
        field('쓸 수 있는 작업', element('span', { className: 'menu-support-buttons', text: '조회, 등록, 수정, 엑셀  (이 화면에 없는 작업: 삭제)' })),
        field('권한 받은 대상', element('span', { text: '역할 4개 / 사용자 27명', attrs: { id: 'lblGrantSummary' } })),
        element('div', { className: 'menu-link-row' }, [
          element('a', { className: 'text-button text-button-link', text: '메뉴 권한 설정', attrs: { href: `${href('/admin/amm/menu-auth')}?sys_id=${encodeURIComponent(state.sysId)}&menu_id=${encodeURIComponent(menu?.id || '')}`, target: '_blank', rel: 'noopener' } }),
          element('a', { className: 'text-button text-button-link', text: '사용자 화면 미리보기', attrs: { href: `${href('/admin/amm/menu-auth')}?tab=preview&menu_id=${encodeURIComponent(menu?.id || '')}`, 'data-router-link': '', target: '_blank', rel: 'noopener' } }),
        ]),
      ]),
    ])
    const updateProgramSection = () => {
      const type = form.querySelector('input[name="menuType"]:checked')?.value || 'PAGE'
      programSection.hidden = type === 'GROUP'
      linkField.hidden = type !== 'LINK'
      const programGrid = programSection.querySelector('.menu-program-grid')
      if (programGrid) programGrid.hidden = type === 'LINK'
    }
    form.addEventListener('change', (event) => { if (event.target.name === 'menuType') updateProgramSection() })
    updateProgramSection()
    const systemLock = inputControl({ id: 'chkSystemMenu', name: 'systemMenu', type: 'checkbox' })
    systemLock.checked = menu?.sysMenuYn === 'Y' || SYSTEM_MENU_CODES.includes(menu?.code)
    systemLock.dataset.initial = String(systemLock.checked)
    systemLock.title = '시스템 관리자만 변경할 수 있으며 삭제, 사용중지, 이동을 잠급니다.'
    // 사용 여부는 하단 [사용중지]/[다시 사용] 버튼이 바꾼다(저장 때 함께 반영). 값은 숨은 입력칸에 둔다.
    const useValue = element('input', { attrs: { type: 'hidden', name: 'useYn', value: draft.useYn || 'Y' } })
    const lockField = field('시스템 메뉴', element('label', { className: 'form-radio' }, [systemLock, element('span', { text: '잠금' })]), '잠그면 삭제, 사용중지, 이동을 할 수 없습니다.')
    const stateSection = element('section', { className: 'menu-state-section' }, [
      element('h3', { className: 'section-title', text: '3 표시 설정' }),
      field('왼쪽 메뉴', display, '숨김은 왼쪽 메뉴에서만 빠지고 주소로는 열립니다.'),
      lockField,
      useValue,
    ])
    form.append(programSection, stateSection)
    const isUnused = draft.useYn === 'N'
    const useToggle = textButton(isUnused ? '다시 사용' : '사용중지', 'toggle-use')
    useToggle.disabled = isNew
    const historyButton = uiButton('변경이력', { className: 'button button-secondary', attrs: { id: 'btnHistory', 'data-action': 'show-history', ...(isNew ? { disabled: '' } : {}) } })
    const actions = element('div', { className: 'menu-detail-actions' }, [
      element('div', { className: 'menu-detail-actions-left' }, [historyButton, useToggle, textButton('메뉴 삭제', 'delete-menu', 'button button-danger')]),
      ...(menu && sortedChildren(menu.id).length ? [element('span', { className: 'menu-delete-reason', text: `! 하위 메뉴 ${sortedChildren(menu.id).length}개가 있어 삭제할 수 없습니다.` })] : []),
      element('div', { className: 'form-actions-end' }, [
        element('span', { className: 'muted', attrs: { id: 'lblChangeCount', role: 'status' }, text: state.dirty ? '변경 있음' : '' }),
        textButton('취소', 'reset-form'),
        element('button', { className: 'button', text: '저장', attrs: { type: 'submit', form: 'menu-detail-form', 'data-action': 'save-menu' } }),
      ]),
    ])
    actions.querySelector('[data-action="delete-menu"]').disabled = isNew
    actions.querySelector('[data-action="save-menu"]').disabled = !isNew && !state.dirty
    actions.querySelector('[data-action="reset-form"]').disabled = !isNew && !state.dirty
    footerHost.replaceChildren(actions)
    // 제목 줄: 이름(메뉴 ID) + 유형·표시·사용 배지, 위치(상위 경로·하위 개수), 최종수정
    const pathNames = []
    for (let cursor = menu; cursor; cursor = systemMenus().find((entry) => entry.id === cursor.parentId)) pathNames.unshift(cursor.name)
    const typeLabel = draft.type === 'GROUP' ? '폴더' : draft.type === 'LINK' ? '링크' : '화면'
    detail.replaceChildren(
      element('div', { className: 'menu-detail-head' }, [
        element('h2', { attrs: { id: 'menu-detail-title' } }, menu
          ? [`${menu.name} (${menu.id}) `, badge(typeLabel), ' ', badge(draft.displayYn === 'N' ? '숨김' : '표시'), ' ', badge(isUnused ? '사용중지' : '사용')]
          : ['신규 메뉴 (저장 전)']),
        element('p', { className: 'muted', text: menu ? `위치: ${pathNames.slice(0, -1).join(' > ') || '최상위'}     하위 ${sortedChildren(menu.id).length}개` : '메뉴 ID는 저장할 때 서버가 정합니다.' }),
        element('p', { className: 'muted', attrs: { id: 'lblLastModified' }, text: menu ? `최종수정 ${menu.updatedBy || '-'} ${menu.updatedAt || '-'}` : '' }),
      ]),
      form,
    )
  }

  /**
   * @description 현재 상태를 기준으로 화면 표시와 선택·작업 상태를 갱신한다.
   * @사용처 같은 파일의 loadRemoteDetail(), loadRemoteMenus(), loadRemoteSystems().
   */
  function render() {
    systemSelect.value = state.sysId
    renderTree()
    renderForm()
    liveMessage.textContent = state.message
    liveMessage.classList.toggle('is-error', state.messageKind === 'alert')
    liveMessage.setAttribute('role', state.messageKind === 'alert' ? 'alert' : 'status')
  }

  /**
   * @description 선택과 편집 상태를 초기화하고 신규 메뉴 초안을 준비한다.
   * @사용처 같은 파일의 handleClick().
   */
  function startNew(parentId) {
    if (
      state.dirty &&
      !window.confirm('작성 중인 변경 내용을 버리고 새 메뉴를 작성하시겠습니까?')
    ) {
      return
    }
    const nextSort = (sortedChildren(parentId).length + 1) * 10
    state.selectedId = null
    state.draft = makeDraft(parentId, nextSort)
    state.dirty = false
    showMessage('새 메뉴 정보를 입력한 뒤 저장해 주세요.')
    render()
    page.querySelector('#menu-code').focus()
  }

  /**
   * @description 메뉴 주소가 화면에서 허용하는 내부 URL 형식인지 검사한다.
   * @사용처 같은 파일의 handleSave().
   */
  function isValidUrl(value) {
    return !value || (/^\/(?!\/)/.test(value) && !/[\\\s#]/.test(value))
  }

  /**
   * @description 외부 링크 입력이 허용한 URL 형식인지 검사한다.
   * @사용처 같은 파일의 handleSave().
   */
  function isValidExternalUrl(value) {
    try {
      return new URL(value).protocol === 'https:'
    } catch {
      return false
    }
  }

  /**
   * @description 메뉴 입력값과 계층 조건을 검증한 뒤 신규·수정 내용을 저장한다.
   * @사용처 같은 파일의 mount(), 이벤트·목록 콜백에서 참조.
   */
  async function handleSave(event) {
    event.preventDefault()
    const form = event.target
    if (form.tagName !== 'FORM' || form.hasAttribute('data-menu-search')) return
    const formData = new FormData(form)
    const values = {
      code: String(formData.get('code')).trim(),
      name: String(formData.get('name')).trim(),
      type: String(formData.get('menuType') || 'PAGE'),
      url: String(formData.get('url') ?? '').trim(),
      icon: String(formData.get('icon') ?? '').trim(),
      description: String(formData.get('description') ?? '').trim(),
      parentId: formData.get('parentId') ? Number(formData.get('parentId')) : null,
      sort: Number(formData.get('sort')),
      displayYn: String(formData.get('displayYn')),
      useYn: String(formData.get('useYn')),
    }
    /**
     * @description 잘못된 입력 필드에 오류 문구와 오류 표시 상태를 적용한다.
     * @사용처 같은 파일의 handleSave().
     */
    const setFieldError = (name, message = '') => {
      const error = form.querySelector(`[data-field-error="${name}"]`)
      if (error) error.textContent = message
      const control = form.elements.namedItem(name)
      control?.setAttribute('aria-invalid', String(Boolean(message)))
    }
    setFieldError('code')
    setFieldError('name')
    setFieldError('url')
    if (
      !isRequired(values.name) ||
      !isRequired(values.code) ||
      !Number.isInteger(values.sort) ||
      values.sort < 1
    ) {
      if (!isRequired(values.code)) setFieldError('code', '메뉴 코드를 입력해 주세요.')
      if (!isRequired(values.name)) setFieldError('name', '메뉴명을 입력해 주세요.')
      showMessage('메뉴 코드, 메뉴명, 올바른 정렬 순서를 입력해 주세요.', 'alert')
      return
    }
    if (!/^[A-Z][A-Z0-9_]{2,79}$/.test(values.code)) {
      setFieldError('code', '영문 대문자, 숫자, 밑줄로 3~80자를 입력해 주세요.')
      showMessage('메뉴 코드는 영문 대문자, 숫자, 밑줄로 3~80자를 입력해 주세요.', 'alert')
      return
    }
    if (
      !hasMaxLength(values.name, 100) ||
      !hasMaxLength(values.url, 255) ||
      !hasMaxLength(values.icon, 50) ||
      !hasMaxLength(values.description, 300)
    ) {
      showMessage('메뉴명, 화면 경로 또는 아이콘 코드의 최대 길이를 확인해 주세요.', 'alert')
      return
    }
    const menu = selectedMenu()
    if (menu && !state.gate) {
      const moved = values.parentId !== menu.parentId
      const lockInput = form.querySelector('#chkSystemMenu')
      const lockChanged = lockInput && String(lockInput.checked) !== lockInput.dataset.initial
      if (moved) {
        const parentName = (id) => systemMenus().find((entry) => entry.id === id)?.name ?? '최상위'
        openReasonDialog(helpModal, {
          title: '상위메뉴 이동 저장',
          lines: [`${menu.name} 메뉴와 하위 메뉴 ${sortedChildren(menu.id).length}개를 옮깁니다.`, `이동  ${parentName(menu.parentId)} -> ${parentName(values.parentId)}`, '메뉴 ID 는 저장할 때 서버가 새로 정합니다. 역할 권한과 즐겨찾기는 새 메뉴 ID 로 그대로 옮겨집니다.'],
          quick: ['조직 개편', '메뉴 정리'],
          reasonLabel: '이동 사유',
          confirmText: '이동 저장',
          onConfirm: () => { state.gate = true; form.requestSubmit() },
        })
        return
      }
      if (lockChanged) {
        openReasonDialog(helpModal, {
          title: '시스템 메뉴 잠금 변경',
          lines: [`${menu.name} (${menu.id}) 메뉴의 잠금을 ${lockInput.checked ? '설정' : '해제'}합니다.`, '해제하면 삭제, 사용중지, 이동을 할 수 있습니다. 작업이 끝나면 다시 잠가 주세요.'],
          quick: ['메뉴 구조 개편 작업', '작업 완료 후 다시 잠금'],
          reasonLabel: '변경 사유',
          confirmText: lockInput.checked ? '잠금 설정' : '잠금 해제',
          onConfirm: () => { state.gate = true; form.requestSubmit() },
        })
        return
      }
    }
    state.gate = false
    const duplicate = systemMenus().some(
      (entry) => entry.id !== menu?.id && entry.code.toLowerCase() === values.code.toLowerCase(),
    )
    if (duplicate) {
      setFieldError('code', '같은 시스템에서 이미 사용 중인 메뉴 코드입니다.')
      showMessage('같은 시스템에서 이미 사용 중인 메뉴 코드입니다.', 'alert')
      page.querySelector('#menu-code').focus()
      return
    }
    if (values.type === 'GROUP') values.url = ''
    const invalidScreen = ['PAGE', 'POPUP'].includes(values.type) && !isRequired(values.url)
    const invalidInternal = ['PAGE', 'POPUP'].includes(values.type) && !isValidUrl(values.url)
    const invalidExternal = values.type === 'LINK' && !isValidExternalUrl(values.url)
    if (invalidScreen || invalidInternal || invalidExternal) {
      const message = invalidExternal
        ? '외부링크는 https://로 시작하는 주소를 입력해 주세요.'
        : '화면형 메뉴는 /로 시작하는 내부 경로를 입력해 주세요.'
      setFieldError('url', message)
      showMessage(message, 'alert')
      page.querySelector('#menu-url').focus()
      return
    }
    if (values.parentId !== null) {
      const parent = systemMenus().find((entry) => entry.id === values.parentId)
      if (!parent || parent.id === menu?.id) {
        showMessage('선택한 상위 메뉴를 확인해 주세요.', 'alert')
        return
      }
    }
    if (!preview) {
      const saveButton = page.querySelector('[data-action="save-menu"]')
      saveButton.disabled = true
      try {
        const payload = menuPayload(values, menu)
        const response = menu
          ? await api.updateMenu(state.sysId, menu.id, payload)
          : await api.createMenu(state.sysId, payload)
        const data = response === null ? {} : unwrap(response)
        const savedId = data.menuId ?? data.menu_id ?? data.id ?? menu?.id
        showMessage(`메뉴 “${values.name}” 정보를 저장했습니다.`)
        await loadRemoteMenus('', savedId)
      } catch (error) {
        if (!signal?.aborted) {
          showMessage(error.message || '메뉴 정보를 저장하지 못했습니다.', 'alert')
        }
      } finally {
        saveButton.disabled = false
      }
      return
    }
    let savedId = menu?.id
    try {
      if (!menu) savedId = nextPreviewMenuId(values.parentId, state.menus)
      else if (menu.parentId !== values.parentId) {
        const subtree = [menu]
        for (let index = 0; index < subtree.length; index++) {
          state.menus
            .filter((entry) => entry.parentId === subtree[index].id)
            .forEach((entry) => {
              if (subtree.includes(entry)) throw new Error('상위 메뉴의 순환 관계를 확인해 주세요.')
              subtree.push(entry)
            })
        }
        if (subtree.some((entry) => entry.id === values.parentId))
          throw new Error('하위 메뉴로 이동할 수 없습니다.')
        const mapping = new Map()
        const occupied = [...state.menus]
        for (const entry of subtree) {
          const parentId = entry.id === menu.id ? values.parentId : mapping.get(entry.parentId)
          const id = nextPreviewMenuId(parentId, occupied)
          mapping.set(entry.id, id)
          occupied.push({ id })
        }
        savedId = mapping.get(menu.id)
        state.menus = state.menus.map((entry) => ({
          ...entry,
          id: mapping.get(entry.id) ?? entry.id,
          parentId:
            entry.id === menu.id
              ? values.parentId
              : (mapping.get(entry.parentId) ?? entry.parentId),
        }))
        state.selectedId = savedId
      }
    } catch (error) {
      showMessage(error.message, 'alert')
      return
    }
    const now = new Date().toLocaleString('sv-SE').replace('T', ' ')
    const saved = {
      ...(menu || {}),
      ...values,
      id: savedId,
      sysId: state.sysId,
      url: values.url || null,
      createdAt: menu?.createdAt || now,
      createdBy: menu?.createdBy || 'admin',
      updatedAt: now,
      updatedBy: 'admin',
    }
    const previousParentId = menu?.parentId
    if (menu) {
      state.menus = state.menus.map((entry) => (entry.id === savedId ? saved : entry))
    } else {
      state.menus = [...state.menus, saved]
      state.selectedId = saved.id
    }
    state.draft = null
    state.dirty = false
    if (menu && previousParentId !== saved.parentId) normalizeSiblings(previousParentId)
    normalizeSiblings(saved.parentId)
    state.savedMenus = state.menus.map((entry) => ({ ...entry }))
    showMessage(`메뉴 “${saved.name}” 정보를 저장했습니다. (미리보기 데이터)`)
    render()
  }

  /**
   * @description 같은 부모 아래 메뉴의 순서를 다시 맞춘다.
   * @사용처 같은 파일의 handleSave(), handleClick().
   */
  function normalizeSiblings(parentId) {
    sortedChildren(parentId).forEach((menu, index) => {
      menu.sort = (index + 1) * 10
    })
  }

  /**
   * @description 메뉴 화면의 클릭 대상을 구분해 선택·신규·저장·삭제 등 동작으로 전달한다.
   * @사용처 같은 파일의 mount(), 이벤트·목록 콜백에서 참조.
   */
  async function handleClick(event) {
    const button = event.target.closest('button[data-action]')
    if (!button || !page.contains(button) || button.disabled) return
    const action = button.dataset.action
    // [메뉴 추가 ▾] 목록은 항목을 고르면 닫는다.
    page.querySelectorAll('details.menu-add-menu[open]').forEach((box) => box.removeAttribute('open'))
    if (action === 'filter-chip') {
      const chip = button.dataset.chip
      state.filterDisplay = chip === 'HIDDEN' ? 'N' : 'ALL'
      state.filterUse = chip === 'UNUSED' ? 'N' : 'ALL'
      renderTree()
      return
    }
    if (action === 'undo-sort') {
      state.menus = state.savedMenus.map((entry) => ({ ...entry }))
      state.sortPending.clear()
      showMessage('순서 변경을 되돌렸습니다.')
      render()
      return
    }
    if (action === 'expand-all' || action === 'collapse-all') {
      state.rootCollapsed = action === 'collapse-all'
      state.collapsedMenuIds = new Set(action === 'collapse-all' ? systemMenus().map((menu) => menu.id) : [])
      renderTree()
      tree.querySelector(`[data-action="${action}"]`)?.focus()
      return
    }
    if (action === 'add-root') {
      startNew(null)
      return
    }
    if (action === 'toggle-root') {
      state.rootCollapsed = !state.rootCollapsed
      renderTree()
      tree.querySelector('[data-action="toggle-root"]').focus()
      return
    }
    if (action === 'toggle-menu') {
      const menuId = Number(button.dataset.menuId)
      if (state.collapsedMenuIds.has(menuId)) state.collapsedMenuIds.delete(menuId)
      else state.collapsedMenuIds.add(menuId)
      renderTree()
      tree.querySelector(`[data-action="toggle-menu"][data-menu-id="${menuId}"]`).focus()
      return
    }
    if (action === 'show-help') {
      const content = element('div', { className: 'menu-help-content' }, [
        element('h3', { text: '1. 화면설명' }),
        element('p', { text: '시스템별 좌측 메뉴(LNB) 트리와 메뉴 이름, 순서, 표시/사용 상태, 연결 화면을 관리합니다.' }),
        element('p', { text: '메뉴 ID는 저장할 때 서버가 9자리로 발급하며 최대 3단계까지 등록할 수 있습니다.' }),
        element('h3', { text: '2. 사용법' }),
        element('ol', {}, [
          element('li', { text: '시스템을 고르고 조회를 누릅니다.' }),
          element('li', { text: '트리에서 기준 메뉴를 선택한 뒤 최상위, 같은단계 또는 하위를 누릅니다.' }),
          element('li', { text: '메뉴명, 메뉴코드, 유형을 입력하고 화면연결형이면 프로그램을 연결합니다.' }),
          element('li', { text: '표시/사용 상태를 정한 뒤 저장을 누릅니다.' }),
          element('li', { text: '위로/아래로 순서를 바꾼 뒤 순서저장을 누릅니다.' }),
        ]),
        element('h3', { text: '3. 기호 설명' }),
        element('p', { text: '[G] 폴더형  [P] 화면연결형  [L] 링크형  <숨김> LNB 비노출  <미사용> 접근 차단  * 미저장' }),
      ])
      const close = element('div', { className: 'modal-actions' }, [
        element('button', { className: 'button', text: '닫기', attrs: { type: 'button', 'data-action': 'close-help' } }),
      ])
      content.append(close)
      helpModal.open('도움말 메뉴 관리 (AMM_MENU_TREE)', content)
      return
    }
    if (action === 'close-help') {
      helpModal.close()
      page.querySelector('#btnHelp')?.focus()
      return
    }
    if (action === 'close-delete') {
      helpModal.close()
      page.querySelector('[data-action="delete-menu"]')?.focus()
      return
    }
    if (action === 'refresh-cache') {
      if (!preview) {
        try {
          const data = await request('amm/menus/cache/refresh', {
            method: 'POST',
            body: { sys_id: state.sysId },
            useResponseMessage: true,
          })
          void data
          showMessage('메뉴 캐시를 갱신했습니다.')
          const status = page.querySelector('#lblCacheStatus')
          if (status) status.textContent = '메뉴 캐시: 최신'
        } catch (error) {
          showMessage(error.message || '메뉴 캐시를 갱신하지 못했습니다.', 'alert')
        }
      } else {
        showMessage('메뉴 캐시를 갱신했습니다. (미리보기 데이터)')
      }
      return
    }
    if (action === 'change-parent') {
      const menu = selectedMenu()
      if (!menu) { showMessage('저장된 메뉴만 상위메뉴를 바꿀 수 있습니다.', 'alert'); return }
      const select = detail.querySelector('#parent-menu-id')
      const depthBelow = (id) => Math.max(0, ...systemMenus().filter((entry) => entry.parentId === id).map((entry) => 1 + depthBelow(entry.id)))
      openParentPicker(helpModal, {
        menu,
        menus: systemMenus(),
        currentParentId: Number(select.value) || null,
        childDepth: depthBelow(menu.id),
        isSystem: (entry) => entry.sysMenuYn === 'Y' || SYSTEM_MENU_CODES.includes(entry.code),
        onPick: (parentId) => {
          select.value = parentId === null ? '' : String(parentId)
          detail.querySelector('#lblParentName').textContent = select.selectedOptions[0]?.textContent.replace(/ \(ID: \d+\)$/, '') || '최상위 메뉴'
          markDirty()
        },
      })
      return
    }
    if (action === 'pick-program') {
      const urlInput = detail.querySelector('#menu-url')
      const currentCode = selectedMenu()?.code || ''
      const programs = routes
        .filter((route) => route.path && !route.hidden && route.code)
        .map((route) => ({ code: route.code, title: route.title, path: route.path, linked: systemMenus().filter((entry) => entry.code === route.code || entry.url === route.path).length }))
      openProgramPicker(helpModal, {
        programs,
        currentCode,
        onPick: (program) => {
          urlInput.value = program.path
          detail.querySelector('#txtProg').value = `${program.title} (${program.code})`
          detail.querySelector('#lblScreenUrl').textContent = program.path
          markDirty()
        },
      })
      return
    }
    if (action === 'clear-program') {
      detail.querySelector('#menu-url').value = ''
      detail.querySelector('#txtProg').value = ''
      detail.querySelector('#lblScreenUrl').textContent = '화면 주소 없음'
      markDirty()
      return
    }
    if (action === 'show-history') {
      const menu = selectedMenu()
      if (menu) openHistoryDialog(helpModal, menu, api ? async (query) => unwrap(await api.histories(menu.id, query, signal)) : null)
      return
    }
    if (action === 'toggle-use') {
      const menu = selectedMenu()
      const input = detail.querySelector('input[name="useYn"]')
      if (!menu || !input) return
      const next = input.value === 'Y' ? 'N' : 'Y'
      if (next === 'N' && (menu.sysMenuYn === 'Y' || SYSTEM_MENU_CODES.includes(menu.code))) {
        showMessage('시스템 메뉴는 사용중지할 수 없습니다. 잠금을 먼저 풀어 주세요.', 'alert')
        return
      }
      const apply = (reasonText) => {
        input.value = next
        markDirty()
        showMessage(`사유: ${reasonText}. 하단 【저장】을 누르면 ${next === 'N' ? '사용중지' : '다시 사용'}가 반영됩니다.`)
        detail.querySelector('.menu-detail-form')?.requestSubmit()
      }
      if (next === 'Y') { apply('다시 사용'); return }
      const showImpact = async () => {
        const impact = api ? unwrap(await api.impact(menu.id, 'UNUSE', signal)) : null
        if (signal?.aborted || selectedMenu()?.id !== menu.id) return
        const childCount = impact?.descendant_cnt ?? systemMenus().filter((entry) => entry.parentId === menu.id).length
        openReasonDialog(helpModal, {
        title: '메뉴 사용중지',
        lines: [
          `${menu.name} (${menu.id}) 메뉴를 사용중지합니다.`,
          `함께 중지되는 하위 메뉴  ${childCount}개`,
          ...(impact ? ['연결 역할 ' + impact.author_cnt + '개 · 영향 사용자 ' + impact.user_cnt + '명'] : []),
        ],
        quick: ['조직 개편', '화면 개편 중', '업무 종료'],
        reasonLabel: '중지 사유',
        confirmText: '사용중지',
        footnote: '[다시 사용]을 누르면 되돌릴 수 있습니다.',
        onConfirm: apply,
      })
      }
      void showImpact().catch((error) => { if (!signal?.aborted) showMessage(error.message, 'alert') })
      return
    }
    if (action === 'copy-menu') {
      const menu = selectedMenu()
      if (!menu) return
      if (state.dirty && !window.confirm('작성 중인 변경 내용을 버리고 메뉴를 복사하시겠습니까?')) return
      state.selectedId = null
      state.draft = {
        ...menu,
        id: null,
        code: '',
        name: `${menu.name}(복사)`,
        sort: (sortedChildren(menu.parentId).length + 1) * 10,
        createdAt: '',
        createdBy: '',
        updatedAt: '',
        updatedBy: '',
        version: null,
      }
      state.dirty = true
      showMessage('현재 메뉴를 복사해 신규 입력 모드로 전환했습니다.')
      render()
      page.querySelector('#menu-code')?.focus()
      return
    }
    if (action === 'refresh-menu') {
      if (!preview) {
        await loadRemoteMenus('', state.selectedId)
        return
      }
      state.menus = state.savedMenus.map((entry) => ({ ...entry }))
      state.draft = null
      state.dirty = false
      showMessage('마지막 저장 상태로 메뉴 정보를 새로고침했습니다.')
      render()
      return
    }
    if (action === 'select-menu') {
      const menu = systemMenus().find((entry) => entry.id === Number(button.dataset.menuId))
      if (!menu) return
      const openMenu = async () => {
        state.selectedId = menu.id
        state.draft = null
        state.dirty = false
        state.message = ''
        render()
        if (!preview) await loadRemoteDetail(menu.id)
      }
      if (state.dirty) { openUnsavedDialog(helpModal, changedLabels().length, openMenu); return }
      await openMenu()
      return
    }
    if (action === 'add-child') {
      startNew(state.selectedId)
      return
    }
    if (action === 'add-sibling') {
      const menu = selectedMenu()
      startNew(menu?.parentId ?? null)
      return
    }
    if (action === 'reset-form') {
      if (state.dirty && !window.confirm('입력한 변경 내용을 초기화하시겠습니까?')) return
      state.menus = state.savedMenus.map((entry) => ({ ...entry }))
      state.draft = null
      state.dirty = false
      showMessage('변경 내용을 초기화했습니다.')
      render()
      return
    }
    if (action === 'move-up' || action === 'move-down') {
      const menu = selectedMenu()
      if (!menu) return
      const siblings = sortedChildren(menu.parentId)
      const index = siblings.findIndex((entry) => entry.id === menu.id)
      const adjacent = siblings[index + (action === 'move-up' ? -1 : 1)]
      if (!adjacent) return
      ;[menu.sort, adjacent.sort] = [adjacent.sort, menu.sort]
      normalizeSiblings(menu.parentId)
      const reordered = sortedChildren(menu.parentId)
      state.sortPending.set(
        String(menu.parentId ?? 'root'),
        reordered.map((entry) => ({ id: entry.id, sort: entry.sort, version: entry.version ?? null })),
      )
      if (!preview) {
        showMessage(`“${menu.name}” 메뉴 순서가 변경되었습니다. 순서저장을 누르세요.`)
      } else {
        showMessage(`“${menu.name}” 메뉴 순서가 변경되었습니다. 저장 전 변경사항을 확인해 주세요.`)
      }
      render()
      return
    }
    if (action === 'save-sort') {
      if (!state.sortPending.size) return
      const items = [...state.sortPending.values()].flat().map((item, index) => ({
        id: item.id,
        sort_ordr: (index + 1) * 10,
        version: item.version,
      }))
      if (!preview) {
        try {
          await api.reorderMenus(state.sysId, { items })
          state.sortPending.clear()
          state.savedMenus = state.menus.map((entry) => ({ ...entry }))
          state.dirty = false
          showMessage('메뉴 순서를 저장했습니다.')
        } catch (error) {
          state.menus = state.savedMenus.map((entry) => ({ ...entry }))
          state.sortPending.clear()
          showMessage(error.message || '메뉴 순서를 저장하지 못했습니다.', 'alert')
        }
      } else {
        [...state.sortPending.values()].forEach((siblings) => {
          siblings.forEach((item, index) => {
            const menu = state.menus.find((entry) => entry.id === item.id)
            if (menu) menu.sort = (index + 1) * 10
          })
        })
        state.sortPending.clear()
        state.savedMenus = state.menus.map((entry) => ({ ...entry }))
        state.dirty = false
        showMessage('메뉴 순서를 저장했습니다. (미리보기 데이터)')
      }
      render()
      return
    }
    if (action === 'delete-menu') {
      const menu = selectedMenu()
      if (!menu) return
      if (sortedChildren(menu.id).length) {
        showMessage(
          '하위 메뉴가 있는 메뉴는 삭제할 수 없습니다. 하위 메뉴를 먼저 삭제해 주세요.',
          'alert',
        )
        return
      }
      openReasonDialog(helpModal, {
        title: '메뉴 삭제',
        lines: [
          `${menu.name} (${menu.id}) 메뉴 1건을 삭제합니다. 삭제한 메뉴는 되돌릴 수 없습니다.`,
          '하위 메뉴  0개 (하위 메뉴가 있으면 삭제할 수 없습니다)',
          '함께 지워지는 것  역할 권한·사용자 즐겨찾기 (건수는 서버가 저장할 때 계산합니다)',
        ],
        quick: ['화면 폐기', '중복 메뉴 정리', '잘못 등록'],
        reasonLabel: '삭제 사유',
        confirmText: '1건 삭제',
        danger: true,
        footnote: '잠시만 안 쓸 때는 [사용중지]를 이용해 주세요.',
        onConfirm: async (reasonText) => {
          if (!preview) {
            try {
              await api.deleteMenu(state.sysId, menu.id, reasonText)
              showMessage(`“${menu.name}” 메뉴를 삭제했습니다.`)
              await loadRemoteMenus()
            } catch (error) {
              if (!signal?.aborted) showMessage(error.message || '메뉴를 삭제하지 못했습니다.', 'alert')
            }
            return
          }
          state.menus = state.menus.filter((entry) => entry.id !== menu.id)
          normalizeSiblings(menu.parentId)
          state.selectedId = null
          state.draft = makeDraft(menu.parentId, (sortedChildren(menu.parentId).length + 1) * 10)
          state.savedMenus = state.menus.map((entry) => ({ ...entry }))
          showMessage(`“${menu.name}” 메뉴를 삭제했습니다. (미리보기 데이터)`)
          render()
        },
      })
      return
    }
  }

  /**
   * @description 시스템 선택이 바뀌면 편집 상태를 확인하고 해당 메뉴를 조회한다.
   * @사용처 같은 파일의 mount(), 이벤트·목록 콜백에서 참조.
   */
  async function handleSystemChange() {
    if (state.dirty && !window.confirm('작성 중인 변경 내용을 버리고 시스템을 변경하시겠습니까?')) {
      systemSelect.value = state.sysId
      return
    }
    state.sysId = systemSelect.value
    state.rootCollapsed = false
    state.collapsedMenuIds.clear()
    const first = sortedChildren(null)[0]
    state.selectedId = first?.id ?? null
    state.draft = first ? null : makeDraft(null, 1)
    state.message = ''
    render()
    if (!preview) await loadRemoteMenus()
  }

  /**
   * @description 메뉴 폼 입력값을 편집 상태와 연결된 컨트롤에 반영한다.
   * @사용처 같은 파일의 mount(), 이벤트·목록 콜백에서 참조.
   */
  function handleInput(event) {
    const target = event.target
    if (target.name === 'code') {
      target.value = target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '')
    }
    if (target.closest('.menu-detail-form')) markDirty()
  }

  /**
   * @description 입력칸 값을 저장된 메뉴와 비교해 바뀐 항목 이름 목록을 만든다. (하단 "변경 N건" 표시용)
   * @사용처 같은 파일의 markDirty().
   */
  function changedLabels() {
    const form = detail.querySelector('.menu-detail-form')
    const menu = selectedMenu()
    if (!form || !menu) return []
    const data = new FormData(form)
    const checks = [
      ['메뉴명', data.get('name'), menu.name],
      ['메뉴유형', data.get('menuType'), menu.type],
      ['상위메뉴', data.get('parentId') || '', String(menu.parentId ?? '')],
      ['메뉴설명', data.get('description'), menu.description || ''],
      ['정렬순서', data.get('sort'), String(menu.sort)],
      ['아이콘', data.get('icon') || '', menu.icon || ''],
      ['연결 주소', data.get('url') || '', menu.url || ''],
      ['왼쪽 메뉴', data.get('displayYn'), menu.displayYn],
      ['사용여부', data.get('useYn'), menu.useYn],
    ]
    return checks.filter(([, now, before]) => String(now ?? '') !== String(before ?? '')).map(([label]) => label)
  }

  /**
   * @description 폼이 바뀌면 저장·취소 버튼을 켜고 "변경 N건: 항목" 문구를 갱신한다.
   * @사용처 같은 파일의 handleInput(), handleClick('toggle-use').
   */
  function markDirty() {
    state.dirty = true
    const labels = changedLabels()
    const counter = page.querySelector('#lblChangeCount')
    if (counter) counter.textContent = labels.length ? `변경 ${labels.length}건: ${labels.join(', ')}` : '변경 있음'
    page.querySelector('[data-action="save-menu"]')?.removeAttribute('disabled')
    page.querySelector('[data-action="reset-form"]')?.removeAttribute('disabled')
  }

  /**
   * @description 메뉴 검색 조건으로 트리의 표시·펼침 상태를 갱신한다.
   * @사용처 같은 파일의 mount(), 이벤트·목록 콜백에서 참조.
   */
  async function handleMenuSearch(event) {
    event.preventDefault()
    if (state.dirty && !window.confirm('작성 중인 변경 내용을 버리고 메뉴를 검색하시겠습니까?')) {
      return
    }
    const query = menuSearch.value.trim().toLocaleLowerCase()
    state.filterKeyword = query
    if (!query && state.filterDisplay === 'ALL' && state.filterUse === 'ALL') {
      showMessage('모든 메뉴 조건을 조회했습니다.')
    }
    if (!preview) {
      await loadRemoteMenus(query)
      return
    }
    const matches = systemMenus().filter((menu) =>
      (!query ||
        `${menu.name} ${menu.code} ${menu.url || ''}`.toLocaleLowerCase().includes(query)) &&
      (state.filterDisplay === 'ALL' || menu.displayYn === state.filterDisplay) &&
      (state.filterUse === 'ALL' || menu.useYn === state.filterUse),
    )
    const first = matches[0]
    if (!first) {
      showMessage('검색 조건에 맞는 메뉴가 없습니다.', 'alert')
      return
    }
    state.selectedId = first.id
    state.draft = null
    state.dirty = false
    showMessage(`검색 결과 ${matches.length}건 중 “${first.name}” 메뉴를 선택했습니다.`)
    render()
  }

  /**
   * @description 메뉴 검색값을 비우고 트리의 검색 상태를 초기화한다.
   * @사용처 같은 파일의 mount(), 이벤트·목록 콜백에서 참조.
   */
  function resetMenuSearch() {
    menuSearch.value = ''
    state.filterKeyword = ''
    state.filterDisplay = 'ALL'
    state.filterUse = 'ALL'
    if (!preview) {
      loadRemoteMenus()
      return
    }
    showMessage('메뉴 검색 조건을 초기화했습니다.')
  }

  // 메뉴코드 칸을 벗어나면 같은 시스템의 코드와 겹치는지 바로 알려 준다. (blur 는 거품이 없어 focusout 을 위임한다)
  page.addEventListener('focusout', (event) => {
    if (event.target.name !== 'code' || event.target.readOnly) return
    const value = event.target.value.trim()
    if (!value) return
    const used = systemMenus().some((entry) => entry.id !== selectedMenu()?.id && entry.code.toLowerCase() === value.toLowerCase())
    const error = detail.querySelector('[data-field-error="code"]')
    if (error) error.textContent = used ? '같은 시스템에서 이미 사용 중인 메뉴코드입니다.' : '사용할 수 있습니다.'
  }, { signal })
  // 메뉴명/코드(초성 포함)는 글자를 넣는 즉시 읽어 둔 목록에서 거른다.
  menuSearch.addEventListener('input', () => { state.filterKeyword = menuSearch.value.trim().toLocaleLowerCase(); renderTree() }, { signal })
  // 【저장】 단축키 Ctrl+S
  document.addEventListener('keydown', (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 's') return
    const saveButton = page.querySelector('[data-action="save-menu"]')
    if (!saveButton || saveButton.disabled) return
    event.preventDefault()
    detail.querySelector('.menu-detail-form')?.requestSubmit()
  }, { signal })
  // 트리·편집 폼이 다시 렌더링되어도 동작하도록 화면 루트에 이벤트를 위임한다.
  page.addEventListener('click', handleClick)
  page.addEventListener('submit', handleSave)
  page.addEventListener('input', handleInput)
  systemSelect.addEventListener('change', handleSystemChange)
  systemPicker.addEventListener('submit', handleMenuSearch)
  systemPicker.addEventListener('reset', resetMenuSearch)
  const handleBeforeUnload = (event) => {
    if (state.dirty || state.sortPending.size) {
      event.preventDefault()
      event.returnValue = ''
    }
  }
  window.addEventListener('beforeunload', handleBeforeUnload)
  render()
  if (!preview) loadRemoteSystems()

  return () => {
    clearTimeout(changeStatusTimer)
    page.removeEventListener('click', handleClick)
    page.removeEventListener('submit', handleSave)
    page.removeEventListener('input', handleInput)
    systemSelect.removeEventListener('change', handleSystemChange)
    systemPicker.removeEventListener('submit', handleMenuSearch)
    systemPicker.removeEventListener('reset', resetMenuSearch)
    window.removeEventListener('beforeunload', handleBeforeUnload)
    page.remove()
  }
}
