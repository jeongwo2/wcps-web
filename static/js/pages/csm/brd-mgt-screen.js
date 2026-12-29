import { createApiCall } from '../../common/api-response.js'
import { downloadBlob } from '../../components/widgets/download.js'
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { createModal } from '../../components/ui/modal.js'
import { toast } from '../../components/ui/alert-dialog.js'
import { pageHeader } from '../../components/kit/screen-kit.js'
import { createBoardSetup } from './brd-mgt/board-setup.js'

const BOARDS = [
  { id: 'FREE_BOARD', name: '자유게시판', code: 'FREE_BOARD', type: '일반', status: '사용', sort: 1, postCount: 128, commentCount: 512 },
  { id: 'QNA_BOARD', name: '업무 Q&A', code: 'QNA_BOARD', type: 'Q&A', status: '사용', sort: 2, postCount: 86, commentCount: 214 },
  { id: 'INFO_BOARD', name: '정보공유', code: 'INFO_BOARD', type: '일반', status: '사용', sort: 3, postCount: 54, commentCount: 97 },
]

const POSTS = [
  { id: 128, board: 'FREE_BOARD', category: '잡담', title: '오늘 구내식당 점심 특선 돈가스 퀄리티 최고네요!', author: '김민수', authorMasked: '김*수', department: '영업1팀', createdAt: '2026-11-24 12:35', updatedAt: '2026-11-24 12:50', views: 89, recommends: 15, comments: 12, status: '게시', pinned: false },
  { id: 126, board: 'FREE_BOARD', category: '정보', title: '제휴 카페 20% 할인 리스트', author: '박지영', authorMasked: '박*영', department: '총무팀', createdAt: '2026-11-24 11:10', updatedAt: '-', views: 61, recommends: 8, comments: 4, status: '게시', pinned: false },
  { id: 124, board: 'QNA_BOARD', category: '질문', title: '연말정산 간소화 제출 일정 문의', author: '이서연', authorMasked: '이*연', department: '인사총무팀', createdAt: '2026-11-24 09:20', updatedAt: '-', views: 35, recommends: 2, comments: 3, status: '숨김', pinned: false },
]

