import { pagePaths } from './page-paths.js'
import { mdmAreas, mdmEntries } from './mdm-navigation.js'
/**
 * @fileName menu-routes.js
 * @description 계정·인사 분리 메뉴와 표시 순서, 기존 URL 및 권한 연결을 정의한다.
 * @history 2026.11.17 요청 메뉴 구조 및 관리자·일반사용자 순서 반영
 */
// 관리자 결재 그룹은 일반사용자 APR과 충돌하지 않도록 내부 코드 APR_ADMIN을 사용한다.
export const menuGroups = Object.freeze([
  Object.freeze({
    id: 101000000,
    code: 'UAM',
    title: '사용자 관리',
    audience: 'admin',
    flat: true,
  }),
  Object.freeze({ id: 102000000, code: 'UOM', title: '조직 관리', audience: 'admin', flat: true }),
  Object.freeze({
    id: 103000000,
    code: 'AMM',
    title: '권한메뉴 관리',
    audience: 'admin',
    flat: true,
  }),
  Object.freeze({
    id: 104000000,
    code: 'CIM',
    title: '기준정보 관리',
    audience: 'admin',
    flat: true,
  }),
  Object.freeze({
    id: 105000000,
    code: 'CSM',
    title: '콘텐츠알림 관리',
    audience: 'admin',
    flat: true,
  }),
  Object.freeze({
    id: 106000000,
    code: 'APR_ADMIN',
    title: '승인·결재 관리',
    audience: 'admin',
    flat: true,
  }),
  Object.freeze({
    id: 107000000,
    code: 'OAM',
    title: '운영감사 관리',
    audience: 'admin',
    flat: true,
  }),
  Object.freeze({ id: 108000000, code: 'MYW', title: '나의 업무', audience: 'user', flat: true }),
  Object.freeze({ id: 109000000, code: 'APR', title: '승인·결재', audience: 'user', flat: true }),
  Object.freeze({ id: 110000000, code: 'CMN', title: '소통·알림', audience: 'user', flat: true }),
  Object.freeze({ id: 111000000, code: 'DOC', title: '자료·문서', audience: 'user', flat: true }),
  Object.freeze({
    id: 112000000,
    code: 'CDV_ORG',
    title: '조직 임직원 조회',
    audience: 'user',
    flat: true,
  }),
  // [신규 2026.11.20] 마이페이지의 비밀번호 변경·내 결재신청 이력 화면(준비 중)이 속한 데이터 그룹
  Object.freeze({ id: 113000000, code: 'MYP', title: '마이페이지', audience: 'user', flat: true }),
  Object.freeze({ id: 114000000, code: 'DVP', title: '개발자 포털', audience: 'developer' }),
])

// 개편 사이드바는 중분류 없이 대분류 아래 화면을 표시한다.
export const menuSections = Object.freeze([
  Object.freeze({ code: 'UAM_SCREENS', group: 'UAM', title: '사용자 관리' }),
  Object.freeze({ code: 'UOM_SCREENS', group: 'UOM', title: '조직 관리' }),
  Object.freeze({ code: 'AMM_SCREENS', group: 'AMM', title: '권한메뉴 관리' }),
  Object.freeze({ code: 'CIM_SCREENS', group: 'CIM', title: '기준정보 관리' }),
  Object.freeze({ code: 'CSM_SCREENS', group: 'CSM', title: '콘텐츠알림 관리' }),
  Object.freeze({ code: 'APR_ADMIN_SCREENS', group: 'APR_ADMIN', title: '승인·결재 관리' }),
  Object.freeze({ code: 'OAM_SCREENS', group: 'OAM', title: '운영감사 관리' }),
  Object.freeze({ code: 'MYW_SCREENS', group: 'MYW', title: '나의 업무' }),
  Object.freeze({ code: 'APR_SCREENS', group: 'APR', title: '승인·결재' }),
  Object.freeze({ code: 'CMN_SCREENS', group: 'CMN', title: '소통·알림' }),
  Object.freeze({ code: 'DOC_SCREENS', group: 'DOC', title: '자료·문서' }),
  Object.freeze({ code: 'CDV_ORG_SCREENS', group: 'CDV_ORG', title: '조직 임직원 조회' }),
  Object.freeze({ code: 'MYP_SCREENS', group: 'MYP', title: '마이페이지' }),
  Object.freeze({ code: 'DVP_SCREENS', group: 'DVP', title: '개발자 포털' }),
])

/**
 * 일반사용자 사이드바 표시 구조 (홈 / 내 업무 / 소통 / 조직 / 마이페이지).
 * 화면의 소속(group·id·permission)은 DB 메뉴 계층과 같아야 하므로 그대로 두고,
 * 사이드바에서 어디에 보일지는 각 route 의 nav({ group, section, order, alsoSidebar })로만 정한다.
 * 관리자도 표시 전용 5개 영역을 사용하며 서버 메뉴 계층은 변경하지 않는다.
 */
export const navGroups = Object.freeze(mdmAreas.filter(([code]) => code !== 'CMN').map(([code, portal, title]) =>
  Object.freeze({ code, title, audience: portal === '관리자' ? 'admin' : portal === '사용자' ? 'user' : 'developer', flat: true })))

// 관리자 사이드바 표시 전용 구성. 운영 현황은 DASHBOARD 화면 권한, 나머지는 기존 서버 메뉴 권한을 확인한다.
export const adminSidebar = Object.freeze(mdmEntries.filter(([area, , , visibility]) =>
  area.startsWith('A') && visibility === 'Y').map(([group, code, title], order) =>
  Object.freeze({ group, code, title, order })))

export const navSections = Object.freeze([
  Object.freeze({ code: 'DVP_DICTIONARY', group: 'DVP_CATALOG', title: '데이터 사전', order: 5 }),
  ...menuSections.filter((section) => menuGroups.find((group) => group.code === section.group)?.audience === 'admin'),
  Object.freeze({ code: 'NAV_MYW_APR', group: 'NAV_MYW', title: '전자결재', order: 2 }),
  Object.freeze({ code: 'NAV_MYW_ATT', group: 'NAV_MYW', title: '근태관리', order: 3 }),
  Object.freeze({ code: 'NAV_MYW_LEAVE', group: 'NAV_MYW', title: '휴가관리', order: 4 }),
])

/**
 * @description 미구현 화면용 공통 준비 안내 모듈을 지연 로드한다.
 * @사용처 같은 파일의 모듈 초기화에서 참조.
 */
const pending = () =>
  import('../components/kit/module-page.js').then(({ mountModulePage }) => ({
    mount: mountModulePage,
  }))
/**
 * @description 기존 화면을 묶어 제공하는 통합 메뉴 모듈을 지연 로드한다.
 * @사용처 같은 파일의 모듈 초기화에서 참조.
 */
const integrated = () => import('../pages/admin/menu-integrations-screen.js')

/** 요구 화면 ID는 기존 서버 메뉴·권한 코드와 별도로 보관한다. */
const userScreenIds = {
  LOGIN: 'AUTH_LOGIN', HOME: 'USR_HOME_MAIN', MYW_DASH_MAIN: 'USR_WORK_DASH',
  APR_REQ_SUB: 'USR_APPR_WRITE', APR_BOX_WAIT: 'USR_APPR_WAIT', APR_BOX_DONE: 'USR_APPR_LIST',
  MYW_ATT: 'USR_ATT_MAIN', MYW_LEAVE: 'USR_LEAVE_MAIN', MYW_TODO_CAL: 'USR_CAL_MAIN',
  DOC_SHR_MGT: 'USR_DOC_MAIN', USR_MEET_RSV: 'USR_MEET_RSV', MYW_SVC_REQ: 'USR_SVC_REQ',
  DVP_STD_REVIEW: 'USR_STD_REVIEW', USR_EDU_LIST: 'USR_EDU_LIST',
  CMN_NOTI_VIEW: 'USR_NOTI_LIST', CMN_BRD_POST: 'USR_BRD_LIST', DOC_FILE_LIB: 'USR_DOC_LIST',
  CMN_FAQ: 'USR_FAQ_LIST', CMN_HELP: 'USR_QNA_LIST', CMN_SURVEY: 'USR_SURVEY_LIST',
  CDV_ORG_DIR: 'USR_ORG_ADDR', CDV_ORG_EVENT: 'USR_EVENT_LIST',
  MYW_PROF_MGT: 'USR_MYPAGE_MAIN', CMN_MSG_BOX: 'USR_NOTIF_LIST',
}

