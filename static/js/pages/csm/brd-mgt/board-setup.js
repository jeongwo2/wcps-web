/**
 * @fileName board-setup.js
 * @description 게시판 관리 [게시판 설정] 탭: 게시판 목록(4) + 선택한 게시판의 1 기본정보 / 2 글쓰기 규칙 / 3 이용권한 설정과 하단 저장 바.
 * @see 화면설계서 CSM_BRD_MGT 2) 메인화면 A (docs/03_Screen_Design/admin/CSM_BRD_MGT_BoardManagement.md)
 * @dependencies components/*, pages/amm/menu-tree/dialogs.js(사유·미저장 팝업)
 * @연계API admin/boards, admin/boards/{id}/authors, admin/boards/sort
 * @history 2026.12.27 설계서 기준 [게시판 설정] 탭 신규 작성
 */
import { createApiCall } from '../../../common/api-response.js'
import { element } from '../../../common/dom.js'
import { createButtonFactory } from '../../../components/form/button.js'
import { formInput, selectControl, withAllOption, wrappedFormField } from '../../../components/form/form-field.js'
import { createModal } from '../../../components/ui/modal.js'
import { badge, createFeedback } from '../../../components/kit/screen-kit.js'
import { openReasonDialog, openUnsavedDialog } from '../../amm/menu-tree/dialogs.js'

const TYPES = [{ value: 'NOTICE', label: '공지' }, { value: 'FREE', label: '자유' }, { value: 'WORK', label: '업무' }, { value: 'ARCHIVE', label: '자료실' }, { value: 'FAQ', label: 'FAQ' }, { value: 'QNA', label: 'Q&A' }, { value: 'GALLERY', label: '갤러리' }]
const SCOPES = [{ value: 'ALL', label: '전사' }, { value: 'DEPT', label: '부서' }]
const TABS = Object.freeze([{ key: 'BASIC', title: '1 기본정보' }, { key: 'RULE', title: '2 글쓰기 규칙' }, { key: 'AUTH', title: '3 이용권한' }])
const TOGGLES = Object.freeze([
  { key: 'comment', label: '댓글 허용', hint: '켜면 글에 댓글을 달 수 있습니다.' }, { key: 'anonymous', label: '익명 작성 허용', hint: '켜면 작성자 이름이 숨겨집니다.' },
  { key: 'secret', label: '비밀글 허용', hint: '켜면 작성자와 관리자만 글을 봅니다.' }, { key: 'attach', label: '첨부 허용', hint: '파일 1개 20MB, 글 1개에 최대 10개' },
  { key: 'approval', label: '게시 전 승인 필요', hint: '켜면 관리자가 [승인]한 글만 포털에 보입니다.' }, { key: 'pin', label: '관리자 상단고정 허용', hint: '고정 글은 목록 맨 위에 보입니다.' },
])
const AUTH_COLUMNS = Object.freeze([{ key: 'read', label: '읽기' }, { key: 'write', label: '쓰기' }, { key: 'reply', label: '댓글' }, { key: 'manage', label: '관리' }])
const MAX_NAME = 100
const MAX_DESC = 500
const SEED = () => [
  { code: 'NOTICE_BOARD', name: '사내 공지사항', type: 'NOTICE', scope: 'ALL', dept: '', desc: '', useYn: 'Y', posts: 40, rules: { comment: true, attach: true, pin: true }, auth: [] },
  { code: 'FREE_BOARD', name: '자유게시판', type: 'FREE', scope: 'ALL', dept: '경영지원팀', desc: '전 임직원 자유 소통 공간입니다.', useYn: 'Y', posts: 128, rules: { comment: true, attach: true, pin: true }, auth: [{ group: '일반 사용자', read: true, write: true, reply: true, manage: false }, { group: '콘텐츠 운영자', read: true, write: true, reply: true, manage: true }, { group: '외부 협력사', read: true, write: false, reply: false, manage: false }] },
  { code: 'WORK_SHARE', name: '업무공유', type: 'WORK', scope: 'ALL', dept: '', desc: '', useYn: 'Y', posts: 86, rules: { comment: true, attach: true }, auth: [] },
  { code: 'OLD_CLUB', name: '(구)동호회', type: 'FREE', scope: 'ALL', dept: '', desc: '', useYn: 'N', posts: 12, rules: {}, auth: [] },
]
const typeLabel = (value) => TYPES.find((type) => type.value === value)?.label ?? value
const clone = (value) => JSON.parse(JSON.stringify(value))

