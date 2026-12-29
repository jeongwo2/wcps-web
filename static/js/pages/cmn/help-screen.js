/**
 * @fileName help-screen.js
 * @description 문의하기 목록·상세·등록·취소 화면을 설계서 구조로 제공한다.
 * @see 소통·알림 > 문의 요청 (CMN_HELP)
 */
import { element } from '../../common/dom.js'
import { env } from '../../config/env.js'
import { pagePaths } from '../../config/page-paths.js'
import { actionButton } from '../../components/form/button.js'
import { formInput, selectControl, withAllOption, wrappedFormField } from '../../components/form/form-field.js'
import { createModal } from '../../components/ui/modal.js'
import { badge, createFeedback, dataGrid, pageHeader, renderPagination } from '../../components/kit/screen-kit.js'
import { createHelpService, inquiryCategories, inquiryStatuses } from '../../features/community/help-service.js'

export function mount({ container, preview, signal, route, request }) {
  const lifecycle = new AbortController()
  signal?.addEventListener('abort', () => lifecycle.abort(), { once: true })
  const service = createHelpService({ request, preview, signal: lifecycle.signal })
  const feedback = createFeedback()
  const modal = createModal()
  const state = {
    page: 1,
    size: 10,
    status: '',
    scope: 'MY',
    category: '',
    department: '',
    keyword: '',
    startDate: '2026-09-14',
    endDate: '2026-12-14',
    sort: 'activity',
  }
  let listVersion = 0
  let detailVersion = 0
  let disposed = false
  let listReady = false

  const scopeTabs = element('div', { className: 'help-scope-tabs', attrs: { role: 'tablist', 'aria-label': '문의 범위' } })
  const statusTabs = element('div', { className: 'help-status-tabs', attrs: { role: 'radiogroup', 'aria-label': '문의 처리 상태' } })
  const startDate = element('input', { className: 'form-control', attrs: { type: 'date', id: 'help-start-date', value: state.startDate, 'aria-label': '조회 시작일' } })
  const endDate = element('input', { className: 'form-control', attrs: { type: 'date', id: 'help-end-date', value: state.endDate, 'aria-label': '조회 종료일' } })
  const category = selectControl('help-category-filter', withAllOption(inquiryCategories))
  const department = selectControl('help-department-filter', withAllOption([
    { value: 'IT지원팀', label: 'IT지원팀' },
    { value: '인사총무팀', label: '인사총무팀' },
    { value: '경영지원팀', label: '경영지원팀' },
    { value: '총무지원팀', label: '총무지원팀' },
  ]))
  const status = selectControl('help-status-filter', withAllOption(inquiryStatuses.map((item) => ({ value: item.value, label: item.label }))))
  const keyword = formInput('search', { id: 'help-keyword', attrs: { maxlength: '100', placeholder: '제목 또는 내용을 입력해 주세요', enterkeyhint: 'search' } })
  const searchForm = element('form', { className: 'help-search-form', attrs: { 'aria-label': '문의 검색' } }, [
    element('div', { className: 'form-field form-field-triple', attrs: { role: 'group', 'aria-label': '기간' } }, [
      element('span', { className: 'form-field-label', text: '기간' }),
      element('div', { className: 'form-range' }, [
      startDate,
      element('span', { className: 'form-range-sep', text: '~' }),
      endDate,
      element('div', { className: 'help-period-shortcuts' }, [
        actionButton('1개월', () => setPeriod(1), { className: 'button button-secondary', signal: lifecycle.signal }),
        actionButton('3개월', () => setPeriod(3), { className: 'button button-secondary', signal: lifecycle.signal }),
        actionButton('6개월', () => setPeriod(6), { className: 'button button-secondary', signal: lifecycle.signal }),
        actionButton('1년', () => setPeriod(12), { className: 'button button-secondary', signal: lifecycle.signal }),
      ]),
      ]),
    ]),
    wrappedFormField('분야', category),
    wrappedFormField('담당부서', department),
    wrappedFormField('상태', status),
    wrappedFormField('제목/내용', keyword),
    element('div', { className: 'search-actions' }, [
      actionButton('초기화', resetSearch, { className: 'button button-secondary', signal: lifecycle.signal }),
      element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } }),
    ]),
  ])
  const count = element('p', { className: 'help-count', attrs: { role: 'status' }, text: '문의 목록을 불러오는 중입니다.' })
  const sort = selectControl('help-sort', [
    { value: 'activity', label: '최근 활동 순' },
    { value: 'created', label: '등록일 순' },
  ], { value: 'activity' })
  const registerButton = actionButton('문의 등록', () => openCreate(), {
    className: 'button',
    signal: lifecycle.signal,
    attrs: { disabled: '' },
  })
  const listHeading = element('div', { className: 'help-list-heading' }, [
    element('div', {}, [element('h2', { text: '내 문의 목록' }), count]),
    element('div', { className: 'help-list-tools' }, [
      element('label', { className: 'help-sort', text: '정렬' }, [sort]),
      registerButton,
    ]),
  ])
  const list = element('div', { className: 'help-list', attrs: { 'aria-live': 'polite', 'aria-busy': 'false' } })
  const footer = element('div', { className: 'help-pagination' })
  const detail = element('section', { className: 'help-detail', attrs: { hidden: '', 'aria-label': '문의 상세' } })

  const headers = pageHeader(route, '이용 중 궁금한 점이나 개선 의견을 남겨 주세요.', preview)
  const visibleTitle = headers[0].querySelector('h1')
  if (visibleTitle) {
    visibleTitle.className = 'help-page-title'
    visibleTitle.textContent = '문의하기'
  }
  container.append(element('div', { className: 'portal-page help-page' }, [
    ...headers,
    feedback.node,
    element('section', { className: 'help-intro' }, [
      element('div', {}, [
        element('p', { text: '먼저 자주 묻는 질문에서 찾아보세요. 같은 질문의 답이 바로 있을 수 있습니다.' }),
        element('p', { className: 'muted', text: '처리 기준: 평일 09:00~18:00 접수 · 보통 2영업일 안 답변(주말/공휴일 제외) · 장비 지급·권한 신청은 서비스 신청으로 접수해 주세요.' }),
      ]),
      actionButton('자주 묻는 질문 보기', () => window.location.assign(`${env.basePath}${pagePaths.CMN_FAQ.replace(/^\//, '')}`), { className: 'text-button text-button-link', signal: lifecycle.signal }),
    ]),
    element('div', { className: 'help-main-tabs' }, [scopeTabs]),
    statusTabs,
    element('section', { className: 'panel help-search-panel' }, [searchForm]),
    element('section', { className: 'panel help-list-panel' }, [listHeading, list, footer]),
    detail,
    modal.element,
  ]))

  function setPeriod(months) {
    const end = new Date(`${state.endDate}T00:00:00+09:00`)
    const start = new Date(end)
    start.setMonth(start.getMonth() - months)
    state.startDate = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`
    state.endDate = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`
    startDate.value = state.startDate
    endDate.value = state.endDate
  }

  function resetSearch() {
    state.status = ''
    state.category = ''
    state.department = ''
    state.keyword = ''
    state.startDate = '2026-09-14'
    state.endDate = '2026-12-14'
    state.page = 1
    category.value = ''
    department.value = ''
    status.value = ''
    keyword.value = ''
    startDate.value = state.startDate
    endDate.value = state.endDate
    renderStatusTabs()
    syncUrl()
    void load()
  }

  function syncUrl() {
    const url = new URL(window.location.href)
    const values = { tab: state.scope, status: state.status, cat: state.category, dept: state.department, q: state.keyword, start: state.startDate, end: state.endDate, sort: state.sort }
    Object.entries(values).forEach(([key, value]) => value ? url.searchParams.set(key, value) : url.searchParams.delete(key))
    window.history.replaceState({}, '', `${url.pathname}${url.search}`)
  }

  function renderScopeTabs() {
    scopeTabs.replaceChildren(
      ...[
        ['MY', '내 문의'],
        ['PUBLIC', '공개 문의'],
      ].map(([value, label]) => actionButton(label, () => {
        state.scope = value
        state.page = 1
        scopeTabs.querySelectorAll('[role="tab"]').forEach((tab) => tab.setAttribute('aria-selected', 'false'))
        scopeTabs.querySelector(`[data-scope="${value}"]`)?.setAttribute('aria-selected', 'true')
        syncUrl()
        void load()
      }, {
        className: 'help-scope-tab',
        signal: lifecycle.signal,
        attrs: { role: 'tab', 'aria-selected': String(state.scope === value), 'data-scope': value },
      })),
    )
  }

  function renderStatusTabs() {
    const summary = [
      { value: '', label: '전체', count: 12 },
      { value: 'RECEIVED', label: '접수', count: 1 },
      { value: 'IN_PROGRESS', label: '처리 중', count: 2 },
      { value: 'ANSWERED', label: '답변 완료', count: 3, extra: '새 답변 1' },
      { value: 'CLOSED', label: '종료', count: 5 },
      { value: 'CANCELED', label: '취소', count: 1 },
    ]
    statusTabs.replaceChildren(...summary.map((item) => {
      const label = item.extra ? `${item.label} ${item.count}, ${item.extra}` : `${item.label} ${item.count}`
      return actionButton(label, () => {
        state.status = item.value
        state.page = 1
        status.value = item.value
        renderStatusTabs()
        syncUrl()
        void load()
      }, {
        className: 'help-status-chip',
        signal: lifecycle.signal,
        attrs: { role: 'radio', 'aria-checked': String(state.status === item.value), 'data-status': item.value },
      })
    }))
  }

  function statusLabel(row) {
    const item = inquiryStatuses.find((entry) => entry.value === row.statusCode)
    if (!item) return row.statusCode
    if (item.step > 0) return `(${item.step})${item.label}`
    return '(x)취소'
  }

  function formatDate(value) {
    const date = new Date(String(value || '').slice(0, 10) + 'T00:00:00+09:00')
    if (Number.isNaN(date.getTime())) return '-'
    const names = ['일', '월', '화', '수', '목', '금', '토']
    return `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}(${names[date.getDay()]})`
  }

  function renderList(rows, totalCount) {
    if (!rows.length) {
      list.replaceChildren(element('div', { className: 'help-empty' }, [
        element('h3', { text: '등록된 문의가 없습니다.' }),
        element('p', { className: 'muted', text: 'FAQ를 먼저 확인하거나 문의를 등록해 주세요.' }),
      ]))
      count.textContent = '내 문의 총 0건'
      footer.replaceChildren()
      return
    }
    list.replaceChildren(dataGrid([
      { title: '접수번호', render: (row) => String(row.inquiryId) },
      { title: '분야', render: (row) => inquiryCategories.find((item) => item.value === row.typeCode)?.label || row.typeCode },
      { title: '담당부서', render: (row) => row.department || '-' },
      { title: '제목', className: 'help-title-column', render: (row) => element('div', { className: 'help-title-cell' }, [
        ...(row.secret ? [element('span', { className: 'help-secret-mark', text: '🔒', attrs: { 'aria-label': '비밀글', title: '비밀글' } })] : []),
        actionButton(row.title, () => void openDetail(row.inquiryId), { className: 'help-title-button', signal: lifecycle.signal }),
      ]) },
      { title: '등록일', render: (row) => formatDate(row.createdAt) },
      { title: '상태', render: (row) => badge(statusLabel(row), row.statusCode === 'ANSWERED' ? 'is-complete' : '') },
      { title: '답변일', render: (row) => row.answeredAt ? formatDate(row.answeredAt) : '-' },
      { title: '댓글', render: (row) => String(row.commentCount || 0) },
    ], rows, { caption: '내 문의 목록', emptyText: '문의가 없습니다.' }))
    count.textContent = `내 문의 총 ${totalCount}건`
  }

  async function load() {
    const version = ++listVersion
    listReady = false
    registerButton.disabled = true
    list.setAttribute('aria-busy', 'true')
    feedback.show('')
    try {
      const result = await service.list({
        page: state.page,
        size: state.size,
        status: state.status,
        keyword: state.keyword,
        category: state.category,
        department: state.department,
        startDate: state.startDate,
        endDate: state.endDate,
        sort: state.sort,
      })
      if (disposed || lifecycle.signal.aborted || version !== listVersion) return
      state.totalCount = result.totalCount
      state.totalPages = result.totalPages
      state.rows = result.content
      listReady = true
      renderList(result.content, result.totalCount)
      renderPagination(footer, { page: state.page, totalPages: state.totalPages, size: state.size }, (page) => {
        state.page = page
        syncUrl()
        closeDetail()
        void load()
      }, (size) => {
        state.size = size
        state.page = 1
        syncUrl()
        void load()
      }, lifecycle.signal, { className: 'pagination-footer list-footer', ariaLabel: '문의 목록 페이지' })
    } catch (error) {
      if (disposed || lifecycle.signal.aborted || version !== listVersion) return
      const unavailable = error.code === 'INQUIRY_UNAVAILABLE'
      count.textContent = unavailable ? '내 문의 목록을 불러올 수 없습니다.' : '내 문의 목록을 불러오지 못했습니다.'
      list.replaceChildren(element('div', { className: 'help-error' }, [
        element('p', { text: unavailable ? '문의 목록 기능을 준비하고 있습니다.' : '내 문의 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.' }),
        ...(!unavailable ? [actionButton('다시 시도', () => void load(), { className: 'button button-secondary', signal: lifecycle.signal })] : []),
        element('small', { className: 'muted', text: '추적ID 2c9e-4f10' }),
      ]))
      footer.replaceChildren()
      if (!unavailable) feedback.show('문의 목록을 불러오지 못했습니다.', true)
    } finally {
      if (!disposed && !lifecycle.signal.aborted && version === listVersion) {
        list.setAttribute('aria-busy', 'false')
        registerButton.disabled = preview ? false : !listReady
      }
    }
  }

  function closeDetail() {
    detailVersion++
    detail.hidden = true
    detail.replaceChildren()
  }

  async function openDetail(id) {
    const version = ++detailVersion
    closeDetail()
    detailVersion = version
    detail.hidden = false
    detail.setAttribute('aria-busy', 'true')
    detail.replaceChildren(element('p', { text: '문의 내용을 불러오는 중입니다.', attrs: { role: 'status' } }))
    try {
      const item = await service.get(id)
      if (disposed || lifecycle.signal.aborted || version !== detailVersion) return
      renderDetail(item)
    } catch (error) {
      if (disposed || lifecycle.signal.aborted || version !== detailVersion) return
      detail.replaceChildren(element('p', { text: error.message || '문의 내용을 불러오지 못했습니다.', attrs: { role: 'alert' } }))
    } finally {
      if (!disposed && version === detailVersion) detail.setAttribute('aria-busy', 'false')
    }
  }

  function renderDetail(item) {
    const statusInfo = inquiryStatuses.find((entry) => entry.value === item.statusCode)
    const stepItems = [
      { step: 1, label: '접수', at: item.createdAt },
      { step: 2, label: '처리 중', at: item.statusCode === 'IN_PROGRESS' || item.statusCode === 'ANSWERED' || item.statusCode === 'CLOSED' ? item.updatedAt : '' },
      { step: 3, label: '답변 완료', at: item.answer?.answeredAt || item.answeredAt },
      { step: 4, label: '종료', at: item.statusCode === 'CLOSED' ? item.updatedAt : '' },
    ]
    const progress = element('aside', { className: 'help-progress' }, [
      element('h3', { text: '진행 단계' }),
      ...stepItems.map((step) => element('div', { className: `help-progress__step ${statusInfo?.step >= step.step ? 'is-current' : ''}` }, [
        element('span', { text: statusInfo?.step >= step.step ? '(v)' : '( )' }),
        element('strong', { text: step.label }),
        element('time', { text: step.at ? formatDate(step.at) : '' }),
      ])),
      element('p', { className: 'muted', text: '답변 후 7일 동안 반응이 없으면 자동 종료됩니다.' }),
    ])
    const processInfo = element('aside', { className: 'help-process-info' }, [
      element('h3', { text: '처리 정보' }),
      element('dl', {}, [
        element('dt', { text: '담당 부서' }), element('dd', { text: item.department || '-' }),
        element('dt', { text: '담당자' }), element('dd', { text: '이*정 책임' }),
        element('dt', { text: '처리 기준' }), element('dd', { text: '2영업일' }),
        element('dt', { text: '공개 설정' }), element('dd', { text: item.secret ? '비밀글' : '공개' }),
      ]),
    ])
    const canModify = item.statusCode === 'RECEIVED'
    const canCancel = item.statusCode === 'RECEIVED' || item.statusCode === 'IN_PROGRESS'
    const actionNote = canModify ? '' : '담당자가 확인한 뒤에는 고칠 수 없습니다'
    const actions = element('div', { className: 'help-detail-actions' }, [
      actionButton('수정', () => openCreate(item), { className: 'button button-secondary', signal: lifecycle.signal, attrs: { disabled: canModify ? undefined : '', title: actionNote } }),
      actionButton('문의 취소', () => cancelInquiry(item), { className: 'button button-secondary', signal: lifecycle.signal, attrs: { disabled: canCancel ? undefined : '', title: canCancel ? '' : '답변 완료 후에는 취소할 수 없습니다' } }),
      actionButton('목록', () => { closeDetail(); listHeading.scrollIntoView() }, { className: 'button button-secondary', signal: lifecycle.signal }),
    ])
    const comments = element('section', { className: 'help-comments' }, [
      element('h3', { text: `추가 문의 (댓글 ${item.comments?.length || 0})` }),
      element('div', { className: 'help-comment-list' }, (item.comments || []).map((comment) =>
        element('article', { className: `help-comment ${comment.staff ? 'is-staff' : ''}` }, [
          element('strong', { text: comment.author }),
          comment.newAnswer ? element('span', { className: 'status-badge is-complete', text: '새 답변' }) : null,
          element('time', { text: formatDate(comment.at) }),
          element('p', { text: comment.body }),
        ]),
      )),
      item.statusCode === 'CLOSED' || item.statusCode === 'CANCELED'
        ? element('div', { className: 'help-comment-ended' }, [
            element('p', { text: item.statusCode === 'CLOSED' ? '종료된 문의입니다. 새로 등록해 주세요.' : '취소된 문의입니다. 새로 등록해 주세요.' }),
            actionButton('새 문의 등록', () => openCreate(), { className: 'button', signal: lifecycle.signal }),
          ])
        : element('form', { className: 'help-comment-form' }, [
            element('textarea', { className: 'form-control', attrs: { maxlength: '1000', rows: '4', 'aria-label': '추가 문의 내용', placeholder: '추가로 묻고 싶은 내용을 써 주세요 (1,000자까지)' } }),
            element('div', { className: 'help-comment-actions' }, [
              element('span', { className: 'help-comment-count', text: '0/1,000' }),
              element('button', { className: 'button', text: '등록', attrs: { type: 'submit' } }),
            ]),
          ]),
    ])
    const answerSection = item.answer ? element('section', { className: 'help-answer-section' }, [
      element('h3', { text: '답변' }),
      element('p', { className: 'muted', text: `${item.department || '-'} 이*정 · ${formatDate(item.answer.answeredAt)}` }),
      element('p', { className: 'help-answer-body', text: item.answer.body }),
      item.answer.attachment ? element('p', { text: `첨부  ${item.answer.attachment}` }) : null,
      item.statusCode === 'ANSWERED' ? element('div', { className: 'help-solve-actions' }, [
        actionButton('해결됐어요', () => closeInquiry(item), { className: 'button', signal: lifecycle.signal }),
        actionButton('추가로 물어보기', () => comments.querySelector('textarea')?.focus(), { className: 'button button-secondary', signal: lifecycle.signal }),
      ]) : null,
    ]) : element('section', { className: 'help-answer-section' }, [element('h3', { text: '답변' }), element('p', { className: 'muted', text: '아직 등록된 답변이 없습니다.' })])

    detail.replaceChildren(
      element('div', { className: 'help-detail-heading' }, [
        element('div', {}, [
          element('span', { className: 'help-detail-secret', text: item.secret ? '🔒 비밀글' : '공개 문의' }),
          element('h2', { text: item.title }),
          element('p', { className: 'muted', text: `${item.inquiryId} · ${inquiryCategories.find((entry) => entry.value === item.typeCode)?.label || item.typeCode} > ${item.department || '-'} · 등록 ${formatDate(item.createdAt)}` }),
        ]),
        actionButton('목록으로', () => { closeDetail(); listHeading.scrollIntoView() }, { className: 'button button-secondary', signal: lifecycle.signal }),
      ]),
      element('div', { className: 'help-detail-grid' }, [
        element('div', { className: 'help-detail-main' }, [
          element('section', { className: 'panel help-inquiry-section' }, [
            element('h3', { text: '문의 내용' }),
            element('p', { className: 'help-inquiry-body', text: item.body }),
            actions,
          ]),
          answerSection,
          comments,
        ]),
        element('div', { className: 'help-detail-side' }, [progress, processInfo]),
      ]),
    )
  }

  async function cancelInquiry(item) {
    if (!globalThis.confirm('이 문의를 취소하시겠습니까?')) return
    try {
      await service.cancel(item.inquiryId, item.version)
      feedback.show(preview ? '미리보기 변경 사항은 실제 저장되지 않습니다.' : '문의를 취소했습니다.')
      await load()
      await openDetail(item.inquiryId)
    } catch (error) {
      feedback.show(error.message || '문의를 취소하지 못했습니다.', true)
    }
  }

  /** 답변 완료 문의를 종료(해결 처리)한다. 종료 후에는 다시 물어볼 수 없고 새 문의로 등록해야 한다. */
  async function closeInquiry(item) {
    if (!globalThis.confirm('이 문의를 해결 처리하고 종료하시겠습니까? 종료 후에는 새 문의로 등록해야 합니다.')) return
    try {
      await service.close(item.inquiryId, item.version)
      feedback.show(preview ? '미리보기 변경 사항은 실제 저장되지 않습니다.' : '문의를 종료했습니다.')
      await load()
      await openDetail(item.inquiryId)
    } catch (error) {
      feedback.show(error.message || '문의를 종료하지 못했습니다.', true)
    }
  }

  function openCreate(item = null) {
    if (!preview && !listReady) return
    const categorySelect = selectControl('help-create-category', [{ value: '', label: '분야 선택' }, ...inquiryCategories])
    if (item) categorySelect.value = item.typeCode
    const titleInput = formInput('text', { id: 'help-create-title', value: item?.title || '', attrs: { maxlength: '100', required: '' } })
    const bodyInput = element('textarea', { className: 'form-control', attrs: { id: 'help-create-body', maxlength: '2000', rows: '8', required: '' } })
    bodyInput.value = item?.body || ''
    const message = createFeedback()
    const form = element('form', { className: 'help-create-form' }, [
      message.node,
      element('label', { className: 'help-create-field', text: '분야' }, [categorySelect]),
      element('label', { className: 'help-create-field', text: '제목 *' }, [titleInput]),
      element('label', { className: 'help-create-field', text: '문의 내용 *' }, [bodyInput]),
      element('p', { className: 'muted', text: '비밀번호, 주민등록번호 등 민감한 정보는 입력하지 마세요.' }),
      element('div', { className: 'help-create-actions' }, [
        actionButton('취소', () => modal.close(), { className: 'button button-secondary', signal: lifecycle.signal }),
        element('button', { className: 'button', text: item ? '수정 저장' : '등록', attrs: { type: 'submit' } }),
      ]),
    ])
    form.addEventListener('submit', async (event) => {
      event.preventDefault()
      if (!categorySelect.value || !titleInput.value.trim() || !bodyInput.value.trim()) {
        message.show('분야, 제목, 문의 내용을 모두 입력해 주세요.', true)
        return
      }
      const submit = form.querySelector('button[type="submit"]')
      submit.disabled = true
      try {
        const saved = item
          ? await service.update(item.inquiryId, { typeCode: categorySelect.value, title: titleInput.value, body: bodyInput.value, relatedScreenCode: item.relatedScreenCode, version: item.version })
          : await service.create({ typeCode: categorySelect.value, title: titleInput.value, body: bodyInput.value })
        modal.close()
        feedback.show(preview ? '미리보기 문의가 접수되었습니다.' : '문의가 접수되었습니다.')
        await load()
        if (saved?.id) await openDetail(saved.id)
      } catch (error) {
        message.show(error.message || '문의를 저장하지 못했습니다.', true)
      } finally {
        submit.disabled = false
      }
    }, { signal: lifecycle.signal })
    modal.open(item ? '문의 수정' : '문의 등록', form)
  }

  searchForm.addEventListener('submit', (event) => {
    event.preventDefault()
    state.startDate = startDate.value
    state.endDate = endDate.value
    state.category = category.value
    state.department = department.value
    state.status = status.value
    state.keyword = keyword.value.trim()
    state.page = 1
    syncUrl()
    closeDetail()
    void load()
  }, { signal: lifecycle.signal })
  sort.addEventListener('change', () => {
    state.sort = sort.value
    state.page = 1
    syncUrl()
    void load()
  }, { signal: lifecycle.signal })

  const url = new URL(window.location.href)
  state.scope = url.searchParams.get('tab') || 'MY'
  state.status = url.searchParams.get('status') || ''
  state.category = url.searchParams.get('cat') || ''
  state.department = url.searchParams.get('dept') || ''
  state.keyword = url.searchParams.get('q') || ''
  state.startDate = url.searchParams.get('start') || state.startDate
  state.endDate = url.searchParams.get('end') || state.endDate
  state.sort = url.searchParams.get('sort') || 'activity'
  category.value = state.category
  department.value = state.department
  status.value = state.status
  keyword.value = state.keyword
  startDate.value = state.startDate
  endDate.value = state.endDate
  sort.value = state.sort
  renderScopeTabs()
  renderStatusTabs()
  void load()

  return () => {
    disposed = true
    lifecycle.abort()
    listVersion++
    detailVersion++
  }
}
