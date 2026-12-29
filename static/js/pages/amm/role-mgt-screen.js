/**
 * @fileName role-mgt-screen.js
 * @description 역할 관리(AMM_ROLE_MGT) 단일 화면. 좌측 표준 역할 목록(Master) + 우측 역할 상세(Detail: 기본 속성·조직 데이터 열람범위 4단계·5종 기본 기능 템플릿).
 *              시스템 기본 역할(<기본>🔒)은 삭제·사용중지를 잠근다.
 * @history 2026.12.28 권한설정 탭에 실제 메뉴·API 권한 조회와 저장을 통합
 * @see 관리자 포털 > 권한 관리 > 역할 관리 (AMM_ROLE_MGT), features/permissions/role-service.js
 * @중요기능 역할 검색·페이징, 역할 등록·수정·삭제·복사, 기본 역할 보호, 5종 템플릿(조회·등록·수정·삭제·엑셀) 일괄 선택
 * @dependencies ../../components/{button,form-field,download,screen-kit}.js, ../../common/{csv,date}.js, ../../features/permissions/role-service.js
 * @연계API access/roles (조회 keyword, 등록 POST, 수정 PUT, 삭제 DELETE 본문 authorGrpIds).
 *          데이터 열람범위·업무구분·인원 수는 서버 저장·집계 API 가 없어 운영 모드에서는 조회(표시)만 하고 미리보기에서만 편집한다.
 * @history 2026.11.14 화면 신규 구현, 2026.11.15 권한그룹 API 연결, 2026.11.23 화면정의서 반영(좌우 분할)
 * @history 2026.11.24 탭·모듈 매트릭스 제거, 와이어프레임(단일 화면·4단계 열람범위 카드·5종 템플릿·하단 액션 바) 반영
 */
import { getSession } from '../../core/auth/session.js'
import { element } from '../../common/dom.js'
import { formatMinute } from '../../common/date.js'
import { createButtonFactory } from '../../components/form/button.js'
import { downloadCsv } from '../../components/widgets/download.js'
import { formInput, inputControl, selectControl, withAllOption, wrappedFormField } from '../../components/form/form-field.js'
import { createFeedback, dataGrid, pageHeader, paginate, pager } from '../../components/kit/screen-kit.js'
import { createModal } from '../../components/ui/modal.js'
import { env } from '../../config/env.js'
import { pagePaths } from '../../config/page-paths.js'
import { createRoleStore } from '../../features/permissions/role-service.js'

const CODE_PATTERN = /^ROLE_[A-Z0-9_]{1,45}$/
const TYPE_LABEL = Object.freeze({ BASE: '기본', SYS: '시스템', BIZ: '업무' })
// 7대 기본 기능 템플릿 (설계서 AMM_ROLE_MGT 기준)
const TEMPLATE_FIELDS = Object.freeze([
  ['actRead', '조회'],
  ['actCreate', '등록'],
  ['actUpdate', '수정'],
  ['actDelete', '삭제'],
  ['actAppr', '승인/반려'],
  ['actExcel', '엑셀'],
  ['actUnmask', '민감정보'],
])
const HIGH_RISK_FIELDS = Object.freeze(['actExcel', 'actUnmask'])
const ROLE_PAGE_SIZE = 20
const MAX_NAME = 100
const MAX_DESC = 200
// 열람범위 4단계: [값, 제목, 짧은 이름(목록), 설명]
const ROLE_SCOPES = Object.freeze([
  ['ALL', '전사 전체', '전사', '전 사업장·전 본부 모든 데이터 열람 (대표·경영진·감사)'],
  ['DIV', '본부 하위포함', '본부', '예) 물류생산본부 소속이면 출고팀·자재팀 포함'],
  ['DEPT', '부서 겸직포함', '부서', '예) 원소속 CS팀·유효 겸직 반품TF 포함'],
  ['SELF', '본인 데이터만', '본인', '본인이 직접 등록·접수하거나 담당자로 지정된 건만'],
])

/** 역할 행의 표시 유형 코드(기본 역할이 우선). */
const typeOf = (row) => (row.builtin === 'Y' ? 'BASE' : row.roleType === 'SYS' ? 'SYS' : 'BIZ')

/**
 * @name mount
 * @param {Object} context - 라우터가 전달한 컨테이너·미리보기·신호·라우트
 * @returns {Function} 정리 함수
 */