/** 일반 사용자 정보구조에 맞춰 사이드바 순서·표시명만 조정하고 기존 URL·권한은 보존한다. */
function userMenuOptions(route) {
  const options = { userScreenId: userScreenIds[route.code] }
  const order = { MYW_TODO_CAL: 5, DOC_SHR_MGT: 6, USR_MEET_RSV: 7, MYW_SVC_REQ: 8, DVP_STD_REVIEW: 9, USR_EDU_LIST: 10 }
  const title = { APR_BOX_WAIT: '결재 대기', APR_BOX_DONE: '결재 현황', CDV_ORG_DIR: '조직도', CMN_MSG_BOX: '알림함' }
  // 마이페이지는 사이드바 대신 상단 내 이름 메뉴에서 연다.
  const hidden = ['CMN_MSG_BOX', 'MYW_PROF_MGT', 'MYP_HIST', 'MYW_PROF_AUTH', 'MYP_PWD'].includes(route.code)
  if (route.nav && (order[route.code] !== undefined || title[route.code] || hidden)) options.nav = {
    ...route.nav, ...(order[route.code] !== undefined ? { order: order[route.code] } : {}),
    ...(title[route.code] ? { title: title[route.code] } : {}), ...(hidden ? { sidebar: false } : {}),
  }
  return options
}

/** 관리자 메뉴는 표시 위치만 변경하며 서버 메뉴 ID·권한·URL은 유지한다. */
function adminNavigation(route) {
  if (route.code === 'OAM_IF_MGT') return route.nav
  if (route.hidden || !route.path.startsWith('/admin/') || !route.group) return route.nav
  const labels = {
    UOM_DEPT_MGT: '조직·부서 관리', UOM_POS_MGT: '직급·직책 관리',
    UAM_USER_GRP: '사용자그룹 관리', AMM_ROLE_MGT: '역할 관리', AMM_MAP_USR: '사용자별 권한 관리',
    AMM_PROG_MGT: '프로그램 관리', OAM_ERR_LOG: '최근 오류·조치 관리', OAM_BATCH_MGT: '배치 운영',
    CSM_FILE_MGT: '첨부파일 관리',
  }
  const system = ['AMM_PROG_MGT', 'AMM_MENU_TREE', 'CSM_APPR_CFG', 'APR_CFG']
  const auth = ['UAM_USER_GRP', 'AMM_ROLE_MGT', 'AMM_MAP_USR']
  const group = system.includes(route.code) || route.group === 'CIM' ? 'NAV_ADMIN_SYSTEM'
    : auth.includes(route.code) ? 'NAV_ADMIN_AUTH'
      : ['UAM', 'UOM'].includes(route.group) ? 'NAV_ADMIN_PEOPLE'
        : route.group === 'CSM' ? 'NAV_ADMIN_CONTENT' : 'NAV_ADMIN_OPS'
  const orders = ['UOM_DEPT_MGT', 'UAM_USER_MGT', 'UOM_POS_MGT', 'UOM_EMP_MGT',
    'AMM_ROLE_MGT', 'UAM_USER_GRP', 'AMM_MAP_USR', 'AMM_PROG_MGT', 'AMM_MENU_TREE', 'CIM_CODE_MGT',
    'CSM_NOTI_MGT', 'CSM_BRD_MGT', 'CSM_FILE_MGT', 'OAM_ERR_LOG', 'OAM_LOG_LGN', 'OAM_BATCH_MGT']
  const index = orders.indexOf(route.code)
  const contentOrder = { CSM_NOTI_MGT: 0, CSM_BRD_MGT: 1, CSM_LIBRARY_MGT: 2,
    CSM_FAQ_QNA_MGT: 3, CSM_BANNER_MGT: 4, CSM_FILE_MGT: 5 }
  return { group, section: null, title: labels[route.code] || route.title, order: contentOrder[route.code] ?? (index < 0 ? 100 : index) }
}

const mdmDisplay = new Map(mdmEntries.map(([group, code, title, visibility], order) =>
  [code, { group, title, visibility, order }]))

/** 구성안은 표시 정보만 덮어쓴다. 화면 코드·메뉴 ID·URL·권한은 기존 계약을 따른다. */
function displayNavigation(route) {
  const display = mdmDisplay.get(route.code)
  if (!display) return route.nav
  if (display.visibility !== 'Y') return { ...route.nav, sidebar: false }
  return {
    ...route.nav,
    group: display.group,
    section: null,
    order: display.order,
    title: display.title || route.title,
    ...(route.headerMenu ? { alsoSidebar: true } : {}),
  }
}

/** DVP 화면 정의. 화면 접근은 각 DVP 메뉴 권한과 서버 메뉴 응답으로 검증한다. */
export const developerScreens = Object.freeze([
  // [주의] 메뉴 ID 는 서버 메뉴·권한 데이터와 짝이다. 배열 순서와 무관하게 고정값을 쓴다.
  ['DVP_HOME', '개발 홈', 'home', 114001000, 'DVP_HOME_NAV'],
  ['DVP_MY_TASK', '내 할 일', 'my-task', 114002000, 'DVP_WORK'],
  ['DVP_DEV_SCHEDULE', '개발 일정', 'dev-schedule', 114003000, 'DVP_WORK'],
  ['DVP_FUNC_DOC', '기능·화면 명세', 'func-doc', 114004000, 'DVP_CATALOG'],
  ['DVP_API_DOC', 'API 명세', 'api-doc', 114005000, 'DVP_CATALOG'],
  ['DVP_DB_DOC', 'DB 명세', 'db-doc', 114006000, 'DVP_CATALOG'],
  ['DVP_IF_DOC', '인터페이스 명세', 'if-doc', 114007000, 'DVP_CATALOG'],
  ['DVP_STD_INQ', '데이터 사전', 'std-inq', 114008000, 'DVP_CATALOG', 'DVP_DICTIONARY'],
  ['DVP_STD_REQ', '표준 신청 내역', 'std-req', 114009000, 'DVP_CATALOG', 'DVP_DICTIONARY'],
  ['DVP_UI_KIT', '공통 UI·모듈 예제', 'ui-kit', 114010000, 'DVP_GUIDES'],
  ['DVP_GUIDE', '개발환경·표준 가이드', 'guide', 114011000, 'DVP_GUIDES'],
  ['DVP_DEV_LOG', '개발 로그·연계 이력', 'dev-log', 114012000, 'DVP_VERIFY'],
  ['DVP_MOCK_TEST', '모의 연계 테스트', 'mock-test', 114013000, 'DVP_VERIFY'],
  ['DVP_STD_REVIEW', '데이터 표준 검토', 'std-review', 114014000, 'NAV_MYW'],
].map(([code, title, slug, id, group, section], index) => Object.freeze({
  code, title, slug, id,
  nav: { group, section: section || null, order: index + 1 },
})))

