/**
 * @fileName org-dir-screen.js
 * @description 부서코드·부서명을 정렬한 조직도에서 소속 임직원을 조회한다.
 * @see 조직 임직원 조회 > 조직도 임직원 찾기 (CDV_ORG_DIR)
 * @dependencies ../../features/organization/organization-service.js
 *               ../../features/users/user-codes.js, ../../common/dom.js, ../../components/form/button.js
 *               ../../components/ui/panel.js, ../../components/form/form-field.js
 *               ../../components/kit/screen-kit.js
 * @연계API departments/tree, departments/tree/search, departments/{id}/users
 * @주의 서버의 공개 부서·업무 연락처 API가 조회 항목과 메뉴 권한을 다시 검증한다.
 * @history 2026.11.18 조직도·직원 목록 레이아웃, 코드 열 정렬 및 조회 응답 순서 보호
 */
import { createOrganizationService } from '../../features/organization/organization-service.js'
import { element } from '../../common/dom.js'
import { todayKey } from '../../common/date.js'
import { actionButton } from '../../components/form/button.js'
import { createModal } from '../../components/ui/modal.js'
import { panel as createPanel } from '../../components/ui/panel.js'
import { inputControl, wrappedFormField } from '../../components/form/form-field.js'
import {
  createFeedback,
  dataGrid,
  pageHeader,
  renderPagination,
} from '../../components/kit/screen-kit.js'

/**
 * @description 미사용 부서를 제외하고 사용 중인 부서의 계층만 남긴다.
 * @사용처 같은 파일의 이벤트·목록 콜백, loadTree().
 */
const activeOnly = (nodes) =>
  nodes
    .filter((node) => node.useYn !== 'N' && node.portalVisibleYn !== 'N' && (!node.validFrom || node.validFrom <= todayKey()) && (!node.validTo || node.validTo >= todayKey()))
    .map((node) => ({ ...node, children: activeOnly(node.children || []) }))
/**
 * @description 부서 계층을 펼쳐 선택·경로 탐색용 목록으로 만든다.
 * @사용처 같은 파일의 이벤트·목록 콜백, renderTree(), renderDepartment().
 */
