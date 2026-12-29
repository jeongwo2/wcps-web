/**
 * @fileName layout.js
 * @description 공통 헤더, 업무·관리 메뉴와 본문을 구성한다.
 * @see application.js
 * @중요기능 메뉴 탐색, 즐겨찾기, 세션 상태와 헤더 도구
 * @dependencies ../common/dom.js, ./navigation-paths.js
 * @연계API 없음
 * @history 2026.11.19 공통 HTML의 고정 컨트롤을 재사용하고 메뉴 갱신 범위를 분리
 * @history 2026.11.14 메뉴·이벤트 생명주기 주석 정리
 */
import { element } from '../common/dom.js'
import { pageHref } from './navigation-paths.js'
import { adminSidebar } from '../config/menu-routes.js'
import { createModal } from '../components/ui/modal.js'

/**
 * @name mountLayout
 * @param {HTMLElement} root - 앱 마운트 요소
 * @param {Object} options - 화면·메뉴 계층과 로그아웃 콜백
 * @returns {Object} 본문 요소와 메뉴 갱신·정리 함수
 */
export function mountLayout(
  root,
  { title, preview, routes, groups, sections = [], basePath, fragments = {}, onLogout = () => {} },
) {
  // AbortController로 앱 종료 시 헤더와 메뉴의 이벤트를 함께 해제한다.
  const events = new AbortController()
  /**
   * @description 화면 이동 주소와 표시 문구를 가진 링크 요소를 만든다.
   * @사용처 같은 파일의 이벤트·목록 콜백, mountLayout().
   */
  const link = (text, path, className = 'menu-link') =>
    element('a', {
      text, className,
      attrs: { href: pageHref(path, basePath), 'data-router-link': '' },
    })
  const skipLink = element('a', {
    className: 'skip-link', text: '본문 바로가기', attrs: { href: '#main-content' },
  })
  // 직접 마운트하는 기존 호출도 유지하되 운영 화면은 정제된 HTML 컨트롤을 재사용한다.
  const headerSlot = (name, create) => fragments.header
    ? fragments.header.querySelector(`[data-layout-slot="${name}"]`) : create()
  const status = headerSlot('status', () => element('span', { className: 'session-status', attrs: { role: 'status' } }))
  const loginLink = headerSlot('login', () => link('로그인', '/login', 'button button-secondary'))
  const logoutButton = headerSlot('logout', () => element('button', {
    className: 'button button-secondary', text: '로그아웃', attrs: { type: 'button', hidden: '' },
  }))
  const menuToggle = headerSlot('menu-toggle', () => element('button', {
    className: 'button button-secondary sidebar-toggle', text: '메뉴 접기',
    attrs: { type: 'button', 'aria-controls': 'app-sidebar', 'aria-expanded': 'true' },
  }))
  const areaToggle = headerSlot('area-toggle', () => element('button', {
    className: 'button button-secondary area-toggle', text: '관리자용',
    attrs: { type: 'button', hidden: '', 'aria-pressed': 'false', 'aria-controls': 'app-sidebar' },
  }))
  const headerTools = headerSlot('tools', () => element('div', { className: 'header-tools' }))
  const audienceSwitch = element('div', { className: 'header-audience', attrs: { role: 'group', 'aria-label': '포털 전환' } })
  const header = fragments.header || element('header', { className: 'app-header' }, [
    link('WCPS', '/', 'brand'),
    element('span', { className: 'app-title', text: title }), menuToggle,
    headerTools, areaToggle, status, loginLink,
  ])
  loginLink.setAttribute('href', pageHref('/login', basePath))
  if (fragments.header) {
    header.querySelector('[data-layout-slot="brand"]').setAttribute('href', pageHref('/', basePath))
    header.querySelector('[data-layout-slot="title"]').textContent = title
  }
  areaToggle.after(audienceSwitch)
  const sidebar = fragments.sidebar || element('aside', { className: 'app-sidebar', attrs: { id: 'app-sidebar' } }, [element('nav', { attrs: { 'aria-label': '주 메뉴' } })])
  const nav = sidebar.querySelector('nav')
  /**
   * @description 공통 사이드바에서 지정한 레이아웃 슬롯을 찾는다.
   * @사용처 같은 파일의 mountLayout().
   */
  const sidebarSlot = (name, create) => fragments.sidebar
    ? sidebar.querySelector(`[data-layout-slot="${name}"]`) : create()
  const home = sidebarSlot('home', () => link('홈', '/', 'menu-link menu-home-link'))
  home.dataset.menuCode = 'HOME'
  home.setAttribute('href', pageHref('/', basePath))
  const dashboard = sidebarSlot('dashboard', () => link('대시보드', '/dashboard'))
  dashboard.dataset.menuCode = 'DASHBOARD'
  dashboard.setAttribute('href', pageHref('/dashboard', basePath))
  const dashboardList = sidebarSlot('dashboard-list', () =>
    element('ul', { className: 'menu-list' }, [element('li', {}, [dashboard])]))
  const audienceTitle = sidebarSlot('audience', () => element('h2', { className: 'menu-audience-title' }))
  const menuGroups = sidebarSlot('menu-groups', () => element('div'))
  if (!fragments.sidebar) {
    nav.append(
      element('div', { className: 'menu-home' }, [home, dashboardList]),
      element('div', { className: 'menu-audience-heading' }, [
        element('span', { className: 'menu-audience-kicker', text: 'MENU' }), audienceTitle,
      ]),
      menuGroups,
    )
  }
  if (fragments.footer) fragments.footer.querySelector('[data-layout-slot="title"]').textContent = title
  const breadcrumb = element('nav', {
    className: 'breadcrumb', attrs: { 'aria-label': '현재 위치' },
  })
  const content = element('main', { attrs: { id: 'main-content', tabindex: '-1' } })
  const contentArea = element('div', { className: 'app-content' }, [breadcrumb])
  const screenOnlyNotice = element('p', {
    className: 'notice',
    text: '화면만 열람할 수 있습니다. 업무 데이터 조회 및 변경 권한은 별도로 확인해 주세요.',
    attrs: { hidden: '' },
  })
  contentArea.append(screenOnlyNotice, content)
  const appLayout = element('div', { className: 'app-layout' }, [sidebar, contentArea])
  root.replaceChildren(skipLink, header, appLayout, ...(fragments.footer ? [fragments.footer] : []))
  let active
  const helpDialog = createModal()
  const helpDescriptions = new Set()
  const helpSteps = {
    APR_LINE_MGT: ['[내 결재선] 탭에서 [+ 새 결재선]을 누르고 결재자와 순서를 고른 뒤 이름을 붙여 저장합니다.', '자주 쓰는 순서대로 ▲▼ 또는 끌어서 정리하고 [순서 저장]을 누릅니다.', '출장·휴가 전에는 [대결 설정] 탭에서 대결자와 기간을 고르고 [대결 지정]을 누릅니다.', '일찍 돌아오면 [지금 해제]를 누릅니다. 종료일 24:00이 지나면 저절로 풀립니다.', '대결은 원래 결재자가 자리를 비운 동안 정해 둔 사람이 대신 결재하는 것입니다. 원래 결재자도 직접 처리할 수 있습니다.', '단축키: Alt+1~3 탭 이동, Ctrl+S 결재선 저장, Esc 팝업 닫기.'],
    CIM_BP_MGT: ['먼저 조회해서 같은 거래처가 있는지 확인하세요. 사업자등록번호로 찾는 것이 가장 정확합니다.', '[+ 신규 등록]을 누르면 오른쪽에 빈 입력 칸이 열립니다. * 표시는 꼭 입력해야 합니다.', '거래처 코드는 저장할 때 자동으로 만들어집니다.', '거래를 끝낸 거래처는 지우지 않고 [사용중지]하세요. 과거 문서에는 그대로 남습니다.', '담당자 연락처는 개인정보입니다. 엑셀로 받을 때는 사유를 입력합니다.'],
    MYW_BP_INQ: ['거래처명이나 사업자등록번호로 찾습니다. 사용 중인 거래처만 나옵니다.', '없으면 [등록 요청]을 누르세요. 결재가 승인되면 거래처가 만들어집니다.', '정보가 틀리면 거래처를 고른 뒤 [변경 요청]을 누르세요.', '요청 결과는 [내 요청] 탭에서 확인합니다.'],
    AMM_ROLE_MGT: ['검색 조건으로 역할을 찾고 좌측 목록에서 선택합니다. 현재 역할을 복사하거나 [+ 신규 역할]로 새 역할을 등록할 수 있습니다.', '1. 역할 기본 속성(역할 ID·역할명·유형·사용·정렬·설명)을 입력합니다. 역할 ID는 등록 후 수정할 수 없습니다.', '2. 조직 데이터 열람범위(전사·본부·부서·본인)를 확인합니다. 운영 환경에서는 저장된 범위를 표시만 합니다.', '3. 기본 기능 권한 템플릿(조회·등록·수정·삭제·엑셀)을 선택하고 [저장]을 누릅니다. 엑셀 권한은 보안 감사 대상입니다.', '<기본>🔒 역할은 삭제와 사용 중지가 잠겨 있습니다. 세부 메뉴·버튼 권한은 [메뉴권한 연결]에서 설정합니다.'],
    AMM_MENU_AUTH: ['좌측 역할 목록(또는 검색 조건)에서 권한을 설정할 역할을 선택합니다. 다른 역할의 설정을 [가져오기]로 복사할 수도 있습니다.', "메뉴 트리에서 '조회'를 먼저 선택합니다. 조회를 해제하면 등록·수정·삭제·엑셀이 함께 해제되고, 상위 메뉴 체크는 하위 메뉴를 한 번에 선택·해제합니다.", '빠른설정(조회만·등록만·수정만·엑셀선택·엑셀해제)과 [변경된 메뉴만] 보기로 실수를 줄입니다. 체크 표시는 허용, 빈 칸은 미허용, 일부 표시(–)는 하위 메뉴 일부만 허용입니다. 흐리게 비활성화된 칸은 해당 화면에 없는 기능(미지원)이거나 잠금(보호 메뉴)입니다. 변경한 칸에는 *가 붙습니다.', '숨김 상세 메뉴(display_yn=N)는 관리자 권한 트리에는 보이지만 상위 메뉴 권한(조회·수정)을 상속하므로 직접 선택·수정할 수 없습니다. [가져오기]는 보호 메뉴·미지원 행위를 제외하고 저장 전 편집 상태에만 반영하며, [권한 저장] 시 확정됩니다.', '[권한 저장]을 누릅니다. 엑셀 권한을 새로 추가하면 변경 사유를 입력해야 합니다. <기본>🔒 역할은 읽기 전용입니다.'],
    UAM_USER_GRP: ['검색 조건이나 빠른검색으로 사용자그룹을 찾아 좌측 목록에서 선택합니다. 현재 그룹을 복사하거나 [+ 신규 그룹]으로 등록합니다.', '1. 그룹 기본정보(그룹명·유형·유효 기간·사용여부·설명)를 입력하고 [저장]합니다. 기존 그룹을 수정할 때는 변경 사유를 입력합니다.', '2. 연결된 권한(역할) 목록에서 [+ 역할 추가]로 역할을 연결하고, 더 이상 필요 없는 역할은 [해제]합니다.', '3. 소속 구성원 명단에서 [+ 구성원 추가(조직도)]로 구성원을 추가하고, 체크한 구성원은 [선택 제외]합니다.', '[변경이력]에서 그룹·구성원·역할 변경 내역을 확인합니다.'],
    MYW_TODO_CAL: ['기간 제목을 누르면 미니 달력이 열립니다. 월·주·일·목록 보기를 선택할 수 있습니다.', '일정 등록을 누르거나 달력의 빈 날짜를 두 번 눌러 본인 일정을 등록합니다.', '본인 일정은 다른 날짜로 끌어서 옮기거나 날짜·시간 수정에서 변경할 수 있습니다.', '내 할 일 탭에서 제목을 입력하고 Enter를 누르면 오늘 할 일로 등록됩니다. 체크 상자로 완료 여부를 바꿉니다.'],
    USR_MEET_RSV: ['날짜와 회의실 조건을 선택한 후 조회합니다.', '빈 시간대를 클릭하거나 드래그해 예약 정보를 입력합니다.', '내 예약을 클릭해 수정하거나 빈 시간대로 끌어 회의실과 시간을 변경합니다.', '아래 내 예약 현황에서 예정된 예약을 확인하거나 취소합니다.'],
    APR_REQ_SUB: ['위에서 양식을 고릅니다. 비슷한 문서가 있으면 [지난 문서에서 가져오기]를 누릅니다.', '[결재선 지정]에서 결재자를 추가하고 순서를 정합니다.', '제목과 본문을 작성합니다. 금액은 "240만"처럼 적어도 됩니다.', '아래의 빠진 항목을 채우고 [결재 요청](상신)을 눌러 확인합니다. 작성 중이면 [임시저장]합니다.'],
    APR_BOX_WAIT: ['위쪽 칩에서 [긴급]을 눌러 급한 문서부터 확인합니다.', '제목을 누르면 본문과 결재선을 읽을 수 있습니다. 좁은 화면에서는 팝업으로 열립니다.', '의견을 적고 [승인]을 누릅니다. 반려는 사유를 5자 이상 적어야 합니다. 합의 문서는 [동의]·[부동의]로 처리합니다.', '휴가·연장근무 문서는 체크한 뒤 [선택 일괄 승인]으로 한 번에 처리합니다(최대 30건).', '대결: 결재자가 자리를 비운 동안 지정된 사람이 대신 결재합니다. [결재선/대결 관리]에서 지정합니다.', '단축키: Alt+← 이전 문서, Alt+→ 다음 문서. 처리한 문서는 되돌릴 수 없습니다.'],
    APR_BOX_DONE: ['위쪽 탭에서 진행 중·완료·반려/회수·참조 문서함을 고릅니다.', '기간과 양식을 고르고 [조회]를 누릅니다. 마지막 탭·기간·양식은 다시 들어와도 유지됩니다.', '제목이나 행을 누르면 상세를 봅니다. 문서번호를 누르면 복사됩니다.', '회수는 첫 결재자가 처리하기 전까지만 할 수 있습니다.', '반려·회수한 문서는 [고쳐서 다시 올리기]로 내용을 채운 새 기안을 만듭니다.'],
    CMN_SURVEY: ['진행 중·참여 완료·종료됨 탭에서 설문을 찾습니다.', '참여하기를 선택해 문항에 답하고 임시 저장하거나 제출합니다.', '결과가 공개된 종료 설문은 결과 통계 보기에서 확인합니다.'],
    CMN_FAQ: ['분류를 선택하거나 검색어를 입력해 필요한 질문을 찾습니다.', '질문을 선택하면 답변이 펼쳐지고, 다시 선택하면 접힙니다.'],
    CMN_NOTI_VIEW: ['검색 조건으로 공지사항을 찾고 제목을 선택해 본문을 확인합니다.', '중요 공지와 첨부파일이 표시되는 경우 먼저 확인합니다.'],
    CMN_BRD_POST: ['게시판과 검색 조건을 선택해 게시글을 찾습니다.', '제목을 선택해 본문과 댓글을 확인하고, 권한이 있으면 글이나 댓글을 작성합니다.'],
    CDV_ORG_EVENT: ['행사 목록에서 항목을 선택해 모집 정보를 확인합니다.', '참여할 수 있는 행사에서 신청하고, 내 참여 내역에서 신청 상태를 확인합니다.'],
    MYW_PROF_MGT: ['탭을 선택해 기본 인사정보와 개인설정, 비밀번호 관련 안내를 확인합니다.', '수정할 수 있는 항목은 내용을 입력한 뒤 저장합니다.'],
    CMN_MSG_BOX: ['유형과 읽지 않은 알림 조건을 선택한 뒤 조회합니다.', '알림을 선택해 읽음 처리하거나 화면에서 제공하는 수신 설정을 확인합니다.'],
    UOM_DEPT_MGT: ['조직 트리에서 부서를 선택하면 상세정보가 표시됩니다.', '검색이나 트리 펼치기·접기로 원하는 부서를 찾습니다.', '권한이 있는 경우 상세정보를 수정하고 저장합니다.'],
    UAM_USER_MGT: ['검색 조건을 입력하고 조회해 사용자를 찾습니다.', '목록에서 사용자를 선택해 상세정보를 확인합니다.', '권한이 있는 경우 등록·수정하거나 엑셀 다운로드를 이용합니다.'],
    UOM_POS_MGT: ['직급·직책·직무·직군 탭에서 관리할 기준을 선택합니다.', '목록을 조회하고 필요한 항목을 선택해 정보를 확인하거나 수정합니다.'],
  }
  const helpFlows = {
    AMM_ROLE_MGT: ['역할 검색·선택 (또는 복사·신규)', '기본 속성 입력', '조직 데이터 열람범위 확인', '기능 권한 템플릿 설정', '저장', '메뉴 권한 관리에서 메뉴·버튼 연결'],
    AMM_MENU_AUTH: ['역할 선택 (또는 다른 역할 가져오기)', "'조회' 선택 후 등록·수정·삭제·엑셀 선택", '권한 저장 (엑셀 추가 시 변경 사유 입력)', '직원 로그인 시 메뉴·버튼 자동 반영'],
    UAM_USER_GRP: ['그룹 선택 (또는 신규·복사)', '그룹 기본정보 입력·저장', '권한(역할) 연결', '소속 구성원 추가·제외', '변경이력 확인', '구성원 로그인 시 연결 역할 권한 반영'],
    MYW_TODO_CAL: ['기간·보기 선택', '일정 확인·등록', '선택일 상세 또는 내 할 일 확인', '변경 결과 확인'],
  }
  const helpButton = element('button', {
    className: 'text-button page-help-button', text: '도움말',
    attrs: { type: 'button', 'aria-label': '도움말', 'aria-haspopup': 'dialog' },
  })
  root.append(helpDialog.element)
  /** 기존 화면 설명을 도움말로 옮기고 설명만 있던 제목 행의 높이를 줄인다. */
  function collectHelp() {
    content.querySelectorAll('.page-description').forEach((description) => {
      const text = description.textContent.trim()
      if (text) helpDescriptions.add(text)
      description.remove()
    })
    content.querySelectorAll('.management-heading').forEach((heading) => {
      heading.querySelectorAll('button').forEach((button) => {
        if (button.textContent.trim() === '도움말') button.remove()
      })
      const title = heading.querySelector('h1')
      const hasActions = heading.querySelector('button, a, input, select')
      if (title && !hasActions && !heading.querySelector('h2, h3, p')) heading.replaceWith(title)
    })
  }
  // 화면 모듈과 비동기 탭에서 생성하는 설명도 같은 경로로 처리한다.
  const helpObserver = new MutationObserver(collectHelp)
  helpObserver.observe(content, { childList: true, subtree: true })
  helpButton.addEventListener('click', () => {
    collectHelp()
    const descriptions = [...helpDescriptions]
    const sections = [...new Set([...content.querySelectorAll('h2, h3')]
      .filter((heading) => !heading.closest('dialog, [hidden]'))
      .map((heading) => heading.textContent.trim()).filter(Boolean))]
    const visibleControls = [...content.querySelectorAll('button, input, select, textarea, a[href]')]
      .filter(control => !control.disabled && !control.closest('dialog, [hidden], [aria-hidden="true"]') && control.getClientRects().length)
    const labels = visibleControls.map(control => (control.getAttribute('aria-label') || control.textContent || '').trim())
    const actionLabels = [...new Set(visibleControls.filter(control => control.tagName === 'BUTTON').map(control => control.textContent.trim()).filter(label => label && label.length <= 18))].slice(0, 4)
    const steps = helpSteps[active?.code] ? [...helpSteps[active.code]] : [
      ...(visibleControls.some(control => ['INPUT', 'SELECT'].includes(control.tagName)) && labels.some(label => /조회|검색/.test(label)) ? ['검색 조건을 입력하거나 선택한 뒤 조회 또는 검색을 누릅니다.'] : []),
      ...(content.querySelector('table, [role="grid"], [role="tree"]') ? ['목록 또는 트리에서 항목을 선택해 상세정보를 확인합니다.'] : []),
      ...(labels.some(label => /등록|추가|신규|수정|저장/.test(label)) ? ['제공되는 등록·수정 버튼으로 내용을 입력하고 저장 결과를 확인합니다.'] : []),
      ...(actionLabels.length ? [`화면에서 ${actionLabels.map(label => `‘${label}’`).join(', ')} 버튼을 사용할 수 있습니다.`] : []),
      ...(!visibleControls.length ? ['현재 화면에서 이용할 수 있는 기능과 안내를 확인합니다.'] : []),
    ]
    if (!steps.length) steps.push('화면에 표시된 항목과 버튼을 선택해 관련 정보를 확인합니다.')
    const availability = [...content.querySelectorAll('.notice, .feedback')]
      .filter(node => !node.hidden && node.getClientRects().length)
      .map(node => node.textContent.trim())
      .find(text => /연결되지 않|서비스 준비 중|이용할 수 없습니다|제공되지 않/.test(text))
    const hasSearch = visibleControls.some(control => ['INPUT', 'SELECT'].includes(control.tagName)) && labels.some(label => /조회|검색/.test(label))
    const hasList = Boolean(content.querySelector('table, [role="grid"], [role="tree"]'))
    const hasEdit = labels.some(label => /등록|추가|신규|수정|저장/.test(label))
    const flow = helpFlows[active?.code] ?? [
      ...(hasSearch ? ['검색 조건 입력·조회'] : []),
      ...(hasList ? ['목록에서 항목 선택'] : []),
      '상세 내용 확인',
      ...(hasEdit ? ['등록·수정 후 저장', '저장 결과 확인'] : []),
    ]
    helpDialog.open(`${active?.title || '화면'} 도움말`, element('div', { className: 'page-help-content' }, [
      element('h3', { text: '화면 설명' }),
      ...descriptions.map((text) => element('p', { text })),
      ...(!descriptions.length ? [element('p', { text: `${active?.title || '현재 화면'}의 정보를 확인하고 화면에 제공된 기능을 이용할 수 있습니다.` }),
        ...(sections.length ? [element('ul', {}, sections.map((text) => element('li', { text })))] : [])] : []),
      ...(availability ? [element('p', { className: 'notice', text: availability })] : []),
      element('h3', { text: '사용 방법' }),
      element('ol', {}, steps.map(text => element('li', { text }))),
      element('h3', { text: '업무 흐름' }),
      element('ol', { className: 'page-help-flow', attrs: { 'aria-label': '업무 흐름' } }, flow.map(text => element('li', { text }))),
    ]))
  }, { signal: events.signal })
  helpDialog.element.addEventListener('close', () => {
    if (helpButton.isConnected) helpButton.focus()
  }, { signal: events.signal })
  let currentSession
  let currentServerItems
  let audience = 'user'
  let allowed = []
  let recent = []
  let headerEvents
  const favorites = new Set()
  let preferenceKey
  let favoritesView = false
  const favoriteList = element('div', { className: 'sidebar-favorites', attrs: { hidden: '' } })
  const menuTab = element('button', { text: '전체메뉴', attrs: { type: 'button', 'aria-pressed': 'true' } })
  const favoriteTab = element('button', { text: '즐겨찾기', attrs: { type: 'button', 'aria-pressed': 'false' } })
  const sidebarTabs = element('div', { className: 'sidebar-tabs', attrs: { role: 'group', 'aria-label': '메뉴 보기' } }, [menuTab, favoriteTab])
  nav.prepend(sidebarTabs, favoriteList)
  const menuFilter = element('input', { className: 'form-control sidebar-filter', attrs: { type: 'search', 'aria-label': '메뉴명 또는 화면코드 검색', placeholder: '메뉴명 · 화면코드 검색' } })
  const expandAll = element('button', { className: 'text-button', text: '+ 전체 펼침', attrs: { type: 'button' } })
  const collapseAll = element('button', { className: 'text-button', text: '− 전체 접기', attrs: { type: 'button' } })
  const treeControls = element('div', { className: 'sidebar-tree-controls' }, [expandAll, collapseAll])
  sidebarTabs.after(menuFilter)
  nav.append(treeControls)
  function filterNavigation() {
    const query = menuFilter.value.trim().toLocaleLowerCase('ko-KR')
    menuGroups.querySelectorAll('li').forEach((item) => {
      const anchor = item.querySelector('a[data-menu-code]')
      const matches = `${item.textContent} ${anchor?.dataset.menuCode || ''}`.toLocaleLowerCase('ko-KR').includes(query)
      item.hidden = Boolean(query) && !matches
    })
    menuGroups.querySelectorAll('.menu-section, .menu-group').forEach((group) => {
      const hasMatch = [...group.querySelectorAll('li')].some((item) => !item.hidden)
      group.hidden = Boolean(query) && !hasMatch
      if (query && hasMatch) group.open = true
    })
  }
  menuFilter.addEventListener('input', filterNavigation, { signal: events.signal })
  expandAll.addEventListener('click', () => { menuGroups.querySelectorAll('details').forEach((item) => { item.open = true }) }, { signal: events.signal })
  collapseAll.addEventListener('click', () => { menuGroups.querySelectorAll('details').forEach((item) => { item.open = false }) }, { signal: events.signal })
  const breadcrumbFavorite = element('button', { className: 'button button-secondary', attrs: { type: 'button' } })
  function renderFavorites() {
    const entries = allowed.filter((entry) => favorites.has(entry.code))
    favoriteTab.textContent = `⭐ 즐겨찾기 (${entries.length})`
    favoriteTab.setAttribute('aria-pressed', String(favoritesView))
    menuTab.setAttribute('aria-pressed', String(!favoritesView))
    favoriteList.hidden = !favoritesView
    for (const child of nav.children) if (child !== sidebarTabs && child !== favoriteList) child.hidden = favoritesView
    const rows = entries.map((entry) => {
      const remove = element('button', { className: 'text-button', text: '×', attrs: { type: 'button', 'aria-label': `${entry.title} 즐겨찾기 삭제` } })
      remove.addEventListener('click', () => { favorites.delete(entry.code); savePreferences(); renderFavorites(); renderHeader() }, { signal: events.signal })
      return element('li', {}, [link(entry.title, entry.path), remove])
    })
    const add = element('button', { className: 'button button-secondary', text: '+ 현재 화면 추가', attrs: { type: 'button' } })
    add.disabled = !allowed.some((entry) => entry.code === active?.code) || favorites.has(active?.code)
    add.addEventListener('click', toggleFavorite, { signal: events.signal })
    favoriteList.replaceChildren(element('h2', { text: `⭐ 나의 즐겨찾기 (${entries.length})` }),
      entries.length ? element('ul', {}, rows) : element('p', { text: '등록된 즐겨찾기가 없습니다.' }), add)
    breadcrumbFavorite.disabled = !allowed.some((entry) => entry.code === active?.code)
    breadcrumbFavorite.textContent = favorites.has(active?.code) ? '★ 즐겨찾기 해제' : '☆ 즐겨찾기 등록'
    breadcrumbFavorite.setAttribute('aria-pressed', String(favorites.has(active?.code)))
  }
  function toggleFavorite() {
    if (!allowed.some((entry) => entry.code === active?.code)) return
    if (favorites.has(active.code)) favorites.delete(active.code)
    else favorites.add(active.code)
    savePreferences()
    renderFavorites()
    renderHeader()
  }
  menuTab.addEventListener('click', () => { favoritesView = false; renderFavorites() }, { signal: events.signal })
  favoriteTab.addEventListener('click', () => { favoritesView = true; renderFavorites() }, { signal: events.signal })
  breadcrumbFavorite.addEventListener('click', toggleFavorite, { signal: events.signal })
  /**
   * @description 현재 메뉴 표시 설정을 브라우저 저장소에 보관한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, setActive().
   */
  function savePreferences() {
    if (!preferenceKey) return
    try { window.sessionStorage?.setItem(preferenceKey, JSON.stringify({ favorites: [...favorites], recent: recent.map((entry) => entry.code) })) } catch { /* UI preferences are optional. */ }
  }
  /**
   * @description 메뉴 그룹의 관리자·일반사용자 구분을 반환한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, setActive().
   */
  /** 사이드바 표시 위치. nav 가 없으면 화면의 group·section 을 그대로 쓴다(관리자 메뉴). */
  const navOf = (route) => ({
    group: route?.nav?.group ?? route?.group,
    section: route?.nav && 'section' in route.nav ? route.nav.section : route?.section,
    order: route?.nav?.order,
    title: route?.nav?.title ?? route?.title,
  })
  const audienceOf = (route) => groups.find((group) => group.code === navOf(route).group)?.audience
  /**
   * @description 현재 세션과 메뉴 조건으로 화면에 표시할 수 있는 항목인지 판정한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  const isAllowed = (route, session, serverItems) =>
    preview || Boolean(session.user &&
      session.permissions.includes(route.permission) &&
      serverItems?.some((item) => item.code === route.permission))

  menuToggle.addEventListener('click', () => {
    const collapsed = root.classList.toggle('sidebar-collapsed')
    sidebar.hidden = collapsed
    menuToggle.setAttribute('aria-expanded', String(!collapsed))
    menuToggle.textContent = collapsed ? '메뉴 펼치기' : '메뉴 접기'
  }, { signal: events.signal })
  logoutButton.addEventListener('click', onLogout, { signal: events.signal })
  areaToggle.addEventListener('click', () => {
    audience = audience === 'user' ? allowed.some((entry) => audienceOf(entry) === 'admin') ? 'admin' : 'developer' : 'user'
    renderNavigation()
  }, { signal: events.signal })
  document.addEventListener('keydown', (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return
    const searchMenu = headerTools.querySelector('[data-header-search]')
    if (!searchMenu) return
    event.preventDefault()
    searchMenu.open = true
    searchMenu.querySelector('input')?.focus()
  }, { signal: events.signal })
  headerTools.addEventListener('click', (event) => {
    if (event.target.closest('a')) headerTools.querySelectorAll('details[open]').forEach((menu) => { menu.open = false })
  }, { signal: events.signal })
  headerTools.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return
    const menu = event.target.closest('details')
    if (menu) {
      menu.open = false
      menu.querySelector('summary').focus()
    }
  }, { signal: events.signal })

  /**
   * @description 지정한 헤더 메뉴 항목을 표시할 DOM으로 만든다.
   * @사용처 같은 파일의 renderHeader().
   */
  function headerMenu(title, entries, { search = false, extra = [], opened = false } = {}) {
    const list = element('div', { className: 'header-menu-content' })
    const menu = element('details', { className: 'header-menu', attrs: opened ? { open: '' } : {} }, [
      element('summary', { className: 'button button-secondary', text: title }), list,
    ])
    if (search) menu.dataset.headerSearch = ''
    const results = element('div', { attrs: { 'aria-live': 'polite' } })
    /**
     * @description 통합 검색 결과를 현재 조건에 맞는 메뉴 항목으로 갱신한다.
     * @사용처 같은 파일의 이벤트·목록 콜백, headerMenu().
     */
    const renderResults = (query = '') => {
      const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean)
      const matches = entries.filter((entry) => {
        const searchable = `${entry.title} ${entry.code}`.toLocaleLowerCase()
        return terms.every((term) => searchable.includes(term))
      })
      results.replaceChildren(...matches.map((entry) => link(entry.title, entry.path)))
      if (!matches.length) results.append(element('p', { className: 'muted', text: search ? '검색 결과가 없습니다.' : '등록된 메뉴가 없습니다.' }))
    }
    if (search) {
      const input = element('input', {
        className: 'form-control',
        attrs: { type: 'search', 'aria-label': '메뉴 검색', placeholder: '메뉴명 검색', maxlength: '100' },
      })
      input.addEventListener('input', () => renderResults(input.value), { signal: headerEvents.signal })
      list.append(input, element('p', { className: 'muted', text: '현재는 접근 가능한 메뉴 바로가기를 검색합니다. 공지·자료 콘텐츠 통합검색은 아직 연결되지 않았습니다.' }))
    }
    list.append(...extra, results)
    renderResults()
    headerTools.append(menu)
  }

  /**
   * @description 현재 세션에 맞춰 헤더의 사용자 정보와 메뉴 상태를 갱신한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, setActive().
   */
  function renderHeader({ openFavorites = false } = {}) {
    headerEvents?.abort()
    headerEvents = new AbortController()
    headerTools.replaceChildren()
    if (allowed.length) {
      headerMenu('🔍 통합검색 (Ctrl+K)', allowed, { search: true })
      const saveFavorite = element('button', {
        className: 'button button-secondary',
        text: favorites.has(active?.code) ? '현재 메뉴 즐겨찾기 해제' : '현재 메뉴 즐겨찾기',
        attrs: { type: 'button', ...(!allowed.some((entry) => entry.code === active?.code) ? { disabled: '' } : {}) },
      })
      saveFavorite.addEventListener('click', () => {
        toggleFavorite()
        renderHeader({ openFavorites: true })
        headerTools.querySelector('.header-menu[open] button')?.focus()
      }, { signal: headerEvents.signal })
      headerMenu(`⭐ (${favorites.size})`, [
        ...allowed.filter((entry) => favorites.has(entry.code)),
        ...recent.filter((entry) => !favorites.has(entry.code)),
      ], { opened: openFavorites, extra: [
        saveFavorite,
        element('p', { className: 'muted', text: '즐겨찾기와 최근 메뉴는 현재 접속 중에만 유지됩니다.' }),
      ] })
    }
    const notifications = allowed.filter((entry) => entry.headerMenu === 'notifications')
    if (notifications.length) headerMenu('🔔 알림', notifications, { extra: [
      element('p', { className: 'muted', text: '알림 조회와 읽음 처리는 준비 중입니다.' }),
    ] })
    const profile = allowed.filter((entry) => entry.headerMenu === 'profile' || entry.code === 'CMN_MSG_BOX')
      .sort((left, right) => (navOf(left).order ?? 0) - (navOf(right).order ?? 0))
      .map((entry) => ({ ...entry, title: navOf(entry).title }))
    if (profile.length || currentSession?.user) {
      headerMenu(`👤 ${currentSession?.user?.name || '내 정보'}`, profile, { extra: currentSession?.user ? [logoutButton] : [] })
    }
  }

  /**
   * @description 현재 경로에 해당하는 메뉴를 활성 상태로 표시한다.
   * @사용처 같은 파일의 renderNavigation(), setActive().
   */
  function markActive() {
    const activeCode = active?.code === 'HOME' && audience === 'developer' ? 'DVP_HOME' : active?.activeMenuCode || active?.code
    const menuLinks = [...nav.querySelectorAll('a[data-menu-code]')]
    const current = menuLinks.find((item) => item.dataset.menuCode === activeCode && !item.closest('[hidden]'))
    menuLinks.forEach((item) => {
      if (item === current) item.setAttribute('aria-current', 'page')
      else item.removeAttribute('aria-current')
    })
    current?.closest('.menu-group')?.setAttribute('open', '')
    current?.closest('.menu-section')?.setAttribute('open', '')
  }

  /**
   * @description 선택 영역과 접근 가능한 메뉴를 기준으로 사이드바를 갱신한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, setActive(), updateMenu().
   */
  function renderNavigation() {
    const open = new Set([...nav.querySelectorAll('[data-menu-group][open]')].map((item) => item.dataset.menuGroup))
    const openSections = new Set([...nav.querySelectorAll('[data-menu-section][open]')].map((item) => item.dataset.menuSection))
    const hasAdmin = allowed.some((entry) => audienceOf(entry) === 'admin')
    const hasDeveloper = allowed.some((entry) => audienceOf(entry) === 'developer')
    if ((audience === 'admin' && !hasAdmin) || (audience === 'developer' && !hasDeveloper)) audience = 'user'
    // 업무 화면 전체에서 직원용 메뉴의 가독성과 선택 상태를 동일하게 표시한다.
    root.classList.toggle('employee-portal', audience === 'user')
    root.classList.toggle('admin-portal', audience === 'admin')
    root.classList.toggle('developer-portal', audience === 'developer')
    areaToggle.hidden = true
    audienceSwitch.replaceChildren(...[['user', '사용자용', true], ['admin', '관리자용', hasAdmin], ['developer', '개발자용', hasDeveloper]]
      .filter(([, , visible]) => visible).map(([value, label]) => {
        const button = element('button', { className: 'button button-secondary', text: label,
          attrs: { type: 'button', 'aria-pressed': String(audience === value) } })
        button.addEventListener('click', () => { audience = value; renderNavigation() }, { signal: events.signal })
        return button
      }))
    dashboardList.hidden = true
    const developerHome = allowed.find((entry) => entry.code === 'DVP_HOME')
    home.textContent = audience === 'developer' ? '🏠 홈(개발자용)' : audience === 'admin' ? '🏠 홈(관리자용)' : '🏠 홈(일반사용자)'
    home.dataset.menuCode = audience === 'developer' ? 'DVP_HOME' : 'HOME'
    home.setAttribute('href', pageHref(audience === 'developer' && developerHome ? developerHome.path : audience === 'user' ? '/?portal=user' : '/', basePath))
    dashboard.textContent = '대시보드'
    dashboard.dataset.menuCode = 'DASHBOARD'
    dashboard.setAttribute('href', pageHref('/dashboard', basePath))
    audienceTitle.textContent = audience === 'developer' ? '개발자용' : audience === 'admin' ? '관리자용' : '일반사용자용'
    menuGroups.replaceChildren()
    groups.filter((group) => group.audience === audience && group.code !== 'D0').forEach((group, index) => {
      // [변경 2026.11.20] 사이드바 위치는 navOf(route)로 정한다. nav.order 가 있으면 그 순서, alsoSidebar 는 헤더 메뉴이면서 사이드바에도 표시.
      // [DB 메뉴] 운영 모드에서 서버(tb_menu)가 이 그룹을 내려 주면 그 구조·이름·순서를 그대로 쓴다. 없으면 아래 화면 정의(adminSidebar)를 쓴다.
      const serverGroup = !preview && group.audience === 'admin'
        ? currentServerItems?.find((item) => item.type === 'group' && item.code === group.code)
        : null
      const serverEntries = serverGroup
        ? currentServerItems
          .filter((item) => item.parent_menu_id === serverGroup.menu_id && ['main', 'PAGE'].includes(item.type))
          .sort((left, right) => (left.sort_order ?? 0) - (right.sort_order ?? 0))
          .flatMap((item, order) => {
            const route = routes.find((entry) => entry.code === item.code)
            if (!route || route.hidden) return []
            return [{ ...route, nav: { group: group.code, section: null, order, title: item.name } }]
          })
        : null
      const groupTitle = serverGroup?.name ?? group.title
      // 대시보드는 서버 메뉴 행 없이 로그인 사용자에게 주는 DASHBOARD 권한으로 표시한다.
      const dashboardRoute = routes.find((entry) => entry.code === 'DASHBOARD' && entry.userNav?.group === group.code)
      const entries = dashboardRoute && (preview || currentSession?.permissions.includes(dashboardRoute.permission))
        ? [{ ...dashboardRoute, path: `${dashboardRoute.path}?portal=user`, nav: { ...dashboardRoute.userNav, section: null } }]
        : serverEntries
        ? serverEntries
        : group.audience === 'admin' && adminSidebar.some((item) => item.group === group.code)
        ? adminSidebar.filter((item) => item.group === group.code).flatMap((item) => {
          const route = routes.find((entry) => entry.code === item.code)
          if (!route || route.hidden || route.nav?.sidebar === false) return []
          // 운영 현황은 기존 DASHBOARD 권한을 쓰는 공통 화면이며 서버 메뉴 코드가 별도로 없다.
          const accessible = item.code === 'DASHBOARD'
            ? preview || Boolean(currentSession?.user && currentSession.permissions.includes(route.permission))
            : isAllowed(route, currentSession, currentServerItems)
          if (!accessible) return []
          const path = ['DASHBOARD', 'MYW_TODO_CAL'].includes(item.code) ? `${route.path}?portal=admin` : route.path
          return [{ ...route, path, nav: { group: item.group, section: null, order: item.order, title: item.title } }]
        })
        : allowed
          .filter((entry) => entry.nav?.sidebar !== false && navOf(entry).group === group.code && (!entry.headerMenu || entry.nav?.alsoSidebar))
          .sort((left, right) => (navOf(left).order ?? Number.MAX_SAFE_INTEGER) - (navOf(right).order ?? Number.MAX_SAFE_INTEGER))
      const placeholders = (group.placeholders || []).map((item) => ({ ...item, pending: true }))
      const groupSections = sections.filter((section) => section.group === group.code)
      const byOrder = (left, right) => (left.order ?? Number.MAX_SAFE_INTEGER) - (right.order ?? Number.MAX_SAFE_INTEGER)
      const menuItem = (item) => {
        if (item.pending) return element('li', {}, [
          element('span', { className: 'menu-link menu-link-pending', text: `${item.title} · 준비 중` }),
        ])
        const anchor = link(navOf(item).title, item.path)
        anchor.dataset.menuCode = item.code
        return element('li', {}, [anchor])
      }
      const orderedItems = (items) => items.map((item) => ({ item, order: item.pending ? item.order : navOf(item).order }))
        .sort(byOrder).map(({ item }) => menuItem(item))
      const sectionNodes = groupSections.map((section) => {
        const sectionEntries = [
          ...entries.filter((entry) => navOf(entry).section === section.code),
          ...(section.placeholders || []).map((item) => ({ ...item, pending: true })),
        ]
        if (!sectionEntries.length) return null
        const sectionMenu = element('details', {
          className: 'menu-section',
          attrs: {
            'data-menu-section': section.code,
            ...(openSections.has(section.code) ? { open: '' } : {}),
          },
        }, [
          element('summary', { className: 'menu-section-title' }, [
            element('span', { className: 'menu-label', text: section.title }),
            element('span', { className: 'menu-count', text: String(sectionEntries.length) }),
          ]),
          element('ul', { className: 'menu-list' }, orderedItems(sectionEntries)),
        ])
        return { node: sectionMenu, order: section.order, count: sectionEntries.length }
      }).filter(Boolean)
      const directEntries = group.flat ? [...entries, ...placeholders] :
        [...entries.filter((entry) => !navOf(entry).section), ...placeholders]
      const directNodes = directEntries.map((item) => ({
        node: element('ul', { className: 'menu-list' }, [menuItem(item)]),
        order: item.pending ? item.order : navOf(item).order,
        count: 1,
      }))
      const children = group.flat
        ? directEntries.length ? [{ node: element('ul', { className: 'menu-list' }, orderedItems(directEntries)), count: directEntries.length }] : []
        : [...directNodes, ...sectionNodes].sort(byOrder)
      if (!children.length) return
      const menu = element('details', {
        className: 'menu-group',
        attrs: { 'data-menu-group': group.code, ...(open.has(group.code) ? { open: '' } : {}) },
      }, [
        element('summary', { className: 'menu-group-title' }, [
          element('span', { className: 'menu-number', text: String(index + 1).padStart(2, '0') }),
          element('span', { className: 'menu-label', text: groupTitle }),
          element('span', { className: 'menu-count', text: String(children.reduce((total, item) => total + item.count, 0)) }),
        ]),
        ...children.map((item) => item.node),
      ])
      menuGroups.append(menu)
    })
    if (!preview && !allowed.length) menuGroups.append(element('p', {
      className: 'menu-hint', text: '인증 및 서버 메뉴 연동 후 업무 메뉴가 표시됩니다.',
    }))
    markActive()
    filterNavigation()
  }

  /**
   * @description 현재 라우트와 메뉴 선택 상태를 레이아웃에 반영한다.
   * @사용처 같은 파일의 updateMenu().
   */
  function setActive(route) {
    if (active?.code !== route?.code) {
      helpDescriptions.clear()
      if (helpDialog.element.open) helpDialog.close()
    }
    active = route
    // 홈에서는 이미 허용된 관리 메뉴의 표시 영역만 선택하며 접근 권한을 추가하지 않는다.
    const isRoleLanding = ['HOME', 'DASHBOARD'].includes(route?.code)
    const adminHome = isRoleLanding && allowed.some((entry) => audienceOf(entry) === 'admin') &&
      ((preview && !currentSession?.user) || currentSession?.user?.roles?.some((role) =>
        typeof role === 'string' && role.toUpperCase().replace(/^ROLE_/, '') === 'SYS_ADMIN'))
    const developerHome = isRoleLanding && !adminHome && allowed.some((entry) => entry.code === 'DVP_HOME') &&
      currentSession?.user?.roles?.some((role) => typeof role === 'string' && ['DEV', 'DEVELOPER'].includes(role.toUpperCase().replace(/^ROLE_/, '')))
    const adminMenu = adminSidebar.some((entry) => entry.code === route?.code)
    const sharedAdminPage = ['DASHBOARD', 'MYW_TODO_CAL'].includes(route?.code)
    const adminContext = allowed.some((entry) => audienceOf(entry) === 'admin') && adminMenu &&
      (!sharedAdminPage || new URLSearchParams(window.location.search).get('portal') === 'admin')
    const userHome = isRoleLanding && new URLSearchParams(window.location.search).get('portal') === 'user'
    const nextAudience = isRoleLanding ? userHome ? 'user' : developerHome ? 'developer' : adminHome ? 'admin' : 'user'
      : adminContext ? 'admin' : audienceOf(route)
    if (nextAudience && nextAudience !== audience) {
      audience = nextAudience
      renderNavigation()
    }
    if (allowed.some((entry) => entry.code === route?.code)) {
      recent = [route, ...recent.filter((entry) => entry.code !== route.code)].slice(0, 8)
      savePreferences()
    }
    renderHeader()
    root.classList.toggle('login-mode', route?.code === 'LOGIN')
    screenOnlyNotice.hidden = !(!preview && currentSession && route?.permission &&
      !currentSession.permissions.includes(route.permission))
    appLayout.scrollTop = 0
    contentArea.scrollTop = 0
    markActive()
    const adminGroup = audience === 'admin' ? adminSidebar.find((entry) => entry.code === route?.code)?.group : undefined
    const userGroup = audience === 'user' ? route?.userNav?.group : undefined
    const group = groups.find((entry) => entry.code === (adminGroup || userGroup || navOf(route).group))
    const section = sections.find((entry) => entry.code === navOf(route).section)
    const homeTitle = audience === 'developer' ? '개발자 홈' : audience === 'admin' ? '관리자' : '일반사용자'
    let pathText
    if (audience === 'admin' && route?.code === 'AMM_ROLE_MGT') {
      pathText = '관리자 > 권한·메뉴 > 역할 관리'
    } else if (audience === 'admin' && route?.code === 'AMM_MENU_TREE') {
      pathText = '관리자 > 권한메뉴 관리 > 메뉴 관리'
    } else if (audience === 'admin' && route?.code === 'AMM_PROG_MGT') {
      pathText = '관리자 > 권한메뉴 관리 > 프로그램 관리'
    } else if (audience === 'admin' && route?.group === 'UAM') {
      pathText = ['관리자', '사용자 관리', route.title || '페이지 없음']
        .join(' > ')
    } else if (audience === 'admin' && route?.group === 'UOM') {
      pathText = ['관리자', '조직 관리', route.title || '페이지 없음']
        .filter((entry, index, items) => entry !== items[index - 1]).join(' > ')
    } else {
      pathText = [homeTitle, route?.headerMenu ? null : group?.title,
        route?.headerMenu ? '헤더 공통 기능' : group?.flat ? null : section?.title, route?.parentTitle,
        route?.code === 'HOME' || route?.code === 'DVP_HOME' ? homeTitle : route?.title || '페이지 없음']
        .filter(Boolean)
        .filter((entry, index, items) => entry !== items[index - 1]).join(' > ')
    }
    const screenLabel = route?.code && route.code !== 'HOME' && route.code !== 'DVP_HOME'
      ? `${pathText} [${route.code}]`
      : pathText
    breadcrumb.setAttribute('aria-label', `현재 위치: ${screenLabel}`)
    breadcrumb.replaceChildren(
      element('span', { className: 'breadcrumb-path', text: screenLabel }),
      ...(route?.code === 'UOM_POS_MGT' ? [] : [breadcrumbFavorite]),
      helpButton,
    )
    renderFavorites()
  }

  /**
   * @description 새 메뉴 상태를 받아 메뉴 표시를 갱신한다.
   * @사용처 같은 파일의 mountLayout()에서 참조.
   */
  function updateMenu(session, serverItems) {
    /**
     * @description 현재 사용자와 세션 상태를 헤더 표시값에 반영한다.
     * @사용처 같은 파일의 updateMenu().
     */
    const identity = (user) => user?.id ?? user?.loginId ?? null
    const nextPreferenceKey = preview ? 'wcps:menu:preview' : identity(session.user) === null ? null : `wcps:menu:${identity(session.user)}`
    if (preferenceKey !== nextPreferenceKey) {
      recent = []
      favorites.clear()
      if (!nextPreferenceKey && preferenceKey) {
        try { window.sessionStorage?.removeItem(preferenceKey) } catch { /* Optional UI preferences. */ }
      }
      preferenceKey = nextPreferenceKey
      try {
        const saved = JSON.parse(window.sessionStorage?.getItem(preferenceKey) ?? 'null')
        if (Array.isArray(saved?.favorites)) for (const code of saved.favorites) if (typeof code === 'string') favorites.add(code)
        if (Array.isArray(saved?.recent)) recent = saved.recent.map((code) => routes.find((route) => route.code === code)).filter(Boolean)
      } catch { /* Corrupt preferences must not prevent menu loading. */ }
    }
    currentSession = session
    currentServerItems = serverItems
    status.textContent = preview ? '미리보기' : session.user
      ? `${session.user.name || session.user.loginId || '사용자'}님` : '로그인 전'
    loginLink.hidden = Boolean(session.user)
    logoutButton.hidden = !session.user
    allowed = routes.filter((entry) => entry.group && !entry.hidden && isAllowed(entry, session, serverItems))
    recent = recent.filter((entry) => allowed.some((candidate) => candidate.code === entry.code))
    for (const code of favorites) if (!allowed.some((entry) => entry.code === code)) favorites.delete(code)
    renderNavigation()
    setActive(active)
  }

  return {
    content, setActive, updateMenu,
    /**
     * @description 현재 화면·위젯의 요청, 이벤트 또는 인스턴스를 정리한다.
     * @사용처 core/application.js의 이벤트·목록 콜백 → 반환 객체의 dispose().
     */
    dispose() {
      helpObserver.disconnect()
      if (helpDialog.element.open) helpDialog.close()
      headerEvents?.abort()
      events.abort()
      root.classList.remove('login-mode', 'sidebar-collapsed')
      root.replaceChildren()
    },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 공통 헤더·사이드바 메뉴·본문 영역을 만들고, 세션과 서버 메뉴에 맞춰 메뉴를 다시 그린다.
 * - 데이터 흐름: mountLayout(root, 옵션) → 정제된 HTML 조각의 슬롯(data-layout-slot) 재사용 → updateMenu(세션, 메뉴) → setActive(route).
 * - 개선점: 메뉴 표시는 화면 편의 기능이다. 메뉴에서 숨겨도 URL 로 접근할 수 있으므로 route-guard 와 서버 권한이 최종 방어선이다.
 * [초보자 핵심 개념]
 * 1) 슬롯(slot): 공통 HTML 안에서 "여기에 붙인다"고 표시한 자리(data-layout-slot). JS 가 그 요소를 찾아 이벤트·내용을 연결한다.
 * 2) AbortController 로 이벤트 일괄 해제: addEventListener 에 signal 을 주면 abort() 한 번으로 모든 이벤트가 제거된다.
 */