/** 대표 화면과 그 안의 탭. value 는 주소의 쿼리 값이고 code 는 탭을 열 때 검사하는 화면 권한이다. */
export const developerTabs = Object.freeze({
  DVP_HOME: { slug: 'home', param: 'view', tabs: [
    { value: '', code: 'DVP_HOME', title: '오늘 요약' },
    { value: 'task', code: 'DVP_MY_TASK', title: '내 할 일' },
  ] },
  DVP_IF_DOC: { slug: 'if-doc', param: 'view', tabs: [
    { value: 'spec', code: 'DVP_IF_DOC', title: '명세' },
    { value: 'test', code: 'DVP_MOCK_TEST', title: '모의 테스트' },
    { value: 'history', code: 'DVP_DEV_LOG', title: '개발 로그·연계 이력' },
  ] },
  DVP_STD_INQ: { slug: 'std-inq', param: 'tab', tabs: [
    { value: 'inq', code: 'DVP_STD_INQ', title: '표준 조회' },
    { value: 'req', code: 'DVP_STD_REQ', title: '신청/보완 내역' },
    { value: 'review', code: 'DVP_STD_REVIEW', title: '검토' },
  ] },
})

/** 삭제한 화면. 옛 주소는 개발 홈으로 보낸다. */
export const retiredDeveloperScreens = Object.freeze(['DVP_DEV_SCHEDULE'])

/** 탭으로 들어갔거나 삭제한 화면은 왼쪽 메뉴에서 숨기고, 대표 화면 메뉴를 선택 상태로 표시한다. */
function mergedDeveloperMenu(route) {
  if (retiredDeveloperScreens.includes(route.code)) return { nav: { ...route.nav, sidebar: false }, activeMenuCode: 'DVP_HOME' }
  const parent = Object.keys(developerTabs).find((code) => code !== route.code &&
    developerTabs[code].tabs.some((tab) => tab.code === route.code))
  if (parent) return { nav: { ...route.nav, sidebar: false }, activeMenuCode: parent }
  // 구성안(mdm-navigation.js)의 옛 이름 '표준 조회' 대신 통합 화면 이름을 쓴다.
  return route.code === 'DVP_STD_INQ' ? { nav: { ...route.nav, title: route.title } } : {}
}

const dedicatedDeveloperScreens = {
  DVP_FUNC_DOC: () => import('../pages/dvp/func-doc-screen.js'),
  DVP_API_DOC: () => import('../pages/dvp/api-doc-screen.js'),
}