const flatten = (nodes) => nodes.flatMap((node) => [node, ...flatten(node.children || [])])
const CHOSUNG = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'
const matchesDepartment = (name, query) => {
  const key = query.replace(/\s/g, '').toLocaleLowerCase()
  const value = name.replace(/\s/g, '').toLocaleLowerCase()
  if (!key) return false
  const initials = [...value].map((character) => {
    const code = character.charCodeAt(0) - 0xac00
    return code >= 0 && code <= 11171 ? CHOSUNG[Math.floor(code / 588)] : character
  }).join('')
  return /^[ㄱ-ㅎ]+$/.test(key) ? initials.includes(key) : value.includes(key)
}
/** @returns {Function} 화면 종료 시 이벤트·요청을 함께 정리하는 함수 */
export function mount({ container, request, preview, signal: parentSignal, route, integratedOrganization = false }) {
  const lifecycle = new AbortController()
  const signal = lifecycle.signal
  const service = createOrganizationService({ request, preview, signal })
  const feedback = createFeedback()
  const state = {
    tree: [],
    allTree: [],
    selected: null,
    users: [],
    total: 0,
    page: 1,
    size: 20,
    collapsed: new Set(),
    treeStatus: 'loading',
    userStatus: 'idle',
    loadingMore: false,
    matches: new Set(),
    person: null,
  }
  const recentKey = 'wcps.org-directory.recent'
  const historyKey = 'wcpsOrgDirectoryStage'
  let searchTimer
  let disposed = false
  let treeRequest = 0
  let userRequest = 0
  /**
   * @description 현재 화면·위젯의 요청, 이벤트 또는 인스턴스를 정리한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  const dispose = () => {
    disposed = true
    clearTimeout(searchTimer)
    lifecycle.abort()
  }
  parentSignal?.addEventListener('abort', dispose, { once: true })
  /**
   * @description 화면의 공통 버튼 스타일과 수명에 맞는 동작을 연결한 버튼을 만든다.
   * @사용처 같은 파일의 mount(), nodeItem().
   */
  const button = (text, action, options = {}) =>
    actionButton(text, action, { signal, className: 'button button-secondary', ...options })
  const keyword = inputControl('search', {
    id: 'org-keyword',
    label: '부서 이름 검색',
    className: 'form-control',
    attrs: { maxlength: '30', autocomplete: 'off', placeholder: '부서 이름 또는 초성' },
  })
  const searchForm = element(
    'form',
    { className: 'org-directory__search', attrs: { 'aria-label': '부서 검색' } },
    [
      wrappedFormField('부서명', keyword),
      element('div', { className: 'org-directory__search-actions' }, [
        button('초기화', () => {
          clearTimeout(searchTimer)
          keyword.value = ''
          searchTree()
        }),
        element('button', { className: 'button', text: '찾기', attrs: { type: 'submit' } }),
      ]),
    ],
  )
  const treeCount = element('span', {
    className: 'org-directory__count',
    attrs: { role: 'status' },
  })
  const treeBox = element('ul', {
    className: 'org-directory__tree',
    attrs: { role: 'tree', 'aria-label': '조직도', 'aria-busy': 'true' },
  })
  const treeRetry = button('다시 시도', () => { void loadTree() }, { attrs: { hidden: '' } })
  const selectedTitle = element('h3', { text: '부서를 선택해 주세요.' })
  const departmentPath = element('p', { className: 'org-directory__path' })
  const departmentDescription = element('p', { className: 'org-directory__description' })
  const departmentTags = element('div', { className: 'org-directory__tags' })
  const userCount = element('span', {
    className: 'org-directory__count',
    attrs: { role: 'status' },
    text: '부서 선택 후 확인',
  })
  const userBox = element('div', { attrs: { 'aria-busy': 'false' } })
  const userFooter = element('div', { className: 'list-footer org-directory__footer' })
  const recent = element('div', { className: 'org-directory__recent' })
  const profile = element('div', { className: 'org-directory__profile', attrs: { 'aria-live': 'polite' } })
  const addrLink = element('a', { className: 'button button-secondary', text: '임직원 찾기에서 보기', attrs: { href: 'org-addr.html' } })
  const addrTab = element('a', { text: '임직원 찾기', attrs: { href: 'org-addr.html' } })
  const help = createModal()
  const profileModal = createModal()
  let profileTrigger
  profileModal.element.addEventListener('close', () => profileTrigger?.focus(), { signal })
  const largeProfile = button('크게 보기', (event) => {
    if (!state.person) return
    profileTrigger = event.currentTarget
    profileModal.open('임직원 프로필', element('div', {}, profileContents(state.person, true)))
    const title = profileModal.element.querySelector('.modal-header h2')
    title?.setAttribute('tabindex', '-1')
    title?.focus()
  }, { attrs: { disabled: '' } })
  let helpTrigger
  help.element.addEventListener('close', () => helpTrigger?.focus(), { signal })
  const helpButton = button('도움말', (event) => {
    helpTrigger = event.currentTarget
    help.open('조직도 도움말', element('div', {}, [
      element('p', { text: '부서 이름이나 초성으로 조직을 찾고, 부서를 선택하여 구성원을 확인합니다.' }),
      element('p', { text: '방향키로 조직도를 이동하고 Enter로 부서를 선택할 수 있습니다. 성명을 선택하면 공개된 업무 정보를 확인합니다.' }),
      element('p', { text: '즐겨찾기, 상세 연락처와 겸직 정보는 관련 서비스 연동 후 제공됩니다.' }),
    ]))
  })
  const mobileBack = button('‹ 조직도', () => {
    if (globalThis.history.state?.[historyKey] === 'members') globalThis.history.back()
    else page.classList.remove('org-directory--members')
  }, { className: 'button button-secondary org-directory__back' })
  const profileBack = button('‹ 구성원', () => {
    if (globalThis.history.state?.[historyKey] === 'profile') globalThis.history.back()
    else page.classList.remove('org-directory--profile')
  }, { className: 'button button-secondary org-directory__profile-back' })
  const refresh = button(
    '다시 조회',
    () => {
      void loadUsers(1)
    },
    { attrs: { disabled: '' } },
  )
  /**
   * @description 화면 제목·본문·동작을 공통 패널 요소로 구성한다.
   * @사용처 같은 파일의 mount().
   */
  const panel = (title, children) =>
    createPanel(title, children, { className: 'panel org-directory__panel' })
  const page = element('div', { className: 'portal-page org-directory' }, [
    ...pageHeader(
      route,
      '부서를 고르면 구성원과 공개된 업무 연락처를 볼 수 있습니다.',
      preview,
    ),
    ...(!integratedOrganization ? [element('div', { className: 'org-directory__top' }, [
      element('nav', { className: 'org-directory__tabs', attrs: { 'aria-label': '조직 화면' } }, [
        element('a', { text: '조직도', attrs: { href: 'org-dir.html', 'aria-current': 'page' } }),
        addrTab,
      ]),
      helpButton,
    ])] : []),
    element('p', { className: 'org-directory__hint', text: '인사 정보 반영 시각은 현재 제공되지 않습니다.' }),
    feedback.node,
    help.element,
    profileModal.element,
    element('div', { className: 'org-directory__layout' }, [
      element(
        'aside',
        { className: 'org-directory__navigation', attrs: { 'aria-label': '부서 탐색' } },
        [
          panel('조직도', [
            searchForm,
            recent,
            element('div', { className: 'org-directory__tree-tools' }, [
              treeCount,
              element('div', { className: 'toolbar-group' }, [
                button(
                  '전체 펼침',
                  () => {
                    state.collapsed.clear()
                    renderTree()
                  },
                  { className: 'text-button' },
                ),
                button(
                  '전체 접기',
                  () => {
                    state.collapsed = new Set(
                      flatten(state.tree)
                        .filter((node) => node.children.length)
                        .map((node) => node.deptId),
                    )
                    renderTree()
                  },
                  { className: 'text-button' },
                ),
              ]),
            ]),
            element('div', { className: 'org-directory__tree-frame' }, [treeBox]),
            treeRetry,
            element('p', {
              className: 'org-directory__hint',
              text: '부서명을 선택하면 소속 임직원이 표시됩니다.',
            }),
          ]),
        ],
      ),
      element('div', { className: 'org-directory__content' }, [
        mobileBack,
        element('div', { className: 'org-directory__member-section' }, [
          element(
            'section',
            { className: 'panel org-directory__summary', attrs: { 'aria-label': '선택 부서 정보' } },
            [
              element('p', { className: 'org-directory__eyebrow', text: '선택한 부서' }),
              departmentPath,
              element('div', { className: 'org-directory__summary-heading' }, [
                selectedTitle,
              ]),
              departmentDescription,
              departmentTags,
            ],
          ),
          panel('소속 임직원', [
            element('div', { className: 'org-directory__users-toolbar' }, [
              userCount,
              element('div', { className: 'toolbar-group' }, [
                addrLink,
                refresh,
              ]),
            ]),
            element('p', {
              className: 'org-directory__hint',
              text: '선택한 부서에 직접 소속된 임직원을 표시합니다.',
            }),
            userBox,
            userFooter,
          ]),
        ]),
        element('div', { className: 'org-directory__profile-section' }, [
          profileBack,
          createPanel('구성원 프로필', [profile], { action: largeProfile, className: 'panel org-directory__panel' }),
        ]),
      ]),
    ]),
  ])
  container.append(page)
  const mobile = () => globalThis.matchMedia('(max-width: 767px)').matches
  const mobileQuery = globalThis.matchMedia('(max-width: 767px)')
  mobileQuery.addEventListener('change', () => {
    if (state.selected && state.userStatus === 'ready') void loadUsers(1)
  }, { signal })
  if (mobile()) {
    globalThis.history.replaceState({ ...globalThis.history.state, [historyKey]: 'tree' }, '')
  }
  globalThis.addEventListener('popstate', (event) => {
    if (!mobile()) return
    const stage = event.state?.[historyKey]
    if (!stage) return
    const requestedId = new URL(globalThis.location.href).searchParams.get('dept_id')
    if (stage !== 'tree' && requestedId && String(state.selected?.deptId) !== requestedId) {
      const node = flatten(state.allTree).find((item) => String(item.deptId) === requestedId)
      if (node) void select(node, { restore: true })
    }
    page.classList.toggle('org-directory--members', stage !== 'tree')
    page.classList.toggle('org-directory--profile', stage === 'profile' && Boolean(state.person))
    if (stage === 'tree') keyword.focus({ preventScroll: true })
    else if (stage === 'profile' && state.person) profileBack.focus({ preventScroll: true })
    else mobileBack.focus({ preventScroll: true })
  }, { signal })

  /**
   * @description 부서 트리 노드를 펼침·선택 버튼과 하위 목록으로 만든다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  function nodeItem(node, level) {
    const hasChildren = node.children.length > 0
    const open = !state.collapsed.has(node.deptId)
    const selected = state.selected?.deptId === node.deptId
    const toggle = hasChildren
      ? button(
          open ? '−' : '+',
          () => {
            if (open) state.collapsed.add(node.deptId)
            else state.collapsed.delete(node.deptId)
            renderTree()
            treeBox.querySelector(`[data-department-id="${globalThis.CSS.escape(String(node.deptId))}"]`)?.focus()
          },
          {
            className: 'org-directory__toggle',
            attrs: {
              'aria-label': `${node.deptNm} ${open ? '접기' : '펼치기'}`,
              'aria-expanded': String(open),
            },
          },
        )
      : element('span', {
          className: 'org-directory__toggle-spacer',
          attrs: { 'aria-hidden': 'true' },
        })
    const name = button(
      node.deptNm,
      () => {
        void select(node)
      },
      {
        className: 'org-directory__node',
        attrs: {
          'data-department-id': node.deptId,
          'aria-label': `${node.deptNm} (${node.deptCode})`,
          'aria-current': String(selected),
        },
      },
    )
    const row = element(
      'div',
      { className: `org-directory__tree-row${selected ? ' is-selected' : ''}${state.matches.has(node.deptId) ? ' is-match' : ''}` },
      [
        element('div', { className: 'org-directory__name' }, [toggle, name]),
      ],
    )
    row.style.setProperty('--directory-depth', String(level))
    const item = element(
      'li',
      {
        attrs: {
          role: 'treeitem',
          'aria-level': level + 1,
          'aria-selected': String(selected),
          ...(hasChildren ? { 'aria-expanded': String(open) } : {}),
        },
      },
      [row],
    )
    if (hasChildren && open)
      item.append(
        element(
          'ul',
          { attrs: { role: 'group' } },
          node.children.map((child) => nodeItem(child, level + 1)),
        ),
      )
    return item
  }
  /**
   * @description 현재 트리와 펼침·선택·조회 상태를 조직도 또는 메뉴 트리에 반영한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, select(), loadTree().
   */
  function renderTree() {
    treeBox.setAttribute('aria-busy', String(state.treeStatus === 'loading'))
    treeRetry.hidden = state.treeStatus !== 'error'
    treeCount.textContent =
      state.treeStatus === 'loading'
        ? '조회 중'
        : state.treeStatus === 'error'
          ? '조회 실패'
          : keyword.value.trim()
            ? `검색 결과 ${state.matches.size}개 부서`
            : `전체 ${flatten(state.tree).length}개 부서`
    const message =
      state.treeStatus === 'loading'
        ? '조직도를 불러오는 중입니다.'
        : state.treeStatus === 'error'
          ? '조직도를 불러오지 못했습니다. 다시 검색해 주세요.'
          : '표시할 조직이 없습니다. 인사 정보 반영 전일 수 있으니 관리자에게 문의해 주세요.'
    treeBox.replaceChildren(
      ...(state.tree.length && state.treeStatus === 'ready'
        ? state.tree.map((node) => nodeItem(node, 0))
        : [element('li', { className: 'org-directory__empty', text: message })]),
    )
  }
  function searchTree(focus = false) {
    const query = keyword.value.trim()
    const nodes = flatten(state.tree)
    state.matches = new Set(nodes.filter((node) => matchesDepartment(node.deptNm, query)).map((node) => node.deptId))
    if (query && state.matches.size) {
      const byId = new Map(nodes.map((node) => [String(node.deptId), node]))
      for (const id of state.matches) {
        let current = byId.get(String(id))
        const seen = new Set()
        while (current && !seen.has(String(current.deptId))) {
          seen.add(String(current.deptId))
          state.collapsed.delete(current.deptId)
          current = byId.get(String(current.parentId))
        }
      }
    }
    renderTree()
    if (query && !state.matches.size) feedback.show(`'${query}'와 일치하는 부서가 없습니다. 다른 이름으로 찾아 주세요.`)
    else feedback.show('')
    if (focus && state.matches.size) {
      const first = state.matches.values().next().value
      treeBox.querySelector(`[data-department-id="${globalThis.CSS.escape(String(first))}"]`)?.focus()
    }
  }

  function renderRecent() {
    let ids = []
    try {
      const stored = JSON.parse(globalThis.localStorage.getItem(recentKey) ?? globalThis.sessionStorage.getItem(recentKey) ?? '[]')
      if (Array.isArray(stored)) ids = stored
    } catch {
      feedback.show('최근 본 부서를 불러오지 못했습니다.', true)
    }
    const nodes = flatten(state.allTree)
    const items = ids.map((id) => nodes.find((node) => String(node.deptId) === String(id))).filter(Boolean)
    recent.replaceChildren(element('strong', { text: '최근 본 부서' }), ...(items.length
      ? items.map((node) => button(node.deptNm, () => { void select(node) }, { className: 'text-button' }))
      : [element('span', { text: '없음' })]))
  }

  function profileContents(user, showAvatar = false) {
    return user ? [
      element('div', { className: `org-directory__profile-heading${showAvatar ? ' org-directory__profile-heading--modal' : ''}` }, [
        element('span', { className: 'org-directory__avatar', text: [...(user.employeeNm || '?')][0], attrs: { role: 'img', 'aria-label': '사진 정보 제공 안 됨' } }),
        element('strong', { text: [user.employeeNm, user.positionNm, user.dutyNm].filter(Boolean).join(' / ') }),
      ]),
      element('p', { text: `소속 ${user.deptNm || '—'}` }),
      element('p', { className: 'org-directory__hint', text: '상세 연락처 및 겸직 정보는 현재 제공되지 않습니다.' }),
    ] : [element('p', { text: '구성원을 누르면 공개된 업무 정보가 여기에 표시됩니다.' })]
  }

  function renderProfile() {
    largeProfile.disabled = !state.person
    profile.replaceChildren(...profileContents(state.person))
  }
  /**
   * @description 선택 부서의 명칭·상위 경로·설명과 부서 태그를 갱신한다.
   * @사용처 같은 파일의 select(), loadTree(), mount().
   */
  function renderDepartment() {
    const node = state.selected
    selectedTitle.textContent = node?.deptNm || '부서를 선택해 주세요.'
    departmentDescription.textContent = node
      ? node.deptDesc || '부서 설명은 현재 제공되지 않습니다.'
      : '왼쪽 조직도에서 부서를 선택하면 소속 임직원을 확인할 수 있습니다.'
    const byId = new Map(flatten(state.allTree).map((entry) => [entry.deptId, entry]))
    const ancestors = []
    const seen = new Set()
    let current = node
    while (current && !seen.has(current.deptId)) {
      seen.add(current.deptId)
      ancestors.unshift(current)
      current = byId.get(current.parentId)
    }
    const parents = ancestors.slice(0, -1).reverse()
    departmentPath.replaceChildren(...(parents.length ? [
      globalThis.document.createTextNode('상위: '),
      ...parents.flatMap((parent, index) => [
        ...(index ? [globalThis.document.createTextNode(' > ')] : []),
        button(parent.deptNm, () => { void select(parent) }, { className: 'text-button org-directory__ancestor' }),
      ]),
    ] : []))
    departmentPath.hidden = !parents.length
    departmentTags.replaceChildren(
      ...(node
        ? [
            element('span', { text: `부서코드 ${node.deptCode}` }),
            element('span', { text: `상위 부서 ${byId.get(node.parentId)?.deptNm || '최상위'}` }),
          ]
        : []),
    )
  }
  /**
   * @description 선택 부서 또는 검색 조건의 사용자 목록과 조회 상태를 갱신한다.
   * @사용처 같은 파일의 loadUsers(), loadTree(), mount().
   */
  function renderUsers() {
    const ready = state.userStatus === 'ready'
    const loading = state.userStatus === 'loading' || state.loadingMore
    userBox.setAttribute('aria-busy', String(loading))
    refresh.disabled = !state.selected || loading
    userCount.textContent = ready
      ? `총 ${new Intl.NumberFormat('ko-KR').format(state.total)}명`
      : loading
        ? '임직원 조회 중'
        : state.userStatus === 'error'
          ? '조회하지 못했습니다'
          : '부서 선택 후 확인'
    const emptyText = loading
      ? '소속 임직원을 불러오는 중입니다.'
      : state.userStatus === 'error'
        ? '임직원 정보를 불러오지 못했습니다. 다시 조회해 주세요.'
        : state.selected
          ? '이 부서에 직접 소속된 임직원이 없습니다.'
          : '조직도에서 부서를 선택해 주세요.'
    const grid = dataGrid(
        [
          {
            title: '성명',
            /**
             * @description 「이름」 열의 표시값 또는 DOM 요소를 만든다.
             * @사용처 renderUsers() 내부 dataGrid()의 render 옵션.
             */
            render: (user) => button(user.employeeNm || '—', () => {
              state.person = user
              renderProfile()
              userBox.querySelectorAll('tbody tr').forEach((row, index) => {
                row.classList.toggle('is-selected', state.users[index] === user)
              })
              page.classList.add('org-directory--profile')
              if (mobile()) {
                globalThis.history.pushState({ ...globalThis.history.state, [historyKey]: 'profile' }, '')
                profileBack.focus({ preventScroll: true })
              }
            }, { className: 'text-button org-directory__person-button' }),
          },
          { title: '직급/직책', render: (user) => [user.positionNm, user.dutyNm].filter(Boolean).join(' / ') || '—' },
        ],
        ready ? state.users : [],
        { emptyText, caption: '선택한 부서의 소속 임직원 목록' },
      )
    grid.querySelectorAll('tbody tr').forEach((row, index) => {
      if (!ready || !state.users[index]) return
      row.addEventListener('click', (event) => {
        if (!event.target.closest('button, a')) row.querySelector('.org-directory__person-button')?.click()
      }, { signal })
    })
    userBox.replaceChildren(grid)
    if (!ready || !state.total) {
      userFooter.replaceChildren()
      return
    }
    const totalPages = Math.max(1, Math.ceil(state.total / state.size))
    renderPagination(userFooter, { page: state.page, totalPages, size: state.size }, (page) => {
      void loadUsers(page)
    }, (size) => {
      state.size = size
      void loadUsers(1)
    }, signal, {
      ariaLabel: '부서 임직원 목록 페이지',
      className: 'pagination-footer list-footer org-directory__footer',
    })
    if (state.page < totalPages) {
      userFooter.append(button(
        state.loadingMore ? '불러오는 중' : `더 보기 (${state.users.length}/${state.total}명)`,
        () => { void loadUsers(state.page + 1, { append: true }) },
        { className: 'button button-secondary org-directory__more', attrs: state.loadingMore ? { disabled: '' } : {} },
      ))
    }
  }
  /**
   * @description 선택 부서의 사용자를 조회해 목록과 페이지·조회 상태를 갱신한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, select().
   */
  async function loadUsers(page = 1, { append = false } = {}) {
    if (!state.selected) return
    const current = ++userRequest
    const departmentId = state.selected.deptId
    state.loadingMore = append
    if (!append) {
      state.userStatus = 'loading'
      state.users = []
      state.total = 0
    }
    renderUsers()
    try {
      const result = await service.searchDirectoryEmployees({ deptId: departmentId, page, size: state.size })
      if (disposed || current !== userRequest || state.selected?.deptId !== departmentId) return
      if (!Array.isArray(result?.content)) throw new Error('Invalid user list')
      state.users = append ? [...state.users, ...result.content] : result.content
      state.total = result.totalCount ?? result.content.length
      state.page = page
      state.userStatus = 'ready'
      feedback.show('')
    } catch {
      if (disposed || current !== userRequest) return
      if (!append) state.userStatus = 'error'
      feedback.show('임직원 정보를 불러오지 못했습니다. 다시 조회해 주세요.', true)
    }
    if (!disposed && current === userRequest) {
      state.loadingMore = false
      renderUsers()
    }
  }
  /**
   * @description 선택한 항목을 현재 상태에 반영하고 해당 항목의 상세·목록 처리를 이어간다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  async function select(node, { restore = false } = {}) {
    state.selected = node
    state.person = null
    const nodes = new Map(flatten(state.allTree).map((item) => [String(item.deptId), item]))
    const seen = new Set()
    let parent = nodes.get(String(node.parentId))
    while (parent && !seen.has(String(parent.deptId))) {
      seen.add(String(parent.deptId))
      state.collapsed.delete(parent.deptId)
      parent = nodes.get(String(parent.parentId))
    }
    page.classList.remove('org-directory--profile')
    renderProfile()
    const url = new URL(globalThis.location.href)
    url.searchParams.set('dept_id', String(node.deptId))
    if (!restore) {
      if (mobile()) {
        globalThis.history.pushState({ ...globalThis.history.state, [historyKey]: 'members' }, '', url)
      } else {
        globalThis.history.replaceState(globalThis.history.state, '', url)
      }
    }
    addrLink.href = `org-addr.html?dept_id=${encodeURIComponent(node.deptId)}`
    addrTab.href = addrLink.href
    try {
      const old = JSON.parse(globalThis.localStorage.getItem(recentKey) ?? globalThis.sessionStorage.getItem(recentKey) ?? '[]')
      const ids = Array.isArray(old) ? old : []
      globalThis.localStorage.setItem(recentKey, JSON.stringify([node.deptId, ...ids.filter((id) => String(id) !== String(node.deptId))].slice(0, 5)))
      renderRecent()
    } catch {
      feedback.show('최근 본 부서를 저장하지 못했습니다.', true)
    }
    page.classList.add('org-directory--members')
    renderTree()
    if (mobile()) mobileBack.focus({ preventScroll: true })
    else treeBox.querySelector(`[data-department-id="${globalThis.CSS.escape(String(node.deptId))}"]`)?.focus({ preventScroll: true })
    renderDepartment()
    await loadUsers(1)
  }
  /**
   * @description 검색 조건으로 부서 트리를 읽고 선택·펼침·조회 상태를 갱신한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, mount().
   */
  async function loadTree() {
    const current = ++treeRequest
    state.treeStatus = 'loading'
    renderTree()
    try {
      const result = await service.getDirectoryTree()
      if (disposed || current !== treeRequest) return
      if (!Array.isArray(result)) throw new Error('Invalid department tree')
      state.tree = activeOnly(result)
      state.allTree = state.tree
      state.treeStatus = 'ready'
      renderRecent()
      const initialId = new URL(globalThis.location.href).searchParams.get('dept_id')
      if (!state.selected && initialId) {
        const initial = flatten(state.tree).find((node) => String(node.deptId) === initialId)
        if (initial) void select(initial, { restore: !mobile() })
        else feedback.show('선택한 부서를 찾을 수 없습니다. 조직도에서 다시 선택해 주세요.', true)
      }
      if (
        state.selected &&
        !flatten(state.tree).some((node) => node.deptId === state.selected.deptId)
      ) {
        userRequest++
        state.selected = null
        state.users = []
        state.total = 0
        state.userStatus = 'idle'
        renderDepartment()
        renderUsers()
      }
      if (!initialId || state.selected) {
        if (keyword.value.trim()) searchTree()
        else feedback.show('')
      }
    } catch {
      if (disposed || current !== treeRequest) return
      state.tree = []
      state.treeStatus = 'error'
      feedback.show('조직도를 불러오지 못했습니다. 잠시 후 다시 검색해 주세요.', true)
    }
    renderTree()
  }
  treeBox.addEventListener(
    'keydown',
    (event) => {
      const target = event.target.closest('[data-department-id]')
      if (!target) return
      const buttons = [...treeBox.querySelectorAll('[data-department-id]')]
      const index = buttons.indexOf(target)
      const next = {
        ArrowDown: Math.min(buttons.length - 1, index + 1),
        ArrowUp: Math.max(0, index - 1),
        Home: 0,
        End: buttons.length - 1,
      }[event.key]
      const node = flatten(state.tree).find((item) => String(item.deptId) === target.dataset.departmentId)
      if (node && event.key === 'ArrowRight' && node.children.length) {
        event.preventDefault()
        if (state.collapsed.has(node.deptId)) {
          state.collapsed.delete(node.deptId)
          renderTree()
          treeBox.querySelector(`[data-department-id="${globalThis.CSS.escape(String(node.deptId))}"]`)?.focus()
        } else {
          treeBox.querySelector(`[data-department-id="${globalThis.CSS.escape(String(node.children[0].deptId))}"]`)?.focus()
        }
      } else if (node && event.key === 'ArrowLeft') {
        if (node.children.length && !state.collapsed.has(node.deptId)) {
          event.preventDefault()
          state.collapsed.add(node.deptId)
          renderTree()
          treeBox.querySelector(`[data-department-id="${globalThis.CSS.escape(String(node.deptId))}"]`)?.focus()
        } else if (node.parentId !== null && node.parentId !== undefined) {
          const parent = treeBox.querySelector(`[data-department-id="${globalThis.CSS.escape(String(node.parentId))}"]`)
          if (parent) {
            event.preventDefault()
            parent.focus()
          }
        }
      }
      if (next !== undefined) {
        event.preventDefault()
        buttons[next]?.focus()
      }
    },
    { signal },
  )
  searchForm.addEventListener(
    'submit',
    (event) => {
      event.preventDefault()
      clearTimeout(searchTimer)
      searchTree(true)
    },
    { signal },
  )
  keyword.addEventListener('input', () => {
    clearTimeout(searchTimer)
    if (!keyword.value.trim() || keyword.value.trim().length >= 2) searchTimer = setTimeout(searchTree, 300)
  }, { signal })
  renderDepartment()
  renderUsers()
  renderProfile()
  void loadTree()
  return () => {
    parentSignal?.removeEventListener('abort', dispose)
    dispose()
  }
}
