/**
 * @fileName usr-grp-screen.js
 * @description 사용자그룹 관리(UAM_USER_GRP) 단일 화면. 좌측 사용자그룹 목록(Master) + 우측 그룹 상세(Detail: 1. 그룹 기본정보 · 2. 연결된 권한(역할) 목록 · 3. 소속 구성원 명단).
 * @see 사용자 관리 > 사용자 그룹 관리 (UAM_USER_GRP)
 * @중요기능 그룹 검색·등록·수정·복사, 역할 연결·해제, 구성원 추가·제외(팝업), 변경이력 조회, 수정 사유 필수
 * @dependencies ../../components/form/button.js, ../../common/dom.js, ../../components/form/form-field.js
 *               ../../components/ui/modal.js, ../../components/widgets/download.js
 *               ../../components/kit/screen-kit.js, ../../common/date.js
 *               ../../features/users/user-codes.js, ../../features/users/sample-users.js
 *               ../../features/permissions/usr-grp-api.js, ../../common/csv.js
 * @연계API user-groups 하위 API (usr-grp-api.js를 통해 호출), access/roles(역할 기능 템플릿 조회)
 * @history 2026.12.12 샘플 데이터·응답 정규화를 features/permissions 로 분리(동작 변경 없음)
 *          2026.11.14 운영·미리보기 분기와 검증 주석 정리
 *          2026.11.21 미리보기 코드 계산 통합 및 공통 CSV 변환 재사용
 *          2026.11.13 사용자그룹 관리 화면 구현
 *          2026.11.24 탭 제거, 와이어프레임(검색·좌우 분할·기본정보 폼·역할 표·구성원 표·하단 액션 바) 반영
 */
import { actionButton } from '../../components/form/button.js'
import { element } from '../../common/dom.js'
import { unwrapApiResponse } from '../../common/api-response.js'
import { inputControl, radioGroupControl, selectControl, wrappedFormField } from '../../components/form/form-field.js'
import { createModal } from '../../components/ui/modal.js'
import { downloadBlob, downloadCsv } from '../../components/widgets/download.js'
import { createFeedback, dataGrid, pageHeader, paginate, renderPagination } from '../../components/kit/screen-kit.js'
import { formatDate, formatMinute, todayKey } from '../../common/date.js'
import { USER_CODEBOOKS } from '../../features/users/user-codes.js'
import { createUserGroupApi } from '../../features/permissions/usr-grp-api.js'
import { authorityGroups, initialGroups, previewGroupMemberIds, previewPeople } from '../../features/permissions/usr-grp-preview-data.js'
import { normalizeAuthGroup, normalizeGroup, normalizeHistory, normalizeMember, normalizePage, validateMemberAddInput } from '../../features/permissions/usr-grp-model.js'
import { env } from '../../config/env.js'
import { pagePaths } from '../../config/page-paths.js'

const GROUP_PAGE_SIZE = 10
const MEMBER_PAGE_SIZE = 10
const MEMBER_ROLES = [['MEMBER', '멤버'], ['LEADER', '리더']]
const ROLE_MGT_URL = `${env.basePath}${pagePaths.AMM_ROLE_MGT.replace(/^\//, '')}`
// 역할의 기본 기능 템플릿 필드(access/roles 응답) → 표시 이름
const ROLE_FUNCTIONS = [['actReadYn', '조회'], ['actCreateYn', '등록'], ['actUpdateYn', '수정'], ['actDeleteYn', '삭제'], ['actExcelYn', '엑셀']]
/** 그룹 유형 코드의 표시 이름(목록 태그용 짧은 이름). */
const typeLabel = (type) => ({ ORG: '인사연동', MAN: '수동', DEPT: '부서', PROJECT: '프로젝트', WORK: '업무' }[type] || type || '-')
// 그룹 구분: 부서, 프로젝트, 업무 단위. 서버 공통코드 연계 여부는 확인 필요.
const GROUP_TYPES = [
  { value: 'ORG', label: '자동(인사연동)' },
  { value: 'MAN', label: '수동(직접 선택)' },
  { value: 'DEPT', label: '부서그룹' },
  { value: 'PROJECT', label: '프로젝트그룹' },
  { value: 'WORK', label: '업무그룹' },
]
const DEFAULT_PAGE_SIZE = 20

/**
 * @description 레이블과 입력 컨트롤을 화면의 폼 필드 구조로 묶는다.
 * @사용처 같은 파일의 makeGroupForm(), renderHistory(), renderTab().
 */
function field(label, control, className = '') {
  return wrappedFormField(label, control, {
    className: `user-group-field${control.required ? ' is-required' : ''} ${className}`.trim(),
  })
}

/**
 * @description 선택한 항목을 현재 상태에 반영하고 해당 항목의 상세·목록 처리를 이어간다.
 * @사용처 같은 파일의 makeGroupForm(), renderHistory(), openRoleDialog().
 */
function select(id, label, options, value = '') {
  const control = selectControl(
    id,
    options.map(([optionValue, optionLabel]) => ({ value: optionValue, label: optionLabel })),
    { value, attrs: { 'aria-label': label } },
  )
  control.value = value
  return control
}

/**
 * @description 사용자그룹 화면의 초기값과 속성을 가진 텍스트 입력을 만든다.
 * @사용처 같은 파일의 makeGroupForm(), renderHistory(), openRoleDialog().
 */
function textInput(id, label, value = '', type = 'text', attrs = {}) {
  return inputControl(type, {
    id,
    label,
    value,
    className: 'form-control',
    attrs,
  })
}

/**
 * @description 열 정의와 행 목록으로 사용자그룹 화면의 표를 만든다.
 * @사용처 같은 파일의 mount(), renderRoles(), renderHistory().
 */
function createTable(headers, className = '') {
  const table = element('table', { className: `simple-table ${className}`.trim() })
  const head = element('thead')
  const row = element('tr')
  headers.forEach((header) => row.append(element('th', { text: header, attrs: { scope: 'col' } })))
  head.append(row)
  const body = element('tbody')
  table.append(head, body)
  return { table, body }
}

/**
 * @description 미리보기 그룹의 다음 표시 코드를 계산한다. 운영 코드 발급은 서버가 담당한다.
 * @param {Object[]} groups - 현재 화면의 그룹 목록
 * @returns {string} 기존 최댓값 다음의 GRP-숫자 코드
 * @사용처 같은 파일의 saveGroup(), openGroupDialog().
 */
function nextPreviewGroupCode(groups) {
  const nextCode = Math.max(0, ...groups.map((group) => Number(group.code.replace(/^GRP-/, '')) || 0)) + 1
  return `GRP-${String(nextCode).padStart(4, '0')}`
}

/**
 * @description 미리보기 그룹 작업을 변경 이력 한 건으로 만든다.
 * @사용처 같은 파일의 saveAuthGroup(), endSelectedLinks(), saveGroup().
 */
function historyEntry(groupId, type, content, before, after, reason) {
  return {
    groupId,
    date: new Date().toLocaleString('sv-SE').replace(' ', ' '),
    type,
    content,
    before,
    after,
    actor: '관리자',
    reason,
  }
}

/**
 * @name mount
 * @param {Object} options - 화면 컨테이너, 요청 함수, 미리보기 및 취소 신호
 * @returns {Function} 화면 종료 시 사용하는 정리 함수
 */