export const routes = Object.freeze([
  Object.freeze({
    code: 'OAM_IF_MGT', id: 107010000, title: '연계 시스템 관리', group: 'OAM', section: 'OAM_SCREENS',
    path: '/admin/oam/if-mgt', htmlPath: '/pages/oam/if-mgt.html', permission: 'OAM_IF_MGT', requiresAuth: true,
    nav: { group: 'NAV_ADMIN_OPS', section: null, order: 16, title: '연계 시스템 관리' },
    load: () => import('../pages/oam/if-mgt-screen.js'),
  }),
  Object.freeze({
    code: 'LOGIN',
    title: '로그인',
    path: '/login',
    requiresAuth: false,
    /**
     * @description 「로그인」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 LOGIN 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/lgi/login-screen.js'),
  }),
  Object.freeze({
    code: 'HOME',
    title: '홈',
    path: '/',
    permission: 'DASHBOARD',
    requiresAuth: true,
    /**
     * @description 「홈」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 HOME 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/das/home-screen.js'),
  }),
  Object.freeze({
    code: 'DASHBOARD',
    title: '대시보드',
    userNav: { group: 'U0', title: '대시보드', order: 0 }, // 일반사용자 '홈' 그룹에도 표시(업무 대시보드 통합)
    path: '/pages/das/dashboard.html',
    parentCode: 'HOME',
    aliases: ['/dashboard', '/das/dashboard'],
    permission: 'DASHBOARD',
    requiresAuth: true,
    /**
     * @description 「대시보드」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 DASHBOARD 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/das/role-dashboard-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'UAM_USER_MGT',
      id: 101001000,
      title: '사용자 관리',
      group: 'UAM',
      path: '/admin/uam/user-mgt',
      permission: 'UAM_USER_MGT',
      requiresAuth: true,
      section: 'UAM_SCREENS',
      aliases: ['/admin/user', '/admin/uom/user-mgt', '/admin/uom-user-mgt', '/admin/uam-user-mgt'],
    },
    /**
     * @description 「사용자 관리」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 UAM_USER_MGT 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/uom/user-mgt-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'UAM_USER_GRP',
      id: 101002000,
      title: '사용자그룹 관리',
      group: 'UAM',
      path: '/admin/uam/user-grp',
      permission: 'UAM_USER_GRP',
      requiresAuth: true,
      section: 'UAM_SCREENS',
      aliases: [
        '/uom/user-group',
        '/admin/uom/usr-grp',
        '/admin/uom-usr-grp',
        '/admin/uam-user-grp',
      ],
    },
    /**
     * @description 「사용자 그룹 관리」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 UAM_USER_GRP 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/uom/usr-grp-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'UAM_USER_HIST',
      id: 101003000,
      title: '사용자 변경 이력',
      group: 'UAM',
      path: '/admin/uam/user-hist',
      permission: 'UAM_USER_HIST',
      requiresAuth: true,
      section: 'UAM_SCREENS',
      aliases: [
        '/uom/user-history',
        '/admin/uom/user-hist',
        '/admin/uom-user-hist',
        '/admin/uam-user-hist',
      ],
    },
    /**
     * @description 「사용자 변경 이력」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 UAM_USER_HIST 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/uom/user-hist-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'UOM_EMP_MGT',
      id: 102001000,
      title: '사원 관리',
      group: 'UOM',
      path: '/admin/uom/emp-mgt',
      permission: 'UOM_EMP_MGT',
      requiresAuth: true,
      section: 'UOM_SCREENS',
      aliases: ['/admin/uom-emp-mgt'],
    },
    /**
     * @description 「사원 관리」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 UOM_EMP_MGT 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/uom/emp-mgt-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'UOM_DEPT_MGT',
      id: 102002000,
      title: '조직·부서 관리',
      group: 'UOM',
      path: '/admin/uom/org-tree',
      permission: 'UOM_DEPT_MGT',
      requiresAuth: true,
      section: 'UOM_SCREENS',
      aliases: ['/admin/dept', '/admin/uom-org-tree', '/admin/uom-dept-mgt'],
    },
    /**
     * @description 「부서 관리」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 UOM_DEPT_MGT 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/uom/org-tree-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'UOM_POS_MGT',
      id: 102003000,
      title: '직급·직책 관리',
      group: 'UOM',
      path: '/admin/uom/pos-mgt',
      permission: 'UOM_POS_MGT',
      requiresAuth: true,
      section: 'UOM_SCREENS',
      aliases: ['/uom/position', '/admin/uom-pos-mgt'],
    },
    /**
     * @description 「직급직무 기준」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 UOM_POS_MGT 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/uom/pos-mgt-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'UOM_APPT_MGT',
      id: 102004000,
      title: '인사발령 관리',
      group: 'UOM',
      path: '/admin/uom/map-trf',
      permission: 'UOM_APPT_MGT',
      requiresAuth: true,
      section: 'UOM_SCREENS',
      aliases: ['/uom/assignment-history', '/admin/uom-map-trf', '/admin/uom-appt-mgt'],
      integration: 'appointments',
    },
    load: () => import('../pages/uom/map-trf-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'UOM_HIST',
      id: 102005000,
      title: '인사변경 이력',
      group: 'UOM',
      path: '/admin/uom/org-hist',
      permission: 'UOM_HIST',
      requiresAuth: true,
      section: 'UOM_SCREENS',
      aliases: ['/uom/organization-history', '/admin/uom-org-hist', '/admin/uom-hist'],
      integration: 'personnel-history',
    },
    load: integrated,
  }),
  Object.freeze({
    ...{
      code: 'AMM_ROLE_MGT',
      id: 103001000,
      title: '역할 관리',
      group: 'AMM',
      path: '/admin/amm/role-mgt',
      permission: 'AMM_ROLE_MGT',
      requiresAuth: true,
      section: 'AMM_SCREENS',
      aliases: ['/amm/role', '/admin/amm-role-mgt'],
    },
    load: () => import('../pages/amm/role-mgt-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'AMM_MAP_USR',
      id: 103002000,
      title: '사용자별 권한 관리',
      group: 'AMM',
      path: '/admin/amm/map-usr',
      permission: 'AMM_MAP_USR',
      requiresAuth: true,
      section: 'AMM_SCREENS',
      aliases: ['/admin/user-author', '/admin/amm-map-usr'],
    },
    /**
     * @description 「권한별 사용자 관리」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 AMM_MAP_USR 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/amm/map-usr-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'AMM_MENU_TREE',
      id: 103003000,
      title: '메뉴 관리',
      group: 'AMM',
      path: '/admin/amm/menu-tree',
      permission: 'AMM_MENU_TREE',
      requiresAuth: true,
      section: 'AMM_SCREENS',
      aliases: ['/admin/menu', '/admin/amm-menu-tree'],
    },
    /**
     * @description 「메뉴 관리」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 AMM_MENU_TREE 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/amm/menu-tree-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'AMM_PROG_MGT',
      id: 103004000,
      title: '프로그램 관리',
      group: 'AMM',
      path: '/admin/amm/prog-mgt',
      permission: 'AMM_PROG_MGT',
      requiresAuth: true,
      section: 'AMM_SCREENS',
      aliases: ['/admin/program', '/admin/amm-prog-mgt'],
    },
    /**
     * @description 「프로그램 관리」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 AMM_PROG_MGT 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/amm/prog-mgt-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'CIM_SYS_MGT',
      id: 104001000,
      title: '시스템 관리',
      group: 'CIM',
      path: '/admin/cim/sys-application',
      permission: 'CIM_SYS_MGT',
      requiresAuth: true,
      section: 'CIM_SCREENS',
      aliases: ['/admin/sys', '/admin/sys-application', '/admin/cim-sys-mgt', '/pages/cim/sys-app.html'],
    },
    // 설계서 CIM_SYS_MGT 는 한 화면 안의 4개 탭이므로 통합 탭 화면(menu-integrations)을 거치지 않고 직접 연다.
    load: () => import('../pages/cim/sys-application-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'CIM_SEC_POL',
      id: 104002000,
      title: '로그인보안 정책',
      group: 'CIM',
      path: '/admin/cim/sec-pol',
      permission: 'CIM_SEC_POL',
      requiresAuth: true,
      section: 'CIM_SCREENS',
      aliases: ['/admin/security', '/admin/cim-sec-pol'],
    },
    /**
     * @description 「로그인보안 정책」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 CIM_SEC_POL 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/cim/sec-pol-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'CIM_CODE_MGT',
      id: 104003000,
      title: '공통코드 관리',
      group: 'CIM',
      path: '/admin/cim/code-mgt',
      permission: 'CIM_CODE_MGT',
      requiresAuth: true,
      section: 'CIM_SCREENS',
      aliases: ['/admin/common-code', '/admin/cim-code-mgt'],
      integration: 'codes',
    },
    load: integrated,
  }),
  Object.freeze({
    code: 'MYW_BP_INQ', id: 108013000, title: '거래처 조회', group: 'MYW',
    path: '/pages/myw/partner-inq.html', permission: 'MYW_BP_INQ', requiresAuth: true,
    section: 'MYW_SCREENS', nav: { group: 'NAV_MYW', section: null, order: 20 }, load: () => import('../pages/myw/partner-inq-screen.js'),
  }),
  Object.freeze({
    code: 'CIM_BP_MGT', id: 104010000, title: '거래처 관리', group: 'CIM',
    path: '/admin/cim/partner', permission: 'CIM_BP_MGT', requiresAuth: true,
    section: 'CIM_SCREENS', load: () => import('../pages/cim/partner-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'CIM_MSG_MGT',
      id: 104004000,
      title: '메시지 관리',
      group: 'CIM',
      path: '/admin/cim/msg-mgt',
      permission: 'CIM_MSG_MGT',
      requiresAuth: true,
      section: 'CIM_SCREENS',
      aliases: ['/admin/common-msg', '/admin/cim-msg-mgt'],
    },
    /**
     * @description 「메시지 관리」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 CIM_MSG_MGT 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/cim/msg-mgt-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'CIM_CAL_MGT',
      id: 104005000,
      title: '공휴일 관리',
      group: 'CIM',
      path: '/admin/cim/cal-mgt',
      permission: 'CIM_CAL_MGT',
      requiresAuth: true,
      section: 'CIM_SCREENS',
      aliases: ['/cim/calendar', '/admin/cim-cal-mgt'],
    },
    /**
     * @description 「공휴일 관리」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 CIM_CAL_MGT 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/cim/cal-mgt-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'CIM_HIST_MGT',
      id: 104006000,
      title: '기준정보 변경 이력',
      group: 'CIM',
      path: '/admin/cim/hist-mgt',
      permission: 'CIM_HIST_MGT',
      requiresAuth: true,
      section: 'CIM_SCREENS',
      aliases: ['/admin/data-history', '/admin/cim-hist-mgt'],
    },
    /**
     * @description 「기준정보 변경 이력」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 CIM_HIST_MGT 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/cim/hist-mgt-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'CSM_NOTI_MGT',
      id: 105001000,
      title: '공지사항 관리',
      group: 'CSM',
      path: '/admin/csm/noti-mgt',
      permission: 'CSM_NOTI_MGT',
      requiresAuth: true,
      section: 'CSM_SCREENS',
      aliases: ['/csm/notice', '/admin/csm-noti-mgt'],
    },
    /**
     * @description 「공지사항 관리」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 CSM_NOTI_MGT 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/csm/noti-mgt-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'CSM_BRD_MGT',
      id: 105002000,
      title: '게시판 관리',
      group: 'CSM',
      path: '/admin/csm/brd-mgt',
      permission: 'CSM_BRD_MGT',
      requiresAuth: true,
      section: 'CSM_SCREENS',
      aliases: ['/csm/board', '/admin/csm-brd-mgt'],
    },
    /**
     * @description 「게시판 관리」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 CSM_BRD_MGT 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/csm/brd-mgt-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'CSM_FILE_MGT',
      id: 105003000,
      title: '첨부파일 관리',
      group: 'CSM',
      path: '/admin/csm/file-mgt',
      permission: 'CSM_FILE_MGT',
      requiresAuth: true,
      section: 'CSM_SCREENS',
      aliases: ['/admin/file', '/admin/csm-file-mgt'],
    },
    /**
     * @description 「첨부파일 관리」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 CSM_FILE_MGT 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/csm/file-mgt-screen.js'),
  }),
  // [주의] 이 ID와 권한 코드는 서버 메뉴 등록 시 담당자와 확인해야 한다.
  Object.freeze({
    code: 'CSM_FAQ_QNA_MGT',
    id: 105090000,
    title: 'FAQ·Q&A 관리',
    group: 'CSM',
    path: '/admin/csm/faq-qna-mgt',
    permission: 'CSM_FAQ_QNA_MGT',
    requiresAuth: true,
    section: 'CSM_SCREENS',
    load: () => import('../pages/csm/faq-qna-mgt-screen.js'),
  }),
  // [주의] ID와 권한 코드는 서버 메뉴 등록 시 담당자와 확인해야 한다.
  Object.freeze({
    code: 'CSM_LIBRARY_MGT', id: 105091000, title: '자료실 관리', group: 'CSM',
    path: '/admin/csm/library-mgt', permission: 'CSM_LIBRARY_MGT', requiresAuth: true,
    section: 'CSM_SCREENS', load: () => import('../pages/csm/library-mgt-screen.js'),
  }),
  Object.freeze({
    code: 'CSM_BANNER_MGT', id: 105092000, title: '배너·팝업 관리', group: 'CSM',
    path: '/admin/csm/banner-mgt', permission: 'CSM_BANNER_MGT', requiresAuth: true,
    section: 'CSM_SCREENS', load: () => import('../pages/csm/banner-mgt-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'CSM_MSG_TPL',
      id: 105004000,
      title: '알림 템플릿 관리',
      group: 'CSM',
      path: '/admin/csm/msg-tpl',
      permission: 'CSM_MSG_TPL',
      requiresAuth: true,
      section: 'CSM_SCREENS',
      aliases: ['/csm/message-template', '/admin/csm-msg-tpl'],
    },
    /**
     * @description 「알림 템플릿 관리」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 CSM_MSG_TPL 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/csm/msg-tpl-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'CSM_APPR_CFG',
      id: 105006000,
      title: '결재 기준 관리',
      group: 'CSM',
      path: '/admin/csm/appr-cfg',
      permission: 'CSM_APPR_CFG',
      requiresAuth: true,
      section: 'CSM_SCREENS',
      aliases: ['/admin/csm-appr-cfg'],
    },
    load: pending,
  }),
  Object.freeze({
    ...{
      code: 'APR_CFG',
      id: 106001000,
      title: '결재 기준 관리',
      group: 'APR_ADMIN',
      path: '/admin/apr/config',
      permission: 'APR_CFG',
      requiresAuth: true,
      section: 'APR_ADMIN_SCREENS',
      aliases: ['/admin/apr-cfg'],
    },
    load: pending,
  }),
  Object.freeze({
    ...{
      code: 'OAM_LOG_LGN',
      id: 107001000,
      title: '접속 이력 조회',
      group: 'OAM',
      path: '/admin/oam/log-lgn',
      permission: 'OAM_LOG_LGN',
      requiresAuth: true,
      section: 'OAM_SCREENS',
      aliases: ['/admin/login-history', '/admin/oam-log-lgn'],
      integration: 'logs',
    },
    load: integrated,
  }),
  Object.freeze({
    ...{
      code: 'OAM_LOG_PII',
      id: 107002000,
      title: '개인정보 접근 이력',
      group: 'OAM',
      path: '/admin/oam/log-pii',
      permission: 'OAM_LOG_PII',
      requiresAuth: true,
      section: 'OAM_SCREENS',
      aliases: ['/admin/pii-history', '/admin/oam-log-pii'],
    },
    /**
     * @description 「개인정보 접근 이력」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 OAM_LOG_PII 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/oam/log-pii-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'OAM_LOG_AUDIT',
      id: 107003000,
      title: '데이터 변경 감사',
      group: 'OAM',
      path: '/admin/oam/log-audit',
      permission: 'OAM_LOG_AUDIT',
      requiresAuth: true,
      section: 'OAM_SCREENS',
      aliases: [
        '/admin/amm/hist-chg',
        '/amm/authority-history',
        '/admin/amm-hist-chg',
        '/admin/oam-log-audit',
      ],
    },
    /**
     * @description 「데이터 변경 감사」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 OAM_LOG_AUDIT 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/amm/hist-chg-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'OAM_LOG_IF',
      id: 107005000,
      title: '연계(I/F) 이력 관리',
      group: 'OAM',
      path: '/admin/oam/log-if',
      permission: 'OAM_LOG_IF',
      requiresAuth: true,
      section: 'OAM_SCREENS',
      aliases: ['/admin/oam-log-if'],
    },
    load: pending,
  }),
  Object.freeze({
    ...{
      code: 'OAM_ERR_LOG',
      id: 107006000,
      title: '시스템 모니터링',
      group: 'OAM',
      path: '/admin/oam/err-log',
      permission: 'OAM_ERR_LOG',
      requiresAuth: true,
      section: 'OAM_SCREENS',
      aliases: ['/admin/error-log', '/admin/oam-err-log', '/admin/oam/ops-status'],
    },
    /**
     * @description 「시스템 모니터링」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 OAM_ERR_LOG 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/oam/err-log-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'OAM_BATCH_MGT',
      id: 107007000,
      title: '배치 운영',
      group: 'OAM',
      path: '/admin/oam/batch-mgt',
      permission: 'OAM_BATCH_MGT',
      requiresAuth: true,
      section: 'OAM_SCREENS',
      aliases: ['/admin/batch', '/admin/oam-batch-mgt'],
    },
    /**
     * @description 「배치스케줄 관리」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 OAM_BATCH_MGT 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/oam/batch-mgt-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'MYW_DASH_MAIN',
      id: 108001000,
      title: '사용자 홈',
      group: 'MYW',
      path: '/pages/myw/dash-main.html',
      permission: 'MYW_DASH_MAIN',
      requiresAuth: true,
      section: 'MYW_SCREENS',
      nav: { group: 'NAV_MYW', section: null, order: 1 },
      aliases: ['/myw/dashboard', '/admin/myw-dash-main'],
    },
    /**
     * @description 「업무 대시보드」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 MYW_DASH_MAIN 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/myw/dash-main-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'MYW_TODO_CAL',
      id: 108002000,
      title: '일정관리',
      group: 'MYW',
      path: '/pages/myw/todo-cal.html',
      permission: 'MYW_TODO_CAL',
      requiresAuth: true,
      section: 'MYW_SCREENS',
      nav: { group: 'NAV_MYW', section: null, order: 6, title: '일정관리' },
      aliases: ['/myw/todo', '/admin/myw-todo-cal'],
    },
    /**
     * @description 「일정관리」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 MYW_TODO_CAL 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/myw/todo-cal-screen.js'),
  }),
  Object.freeze({
    code: 'USR_MEET_RSV', id: 108010000, title: '회의실 예약', group: 'MYW', path: '/user/myw/meet-rsv',
    permission: 'USR_MEET_RSV', requiresAuth: true, section: 'MYW_SCREENS',
    nav: { group: 'NAV_MYW', section: null, order: 8 },
    load: () => import('../pages/myw/meet-rsv-screen.js'),
  }),
  Object.freeze({
    code: 'USR_EDU_LIST', id: 108011000, title: '교육관리', group: 'MYW', path: '/user/myw/edu-list',
    permission: 'USR_EDU_LIST', requiresAuth: true, section: 'MYW_SCREENS',
    nav: { group: 'NAV_MYW', section: null, order: 10 },
    load: () => import('../pages/myw/edu-list-screen.js'),
  }),
  Object.freeze({
    code: 'USR_GALLERY_LIST', id: 112007000, title: '갤러리', group: 'CDV_ORG', path: '/user/cdv/gallery',
    permission: 'USR_GALLERY_LIST', requiresAuth: true, section: 'CDV_ORG_SCREENS',
    nav: { group: 'NAV_ORG', section: 'NAV_ORG', order: 4 },
    load: () => import('../pages/cdv/gallery-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'APR_REQ_SUB',
      id: 109001000,
      title: '기안 작성',
      group: 'APR',
      path: '/pages/apr/req-sub.html',
      permission: 'APR_REQ_SUB',
      requiresAuth: true,
      section: 'APR_SCREENS',
      nav: { group: 'NAV_MYW', section: 'NAV_MYW_APR', order: 1, title: '기안 작성' },
      aliases: ['/apr/request', '/admin/apr-req-sub'],
    },
    /**
     * @description 「결재 작성」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 APR_REQ_SUB 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/apr/req-sub-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'APR_BOX_WAIT',
      id: 109002000,
      title: '결재 대기',
      group: 'APR',
      path: '/pages/apr/box-wait.html',
      permission: 'APR_BOX_WAIT',
      requiresAuth: true,
      section: 'APR_SCREENS',
      nav: { group: 'NAV_MYW', section: 'NAV_MYW_APR', order: 2 },
      aliases: ['/apr/pending', '/admin/apr-box-wait'],
    },
    /**
     * @description 「결재 대기함」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 APR_BOX_WAIT 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/apr/box-wait-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'APR_BOX_DONE',
      id: 109003000,
      title: '결재 현황',
      group: 'APR',
      path: '/pages/apr/box-done.html',
      permission: 'APR_BOX_DONE',
      requiresAuth: true,
      section: 'APR_SCREENS',
      nav: { group: 'NAV_MYW', section: 'NAV_MYW_APR', order: 3, title: '결재 현황' },
      aliases: ['/apr/completed', '/admin/apr-box-done'],
    },
    /**
     * @description 「결재 현황」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 APR_BOX_DONE 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/apr/box-done-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'APR_LINE_MGT',
      id: 109004000,
      title: '결재선·대결 관리',
      group: 'APR',
      path: '/pages/apr/line-mgt.html',
      permission: 'APR_LINE_MGT',
      requiresAuth: true,
      section: 'APR_SCREENS',
      nav: { group: 'NAV_MYW', section: 'NAV_MYW_APR', order: 4 },
      aliases: ['/admin/apr-line-mgt'],
    },
    load: () => import('../pages/apr/line-mgt-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'CMN_NOTI_VIEW',
      id: 110001000,
      title: '공지사항',
      group: 'CMN',
      path: '/pages/cmn/noti-view.html',
      permission: 'CMN_NOTI_VIEW',
      requiresAuth: true,
      section: 'CMN_SCREENS',
      nav: { group: 'NAV_CMN', section: 'NAV_CMN', order: 1 },
      aliases: ['/cmn/notice', '/admin/cmn-noti-view'],
    },
    /**
     * @description 「공지사항」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 CMN_NOTI_VIEW 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/cmn/noti-view-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'CMN_BRD_POST',
      id: 110002000,
      title: '게시판',
      group: 'CMN',
      path: '/pages/cmn/brd-post.html',
      permission: 'CMN_BRD_POST',
      requiresAuth: true,
      section: 'CMN_SCREENS',
      nav: { group: 'NAV_CMN', section: 'NAV_CMN', order: 2, title: '게시판' },
      aliases: ['/cmn/board', '/admin/cmn-brd-post'],
    },
    /**
     * @description 「업무 게시판」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 CMN_BRD_POST 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/cmn/brd-post-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'CMN_HELP',
      id: 110003000,
      title: '문의하기(Q&A)',
      group: 'CMN',
      path: '/pages/cmn/help.html',
      permission: 'CMN_HELP',
      requiresAuth: true,
      section: 'CMN_SCREENS',
      nav: { group: 'NAV_CMN', section: 'NAV_CMN', order: 5, title: '문의하기(Q&A)' },
      aliases: ['/admin/cmn-help'],
    },
    /**
     * @description 「문의 요청」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 CMN_HELP 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/cmn/help-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'DOC_FILE_LIB',
      id: 111001000,
      title: '사내 자료실',
      group: 'DOC',
      path: '/pages/doc/file-lib.html',
      permission: 'DOC_FILE_LIB',
      requiresAuth: true,
      section: 'DOC_SCREENS',
      nav: { group: 'NAV_CMN', section: 'NAV_CMN', order: 3, title: '사내 자료실' },
      aliases: ['/doc/library', '/admin/doc-file-lib'],
    },
    /**
     * @description 「전사 자료실·표준서식」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 DOC_FILE_LIB 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/doc/file-lib-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'DOC_SHR_MGT',
      id: 111002000,
      title: '업무 문서함',
      group: 'DOC',
      path: '/pages/doc/shr-mgt.html',
      permission: 'DOC_SHR_MGT',
      requiresAuth: true,
      section: 'DOC_SCREENS',
      nav: { group: 'NAV_MYW', section: null, order: 5, title: '업무 문서함' },
      aliases: ['/doc/shared', '/admin/doc-shr-mgt'],
    },
    /**
     * @description 「내 문서 공유 문서」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 DOC_SHR_MGT 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/doc/shr-mgt-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'CDV_ORG_DIR',
      id: 112001000,
      title: '조직도',
      group: 'CDV_ORG',
      path: '/pages/cdv/org-dir.html',
      permission: 'CDV_ORG_DIR',
      requiresAuth: true,
      section: 'CDV_ORG_SCREENS',
      nav: { group: 'NAV_ORG', section: 'NAV_ORG', order: 1, title: '조직도' },
      aliases: ['/cdv/directory', '/admin/cdv-org-dir'],
    },
    /**
     * @description 「조직도 임직원 찾기」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 CDV_ORG_DIR 정의 → core/router/router.js의 route.load().
     */
    integration: 'organization-directory',
    load: integrated,
  }),
  Object.freeze({
    ...{
      code: 'MYW_PROF_MGT',
      id: 108003000,
      title: '내 정보',
      group: 'MYW',
      path: '/pages/myw/prof-mgt.html',
      permission: 'MYW_PROF_MGT',
      requiresAuth: true,
      section: 'MYW_SCREENS',
      nav: { group: 'NAV_MYP', section: 'NAV_MYP', order: 1, title: '내 정보', alsoSidebar: true },
      aliases: ['/myw/profile', '/admin/myw-prof-mgt'],
      headerMenu: 'profile',
    },
    /**
     * @description 「내 정보 변경」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 MYW_PROF_MGT 정의 → core/router/router.js의 route.load().
     */
    integration: 'my-profile',
    load: integrated,
  }),
  Object.freeze({
    ...{
      code: 'MYW_PROF_AUTH',
      id: 108004000,
      title: '내 권한·접속 이력',
      group: 'MYW',
      path: '/pages/myw/prof-auth.html',
      permission: 'MYW_PROF_AUTH',
      requiresAuth: true,
      section: 'MYW_SCREENS',
      nav: { group: 'NAV_MYP', section: 'NAV_MYP', order: 5, alsoSidebar: true },
      aliases: ['/myw/authority', '/admin/myw-prof-auth'],
      headerMenu: 'profile',
    },
    /**
     * @description 「내 권한 접속 이력」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 MYW_PROF_AUTH 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/myw/prof-auth-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'CMN_MSG_BOX',
      id: 110004000,
      title: '알림함',
      group: 'CMN',
      path: '/pages/cmn/msg-box.html',
      permission: 'CMN_MSG_BOX',
      requiresAuth: true,
      section: 'CMN_SCREENS',
      nav: { group: 'NAV_MYP', section: 'NAV_MYP', order: 2, title: '알림함·알림 설정', alsoSidebar: true },
      aliases: ['/cmn/inbox', '/admin/cmn-msg-box'],
      headerMenu: 'notifications',
    },
    /**
     * @description 「알림함 수신 설정」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 CMN_MSG_BOX 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/cmn/msg-box-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'UOM_EMP_POP',
      id: 102001001,
      title: '사원 등록',
      group: 'UOM',
      path: '/admin/uom/emp-mgt/register',
      permission: 'UOM_EMP_MGT',
      requiresAuth: true,
      section: 'UOM_SCREENS',
      aliases: ['/admin/uom-emp-pop'],
      hidden: true,
      activeMenuCode: 'UOM_EMP_MGT',
      parentTitle: '사원 관리',
      menuType: 'popup',
    },
    load: pending,
  }),
  Object.freeze({
    ...{
      code: 'UOM_EMP_EDIT',
      id: 102001002,
      title: '사원 수정',
      group: 'UOM',
      path: '/admin/uom/emp-mgt/edit',
      permission: 'UOM_EMP_MGT',
      requiresAuth: true,
      section: 'UOM_SCREENS',
      aliases: ['/admin/uom-emp-edit'],
      hidden: true,
      activeMenuCode: 'UOM_EMP_MGT',
      parentTitle: '사원 관리',
      menuType: 'popup',
    },
    load: pending,
  }),
  Object.freeze({
    ...{
      code: 'UAM_USER_POP',
      id: 101001001,
      title: '사용자 등록',
      group: 'UAM',
      path: '/admin/uam/user-mgt/register',
      permission: 'UAM_USER_MGT',
      requiresAuth: true,
      section: 'UAM_SCREENS',
      aliases: ['/admin/user/register', '/admin/uom/user-mgt/register', '/admin/uam-user-pop'],
      hidden: true,
      activeMenuCode: 'UAM_USER_MGT',
      parentTitle: '사용자 관리',
      menuType: 'popup',
    },
    /**
     * @description 「사용자 등록」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 UAM_USER_POP 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/uom/user-mgt-detail-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'UAM_USER_EDIT',
      id: 101001002,
      title: '사용자 수정',
      group: 'UAM',
      path: '/admin/uam/user-mgt/edit',
      permission: 'UAM_USER_MGT',
      requiresAuth: true,
      section: 'UAM_SCREENS',
      aliases: ['/admin/user/edit', '/admin/uom/user-mgt/edit', '/admin/uam-user-edit'],
      hidden: true,
      activeMenuCode: 'UAM_USER_MGT',
      parentTitle: '사용자 관리',
      menuType: 'popup',
    },
    /**
     * @description 「사용자 수정」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 UAM_USER_EDIT 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/uom/user-mgt-detail-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'CSM_APPR_POP',
      id: 105006001,
      title: '결재선 상세편집 팝업',
      group: 'CSM',
      path: '/admin/csm/appr-cfg/detail',
      permission: 'CSM_APPR_CFG',
      requiresAuth: true,
      section: 'CSM_SCREENS',
      aliases: ['/admin/csm-appr-pop'],
      hidden: true,
      activeMenuCode: 'CSM_APPR_CFG',
      parentTitle: '결재 기준 관리',
      menuType: 'popup',
    },
    load: pending,
  }),
  Object.freeze({
    ...{
      code: 'UOM_LEAVE_MGT',
      id: 102013001,
      title: '휴직·복직·퇴사',
      group: 'UOM',
      path: '/admin/uom/leave-mgt',
      permission: 'UOM_LEAVE_MGT',
      requiresAuth: true,
      section: 'UOM_SCREENS',
      aliases: ['/admin/uom-leave-mgt'],
      hidden: true,
    },
    /**
     * @description 「휴직·퇴사」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 UOM_LEAVE_MGT 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/uom/leave-mgt-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'UOM_AUTH_GRP',
      id: 102010001,
      title: '권한그룹 관리',
      group: 'UOM',
      path: '/admin/uom/auth-grp',
      permission: 'UOM_AUTH_GRP',
      requiresAuth: true,
      section: 'UOM_SCREENS',
      aliases: ['/admin/author-group', '/admin/uom-auth-grp'],
      hidden: true,
    },
    /**
     * @description 「권한그룹 관리」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 UOM_AUTH_GRP 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/uom/auth-grp-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'AMM_MAP_GRP',
      id: 103007001,
      title: '그룹별 권한 관리',
      group: 'AMM',
      path: '/admin/amm/map-grp',
      permission: 'AMM_MAP_GRP',
      requiresAuth: true,
      section: 'AMM_SCREENS',
      aliases: ['/amm/group-authority', '/admin/amm-map-grp'],
      hidden: true,
    },
    /**
     * @description 「권한관리」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 AMM_MAP_GRP 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/amm/map-grp-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'CIM_SYS_CFG',
      id: 104007001,
      title: '시스템 환경설정 관리',
      group: 'CIM',
      path: '/admin/cim/sys-cfg',
      permission: 'CIM_SYS_CFG',
      requiresAuth: true,
      section: 'CIM_SCREENS',
      aliases: ['/admin/config', '/admin/cim-sys-cfg'],
      hidden: true,
    },
    /**
     * @description 「시스템 환경설정 관리」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 CIM_SYS_CFG 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/cim/sys-cfg-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'CIM_CAT_TREE',
      id: 104009001,
      title: '공통 분류체계 관리',
      group: 'CIM',
      path: '/admin/cim/cat-tree',
      permission: 'CIM_CAT_TREE',
      requiresAuth: true,
      section: 'CIM_SCREENS',
      aliases: ['/cim/category', '/admin/cim-cat-tree'],
      hidden: true,
    },
    /**
     * @description 「공통 분류체계 관리」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 CIM_CAT_TREE 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/cim/cat-tree-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'CSM_FILE_POL',
      id: 105008001,
      title: '파일 업로드 정책 관리',
      group: 'CSM',
      path: '/admin/csm/file-pol',
      permission: 'CSM_FILE_POL',
      requiresAuth: true,
      section: 'CSM_SCREENS',
      aliases: ['/admin/file-policy', '/admin/csm-file-pol'],
      hidden: true,
    },
    /**
     * @description 「파일 업로드 정책 관리」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 CSM_FILE_POL 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/csm/file-pol-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'OAM_STAT_USE',
      id: 107010001,
      title: '통계 대시보드',
      group: 'OAM',
      path: '/admin/oam/stat-use',
      permission: 'OAM_STAT_USE',
      requiresAuth: true,
      section: 'OAM_SCREENS',
      aliases: ['/oam/usage-statistics', '/admin/oam-stat-use'],
      hidden: true,
    },
    /**
     * @description 「시스템 사용현황 통계」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 OAM_STAT_USE 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/oam/stat-use-screen.js'),
  }),
  Object.freeze({
    ...{
      code: 'CDV_CODE_DIR',
      id: 112004001,
      title: '업무기준 조회',
      group: 'CDV_ORG',
      path: '/user/cdv/code-dir',
      permission: 'CDV_CODE_DIR',
      requiresAuth: true,
      section: 'CDV_ORG_SCREENS',
      aliases: ['/cdv/common-code', '/admin/cdv-code-dir'],
      hidden: true,
    },
    /**
     * @description 「공통코드·업무기준」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 CDV_CODE_DIR 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/cdv/code-dir-screen.js'),
  }),
  Object.freeze({
    ...{
      legacy: true,
      code: 'SERVICE_APPROVAL',
      title: '관리자 변경 승인 관리',
      group: 'APR',
      path: '/admin/approval',
      permission: 'M4310',
      requiresAuth: true,
      section: 'APR_SCREENS',
      aliases: ['/admin/service-approval'],
      hidden: true,
    },
    /**
     * @description 「관리자 변경 승인 관리」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 SERVICE_APPROVAL 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/legacy/approval-screen.js'),
  }),
  Object.freeze({
    ...{
      legacy: true,
      code: 'SUPPORT_DATA_DICTIONARY',
      title: '데이터사전 관리',
      group: 'CDV_ORG',
      path: '/admin/data-dictionary',
      permission: 'M6110',
      requiresAuth: true,
      section: 'CDV_ORG_SCREENS',
      aliases: ['/admin/support-data-dictionary'],
      hidden: true,
    },
    /**
     * @description 「데이터사전 관리」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 SUPPORT_DATA_DICTIONARY 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/legacy/data-dictionary-screen.js'),
  }),
  // 사용자 화면에서 로그인 사용자가 FAQ 목록·답변을 조회한다.
  Object.freeze({
    ...{
      code: 'MYW_ATT',
      id: 108008000,
      title: '출퇴근 등록',
      group: 'MYW',
      path: '/pages/myw/att.html',
      permission: 'MYW_ATT',
      requiresAuth: true,
      section: 'MYW_SCREENS',
      nav: { group: 'NAV_MYW', section: 'NAV_MYW_ATT', order: 1, title: '출퇴근 등록' },
    },
    /**
     * @description 「근태관리」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 MYW_ATT 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/myw/att-screen.js'),
  }),
  // 신청·조회 API가 없어 실제 입력이나 결과를 노출하지 않는 사용자 화면이다.
  Object.freeze({
    ...{
      code: 'MYW_LEAVE',
      id: 108009000,
      title: '휴가 신청',
      group: 'MYW',
      path: '/pages/myw/leave.html',
      permission: 'MYW_LEAVE',
      requiresAuth: true,
      section: 'MYW_SCREENS',
      nav: { group: 'NAV_MYW', section: 'NAV_MYW_LEAVE', order: 1, title: '휴가 신청' },
    },
    /**
     * @description 「휴가관리」 화면의 모듈을 지연 로드한다.
     * @사용처 routes의 MYW_LEAVE 정의 → core/router/router.js의 route.load().
     */
    load: () => import('../pages/myw/leave-screen.js'),
  }),
  // 기존 서비스 신청 API를 이용하는 사용자 화면이다.
  Object.freeze({
    ...{
      code: 'MYW_SVC_REQ',
      id: 108012000, // 문서 원본의 USR_MEET_RSV(108010000) 중복을 피해 재배정
      title: '서비스 신청',
      group: 'MYW',
      path: '/pages/myw/svc-req.html',
      permission: 'MYW_SVC_REQ',
      requiresAuth: true,
      section: 'MYW_SCREENS',
      nav: { group: 'NAV_MYW', section: null, order: 7, title: '서비스 신청' },
    },
    load: () => import('../pages/myw/svc-req-screen.js'),
  }),
  // 사용자 화면에서 로그인 사용자가 FAQ 목록·답변을 조회한다.
  Object.freeze({
    ...{
      code: 'CMN_FAQ',
      id: 110007000,
      title: '자주 묻는 질문(FAQ)',
      group: 'CMN',
      path: '/pages/cmn/faq.html',
      permission: 'CMN_FAQ',
      requiresAuth: true,
      section: 'CMN_SCREENS',
      nav: { group: 'NAV_CMN', section: 'NAV_CMN', order: 4, title: '자주 묻는 질문(FAQ)' },
    },
    load: () => import('../pages/cmn/faq-screen.js'),
  }),
  // 설문 API 미연결 상태를 화면에서 구체적으로 안내한다.
  Object.freeze({
    ...{
      code: 'CMN_SURVEY',
      id: 110008000,
      title: '설문조사',
      group: 'CMN',
      path: '/pages/cmn/survey.html',
      permission: 'CMN_SURVEY',
      requiresAuth: true,
      section: 'CMN_SCREENS',
      nav: { group: 'NAV_CMN', section: 'NAV_CMN', order: 6 },
    },
    load: () => import('../pages/cmn/survey-screen.js'),
  }),
  // 일반 사용자 디렉터리 API와 공개 항목 정책이 확정되지 않아 입력·조회는 비활성화한다.
  Object.freeze({
    ...{
      code: 'CDV_ORG_ADDR',
      id: 112005000,
      title: '임직원 찾기',
      group: 'CDV_ORG',
      path: '/pages/cdv/org-addr.html',
      aliases: ['/user/cdv/addr', '/cdv/employee-directory', '/admin/cdv-org-addr'],
      permission: 'CDV_ORG_ADDR',
      requiresAuth: true,
      section: 'CDV_ORG_SCREENS',
      nav: { group: 'NAV_ORG', section: 'NAV_ORG', order: 2, title: '임직원 찾기' },
    },
    load: () => import('../pages/cdv/addr-screen.js'),
  }),
  // 행사 API 미연결 상태를 화면에서 구체적으로 안내한다.
  Object.freeze({
    ...{
      code: 'CDV_ORG_EVENT',
      id: 112006000,
      title: '행사·이벤트',
      group: 'CDV_ORG',
      path: '/pages/cdv/org-event.html',
      aliases: ['/user/cdv/event', '/cdv/event'],
      permission: 'CDV_ORG_EVENT',
      requiresAuth: true,
      section: 'CDV_ORG_SCREENS',
      nav: { group: 'NAV_ORG', section: 'NAV_ORG', order: 3 },
    },
    load: () => import('../pages/cdv/event-screen.js'),
  }),
  // 인증·비밀번호 변경 로직은 변경하지 않고 현재 미연결 상태를 안내한다.
  Object.freeze({
    ...{
      code: 'MYP_PWD',
      headerMenu: 'profile',
      id: 113001000,
      title: '비밀번호 변경',
      group: 'MYP',
      path: '/pages/myp/pwd.html',
      aliases: ['/user/myp/pwd'],
      permission: 'MYP_PWD',
      requiresAuth: true,
      section: 'MYP_SCREENS',
      nav: { group: 'NAV_MYP', section: 'NAV_MYP', order: 4 },
    },
    load: () => import('../pages/myp/pwd-screen.js'),
  }),
  // 본인 결재·휴가 이력은 기존 사용자 조회 API를 통합해 표시한다.
  Object.freeze({
    ...{
      code: 'MYP_HIST',
      headerMenu: 'profile',
      id: 113002000,
      title: '내 결재·신청 이력',
      group: 'MYP',
      path: '/pages/myp/hist.html',
      aliases: ['/user/myp/hist'],
      permission: 'MYP_HIST',
      requiresAuth: true,
      section: 'MYP_SCREENS',
      nav: { group: 'NAV_MYP', section: 'NAV_MYP', order: 3 },
    },
    load: () => import('../pages/myp/history-screen.js'),
  }),
  ...developerScreens.map((screen) => ({
    ...screen, group: 'DVP', section: 'DVP_SCREENS', path: `/developer/${screen.slug}`,
    htmlPath: `/pages/dvp/${screen.slug}.html`, permission: screen.code, requiresAuth: true,
    // 설계서대로 분리한 화면은 전용 모듈을, 나머지는 공통 개발자 화면을 연다.
    load: dedicatedDeveloperScreens[screen.code] ?? (() => import('../pages/dvp/developer-screen.js')),
  })),
].map((route) => Object.freeze({ ...route,
  ...userMenuOptions(route),
  nav: displayNavigation({ ...route, nav: userMenuOptions(route).nav || adminNavigation(route) }),
  htmlPath: route.htmlPath || pagePaths[route.code],
})).map((route) => (route.group === 'DVP' ? Object.freeze({ ...route, ...mergedDeveloperMenu(route) }) : route)))

/*
 * [코드 리뷰]
 * - 기능: 메뉴 그룹·섹션과 화면(route) 정의의 단일 원본. 각 화면의 코드·제목·권한(permission)·주소·지연 로딩(load)을 한 곳에 둔다.
 * - 데이터 흐름: menuGroups/menuSections/routes → router(화면 찾기·권한 검사)·layout(메뉴 표시)·navigation-paths(주소 변환).
 * - 개선점: 파일이 1300줄이라 화면을 추가할 때 같은 모양을 복사한다. TODO:[개선안] 메뉴 정의를 생성 함수로 줄인다.
 *   permission 값은 서버 메뉴 코드(tb_menu.menu_code)와 같아야 한다. 어긋나면 route-guard 가 403 으로 막는다.
 * [초보자 핵심 개념]
 * 1) 지연 로딩: load 의 import(경로) 형태는 화면을 열 때만 해당 JS 를 내려받아 첫 화면 속도를 높인다.
 * 2) Object.freeze: 정의를 실수로 바꾸지 못하게 동결한다.
 */