/**
 * @name createBoardSetup
 * @param {{signal: AbortSignal, goPosts: Function}} options - 취소 신호, [게시물 보기] 눌렀을 때 호출할 함수
 * @returns {{node: HTMLElement}} 탭 본문
 */
export function createBoardSetup({ signal, goPosts, preview, request }) {
  const modal = createModal()
  const feedback = createFeedback()
  const state = { boards: preview ? SEED() : [], filters: { keyword: '', type: '', scope: '', useYn: 'Y' }, code: null, isNew: false, draft: null, tab: 'BASIC', collapsed: false, orderDirty: false }
  const node = element('div', { className: 'brd-setup' })
  const footerBox = element('div', { className: 'role-detail-actions sys-mgt-footer' })
  const btn = createButtonFactory(signal)
  const original = () => state.boards.find((board) => board.code === state.code) ?? null
  const changedKeys = () => (state.isNew ? ['new'] : (state.draft && original() ? ['name', 'type', 'scope', 'dept', 'desc', 'rules', 'auth', 'category', 'categoryReq', 'tplTitle', 'tplBody'].filter((key) => JSON.stringify(state.draft[key]) !== JSON.stringify(original()[key])) : []))

  function guardUnsaved(go) {
    if (changedKeys().length) openUnsavedDialog(modal, changedKeys().length, go)
    else go()
  }

  const call = createApiCall(request, '게시판 요청에 실패했습니다.', { signal, useResponseMessage: true, basePath: 'admin/boards' })
  let picked = 0

  async function reload(code) {
    try {
      const data = await call('?size=100')
      if (signal.aborted) return
      state.boards = data.content.map((row) => ({ id: row.board_id, code: row.board_code, name: row.board_nm,
        type: row.board_type_code, scope: row.scope_type_code, useYn: row.use_yn, posts: row.post_cnt, version: row.version }))
      const target = state.boards.find((row) => row.code === code) || state.boards.find((row) => row.useYn === 'Y') || state.boards[0]
      if (target) await pick(target.code)
      else { state.code = null; state.draft = null; draw() }
    } catch (error) { if (!signal.aborted) feedback.show(error.message, true) }
  }

  async function pick(code) {
    const stamp = ++picked
    const board = state.boards.find((row) => row.code === code)
    if (!board) return
    if (!preview) {
      try {
        const id = encodeURIComponent(board.id)
        const [detail, authors] = await Promise.all([call(`/${id}`), call(`/${id}/authors`)])
        if (signal.aborted || stamp !== picked) return
        Object.assign(board, { detail, version: detail.version, name: detail.board_nm, type: detail.board_type_code,
          scope: detail.scope_type_code, useYn: detail.use_yn, dept: detail.owner_dept_nm || '', desc: detail.description || '',
          rules: { comment: detail.comment_yn === 'Y', attach: detail.attach_yn === 'Y', anonymous: detail.anon_yn === 'Y',
            secret: detail.secret_allow_yn === 'Y', approval: detail.approval_yn === 'Y', pin: detail.pin_allow_yn === 'Y' },
          category: detail.category_grp_code || '', categoryReq: detail.category_req_yn === 'Y', tplTitle: detail.tpl_title || '', tplBody: detail.tpl_body || '',
          auth: authors.map((row) => ({ id: row.author_grp_id, group: row.author_grp_nm,
            read: row.read_yn === 'Y', write: row.write_yn === 'Y', reply: row.comment_yn === 'Y', manage: row.manage_yn === 'Y' })) })
      } catch (error) { if (stamp === picked && !signal.aborted) feedback.show(error.message, true); return }
    }
    state.code = code
    state.isNew = false
    state.draft = clone(board)
    state.tab = 'BASIC'
    draw()
  }

  /** 변경이력 팝업: 선택한 게시판의 최근 변경(일시·처리자·유형·사유)을 보여 준다. */
  async function openHistory() {
    const board = original()
    if (!board) return
    try {
      const rows = preview ? [] : (await call(`/${encodeURIComponent(board.id)}/histories?size=20`)).content
      const table = element('table', { className: 'simple-table compact-table' }, [
        element('thead', {}, [element('tr', {}, ['변경일시', '처리자', '유형', '사유'].map((text) => element('th', { text, attrs: { scope: 'col' } })))]),
        element('tbody', {}, rows.length
          ? rows.map((row) => element('tr', {}, [row.created_at, row.created_by, row.action_code, row.change_reason].map((text) => element('td', { text: text ?? '-' }))))
          : [element('tr', {}, [element('td', { className: 'empty-cell', text: preview ? '미리보기에는 변경이력이 없습니다.' : '변경이력이 없습니다.', attrs: { colspan: '4' } })])]),
      ])
      modal.open(`${board.name} 변경이력`, element('div', { className: 'table-scroll' }, [table]))
    } catch (error) { feedback.show(error.message, true) }
  }

  function startNew() {
    state.code = null
    state.isNew = true
    state.draft = { code: '', name: '', type: 'FREE', scope: 'ALL', dept: '', desc: '', useYn: 'Y', posts: 0, rules: { comment: true, attach: true }, auth: [] }
    draw()
  }

  // ---------------- ③ 조회조건 ----------------
  function buildSearch() {
    const keyword = formInput('search', { id: 'brd-keyword', value: state.filters.keyword, attrs: { maxlength: '100', placeholder: '게시판명 또는 코드' } })
    const type = selectControl('brd-type', withAllOption(TYPES), { value: state.filters.type })
    const scope = selectControl('brd-scope', withAllOption(SCOPES), { value: state.filters.scope })
    const use = selectControl('brd-use', withAllOption([{ value: 'Y', label: '사용' }, { value: 'N', label: '중지' }]), { value: state.filters.useYn })
    const form = element('form', { className: 'role-search-form sys-mgt-search-form', attrs: { role: 'search' } }, [
      wrappedFormField('게시판명/코드', keyword), wrappedFormField('유형', type), wrappedFormField('공개범위', scope), wrappedFormField('사용여부', use),
      element('div', { className: 'search-actions search-actions-row' }, [btn('초기화', () => guardUnsaved(() => { state.filters = { keyword: '', type: '', scope: '', useYn: 'Y' }; draw() })), element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } })]),
    ])
    form.addEventListener('submit', (event) => { event.preventDefault(); guardUnsaved(() => { state.filters = { keyword: keyword.value.trim(), type: type.value, scope: scope.value, useYn: use.value }; draw() }) }, { signal })
    return element('section', { className: 'search-box' }, [form])
  }

  const visible = () => state.boards.filter((board) => (!state.filters.type || board.type === state.filters.type) && (!state.filters.scope || board.scope === state.filters.scope)
    && (!state.filters.useYn || board.useYn === state.filters.useYn) && (!state.filters.keyword || `${board.name} ${board.code}`.toLowerCase().includes(state.filters.keyword.toLowerCase())))

  // ---------------- ④ 게시판 목록 ----------------
  function move(step) {
    const index = state.boards.findIndex((board) => board.code === state.code)
    const target = index + step
    if (index < 0 || target < 0 || target >= state.boards.length) return
    ;[state.boards[index], state.boards[target]] = [state.boards[target], state.boards[index]]
    state.orderDirty = true
    draw()
  }

  function buildList() {
    const rows = visible()
    const using = state.boards.filter((board) => board.useYn === 'Y').length
    const body = rows.map((board, index) => {
      const open = btn('', () => guardUnsaved(() => pick(board.code)), 'text-button sys-mgt-system-name')
      open.append(element('strong', { text: `${board.code === state.code ? '> ' : ''}${board.name}` }))
      return element('tr', { className: board.code === state.code ? 'is-selected' : '' }, [element('td', { text: String(index + 1) }), element('td', {}, [open]), element('td', { text: typeLabel(board.type) }), element('td', { text: board.useYn === 'Y' ? '사용' : '중지' })])
    })
    const up = btn('위로', () => move(-1)), down = btn('아래로', () => move(1)), saveOrder = btn('순서저장', async () => {
      try {
        if (!preview) {
          await call('/sort', { method: 'PATCH', body: { items: state.boards.map(({ id, version }, index) => ({ id, version, sort_ordr: index + 1 })) } })
          await reload(state.code)
        }
        state.orderDirty = false
        feedback.show('노출 순서를 저장했습니다.')
        draw()
      } catch (error) { feedback.show(error.message, true) }
    })
    up.disabled = down.disabled = !state.code || changedKeys().length > 0 // 편집 중에는 순서를 바꾸지 않는다.
    saveOrder.disabled = !state.orderDirty
    return element('section', { className: 'panel' }, [
      element('div', { className: 'map-usr-detail-toolbar' }, [element('h2', { text: `총 ${state.boards.length}건 (사용 ${using} / 중지 ${state.boards.length - using})` }), btn('신규등록', () => guardUnsaved(startNew), 'button')]),
      element('div', { className: 'table-scroll table-frame' }, [element('table', { className: 'simple-table compact-table' }, [
        element('thead', {}, [element('tr', {}, ['순', '게시판명', '유형', '상태'].map((text) => element('th', { text, attrs: { scope: 'col' } })))]),
        element('tbody', {}, body.length ? body : [element('tr', {}, [element('td', { className: 'empty-cell', text: '조건에 맞는 게시판이 없습니다.', attrs: { colspan: '4' } })])]),
      ])]),
      element('div', { className: 'toolbar-group code-mgt-selection' }, [element('span', { className: 'muted', text: '노출 순서' }), up, down, saveOrder]),
    ])
  }

  // ---------------- ⑤ 설정 ----------------
  function checkbox(label, checked, onChange, hint = '') {
    const input = element('input', { attrs: { type: 'checkbox' } })
    input.checked = checked
    input.addEventListener('change', () => { onChange(input.checked); refresh() }, { signal })
    return element('div', { className: 'sec-pol-row' }, [element('label', {}, [input, ` ${label}`]), hint ? element('small', { className: 'muted', text: `> ${hint}` }) : ''])
  }

  function basicTab() {
    const draft = state.draft
    const name = formInput('text', { id: 'brd-name', value: draft.name, attrs: { maxlength: String(MAX_NAME) } })
    const nameCount = element('small', { className: 'muted', text: `(${draft.name.length}/${MAX_NAME})` })
    name.addEventListener('input', () => { draft.name = name.value; nameCount.textContent = `(${name.value.length}/${MAX_NAME})`; refresh() }, { signal })
    const code = formInput('text', { id: 'brd-code', value: draft.code, attrs: { maxlength: '30', placeholder: '예: FREE_BOARD' } })
    code.readOnly = !state.isNew
    code.addEventListener('input', () => { draft.code = code.value.trim().toUpperCase(); refresh() }, { signal })
    const lockedType = !state.isNew && draft.posts > 0
    const type = selectControl('brd-type-edit', TYPES, { value: draft.type })
    type.disabled = lockedType
    type.addEventListener('change', () => { draft.type = type.value; refresh() }, { signal })
    const scopeRadios = element('div', { className: 'toolbar-group', attrs: { role: 'radiogroup', 'aria-label': '공개범위' } }, SCOPES.map((scope) => {
      const input = element('input', { attrs: { type: 'radio', name: 'brd-scope-radio', value: scope.value } })
      input.checked = draft.scope === scope.value
      input.addEventListener('change', () => { draft.scope = scope.value; refresh() }, { signal })
      return element('label', {}, [input, ` ${scope.label}`])
    }))
    const dept = formInput('text', { id: 'brd-dept', value: draft.dept, attrs: { maxlength: '50', placeholder: '운영부서' } })
    dept.addEventListener('input', () => { draft.dept = dept.value; refresh() }, { signal })
    const desc = element('textarea', { className: 'form-control', attrs: { rows: '3', maxlength: String(MAX_DESC), 'aria-label': '설명' } })
    desc.value = draft.desc
    const descCount = element('small', { className: 'muted', text: `(${desc.value.length}/${MAX_DESC})` })
    desc.addEventListener('input', () => { draft.desc = desc.value; descCount.textContent = `(${desc.value.length}/${MAX_DESC})`; refresh() }, { signal })
    const req = () => element('abbr', { className: 'required-mark', text: '*', attrs: { title: '필수 입력' } })
    const row = (label, control, required = false) => element('div', { className: 'sec-pol-row' }, [element('span', { className: 'sec-pol-label' }, [required ? req() : '', ` ${label}`]), control])
    return element('div', { className: 'role-mgt-form-grid sec-pol-form' }, [
      element('h3', { text: '기본정보' }),
      row('게시판명', element('div', { className: 'sys-mgt-inline' }, [name, nameCount]), true),
      row('게시판 코드', element('div', { className: 'sys-mgt-inline' }, [code, state.isNew ? '' : element('small', { className: 'muted', text: '(Read Only)' })]), true),
      row('유형', element('div', { className: 'sys-mgt-inline' }, [type, lockedType ? element('small', { className: 'muted', text: `글이 ${draft.posts}건 있어 유형을 바꿀 수 없습니다.` }) : '']), true),
      row('공개범위', scopeRadios, true), row('운영부서', dept), row('설명', element('div', { className: 'sys-mgt-inline' }, [desc, descCount])),
    ])
  }

  /** 입력칸 값을 draft 에 즉시 반영한다(저장 전 변경 건수 계산용). */
  function field(draft, key, id, max, placeholder, multiline = false) {
    const control = multiline
      ? element('textarea', { className: 'form-control', attrs: { id, rows: '4', maxlength: String(max), placeholder } })
      : formInput('text', { id, attrs: { maxlength: String(max), placeholder } })
    control.value = draft[key] || ''
    control.addEventListener('input', () => { draft[key] = control.value; updateFooter() }, { signal })
    return control
  }

  function ruleTab() {
    const rules = state.draft.rules
    return element('div', { className: 'role-mgt-form-grid sec-pol-form' }, [element('h3', { text: '글과 댓글' }), ...TOGGLES.map((toggle) => checkbox(toggle.label, Boolean(rules[toggle.key]), (value) => { rules[toggle.key] = value }, toggle.hint)),
      element('h3', { text: '말머리와 작성 양식' }),
      wrappedFormField('말머리 묶음', field(state.draft, 'category', 'brd-category', 50, '공통코드 그룹 코드(예: BRD_CATEGORY)')),
      checkbox('말머리 필수', Boolean(state.draft.categoryReq), (value) => { state.draft.categoryReq = value }, '켜면 글 작성 때 말머리를 꼭 골라야 합니다.'),
      wrappedFormField('작성 양식 제목', field(state.draft, 'tplTitle', 'brd-tpl-title', 250, '새 글을 쓸 때 제목에 미리 채울 문구')),
      wrappedFormField('작성 양식 본문', field(state.draft, 'tplBody', 'brd-tpl-body', 100000, '새 글을 쓸 때 본문에 미리 채울 문구', true))])
  }

  function authTab() {
    const auth = state.draft.auth
    const body = auth.map((entry, index) => element('tr', {}, [element('td', { text: entry.group }), ...AUTH_COLUMNS.map((column) => {
      const input = element('input', { attrs: { type: 'checkbox', 'aria-label': `${entry.group} ${column.label}` } })
      input.checked = Boolean(entry[column.key])
      input.addEventListener('change', () => {
        entry[column.key] = input.checked
        if (column.key === 'manage' && input.checked) Object.assign(entry, { read: true, write: true, reply: true }) // 관리 ⊃ 읽기·쓰기·댓글
        if (column.key !== 'manage' && !input.checked && entry.manage) entry[column.key] = true // 관리 권한이 있으면 해제할 수 없다
        draw()
      }, { signal })
      return element('td', {}, [input])
    }), element('td', {}, [btn('빼기', () => { auth.splice(index, 1); draw() })])]))
    return element('div', { className: 'role-mgt-form-grid sec-pol-form' }, [
      element('div', { className: 'map-usr-detail-toolbar' }, [element('h3', { text: `이용권한  총 ${auth.length}개 그룹` }), btn('권한그룹 추가', () => { const name = ['일반 사용자', '콘텐츠 운영자', '외부 협력사'].find((item) => !auth.some((entry) => entry.group === item)); if (name) { auth.push({ group: name, read: true, write: false, reply: false, manage: false }); draw() } else feedback.show('추가할 권한그룹이 없습니다. [확인 필요: 권한그룹 선택 팝업]', true) })]),
      element('table', { className: 'simple-table compact-table' }, [element('thead', {}, [element('tr', {}, ['권한그룹', ...AUTH_COLUMNS.map((column) => column.label), '빼기'].map((text) => element('th', { text, attrs: { scope: 'col' } })))]), element('tbody', {}, body)]),
      element('p', { className: 'muted', text: '> 관리를 체크하면 읽기, 쓰기, 댓글도 함께 체크됩니다. 관리는 글과 댓글을 숨기거나 지울 수 있는 권한입니다.' }),
      ...(auth.length ? [] : [element('p', { className: 'form-error', text: '! 권한그룹이 하나도 없으면 이 게시판은 포털에 보이지 않습니다.' })]),
    ])
  }

  function buildDetail() {
    if (!state.draft) return element('section', { className: 'panel' }, [element('p', { className: 'muted', text: '왼쪽에서 게시판을 고르거나 [신규등록]을 눌러 주세요.' })])
    const draft = state.draft
    const tabs = element('div', { className: 'role-tabs standard-tabs', attrs: { role: 'tablist' } }, TABS.map((tab) => {
      const node = btn(tab.title, () => { state.tab = tab.key; draw() }, `button role-tab${state.tab === tab.key ? ' is-active' : ''}`)
      node.setAttribute('role', 'tab'); node.setAttribute('aria-selected', String(state.tab === tab.key))
      return node
    }))
    const history = btn('변경이력', openHistory)
    history.disabled = state.isNew || (!preview && !draft.id)
    if (history.disabled) history.title = state.isNew ? '저장한 게시판만 변경이력이 있습니다.' : '변경이력은 서버에 저장된 게시판만 볼 수 있습니다.'
    const posts = btn('게시물 보기', () => goPosts(draft.code))
    const content = { BASIC: basicTab, RULE: ruleTab, AUTH: authTab }[state.tab]()
    return element('section', { className: 'panel' }, [
      element('div', { className: 'map-usr-detail-toolbar' }, [element('h2', {}, [state.isNew ? '새 게시판' : `${draft.name} (${draft.code}) `, ...(state.isNew ? [] : [badge(draft.useYn === 'Y' ? '사용' : '중지')])]), element('div', { className: 'toolbar-group' }, state.isNew ? [] : [posts, history])]),
      ...(state.isNew ? [] : [element('p', { className: 'muted', text: `글 ${draft.posts}건` })]), tabs, content,
    ])
  }

  // ---------------- 하단 바 ----------------
  function updateFooter() {
    const count = changedKeys().length
    const left = []
    if (!state.isNew && state.draft) {
      const stopped = state.draft.useYn === 'N'
      left.push(btn(stopped ? '다시 사용' : '사용중지', () => (stopped ? setUse('Y', '') : openReasonDialog(modal, { title: '게시판 사용중지', lines: [`${state.draft.name} 게시판을 사용중지합니다.`, '중지하면 포털에서 이 게시판이 보이지 않습니다. 글은 그대로 보관됩니다.'], quick: ['더 이상 사용하지 않음'], reasonLabel: '중지 사유', confirmText: '사용중지', danger: true, onConfirm: (reason) => setUse('N', reason) })), stopped ? 'button button-secondary' : 'button button-danger'))
    }
    const cancel = btn('취소', () => (state.isNew ? (state.isNew = false, state.draft = null, draw()) : pick(state.code)))
    const save = btn('저장', saveDraft, 'button')
    cancel.disabled = save.disabled = count === 0
    footerBox.replaceChildren(element('div', { className: 'toolbar-group' }, left), element('div', { className: 'form-actions-end' }, [element('span', { className: 'muted', attrs: { role: 'status' }, text: count ? `변경 ${count}건` : '' }), cancel, save]))
  }

  async function setUse(useYn, reason) {
    if (!preview) {
      await saveRemote({ ...state.draft, useYn })
      return
    }
    const board = original()
    board.useYn = useYn
    state.draft.useYn = useYn
    feedback.show(`${board.name} 게시판을 ${useYn === 'N' ? '사용중지' : '다시 사용'}했습니다.${reason ? ` (사유: ${reason})` : ''} (샘플 데이터: 서버 연동 전)`)
    draw()
  }

  async function saveRemote(draft) {
    const detail = draft.detail || {}
    const yn = (value) => value ? 'Y' : 'N'
    const rules = draft.rules
    if (draft.auth.some((item) => !item.id)) {
      feedback.show('서버에 등록된 권한그룹만 저장할 수 있습니다.', true)
      return
    }
    try {
      const body = { board_code: draft.code, board_nm: draft.name.trim(), board_type_code: draft.type,
        scope_type_code: draft.scope, owner_dept_id: detail.owner_dept_id, description: draft.desc,
        use_yn: draft.useYn, comment_yn: yn(rules.comment), approval_yn: yn(rules.approval), attach_yn: yn(rules.attach),
        file_biz_type: detail.file_biz_type, anon_yn: yn(rules.anonymous), secret_allow_yn: yn(rules.secret),
        pin_allow_yn: yn(rules.pin), pin_max: detail.pin_max, new_days: detail.new_days ?? 3,
        category_grp_code: draft.category || null, category_req_yn: yn(draft.categoryReq),
        tpl_title: draft.tplTitle || null, tpl_body: draft.tplBody || null, version: draft.version,
        authors: draft.auth.map((item) => ({ author_grp_id: item.id, read_yn: yn(item.read), write_yn: yn(item.write),
          comment_yn: yn(item.reply), manage_yn: yn(item.manage) })),
      }
      await call(draft.id ? `/${encodeURIComponent(draft.id)}` : '', { method: draft.id ? 'PUT' : 'POST', body })
      await reload(draft.code)
      feedback.show('게시판 설정을 저장했습니다.')
    } catch (error) { feedback.show(error.message, true) }
  }

  function saveDraft() {
    const draft = state.draft
    if (!draft.name.trim()) { state.tab = 'BASIC'; feedback.show('게시판명을 입력해 주세요.', true); draw(); return }
    if (state.isNew && !/^[A-Z][A-Z0-9_]{1,29}$/.test(draft.code)) { state.tab = 'BASIC'; feedback.show('게시판 코드는 영문 대문자로 시작하는 영문 대문자·숫자·밑줄 2~30자로 입력해 주세요.', true); draw(); return }
    if (state.isNew && state.boards.some((board) => board.code === draft.code)) { feedback.show('이미 등록된 게시판 코드입니다.', true); return }
    if (!preview) { void saveRemote(draft); return }
    if (state.isNew) { state.boards.push(clone(draft)); state.code = draft.code; state.isNew = false } else { Object.assign(original(), clone(draft)) }
    feedback.show('게시판 설정을 저장했습니다. (샘플 데이터: 서버 연동 전)')
    pick(state.code)
  }

  /** 입력 중에는 하단 바만 갱신해 포커스를 유지한다. */
  function refresh() { updateFooter() }

  function draw() {
    node.replaceChildren(feedback.node, buildSearch(), element('div', { className: 'map-usr-workspace brd-setup-workspace' }, [buildList(), buildDetail()]), footerBox, modal.element)
    updateFooter()
  }

  draw()
  const ready = preview ? pick(state.boards.find((board) => board.useYn === 'Y').code) : reload()
  return { node, select: async (code) => { await ready; await pick(code) } }
}

/*
 * [코드 리뷰]
 * - 기능: 게시판 1건씩 기본정보·글쓰기 규칙·이용권한을 draft(복사본)로 고치고 하단 [저장]으로 한 번에 반영한다. 사용중지는 사유와 함께.
 * - 데이터 흐름: 목록·상세 조회 → draft 편집 → 버전과 함께 저장 → 서버 목록 재조회.
 * - 개선점: TODO:[개선안] 게시판 목록·저장·순서 API 와 권한그룹 선택 팝업, 말머리 묶음, 변경이력을 연결한다.
 * [초보자 핵심 개념]
 * 1) draft: 원본을 복사해 고치면 [취소]는 복사본을 버리기만 하면 된다.
 * 2) 관리 ⊃ 쓰기: 상위 권한(관리)을 주면 하위 권한(읽기·쓰기·댓글)도 자동으로 주어져야 앞뒤가 맞는다.
 */