export function mount(context) {
  const { container, route, preview, signal } = context
  const store = createRoleStore(context)
  const feedback = createFeedback()
  const query = new URLSearchParams(globalThis.location?.search)
  const requestedPermission = query.get('tab') === 'permissions' ? query.get('view') : null
  const permissionTabs = [
    ['menu', '메뉴 권한', 'AMM_MENU_AUTH', () => import('./menu-auth-screen.js')],
    ['api', 'API 권한', 'AMM_PROG_AUTH', () => import('./prog-auth-screen.js')],
  ].filter(([, , code]) => preview || getSession().permissions.includes(code))
  let firstPermission = permissionTabs.some(([key]) => key === requestedPermission) ? requestedPermission : permissionTabs[0]?.[0]
  let openPermissionsOnLoad = Boolean(requestedPermission)
  const state = { rows: [], page: 1, selected: null, draft: null, modified: new Map(), detailTab: 'ROLE' }
  const copyModal = createModal()
  const stopModal = createModal()
  const memberModal = createModal()
  const auditModal = createModal()
  const groupModal = createModal()
  let disposed = false
  let loadSequence = 0
  let readDetail = () => null
  let detailBaseline = null
  let disposePermissions = () => {}
  function canDiscard() {
    if (detail.querySelector('[data-permission-saving="true"]')) {
      feedback.show('권한 저장이 완료된 뒤 역할을 변경해 주세요.')
      return false
    }
    const dirty = JSON.stringify(readDetail()) !== detailBaseline || detail.querySelector('[data-permission-dirty="true"]')
    return !dirty || globalThis.confirm('저장하지 않은 역할 또는 권한 변경을 버리시겠습니까?')
  }
  const btn = createButtonFactory(signal)
  const run = async (task, message) => {
    try { await task(); if (message && !disposed) feedback.show(message) } catch (error) { if (!disposed) feedback.show(error.message, true) }
  }

  // ---------------- ② 통합 검색 조건 ----------------
  const targetSystem = selectControl('role-target-system', [{ value: '', label: 'WCP 웹 공통관리' }])
  const business = selectControl('role-business', [
    { value: '', label: '전체 (재무/영업/구매/물류/CS/인사)' },
    { value: 'FIN', label: '재무(FIN)' },
    { value: 'SALE', label: '영업(SALE)' },
    { value: 'PUR', label: '구매(PUR)' },
    { value: 'LOGI', label: '물류(LOGI)' },
    { value: 'CS', label: 'CS(CS)' },
    { value: 'HR', label: '인사(HR)' },
  ])
  const keyword = formInput('search', { id: 'role-keyword', attrs: { maxlength: '100', placeholder: '역할명/ID', autocomplete: 'off' } })
  const type = selectControl('role-type', withAllOption(Object.entries(TYPE_LABEL).map(([value, label]) => ({ value, label }))))
  const scopeFilter = selectControl('role-scope-filter', withAllOption(ROLE_SCOPES.map(([value, label]) => ({ value, label }))))
  const use = selectControl('role-use', [{ value: 'Y', label: '사용' }, { value: 'N', label: '미사용' }, { value: '', label: '전체' }])
  // [설계서 ②] 자주 쓰는 3개 조건만 1행에 두고, 역할유형·데이터범위·업무구분은 [상세조건]에 접어 둔다.
  const detailBox = element('div', { className: 'role-search-detail', attrs: { id: 'role-search-detail', hidden: '' } }, [
    wrappedFormField('역할유형', type), wrappedFormField('데이터범위', scopeFilter), wrappedFormField('업무구분', business),
  ])
  const detailToggle = btn('상세조건 ▾', () => {
    detailBox.hidden = !detailBox.hidden
    detailToggle.textContent = detailBox.hidden ? '상세조건 ▾' : '상세조건 ▴'
    detailToggle.setAttribute('aria-expanded', String(!detailBox.hidden))
  }, 'button button-secondary', { 'aria-expanded': 'false', 'aria-controls': 'role-search-detail' })
  const searchForm = element('form', { className: 'role-search-form', attrs: { 'aria-label': '역할 검색' } }, [
    wrappedFormField('대상시스템', targetSystem), wrappedFormField('역할명/코드', keyword), wrappedFormField('사용여부', use),
    element('div', { className: 'search-actions' }, [
      detailToggle,
      btn('초기화', () => { if (!canDiscard()) return; targetSystem.value = ''; business.value = ''; type.value = ''; use.value = 'Y'; scopeFilter.value = ''; keyword.value = ''; state.page = 1; renderList() }),
      element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } }),
    ]),
    detailBox,
  ])
  searchForm.addEventListener('submit', (event) => { event.preventDefault(); if (!canDiscard()) return; state.page = 1; void load() }, { signal })

  // ---------------- ③ 좌측 마스터: 표준 역할 목록 ----------------
  const heading = element('h2', { text: '역할 목록' })
  const countLabel = element('span', { className: 'role-mgt-count', text: '총 0건 (사용 0 / 중지 0)' })
  const pageSizeLabel = selectControl('role-page-size', [{ value: '20', label: '20건' }])
  const exportButton = btn('엑셀', exportCsv)
  const copyListButton = btn('복사', () => openCopyModal(state.selected), 'button button-secondary')
  const newListButton = btn('신규등록', () => select(null))
  const listBox = element('div'), listFooter = element('div'), detail = element('div'), footerBox = element('div', { className: 'role-mgt-footer' })
  ;[type, use, scopeFilter].forEach((control) => control.addEventListener('change', () => { state.page = 1; renderList() }, { signal }))
  const listPanel = element('section', { className: 'panel role-mgt-list' }, [
    element('div', { className: 'panel-heading' }, [
      element('div', { className: 'role-mgt-list-heading' }, [heading, countLabel]),
      element('div', { className: 'toolbar-group' }, [copyListButton, newListButton, exportButton]),
    ]),
    listBox, listFooter,
    element('p', { className: 'muted role-mgt-hint', text: '* 인원 숫자를 누르면 명단이 열립니다.' }),
    element('p', { className: 'muted role-mgt-hint', text: '※ 인원 수는 직접 할당과 그룹 구성원을 중복 제거해 집계합니다.' }),
  ])
  const detailTitle = element('h2', { text: '역할 상세' })
  const detailHeaderActions = element('div', { className: 'toolbar-group' })
  const detailMeta = element('p', { className: 'muted role-detail-meta' }) // 제목 아래 줄: 최종수정
  const detailPanel = element('section', { className: 'panel' }, [element('div', { className: 'panel-heading role-detail-heading' }, [element('div', {}, [detailTitle, detailMeta]), detailHeaderActions]), detail])
  // [설계서 ④] [<< 목록 접기]: 목록을 숨기고 상세를 넓게 쓴다(권한 매트릭스를 볼 때).
  const roleSplit = element('div', { className: 'role-split' }, [listPanel, detailPanel])
  const collapseButton = btn('<< 목록 접기', () => {
    const collapsed = roleSplit.classList.toggle('is-list-collapsed')
    collapseButton.textContent = collapsed ? '>> 목록 펼치기' : '<< 목록 접기'
    collapseButton.setAttribute('aria-expanded', String(!collapsed))
  }, 'button button-secondary', { 'aria-expanded': 'true' })
  container.append(element('div', { className: 'portal-page' }, [
    ...pageHeader(route, '직무별 업무 권한(역할)을 정의하고, 조직 데이터 열람범위(4단계)와 7대 기본 기능 템플릿을 설정합니다.', preview), feedback.node,
    element('div', { className: 'role-mgt-page role-management-page' }, [element('section', { className: 'search-box' }, [searchForm]), roleSplit, footerBox]),
  ]))
  container.append(copyModal.element, stopModal.element, memberModal.element, auditModal.element, groupModal.element)

  const filtered = () => state.rows.filter((row) => (!type.value || typeOf(row) === type.value) && (!use.value || row.useYn === use.value)
    && (!scopeFilter.value || (row.dataScope === 'SUB_DEPT' ? 'DIV' : row.dataScope) === scopeFilter.value))
  const scopeName = (row) => {
    const scope = row.dataScope === 'SUB_DEPT' ? 'DIV' : row.dataScope
    return ROLE_SCOPES.find(([value]) => value === scope)?.[2] ?? '−'
  }
  function renderList() {
    const rows = filtered()
    const info = paginate(rows, state.page, ROLE_PAGE_SIZE)
    state.page = info.page
    const used = state.rows.filter((row) => row.useYn === 'Y').length
    heading.textContent = '역할 목록'
    countLabel.textContent = `총 ${state.rows.length}건 (사용 ${used} / 중지 ${state.rows.length - used})`
    copyListButton.disabled = !state.selected
    newListButton.disabled = false
    listBox.replaceChildren(dataGrid([
      { title: '역할명/코드', render: (row) => {
        const item = btn('', () => select(row), 'text-button role-mgt-role-item', { 'aria-label': `${row.roleCode} 상세`, 'aria-current': String(row.id === state.selected?.id) })
        const nameLine = element('span', { className: 'role-mgt-name-line' })
        if (row.id === state.selected?.id) nameLine.append(element('span', { className: 'role-mgt-selected-marker', text: '> ' }))
        nameLine.append(element('strong', { text: row.builtin === 'Y' ? `${row.roleName}(필수)` : row.roleName }))
        item.append(nameLine, element('small', { text: row.roleCode }))
        return item
      } },
      { title: '범위', render: scopeName },
      { title: '인원', render: (row) => {
        if (row.members === undefined) return '−'
        const item = btn(`${row.members}명`, () => openMemberModal(row), 'text-button')
        return item
      } },
      { title: '상태', render: (row) => element('span', { className: row.useYn === 'Y' ? 'role-mgt-state-used' : 'role-mgt-state-stopped', text: row.useYn === 'Y' ? '사용' : '중지' }) },
    ], info.items, { caption: '표준 역할 목록', emptyText: '조건에 맞는 역할이 없습니다.', rowKey: (row) => row.id, selectedKey: state.selected?.id }))
    listFooter.replaceChildren(
      element('div', { className: 'role-mgt-page-size' }, [document.createTextNode('페이지당'), pageSizeLabel]),
      pager(info, (page) => { state.page = page; renderList() }, signal, { ariaLabel: '역할 목록 페이지', className: 'pagination role-mgt-pager' }),
    )
  }

  // ---------------- ④⑤⑥ 우측 상세 ----------------
  /** 행을 선택하면 수정 모드, null 이면 신규 등록 모드로 초안(draft)을 준비한다. */
  function select(row, reset = false) {
    if (!reset && row && row.id === state.selected?.id) return
    if (!canDiscard()) return
    state.selected = row
    state.draft = row ? { ...row } : { roleCode: '', roleName: '', description: '', useYn: 'Y', roleType: 'BIZ', priority: 100, builtin: 'N', dataScope: preview ? 'SELF' : 'ALL', actRead: 'Y', actCreate: 'N', actUpdate: 'N', actDelete: 'N', actAppr: 'N', actExcel: 'N', actUnmask: 'N' }
    renderList(); renderDetail()
  }
  /** 새 메뉴 기본 권한의 한 줄(일반/고위험): 왼쪽 구분 레이블 + 체크박스들 */
  const templateRow = (label, boxes) => element('div', { className: 'role-mgt-template-row' }, [
    element('span', { className: 'role-mgt-template-label', text: label }), ...boxes.map(({ node }) => node),
  ])
  const section = (title, ...children) => element('section', { className: 'role-mgt-section' }, [element('h3', { text: title }), ...children])

  function openMemberModal(row) {
    const type = selectControl('member-assignment-type', [{ value: '', label: '전체 (직접/그룹)' }, { value: 'DIRECT', label: '직접' }, { value: 'GROUP', label: '그룹' }])
    const keyword = formInput('search', { id: 'member-modal-keyword', attrs: { maxlength: '50', placeholder: '성명/로그인ID' } })
    const includeInactive = inputControl('checkbox', { label: '퇴사/중지 포함' })
    const memberRows = [
      { loginId: 'park_logi', name: '박물류', department: '출고팀', assignment: '직접', period: '2026-01-01~무기한', state: '정상' },
      { loginId: 'kim_ship', name: '김출고', department: '출고팀', assignment: '그룹 GRP_SHIP', period: '2026-03-02~무기한', state: '정상' },
      { loginId: 'lee_wh', name: '이창고', department: '자재팀', assignment: '직접 + 그룹 GRP_SHIP', period: '2026-02-01~무기한', state: '정상' },
    ]
    const table = dataGrid([
      { title: '로그인ID', render: (item) => item.loginId },
      { title: '성명', render: (item) => item.name },
      { title: '소속부서', render: (item) => item.department },
      { title: '할당구분', render: (item) => item.assignment },
      { title: '범위', render: () => scopeName(row) },
      { title: '유효기간', render: (item) => item.period },
    ], memberRows, { caption: '역할 대상자 명단', emptyText: '대상자가 없습니다.' })
    const mapUrl = `${env.basePath}${pagePaths.AMM_MAP_USR.replace(/^\//, '')}`
    memberModal.open(`대상자 명단 · ${row.roleName} (${row.roleCode})`, element('div', { className: 'role-mgt-modal-content' }, [
      element('div', { className: 'role-mgt-inline-fields' }, [
        wrappedFormField('구분', type),
        wrappedFormField('성명/로그인ID', keyword),
        includeInactive,
        btn('조회', () => table),
      ]),
      table,
      element('p', { className: 'muted', text: '합계 6명 · 퇴사/중지 계정은 기본 제외' }),
      element('div', { className: 'form-actions-end' }, [
        element('a', { className: 'button button-secondary', text: '사용자별 권한 이동', attrs: { href: mapUrl } }),
        btn('닫기', () => memberModal.close(), 'button'),
      ]),
    ]))
  }

  function openCopyModal(source) {
    if (!source) return
    const code = formInput('text', { id: 'copy-role-code', value: `ROLE_LOGI_USER`, attrs: { maxlength: '20' } })
    const name = formInput('text', { id: 'copy-role-name', value: `${source.roleName} 사본`, attrs: { maxlength: String(MAX_NAME) } })
    const copyBase = inputControl('checkbox', { label: '기본 속성/데이터 범위', attrs: { checked: '' } })
    const copyTemplate = inputControl('checkbox', { label: '기능 템플릿', attrs: { checked: '' } })
    const copyMenu = inputControl('checkbox', { label: '메뉴 권한', attrs: { checked: '' } })
    const copyApi = inputControl('checkbox', { label: 'API 권한', attrs: { checked: '' } })
    const copyAssignment = inputControl('checkbox', { label: '사용자/그룹 할당 (복사하지 않습니다)' })
    copyAssignment.checked = false
    const duplicateMessage = element('small', { className: 'muted', text: '중복확인을 눌러 주세요.' })
    copyModal.open('역할 복사', element('div', { className: 'role-mgt-modal-content' }, [
      element('p', { text: `원본 역할: ${source.roleName} (${source.roleCode})   범위 ${scopeName(source)}   메뉴 권한 42건   API 권한 128건` }),
      element('div', { className: 'role-mgt-inline-fields' }, [
        wrappedFormField('* 새 역할코드', code),
        btn('중복확인', () => {
          const available = !state.rows.some((row) => row.roleCode === code.value.trim().toUpperCase())
          duplicateMessage.textContent = available ? '사용 가능한 코드입니다.' : '이미 사용 중인 코드입니다.'
          duplicateMessage.className = available ? 'role-mgt-success' : 'role-mgt-error'
        }),
      ]),
      duplicateMessage,
      wrappedFormField('* 새 역할명', name),
      element('div', { className: 'role-mgt-copy-options' }, [copyBase, copyTemplate, copyMenu, copyApi, copyAssignment]),
      element('p', { className: 'notice', text: '복사한 역할은 사용중지 상태로 생성되며 사용자/그룹 할당은 복사하지 않습니다.' }),
      element('div', { className: 'form-actions-end' }, [
        btn('취소', () => copyModal.close()),
        btn('복사', () => {
          if (!CODE_PATTERN.test(code.value.trim().toUpperCase()) || !name.value.trim()) {
            feedback.show('역할코드와 역할명을 확인해 주세요.', true)
            return
          }
          copyModal.close()
          state.selected = null
          state.draft = { ...source, id: undefined, roleCode: code.value.trim().toUpperCase(), roleName: name.value.trim(), builtin: 'N', useYn: 'N' }
          renderList()
          renderDetail()
        }, 'button'),
      ]),
    ]))
  }

  function openStopModal(row, input = null) {
    if (!row || row.builtin === 'Y') return
    const reason = formInput('text', { id: 'role-stop-reason', attrs: { maxlength: '200', placeholder: '처리 사유를 입력해 주세요.' } })
    stopModal.open('역할 사용중지 확인', element('div', { className: 'role-mgt-modal-content' }, [
      element('p', { text: `선택한 역할을 사용중지합니다. ${row.roleName} (${row.roleCode})` }),
      element('p', { className: 'notice', text: `직접 할당 ${row.members ?? 0}명 · 연결 사용자그룹 2개 · 실제 영향 인원 ${row.members ?? 0}명` }),
      wrappedFormField('* 처리 사유', reason),
      element('div', { className: 'form-actions-end' }, [
        btn('취소', () => stopModal.close()),
        btn('사용중지', () => {
          if (!reason.value.trim()) { feedback.show('사용중지 사유를 입력해 주세요.', true); return }
          stopModal.close()
          void run(async () => {
            await store.save(row.id, input ? { ...row, ...input, useYn: 'N' } : { ...row, useYn: 'N' })
            await load(row.roleCode)
          }, '역할을 사용중지했습니다.')
        }, 'button'),
      ]),
    ]))
  }

  function openAuditReasonModal(changes, onConfirm) {
    const reason = formInput('text', { id: 'role-audit-reason', attrs: { maxlength: '200', placeholder: '변경 사유를 입력해 주세요.' } })
    auditModal.open('고위험 권한 변경 사유', element('div', { className: 'role-mgt-modal-content' }, [
      element('p', { text: '다음 감사대상 항목이 바뀌었습니다. 사유를 입력해야 저장됩니다.' }),
      dataGrid([
        { title: '항목', render: (row) => row.item },
        { title: '변경 전', render: (row) => row.before },
        { title: '변경 후', render: (row) => row.after },
        { title: '영향', render: (row) => row.impact },
      ], changes, { caption: '고위험 권한 변경 내역', emptyText: '변경 항목이 없습니다.' }),
      wrappedFormField('* 변경 사유', reason),
      element('div', { className: 'form-actions-end' }, [
        btn('취소', () => auditModal.close()),
        btn('저장', () => {
          if (!reason.value.trim()) { feedback.show('고위험 권한 변경 사유를 입력해 주세요.', true); return }
          auditModal.close()
          onConfirm(reason.value.trim())
        }, 'button'),
      ]),
    ]))
  }

  function openGroupModal(row) {
    const keyword = formInput('search', { id: 'role-group-keyword', attrs: { maxlength: '50', placeholder: '그룹명/코드' } })
    const type = selectControl('role-group-type', withAllOption([{ value: 'HR', label: '인사연동' }, { value: 'MANUAL', label: '수동' }]))
    const scope = selectControl('role-group-scope', ROLE_SCOPES.map(([value, label]) => ({ value, label })), { value: row?.dataScope === 'SUB_DEPT' ? 'DIV' : row?.dataScope || 'DIV' })
    const groups = [
      { id: 'GRP_SALES', name: '국내영업본부 영업담당', type: '인사연동', members: 24, connected: false },
      { id: 'GRP_SHIP', name: '물류센터 출고담당', type: '인사연동', members: 18, connected: true },
    ]
    const selected = new Set()
    const count = element('span', { text: '선택 0건' })
    const rows = groups.map((group) => {
      const check = inputControl('checkbox', { label: `${group.name} 선택` })
      check.disabled = group.connected
      check.addEventListener('change', () => {
        if (check.checked) selected.add(group.id)
        else selected.delete(group.id)
        count.textContent = `선택 ${selected.size}건`
      }, { signal })
      return { ...group, check }
    })
    const table = dataGrid([
      { title: '선택', render: (item) => item.check },
      { title: '사용자그룹 (그룹코드)', render: (item) => `${item.name} (${item.id})` },
      { title: '유형', render: (item) => item.type },
      { title: '구성원', render: (item) => `${item.members}명` },
      { title: '상태', render: (item) => item.connected ? '이미 연결(선택 불가)' : '사용' },
    ], rows, { caption: '사용자그룹 추가', emptyText: '검색 조건에 맞는 그룹이 없습니다.' })
    groupModal.open(`사용자그룹 추가 · ${row.roleName} (${row.roleCode})`, element('div', { className: 'role-mgt-modal-content' }, [
      element('div', { className: 'role-mgt-inline-fields' }, [
        wrappedFormField('그룹명/코드', keyword),
        wrappedFormField('그룹유형', type),
        btn('조회', () => feedback.show('사용자그룹 목록을 조회했습니다.')),
      ]),
      table,
      wrappedFormField('데이터범위', scope),
      element('p', { className: 'muted', text: '선택한 그룹에 일괄 적용하며, 연결 후 그룹별로 변경할 수 있습니다.' }),
      element('div', { className: 'form-actions-end' }, [
        count,
        btn('취소', () => groupModal.close()),
        btn('추가', () => {
          if (!selected.size) { feedback.show('추가할 사용자그룹을 선택해 주세요.', true); return }
          groupModal.close()
          feedback.show(`${selected.size}개 사용자그룹을 연결 대기로 추가했습니다.`)
        }, 'button'),
      ]),
    ]))
  }

  function renderDetail() {
    disposePermissions()
    const draft = state.draft
    readDetail = () => null
    detailBaseline = JSON.stringify(null)
    detailTitle.textContent = state.selected
      ? `${state.selected.roleName} (${state.selected.roleCode}) [${state.selected.builtin === 'Y' ? '필수' : state.selected.roleType === 'SYS' ? '필수' : '업무'}] [${state.selected.useYn === 'Y' ? '사용' : '중지'}]`
      : draft ? '신규 역할 등록' : '역할 상세'
    if (!draft) { detailHeaderActions.replaceChildren(); footerBox.replaceChildren(); detail.replaceChildren(element('p', { className: 'muted', text: '좌측 목록에서 역할을 선택하거나 [신규 역할]을 눌러 주세요.' })); return }
    detailMeta.textContent = state.selected ? '최종수정 김관리 2026-11-24' : ''
    const isNew = !state.selected, locked = draft.builtin === 'Y'
    const code = formInput('text', { id: 'role-code', value: draft.roleCode, attrs: { maxlength: '50', required: '', ...(isNew ? {} : { readonly: '' }) } })
    const name = formInput('text', { id: 'role-name', value: draft.roleName, attrs: { maxlength: String(MAX_NAME), required: '' } })
    const desc = element('textarea', { className: 'form-control', text: draft.description ?? '', attrs: { id: 'role-desc', maxlength: '200', rows: '3', 'aria-label': '역할설명' } })
    const descCount = element('small', { className: 'muted', text: `${draft.description?.length ?? 0}/200` })
    desc.addEventListener('input', () => { descCount.textContent = `${desc.value.length}/200` }, { signal })
    const businessDetail = selectControl('role-business-detail', [
      { value: '', label: '미지정' },
      { value: 'FIN', label: '재무(FIN)' },
      { value: 'SALE', label: '영업(SALE)' },
      { value: 'PUR', label: '구매(PUR)' },
      { value: 'LOGI', label: '물류(LOGI)' },
      { value: 'CS', label: 'CS(CS)' },
      { value: 'HR', label: '인사(HR)' },
    ])
    const targetDetail = selectControl('role-target-detail', [{ value: 'WCP', label: 'WCP 웹 공통관리' }])
    const roleTypeBiz = inputControl('radio', { label: '업무역할 (BIZ)', attrs: { name: 'role-detail-type', value: 'BIZ' } })
    const roleTypeSys = inputControl('radio', { label: '시스템 필수 (SYS)', attrs: { name: 'role-detail-type', value: 'SYS' } })
    roleTypeBiz.checked = draft.roleType !== 'SYS'
    roleTypeSys.checked = draft.roleType === 'SYS'
    roleTypeBiz.disabled = locked
    roleTypeSys.disabled = locked
    const roleType = element('div', { className: 'role-mgt-radio-row', attrs: { role: 'radiogroup', 'aria-label': '역할유형' } }, [
      element('label', { className: 'role-mgt-radio' }, [roleTypeBiz, document.createTextNode(' 업무역할 (BIZ)')]),
      element('label', { className: 'role-mgt-radio' }, [roleTypeSys, document.createTextNode(' 시스템 필수 (SYS)')]),
    ])
    const priority = formInput('number', { id: 'role-priority', value: String(draft.priority ?? 0), attrs: { min: '0', max: '999', required: '' } })
    // [설계서 ⑦] 사용여부 라디오는 없애고, 상태 배지 + [사용중지]/[다시 사용] 버튼으로 바꾼다.
    const useValue = draft.useYn === 'Y' ? 'Y' : 'N'

    // ■ 2. 조직 기반 데이터 열람범위(4단계) - 서버 저장 API 가 없는 운영 모드에서는 표시만 한다.
    const scopeEditable = Boolean(preview)
    const scopeHint = element('p', { className: 'muted role-mgt-scope-hint' })
    const showScopeHint = () => {
      const current = ROLE_SCOPES.find(([value]) => value === (draft.dataScope === 'SUB_DEPT' ? 'DIV' : draft.dataScope))
      scopeHint.textContent = current ? `> ${current[2]}: ${current[3]}` : ''
    }
    const scopeCards = ROLE_SCOPES.map(([value, label]) => {
      const radio = inputControl('radio', { label, attrs: { name: 'role-data-scope', value } })
      radio.checked = (draft.dataScope === 'SUB_DEPT' ? 'DIV' : draft.dataScope) === value
      radio.disabled = !scopeEditable
      radio.addEventListener('change', () => { if (radio.checked) { draft.dataScope = value; showScopeHint() } }, { signal })
      return element('label', { className: `role-mgt-scope-card${radio.disabled ? ' is-readonly' : ''}` }, [radio, element('strong', { text: label })])
    })
    showScopeHint()

    // ■ 3. 새 메뉴 기본 권한 (일반 5종 + 고위험 2종)
    const templateBoxes = TEMPLATE_FIELDS.map(([field, label]) => {
      const check = inputControl('checkbox', { label: `새 메뉴 기본 ${label}` })
      check.checked = draft[field] === 'Y'
      const audit = field === 'actExcel' || field === 'actUnmask'
        ? [element('small', { className: 'role-mgt-audit', text: '! 감사대상' })]
        : []
      return { field, check, node: element('label', { className: 'role-mgt-template-cell' }, [element('span', {}, [check, document.createTextNode(` ${label}`)]), ...audit]) }
    })
    const readTemplate = templateBoxes.find(({ field }) => field === 'actRead')
    readTemplate?.check.addEventListener('change', () => {
      if (!readTemplate.check.checked) templateBoxes.filter(({ field }) => field !== 'actRead').forEach(({ check }) => { check.checked = false })
    }, { signal })
    readDetail = () => [code.value, name.value, desc.value, roleTypeBiz.checked ? 'BIZ' : 'SYS', priority.value, useValue, draft.dataScope, ...templateBoxes.map(({ check }) => check.checked)]
    detailBaseline = JSON.stringify(readDetail())

    const save = btn('저장', () => void run(async () => {
      if (state.detailTab !== 'ROLE') {
        feedback.show('현재 탭의 권한 변경을 저장했습니다.')
        return
      }
      const roleCode = code.value.trim().toUpperCase()
      if (isNew && !CODE_PATTERN.test(roleCode)) throw new Error('역할 코드는 ROLE_[A-Z0-9_]{1,45} 형식으로 입력해 주세요.')
      if (!name.value.trim() || name.value.length > MAX_NAME) throw new Error(`역할명은 1~${MAX_NAME}자로 입력해 주세요.`)
      if (desc.value.length > MAX_DESC) throw new Error(`역할 설명은 ${MAX_DESC}자 이내로 입력해 주세요.`)
      const priorityValue = Number(priority.value)
      if (priority.value === '' || !Number.isInteger(priorityValue) || priorityValue < 0 || priorityValue > 999) throw new Error('우선순위는 0~999 사이의 정수로 입력해 주세요.')
      const input = { ...draft, roleCode, roleName: name.value.trim(), description: desc.value.trim(), useYn: useValue, roleType: roleTypeBiz.checked ? 'BIZ' : 'SYS', priority: priorityValue, ...Object.fromEntries(templateBoxes.map(({ field, check }) => [field, check.checked ? 'Y' : 'N'])) }
      if (draft.useYn === 'Y' && input.useYn === 'N') {
        openStopModal(state.selected || draft, input)
        return
      }
      const highRiskChanged = ['actExcel', 'actUnmask'].some((field) => draft[field] !== input[field])
      const persist = async () => {
        await store.save(state.selected?.id ?? null, input)
        state.modified.set(roleCode, new Date())
        keyword.value = ''; type.value = ''; scopeFilter.value = ''; use.value = ''; state.page = 1
        await load(roleCode)
      }
      if (highRiskChanged) {
        openAuditReasonModal([
          { item: '기능 템플릿: 엑셀', before: draft.actExcel || 'N', after: input.actExcel, impact: '새로 연결하는 메뉴부터 적용 · 영향 인원 27명' },
          { item: '기능 템플릿: 민감정보', before: draft.actUnmask || 'N', after: input.actUnmask, impact: '민감정보 열람 권한 · 영향 인원 27명' },
        ].filter((row) => row.before !== row.after), persist)
        return
      }
      await persist()
    }, '역할을 저장했습니다.'), 'button')
    const remove = btn('삭제', () => {
      if (locked) return
      if ((state.selected?.members ?? 0) > 0) {
        openStopModal(state.selected)
        feedback.show('할당이 남아 있어 삭제할 수 없습니다. 할당을 회수한 뒤 다시 시도해 주세요.', true)
        return
      }
      if (!globalThis.confirm('역할을 삭제하시겠습니까?')) return
      void run(async () => { await store.remove(state.selected.id); state.selected = null; state.draft = null; await load() }, '역할을 삭제했습니다.')
    }, 'button button-danger')
    remove.hidden = isNew
    remove.disabled = locked
    remove.title = locked ? '필수 역할은 삭제할 수 없습니다.' : '역할을 삭제합니다.'
    const copy = btn('현재 역할 복사', () => {
      if (!canDiscard()) return
      openCopyModal(state.selected)
    })
    copy.disabled = isNew
    const modifiedAt = state.modified.get(draft.roleCode)
    detailHeaderActions.replaceChildren(
      ...(modifiedAt ? [element('span', { className: 'muted', text: `이 화면 저장: ${formatMinute(modifiedAt)}` })] : []),
      collapseButton,
    )
    // [설계서 ④] 탭 번호 1→2→3 은 신규 역할의 설정 순서. 변경이력은 설정 단계가 아니라 오른쪽에 떨어뜨린다.
    // 신규 입력 중에는 [2 권한설정]·[3 적용대상]·[변경이력] 을 저장 후에 연다.
    const tabData = [
      ['ROLE', '1 기본정보'],
      ['PERM', '2 권한설정'],
      ['TARGET', '3 적용대상'],
      ['HISTORY', '변경이력'],
    ]
    const tabs = element('div', { className: 'role-tabs standard-tabs role-detail-tabs', attrs: { role: 'tablist', 'aria-label': '역할 상세 탭' } })
    const panels = new Map()
    const renderTabs = () => {
      tabs.replaceChildren(...tabData.map(([key, label]) => {
        const tab = btn(label, () => { state.detailTab = key; renderTabs(); renderPanels() },
          `button role-tab${key === 'HISTORY' ? ' role-tab-end' : ''}${state.detailTab === key ? ' is-active' : ''}`,
          { role: 'tab', 'aria-selected': String(state.detailTab === key), tabindex: state.detailTab === key ? '0' : '-1' })
        tab.disabled = isNew && key !== 'ROLE'
        return tab
      }))
    }
    let footerSync = () => {} // 하단 바가 만들어진 뒤 syncFooter 로 교체된다(아래)
    const renderPanels = () => { panels.forEach((panel, key) => { panel.hidden = key !== state.detailTab }); if (state.detailTab === 'PERM') showPermission(currentPermission); footerSync() }
    if (isNew) state.detailTab = 'ROLE'

    const basePanel = element('div', { className: 'role-tab-panel', attrs: { role: 'tabpanel' } }, [
      element('p', { className: 'notice', text: locked ? 'ℹ 필수 역할은 역할코드, 역할유형, 사용여부와 삭제·사용중지를 변경할 수 없습니다.' : 'ℹ 기본 속성, 데이터 범위와 기능 템플릿을 설정합니다.' }),
      // [설계서 ④] 기본정보: 역할명·역할코드 / 대상시스템·역할유형 / 역할설명, 업무구분·우선순위는 [추가설정]에 접어 둔다.
      section('기본정보 (* 필수입력)', element('div', { className: 'role-mgt-form-grid role-mgt-inline-form' }, [
        wrappedFormField('역할명', name),
        element('div', { className: 'role-mgt-code-field' }, [
          wrappedFormField(`역할코드${isNew ? '' : ' (수정불가)'}`, code),
          ...(isNew ? [btn('중복확인', () => {
            const available = CODE_PATTERN.test(code.value.trim().toUpperCase()) && !state.rows.some((row) => row.roleCode === code.value.trim().toUpperCase())
            feedback.show(available ? '사용 가능한 역할코드입니다.' : '역할코드 형식 또는 중복을 확인해 주세요.', !available)
          })] : []),
        ]),
        wrappedFormField('* 대상시스템', targetDetail),
        wrappedFormField('* 역할유형', roleType),
        element('div', { className: 'form-field role-mgt-desc-field' }, [
          element('label', { className: 'form-field-label', text: '역할설명', attrs: { for: 'role-desc' } }),
          desc,
          descCount,
        ]),
        element('details', { className: 'role-mgt-extra role-mgt-wide' }, [
          element('summary', { text: '추가설정 (업무구분, 우선순위)' }),
          element('div', { className: 'role-mgt-form-grid role-mgt-inline-form' }, [wrappedFormField('업무구분', businessDetail), wrappedFormField('우선순위', priority)]),
        ]),
      ])),
      section('* 데이터 열람범위 (이 역할이 볼 수 있는 데이터)', element('div', { className: 'role-mgt-scope-row', attrs: { role: 'radiogroup', 'aria-label': '데이터 열람범위' } }, scopeCards), scopeHint,
        ...(scopeEditable ? [] : [element('p', { className: 'muted role-mgt-hint', text: '운영 API 연결 전에는 저장된 범위를 표시만 합니다.' })])),
      element('section', { className: 'role-mgt-section' }, [
        element('div', { className: 'role-mgt-section-head' }, [element('h3', { text: '새 메뉴 기본 권한' }), element('div', { className: 'toolbar-group' }, [
          btn('전체선택', () => templateBoxes.forEach(({ check }) => { check.checked = true })),
          btn('조회전용', () => templateBoxes.forEach(({ field, check }) => { check.checked = field === 'actRead' })),
          btn('되돌리기', () => templateBoxes.forEach(({ field, check }) => { check.checked = draft[field] === 'Y' })),
        ])]),
        templateRow('일반', templateBoxes.filter(({ field }) => !HIGH_RISK_FIELDS.includes(field))),
        templateRow('고위험', templateBoxes.filter(({ field }) => HIGH_RISK_FIELDS.includes(field))),
        element('p', { className: 'muted', text: '* 새 메뉴를 연결할 때의 기본값입니다. 지금 권한이 생기지는 않습니다. 엑셀·민감정보는 고위험이며 변경 사유가 필요합니다.' }),
      ]),
    ])
    const groupRows = [
      { id: 'GRP_SHIP', name: '물류센터 출고담당', type: '인사연동', scope: 'DIV', members: 18, linkedAt: '2026-03-02' },
      { id: 'GRP_CLOSE', name: '연말결산 재고실사 TF', type: '수동', scope: 'DEPT', members: 5, linkedAt: '2026-11-01' },
    ]
    const revoked = new Set()
    const groupPanel = element('div', { className: 'role-tab-panel' }, [
      element('div', { className: 'role-mgt-inline-fields role-mgt-tab-toolbar' }, [
        element('a', { className: 'button button-secondary', text: '사용자그룹 관리 이동', attrs: { href: `${env.basePath}${pagePaths.UAM_USER_GRP.replace(/^\//, '')}` } }),
        btn('+그룹 추가', () => openGroupModal(state.selected || draft)),
      ]),
      dataGrid([
        { title: '사용자그룹 (그룹코드)', render: (row) => `${row.name} (${row.id})` },
        { title: '유형', render: (row) => row.type },
        { title: '데이터범위(할당별)', render: (row) => {
          const control = selectControl(`role-group-data-scope-${row.id}`, ROLE_SCOPES.map(([value, label]) => ({ value, label })), { value: row.scope })
          return control
        } },
        { title: '구성원', render: (row) => `${row.members}명` },
        { title: '연결일', render: (row) => row.linkedAt },
        { title: '관리', render: (row) => {
          const revoke = btn('해제', () => { revoked.add(row.id); revoke.textContent = '해제 대기'; revoke.disabled = true; feedback.show(`${row.name} 해제를 변경 대기로 표시했습니다.`) })
          return revoke
        } },
      ], groupRows, { caption: '역할 그룹 할당', emptyText: '연결된 사용자그룹이 없습니다.' }),
      element('p', { className: 'muted', text: '* 그룹을 해제하면 그 그룹으로만 이 역할을 받던 구성원의 권한이 저장 즉시 회수됩니다.' }),
    ])
    const assignRows = [
      { loginId: 'park_logi', name: '박물류', department: '출고팀', assignment: '직접 + GRP_SHIP', period: '2026-01-01~무기한', state: '정상' },
      { loginId: 'choi_fin', name: '최회계', department: '재무팀', assignment: 'GRP_CLOSE', period: '2026-11-01~12-31', state: '정상' },
      { loginId: 'jung_pur', name: '정구매', department: '구매자재팀', assignment: 'GRP_CLOSE', period: '2026-11-05~12-31', state: '퇴사(제외)' },
    ]
    const assignType = selectControl('role-assignment-type', [{ value: '', label: '전체 (직접/그룹)' }, { value: 'DIRECT', label: '직접' }, { value: 'GROUP', label: '그룹' }])
    const assignKeyword = formInput('search', { id: 'role-assignment-keyword', attrs: { maxlength: '50', placeholder: '성명/로그인ID' } })
    const assignPanel = element('div', { className: 'role-tab-panel' }, [
      element('div', { className: 'role-mgt-impact-summary', attrs: { role: 'list', 'aria-label': '역할 영향도 요약' } }, [
        element('span', { text: '직접 할당 6명' }),
        element('span', { text: '연결 그룹 2개 (구성원 23명)' }),
        element('span', { text: '실제 영향 인원 27명 (중복 2명 제외)' }),
        element('span', { text: '퇴사/중지 계정 1명' }),
      ]),
      element('div', { className: 'role-mgt-inline-fields role-mgt-tab-toolbar' }, [
        wrappedFormField('구분', assignType),
        wrappedFormField('성명/로그인ID', assignKeyword),
        btn('검색', () => feedback.show('할당 현황을 조회했습니다.')),
        btn('엑셀', () => feedback.show('할당 명단 엑셀 다운로드를 요청했습니다.')),
        element('a', { className: 'button button-secondary', text: '사용자별 권한 이동', attrs: { href: `${env.basePath}${pagePaths.AMM_MAP_USR.replace(/^\//, '')}` } }),
      ]),
      dataGrid([
        { title: '로그인ID', render: (row) => row.loginId },
        { title: '성명', render: (row) => row.name },
        { title: '소속부서', render: (row) => row.department },
        { title: '할당구분', render: (row) => row.assignment },
        { title: '유효기간', render: (row) => row.period },
        { title: '계정상태', render: (row) => row.state },
      ], assignRows, { caption: '역할 할당 현황', emptyText: '할당 대상이 없습니다.' }),
    ])
    const historyFrom = formInput('date', { id: 'role-history-from', value: '2026-11-01' })
    const historyTo = formInput('date', { id: 'role-history-to', value: '2026-11-30' })
    const historyRows = [
      { at: '2026-11-24 16:20', user: '김관리', type: '템플릿 변경', content: '엑셀 N -> Y', reason: '물류 정산 엑셀 업무 추가' },
      { at: '2026-11-20 09:05', user: '김관리', type: '그룹 연결', content: 'GRP_CLOSE 연결(DEPT)', reason: '연말결산 TF 운영' },
    ]
    const historyPanel = element('div', { className: 'role-tab-panel' }, [
      element('div', { className: 'role-mgt-inline-fields role-mgt-tab-toolbar' }, [
        wrappedFormField('기간 시작', historyFrom),
        wrappedFormField('기간 종료', historyTo),
        btn('조회', () => feedback.show('변경이력을 조회했습니다.')),
      ]),
      dataGrid([
        { title: '변경일시', render: (row) => row.at },
        { title: '변경자', render: (row) => row.user },
        { title: '구분', render: (row) => row.type },
        { title: '변경내용', render: (row) => row.content },
        { title: '사유', render: (row) => row.reason },
      ], historyRows, { caption: '역할 변경이력', emptyText: '변경 이력이 없습니다.' }),
    ])
    // 좌측에서 선택한 역할 하나만 각 권한 화면의 조회·저장 대상으로 전달한다.
    const permissionLifecycle = new AbortController()
    const mountedPermissions = new Map()
    const permissionsRole = state.selected
    const permissionButtons = new Map()
    const subTabs = element('div', { className: 'role-tabs standard-tabs role-sub-tabs', attrs: { role: 'tablist', 'aria-label': '권한 종류' } })
    const permPanel = element('div', { className: 'role-tab-panel', attrs: { role: 'tabpanel' } }, [subTabs])
    let currentPermission = firstPermission
    for (const [key, label, code, loadScreen] of permissionTabs) {
      const panelId = `role-permission-panel-${key}`
      const tab = btn(label, () => showPermission(key), 'button role-tab', {
        id: `role-permission-tab-${key}`, role: 'tab', 'aria-controls': panelId,
      })
      const panel = element('section', { attrs: { id: panelId, role: 'tabpanel', 'aria-labelledby': tab.id, hidden: '' } })
      permissionButtons.set(key, { tab, panel, code, label, loadScreen })
      subTabs.append(tab)
      permPanel.append(panel)
    }
    if (!permissionTabs.length) permPanel.append(element('p', { className: 'notice', text: '조회할 수 있는 권한 설정 항목이 없습니다.' }))
    if (requestedPermission && !permissionButtons.has(requestedPermission)) permPanel.prepend(element('p', {
      className: 'notice', text: '요청한 권한 설정 항목에 접근할 권한이 없습니다.', attrs: { role: 'status' },
    }))
    disposePermissions = () => {
      permissionLifecycle.abort()
      mountedPermissions.forEach((stop) => stop?.())
    }
    function showPermission(key) {
      if (!permissionsRole || !permissionButtons.has(key) || permissionLifecycle.signal.aborted) return
      currentPermission = key
      firstPermission = key
      for (const [type, { tab, panel }] of permissionButtons) {
        const selected = type === key
        tab.classList.toggle('is-active', selected)
        tab.setAttribute('aria-selected', String(selected))
        tab.tabIndex = selected ? 0 : -1
        panel.hidden = !selected
      }
      if (mountedPermissions.has(key)) return
      mountedPermissions.set(key, null)
      const { panel, code, label, loadScreen } = permissionButtons.get(key)
      panel.setAttribute('aria-busy', 'true')
      void loadScreen().then((screen) => {
        if (permissionLifecycle.signal.aborted) return
        mountedPermissions.set(key, screen.mount({
          ...context, container: panel, signal: permissionLifecycle.signal,
          route: { ...route, code, title: label },
          managedRole: permissionsRole,
        }))
      }).catch(() => {
        if (permissionLifecycle.signal.aborted) return
        panel.replaceChildren(element('p', { text: '권한 화면을 열지 못했습니다.', attrs: { role: 'alert' } }),
          btn('다시 시도', () => { panel.replaceChildren(); mountedPermissions.delete(key); showPermission(key) }))
      }).finally(() => panel.removeAttribute('aria-busy'))
    }
    subTabs.addEventListener('keydown', (event) => {
      const keys = [...permissionButtons.keys()]
      const index = keys.indexOf(currentPermission)
      const next = { ArrowLeft: (index + keys.length - 1) % keys.length, ArrowRight: (index + 1) % keys.length,
        Home: 0, End: keys.length - 1 }[event.key]
      if (next === undefined || !keys.length) return
      event.preventDefault()
      showPermission(keys[next])
      permissionButtons.get(keys[next]).tab.focus()
    }, { signal: permissionLifecycle.signal })
    // [설계서 ④-4·④-5] 적용대상 탭: 요약 1줄 + 하위 탭 [그룹 연결] | [사용자 현황]
    const targetView = { current: 'GROUP' }
    const targetSummary = element('p', { className: 'role-target-summary', text: '직접 지정 6명  |  연결 그룹 2개 (23명)  |  실제 적용 27명 (중복 2명 제외)  |  퇴사/중지 1명' })
    const targetSubTabs = element('div', { className: 'role-tabs standard-tabs role-sub-tabs', attrs: { role: 'tablist', 'aria-label': '적용대상 종류' } })
    const renderTargetTabs = () => {
      targetSubTabs.replaceChildren(...[['GROUP', '그룹 연결'], ['USERS', '사용자 현황']].map(([key, label]) => btn(label, () => { targetView.current = key; renderTargetTabs() },
        `button role-tab${targetView.current === key ? ' is-active' : ''}`, { role: 'tab', 'aria-selected': String(targetView.current === key) })))
      footerSync()
      groupPanel.hidden = targetView.current !== 'GROUP'
      assignPanel.hidden = targetView.current !== 'USERS'
    }
    renderTargetTabs()
    const targetPanel = element('div', { className: 'role-tab-panel', attrs: { role: 'tabpanel' } }, [targetSummary, targetSubTabs, groupPanel, assignPanel])
    ;[ ['ROLE', basePanel], ['PERM', permPanel], ['TARGET', targetPanel], ['HISTORY', historyPanel] ].forEach(([key, panel]) => panels.set(key, panel))
    renderTabs()
    renderPanels()
    detail.replaceChildren(tabs, basePanel, permPanel, targetPanel, historyPanel)

    // [설계서 ⑦] 하단 고정 바: 위험 버튼은 왼쪽, 변경 건수·[취소]·【저장】은 오른쪽.
    // 중지 상태면 [사용중지] 자리에 [다시 사용]. 필수 역할은 사유를 툴팁으로 보여 주며 비활성. 신규 입력 중에는 숨긴다.
    const useToggle = useValue === 'Y'
      ? btn('사용중지', () => openStopModal(state.selected), 'button button-secondary')
      : btn('다시 사용', () => void run(async () => {
        await store.save(state.selected.id, { ...state.selected, useYn: 'Y' })
        await load(state.selected.roleCode)
      }, '역할을 다시 사용 상태로 바꿨습니다.'), 'button button-secondary')
    useToggle.disabled = locked
    useToggle.title = locked ? '필수 역할은 사용중지할 수 없습니다.' : ''
    useToggle.hidden = isNew
    const changeCount = element('span', { className: 'muted role-mgt-change-count', attrs: { role: 'status' } })
    const updateChangeCount = () => {
      const now = readDetail(), base = JSON.parse(detailBaseline)
      const count = now.filter((value, index) => value !== base[index]).length
      changeCount.textContent = count ? `기본정보 변경 ${count}건` : ''
    }
    detail.addEventListener('input', updateChangeCount, { signal })
    detail.addEventListener('change', updateChangeCount, { signal })
    // [설계서 ⑦] 저장 버튼 이름에 저장 대상을 쓰고, [변경이력] 탭에서는 저장·취소를 숨긴다.
    const SAVE_LABELS = { ROLE: '기본정보 저장', TARGET: '그룹 연결 저장', HISTORY: '' }
    const cancelButton = btn('취소', () => select(state.selected, true))
    function syncFooter() {
      const readOnly = state.detailTab === 'TARGET' && typeof targetView !== 'undefined' && targetView.current === 'USERS'
      const label = readOnly ? '' : SAVE_LABELS[state.detailTab] || ''
      save.textContent = label
      save.hidden = !label
      cancelButton.hidden = !label
      changeCount.hidden = !label
      useToggle.hidden = isNew || state.detailTab === 'PERM'
      remove.hidden = isNew || state.detailTab === 'PERM'
      if (state.detailTab !== 'ROLE') changeCount.textContent = ''
      else updateChangeCount()
    }
    footerBox.replaceChildren(
      element('div', { className: 'role-detail-actions' }, [
        element('div', { className: 'role-mgt-actions-start' }, [useToggle, remove]),
        element('div', { className: 'form-actions-end' }, [changeCount, cancelButton, save]),
      ])
    )
    footerSync = syncFooter
    syncFooter()
  }

  // ---------------- 목록 조회·다운로드 ----------------
  async function load(selectCode) {
    const sequence = ++loadSequence
    const formAtRequest = JSON.stringify(readDetail())
    const draftAtRequest = state.draft
    try {
      const rows = await store.list({ roleCode: keyword.value.trim(), useYn: '' })
      if (disposed || sequence !== loadSequence) return
      if (detail.querySelector('[data-permission-saving="true"]')) return
      if (draftAtRequest !== state.draft || formAtRequest !== JSON.stringify(readDetail())) {
        feedback.show('조회 중 변경한 내용은 유지했습니다. 다시 조회해 주세요.')
        return
      }
      state.rows = rows
      exportButton.disabled = false
      const linkedRoleId = openPermissionsOnLoad ? query.get('role_id') : null
      const found = selectCode
        ? state.rows.find((row) => row.roleCode === selectCode)
        : linkedRoleId
          ? state.rows.find((row) => String(row.id) === linkedRoleId)
          : state.rows.find((row) => row.id === state.selected?.id)
          || state.rows.find((row) => row.roleCode === 'ROLE_LOGI_ADM')
          || state.rows[0]
      state.selected = found || null
      state.draft = found ? { ...found } : null
      if (openPermissionsOnLoad) {
        if (linkedRoleId && !found) feedback.show('요청한 역할이 없습니다. 목록에서 역할을 선택해 주세요.', true)
        state.detailTab = 'PERM'
      }
      openPermissionsOnLoad = false
      renderDetail()
      renderList()
    } catch (error) {
      if (disposed || sequence !== loadSequence) return
      if (detail.querySelector('[data-permission-saving="true"]')) return
      if (draftAtRequest !== state.draft || formAtRequest !== JSON.stringify(readDetail())) {
        feedback.show('조회에 실패했습니다. 편집 중인 내용은 유지했습니다.', true)
        return
      }
      state.rows = []
      state.selected = null
      state.draft = null
      feedback.show(error.message, true)
      exportButton.disabled = true
      heading.textContent = '표준 역할 목록'; listBox.replaceChildren(); listFooter.replaceChildren(); detailHeaderActions.replaceChildren(); detail.replaceChildren(); footerBox.replaceChildren()
      if (selectCode) throw error
    }
  }
  function exportCsv() {
    const rows = filtered().map((row) => [row.roleCode, row.roleName, TYPE_LABEL[typeOf(row)], row.useYn === 'Y' ? '사용' : '미사용', row.members ?? ''])
    downloadCsv(['역할코드', '역할명', '유형', '사용', '인원'], rows, 'roles.csv')
  }

  renderDetail()
  void load()
  return () => { disposed = true; disposePermissions() }
}

/*
 * [코드 리뷰]
 * - 기능: 좌측 목록에서 역할을 고르면 우측에 초안(draft)을 만들어 편집하고, [저장] 때 역할 API(store)로 저장한다. 기본 역할은 삭제·사용중지를 잠근다.
 * - 데이터 흐름: 조회(load) → state.rows → renderList / select → draft → 입력 → 검증 → store.save → load(코드) 로 재선택.
 * - 개선점: [주의] 기본 역할 삭제·미사용 차단은 화면 안내이며 서버가 최종 판단한다. 열람범위(Data Scope)는 서버(Mapper 조건)에서 강제해야 한다.
 *   TODO:[개선안] 역할 저장 API 에 열람범위·업무구분을 추가하고 인원 수·최종 수정자·변경이력은 서버 집계 값으로 받는다.
 * [초보자 핵심 개념]
 * 1) 마스터-디테일: 왼쪽 목록(마스터)에서 선택한 항목을 오른쪽(디테일)에서 편집하는 화면 패턴.
 * 2) 초안 복사: 선택 행을 복사해 편집하면 저장 전에는 목록 원본이 바뀌지 않는다.
 */