/** [게시물·댓글 관리] 탭 본문(기존 화면). 라우터 컨텍스트의 container 안에 그린다. */
function mountPosts(context) {
  const controller = new AbortController()
  const modal = createModal()
  const state = { boards: context.preview ? BOARDS : [], board: context.preview ? BOARDS[0] : null,
    selectedPosts: new Set(), posts: context.preview ? [...POSTS] : [] }
  const call = createApiCall((...args) => context.request(...args), '게시물 요청에 실패했습니다.', { signal: controller.signal, useResponseMessage: true })
  const statuses = { PUBLISHED: '게시', HIDDEN: '숨김', DELETED: '삭제', PENDING: '승인대기', REJECTED: '반려' }
  let requestVersion = 0

  const page = element('div', { className: 'brd-mgt-page' })
  page.append(...pageHeader(context.route, '게시판 정책과 게시물 조치를 관리합니다.', context.preview))
  page.append(modal.element)

  const search = element('section', { className: 'brd-search-box' })
  search.append(
    element('h2', { className: 'section-title', text: '조회 조건' }),
    element('div', { className: 'brd-search-grid' }, [
      field('게시판', selectControl('board', state.boards.map((board) => [board.id, board.name]))),
      field('상태', selectControl('post-status', [['', '전체'], ['PUBLISHED', '게시'], ['HIDDEN', '숨김'], ['DELETED', '삭제']])),
      field('검색어', element('input', { className: 'form-control', attrs: { type: 'search', placeholder: '제목 또는 작성자' } })),
      element('div', { className: 'search-actions' }, [
        actionButton('초기화', () => { search.querySelector('input').value = ''; search.querySelector('[name=post-status]').value = ''; void loadPosts() }, { className: 'button button-secondary', signal: controller.signal }),
        actionButton('조회', () => void loadPosts(), { className: 'button', signal: controller.signal }),
      ]),
    ]),
  )
  page.append(search)

  const toolbar = element('section', { className: 'brd-toolbar panel' })
  const tabs = element('div', { className: 'brd-board-tabs', attrs: { role: 'tablist' } })
  function renderBoardTabs() {
    tabs.replaceChildren(...state.boards.map((board) => actionButton(`${board.name} ${board.postCount}`, () => {
      search.querySelector('[name=board]').value = String(board.id)
      void loadPosts()
    }, { className: 'brd-board-tab', signal: controller.signal })))
  }
  toolbar.append(
    element('div', { className: 'brd-toolbar-top' }, [
      element('strong', { text: '게시판 목록' }),
      tabs,
      element('div', { className: 'brd-toolbar-actions' }, [
        ...(context.preview ? [actionButton('권한그룹 추가', () => openAuthPopup(), { className: 'button button-secondary', signal: controller.signal }),
        actionButton('+게시판등록', () => void toast('게시판 등록 화면을 준비했습니다.'), { className: 'button', signal: controller.signal })] : []),
        actionButton('엑셀', () => void exportPosts(), { className: 'button button-secondary', signal: controller.signal }),
      ]),
    ]),
  )
  page.append(toolbar)

  const content = element('div', { className: 'brd-content' })
  const boardPanel = element('section', { className: 'panel brd-board-panel' })
  const postPanel = element('section', { className: 'panel brd-post-panel' })
  content.append(boardPanel, postPanel)
  page.append(content)

  context.container.append(page)

  if (context.preview) { renderBoardTabs(); renderPosts() }
  else void loadBoards()

  async function loadBoards() {
    try {
      const data = await call('admin/boards?size=100')
      if (controller.signal.aborted) return
      state.boards = data.content.map((row) => ({ id: row.board_id, code: row.board_code, name: row.board_nm,
        type: row.board_type_code, status: row.use_yn === 'Y' ? '사용' : '중지', postCount: row.post_cnt, commentCount: '-' }))
      const select = search.querySelector('[name=board]')
      select.replaceChildren(...state.boards.map((row) => new Option(row.name, row.id)))
      const linked = state.boards.find((row) => row.code === context.boardCode)
      if (linked) select.value = String(linked.id)
      select.addEventListener('change', () => void loadPosts(), { signal: controller.signal })
      renderBoardTabs()
      await loadPosts()
    } catch (error) { if (!controller.signal.aborted) postPanel.replaceChildren(element('p', { text: error.message, attrs: { role: 'alert' } })) }
  }

  function postQuery() {
    const q = new URLSearchParams({ board_id: String(state.board.id), size: '100' })
    const status = search.querySelector('[name=post-status]').value
    const keyword = search.querySelector('input').value.trim()
    if (status) q.set('status', status)
    if (status === 'DELETED') q.set('include_deleted', 'true')
    if (keyword.length >= 2) q.set('keyword', keyword)
    return q
  }

  async function loadPosts() {
    state.board = state.boards.find((row) => String(row.id) === search.querySelector('[name=board]').value) || state.boards[0]
    state.selectedPosts.clear()
    if (!state.board) { postPanel.textContent = '등록된 게시판이 없습니다.'; return }
    if (!context.preview) {
      const version = ++requestVersion
      try {
        const data = await call(`admin/posts?${postQuery()}`)
        if (controller.signal.aborted || version !== requestVersion) return
        state.posts = data.content.map((row) => ({ id: row.post_id, board: row.board_id, category: row.category_name || '-',
          title: row.title, authorMasked: row.author_masked, department: row.author_dept_nm || '-',
          createdAt: row.created_at?.replace('T', ' ').slice(0, 16), views: row.view_cnt, comments: row.cmt_cnt,
          status: statuses[row.disp_status] || statuses[row.status_code] || row.disp_status, version: row.version }))
      } catch (error) {
        if (version === requestVersion && !controller.signal.aborted) postPanel.replaceChildren(element('p', { text: error.message, attrs: { role: 'alert' } }))
        return
      }
    }
    renderPosts()
  }

  async function exportPosts() {
    if (context.preview || !state.board) return
    try {
      const blob = await context.request(`admin/posts/export?${postQuery()}`, {
        signal: controller.signal, responseType: 'blob', expectedContentType: 'spreadsheetml.sheet',
      })
      downloadBlob(blob, 'board-posts.xlsx')
    } catch (error) { void toast(error.message) }
  }

  function selectControl(name, options) {
    const control = element('select', { className: 'form-control', attrs: { name } })
    options.forEach(([value, label]) => control.append(new Option(label, value)))
    return control
  }

  function field(labelText, control) {
    return element('label', { className: 'brd-field' }, [element('span', { className: 'brd-field-label', text: labelText }), control])
  }

  function renderBoardList() {
    boardPanel.replaceChildren(
      element('div', { className: 'brd-panel-heading' }, [
        element('h2', { text: '게시판 목록' }),
        element('span', { className: 'brd-selected-board', text: state.board.name }),
      ]),
      element('table', { className: 'brd-board-table' }, [
        element('thead', {}, [element('tr', {}, ['게시판', '구분', '게시물', '댓글', '사용'].map((title) => element('th', { text: title })))]),
        element('tbody', {}, state.boards.map((board) => element('tr', { className: board.id === state.board.id ? 'is-selected' : '' }, [
          element('td', { text: board.name }),
          element('td', { text: board.type }),
          element('td', { text: String(board.postCount) }),
          element('td', { text: String(board.commentCount) }),
          element('td', { text: board.status }),
        ]))),
      ]),
      element('div', { className: 'brd-board-actions' }, [
        actionButton('변경이력', () => openBoardHistory(state.board), { className: 'button button-secondary', signal: controller.signal }),
        ...(context.preview ? [actionButton('저장', () => void toast('게시판 설정을 저장했습니다.'), { className: 'button', signal: controller.signal })] : []),
      ]),
    )
  }

  function renderPosts() {
    renderBoardList()
    const rows = state.posts.filter((post) => post.board === state.board.id)
    postPanel.replaceChildren(
      element('div', { className: 'brd-panel-heading' }, [
        element('h2', { text: `게시물 목록 (${state.board.name})` }),
        element('span', { text: `총 ${rows.length}건` }),
      ]),
    )
    if (!rows.length) {
      postPanel.append(element('div', { className: 'brd-empty', text: '조회 결과가 없습니다. 조건을 바꿔 다시 조회해 주세요.' }))
      return
    }

    const table = element('table', { className: 'brd-post-table' })
    const postHead = element('tr')
    ;['선택', '분류', '제목', '작성자', '등록일시', '조회', '댓글', '상태'].forEach((title) => postHead.append(element('th', { text: title })))
    table.append(element('thead', {}, [postHead]))
    const tbody = element('tbody')
    rows.forEach((post) => {
      const checkbox = element('input', { attrs: { type: 'checkbox', 'aria-label': `${post.title} 선택` } })
      checkbox.checked = state.selectedPosts.has(post.id)
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) state.selectedPosts.add(post.id)
        else state.selectedPosts.delete(post.id)
        updatePostActions()
      }, { signal: controller.signal })
      const tr = element('tr')
      tr.append(
        element('td', {}, [checkbox]),
        element('td', { text: post.category }),
        element('td', {}, [actionButton(post.title, () => openPostDetail(post), { className: 'brd-post-link', signal: controller.signal })]),
        element('td', { text: post.authorMasked }),
        element('td', { text: post.createdAt }),
        element('td', { text: String(post.views) }),
        element('td', { text: String(post.comments) }),
        element('td', {}, [element('span', { className: `brd-status status-${post.status === '게시' ? 'published' : post.status === '숨김' ? 'hidden' : 'deleted'}`, text: post.status })]),
      )
      tbody.append(tr)
    })
    table.append(tbody)
    postPanel.append(element('div', { className: 'brd-table-scroll' }, [table]))
    const actions = element('div', { className: 'brd-post-actions' })
    const actionNames = [['숨김', 'HIDE'], ['삭제', 'DELETE'], ['복구', 'RESTORE'], ['승인', 'APPROVE'], ['반려', 'REJECT'], ['상단고정', 'PIN']]
    actionNames.forEach(([label, action]) => actions.append(actionButton(label, () => openActionConfirm(action, label), { className: 'button button-secondary', signal: controller.signal })))
    postPanel.append(actions)
  }

  function updatePostActions() {}

  function openAuthPopup() {
    const roles = [
      { code: 'ROLE_HR_ADMIN', name: '인사 관리자', users: 12, use: 'Y', note: '-' },
      { code: 'ROLE_SEC_ADMIN', name: '보안 관리자', users: 4, use: 'Y', note: '-' },
      { code: 'ROLE_AUDITOR', name: '감사자', users: 3, use: 'Y', note: '-' },
      { code: 'ROLE_USER', name: '일반 사용자', users: '1,512', use: 'Y', note: '이미 권한 행 있음', added: true },
    ]
    const selected = new Set(['ROLE_HR_ADMIN'])
    const body = element('div', { className: 'brd-auth-popup' })
    body.append(
      element('div', { className: 'brd-auth-filters' }, [
        field('시스템', selectControl('auth-system', [['WCPS', 'WCPS 업무포털']])),
        field('권한그룹명/코드', element('input', { className: 'form-control', attrs: { type: 'search' } })),
        element('label', { className: 'brd-inline-check' }, [element('input', { attrs: { type: 'checkbox' } }), element('span', { text: '이미 추가된 그룹 숨기기' })]),
        actionButton('조회', () => void toast('권한그룹을 조회했습니다.'), { className: 'button', signal: controller.signal }),
      ]),
    )
    const table = element('table', { className: 'brd-auth-table' })
    const head = element('tr')
    ;['선택', '권한그룹코드', '권한그룹명', '사용자수', '사용', '비고'].forEach((title) => head.append(element('th', { text: title })))
    table.append(element('thead', {}, [head]))
    const tbody = element('tbody')
    roles.forEach((role) => {
      const checkbox = element('input', { attrs: { type: 'checkbox', 'aria-label': `${role.name} 선택`, disabled: role.added ? '' : null } })
      checkbox.checked = selected.has(role.code)
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) selected.add(role.code)
        else selected.delete(role.code)
        count.textContent = `선택 ${selected.size}건`
      }, { signal: controller.signal })
      tbody.append(element('tr', {}, [
        element('td', {}, role.added ? [element('span', { text: '(추가됨)' })] : [checkbox]),
        element('td', { text: role.code }),
        element('td', { text: role.name }),
        element('td', { text: String(role.users) }),
        element('td', { text: role.use }),
        element('td', { text: role.note }),
      ]))
    })
    table.append(tbody)
    body.append(element('div', { className: 'brd-auth-scroll' }, [table]))

    const defaultPermissions = element('div', { className: 'brd-auth-permissions' }, [
      element('strong', { text: '추가할 그룹의 기본 권한' }),
      element('label', {}, [element('input', { attrs: { type: 'checkbox', checked: '' } }), element('span', { text: '읽기' })]),
      element('label', {}, [element('input', { attrs: { type: 'checkbox' } }), element('span', { text: '쓰기' })]),
      element('label', {}, [element('input', { attrs: { type: 'checkbox' } }), element('span', { text: '댓글' })]),
      element('label', {}, [element('input', { attrs: { type: 'checkbox' } }), element('span', { text: '관리' })]),
    ])
    const count = element('strong', { text: '선택 1건' })
    body.append(
      element('div', { className: 'brd-auth-total', text: '총 18건  [처음][<] 1 2 [>][마지막]' }),
      defaultPermissions,
      element('div', { className: 'brd-auth-footer' }, [
        count,
        element('div', { className: 'brd-popup-actions' }, [
          actionButton('취소', () => modal.close(), { className: 'button button-secondary', signal: controller.signal }),
          actionButton('추가', () => { modal.close(); void toast('권한그룹을 게시판 권한 표에 추가했습니다. 저장 시 반영됩니다.') }, { className: 'button', signal: controller.signal }),
        ]),
      ]),
    )
    modal.open(`⑨-1 권한그룹 추가  [${state.board.name}]`, body)
  }

  async function openPostDetail(post) {
    if (!context.preview) {
      try {
        const id = encodeURIComponent(post.id)
        const [detail, comments] = await Promise.all([call(`admin/posts/${id}`), call(`admin/posts/${id}/comments`)])
        modal.open(post.title, element('div', { className: 'brd-post-popup' }, [
          element('p', { text: [post.authorMasked, post.createdAt].filter(Boolean).join(' · ') }),
          element('pre', { text: detail.body }),
          element('h3', { text: '댓글' }),
          element('ul', {}, (comments.content || comments).map((row) => element('li', { text: `${row.author_masked || '-'} · ${row.content || '-'}` }))),
          element('h3', { text: '변경 이력' }),
          element('ul', {}, (detail.mod_history || []).map((item) => element('li', { text: [item.created_at, item.action_code, item.change_reason].filter(Boolean).join(' · ') }))),
        ]))
      } catch (error) { void toast(error.message) }
      return
    }
    const body = element('div', { className: 'brd-post-popup' })
    body.append(
      element('article', { className: 'brd-post-article' }, [
        element('div', { className: 'brd-post-category', text: `[${post.category}] ${post.title}` }),
        element('div', { className: 'brd-post-meta', text: `작성 ${post.authorMasked}(${post.department})  ${post.createdAt}   수정 ${post.updatedAt}   조회 ${post.views}  추천 ${post.recommends}  댓글 ${post.comments}` }),
        element('div', { className: 'brd-post-body', text: `${post.title}\n다음 주에도 나오면 좋겠습니다.\n[이미지: menu_1124.jpg]` }),
        element('div', { className: 'brd-post-file' }, [
          element('span', { text: '첨부  menu_1124.jpg (820 KB, 검사 정상)' }),
          actionButton('내려받기', () => void toast('첨부파일 다운로드 이력을 기록하고 내려받기를 시작했습니다.'), { className: 'text-button', signal: controller.signal }),
        ]),
      ]),
      element('section', { className: 'brd-comment-section' }, [
        element('h3', { text: `댓글 ${post.comments}건` }),
        commentRow('이*희', '11-24 12:40', '저도 먹었는데 맛있었어요', '일반'),
        commentRow('  ㄴ 김*수', '11-24 12:42', '내일도 나온대요', '일반'),
        commentRow('정*호', '11-24 13:05', '(숨김: 광고성 링크, 운영자 김운영 11-24 15:00)', '숨김'),
        commentRow('', '삭제됨', '(삭제된 댓글입니다)', '삭제'),
        commentRow('  ㄴ 박*진', '11-24 13:20', '위 댓글 무슨 내용이었나요?', '일반'),
      ]),
      element('div', { className: 'brd-action-history', text: '조치 이력  2026-11-24 15:00 댓글 숨김(광고성 링크) 김운영' }),
      element('div', { className: 'brd-post-popup-footer' }, [
        actionButton('작성자 확인', () => openUnmaskPopup(post), { className: 'button button-secondary', signal: controller.signal }),
        actionButton('변경이력 전체', () => openPostHistory(post), { className: 'text-button', signal: controller.signal }),
        actionButton('숨김', () => openActionConfirm('HIDE', '숨김', post), { className: 'button button-secondary', signal: controller.signal }),
        actionButton('삭제', () => openActionConfirm('DELETE', '삭제', post), { className: 'button button-danger', signal: controller.signal }),
        actionButton('상단고정', () => openActionConfirm('PIN', '상단고정', post), { className: 'button button-secondary', signal: controller.signal }),
        actionButton('닫기', () => modal.close(), { className: 'button', signal: controller.signal }),
      ]),
    )
    modal.open(`⑨-2 게시물 상세  [${state.board.name} / POST ${post.id} / ${post.status} / v2]`, body)
  }

  function commentRow(author, time, text, status) {
    const actions = status === '숨김'
      ? [actionButton('숨김해제', () => void toast('댓글 숨김을 해제했습니다.'), { className: 'text-button', signal: controller.signal })]
      : status === '삭제'
        ? [actionButton('복구', () => void toast('댓글을 복구했습니다.'), { className: 'text-button', signal: controller.signal })]
        : [actionButton('숨김', () => openCommentConfirm('숨김'), { className: 'text-button', signal: controller.signal }), actionButton('삭제', () => openCommentConfirm('삭제'), { className: 'text-button danger-link', signal: controller.signal })]
    return element('div', { className: 'brd-comment-row' }, [
      element('strong', { text: author }),
      element('span', { className: 'brd-comment-time', text: time }),
      element('span', { className: 'brd-comment-text', text }),
      element('div', { className: 'brd-comment-actions' }, actions),
    ])
  }

  function openCommentConfirm(action) {
    openActionConfirm(action === '삭제' ? 'DELETE' : 'HIDE', action)
  }

  function openActionConfirm(action, label, post = null) {
    const targets = post ? [post] : state.posts.filter((row) => row.board === state.board.id && state.selectedPosts.has(row.id))
    if (!targets.length) { void toast('게시물을 선택해 주세요.'); return }
    const excluded = post || !context.preview ? [] : [{ title: '연말정산 간소화 제출 일정', status: '숨김', reason: '이미 숨김 상태입니다' }]
    const body = element('div', { className: 'brd-action-popup' })
    const reason = element('input', { className: 'form-control', attrs: { type: 'text', maxlength: '200', 'aria-label': '처리 사유', placeholder: '처리 사유를 입력해 주세요.' } })
    body.append(
      element('p', { className: 'brd-action-summary', text: `선택한 게시물 ${targets.length + excluded.length}건 중 ${targets.length}건을 ${label} 처리합니다.` }),
      element('div', { className: 'brd-action-list' }, targets.map((target) => element('div', { className: 'brd-action-row' }, [
        element('span', { text: `[${target.category || '게시물'}] ${target.title}` }),
        element('span', { text: `${target.status || '게시'}  댓글 ${target.comments || 0}` }),
      ]))),
    )
    excluded.forEach((target) => body.append(element('div', { className: 'brd-action-row is-excluded' }, [
      element('span', { text: `(제외) [질문] ${target.title}` }),
      element('span', { text: target.reason }),
    ])))
    body.append(
      element('label', { className: 'brd-action-reason' }, [element('span', { text: '* 처리 사유' }), reason]),
      element('label', { className: 'brd-inline-check' }, [
        element('input', { attrs: { type: 'checkbox', checked: ['HIDE', 'DELETE', 'REJECT'].includes(action) ? '' : undefined } }),
        element('span', { text: '작성자에게 알림 보내기 (사유 포함, 웹 알림)' }),
      ]),
    )
    if (action === 'HIDE') body.append(element('p', { className: 'brd-action-warning', text: '! 숨긴 글은 포털에서 내용이 가려지고 댓글/추천이 막힙니다. 숨김해제로 되돌릴 수 있습니다.' }))
    if (action === 'DELETE') body.append(element('p', { className: 'brd-action-warning', text: '! 삭제는 10~200자 처리 사유가 필요합니다.' }))
    body.append(element('div', { className: 'brd-popup-actions brd-action-footer' }, [
      actionButton('취소', () => modal.close(), { className: 'button button-secondary', signal: controller.signal }),
      actionButton(`【${label}】`, async () => {
        if (['HIDE', 'DELETE', 'REJECT'].includes(action) && reason.value.trim().length < 10) {
          void toast('사유를 10~200자로 입력해 주세요.')
          reason.focus()
          return
        }
        if (!context.preview) {
          try {
            const result = await call('admin/posts/status', { method: 'PATCH', body: {
              action, reason: reason.value.trim(), notify_yn: body.querySelector('input[type=checkbox]').checked ? 'Y' : 'N',
              items: targets.map(({ id, version }) => ({ id, version })),
            } })
            modal.close()
            await loadPosts()
            void toast(`성공 ${result.success_cnt}건, 실패 ${result.fail_cnt}건`)
          } catch (error) { void toast(error.message) }
          return
        }
        targets.forEach((target) => {
          if (action === 'DELETE') target.status = '삭제'
          if (action === 'HIDE') target.status = '숨김'
          if (action === 'RESTORE' || action === 'APPROVE') target.status = '게시'
          if (action === 'REJECT') target.status = '반려'
        })
        modal.close()
        renderPosts()
        void toast(`${label} 처리가 완료되었습니다.`)
      }, { className: action === 'DELETE' ? 'button button-danger' : 'button', signal: controller.signal }),
    ]))
    modal.open(`⑨-3 게시물 ${label} 확인`, body)
  }

  async function openBoardHistory(board) {
    if (!context.preview) {
      try {
        const data = await call(`admin/boards/${encodeURIComponent(board.id)}/histories`)
        openHistoryPopup('게시판 변경 이력', board.name, data.content.map((item) =>
          [item.created_at, item.action_code, item.after_val, item.change_reason, item.created_by]))
      } catch (error) { void toast(error.message) }
      return
    }
    const history = [
      ['2026-12-01 14:20', '권한', '외부 협력사 추가(읽기)', '협력사 공지 열람 요청', '김운영'],
      ['2026-11-20 09:12', '정책', '첨부 정책 BOARD_POST, 개수 5 -> 10', '-', '김운영'],
      ['2026-11-02 18:40', '순서', '정렬순서 3 -> 2', '-', '이관리'],
      ['2026-10-15 10:00', '등록', '자유게시판 생성, 기본 권한 1행', '-', '이관리'],
    ]
    openHistoryPopup('⑨-4 게시판 변경 이력', `[${board.name} / ${board.code}]`, history)
  }

  function openPostHistory(post) {
    openHistoryPopup('⑨-4 게시물 변경 이력', `[${state.board.name} / POST ${post.id}]`, [
      ['2026-11-24 15:00', '댓글', '광고성 댓글 숨김', '운영 정책 위반', '김운영'],
      ['2026-11-24 12:50', '수정', '본문 수정(1,240 -> 1,310 byte)', '-', '김민수'],
      ['2026-11-24 12:35', '등록', '게시물 등록', '-', '김민수'],
    ])
  }

  function openHistoryPopup(title, subtitle, rows) {
    const table = element('table', { className: 'brd-history-table' })
    const head = element('tr')
    ;['처리일시', '유형', '변경 내용', '사유', '처리자'].forEach((text) => head.append(element('th', { text })))
    table.append(element('thead', {}, [head]))
    const tbody = element('tbody')
    rows.forEach((values) => tbody.append(element('tr', {}, values.map((value) => element('td', { text: value })))))
    table.append(tbody)
    modal.open(`${title}  ${subtitle}`, element('div', { className: 'brd-history-popup' }, [
      element('div', { className: 'brd-history-scroll' }, [table]),
      element('div', { className: 'brd-history-footer' }, [
        element('span', { text: `총 ${rows.length}건` }),
        actionButton('닫기', () => modal.close(), { className: 'button button-secondary', signal: controller.signal }),
      ]),
    ]))
  }

  function openUnmaskPopup(post) {
    const body = element('div', { className: 'brd-unmask-popup' })
    const reason = element('input', { className: 'form-control', attrs: { type: 'text', maxlength: '200', value: '신고 접수(민원 2026-1124-03) 처리를 위한 작성자 확인' } })
    const target = element('div', { className: 'brd-unmask-result', text: `표시 작성자  ${post.authorMasked} (${post.department})` })
    body.append(
      element('p', { text: `대상 게시물  [${state.board.name}] POST ${post.id}  ${post.title}` }),
      target,
      element('label', { className: 'brd-unmask-reason' }, [element('span', { text: '* 확인 사유' }), reason]),
      element('p', { className: 'brd-unmask-warning', text: '! 확인 기록(확인자, 일시, 사유, 대상)은 개인정보 열람 로그에 남고 감사자가 조회합니다.' }),
      element('div', { className: 'brd-popup-actions brd-action-footer' }, [
        actionButton('취소', () => modal.close(), { className: 'button button-secondary', signal: controller.signal }),
        actionButton('확인', () => {
          target.textContent = `작성자  ${post.author} (${post.department}, 사번 2019****)`
          void toast('작성자 확인 기록을 저장했습니다.')
        }, { className: 'button', signal: controller.signal }),
      ]),
    )
    modal.open('⑨-5 작성자 확인', body)
  }

  return () => controller.abort()
}


