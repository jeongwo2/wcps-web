/**
 * @fileName brd-post-screen.js
 * @description 업무 게시판 글을 조회·작성·수정·삭제하고 댓글을 관리한다.
 * @see 소통·알림 > 업무 게시판 (CMN_BRD_POST)
 * @중요기능 게시판·키워드 검색, 페이징, 본인 글 수정·삭제, 댓글 등록·삭제
 * @dependencies ../../features/portal/portal-service.js, ../../common/dom.js
 *               ../../components/form/button.js, ../../components/form/form-field.js
 *               ../../components/ui/modal.js, ../../components/kit/screen-kit.js
 * @연계API portal/boards (게시판, 게시글, 댓글); 미리보기는 메모리 데이터
 * @history 2026.11.14 화면 신규 구현
 */
import { createPortalService } from '../../features/portal/portal-service.js'
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { formInput, selectControl, wrappedFormField } from '../../components/form/form-field.js'
import { createModal } from '../../components/ui/modal.js'
import { createFeedback, dataGrid, pageHeader, PAGE_SIZE_OPTIONS, renderPagination } from '../../components/kit/screen-kit.js'
import { getSession } from '../../core/auth/session.js'
import { bindBoardTabs, boardLocation, selectBoardTab } from './board-location.js'
import { boardAttachments } from './board-attachments.js'

const defaults = { page: 1, size: 10, boardId: '', keyword: '', category: '', searchType: 'titleBody', mineOnly: false, hasFile: false, sort: 'latest', post_id: 0 }

/**
 * @name mount
 * @param {Object} options - 컨테이너, 미리보기 여부, 취소 신호와 라우트
 * @returns {Function} 화면 종료 시 사용하는 정리 함수
 */