export function mount({ container, request, preview, signal, route }) {
  const api = preview ? null : createUserGroupApi(request)
  const feedback = createFeedback()
  /**
   * @description 업무 처리 결과나 오류 문구를 화면 피드백 영역에 표시한다.
   * @사용처 같은 파일의 loadGroups(), selectGroup(), 각종 저장·팝업 함수.
   */
  function report(message, isError = false) {
    feedback.show(message, isError)
  }
  const failure = (error, fallback) => report(error instanceof Error ? error.message : fallback, true)

  const state = {
    groups: preview ? initialGroups.map((group) => ({ ...group })) : [],
    members: new Map(),
    memberTotals: new Map(),
    memberTotalPages: new Map(),
    groupTotal: preview ? initialGroups.length : 0,
    groupPage: 1,
    groupSize: GROUP_PAGE_SIZE,
    groupTotalPages: 1,
    groupFilters: { useYn: 'Y' },
    historyPage: 1,
    historySize: DEFAULT_PAGE_SIZE,
    historyTotal: 0,
    historyTotalPages: 1,
    historyFilters: {},
    linkedRoles: preview ? new Map([
      ['g1', new Set(['ROLE_FIN_ADM', 'ROLE_LOGI_ADM'])],
      ['g3', new Set(['ROLE_FIN_ADM', 'ROLE_LOGI_ADM'])],
    ]) : new Map(),
    authGroups: preview ? new Map([
      ['g1', authorityGroups.filter((item) => item.linkId).map((item) => ({ ...item }))],
      ['g3', authorityGroups.filter((item) => item.linkId).map((item) => ({ ...item }))],
    ]) : new Map(),
    history: preview ? [
      { groupId: 'g1', date: '2026-01-10 10:22', type: '구성원 추가', content: '유개발 추가', before: '-', after: '리더', actor: '김경영', reason: '개발본부 협업그룹 구성' },
      { groupId: 'g1', date: '2026-01-10 10:25', type: '권한그룹 연계', content: '업무포털 일반사용자', before: '-', after: '연계', actor: '김경영', reason: '기본 업무 권한 부여' },
      { groupId: 'g1', date: '2026-03-04 09:15', type: '구성원 추가', content: '남품질 추가', before: '-', after: '멤버', actor: '박개발', reason: '품질검증 업무 참여' },
    ] : [],
    selectedGroupId: preview ? 'g1' : null,
    creating: false, // 신규 등록(또는 복사) 입력 중
    template: null, // 복사할 때 채워 넣을 값
    selectedMembers: new Set(), // membershipId 문자열
    page: 1,
    memberSize: MEMBER_PAGE_SIZE,
    memberKeyword: '',
    nextId: 10,
    preventDuplicateMembers: true,
    saveHistory: true,
    modified: new Map(),
    roleFunctions: new Map(), // 권한그룹 코드 → '조회·등록·...' (운영: access/roles 의 기능 템플릿)
    detailTab: 'BASIC',
  }
  const modal = createModal()
  const auxiliaryModal = createModal()
  const promptModal = createModal()

  /** 현재 선택한 그룹 항목을 상태 목록에서 찾는다. */
  function currentGroup() {
    return state.groups.find((group) => group.id === state.selectedGroupId) || null
  }

  /** 선택 그룹에 연결된 구성원 목록을 반환한다. */
  function currentMembers() {
    return state.members.get(state.selectedGroupId) || []
  }

  /** 체크 컨트롤과 표시 문구를 연결한 레이블을 만든다. */
  function checkboxLabel(control, label) {
    return element('label', { className: 'user-group-checkbox-label' }, [
      control,
      element('span', { text: label }),
    ])
  }

  /**
   * @description 선택 그룹의 구성원 목록을 검색·페이지 조건에 맞춰 조회한다.
   * @사용처 같은 파일의 loadGroups(), selectGroup(), loadMemberPage().
   */
  async function loadMemberList(groupId, page = 1, keyword = '') {
    if (preview || !groupId) return
    const data = unwrapApiResponse(
      await api.members(groupId, { keyword, page, size: state.memberSize }, signal),
      '구성원 목록을 불러오지 못했습니다.',
    )
    const result = normalizePage(data, '구성원 목록 응답 형식을 확인해 주세요.')
    state.members.set(groupId, result.items.map(normalizeMember))
    state.memberTotals.set(groupId, result.totalCount)
    state.memberTotalPages.set(groupId, result.totalPages)
    state.page = result.page
  }

  /**
   * @description 선택 사용자그룹의 상세 정보를 조회해 상태에 반영한다.
   * @사용처 같은 파일의 loadGroups(), selectGroup().
   */
  async function loadGroupDetail(groupId) {
    if (preview || !groupId) return
    const data = unwrapApiResponse(await api.get(groupId, signal), '사용자그룹 상세정보를 불러오지 못했습니다.')
    const index = state.groups.findIndex((group) => String(group.id) === String(groupId))
    if (index >= 0) state.groups[index] = { ...state.groups[index], ...normalizeGroup(data) }
  }

  /**
   * @description 선택 사용자그룹에 연결된 권한그룹 목록을 조회한다.
   * @사용처 같은 파일의 loadGroups(), selectGroup(), saveAuthGroup().
   */
  async function loadAuthGroupList(groupId) {
    if (!groupId) return []
    if (preview) {
      return state.authGroups.get(groupId) || []
    }
    const data = unwrapApiResponse(
      await api.authGroups(groupId, { page: 1, size: 100 }, signal),
      '권한그룹 목록을 불러오지 못했습니다.',
    )
    const result = normalizePage(data, '권한그룹 목록 응답 형식을 확인해 주세요.')
    const items = result.items.map(normalizeAuthGroup)
    const links = items.filter((item) => item.linkId || item.linked)
    state.authGroups.set(groupId, links)
    return items
  }

  /**
   * @description 검색 조건과 페이지에 맞는 권한그룹 연결 후보를 조회한다.
   * @사용처 같은 파일의 searchAuthGroups().
   */
  async function loadAuthGroupCandidates(groupId, keyword = '', page = 1, size = DEFAULT_PAGE_SIZE) {
    if (!groupId) return { items: [], page: 1, totalCount: 0, totalPages: 1 }
    if (preview) {
      const current = state.authGroups.get(groupId) || []
      const candidates = authorityGroups.map((role) => {
        const existing = current.find((item) => item.code === role.code && item.useYn === 'Y')
        return {
          ...role,
          linkId: existing?.linkId ?? null,
          scope: existing?.scope || role.scope,
          startDate: existing?.startDate || '',
          endDate: existing?.endDate || '',
          linked: Boolean(existing),
        }
      }).filter((role) =>
        !keyword || `${role.code} ${role.name}`.toLocaleLowerCase().includes(keyword.toLocaleLowerCase()),
      )
      const totalPages = Math.max(1, Math.ceil(candidates.length / size))
      const currentPage = Math.min(page, totalPages)
      return {
        items: candidates.slice((currentPage - 1) * size, currentPage * size),
        page: currentPage,
        totalCount: candidates.length,
        totalPages,
      }
    }
    const data = unwrapApiResponse(
      await api.authGroupCandidates(groupId, { keyword, page, size }, signal),
      '권한그룹 후보를 불러오지 못했습니다.',
    )
    const result = normalizePage(data, '권한그룹 후보 응답 형식을 확인해 주세요.')
    return { ...result, items: result.items.map(normalizeAuthGroup) }
  }

  /**
   * @description 선택 그룹의 변경 이력을 검색·기간·페이지 조건으로 조회한다.
   * @사용처 같은 파일의 loadGroups(), selectGroup(), searchHistory().
   */
  async function loadHistoryList(groupId, page = 1, filters = state.historyFilters) {
    if (preview || !groupId) return
    const data = unwrapApiResponse(
      await api.histories(groupId, {
        action_code: filters.actionCode || '',
        changed_by: filters.changedBy || '',
        from_date: filters.fromDate || '',
        to_date: filters.toDate || '',
        page,
        size: state.historySize,
      }, signal),
      '그룹 변경이력을 불러오지 못했습니다.',
    )
    const result = normalizePage(data, '그룹 변경이력 응답 형식을 확인해 주세요.')
    state.history = result.items.map((item) => normalizeHistory(item, groupId))
    state.historyTotal = result.totalCount
    state.historyPage = result.page
    state.historyTotalPages = Math.max(1, result.totalPages)
  }

  /** 사용자그룹 작업 버튼에 표시 이름과 실행 동작을 연결한다. */
  function makeAction(text, handler, className = 'button-secondary', attrs = {}) {
    return actionButton(
      text,
      (event) => {
        event.preventDefault()
        handler(event)
      },
      { className: `button ${className}`.trim(), attrs, signal },
    )
  }

  /** 운영 모드에서 권한그룹(역할)의 기능 템플릿을 한 번 읽어 코드별 '조회·등록…' 문구로 보관한다. */
  async function loadRoleFunctions() {
    if (preview) return
    try {
      const data = unwrapApiResponse(await request('access/roles', { signal }), '역할 목록을 불러오지 못했습니다.')
      if (!Array.isArray(data)) return
      data.forEach((role) => {
        const names = ROLE_FUNCTIONS.filter(([field]) => role[field] === 'Y').map(([, label]) => label)
        state.roleFunctions.set(role.authorGrpCode, names.length ? names.join('·') : '-')
      })
    } catch (error) {
      failure(error, '역할의 기능 권한을 불러오지 못했습니다.')
    }
  }

  // ---------------- ② 통합 검색 조건 ----------------
  const listBusiness = select('user-group-search-business', '업무구분', [['', '전체']])
  listBusiness.disabled = true
  listBusiness.title = '업무구분 조회는 연결되지 않았습니다.'
  const listKeyword = textInput('user-group-search-name', '그룹명', '', 'search', { maxlength: '100', placeholder: '그룹명' })
  const listType = select('user-group-search-type', '그룹유형', [['', '전체'], ...GROUP_TYPES.map(({ value, label }) => [value, label])])
  const listUse = select('user-group-search-use', '사용여부', [['Y', '사용'], ['N', '미사용'], ['', '전체']], 'Y')
  const roleKeyword = select('user-group-search-role', '연결 역할', [['', '전체 역할']])
  // [설계서 ③] 그룹명/코드·그룹유형·사용여부 3개만 1행, 업무구분·연결 역할은 [상세조건]에 접어 둔다.
  const detailBox = element('div', { className: 'role-search-detail', attrs: { id: 'user-group-search-detail', hidden: '' } }, [
    wrappedFormField('업무구분', listBusiness), wrappedFormField('연결 역할', roleKeyword),
  ])
  const detailToggle = makeAction('상세조건 ▾', () => {
    detailBox.hidden = !detailBox.hidden
    detailToggle.textContent = detailBox.hidden ? '상세조건 ▾' : '상세조건 ▴'
    detailToggle.setAttribute('aria-expanded', String(!detailBox.hidden))
  }, 'button-secondary', { 'aria-expanded': 'false', 'aria-controls': 'user-group-search-detail' })
  const searchForm = element('form', { className: 'role-search-form', attrs: { role: 'search', 'aria-label': '사용자그룹 검색' } }, [
    wrappedFormField('그룹명/코드', listKeyword), wrappedFormField('그룹유형', listType), wrappedFormField('사용여부', listUse),
    element('div', { className: 'search-actions' }, [
      detailToggle,
      makeAction('초기화', () => {
        listKeyword.value = ''; listType.value = ''; listUse.value = 'Y'
        void loadGroups({ type: '', useYn: 'Y', keyword: '', page: 1 })
      }),
      element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } }),
    ]),
    detailBox,
  ])
  searchForm.addEventListener('submit', (event) => {
    event.preventDefault()
    void loadGroups({ type: listType.value, useYn: listUse.value, keyword: listKeyword.value.trim(), page: 1 })
  }, { signal })
  ;[listType, listUse].forEach((control) => control.addEventListener('change', () => { if (preview) { state.groupPage = 1; renderGroupList() } }, { signal }))

  // ---------------- ③ 좌측 마스터: 사용자그룹 목록 ----------------
  const listHeading = element('h2', { text: '사용자그룹 목록' })
  const listBox = element('div'), listFooter = element('div'), detail = element('div'), footerBox = element('div', { className: 'role-mgt-footer' })
  // [설계서 ④] [복사] [신규등록] [엑셀] 은 목록 위에 모은다.
  const copyListButton = makeAction('복사', () => startCreate(currentGroup()))
  const newListButton = makeAction('신규등록', () => startCreate(null))
  const exportListButton = makeAction('엑셀', exportCurrent)
  const listPanel = element('section', { className: 'panel role-mgt-list' }, [
    element('div', { className: 'panel-heading' }, [listHeading, element('div', { className: 'toolbar-group' }, [copyListButton, newListButton, exportListButton])]),
    listBox, listFooter,
    element('p', { className: 'muted role-mgt-hint', text: '※ 인사연동 그룹은 인사발령 배치로 구성원이 자동 동기화됩니다.' }),
  ])
  const detailTitle = element('h2', { text: '그룹 상세' })
  // [설계서 ⑤] [<< 목록 접기]: 목록을 숨기고 상세를 넓게 쓴다.
  const collapseButton = makeAction('<< 목록 접기', () => {
    const collapsed = roleSplit.classList.toggle('is-list-collapsed')
    collapseButton.textContent = collapsed ? '>> 목록 펼치기' : '<< 목록 접기'
    collapseButton.setAttribute('aria-expanded', String(!collapsed))
  }, 'button-secondary', { 'aria-expanded': 'true' })
  const detailHeaderActions = element('div', { className: 'toolbar-group' })
  const detailPanel = element('section', { className: 'panel' }, [element('div', { className: 'panel-heading role-detail-heading' }, [detailTitle, detailHeaderActions]), detail])

  const roleSplit = element('div', { className: 'role-split' }, [listPanel, detailPanel])

  const filteredGroups = () => {
    const query = listKeyword.value.trim().toLocaleLowerCase()
    return state.groups.filter((group) => (!listType.value || group.type === listType.value) && (!listUse.value || group.useYn === listUse.value)
      && (!query || `${group.code} ${group.name}`.toLocaleLowerCase().includes(query)))
  }
  const roleCount = (group) => state.authGroups.get(group.id)?.filter((item) => item.useYn !== 'N').length ?? group.authGroupCount ?? 0
  const memberCount = (group) => state.memberTotals.get(group.id) ?? group.memberCount ?? (state.members.get(group.id) || []).length
  const totalCountForGroup = (group) => memberCount(group)

  function renderGroupList() {
    const groups = filteredGroups()
    const info = preview
      ? paginate(groups, state.groupPage, state.groupSize)
      : { items: groups, page: state.groupPage, totalPages: Math.max(1, state.groupTotalPages), total: state.groupTotal }
    state.groupPage = info.page
    listHeading.textContent = `사용자그룹 목록 (총 ${info.total}건)`
    listBox.replaceChildren(dataGrid([
      { title: '그룹명 (그룹ID)', render: (group) => {
        const item = actionButton('', () => void selectGroup(group.id), { className: 'text-button role-mgt-role-item', attrs: { 'aria-label': `${group.code} 상세`, 'aria-current': String(group.id === state.selectedGroupId) }, signal })
        item.append(element('strong', { text: group.name }), element('small', { text: `${group.code} <${typeLabel(group.type)}>${group.useYn === 'Y' ? '' : ' 미사용'}` }))
        return item
      } },
      { title: '역할', render: (group) => `${roleCount(group)}개` },
      { title: '인원', render: (group) => `${memberCount(group)}명` },
    ], info.items, { caption: '사용자그룹 목록', emptyText: '검색 결과가 없습니다.', rowKey: (group) => group.id, selectedKey: state.selectedGroupId }))
    renderPagination(listFooter, { page: info.page, totalPages: info.totalPages, size: state.groupSize }, changeGroupPage, (size) => {
      state.groupSize = size
      state.groupPage = 1
      if (preview) renderGroupList()
      else void loadGroups({ ...state.groupFilters, page: 1 })
    }, signal, { ariaLabel: '사용자그룹 목록 페이지', className: 'role-mgt-pager' })
  }

  /** 사용자그룹 목록의 페이지를 바꾸고 조회·선택 상태를 갱신한다. */
  function changeGroupPage(page) {
    state.groupPage = page
    if (preview) renderGroupList()
    else void loadGroups({ ...state.groupFilters, page })
  }

  /** 그룹 선택을 바꾸고 해당 상세·구성원·연결 역할 조회를 이어간다. */
  async function selectGroup(groupId) {
    state.selectedGroupId = groupId
    state.creating = false
    state.selectedMembers.clear()
    state.page = 1
    report('')
    if (!preview) {
      try {
        await loadGroupDetail(groupId)
        await loadMemberList(groupId, 1)
        await loadAuthGroupList(groupId)
      } catch (error) {
        failure(error, '그룹 정보를 불러오지 못했습니다.')
      }
    }
    render()
  }

  /** 현재 상태를 기준으로 목록과 상세를 다시 그린다. */
  function render() {
    renderGroupList()
    renderDetail()
  }

  /** 팝업에서 구성원·역할을 바꾼 뒤 목록과 연결 영역만 갱신한다(기본정보 입력 중인 값은 유지). */
  function refresh() {
    renderGroupList()
    renderRelations()
  }

  // [단계 1] 그룹 목록 ➡️ [단계 2] 선택 그룹 상세·구성원·권한 ➡️ [단계 3] 화면 반영
  async function loadGroups(filters = {}) {
    if (preview) {
      state.groupFilters = { ...state.groupFilters, ...filters }
      state.groupPage = filters.page || 1
      renderGroupList()
      return
    }
    try {
      const page = filters.page || state.groupPage
      state.groupFilters = { ...state.groupFilters, ...filters, page }
      const active = state.groupFilters
      const data = unwrapApiResponse(
        await api.list({ groupTypeCode: active.type || '', useYn: active.useYn || '', groupName: active.keyword || '', page, size: state.groupSize, sort: 'GROUP_NM' }, signal),
        '사용자그룹 목록을 불러오지 못했습니다.',
      )
      const result = normalizePage(data, '사용자그룹 목록 응답 형식을 확인해 주세요.')
      state.groups = result.items.map(normalizeGroup)
      state.groupTotal = result.totalCount
      state.groupPage = result.page
      state.groupTotalPages = Math.max(1, result.totalPages)
      if (!state.creating && !state.groups.some((group) => String(group.id) === String(state.selectedGroupId))) state.selectedGroupId = state.groups[0]?.id ?? null
      if (state.selectedGroupId && !state.creating) {
        await loadGroupDetail(state.selectedGroupId)
        await loadMemberList(state.selectedGroupId, state.page)
        await loadAuthGroupList(state.selectedGroupId)
      }
      render()
    } catch (error) {
      failure(error, '사용자그룹 목록을 불러오지 못했습니다.')
      render()
    }
  }

  // ---------------- ④⑤⑥ 우측 상세 ----------------
  // [설계서 ②] 상세 탭: 1 기본정보 → 2 연결 역할 → 3 구성원 (그룹을 만드는 순서) + 확인용 [적용 권한] [변경이력].
  // 탭 옆 숫자는 현재 건수. 신규 입력 중에는 기본정보만 열린다.
  const detailTabs = element('div', { className: 'role-tabs standard-tabs role-detail-tabs', attrs: { role: 'tablist', 'aria-label': '그룹 상세 탭' } })
  const tabPanels = new Map()
  function renderTabs() {
    const group = currentGroup()
    const roles = group ? (state.authGroups.get(group.id) || []).filter((item) => item.useYn !== 'N').length : 0
    const members = group ? (state.memberTotals.get(group.id) ?? currentMembers().length) : 0
    const labels = [['BASIC', '1 기본정보'], ['ROLES', `2 연결 역할 ${roles}`], ['MEMBERS', `3 구성원 ${members}`], ['EFFECTIVE', '적용 권한'], ['HISTORY', '변경이력']]
    detailTabs.replaceChildren(...labels.map(([key, label]) => {
      const tab = makeAction(label, () => { state.detailTab = key; renderTabs() }, `role-tab${state.detailTab === key ? ' is-active' : ''}`,
        { role: 'tab', 'aria-selected': String(state.detailTab === key), tabindex: state.detailTab === key ? '0' : '-1' })
      tab.disabled = !group && key !== 'BASIC'
      return tab
    }))
    tabPanels.forEach((panel, key) => { panel.hidden = key !== state.detailTab })
  }
  const section = (title, ...children) => element('section', { className: 'role-mgt-section' }, [element('h3', { text: title }), ...children])
  const sectionHead = (title, ...actions) => element('div', { className: 'role-mgt-section-head' }, [element('h3', { text: title }), element('div', { className: 'toolbar-group' }, actions)])
  const linkButton = (text, href) => element('a', { className: 'button button-secondary', text, attrs: { href } })

  const rolesBox = element('div'), membersBox = element('div'), warnBox = element('div')
  /** 연결 역할(2)·소속 구성원(3) 영역만 다시 그린다. 기본정보 입력값은 건드리지 않는다. */
  function renderRelations() {
    const group = currentGroup()
    // ■ 2. 연결된 권한(역할) 목록
    const linked = group ? (state.authGroups.get(group.id) || []).filter((item) => item.useYn !== 'N') : []
    const roleHead = sectionHead(
      `2. 연결된 권한(역할) 목록 (총 ${linked.length}건${preview && group?.id === 'g1' ? ', 추가 대기 1' : ''})`,
      linkButton('역할관리 이동', ROLE_MGT_URL),
      makeAction('역할 추가', () => void openRoleDialog()),
    )
    roleHead.querySelectorAll('button')[0].disabled = !group
    const roleGrid = dataGrid([
      { title: '연결 역할명 (역할ID)', render: (item) => `${item.name} (${item.code})` },
      { title: '조직 열람범위', render: (item) => scopeLabel(item.scope) },
      { title: '주요 기능권한', render: (item) => (preview ? item.functions : state.roleFunctions.get(item.code)) || '-' },
      { title: '관리', className: 'role-mgt-center', render: (item) => makeAction('해제', () => openReleaseDialog(item), 'button-secondary', { 'aria-label': `${item.name} 연결 해제`, ...(item.linkId ? {} : { disabled: '' }) }) },
    ], linked, { caption: '연결된 권한(역할) 목록', emptyText: group ? '연결된 권한(역할)이 없습니다.' : '그룹을 저장한 뒤 역할을 연결할 수 있습니다.' })

    // ■ 3. 소속 구성원 명단
    const members = group ? currentMembers() : []
    const total = group ? (state.memberTotals.get(group.id) ?? members.length) : 0
    const pages = Math.max(1, state.memberTotalPages.get(group?.id) || Math.ceil(total / state.memberSize))
    state.page = Math.min(state.page, pages)
    const visible = preview ? members.slice((state.page - 1) * state.memberSize, state.page * state.memberSize) : members
    const isOrgGroup = group?.type === 'ORG'
    const memberKey = (member) => String(member.membershipId)
    const allCheck = inputControl('checkbox', { label: '현재 페이지 전체 선택' })
    const excludeButton = makeAction('선택 제외', openExcludeDialog)
    const addButton = makeAction('+ 구성원 추가(조직도)', openMemberDialog)
    const bulkExcludeButton = makeAction('퇴사자 일괄제외', () => openInactiveExcludeDialog())
    const isManualWithInactive = !isOrgGroup && preview && group?.id === 'g1'
    bulkExcludeButton.disabled = !isManualWithInactive
    excludeButton.disabled = state.selectedMembers.size === 0
    addButton.disabled = !group || isOrgGroup
    excludeButton.disabled = isOrgGroup || state.selectedMembers.size === 0
    const memberColumns = isOrgGroup ? [] : [{ title: '', className: 'checkbox-cell', render: (member) => {
      const check = inputControl('checkbox', { label: `${member.name} 선택` })
      check.checked = state.selectedMembers.has(memberKey(member))
      check.addEventListener('change', () => { check.checked ? state.selectedMembers.add(memberKey(member)) : state.selectedMembers.delete(memberKey(member)); renderRelations() }, { signal })
      return check
    } }]
    memberColumns.push(
      { title: '로그인ID', render: (member) => member.loginId || member.employeeNo || '-' },
      { title: '성명', render: (member) => member.name },
      { title: '소속부서', render: (member) => member.department },
      { title: '직책', render: (member) => member.duty || member.position },
      { title: '상태', render: (member) => {
        if (member.status === '퇴사' || member.status === '정지') {
          return element('span', { className: 'role-mgt-state-inactive', text: member.status })
        }
        if (member.departmentMoved) {
          return element('span', { className: 'role-mgt-state-moved', text: '재직·이동' })
        }
        return element('span', { text: '재직' })
      } },
      { title: '편입기간', render: (member) => `${member.validFrom || '-'} ~ ${member.validTo || ''}` },
    )
    const memberGrid = dataGrid(memberColumns, visible, { caption: '소속 구성원 명단', emptyText: group ? '소속 구성원이 없습니다.' : '그룹을 저장한 뒤 구성원을 추가할 수 있습니다.' })
    const headCell = memberGrid.querySelector('thead th')
    if (headCell && !isOrgGroup) {
      allCheck.checked = visible.length > 0 && visible.every((member) => state.selectedMembers.has(memberKey(member)))
      allCheck.disabled = visible.length === 0
      allCheck.addEventListener('change', () => { visible.forEach((member) => (allCheck.checked ? state.selectedMembers.add(memberKey(member)) : state.selectedMembers.delete(memberKey(member)))); renderRelations() }, { signal })
      headCell.append(allCheck)
    }
    const memberPager = element('div')
    const reloadMembers = () => {
      if (preview) renderRelations()
      else void loadMemberList(state.selectedGroupId, state.page).then(renderRelations).catch((error) => failure(error, '구성원 목록을 불러오지 못했습니다.'))
    }
    renderPagination(memberPager, { page: state.page, totalPages: pages, size: state.memberSize }, (page) => { state.page = page; reloadMembers() },
      (size) => { state.memberSize = size; state.page = 1; reloadMembers() }, signal, { ariaLabel: '구성원 목록 페이지', className: 'role-mgt-pager' })

    // [설계서 ⑤] 퇴사·부서이동 경고는 탭 위(warnBox)에 두어 어느 탭에서도 보이게 한다.
    warnBox.replaceChildren(...(isManualWithInactive ? [element('div', { className: 'notice role-mgt-inactive-notice role-mgt-warn' }, [
      element('span', { text: '! 퇴사 1명, 부서이동 1명이 있습니다.' }), bulkExcludeButton,
    ])] : []))
    renderTabs()
    rolesBox.replaceChildren(element('section', { className: 'role-mgt-section' }, [roleHead, roleGrid]))
    membersBox.replaceChildren(
      element('section', { className: 'role-mgt-section' }, [
        sectionHead(
          `3. 소속 구성원 명단 (총 ${total}명${isOrgGroup ? ', 읽기 전용' : preview && group?.id === 'g1' ? ', 추가 대기 1' : ''})`,
          ...(isOrgGroup ? [] : [excludeButton, addButton]),
        ),
        memberGrid,
        memberPager,
      ]),
    )
  }

  function renderDetail() {
    const group = currentGroup()
    const creating = !group && state.creating
    detailHeaderActions.replaceChildren(
      ...(group && state.modified.get(group.id) ? [element('span', { className: 'muted', text: `이 화면 저장: ${formatMinute(state.modified.get(group.id))}` })] : []),
      collapseButton,
    )
    copyListButton.disabled = !group
    if (!group && !creating) {
      detailTitle.textContent = '그룹 상세'
      detail.replaceChildren(element('p', { className: 'muted', text: '좌측 목록에서 그룹을 선택하거나 [신규 그룹]을 눌러 주세요.' }))
      footerBox.replaceChildren()
      return
    }
    detailTitle.textContent = group ? `그룹 상세 : ${group.name} (${group.code})` : '그룹 상세 : 신규 그룹'
    const base = group ?? state.template ?? { name: '', type: 'DEPT', useYn: 'Y', startDate: todayKey(), endDate: '', description: '', parent: '' }

    // ■ 1. 그룹 기본정보
    const code = textInput('user-group-code', '그룹 ID', group ? group.code : preview ? '저장 시 자동 발급' : '', 'text', { maxlength: '30', ...(group || preview ? { readonly: '' } : { required: '', placeholder: '영문 대문자·숫자·밑줄' }) })
    const name = textInput('user-group-name', '그룹명', base.name, 'text', { required: '', maxlength: '100' })
    const business = select('user-group-business', '업무 구분', [['', '미지정']])
    business.disabled = true
    business.title = '업무구분은 연결되지 않았습니다.'
    const visibleTypes = GROUP_TYPES.filter(({ value }) => value === 'ORG' || value === 'MAN' || value === base.type)
    const typeRadios = visibleTypes.map(({ value, label }) => {
      const radio = inputControl('radio', { label, attrs: { name: 'user-group-type', value } })
      radio.checked = base.type === value
      return { value, node: element('label', { className: 'role-mgt-radio' }, [radio, document.createTextNode(` ${label}`)]), radio }
    })
    const start = textInput('user-group-start', '유효 시작일', base.startDate || todayKey(), 'date', { required: '' })
    const end = textInput('user-group-end', '유효 종료일', base.endDate || '', 'date')
    const useRadio = radioGroupControl('user-group-use', [['Y', '사용'], ['N', '중지']])
    useRadio.value = base.useYn === 'N' ? 'N' : 'Y'
    const order = textInput('user-group-order', '정렬', '', 'number', { disabled: '', title: '정렬 순서는 연결되지 않았습니다.' })
    const description = textInput('user-group-description', '그룹 설명', base.description || '', 'text', { maxlength: '500' })
    const useField = element('div', { className: 'role-mgt-switch' }, [element('span', { className: 'form-field-label', text: '사용여부 *' }), useRadio])
    const periodField = element('div', { className: 'role-mgt-switch' }, [element('span', { className: 'form-field-label', text: '그룹기간 *' }), element('span', { className: 'role-mgt-period' }, [start, document.createTextNode(' ~ '), end])])
    const typeField = element('div', { className: 'role-mgt-switch' }, [element('span', { className: 'form-field-label', text: '그룹유형 *' }), element('span', { className: 'role-mgt-radio-row', attrs: { role: 'radiogroup', 'aria-label': '그룹유형' } }, typeRadios.map((item) => item.node))])

    const basePanel = element('div', { className: 'role-tab-panel', attrs: { role: 'tabpanel' } }, [
      section('1. 그룹 기본정보 (* 필수입력)', element('div', { className: 'role-mgt-form-grid' }, [
        wrappedFormField('그룹 ID', code), wrappedFormField('그룹명', name),
        wrappedFormField('업무 구분', business), typeField,
        periodField, useField,
        wrappedFormField('정렬', order), wrappedFormField('그룹 설명', description, { className: 'form-field role-mgt-full' }),
      ])),
      ...(group?.type === 'ORG' ? [
        section('편입규칙',
          element('div', { className: 'role-mgt-sync-rule' }, [
            element('p', { text: '부서: 물류센터 출고팀, 물류센터 입고팀' }),
            element('p', { text: '직책: 파트장, 팀원  ·  직급: 전체  ·  겸직 포함: 예  ·  하위부서 포함: 예' }),
            element('p', { className: 'muted', text: `규칙에 맞는 현재 인원 ${totalCountForGroup(group)}명` }),
            element('div', { className: 'role-mgt-actions-right' }, [
              makeAction('미리보기', () => openOrgSyncPreview(group, false)),
              makeAction('지금 동기화', () => openOrgSyncPreview(group, true)),
            ]),
          ]),
        ),
      ] : []),
      element('p', { className: 'muted', text: group?.type === 'ORG' ? '> 자동 그룹은 인사 정보로 구성원이 맞춰집니다. 직접 넣고 뺄 수 없습니다.' : '> 수동 그룹은 사람을 직접 넣고 뺍니다. 종료일이 지나면 구성원 권한이 회수됩니다.' }),
    ])
    tabPanels.clear()
    ;[['BASIC', basePanel], ['ROLES', rolesBox], ['MEMBERS', membersBox], ['EFFECTIVE', effectiveBox], ['HISTORY', historyBox]].forEach(([key, panel]) => tabPanels.set(key, panel))
    if (!group) state.detailTab = 'BASIC'
    detail.replaceChildren(warnBox, detailTabs, basePanel, rolesBox, membersBox, effectiveBox, historyBox)
    renderRelations()

    // ⑥ 하단 액션 바: 변경이력·삭제 좌측 분리, 저장 우측 단독
    const deleteButton = makeAction('그룹 삭제', deleteGroup, 'button-danger', { ...(preview && group ? {} : { disabled: '' }), title: preview ? '' : '삭제 API 계약이 없어 운영에서는 사용할 수 없습니다.' })
    const cancelButton = makeAction('취소', () => { state.creating = false; state.template = null; if (!group) state.selectedGroupId = state.groups[0]?.id ?? null; void selectGroup(state.selectedGroupId) })
    const saveButton = makeAction('저장', () => {
      const values = {
        code: group?.code || (preview ? '' : code.value.trim().toUpperCase()), name: name.value.trim(), type: typeRadios.find((item) => item.radio.checked)?.value || '', startDate: start.value, endDate: end.value,
        description: description.value.trim(), useYn: useRadio.value,
      }
      if (!validateGroupValues(values, group)) return
      if (!group) { void saveGroup(values, null, saveButton, ''); return }
      if (preview) {
        openSaveSummary(values, group, saveButton)
      } else {
        openReasonDialog('그룹 수정 사유', '그룹 정보를 수정하는 사유를 입력해 주세요.', (reason) => void saveGroup(values, group, saveButton, reason))
      }
    }, 'button')
    // [설계서 ⑥] 왼쪽 [그룹 삭제], 오른쪽 변경 N건 · [취소] · 【저장】
    const changeCount = element('span', { className: 'muted role-mgt-change-count', attrs: { role: 'status' } })
    const snapshot = () => [name.value, typeRadios.find((item) => item.radio.checked)?.value, start.value, end.value, useRadio.value, description.value]
    const baseline = snapshot()
    const updateChangeCount = () => {
      const count = snapshot().filter((value, index) => value !== baseline[index]).length
      changeCount.textContent = count ? `변경 ${count}건` : ''
    }
    basePanel.addEventListener('input', updateChangeCount, { signal })
    basePanel.addEventListener('change', updateChangeCount, { signal })
    footerBox.replaceChildren(element('div', { className: 'role-detail-actions' }, [
      element('div', { className: 'role-mgt-actions-start' }, [deleteButton]),
      element('div', { className: 'form-actions-end' }, [changeCount, cancelButton, saveButton]),
    ]))
    renderTabs()
  }

  /** 신규 입력 모드로 전환한다. 복사할 그룹이 있으면 값만 가져오고 구성원·연결 역할은 가져오지 않는다. */
  function startCreate(source) {
    state.creating = true
    state.selectedGroupId = null
    state.selectedMembers.clear()
    state.template = source ? { ...source, name: '', id: undefined } : null
    render()
  }

  /** 입력값 검증(저장 요청 전). 실패하면 안내 후 false. */
  function validateGroupValues(values, original) {
    if (!preview && !original && !/^[A-Z0-9_]{1,30}$/.test(values.code)) { report('그룹 ID는 영문 대문자·숫자·밑줄 1~30자로 입력해 주세요.', true); return false }
    if (!values.name || !values.type || !values.startDate) { report('그룹명, 그룹유형, 유효 시작일을 입력해 주세요.', true); return false }
    // 기간이 역전되면 서버 요청 전에 사용자에게 안내한다.
    if (values.endDate && values.endDate < values.startDate) { report('유효 종료일은 시작일보다 빠를 수 없습니다.', true); return false }
    // [주의] 이 중복 검사는 현재 목록 기준이며 서버의 중복 검증을 대체하지 않는다.
    if (state.groups.some((item) => item.name.trim().toLocaleLowerCase() === values.name.toLocaleLowerCase() && String(item.id) !== String(original?.id))) {
      report('같은 이름의 그룹이 이미 있습니다.', true)
      return false
    }
    return true
  }

  /** 사유(필수)를 입력받아 확인 콜백을 실행하는 작은 팝업. */
  function openReasonDialog(title, message, onConfirm, { withDate = false } = {}) {
    const reason = textInput('user-group-reason', '변경사유', '', 'text', { maxlength: '200', required: '' })
    const date = textInput('user-group-reason-date', '종료일', todayKey(), 'date', { required: '' })
    const error = element('p', { className: 'notice notice-error', attrs: { role: 'alert', hidden: '' } })
    const confirm = actionButton('확인', () => {
      if (!reason.value.trim() || (withDate && !date.value)) { error.textContent = withDate ? '종료일과 변경사유를 입력해 주세요.' : '변경사유를 입력해 주세요.'; error.hidden = false; return }
      promptModal.close()
      onConfirm(reason.value.trim(), date.value)
    }, { className: 'button', signal })
    const cancel = actionButton('취소', () => promptModal.close(), { className: 'button button-secondary', signal })
    promptModal.open(title, element('div', { className: 'user-group-dialog-content' }, [
      element('p', { text: message }), ...(withDate ? [field('종료일', date)] : []), field('변경사유', reason), error,
      element('div', { className: 'user-group-dialog-actions' }, [cancel, confirm]),
    ]))
  }

  /** 연결된 권한그룹(역할) 한 건을 해제(연계 종료)한다. */
  function openReleaseDialog(item) {
    const group = currentGroup()
    if (!group || !item.linkId) return
    openReasonDialog('역할 연결 해제', `'${item.name}' 역할의 연결을 해제합니다. 종료일과 사유를 입력해 주세요.`, async (reason, endDate) => {
      try {
        if (preview) {
          state.authGroups.set(group.id, (state.authGroups.get(group.id) || []).map((link) => (link.linkId === item.linkId ? { ...link, endDate, useYn: 'N', linked: false } : link)))
          state.history.unshift(historyEntry(group.id, '권한그룹 연계 종료', `${item.code} 연계 종료`, '사용', '종료', reason))
        } else {
          unwrapApiResponse(await api.endAuthGroups(group.id, { ids: [Number(item.linkId)], endDate, changeReason: reason }, signal), '권한그룹 연계를 종료하지 못했습니다.')
          await loadAuthGroupList(group.id)
        }
        report('역할 연결을 해제했습니다.')
        refresh()
      } catch (error) { failure(error, '권한그룹 연계를 종료하지 못했습니다.') }
    }, { withDate: true })
  }

  /** 변경이력 팝업. 운영은 서버 이력(최근 20건), 미리보기는 화면 안 이력을 보여 준다. */
  async function openHistoryDialog() {
    const group = currentGroup()
    if (!group) return
    try {
      await loadHistoryList(group.id, 1, {})
    } catch (error) { failure(error, '그룹 변경이력을 불러오지 못했습니다.'); return }
    const rows = state.history.filter((entry) => entry.groupId === group.id)
    const table = dataGrid([
      { title: '변경일시', render: (entry) => entry.date }, { title: '변경유형', render: (entry) => entry.type }, { title: '변경내용', render: (entry) => entry.content },
      { title: '변경 전', render: (entry) => entry.before }, { title: '변경 후', render: (entry) => entry.after }, { title: '변경자', render: (entry) => entry.actor }, { title: '사유', render: (entry) => entry.reason },
    ], rows, { caption: '그룹 변경이력', emptyText: '변경이력이 없습니다.' })
    auxiliaryModal.element.classList.remove('user-group-editor-modal', 'user-group-member-modal', 'user-group-auth-modal')
    auxiliaryModal.element.classList.add('user-group-auth-modal')
    auxiliaryModal.open(`변경이력 — ${group.name}`, element('div', { className: 'user-group-dialog-content' }, [
      element('p', { className: 'muted', text: `총 ${preview ? rows.length : state.historyTotal}건` }), table,
    ]))
  }

  /** 저장 전 변경 요약과 필수 변경 사유를 확인한다. */
  function openSaveSummary(values, group, saveButton) {
    const reason = textInput('user-group-save-reason', '변경 사유', '', 'text', { maxlength: '200', required: '' })
    const error = element('p', { className: 'notice notice-error', attrs: { role: 'alert', hidden: '' } })
    const descriptionChanged = values.description !== (group.description || '')
    const confirm = actionButton('저장', () => {
      if (!reason.value.trim() || reason.value.trim().length > 200) {
        error.textContent = '변경 사유를 1~200자로 입력해 주세요.'
        error.hidden = false
        return
      }
      confirm.disabled = true
      promptModal.close()
      void saveGroup(values, group, saveButton, reason.value.trim())
    }, { className: 'button', signal })
    const cancel = actionButton('취소', () => promptModal.close(), { className: 'button button-secondary', signal })
    promptModal.open('저장 확인', element('div', { className: 'user-group-dialog-content role-mgt-modal-content' }, [
      element('p', { text: `${group.name} (${group.code})의 변경 내용을 저장합니다.` }),
      element('div', { className: 'role-mgt-impact-summary' }, [
        element('span', { text: `기본정보: ${descriptionChanged ? '설명 1개 항목 변경' : '변경 없음'}` }),
        element('span', { text: `연결 역할: 추가 0건 / 해제 0건` }),
        element('span', { text: `구성원: 추가 0명 / 제외 0명` }),
        element('span', { text: `권한이 바뀌는 사용자: ${memberCount(group)}명` }),
      ]),
      field('변경 사유', reason),
      error,
      element('div', { className: 'user-group-dialog-actions' }, [cancel, confirm]),
    ]))
  }

  /**
   * @description 입력값을 저장한다(신규=등록, 기존=수정+사용여부 변경). 수정은 사유(reason)가 필수이며 서버 버전(version)으로 동시 수정을 막는다.
   * @사용처 같은 파일의 renderDetail()의 저장 버튼.
   */
  async function saveGroup(values, originalGroup, saveButton, changeReason) {
    const parentValue = originalGroup?.parent ?? state.template?.parent ?? ''
    const nextGroup = { ...values, parent: parentValue }
    const payload = {
      groupNm: nextGroup.name,
      groupTypeCode: nextGroup.type,
      parentGroupId: parentValue ? Number(parentValue) : null,
      validFrom: nextGroup.startDate,
      validTo: nextGroup.endDate || null,
      groupDesc: nextGroup.description,
      ...(originalGroup ? { version: originalGroup.version, changeReason } : { groupCode: nextGroup.code }),
    }
    saveButton.disabled = true
    try {
      let savedId = originalGroup?.id
      if (preview) {
        if (originalGroup) {
          const beforeName = originalGroup.name
          Object.assign(originalGroup, nextGroup)
          state.history.unshift(historyEntry(originalGroup.id, '그룹 수정', `${beforeName} 그룹 정보 수정`, beforeName, nextGroup.name, changeReason))
        } else {
          const created = { ...nextGroup, id: `g${state.nextId++}`, code: nextPreviewGroupCode(state.groups) }
          state.groups.push(created)
          state.members.set(created.id, [])
          state.memberTotals.set(created.id, 0)
          state.history.unshift(historyEntry(created.id, '그룹 등록', `${created.name} 그룹 등록`, '-', created.name, '그룹 생성'))
          savedId = created.id
        }
      } else if (originalGroup) {
        const beforeUseYn = originalGroup.useYn
        const response = unwrapApiResponse(await api.update(originalGroup.id, payload, signal), '그룹 정보를 저장하지 못했습니다.')
        const savedVersion = response?.version ?? response?.data?.version ?? originalGroup.version
        Object.assign(originalGroup, nextGroup, { useYn: beforeUseYn, id: originalGroup.id, version: savedVersion })
        if (beforeUseYn !== nextGroup.useYn) {
          const statusResponse = unwrapApiResponse(
            await api.updateStatus(originalGroup.id, { useYn: nextGroup.useYn, version: savedVersion, changeReason }, signal),
            '그룹 정보는 저장했지만 사용여부 변경을 완료하지 못했습니다.',
          )
          const statusData = statusResponse && typeof statusResponse === 'object' ? statusResponse : {}
          Object.assign(originalGroup, { useYn: nextGroup.useYn, version: statusData.version ?? statusData.data?.version ?? originalGroup.version })
        }
      } else {
        const response = unwrapApiResponse(await api.create(payload, signal), '그룹을 등록하지 못했습니다.')
        const source = response?.group || response
        let created = source && typeof source === 'object' ? normalizeGroup(source) : null
        if (!created?.id) {
          const listResponse = unwrapApiResponse(await api.list({ groupName: values.name, page: 1, size: 100, sort: 'GROUP_NM' }, signal), '그룹은 등록했지만 새 그룹을 다시 불러오지 못했습니다.')
          created = normalizePage(listResponse, '사용자그룹 목록 응답 형식을 확인해 주세요.').items.map(normalizeGroup).find((item) => item.name === values.name)
        }
        if (!created?.id) throw new Error('그룹은 등록했지만 응답에서 그룹 식별자를 확인할 수 없습니다.')
        Object.assign(created, nextGroup, { useYn: nextGroup.useYn === 'N' ? 'Y' : nextGroup.useYn })
        state.groups.push(created)
        state.members.set(created.id, [])
        state.memberTotals.set(created.id, 0)
        savedId = created.id
        state.creating = false
        state.template = null
        state.selectedGroupId = savedId
        if (nextGroup.useYn === 'N') {
          unwrapApiResponse(await api.updateStatus(created.id, { useYn: 'N', version: created.version, changeReason: '그룹 등록 시 미사용 지정' }, signal), '그룹은 등록했지만 사용여부 설정에 실패했습니다.')
          created.useYn = 'N'
        }
      }
      state.creating = false
      state.template = null
      state.selectedGroupId = savedId
      state.modified.set(savedId, new Date())
      state.selectedMembers.clear()
      report(originalGroup ? '그룹 정보를 저장했습니다.' : '그룹을 등록했습니다.')
      render()
    } catch (error) {
      failure(error, '그룹 저장 중 오류가 발생했습니다.')
      if (!state.creating) render()
    } finally {
      saveButton.disabled = false
    }
  }

  /**
   * @description 현재 그룹의 권한 연결 목록과 연결 후보를 표시하는 팝업을 연다.
   * @사용처 같은 파일의 renderDetail(), renderRoles()에서 참조.
   */
  async function openRoleDialog() {
    const group = currentGroup()
    if (!group) return
    let linked = state.authGroups.get(group.id) || []
    let available = []
    let selectedRole = null
    const selectedLinkIds = new Set()
    const currentBody = element('tbody')
    const candidateBody = element('tbody')
    const candidatePagination = element('div')
    let candidatePage = 1
    let candidateSize = DEFAULT_PAGE_SIZE
    let candidateTotalPages = 1
    const currentTable = createTable(['선택', '권한그룹 코드', '권한그룹명', '데이터 범위', '적용기간', '상태'], 'user-group-table')
    const candidateTable = createTable(['선택', '권한그룹 코드', '권한그룹명', '상태'], 'user-group-table')
    currentTable.body.replaceWith(currentBody)
    candidateTable.body.replaceWith(candidateBody)
    const keyword = textInput('auth-group-keyword', '권한그룹 검색', '', 'search', { maxlength: '100', placeholder: '권한그룹명·코드' })
    const scope = select('role-link-scope', '데이터 접근범위', [['ALL', '전사'], ['DEPT', '부서'], ['SELF', '본인']], 'DEPT')
    const start = textInput('role-link-start', '적용시작일', group.startDate || '2026-01-01', 'date', { required: '' })
    const end = textInput('role-link-end', '적용종료일', group.endDate || '', 'date')
    const reason = textInput('role-link-dialog-reason', '변경사유', '', 'text', { maxlength: '200', required: '' })
    const notify = inputControl('checkbox', { label: '구성원 알림 발송' })
    const endSelectedButton = actionButton('선택 연계 종료', endSelectedLinks, {
      className: 'button button-danger',
      signal,
    })
    const searchForm = element('form', {
      className: 'user-group-auth-search',
      attrs: { role: 'search', 'aria-label': '권한그룹 검색' },
    })
    const searchButton = actionButton('검색', () => {
      candidatePage = 1
      void searchAuthGroups()
    }, { className: 'button button-secondary', signal })
    const resetButton = actionButton('초기화', () => {
      keyword.value = ''
      candidatePage = 1
      void searchAuthGroups()
    }, { className: 'button button-secondary', signal })
    searchForm.append(field('권한그룹 검색', keyword), searchButton, resetButton)
    searchForm.addEventListener('submit', (event) => {
      event.preventDefault()
      candidatePage = 1
      void searchAuthGroups()
    }, { signal })
    const save = actionButton('권한그룹 연계 저장', saveAuthGroup, { className: 'button', signal })
    const cancel = actionButton('취소', () => modal.close(), { className: 'button button-secondary', signal })

    /**
     * @description 현재 연결된 권한그룹과 선택·적용 기간을 팝업에 표시한다.
     * @사용처 같은 파일의 searchAuthGroups(), openRoleDialog().
     */
    function renderCurrentLinks() {
      const current = linked.filter((item) => item.linkId || item.linked)
      currentBody.replaceChildren(
        ...(current.length
          ? current.map((item) => {
              const checkbox = inputControl('checkbox', { label: `${item.name} 연계 종료 선택` })
              const canEnd = Boolean(item.linkId)
              checkbox.disabled = !canEnd || item.useYn === 'N'
              checkbox.checked = selectedLinkIds.has(String(item.linkId))
              checkbox.addEventListener('change', () => {
                if (checkbox.checked) selectedLinkIds.add(String(item.linkId))
                else selectedLinkIds.delete(String(item.linkId))
                endSelectedButton.disabled = selectedLinkIds.size === 0
              }, { signal })
              return element('tr', {}, [
                element('td', {}, [checkbox]),
                element('td', { text: item.code }),
                element('td', { text: item.name }),
                element('td', { text: scopeLabel(item.scope) }),
                element('td', { text: `${item.startDate || '-'} ~ ${item.endDate || '종료일 없음'}` }),
                element('td', { text: item.useYn === 'N' ? '종료' : '사용' }),
              ])
            })
          : [element('tr', {}, [element('td', { className: 'user-group-empty-row', text: '현재 연계된 권한그룹이 없습니다.', attrs: { colspan: '6' } })])]),
      )
      endSelectedButton.disabled = selectedLinkIds.size === 0
    }

    /**
     * @description 검색된 연결 후보 권한그룹과 선택 컨트롤을 표시한다.
     * @사용처 같은 파일의 searchAuthGroups(), openRoleDialog().
     */
    function renderAvailable() {
      candidateBody.replaceChildren(
        ...(available.length
          ? available.map((item) => {
              const radio = inputControl('radio', {
                label: `${item.name} 연계`,
                attrs: { name: 'auth-group-selection', value: String(item.id ?? item.code) },
              })
              radio.checked = String(selectedRole?.id ?? selectedRole?.code) === String(item.id ?? item.code)
              radio.addEventListener('change', () => {
                selectedRole = item
              }, { signal })
              return element('tr', {}, [
                element('td', {}, [radio]),
                element('td', { text: item.code }),
                element('td', { text: item.name }),
                element('td', { text: item.useYn === 'N' ? '미사용' : '사용' }),
              ])
            })
          : [element('tr', {}, [element('td', { className: 'user-group-empty-row', text: '검색 결과가 없습니다.', attrs: { colspan: '4' } })])]),
      )
    }

    /**
     * @description 권한그룹 연결 팝업의 키워드와 페이지로 후보를 조회한다.
     * @사용처 같은 파일의 이벤트·목록 콜백, saveAuthGroup(), endSelectedLinks().
     */
    async function searchAuthGroups() {
      try {
        const result = await loadAuthGroupCandidates(group.id, keyword.value.trim(), candidatePage, candidateSize)
        candidatePage = result.page
        candidateTotalPages = result.totalPages
        linked = state.authGroups.get(group.id) || []
        available = result.items.filter((item) =>
          !item.linked &&
          !item.linkId &&
          item.useYn !== 'N' &&
          !linked.some((current) => current.code === item.code && current.useYn !== 'N'),
        )
        selectedRole = null
        renderCurrentLinks()
        renderAvailable()
        renderPagination(candidatePagination, {
          page: candidatePage,
          totalPages: candidateTotalPages,
          size: candidateSize,
        }, (page) => {
          candidatePage = page
          void searchAuthGroups()
        }, (size) => {
          candidateSize = size
          candidatePage = 1
          void searchAuthGroups()
        }, signal, { className: 'user-group-pagination-row', ariaLabel: '권한그룹 후보 페이지' })
      } catch (error) {
        failure(error, '권한그룹을 불러오지 못했습니다.')
      }
    }

    /**
     * @description 선택 권한그룹과 적용 기간을 검증해 사용자그룹에 연결한다.
     * @사용처 같은 파일의 openRoleDialog()에서 참조.
     */
    async function saveAuthGroup() {
      if (!start.value || (end.value && end.value < start.value)) {
        report('권한 적용기간을 확인해 주세요.', true)
        return
      }
      if (!reason.value.trim()) {
        report('권한그룹 연계 변경사유를 입력해 주세요.', true)
        return
      }
      if (!selectedRole) {
        report('연계할 권한그룹을 선택해 주세요.', true)
        return
      }
      if (linked.some((item) => item.code === selectedRole.code && item.useYn !== 'N')) {
        report('이미 연계된 권한그룹입니다.', true)
        return
      }
      const payload = {
        authGroupId: selectedRole.id,
        dataScopeCode: scope.value,
        validFrom: start.value,
        validTo: end.value || null,
        changeReason: reason.value.trim(),
        notifyYn: notify.checked ? 'Y' : 'N',
      }
      save.disabled = true
      try {
        if (preview) {
          const nextLinkId = Math.max(0, ...linked.map((item) => Number(item.linkId) || 0)) + 1
          linked = [...linked, {
            ...selectedRole,
            linkId: nextLinkId,
            scope: scope.value,
            startDate: start.value,
            endDate: end.value,
            useYn: 'Y',
            linked: true,
          }]
          state.authGroups.set(group.id, linked)
          state.history.unshift(historyEntry(group.id, '권한그룹 연계', selectedRole.code, '-', '연계', reason.value.trim()))
        } else {
          if (selectedRole.id === null || selectedRole.id === undefined) {
            report('선택한 권한그룹의 식별자를 확인할 수 없습니다.', true)
            save.disabled = false
            return
          }
          unwrapApiResponse(await api.addAuthGroup(group.id, payload, signal), '권한그룹을 연계하지 못했습니다.')
          linked = await loadAuthGroupList(group.id)
          linked = state.authGroups.get(group.id) || linked.filter((item) => item.linkId || item.linked)
        }
        state.linkedRoles.set(group.id, new Set(linked.map((item) => item.code)))
        await searchAuthGroups()
        refresh()
        report('권한그룹을 연계했습니다.')
      } catch (error) {
        failure(error, '권한그룹을 연계하지 못했습니다.')
      } finally {
        save.disabled = false
      }
    }

    /**
     * @description 선택한 권한그룹 연결들을 지정 종료일로 종료한다.
     * @사용처 같은 파일의 openRoleDialog()에서 참조.
     */
    async function endSelectedLinks() {
      if (!selectedLinkIds.size) {
        report('종료할 권한그룹 연계를 선택해 주세요.', true)
        return
      }
      if (!end.value || !reason.value.trim()) {
        report('연계 종료일과 변경사유를 입력해 주세요.', true)
        return
      }
      try {
        if (preview) {
          linked = linked.map((item) =>
            selectedLinkIds.has(String(item.linkId))
              ? { ...item, endDate: end.value, useYn: 'N', linked: false }
              : item,
          )
          state.authGroups.set(group.id, linked)
          state.history.unshift(historyEntry(group.id, '권한그룹 연계 종료', `${selectedLinkIds.size}개 연계 종료`, '사용', '종료', reason.value.trim()))
        } else {
          unwrapApiResponse(await api.endAuthGroups(group.id, {
            ids: [...selectedLinkIds].map(Number),
            endDate: end.value,
            changeReason: reason.value.trim(),
          }, signal), '권한그룹 연계를 종료하지 못했습니다.')
          linked = await loadAuthGroupList(group.id)
          linked = state.authGroups.get(group.id) || linked.filter((item) => item.linkId || item.linked)
        }
        selectedLinkIds.clear()
        state.linkedRoles.set(group.id, new Set(linked.filter((item) => item.useYn !== 'N').map((item) => item.code)))
        await searchAuthGroups()
        refresh()
        report('선택한 권한그룹 연계를 종료했습니다.')
      } catch (error) {
        failure(error, '권한그룹 연계를 종료하지 못했습니다.')
      }
    }

    modal.element.classList.remove('user-group-editor-modal', 'user-group-member-modal')
    modal.element.classList.add('user-group-auth-modal')
    modal.element.querySelector('.modal-close').textContent = '닫기'
    modal.open(`권한그룹 연계 — ${group.name}`, element('div', { className: 'user-group-dialog-content' }, [
      element('h3', { className: 'user-group-dialog-section-title', text: '현재 연계 권한그룹' }),
      element('div', { className: 'table-scroll user-group-table-frame' }, [currentTable.table]),
      element('div', { className: 'user-group-auth-end-row' }, [
        field('연계 종료일', end),
        endSelectedButton,
      ]),
      searchForm,
      element('p', { className: 'muted', text: '검색 결과에서 연계할 권한그룹을 선택합니다.' }),
      element('div', { className: 'table-scroll user-group-table-frame' }, [candidateTable.table]),
      candidatePagination,
      element('div', { className: 'user-group-form user-group-member-form' }, [
        field('데이터 접근범위', scope),
        field('적용시작일', start),
        field('변경사유', reason, 'user-group-wide-field'),
      ]),
      checkboxLabel(notify, '구성원 알림 발송'),
      element('p', { className: 'muted', text: '권한 적용기간은 구성원과 연계기간이 모두 유효한 경우에 적용됩니다.' }),
      element('div', { className: 'user-group-dialog-actions' }, [cancel, save]),
    ]))
    renderCurrentLinks()
    renderAvailable()
    await searchAuthGroups()
  }

  /**
   * @description 사용자그룹 삭제 가능 여부를 확인하고 미리보기에서 삭제한다.
   * @사용처 같은 파일의 renderDetail(), mount()에서 참조.
   */
  function openOrgSyncPreview(group, syncNow) {
    const table = createTable(['로그인ID', '성명', '부서', '직책', '변경', '사유'], 'user-group-table')
    table.body.append(
      element('tr', {}, [
        element('td', { text: 'oh_ship' }), element('td', { text: '오출하' }), element('td', { text: '물류센터 출고팀' }),
        element('td', { text: '팀원' }), element('td', { text: '편입' }), element('td', { text: '발령 26-00141 적용으로 규칙 일치' }),
      ]),
      element('tr', {}, [
        element('td', { text: 'ko_ship' }), element('td', { text: '고배송' }), element('td', { text: '영업1팀' }),
        element('td', { text: '사원' }), element('td', { text: '제외' }), element('td', { text: '부서이동으로 규칙 불일치' }),
      ]),
    )
    const confirm = actionButton(syncNow ? '동기화' : '동기화', () => {
      auxiliaryModal.close()
      report(syncNow ? '인사연동 구성을 동기화했습니다.' : '동기화 미리보기만 확인했습니다.')
    }, { className: 'button', signal })
    auxiliaryModal.open('인사연동 동기화 미리보기', element('div', { className: 'user-group-dialog-content' }, [
      element('p', { text: `${group.name} (${group.code}) 규칙 기준일 2026-12-12  현재 ${totalCountForGroup(group)}명 -> 동기화 후 ${totalCountForGroup(group)}명` }),
      table.table,
      element('p', { text: '편입 1명 / 제외 1명. 권한이 바뀌는 사용자 2명.' }),
      element('div', { className: 'user-group-dialog-actions' }, [
        actionButton('취소', () => auxiliaryModal.close(), { className: 'button button-secondary', signal }),
        confirm,
      ]),
    ]))
  }

  function openInactiveExcludeDialog() {
    const group = currentGroup()
    if (!group) return
    const reason = textInput('user-group-inactive-reason', '처리 사유', '퇴사자 권한 정리', 'text', { maxlength: '200', required: '' })
    const table = createTable(['로그인ID', '성명', '부서', '상태', '상태 변경일', '처리'], 'user-group-table')
    table.body.append(element('tr', {}, [
      element('td', { text: 'choi_fin' }),
      element('td', { text: '최회계' }),
      element('td', { text: '재무팀' }),
      element('td', { text: '퇴사' }),
      element('td', { text: '2026-12-10' }),
      element('td', { text: '종료일 2026-12-09로 닫음' }),
    ]))
    const confirm = actionButton('1명 제외', () => {
      if (!reason.value.trim()) { report('처리 사유를 입력해 주세요.', true); return }
      confirm.disabled = true
      const member = (state.members.get(group.id) || []).find((item) => item.loginId === 'choi_fin')
      if (member) member.validTo = '2026-12-09'
      auxiliaryModal.close()
      report('퇴사 구성원 1명을 그룹에서 제외했습니다.')
      renderRelations()
    }, { className: 'button', signal })
    auxiliaryModal.open('퇴사자 일괄제외 확인', element('div', { className: 'user-group-dialog-content' }, [
      element('p', { text: '퇴사 또는 정지 상태인 구성원 1명을 그룹에서 제외합니다.' }),
      table.table,
      field('처리 사유', reason),
      element('div', { className: 'user-group-dialog-actions' }, [
        actionButton('취소', () => auxiliaryModal.close(), { className: 'button button-secondary', signal }),
        confirm,
      ]),
    ]))
  }

  function deleteGroup() {
    const group = currentGroup()
    if (!group) return
    if (!preview) {
      report('그룹 삭제 API 계약이 제공되지 않아 운영에서는 삭제할 수 없습니다.', true)
      return
    }
    const members = memberCount(group)
    const roles = roleCount(group)
    if (members > 0 || roles > 0) {
      auxiliaryModal.open('그룹 삭제', element('div', { className: 'user-group-dialog-content' }, [
        element('p', { text: `${group.name} (${group.code}) 그룹은 지금 삭제할 수 없습니다.` }),
        element('div', { className: 'role-mgt-impact-summary' }, [
          element('span', { text: `현재 유효 구성원 ${members}명` }),
          element('span', { text: `연결 역할 ${roles}건` }),
        ]),
        element('p', { text: '운영 중인 그룹은 삭제 대신 사용을 중지하는 것을 권장합니다.' }),
        element('div', { className: 'user-group-dialog-actions' }, [
          actionButton('닫기', () => auxiliaryModal.close(), { className: 'button button-secondary', signal }),
        ]),
      ]))
      return
    }
    const reason = textInput('user-group-delete-reason', '삭제 사유', '', 'text', { maxlength: '200', required: '' })
    const confirm = actionButton('삭제', () => {
      if (!reason.value.trim()) { report('삭제 사유를 입력해 주세요.', true); return }
      auxiliaryModal.close()
      state.groups = state.groups.filter((item) => item.id !== group.id)
      state.members.delete(group.id)
      state.linkedRoles.delete(group.id)
      state.selectedGroupId = state.groups[0]?.id || null
      report('그룹을 미리보기 상태에서 삭제했습니다.')
      render()
    }, { className: 'button button-danger', signal })
    auxiliaryModal.open('그룹 삭제', element('div', { className: 'user-group-dialog-content' }, [
      element('p', { text: `${group.name} (${group.code})을 삭제합니다. 과거 이력은 감사 로그로만 남습니다.` }),
      field('삭제 사유', reason),
      element('div', { className: 'user-group-dialog-actions' }, [
        actionButton('취소', () => auxiliaryModal.close(), { className: 'button button-secondary', signal }),
        confirm,
      ]),
    ]))
  }

  /**
   * @description 구성원 검색·선택과 적용 기간 입력을 위한 팝업을 연다.
   * @사용처 같은 파일의 renderDetail()에서 참조.
   */
  function openMemberDialog() {
    const group = currentGroup()
    if (!group) return
    const selected = new Map()
    let candidates = []
    let candidateTotal = 0
    let candidatePage = 1
    let candidateSize = DEFAULT_PAGE_SIZE
    let totalPages = 1
    const table = createTable(
      ['선택', '사번', '성명', '소속부서', '직급', '직책', '사용자상태', '그룹 포함 여부'],
      'user-group-table user-group-candidate-table',
    )
    const departmentOptions = preview
      ? [['', '전체'], ...USER_CODEBOOKS.departments.map(({ value, label }) => [value, label])]
      : [['', '전체'], ['1', '기용1팀'], ['2', '기용2팀']]
    const department = select('member-department', '소속부서', departmentOptions)
    const grade = select('member-grade', '직급', preview
      ? [['', '전체'], ...USER_CODEBOOKS.positions.map(({ value, label }) => [value, label])]
      : [['', '전체'], ['사원', '사원'], ['대리', '대리'], ['과장', '과장']])
    const position = select('member-position', '직책', preview
      ? [['', '전체'], ...USER_CODEBOOKS.jobTitles.map(({ value, label }) => [value, label])]
      : [['', '전체'], ['팀원', '팀원'], ['팀장', '팀장']])
    const keyword = textInput('member-candidate-keyword', '성명·사번', '', 'search', { maxlength: '100', placeholder: '성명·사번' })
    const selectionLabel = element('span', { className: 'muted', attrs: { 'aria-live': 'polite' } })
    const pageNav = element('div')
    const selectAll = inputControl('checkbox', { label: '현재 페이지 전체 선택' })
    table.table.querySelector('thead th').replaceChildren(
      checkboxLabel(selectAll, '전체'),
    )
    const role = select('member-role', '그룹 역할', MEMBER_ROLES, 'MEMBER')
    const start = textInput('member-start', '적용시작일', group.startDate || '2026-01-01', 'date', { required: '' })
    const end = textInput('member-end', '적용종료일', group.endDate || '', 'date')
    const reason = textInput('member-reason', '변경사유', '', 'text', { maxlength: '200', required: '' })
    /**
     * @description 재직·기존 연결 상태를 확인해 후보 구성원의 포함 가능 여부를 반환한다.
     * @사용처 같은 파일의 이벤트·목록 콜백.
     */
    const includeYn = (member) => {
      if (!['ACTIVE', 'EMPLOYED', 'LEAVE'].includes(member.status)) {
        return { label: statusLabel(member.status), blocked: true }
      }
      const overlap = (member.included && dateRangesOverlap(member.validFrom, member.validTo, start.value, end.value)) || (
        state.preventDuplicateMembers &&
        currentMembers().some((existing) =>
          existing.employeeNo === member.employeeNo &&
          dateRangesOverlap(existing.validFrom, existing.validTo, start.value, end.value),
        )
      )
      return overlap ? { label: '이미 포함', blocked: true } : { label: '미포함', blocked: false }
    }

    /**
     * @description 구성원 후보의 선택 건수와 조회 건수를 안내 영역에 표시한다.
     * @사용처 같은 파일의 이벤트·목록 콜백, renderCandidates().
     */
    function updateSelectionSummary() {
      selectionLabel.textContent = `선택 ${selected.size}명 / 조회 ${candidateTotal}명`
    }

    /**
     * @description 구성원 후보 목록과 포함 가능 여부·체크 상태를 표시한다.
     * @사용처 같은 파일의 이벤트·목록 콜백, loadCandidates().
     */
    function renderCandidates() {
      const visibleSelectable = candidates.filter((member) => !includeYn(member).blocked)
      selectAll.checked = visibleSelectable.length > 0 && visibleSelectable.every((member) => selected.has(String(member.userId)))
      selectAll.disabled = visibleSelectable.length === 0
      table.body.replaceChildren(
        ...(candidates.length
          ? candidates.map((member) => {
              const status = includeYn(member)
              const userKey = String(member.userId)
              if (status.blocked) selected.delete(userKey)
              const checkbox = inputControl('checkbox', { label: `${member.name} 선택` })
              checkbox.checked = selected.has(userKey)
              checkbox.disabled = status.blocked
              checkbox.addEventListener('change', () => {
                if (checkbox.checked) selected.set(userKey, member)
                else selected.delete(userKey)
                updateSelectionSummary()
                renderCandidates()
              }, { signal })
              return element('tr', { className: status.blocked ? 'is-disabled' : '' }, [
                element('td', {}, [checkbox]),
                element('td', { text: member.employeeNo }),
                element('td', { text: member.name }),
                element('td', { text: member.department }),
                element('td', { text: member.position }),
                element('td', { text: member.duty }),
                element('td', { text: statusLabel(member.status) }),
                element('td', { text: status.label }),
              ])
            })
          : [element('tr', {}, [element('td', { className: 'user-group-empty-row', text: '검색 결과가 없습니다.', attrs: { colspan: '8' } })])]),
      )
      renderPagination(pageNav, { page: candidatePage, totalPages, size: candidateSize }, (page) => {
        candidatePage = page
        void loadCandidates()
      }, (size) => {
        candidateSize = size
        candidatePage = 1
        void loadCandidates()
      }, signal, { className: 'user-group-pagination-row', ariaLabel: '구성원 후보 페이지' })
      updateSelectionSummary()
    }

    /**
     * @description 부서·검색·페이지 조건에 맞는 구성원 후보를 조회한다.
     * @사용처 같은 파일의 이벤트·목록 콜백, openMemberDialog().
     */
    async function loadCandidates() {
      try {
        if (preview) {
          const filtered = previewPeople.filter((member) =>
            (!department.value || member.departmentId === department.value) &&
            (!grade.value || member.gradeCode === grade.value) &&
            (!position.value || member.positionCode === position.value) &&
            (!keyword.value.trim() || `${member.employeeNo} ${member.name}`.toLocaleLowerCase().includes(keyword.value.trim().toLocaleLowerCase())),
          )
          candidateTotal = filtered.length
          totalPages = Math.max(1, Math.ceil(candidateTotal / candidateSize))
          candidatePage = Math.min(candidatePage, totalPages)
          candidates = filtered.slice((candidatePage - 1) * candidateSize, candidatePage * candidateSize)
        } else {
          const data = unwrapApiResponse(
            await api.memberCandidates(group.id, {
              deptId: department.value,
              gradeCode: grade.value,
              positionCode: position.value,
              keyword: keyword.value.trim(),
              page: candidatePage,
              size: candidateSize,
            }, signal),
            '구성원 후보를 불러오지 못했습니다.',
          )
          const result = normalizePage(data, '구성원 후보 응답 형식을 확인해 주세요.')
          candidates = result.items.map(normalizeMember)
          candidateTotal = result.totalCount
          candidatePage = result.page
          totalPages = Math.max(1, result.totalPages)
        }
        renderCandidates()
      } catch (error) {
        failure(error, '구성원 후보를 불러오지 못했습니다.')
      }
    }

    selectAll.addEventListener('change', () => {
      candidates.forEach((member) => {
        if (includeYn(member).blocked) return
        const key = String(member.userId)
        if (selectAll.checked) selected.set(key, member)
        else selected.delete(key)
      })
      renderCandidates()
    }, { signal })

    const searchButton = makeAction('검색', () => {
      candidatePage = 1
      void loadCandidates()
    })
    const resetButton = makeAction('초기화', () => {
      department.value = ''
      grade.value = ''
      position.value = ''
      keyword.value = ''
      candidatePage = 1
      selected.clear()
      void loadCandidates()
    })
    const orgButton = makeAction('조직도 선택', openDepartmentPicker, 'button-secondary')
    const searchForm = element('form', {
      className: 'user-group-candidate-search',
      attrs: { role: 'search', 'aria-label': '구성원 후보 검색' },
    })
    searchForm.append(
      field('소속부서', department),
      field('직급', grade),
      field('직책', position),
      field('성명·사번', keyword),
      element('div', { className: 'user-group-candidate-search-actions' }, [searchButton, resetButton, orgButton]),
    )
    searchForm.addEventListener('submit', (event) => {
      event.preventDefault()
      candidatePage = 1
      void loadCandidates()
    }, { signal })
    for (const control of [department, grade, position]) {
      control.addEventListener('change', () => {
        candidatePage = 1
        void loadCandidates()
      }, { signal })
    }
    for (const control of [start, end]) {
      control.addEventListener('change', renderCandidates, { signal })
    }

    /**
     * @description 구성원 검색 조건에 사용할 부서를 고르는 보조 팝업을 연다.
     * @사용처 같은 파일의 openMemberDialog()에서 참조.
     */
    function openDepartmentPicker() {
      const options = departmentOptions.slice(1)
      auxiliaryModal.element.classList.remove('user-group-editor-modal', 'user-group-member-modal', 'user-group-auth-modal')
      auxiliaryModal.element.classList.add('user-group-org-modal')
      auxiliaryModal.open('조직도 선택', element('div', { className: 'user-group-dialog-content' }, [
        element('p', { className: 'muted', text: '선택한 조직은 구성원 검색조건에 반영됩니다.' }),
        ...options.map(([id, name]) =>
          actionButton(name, () => {
            department.value = id
            candidatePage = 1
            auxiliaryModal.close()
            void loadCandidates()
          }, { className: 'button button-secondary', signal }),
        ),
      ]))
    }

    const save = actionButton('선택 구성원 추가', async () => {
      const inputError = validateMemberAddInput({ selectedCount: selected.size, start: start.value, end: end.value, reason: reason.value })
      if (inputError) {
        report(inputError, true)
        return
      }
      const selectedMembers = [...selected.values()]
      let resultMessage = `${selected.size}명의 구성원을 추가했습니다.`
      if (preview) {
        const members = currentMembers()
        selectedMembers.forEach((member) => {
          members.push({
            ...member,
            membershipId: `${group.id}-${member.userId}`,
            role: role.value,
            validFrom: start.value,
            validTo: end.value,
          })
          if (state.saveHistory) {
            state.history.unshift(historyEntry(group.id, '구성원 추가', `${member.name} 추가`, '-', role.value, reason.value.trim()))
          }
        })
        state.members.set(group.id, members)
        state.memberTotals.set(group.id, members.length)
      } else {
        if (selectedMembers.some((member) => member.userId === null || member.userId === undefined)) {
          report('선택한 구성원의 사용자 식별자를 확인할 수 없습니다.', true)
          return
        }
        const payload = {
          members: selectedMembers.map((member) => ({
            userId: member.userId,
            groupRoleCode: role.value,
            validFrom: start.value,
            validTo: end.value || null,
          })),
          changeReason: reason.value.trim(),
        }
        save.disabled = true
        try {
          const result = unwrapApiResponse(await api.addMembers(group.id, payload, signal), '구성원을 그룹에 추가하지 못했습니다.')
          resultMessage = `구성원 추가: 성공 ${result.success}명, 중복 ${result.duplicate}명, 실패 ${result.failed}명`
        } catch (error) {
          save.disabled = false
          failure(error, '구성원을 그룹에 추가하지 못했습니다.')
          return
        }
      }
      modal.close()
      report(resultMessage)
      if (!preview) {
        try {
          await loadMemberList(group.id)
        } catch (error) {
          report(error instanceof Error ? `구성원은 추가했지만 목록을 새로고침하지 못했습니다: ${error.message}` : '구성원은 추가했지만 목록을 새로고침하지 못했습니다.', true)
        }
      }
      refresh()
    }, { className: 'button', signal })
    const cancel = actionButton('취소', () => modal.close(), { className: 'button button-secondary', signal })
    modal.element.classList.remove('user-group-editor-modal', 'user-group-auth-modal')
    modal.element.classList.add('user-group-member-modal')
    modal.element.querySelector('.modal-close').textContent = '닫기'
    modal.open(`구성원 추가 — ${group.name}`, element('div', { className: 'user-group-dialog-content' }, [
      element('p', { className: 'muted', text: `선택 그룹: ${group.name} · 구성원 ${state.memberTotals.get(group.id) ?? currentMembers().length}명` }),
      searchForm,
      element('div', { className: 'table-scroll user-group-table-frame' }, [table.table]),
      element('div', { className: 'user-group-candidate-pagination' }, [
        selectionLabel,
        pageNav,
      ]),
      element('div', { className: 'user-group-form user-group-member-form' }, [
        field('그룹 역할', role),
        field('적용시작일', start),
        field('적용종료일', end),
        field('변경사유', reason),
      ]),
      element('div', { className: 'user-group-dialog-actions' }, [cancel, save]),
    ]))
    void loadCandidates()
  }

  /**
   * @description 상태 코드에 대응하는 화면 표시 명칭을 반환한다.
   * @사용처 같은 파일의 includeYn(), 이벤트·목록 콜백.
   */
  function statusLabel(status) {
    return {
      ACTIVE: '재직',
      EMPLOYED: '재직',
      LOCKED: '잠금 · 선택 불가',
      DORMANT: '휴면 · 선택 불가',
      RETIRED: '퇴사 · 선택 불가',
      RESIGNED: '퇴사 · 선택 불가',
      TERMINATED: '퇴사 · 선택 불가',
      LEAVE: '휴직',
      INACTIVE: '미사용',
    }[status] || status || '상태 미확인'
  }

  /**
   * @description 데이터 범위 코드에 대응하는 화면 표시 명칭을 반환한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  function scopeLabel(scope) {
    return { ALL: '전체', DEPT: '본부(하위포함)', SELF: '본인' }[scope] || scope || '-'
  }

  /**
   * @description 두 적용 기간이 겹치는지 비교한다.
   * @사용처 같은 파일의 includeYn(), 이벤트·목록 콜백.
   */
  function dateRangesOverlap(firstStart, firstEnd, secondStart, secondEnd) {
    const start1 = firstStart || '0000-01-01'
    const end1 = firstEnd || '9999-12-31'
    const start2 = secondStart || '0000-01-01'
    const end2 = secondEnd || '9999-12-31'
    return start1 <= end2 && start2 <= end1
  }

  /**
   * @description 선택 구성원의 그룹 연결을 종료할 날짜와 사유를 입력받는다.
   * @사용처 같은 파일의 mount()에서 참조.
   */
  function openExcludeDialog() {
    const selectedNames = currentMembers().filter((member) => state.selectedMembers.has(String(member.membershipId)))
    if (!selectedNames.length) return
    const endDate = textInput('member-exclude-end-date', '제외일', formatDate(new Date()), 'date', { required: '' })
    const reason = textInput('member-exclude-reason', '변경사유', '', 'text', { maxlength: '200', required: '' })
    const save = actionButton('선택 구성원 제외', async () => {
      if (!endDate.value) {
        report('구성원 제외일을 입력해 주세요.', true)
        return
      }
      if (!reason.value.trim()) {
        report('구성원 제외 사유를 입력해 주세요.', true)
        return
      }
      const group = currentGroup()
      if (preview) {
        const excluded = new Set(state.selectedMembers)
        state.members.set(group.id, currentMembers().filter((member) => !excluded.has(String(member.membershipId))))
        state.memberTotals.set(group.id, currentMembers().length)
        if (state.saveHistory) {
          selectedNames.forEach((member) => {
            state.history.unshift(historyEntry(group.id, '구성원 제외', `${member.name} 제외`, member.role, '-', reason.value.trim()))
          })
        }
      } else {
        const membershipIds = selectedNames.map((member) => member.membershipId)
        if (membershipIds.some((id) => id === null || id === undefined)) {
          report('선택한 구성원의 멤버십 식별자를 확인할 수 없습니다.', true)
          return
        }
        save.disabled = true
        try {
          unwrapApiResponse(await api.endMembers(group.id, {
            ids: membershipIds.map(Number),
            endDate: endDate.value,
            changeReason: reason.value.trim(),
          }, signal), '구성원 제외를 저장하지 못했습니다.')
        } catch (error) {
          save.disabled = false
          failure(error, '구성원 제외를 저장하지 못했습니다.')
          return
        }
      }
      state.selectedMembers.clear()
      modal.close()
      report(`${selectedNames.length}명의 구성원을 그룹에서 제외했습니다.`)
      if (!preview) {
        try {
          await loadMemberList(group.id, state.page, state.memberKeyword)
        } catch (error) {
          report(error instanceof Error ? `구성원은 제외했지만 목록을 새로고침하지 못했습니다: ${error.message}` : '구성원은 제외했지만 목록을 새로고침하지 못했습니다.', true)
        }
      }
      refresh()
    }, { className: 'button button-danger', signal })
    const cancel = actionButton('취소', () => modal.close(), { className: 'button button-secondary', signal })
    modal.open('구성원 제외', element('div', { className: 'user-group-dialog-content' }, [
      element('p', { text: `${selectedNames.length}명의 구성원을 그룹에서 제외합니다.` }),
      field('제외일', endDate),
      field('변경사유', reason),
      element('div', { className: 'user-group-dialog-actions' }, [cancel, save]),
    ]))
  }

  /** 사용자그룹 목록을 내려받는다. 운영은 서버 엑셀, 미리보기는 선택 그룹의 구성원 CSV. */
  function exportCurrent() {
    const group = currentGroup()
    if (!preview) {
      void (async () => {
        try {
          const blob = await api.export({ groupTypeCode: state.groupFilters.type || '', useYn: state.groupFilters.useYn || '', groupName: state.groupFilters.keyword || '', sort: 'GROUP_NM' }, signal)
          downloadBlob(blob, 'user-groups.xlsx')
          report('사용자그룹 목록을 내려받았습니다.')
        } catch (error) { failure(error, '사용자그룹 목록을 내려받지 못했습니다.') }
      })()
      return
    }
    if (!group) { report('내려받을 그룹을 선택해 주세요.', true); return }
    const rows = currentMembers().map((member) => [member.employeeNo, member.name, member.department, member.position, member.duty, member.role])
    downloadCsv(['사번', '성명', '소속부서', '직급', '직책', '그룹역할'], rows, `${group.code}-members.csv`)
    report('미리보기 구성원 목록을 다운로드했습니다.')
  }

  const workspace = element('div', { className: 'role-mgt-page role-management-page' }, [
    element('section', { className: 'search-box' }, [searchForm]),
    roleSplit,
    footerBox,
  ])
  const effectiveTable = createTable(['메뉴 (메뉴ID)', '접근', '조회', '등록', '수정', '삭제', '엑셀', '해제', '부여 역할'], 'role-mgt-effective-table')
  ;[
    ['재무 > 전표 관리 (301002000)', 'O', 'O', 'O', 'O', '-', 'O', '-', 'ROLE_FIN_ADM'],
    ['물류 > 출고 지시 (501003000)', 'O', 'O', 'O', 'O', '-', 'O', '-', 'ROLE_LOGI_ADM'],
    ['물류 > 재고 실사 (501007000)', 'O', 'O', 'O', 'O', 'O', 'O', '-', 'FIN_ADM, LOGI_ADM'],
  ].forEach((cells) => effectiveTable.body.append(element('tr', {}, cells.map((text) => element('td', { text })))))
  const historyTable = createTable(['처리일시', '처리자', '행위', '대상', '변경 내용', '사유'], 'role-mgt-history-table')
  ;[
    ['2026-11-24 16:26', '김관리', '구성원 추가', '정구매', '11-05 ~ 12-31', '구매 실사 지원'],
    ['2026-11-01 09:00', '김관리', '역할 연결', 'ROLE_LOGI_ADM', '범위 본부(하위포함)', 'TF 출범'],
    ['2026-11-01 08:55', '김관리', '그룹 등록', 'GRP_CLOSE', '수동, 11-01 ~ 12-31', 'TF 출범'],
  ].forEach((cells) => historyTable.body.append(element('tr', {}, cells.map((text) => element('td', { text })))))
  const effectiveBox = element('div', { className: 'role-tab-panel', attrs: { role: 'tabpanel' } }, [
    section('그룹 유효권한 (연결 역할의 합집합)',
      effectiveTable.table,
      element('p', { className: 'muted role-mgt-hint', text: '* O 허용 / - 없음. 구성원별 최종 권한은 사용자별 권한 관리 화면에서 확인합니다.' })),
  ])
  const historyBox = element('div', { className: 'role-tab-panel', attrs: { role: 'tabpanel' } }, [
    section('그룹 변경 이력', historyTable.table,
      ...(preview ? [makeAction('전체 이력 보기', () => void openHistoryDialog())] : [element('p', { className: 'muted role-mgt-hint', text: '변경이력 조회 API가 연결되지 않았습니다.' })])),
  ])
  const root = element('div', { className: 'portal-page' }, [
    ...pageHeader(route, '부서·직책·TF 단위로 임직원을 그룹화하고, 표준 역할(Role)을 연결해 다수 사용자의 권한을 일괄 관리합니다.', preview),
    feedback.node,
    workspace,
    modal.element, auxiliaryModal.element, promptModal.element,
  ])
  container.append(root)

  if (preview) {
    Object.entries(previewGroupMemberIds).forEach(([groupId, userIds]) => {
      const group = initialGroups.find((item) => item.id === groupId)
      const members = userIds.map((userId, index) => {
        const member = previewPeople.find((item) => item.userId === userId)
        const status = groupId === 'g1' && index === 1 ? '퇴사' : member.status
        const departmentMoved = groupId === 'g1' && index === 2
        const designMember = groupId === 'g1'
          ? [
              { loginId: 'park_logi', name: '박물류', department: '출고팀', duty: '파트장' },
              { loginId: 'choi_fin', name: '최회계', department: '재무팀', duty: '팀장' },
              { loginId: 'jung_pur', name: '정구매', department: '구매팀 이동', duty: '대리' },
              { loginId: 'han_cs', name: '한고객', department: 'CS팀', duty: '사원' },
              { loginId: 'lee_acc', name: '이재무', department: '재무팀', duty: '대리' },
            ][index]
          : null
        return {
          ...member,
          ...(designMember || {}),
          membershipId: `${groupId}-${userId}`,
          role: index === 0 ? '리더' : '멤버',
          validFrom: group.startDate,
          validTo: index === 1 ? '2026-12-09' : group.endDate,
          status,
          departmentMoved,
          department: departmentMoved ? '구매팀 이동' : member.department,
        }
      })
      state.members.set(groupId, members)
    })
  }
  renderGroupList()
  renderDetail()
  if (!preview) { void loadRoleFunctions().then(() => { if (currentGroup()) renderRelations() }); void loadGroups() }

  return () => {
    modal.close()
    auxiliaryModal.close()
    promptModal.close()
    root.remove()
  }
}

/*
 * 코드 리뷰: 미리보기는 로컬 상태를 사용하고 운영 모드는 그룹 API에 요청합니다.
 * - 데이터 흐름: 목록 조회(loadGroups) → 선택(selectGroup: 상세·구성원·연결 역할) → 기본정보 편집 → 수정 사유 모달 → saveGroup(api.update/create).
 * - 개선점: [주의] 삭제 API 가 없어 운영에서는 삭제를 막는다. 업무구분·정렬 순서는 API 연결 후 활성화한다. 그룹유형은 서버 코드(부서·프로젝트·업무)를 그대로 쓴다.
 * 핵심 개념: DOM은 공통 element()로 생성하고, API·사용자 문자열은 textContent 기반으로 출력합니다.
 */