/**
 * @name mount
 * @description 게시판 관리(CSM_BRD_MGT): [게시판 설정] [게시물·댓글 관리] 두 탭. 설계서 ② 참고.
 * @param {Object} context - 라우터가 전달한 컨테이너·미리보기·신호·라우트
 * @returns {Function} 정리 함수
 */
export function mount(context) {
  const root = element('div', { className: 'portal-page brd-mgt-root' })
  const body = element('div')
  let dispose = () => {}
  let setup = null
  const tabs = [{ key: 'SETUP', title: '게시판 설정' }, { key: 'POSTS', title: '게시물·댓글 관리' }]
  const tabBar = element('div', { className: 'role-tabs standard-tabs', attrs: { role: 'tablist', 'aria-label': '게시판 관리 탭' } })
  function show(key, boardCode) {
    dispose()
    dispose = () => {}
    tabBar.replaceChildren(...tabs.map((tab) => {
      const node = actionButton(tab.title, () => show(tab.key), { className: `button role-tab${tab.key === key ? ' is-active' : ''}` })
      node.setAttribute('role', 'tab'); node.setAttribute('aria-selected', String(tab.key === key))
      return node
    }))
    body.replaceChildren()
    if (key === 'SETUP') {
      setup = createBoardSetup({ signal: context.signal, request: context.request, preview: context.preview, goPosts: (code) => show('POSTS', code) })
      body.append(setup.node)
      if (boardCode) setup.select(boardCode)
    } else {
      const inner = element('div')
      body.append(inner)
      const result = mountPosts({ ...context, container: inner, boardCode })
      if (typeof result === 'function') dispose = result
    }
  }
  root.append(tabBar, body)
  context.container.append(root)
  show('SETUP')
  return () => dispose()
}