export function mount({ container, preview, signal, route, request }) {
  const service = createPortalService({ preview, request, signal })
  const feedback = createFeedback()
  const modal = createModal()
  const location = boardLocation(defaults)
  const state = { ...defaults, ...location.read(), boards: [], rows: [], totalCount: 0, totalPages: 0, selectedId: null }
  const user = getSession().user
  const identity = preview ? 'preview' : (user?.loginId || user?.id)
  const draftKey = identity ? `wcps:CMN_BRD_POST:draft:${identity}` : null
  const seen = new Set()
  const boardPolicies = new Map()
  let listScroll = 0
  let returnId = null
  let localDetail = false
  let draftTimer
  let savePendingDraft
  let disposed = false
  let loadVersion = 0
  let detailVersion = 0

  const keyword = formInput('search', { id: 'post-keyword', attrs: { maxlength: '100', placeholder: '제목 또는 내용을 입력해 주세요' } })
  const channels = element('div', { className: 'notice-board__scopes', attrs: { role: 'tablist', 'aria-label': '게시판 채널' } })
  const boardDescription = element('p', { className: 'community-board__description', text: '조회 가능한 게시판을 선택해 주세요.', attrs: { role: 'status' } })
  const searchType = selectControl('post-search-type', [
    { value: 'titleBody', label: '제목+내용' },
    { value: 'title', label: '제목' },
    { value: 'author', label: '작성자' },
    { value: 'comment', label: '댓글 내용' },
  ], { value: 'titleBody' })
  const categorySelect = selectControl('post-category', [
    { value: '', label: '말머리 전체' },
    { value: '잡담', label: '잡담' },
    { value: '질문', label: '질문' },
    { value: '정보공유', label: '정보공유' },
    { value: '칭찬', label: '칭찬' },
  ])
  const mineOnly = element('input', { attrs: { type: 'checkbox', id: 'post-mine-only' } })
  const hasFile = element('input', { attrs: { type: 'checkbox', id: 'post-has-file' } })
  const sort = selectControl('post-sort', [
    { value: 'latest', label: '최신순' },
    { value: 'views', label: '조회순' },
    { value: 'likes', label: '추천순' },
  ], { value: 'latest' })
  const searchForm = element('form', { className: 'notice-board__search community-board__search', attrs: { 'aria-label': '게시글 검색' } }, [
    channels,
    boardDescription,
    element('div', { className: 'community-search-fields' }, [
      wrappedFormField('검색 구분', searchType),
      wrappedFormField('검색어', keyword, { className: 'form-field community-search-keyword' }),
      wrappedFormField('말머리', categorySelect),
    ]),
    element('div', { className: 'community-search-bottom' }, [
      element('label', { className: 'community-board__quick-filter' }, [mineOnly, element('span', { text: '내가 쓴 글만' })]),
      element('label', { className: 'community-board__quick-filter' }, [hasFile, element('span', { text: '첨부 있는 글만' })]),
      element('div', { className: 'search-actions' }, [
        actionButton('초기화', () => {
          keyword.value = ''
          searchType.value = 'titleBody'
          categorySelect.value = ''
          mineOnly.checked = false
          hasFile.checked = false
          sort.value = 'latest'
          Object.assign(state, defaults)
          channels.querySelector('button')?.click()
        }, { signal, className: 'button button-secondary' }),
        element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } }),
      ]),
    ]),
  ])
  const listBox = element('div', { attrs: { 'aria-live': 'polite' } })
  const count = element('p', { className: 'muted', attrs: { role: 'status' } })
  const footer = element('div', { className: 'list-footer' })
  const detailBox = element('div', { className: 'portal-detail' })
  const editorBox = element('div', { className: 'community-board__editor' })
  const writeButton = actionButton('글쓰기', () => openEditor(), { signal, className: 'button', attrs: { disabled: '' } })
  const searchSection = searchForm
  const listTitle = element('h2', { text: '게시글 목록', attrs: { tabindex: '-1' } })
  const listHeading = element('div', {}, [listTitle, count])
  const sortWrapper = element('div', { className: 'community-board__sort' }, [wrappedFormField('정렬', sort)])
  const listSection = element('section', { className: 'panel community-board__list-panel' }, [
    element('div', { className: 'panel-heading community-board__list-heading' }, [listHeading, element('div', { className: 'community-board__list-actions' }, [sortWrapper, writeButton])]), listBox, footer,
  ])
  const detailSection = element('section', { className: 'panel', attrs: { hidden: '' } }, [detailBox])
  const editorSection = element('section', { className: 'panel community-board__editor-panel', attrs: { hidden: '' } }, [editorBox])

  container.append(element('div', { className: 'portal-page community-board' }, [
    ...pageHeader(route, '업무 관련 의견과 질문을 게시판에서 나눕니다.', preview),
    feedback.node,
    searchSection, listSection, detailSection, editorSection,
    modal.element,
  ]))

  /**
   * @description 게시판 식별자에 해당하는 게시판 이름을 현재 목록에서 찾는다.
   * @사용처 같은 파일의 render(), renderDetail().
   */
  const boardName = (id) => state.boards.find((item) => item.id === id)?.name || ''
  const isMasked = (post) => post.private && !post.mine && (preview || !post.authorName)
  const writableBoards = () => state.boards.filter((item) => item.canWrite !== false)

  async function getPolicy(id) {
    const item = state.boards.find((board) => String(board.id) === String(id))
    if (!item?.scopeType || preview) return null
    if (!boardPolicies.has(item.id)) boardPolicies.set(item.id, await service.getBoardInfo(item.id))
    return boardPolicies.get(item.id)
  }

  const formatPostDate = (value) => {
    const text = String(value || '')
    if (!text) return '-'
    const date = new Date(`${text.slice(0, 10)}T00:00:00+09:00`)
    if (Number.isNaN(date.getTime())) return text.slice(0, 10)
    const weekdays = ['일', '월', '화', '수', '목', '금', '토']
    const weekday = weekdays[date.getDay()]
    const today = new Date()
    if (text.includes('T') && text.slice(0, 10) === `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`) return text.slice(11, 16)
    if (date.getFullYear() === today.getFullYear()) return `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}(${weekday})`
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  }

  /**
   * @description 현재 조회 결과와 선택·페이지 상태를 목록 영역에 반영한다.
   * @사용처 같은 파일의 open(), load().
   */
  function renderList() {
    listBox.replaceChildren(dataGrid([
      { title: '번호', render: (row) => row.fixed ? '고정' : String(row.id) },
      { title: '말머리', render: (row) => row.category || '일반' },
      { title: '제목', render: (row) => {
        if (isMasked(row)) {
          return element('span', { className: 'community-board__private-title', text: '🔒 (비공개 글입니다.)' })
        }
        const titleText = `${row.title}${row.commentCount ? ` [${row.commentCount}]` : ''}`
        const title = element('span', { className: 'community-board__title-content' })
        title.append(actionButton(titleText, () => void open(row.id), {
          signal, className: 'notice-board__title', attrs: { 'data-post-id': row.id },
        }))
        if (row.hasFile) title.append(element('small', { className: 'community-board__title-mark', text: '[첨부]' }))
        if (row.isNew && !seen.has(row.id)) title.append(element('small', { className: 'community-board__title-mark', text: '[새 글]' }))
        return title
      } },
      { title: '작성자', render: (row) => isMasked(row) ? '-' : `${row.authorName || '-'}${row.mine || row.author === 0 ? ' (나)' : row.department ? ` (${row.department})` : ''}` },
      { title: '작성일', render: (row) => formatPostDate(row.createdAt) },
      { title: '조회', render: (row) => isMasked(row) ? '-' : String(row.views ?? 0) },
      { title: '추천', render: (row) => isMasked(row) ? '-' : String(row.likeCount ?? 0) },
    ], state.rows, { caption: '게시글 목록', emptyText: '게시글이 없습니다.', rowKey: (row) => row.id, selectedKey: state.selectedId }))
    const activeTab = channels.querySelector('[aria-selected="true"]')?.textContent?.trim() || '게시판'
    const totalPages = Math.max(1, state.totalPages)
    count.textContent = `${activeTab} 총 ${state.totalCount.toLocaleString('ko-KR')}건 (${state.page} / ${totalPages} 페이지)`
    renderPagination(footer, { page: state.page, totalPages: state.totalPages, size: state.size }, (page) => {
      state.page = page
      void load()
    }, (size) => {
      state.size = size
      state.page = 1
      void load()
    }, signal, { className: 'pagination-footer list-footer', ariaLabel: '게시글 목록 페이지' })
  }

  /**
   * @description 선택 항목의 내용을 읽어 상세 영역 또는 대화상자를 연다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  async function open(id, fromHistory = false) {
    const row = state.rows.find((item) => item.id === id)
    if (row && isMasked(row)) {
      feedback.show('비공개 글은 작성자와 게시판 관리자만 볼 수 있습니다.', true)
      return
    }
    const current = ++detailVersion
    detailBox.setAttribute('aria-busy', 'true')
    try {
      const post = await service.getPost(id)
      if (disposed || signal?.aborted || current !== detailVersion) return
      if (!state.selectedId && !fromHistory) {
        listScroll = window.scrollY
        returnId = id
        localDetail = true
        state.post_id = id
        location.write(state, true)
      } else if (!fromHistory && state.selectedId !== id) {
        state.post_id = id
        location.write(state)
      }
      state.selectedId = id
      seen.add(id)
      state.rows = state.rows.map((item) => item.id === id ? { ...item, views: post.views, commentCount: post.commentCount ?? post.comments.length, likeCount: post.likeCount } : item)
      renderDetail(post)
      renderList()
      searchSection.hidden = true
      listSection.hidden = true
      detailSection.hidden = false
      detailBox.querySelector('h3')?.focus({ preventScroll: true })
      return true
    } catch (error) {
      if (!disposed && !signal?.aborted && current === detailVersion) feedback.show(error.message, true)
      return false
    } finally {
      if (current === detailVersion) detailBox.removeAttribute('aria-busy')
    }
  }

  function closeDetail(fromHistory = false) {
    if (fromHistory !== true && localDetail) {
      window.history.back()
      return
    }
    ++detailVersion
    localDetail = false
    state.post_id = 0
    const id = returnId ?? state.selectedId
    state.selectedId = null
    location.write(state)
    editorSection.hidden = true
    detailSection.hidden = true
    searchSection.hidden = false
    listSection.hidden = false
    renderList()
    const title = [...listBox.querySelectorAll('[data-post-id]')].find((node) => node.dataset.postId === String(id))
    const focusTarget = title || listTitle
    focusTarget.focus({ preventScroll: true })
    window.scrollTo({ top: listScroll, behavior: 'instant' })
  }

  /**
   * @description 선택한 항목의 상세 내용과 가능한 동작을 표시한다.
   * @사용처 같은 파일의 open().
   */
  function renderDetail(post) {
    // 작성자 본인 여부는 서버 권한 검사가 최종 기준이며, 화면은 버튼 노출만 제어한다.
    const mine = preview ? post.author === 0 : post.mine
    const actions = element('span', { className: 'toolbar-group' })
    if (mine && post.status !== 'BLIND') {
      actions.append(
        actionButton('수정', () => openEditor(post), { signal }),
        actionButton('삭제', async () => {
          if (!globalThis.confirm(`선택한 게시글 1건을 삭제하시겠습니까?\n제목: ${post.title}`)) return
          if (!(await run(() => service.deletePost(post.id, post.updatedAt), '삭제했습니다.'))) return
          closeDetail()
        }, { signal, className: 'text-button danger-link' }),
      )
    }
    const comment = element('textarea', { className: 'form-control', attrs: { id: 'post-comment', maxlength: '1000', rows: '3', 'aria-describedby': 'post-comment-count' } })
    const commentCount = element('span', { className: 'community-board__comment-count', attrs: { id: 'post-comment-count', 'aria-live': 'polite' }, text: '0 / 1,000자' })
    comment.addEventListener('input', () => {
      commentCount.textContent = `${comment.value.length} / 1,000자`
    }, { signal })
    let parentCommentId
    const replyStatus = element('span', { attrs: { role: 'status' } })
    const cancelReply = actionButton('답글 취소', () => {
      parentCommentId = undefined
      replyStatus.textContent = ''
      cancelReply.hidden = true
      registerComment.textContent = '댓글 등록'
      comment.focus()
    }, { signal })
    cancelReply.hidden = true
    const registerComment = actionButton('댓글 등록', async () => {
      if (!comment.value.trim()) {
        feedback.show('댓글 내용을 입력해 주세요.', true)
        comment.focus()
        return
      }
      registerComment.disabled = true
      try {
        await run(async () => {
          await service.addComment(post.id, comment.value, parentCommentId)
          await open(post.id)
        }, parentCommentId ? '답글을 등록했습니다.' : '댓글을 등록했습니다.')
      } finally {
        registerComment.disabled = false
      }
    }, { signal, className: 'button' })
    comment.addEventListener('keydown', (event) => {
      if (!event.isComposing && event.ctrlKey && event.key === 'Enter') {
        event.preventDefault()
        registerComment.click()
      }
    }, { signal })
    const renderComment = (item) => {
      const content = element('p', { className: 'portal-body', text: item.removed ? '삭제된 댓글입니다.' : item.body })
      const row = element('li', { className: 'portal-item' }, [
        element('span', { className: 'portal-item-title', text: `${item.parentId ? '답글 · ' : ''}${item.authorName || '작성자 숨김'} · ${formatPostDate(item.createdAt)}` }),
        content,
      ])
      if (item.removed) return row
      if (!preview && !item.parentId && post.commentAllowed) row.append(actionButton('답글', () => {
        parentCommentId = item.id
        replyStatus.textContent = `${item.authorName || '작성자'}님의 댓글에 답글을 씁니다.`
        cancelReply.hidden = false
        registerComment.textContent = '답글 등록'
        comment.focus()
      }, { signal }))
      if (!(preview ? item.author === 0 : item.mine)) return row
      if (item.version) row.append(actionButton('수정', () => {
        if (row.querySelector('textarea')) return
        const field = element('textarea', { className: 'form-control', attrs: { maxlength: '1000', rows: '3', 'aria-label': '댓글 수정' } })
        field.value = item.body
        const edit = element('div', {}, [field, actionButton('수정 완료', async () => {
          if (!field.value.trim()) {
            feedback.show('댓글 내용을 입력해 주세요.', true)
            field.focus()
            return
          }
          await run(async () => { await service.updateComment(post.id, item.id, field.value, item.version); await open(post.id) }, '댓글을 수정했습니다.')
        }, { signal, className: 'button' }), actionButton('취소', () => { edit.remove(); content.hidden = false }, { signal })])
        content.hidden = true
        row.append(edit)
        field.focus()
      }, { signal }))
      row.append(actionButton('삭제', () => {
        if (window.confirm('댓글을 삭제하시겠습니까?')) void run(async () => {
          await service.deleteComment(post.id, item.id, item.version)
          await open(post.id)
        }, '댓글을 삭제했습니다.')
      }, { signal, className: 'text-button danger-link' }))
      return row
    }
    const commentList = element('ul', { className: 'simple-list simple-list-divided' }, post.comments.map(renderComment))
    let cursor = post.comments.at(-1)?.id
    const moreComments = actionButton('댓글 더 보기', async () => {
      moreComments.disabled = true
      try {
        const result = await service.listPostComments(post.id, cursor)
        if (disposed || state.selectedId !== post.id) return
        const rows = result.list.map(renderComment)
        commentList.append(...rows)
        cursor = result.nextCursor
        moreComments.hidden = !cursor
        if (rows.length) {
          rows[0].tabIndex = -1
          rows[0].focus({ preventScroll: true })
        }
      } catch (error) {
        if (!disposed) feedback.show(error.message, true)
      } finally {
        moreComments.disabled = false
      }
    }, { signal, className: 'button button-secondary' })
    moreComments.hidden = preview || !cursor || !(post.commentCount > post.comments.length)
    const canLike = !mine && (preview || typeof post.liked === 'boolean') && (!post.status || post.status === 'NORMAL')
    const likeButton = actionButton(`추천 ${post.likeCount ?? 0}`, async () => {
      likeButton.disabled = true
      try {
        const result = await service.togglePostLike(post.id, post.liked)
        if (disposed || state.selectedId !== post.id) return
        Object.assign(post, result)
        likeButton.textContent = `추천 ${post.likeCount}`
        likeButton.setAttribute('aria-pressed', String(post.liked))
        state.rows = state.rows.map((item) => item.id === post.id ? { ...item, likeCount: post.likeCount } : item)
        renderList()
        feedback.show(post.liked ? '게시글을 추천했습니다.' : '추천을 취소했습니다.')
      } catch (error) {
        if (!disposed) feedback.show(error.message, true)
      } finally {
        likeButton.disabled = false
      }
    }, {
      signal, className: 'button button-secondary',
      attrs: { 'aria-pressed': String(Boolean(post.liked)), disabled: canLike ? undefined : '' },
    })
    detailBox.replaceChildren(
      element('div', { className: 'panel-heading community-board__detail-heading' }, [
        element('div', { className: 'community-board__detail-title' }, [
          element('div', { className: 'community-board__detail-badges' }, [
            element('span', { className: 'status-badge', text: boardName(post.boardId) || '게시판' }),
            element('span', { className: 'status-badge is-important', text: post.category || '일반' }),
          ]),
          element('h3', { className: 'section-title', text: post.title, attrs: { tabindex: '-1' } }),
        ]),
        actions,
      ]),
      element('p', { className: 'muted', text: `작성자 ${post.authorName || '-'}${post.department ? ` (${post.department})` : ''} · 작성일시 ${formatPostDate(post.createdAt)} · 조회 ${post.views ?? 0} · 추천 ${post.likeCount ?? 0}` }),
      element('p', { className: 'portal-body', text: post.body }),
      ...(post.files?.length ? [boardAttachments(post.files, { service, modal, feedback, signal })] : []),
      element('div', { className: 'community-board__recommend' }, [
        likeButton,
        element('span', { className: 'muted', text: mine ? '내 글에는 추천할 수 없습니다.' : canLike ? '다시 누르면 추천을 취소합니다.' : '이 게시글에는 추천할 수 없습니다.' }),
      ]),
      element('section', { className: 'panel section-gap', attrs: { 'aria-label': '게시글 댓글' } }, [
      element('div', { className: 'panel-heading' }, [element('h3', { className: 'section-title', text: `댓글 ${post.commentCount ?? post.comments.length}` })]),
      commentList, moreComments,
      ...(post.commentAllowed === false ? [] : [
        replyStatus, cancelReply, wrappedFormField('댓글 작성', comment),
        element('div', { className: 'community-board__comment-actions' }, [commentCount, registerComment]),
      ]),
      ]),
      element('div', { className: 'search-actions section-gap' }, [
        ...[[post.prevPost, '이전 글'], [post.nextPost, '다음 글']].filter(([neighbor]) => neighbor)
          .map(([neighbor, label]) => actionButton(`${label} · ${neighbor.title}`, () => void open(neighbor.id), { signal, className: 'button button-secondary' })),
        actionButton('목록으로', closeDetail, { signal, className: 'button button-secondary' }),
      ]),
    )
  }

  /**
   * @description 선택한 항목 또는 신규 항목의 입력 팝업을 열고 저장 동작을 연결한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  function openEditor(post, serverDraft) {
    const available = writableBoards()
    if (!available.length) {
      feedback.show('이용 가능한 게시판이 없습니다.', true)
      return
    }
    const select = selectControl('post-board', available.map((item) => ({ value: String(item.id), label: item.name })), {
      value: post || serverDraft ? String((post || serverDraft).boardId) : available.some((item) => String(item.id) === state.boardId) ? state.boardId : String(available[0].id),
      attrs: post || serverDraft ? { disabled: '' } : {},
    })
    select.required = true
    const department = selectControl('post-department', [{ value: '', label: '게시부서 연동 준비 중' }], { attrs: { disabled: '' } })
    const departmentField = wrappedFormField('게시부서', department)
    const category = selectControl('post-editor-category', [{ value: '', label: post?.category || '말머리 연동 준비 중' }], { attrs: { disabled: '' } })
    let attachments = [...((post || serverDraft)?.files || [])]
    let fileGroupId = attachments[0]?.fileGrpId
    let filesChanged = false
    let fileLimit = 10
    let allowUpload = false
    let uploading = false
    let saving = false
    const fileTypes = ['pdf', 'hwp', 'hwpx', 'docx', 'xlsx', 'pptx', 'jpg', 'png', 'zip']
    const picker = element('input', {
      attrs: { type: 'file', multiple: '', hidden: '', accept: fileTypes.map((extension) => `.${extension}`).join(',') },
    })
    const pickFiles = actionButton('파일 선택', () => picker.click(), { signal, className: 'button button-secondary', attrs: { disabled: '' } })
    const attachmentTitle = element('h3')
    const attachmentList = element('ul', { className: 'simple-list simple-list-divided' })
    const attachmentHint = element('p', { className: 'muted', attrs: { role: 'status' } })
    const titleLimit = preview ? 250 : 100
    const bodyLimit = preview ? 500000 : 2000
    const title = formInput('text', { id: 'post-title', value: (post || serverDraft)?.title || '', attrs: { maxlength: String(titleLimit), required: '', 'aria-describedby': 'post-title-count post-title-error' } })
    const body = element('textarea', { className: 'form-control', attrs: { id: 'post-body', ...(preview ? {} : { maxlength: String(bodyLimit) }), rows: '12', required: '', 'aria-describedby': 'post-body-count post-body-error' } })
    body.value = (post || serverDraft)?.body || ''
    const message = createFeedback()
    function renderFiles() {
      attachmentTitle.textContent = `첨부파일 (${attachments.length} / ${fileLimit}개)`
      pickFiles.disabled = !allowUpload || uploading || saving || attachments.length >= fileLimit
      attachmentList.replaceChildren(...attachments.map((file) => element('li', { className: 'portal-item' }, [
        element('span', { text: file.name }),
        actionButton('제거', () => {
          if (uploading || saving) return
          attachments = attachments.filter((item) => item.fileId !== file.fileId)
          filesChanged = true
          renderFiles()
        }, { signal, attrs: { 'aria-label': `${file.name} 제거`, disabled: uploading || saving ? '' : undefined } }),
      ])))
      attachmentHint.textContent = uploading ? '첨부파일을 올리고 있습니다.' : allowUpload
        ? '파일을 선택하거나 작성 칸에 화면 캡처를 붙여넣으세요. 파일당 최대 20MB입니다.'
        : '이 작성 상태에서는 새 첨부파일을 추가할 수 없습니다.'
    }
    async function uploadFiles(files) {
      if (!allowUpload || uploading || saving || !files.length) return
      if (files.length + attachments.length > fileLimit) {
        message.show(`첨부파일은 ${fileLimit}개까지 올릴 수 있습니다.`, true)
        return
      }
      const invalid = files.find((file) => !fileTypes.includes(file.name.split('.').pop().toLowerCase())
        || !file.size || file.size > 20 * 1024 * 1024)
      if (invalid) {
        message.show(`${invalid.name} 파일의 형식이나 용량을 확인해 주세요. 파일당 최대 20MB입니다.`, true)
        return
      }
      uploading = true
      select.disabled = true
      renderFiles()
      try {
        for (const file of files) {
          const uploaded = await service.uploadAttachment(file, fileGroupId)
          if (disposed) return
          fileGroupId = uploaded.fileGrpId
          attachments.push(uploaded)
          filesChanged = true
        }
        message.show('첨부파일을 추가했습니다.')
      } catch (error) {
        if (!disposed) message.show(error.message, true)
      } finally {
        uploading = false
        select.disabled = Boolean(post || serverDraft)
        picker.value = ''
        if (!disposed) renderFiles()
      }
    }
    picker.addEventListener('change', () => void uploadFiles([...picker.files]), { signal })
    body.addEventListener('paste', (event) => {
      if (!allowUpload) return
      const images = [...(event.clipboardData?.files || [])].filter((file) => ['image/png', 'image/jpeg'].includes(file.type))
      if (!images.length) return
      event.preventDefault()
      void uploadFiles(images)
    }, { signal })
    renderFiles()
    const draftStatus = element('p', { className: 'muted community-board__draft-hint', attrs: { role: 'status' },
      text: '작성 내용은 이 탭에 자동 저장됩니다.' })
    if (!post && !serverDraft && draftKey) {
      try {
        const draft = JSON.parse(window.sessionStorage.getItem(draftKey))
        if (draft && available.some((item) => String(item.id) === draft.boardId)) {
          select.value = draft.boardId
          title.value = draft.title
          body.value = draft.body
          draftStatus.textContent = '임시저장한 내용을 불러왔습니다.'
        }
      } catch {
        draftStatus.textContent = '이 브라우저에서 임시저장을 사용할 수 없습니다.'
      }
    }
    const saveDraft = () => {
      clearTimeout(draftTimer)
      savePendingDraft = undefined
      if (!draftKey || post) return
      try {
        if (title.value.trim() || body.value.trim()) {
          window.sessionStorage.setItem(draftKey, JSON.stringify({ boardId: select.value, title: title.value, body: body.value }))
          draftStatus.textContent = '임시저장했습니다. 이 탭에서 이어서 작성할 수 있습니다.'
        } else {
          window.sessionStorage.removeItem(draftKey)
          draftStatus.textContent = '작성 내용은 이 탭에 자동 저장됩니다.'
        }
      } catch {
        draftStatus.textContent = '임시저장하지 못했습니다. 작성 내용을 확인해 주세요.'
      }
    }
    const showServerDrafts = !post && !preview && available.some((item) => item.scopeType)
    const draftList = actionButton('임시저장 글', async () => {
      if (saving || uploading) return
      draftList.disabled = true
      try {
        const drafts = await service.listPostDrafts()
        if (disposed || editorSection.hidden) return
        modal.open('임시저장 글', drafts.length ? element('ul', { className: 'simple-list simple-list-divided' }, drafts.map((draft) =>
          element('li', {}, [actionButton(`${draft.title} · ${formatPostDate(draft.updatedAt)}`, async () => {
            if ((title.value || body.value || filesChanged) && !window.confirm('현재 편집기를 닫고 선택한 임시저장 글을 열겠습니까?')) return
            try {
              const saved = await service.getPost(draft.id)
              if (disposed || !modal.element.open) return
              savePendingDraft?.()
              modal.close()
              openEditor(undefined, saved)
            } catch (error) {
              modal.close()
              message.show(error.message, true)
            }
          }, { signal, className: 'text-button' })]))) : element('p', { text: '서버에 임시저장한 글이 없습니다.' }))
      } catch (error) {
        if (!disposed) message.show(error.message, true)
      } finally {
        draftList.disabled = false
      }
    }, { signal, className: 'button button-secondary' })
    const draftButton = actionButton('임시저장', async () => {
      if (!showServerDrafts || !title.value.trim()) {
        saveDraft()
        return
      }
      if (saving || uploading) return
      saveDraft()
      saving = true
      draftButton.disabled = true
      try {
        const saved = await service.savePostDraft(serverDraft?.id, editorInput())
        if (disposed) return
        serverDraft = { ...serverDraft, id: saved.id, updatedAt: saved.version, boardId: select.value }
        select.disabled = true
        filesChanged = false
        allowUpload = false
        draftStatus.textContent = '서버에 임시저장했습니다. 임시저장 글에서 다시 열 수 있습니다.'
      } catch (error) {
        if (!disposed) message.show(error.message, true)
      } finally {
        saving = false
        draftButton.disabled = false
        renderFiles()
      }
    }, { signal, className: 'button button-secondary' })
    draftButton.disabled = !draftKey || !(title.value.trim() || body.value.trim())
    const scheduleDraft = () => {
      if (!draftKey || post) return
      draftButton.disabled = !(title.value.trim() || body.value.trim())
      clearTimeout(draftTimer)
      savePendingDraft = saveDraft
      draftTimer = setTimeout(saveDraft, 500)
    }
    const titleCount = element('span', { className: 'community-board__editor-count', attrs: { id: 'post-title-count' } })
    const bodyCount = element('span', { className: 'community-board__editor-count', attrs: { id: 'post-body-count' } })
    const titleError = element('p', { className: 'community-board__field-error', attrs: { id: 'post-title-error', hidden: '' } })
    const bodyError = element('p', { className: 'community-board__field-error', attrs: { id: 'post-body-error', hidden: '' } })
    const byteLength = () => new TextEncoder().encode(body.value).length
    const updateCounts = () => {
      titleCount.textContent = `${title.value.length} / ${titleLimit}자`
      bodyCount.textContent = preview ? `${byteLength().toLocaleString('ko-KR')} / 500,000 byte` : `${body.value.length} / 2,000자`
    }
    const updateDepartment = () => {
      const selected = state.boards.find((item) => String(item.id) === select.value)
      departmentField.hidden = !selected?.name.includes('부서')
    }
    const clearError = (control, error) => {
      control.removeAttribute('aria-invalid')
      error.hidden = true
      error.textContent = ''
    }
    title.addEventListener('input', () => { clearError(title, titleError); updateCounts(); scheduleDraft() }, { signal })
    body.addEventListener('input', () => { clearError(body, bodyError); updateCounts(); scheduleDraft() }, { signal })
    select.addEventListener('change', () => { updateDepartment(); scheduleDraft() }, { signal })
    updateCounts()
    updateDepartment()
    const closeEditor = () => {
      if (uploading || saving) return
      if (filesChanged && !window.confirm('첨부 변경사항은 등록하거나 수정 완료할 때 반영됩니다. 화면을 닫으시겠습니까?')) return
      if (post && (title.value !== post.title || body.value !== post.body) && !window.confirm('수정한 내용을 저장하지 않고 닫으시겠습니까?')) return
      savePendingDraft?.()
      editorSection.hidden = true
      if (post) detailSection.hidden = false
      else {
        searchSection.hidden = false
        listSection.hidden = false
      }
    }
    const author = [user?.name || user?.loginId || '현재 사용자', user?.dept].filter(Boolean).join(' / ')
    const disabledOption = (id, text) => element('label', { className: 'community-board__editor-option' }, [
      element('input', { attrs: { type: 'checkbox', id, disabled: '' } }),
      element('span', { text }),
    ])
    const toolbar = element('div', { className: 'community-board__editor-toolbar', attrs: { 'aria-label': '서식 도구 (연동 준비 중)' } }, [
      ...['굵게', '기울임', '밑줄', '목록', '이미지', '링크', '취소선', '번호', '표', '코드'].map((name) =>
        element('button', { text: name, attrs: { type: 'button', disabled: '', title: '서식 편집기 연동 후 제공됩니다.' } })),
      element('button', { className: 'community-board__toolbar-more', text: '더보기', attrs: { type: 'button', disabled: '', title: '서식 편집기 연동 후 제공됩니다.' } }),
    ])
    const form = element('form', { className: 'community-board__editor-form', attrs: { novalidate: '' } }, [
      element('div', { className: 'community-board__editor-heading' }, [
        element('div', {}, [element('p', { className: 'community-board__eyebrow', text: post ? '게시글 수정' : '게시글 작성' }), element('h2', { text: post ? '게시글 수정' : '새 게시글 작성' })]),
        ...(showServerDrafts ? [draftList] : []),
        actionButton(post ? '상세로' : '목록으로', closeEditor, { signal, className: 'button button-secondary' }),
      ]),
      message.node,
      element('section', { className: 'community-board__editor-section', attrs: { 'aria-labelledby': 'post-settings-heading' } }, [
        element('div', { className: 'community-board__editor-section-heading' }, [
          element('h3', { text: '기본 설정', attrs: { id: 'post-settings-heading' } }),
          element('span', { className: 'muted', text: '* 표시는 꼭 입력해 주세요.' }),
        ]),
        element('div', { className: 'community-board__editor-settings' }, [
          wrappedFormField('게시판', select),
          departmentField,
          wrappedFormField('말머리', category),
          element('div', { className: 'community-board__editor-static' }, [
            element('span', { className: 'form-field-label', text: '작성자' }),
            element('span', { text: author }),
          ]),
          element('div', { className: 'community-board__editor-static community-board__editor-comments' }, [
            element('span', { className: 'form-field-label', text: '댓글' }),
            element('span', { className: 'muted', text: '댓글 설정 연동 준비 중' }),
          ]),
          element('div', { className: 'community-board__editor-options' }, [
            disabledOption('post-private', '비공개 글로 쓰기 (기능 연동 준비 중)'),
            disabledOption('post-anonymous', '익명으로 쓰기 (기능 연동 준비 중)'),
          ]),
        ]),
      ]),
      element('section', { className: 'community-board__editor-section', attrs: { 'aria-labelledby': 'post-content-heading' } }, [
        element('h3', { text: '제목과 내용', attrs: { id: 'post-content-heading' } }),
        element('div', { className: 'community-board__content-field' }, [wrappedFormField('제목', title), titleCount, titleError]),
        element('div', { className: 'community-board__content-field' }, [
          element('div', { className: 'community-board__body-heading' }, [
            element('label', { text: '내용 *', attrs: { for: 'post-body' } }), bodyCount,
          ]),
          toolbar,
          element('p', { className: 'muted community-board__toolbar-hint', text: '서식 편집기는 연동 준비 중입니다. 현재 일반 텍스트로 작성합니다.' }),
          body,
          bodyError,
        ]),
        ...(!preview ? [element('p', { className: 'muted', text: '현재 등록 API는 제목 100자, 내용 2,000자까지 지원합니다.' })] : []),
      ]),
      element('section', { className: 'community-board__attachment-panel', attrs: { 'aria-label': '첨부파일' } }, [
        attachmentTitle, attachmentHint, attachmentList, picker, pickFiles,
      ]),
      element('div', { className: 'community-board__editor-actions' }, [
        actionButton('취소', closeEditor, { signal, className: 'button button-secondary' }),
        ...(!post ? [draftButton] : []),
        element('button', { className: 'button', text: post ? '수정 완료' : '등록', attrs: { type: 'submit' } }),
      ]),
      ...(!post && draftKey ? [draftStatus] : []),
    ])
    function editorInput() {
      const version = (post || serverDraft)?.updatedAt
      return {
        boardId: select.value, title: title.value, body: body.value,
        ...(version ? { version } : {}),
        ...(category.value ? { categoryName: category.value } : {}),
        ...(filesChanged && fileGroupId ? { fileGrpId: fileGroupId, fileIds: attachments.map((file) => file.fileId) } : {}),
      }
    }
    form.addEventListener('submit', async (event) => {
      event.preventDefault()
      if (saving || uploading) return
      clearError(title, titleError)
      clearError(body, bodyError)
      const invalid = !title.value.trim()
        ? [title, titleError, '제목을 입력해 주세요.']
        : !body.value.trim()
          ? [body, bodyError, '내용을 입력해 주세요.']
          : category.required && !category.value
            ? [category, message.node, '말머리를 선택해 주세요.']
            : preview && byteLength() > bodyLimit
            ? [body, bodyError, '내용은 500,000 byte 이내로 입력해 주세요.']
            : null
      if (invalid) {
        const [control, error, text] = invalid
        if (control === category) message.show(text, true)
        else {
          error.textContent = text
          error.hidden = false
        }
        control.setAttribute('aria-invalid', 'true')
        control.focus()
        return
      }
      const input = editorInput()
      saving = true
      const enabledControls = [...form.querySelectorAll('button, input, select, textarea')].filter((control) => !control.disabled)
      enabledControls.forEach((control) => { control.disabled = true })
      form.setAttribute('aria-busy', 'true')
      try {
        const id = await service.savePost((post || serverDraft)?.id, input)
        if (!post && draftKey) {
          clearTimeout(draftTimer)
          savePendingDraft = undefined
          try { window.sessionStorage.removeItem(draftKey) } catch { /* 등록 결과는 임시저장소 접근과 독립적이다. */ }
        }
        if (disposed) return
        editorSection.hidden = true
        searchSection.hidden = false
        listSection.hidden = false
        await load()
        const opened = await open(id)
        if (!disposed) feedback.show(opened
          ? (post ? '수정했습니다.' : '등록했습니다.')
          : (post ? '수정했지만 게시글을 다시 불러오지 못했습니다.' : '등록했지만 게시글을 불러오지 못했습니다.'), !opened)
      } catch (error) {
        if (!disposed) message.show(error.message, true)
      } finally {
        saving = false
        enabledControls.forEach((control) => { control.disabled = false })
        form.removeAttribute('aria-busy')
      }
    }, { signal })
    searchSection.hidden = true
    listSection.hidden = true
    detailSection.hidden = true
    editorSection.hidden = false
    editorBox.replaceChildren(form)
    title.focus()
    const applyPolicy = async () => {
      const boardId = select.value
      category.disabled = true
      category.required = false
      allowUpload = false
      renderFiles()
      try {
        const policy = await getPolicy(boardId)
        if (disposed || !policy || boardId !== select.value || editorSection.hidden) return
        category.replaceChildren(element('option', { text: '말머리 선택', attrs: { value: '' } }),
          ...(policy.categories || []).map((name) => element('option', { text: name, attrs: { value: name } })))
        category.value = (post || serverDraft)?.category || ''
        category.required = policy.categoryRequired
        category.disabled = category.options.length === 1
        allowUpload = policy.attachAllowed && !(post || serverDraft)?.files?.length
        fileLimit = policy.maxFileCount || 10
        renderFiles()
        if (!post && !title.value && !body.value) {
          title.value = policy.templateTitle || ''
          body.value = policy.templateBody || ''
          updateCounts()
        }
      } catch (error) {
        if (!disposed && boardId === select.value && !editorSection.hidden) message.show(error.message, true)
      }
    }
    select.addEventListener('change', () => void applyPolicy(), { signal })
    void applyPolicy()
  }

  /**
   * @description 업무 작업을 실행한 뒤 목록과 처리 결과 안내를 갱신한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  async function run(task, message = '') {
    try {
      await task()
      if (disposed) return
      await load()
      feedback.show(message)
      return true
    } catch (error) {
      if (!disposed) feedback.show(error.message, true)
      return false
    }
  }

  /**
   * @description 현재 조회 조건으로 데이터를 읽고 목록·상세·오류 상태를 갱신한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, run(), init().
   */
  async function load() {
    const current = ++loadVersion
    location.write(state)
    listBox.setAttribute('aria-busy', 'true')
    feedback.show('')
    try {
      const result = state.boardId ? await service.listPostPage(state) : { content: [], page: 1, totalCount: 0, totalPages: 0 }
      if (disposed || signal?.aborted || current !== loadVersion) return
      if (result.page > Math.max(1, result.totalPages)) {
        state.page = Math.max(1, result.totalPages)
        void load()
        return
      }
      Object.assign(state, { rows: result.content, page: result.page, totalCount: result.totalCount, totalPages: result.totalPages })
    } catch (error) {
      if (disposed || signal?.aborted || current !== loadVersion) return
      state.rows = []
      feedback.show(error.message, true)
      listBox.replaceChildren(actionButton('다시 조회', () => void load(), { signal, className: 'button button-secondary' }))
      footer.replaceChildren()
      detailBox.replaceChildren()
      return
    } finally {
      if (!disposed && current === loadVersion) listBox.removeAttribute('aria-busy')
    }
    renderList()
  }

  /**
   * @description 후속 조회와 편집에 필요한 선택 목록·초기 상태를 준비한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, mount().
   */
  async function init() {
    try {
      state.boards = await service.listBoards()
      if (disposed) return
      const descriptions = {
        자유게시판: '임직원이 자유롭게 의견을 나누는 공간입니다.',
        업무공유: '업무 자료와 진행 현황을 공유합니다.',
        부서게시판: '부서의 업무 소식과 의견을 나눕니다.',
      }
      const describe = (item) => descriptions[item?.name] || (item ? `${item.name}의 게시글을 확인합니다.` : '이용할 수 있는 게시판이 없습니다.')
      const selected = state.boards.find((item) => String(item.id) === state.boardId) || state.boards[0]
      state.boardId = selected ? String(selected.id) : ''
      channels.replaceChildren(...state.boards.map((item) => {
        const tab = actionButton(item.name, () => {
          selectBoardTab(channels, tab)
          state.boardId = String(item.id)
          state.page = 1
          boardDescription.textContent = describe(item)
          void load()
        }, { signal, className: 'notice-board__scope-tab', attrs: { role: 'tab', 'data-board-tab': item.name, 'data-board-id': item.id } })
        return tab
      }))
      selectBoardTab(channels, [...channels.children].find((tab) => tab.dataset.boardId === state.boardId))
      boardDescription.textContent = describe(selected)
      writeButton.disabled = writableBoards().length === 0
    } catch (error) {
      if (!disposed) {
        feedback.show(error.message, true)
        listBox.replaceChildren(actionButton('다시 조회', () => void init(), { signal, className: 'button button-secondary' }))
      }
      return
    }
    await load()
    if (state.post_id && !disposed) void open(state.post_id, true)
  }

  keyword.value = state.keyword.trim().slice(0, 100)
  state.keyword = keyword.value.length === 1 ? '' : keyword.value
  keyword.value = state.keyword
  searchType.value = state.searchType
  searchType.value = state.searchType = searchType.value || defaults.searchType
  categorySelect.value = state.category
  state.category = categorySelect.value
  mineOnly.checked = state.mineOnly
  hasFile.checked = state.hasFile
  sort.value = state.sort
  sort.value = state.sort = sort.value || defaults.sort
  if (!PAGE_SIZE_OPTIONS.includes(state.size)) state.size = defaults.size
  bindBoardTabs(channels, signal)
  window.addEventListener('popstate', () => {
    const { post_id: id } = location.read()
    savePendingDraft?.()
    if (id) {
      editorSection.hidden = true
      state.post_id = id
      void open(id, true)
    } else if (state.selectedId) closeDetail(true)
  }, { signal })

  searchForm.addEventListener('submit', (event) => {
    event.preventDefault()
    detailVersion++
    const keywordValue = keyword.value.trim()
    if (keywordValue && keywordValue.length < 2) {
      feedback.show('검색어는 2자 이상 입력해 주세요.', true)
      keyword.focus()
      return
    }
    state.page = 1
    state.keyword = keywordValue
    state.searchType = searchType.value
    state.mineOnly = mineOnly.checked
    state.hasFile = hasFile.checked
    state.sort = sort.value
    state.category = categorySelect.value
    state.selectedId = null
    detailBox.removeAttribute('aria-busy')
    detailBox.replaceChildren(element('p', { className: 'muted', text: '목록에서 게시글을 선택해 주세요.' }))
    void load()
  }, { signal })
  sort.addEventListener('change', () => {
    state.sort = sort.value
    state.page = 1
    void load()
  }, { signal })
  detailBox.append(element('p', { className: 'muted', text: '목록에서 게시글을 선택해 주세요.' }))
  void init()
  window.addEventListener('pagehide', () => savePendingDraft?.(), { signal })
  return () => { savePendingDraft?.(); disposed = true; loadVersion++; detailVersion++; if (modal.element.open) modal.close() }
}

/*
 * [코드 리뷰]
 * - 기능: 게시글 목록·작성·수정·삭제·댓글. 흐름: 검색 → 목록 → 상세 → 모달 편집 → 저장 후 재조회.
 * - 개선점: 본인 글 판단과 권한은 서버가 최종 결정한다. TODO:[개선안] 첨부파일·신고 기능
 * [초보자 핵심 개념]
 * 1) 모달 폼은 열 때마다 새로 만들고 닫으면 버려 이전 입력이 남지 않게 한다.
 * 2) 삭제처럼 되돌릴 수 없는 동작은 확인창과 성공 여부 확인 후에만 화면을 비운다.
 */
