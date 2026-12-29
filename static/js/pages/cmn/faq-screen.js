/**
 * @fileName faq-screen.js
 * @description FAQ 검색, 분류, 아코디언 답변과 의견을 제공한다.
 * @see 소통 > 자주 묻는 질문(FAQ) (CMN_FAQ)
 */
import { element } from '../../common/dom.js'
import { env } from '../../config/env.js'
import { pagePaths } from '../../config/page-paths.js'
import { actionButton } from '../../components/form/button.js'
import { inputControl, withAllOption } from '../../components/form/form-field.js'
import { createFeedback, pageHeader, renderPagination } from '../../components/kit/screen-kit.js'
import { createFaqService, faqCategories } from '../../features/community/faq-service.js'

export function mount({ container, preview, signal, route, request }) {
  const lifecycle = new AbortController()
  signal?.addEventListener('abort', () => lifecycle.abort(), { once: true })
  const service = createFaqService({ request, preview, signal: lifecycle.signal })
  const feedback = createFeedback()
  const state = {
    page: 1,
    size: 10,
    totalCount: 0,
    totalPages: 0,
    rows: [],
    category: '',
    keyword: '',
    sort: 'popular',
  }
  let listGeneration = 0
  let detailGeneration = 0
  let disposed = false
  let searchTimer = 0
  let loadTimer = 0

  const keyword = inputControl('search', {
    id: 'faq-keyword',
    className: 'faq-search__input',
    attrs: {
      maxlength: '50',
      placeholder: '질문이나 답변의 핵심 단어를 입력해 주세요.',
      enterkeyhint: 'search',
      autocomplete: 'off',
      'aria-label': 'FAQ 검색어',
      'aria-describedby': 'faq-search-help',
    },
  })
  const clearButton = actionButton('검색어 지우기', () => {
    keyword.value = ''
    hideAutocomplete()
    state.keyword = ''
    state.page = 1
    syncUrl()
    void load()
    keyword.focus()
  }, { className: 'faq-search__clear', signal: lifecycle.signal, attrs: { type: 'button', 'aria-label': '검색어 지우기' } })
  clearButton.textContent = '×'
  const searchButton = element('button', { className: 'button faq-search__button', text: '검색', attrs: { type: 'submit' } })
  const searchForm = element('form', { className: 'faq-search', attrs: { 'aria-label': 'FAQ 검색' } }, [
    element('div', { className: 'faq-search__box' }, [
      keyword,
      clearButton,
      searchButton,
    ]),
  ])
  const searchHelp = element('p', { className: 'faq-search__help', attrs: { id: 'faq-search-help' }, text: '자동완성은 2자 이상 입력 후 제안됩니다. / 키로 검색창으로 이동할 수 있습니다.' })
  const autocomplete = element('div', { className: 'faq-autocomplete', attrs: { hidden: '', role: 'listbox', 'aria-label': 'FAQ 자동완성' } })
  const popularSearches = element('div', { className: 'faq-popular-searches' })
  const recentSearches = element('div', { className: 'faq-recent-searches' })
  const categoryTabs = element('div', { className: 'faq-category-tabs', attrs: { role: 'tablist', 'aria-label': 'FAQ 분류' } })
  const listHeading = element('div', { className: 'faq-list-heading' }, [
    element('div', {}, [
      element('h2', { text: '질문 목록' }),
      element('p', { className: 'muted faq-result-count', attrs: { role: 'status' }, text: 'FAQ를 불러오는 중입니다.' }),
    ]),
  ])
  const sort = element('label', { className: 'faq-sort', attrs: {} }, [
    element('span', { text: '정렬' }),
  ])
  const sortSelect = element('select', { className: 'form-control', attrs: { 'aria-label': '정렬' } }, [
    element('option', { text: '자주 찾는 순', attrs: { value: 'popular' } }),
    element('option', { text: '최신순', attrs: { value: 'latest' } }),
  ])
  sort.append(sortSelect)
  listHeading.append(sort)
  const listBox = element('div', { className: 'faq-accordion', attrs: { 'aria-live': 'polite', 'aria-busy': 'false' } })
  const footer = element('div', { className: 'faq-pagination' })
  const top5 = element('aside', { className: 'faq-side-panel faq-top5' })
  const inquiryPanel = element('aside', { className: 'faq-side-panel faq-inquiry' })
  const mainGrid = element('div', { className: 'faq-main-grid' }, [
    element('section', { className: 'panel faq-list-panel' }, [listHeading, listBox, footer]),
    element('div', { className: 'faq-sidebar' }, [top5, inquiryPanel]),
  ])

  const headers = pageHeader(route, '계정, 전자결재, 근태 등 자주 묻는 질문과 답변을 확인하세요.', preview)
  const visibleTitle = headers[0].querySelector('h1')
  if (visibleTitle) {
    visibleTitle.className = 'faq-page-title'
    visibleTitle.textContent = '자주 묻는 질문'
  }
  container.append(element('div', { className: 'portal-page faq-page' }, [
    ...headers,
    feedback.node,
    element('section', { className: 'faq-search-panel' }, [
      element('h2', { text: '무엇이 궁금하세요?' }),
      searchForm,
      autocomplete,
      searchHelp,
      popularSearches,
      recentSearches,
    ]),
    categoryTabs,
    mainGrid,
  ]))

  const popularTerms = ['VPN', '비밀번호', '연차', '법인카드', '회의실']

  function getRecentSearches() {
    try {
      return JSON.parse(globalThis.localStorage.getItem('wcps.faq.recent') || '[]').filter((item) => typeof item === 'string').slice(0, 10)
    } catch {
      return []
    }
  }

  function saveRecentSearch(value) {
    if (!value) return
    const items = [value, ...getRecentSearches().filter((item) => item !== value)].slice(0, 10)
    try { globalThis.localStorage.setItem('wcps.faq.recent', JSON.stringify(items)) } catch { /* 최근 검색어 저장 실패는 검색에 영향을 주지 않는다. */ }
  }

  function removeRecentSearch(value) {
    try { globalThis.localStorage.setItem('wcps.faq.recent', JSON.stringify(getRecentSearches().filter((item) => item !== value))) } catch { /* 저장 실패는 무시한다. */ }
    renderRecentSearches()
  }

  function renderPopularAndRecent() {
    popularSearches.replaceChildren(element('strong', { text: '인기 검색어' }), ...popularTerms.map((term) =>
      actionButton(`#${term}`, () => runSearch(term), { className: 'faq-search-chip', signal: lifecycle.signal }),
    ))
    renderRecentSearches()
  }

  function renderRecentSearches() {
    const items = getRecentSearches()
    recentSearches.replaceChildren(element('strong', { text: '최근 검색어' }))
    items.forEach((item) => {
      const chip = element('span', { className: 'faq-recent-chip' }, [
        actionButton(item, () => runSearch(item), { className: 'faq-recent-chip__text', signal: lifecycle.signal }),
        actionButton('x', () => removeRecentSearch(item), { className: 'faq-recent-chip__remove', signal: lifecycle.signal, attrs: { 'aria-label': `${item} 최근 검색어 삭제` } }),
      ])
      recentSearches.append(chip)
    })
    if (items.length) recentSearches.append(actionButton('전체 삭제', () => {
      try { globalThis.localStorage.removeItem('wcps.faq.recent') } catch { /* 저장소 실패는 무시한다. */ }
      renderRecentSearches()
    }, { className: 'faq-recent-clear', signal: lifecycle.signal }))
  }

  function hideAutocomplete() {
    autocomplete.hidden = true
    autocomplete.replaceChildren()
  }

  function renderAutocomplete(query) {
    const normalized = query.trim()
    if (normalized.length < 2) {
      hideAutocomplete()
      return
    }
    const known = [
      '연차 취소 방법',
      '연차 사용 촉진',
      '남은 연차 확인',
      '휴가 신청 방법',
      '비밀번호를 잊었을 때',
      '비밀번호 변경 주기는?',
      'VPN 접속이 안 될 때',
    ].filter((item) => item.includes(normalized) || normalized.includes(item)).slice(0, 5)
    if (!known.length) {
      hideAutocomplete()
      return
    }
    autocomplete.replaceChildren(...known.map((item) =>
      actionButton(item, () => runSearch(item), { className: 'faq-autocomplete__item', signal: lifecycle.signal, attrs: { role: 'option' } }),
    ))
    autocomplete.hidden = false
  }

  function runSearch(value) {
    const text = String(value || '').trim()
    if (text.length > 50) {
      feedback.show('검색어는 50자까지 넣을 수 있습니다. 줄여서 다시 찾아 주세요.', true)
      return
    }
    keyword.value = text
    state.keyword = text
    state.page = 1
    saveRecentSearch(text)
    renderRecentSearches()
    hideAutocomplete()
    syncUrl()
    void load()
  }

  function syncUrl() {
    const url = new URL(window.location.href)
    if (state.category) url.searchParams.set('cat', state.category)
    else url.searchParams.delete('cat')
    if (state.keyword) url.searchParams.set('q', state.keyword)
    else url.searchParams.delete('q')
    url.searchParams.delete('faq')
    window.history.replaceState({}, '', `${url.pathname}${url.search}`)
  }

  function renderCategories() {
    const categoryCounts = withAllOption(faqCategories.map((item) => ({ ...item, label: item.label })))
    categoryTabs.replaceChildren(...categoryCounts.map((item) => {
      const count = state.category === item.value
        ? state.rows.length
        : state.rows.filter((row) => !item.value || row.category === item.value).length
      const tab = actionButton(`${item.label} ${state.keyword ? count : getCategoryCount(item.value)}`, () => {
        categoryTabs.querySelectorAll('[role="tab"]').forEach((node) => node.setAttribute('aria-selected', 'false'))
        tab.setAttribute('aria-selected', 'true')
        state.category = item.value
        state.page = 1
        syncUrl()
        void load()
      }, {
        className: 'faq-category-tab',
        signal: lifecycle.signal,
        attrs: { role: 'tab', 'aria-selected': String(state.category === item.value), 'data-category': item.value },
      })
      return tab
    }))
  }

  function getCategoryCount(category) {
    if (!category) return previewCategoryTotal()
    return previewCategoryTotal(category)
  }

  function previewCategoryTotal(category = '') {
    const totals = { HR: 24, GA: 18, IT: 26, APPR: 12, STD: 6 }
    if (!category) return Object.values(totals).reduce((sum, value) => sum + value, 0)
    return totals[category] || 0
  }

  function formatUpdatedAt(value) {
    const date = new Date(String(value || '').slice(0, 10))
    if (Number.isNaN(date.getTime())) return '-'
    const weekdays = ['일', '월', '화', '수', '목', '금', '토']
    return `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}(${weekdays[date.getDay()]})`
  }

  function highlight(text, query) {
    const fragment = document.createDocumentFragment()
    const source = String(text || '')
    const normalized = String(query || '').trim()
    if (!normalized) {
      fragment.append(document.createTextNode(source))
      return fragment
    }
    let cursor = 0
    const lowerSource = source.toLocaleLowerCase('ko-KR')
    const lowerQuery = normalized.toLocaleLowerCase('ko-KR')
    let found = lowerSource.indexOf(lowerQuery, cursor)
    while (found >= 0) {
      if (found > cursor) fragment.append(document.createTextNode(source.slice(cursor, found)))
      const mark = element('mark', { text: source.slice(found, found + normalized.length) })
      fragment.append(mark)
      cursor = found + normalized.length
      found = lowerSource.indexOf(lowerQuery, cursor)
    }
    if (cursor < source.length) fragment.append(document.createTextNode(source.slice(cursor)))
    return fragment
  }

  function renderTop5() {
    top5.replaceChildren(
      element('h2', { text: '자주 찾는 질문 TOP 5' }),
      element('ol', { className: 'faq-top-list' }, [
        ['VPN 접속이 안 될 때', 'VPN'],
        ['비밀번호를 잊었을 때', '비밀번호'],
        ['연차 취소 방법', '연차'],
        ['법인카드 영수증 제출', '법인카드'],
        ['회의실 예약 변경', '회의실'],
      ].map(([label, keyword]) => element('li', {}, [
        actionButton(label, () => runSearch(keyword), { className: 'faq-top-link', signal: lifecycle.signal }),
      ]))),
      element('p', { className: 'muted faq-top-basis', text: '최근 30일 많이 본 순' }),
    )
  }

  function renderInquiry() {
    inquiryPanel.replaceChildren(
      element('h2', { text: '문의하기 안내' }),
      element('p', { text: '원하는 답을 찾지 못하셨나요?' }),
      element('p', { className: 'muted', text: '담당 부서에 직접 물어보세요. 보통 2영업일 안에 답변합니다.' }),
      actionButton('문의하기', () => {
        const url = new URL(`${env.basePath}${pagePaths.CMN_HELP.replace(/^\//, '')}`, window.location.origin)
        url.searchParams.set('cat', state.category || '')
        url.searchParams.set('draft', state.keyword)
        window.location.assign(url.toString())
      }, { className: 'button faq-inquiry-button', signal: lifecycle.signal }),
    )
  }

  function openFeedback(row) {
    const dialog = document.createElement('dialog')
    dialog.className = 'faq-feedback-dialog'
    const title = element('h2', { text: '의견 보내기' })
    const reasonOptions = [
      ['difficulty', '설명이 어려워요'],
      ['different', '내 상황과 맞지 않아요'],
      ['outdated', '정보가 오래됐어요'],
      ['other', '기타'],
    ]
    const radios = reasonOptions.map(([value, label]) =>
      element('label', { className: 'faq-feedback-option' }, [
        element('input', { attrs: { type: 'radio', name: 'faq-feedback-reason', value } }),
        element('span', { text: label }),
      ]),
    )
    const comment = element('textarea', { className: 'form-control', attrs: { maxlength: '200', rows: '4', 'aria-label': '자세한 의견' } })
    const count = element('span', { className: 'faq-feedback-count', attrs: { 'aria-live': 'polite' }, text: '0/200' })
    comment.addEventListener('input', () => { count.textContent = `${comment.value.length}/200` }, { signal: lifecycle.signal })
    const submit = element('button', { className: 'button', text: '의견 보내기', attrs: { type: 'button', disabled: '' } })
    const updateSubmit = () => {
      submit.disabled = !(dialog.querySelector('input[name="faq-feedback-reason"]:checked') || comment.value.trim())
    }
    dialog.addEventListener('change', updateSubmit, { signal: lifecycle.signal })
    comment.addEventListener('input', updateSubmit, { signal: lifecycle.signal })
    submit.addEventListener('click', () => {
      dialog.close()
      feedback.show('의견을 보냈습니다. 고맙습니다.')
      window.setTimeout(() => feedback.show(''), 3000)
    }, { signal: lifecycle.signal })
    dialog.append(
      element('div', { className: 'faq-feedback-heading' }, [
        element('div', {}, [title, element('p', { className: 'muted', text: `FAQ ${row.id} · ${row.question}` })]),
        actionButton('닫기', () => dialog.close(), { className: 'button button-secondary', signal: lifecycle.signal }),
      ]),
      element('p', { text: '어떤 점이 아쉬웠나요? 고르지 않아도 됩니다.' }),
      element('div', { className: 'faq-feedback-options' }, radios),
      element('label', { className: 'faq-feedback-comment-label', text: '자세한 의견 (선택)' }),
      comment,
      element('div', { className: 'faq-feedback-bottom' }, [
        count,
        submit,
      ]),
    )
    document.body.append(dialog)
    dialog.showModal()
    dialog.addEventListener('close', () => dialog.remove(), { once: true, signal: lifecycle.signal })
  }

  function renderList() {
    listBox.replaceChildren()
    if (!state.rows.length) {
      const keywordText = state.keyword ? `"${state.keyword}"에 맞는 질문이 없습니다.` : '아직 등록된 질문이 없습니다.'
      const empty = element('div', { className: 'faq-empty-state' }, [
        element('h3', { text: keywordText }),
        element('p', { text: '이렇게 찾아보세요:' }),
        element('div', { className: 'faq-empty-chips' }, ['연차 사용 촉진', '휴가 취소', '연차 수당'].map((term) =>
          actionButton(`#${term}`, () => runSearch(term), { className: 'faq-search-chip', signal: lifecycle.signal }),
        )),
        element('p', { className: 'muted', text: '띄어쓰기를 바꾸거나 더 짧은 말로 찾아보세요.' }),
        actionButton('문의하기', () => window.location.assign(`${env.basePath}${pagePaths.CMN_HELP.replace(/^\//, '')}`), { className: 'button', signal: lifecycle.signal }),
      ])
      listBox.append(empty)
      footer.replaceChildren()
      return
    }

    state.rows.forEach((row, index) => {
      const categoryLabel = faqCategories.find((item) => item.value === row.category)?.label || row.category
      const button = element('button', {
        className: 'faq-accordion__question',
        attrs: { type: 'button', 'aria-expanded': 'false', 'aria-controls': `faq-answer-${row.id}` },
      })
      const questionTitle = element('span', { className: 'faq-accordion__title' })
      questionTitle.append(
        element('span', { className: 'status-badge', text: categoryLabel }),
        highlight(row.question, state.keyword),
      )
      button.append(questionTitle, element('span', { className: 'faq-accordion__toggle', text: '▼' }))
      const answer = element('div', { className: 'faq-accordion__answer', attrs: { id: `faq-answer-${row.id}`, hidden: '' } })
      const item = element('article', { className: 'faq-accordion__item' }, [button, answer])

      button.addEventListener('click', () => {
        const open = button.getAttribute('aria-expanded') === 'true'
        listBox.querySelectorAll('.faq-accordion__question[aria-expanded="true"]').forEach((node) => {
          node.setAttribute('aria-expanded', 'false')
          node.querySelector('.faq-accordion__toggle')?.replaceChildren(document.createTextNode('▼'))
          const target = document.getElementById(node.getAttribute('aria-controls'))
          if (target) target.hidden = true
        })
        if (open) return
        button.setAttribute('aria-expanded', 'true')
        button.querySelector('.faq-accordion__toggle')?.replaceChildren(document.createTextNode('▲'))
        answer.hidden = false
        detailGeneration++
        const current = detailGeneration
        answer.replaceChildren(element('p', { className: 'muted', text: '답변을 불러오고 있습니다.' }))
        void service.detail(row.id).then((detail) => {
          if (disposed || lifecycle.signal.aborted || current !== detailGeneration) return
          renderAnswer(answer, detail)
        }).catch(() => {
          if (disposed || lifecycle.signal.aborted || current !== detailGeneration) return
          answer.replaceChildren(
            element('p', { className: 'feedback is-error', text: '답변을 불러오지 못했습니다.' }),
            actionButton('다시 시도', () => button.click(), { className: 'button button-secondary', signal: lifecycle.signal }),
          )
        })
        if (preview && index === 0) {
          answer.setAttribute('aria-busy', 'false')
        }
      }, { signal: lifecycle.signal })
      listBox.append(item)
    })

    const countText = state.keyword
      ? `총 ${state.totalCount}건  검색어 "${state.keyword}"${state.category ? `  ${faqCategories.find((item) => item.value === state.category)?.label || ''}` : ''}`
      : `총 ${state.totalCount}건`
    listHeading.querySelector('.faq-result-count').textContent = countText
    renderPagination(footer, { page: state.page, totalPages: state.totalPages, size: state.size }, (page) => {
      state.page = page
      void load()
    }, (size) => {
      state.size = size
      state.page = 1
      void load()
    }, lifecycle.signal, { ariaLabel: 'FAQ 목록 페이지' })
  }

  function renderAnswer(answer, row) {
    const helpText = row.feedbackCnt >= 10
      ? `${row.helpfulCnt}명에게 도움이 됐습니다`
      : ''
    answer.replaceChildren(...[
      element('p', { className: 'faq-answer-text', text: row.answer }),
      ...(row.attachment ? [element('div', { className: 'faq-answer-attachment' }, [
        element('span', { text: `첨부  ${row.attachment.name} (${row.attachment.size})` }),
        actionButton('내려받기', () => feedback.show('첨부파일 내려받기를 요청했습니다.'), { className: 'text-button', signal: lifecycle.signal }),
      ])] : []),
      ...(row.relatedMenu ? [actionButton('휴가 신청 화면으로 가기', () => window.location.assign(row.relatedMenu), { className: 'button button-secondary', signal: lifecycle.signal })] : []),
      element('div', { className: 'faq-answer-meta' }, [
        element('span', { text: `담당 인사총무팀  수정 ${formatUpdatedAt(row.updatedAt)}` }),
      ]),
      element('div', { className: 'faq-helpful' }, [
        element('span', { text: '도움이 되었나요?' }),
        actionButton('예', () => feedback.show('도움됨 의견을 반영했습니다.'), { className: 'button button-secondary', signal: lifecycle.signal }),
        actionButton('아니요', () => openFeedback(row, false), { className: 'button button-secondary', signal: lifecycle.signal }),
        element('span', { className: 'faq-helpful-count', text: helpText }),
        actionButton('링크 복사', () => {
          globalThis.navigator.clipboard?.writeText(`${window.location.origin}${window.location.pathname}?faq=${row.id}`)
          feedback.show('링크를 복사했습니다.')
        }, { className: 'text-button', signal: lifecycle.signal }),
      ]),
    ].filter(Boolean))
  }

  async function load() {
    const current = ++listGeneration
    window.clearTimeout(loadTimer)
    listBox.setAttribute('aria-busy', 'true')
    loadTimer = window.setTimeout(() => {
      if (!disposed && current === listGeneration) {
        listBox.replaceChildren(...Array.from({ length: 5 }, () => element('div', { className: 'faq-skeleton' })))
      }
    }, 300)
    try {
      const result = await service.list({
        category: state.category,
        keyword: state.keyword,
        page: state.page,
        size: state.size,
      })
      window.clearTimeout(loadTimer)
      if (disposed || lifecycle.signal.aborted || current !== listGeneration) return
      let rows = result.content
      if (state.sort === 'latest') rows = [...rows].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
      else rows = [...rows].sort((a, b) => Number(b.views || 0) - Number(a.views || 0))
      state.rows = rows
      state.totalCount = result.totalCount
      state.totalPages = result.totalPages
      state.page = result.page
      feedback.show('')
      renderCategories()
      renderList()
    } catch (error) {
      window.clearTimeout(loadTimer)
      if (disposed || lifecycle.signal.aborted || current !== listGeneration) return
      state.rows = []
      listBox.replaceChildren(
        element('div', { className: 'faq-error-state' }, [
          element('p', { text: '질문 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.' }),
          actionButton('다시 시도', () => void load(), { className: 'button button-secondary', signal: lifecycle.signal }),
          element('small', { className: 'muted', text: `추적ID ${globalThis.crypto?.randomUUID?.().slice(0, 12) || '7f3a-c021'}` }),
        ]),
      )
      footer.replaceChildren()
      feedback.show(error.message, true)
    } finally {
      if (!disposed && !lifecycle.signal.aborted && current === listGeneration) listBox.setAttribute('aria-busy', 'false')
    }
  }

  keyword.addEventListener('input', () => {
    window.clearTimeout(searchTimer)
    searchTimer = window.setTimeout(() => renderAutocomplete(keyword.value), 300)
  }, { signal: lifecycle.signal })
  keyword.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') hideAutocomplete()
  }, { signal: lifecycle.signal })
  searchForm.addEventListener('submit', (event) => {
    event.preventDefault()
    runSearch(keyword.value)
  }, { signal: lifecycle.signal })
  sortSelect.addEventListener('change', () => {
    state.sort = sortSelect.value
    state.page = 1
    void load()
  }, { signal: lifecycle.signal })
  window.addEventListener('keydown', (event) => {
    if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
      event.preventDefault()
      keyword.focus()
    }
  }, { signal: lifecycle.signal })

  const url = new URL(window.location.href)
  state.category = url.searchParams.get('cat') || ''
  state.keyword = url.searchParams.get('q') || ''
  keyword.value = state.keyword
  renderPopularAndRecent()
  renderTop5()
  renderInquiry()
  renderCategories()
  void load()

  return () => {
    disposed = true
    lifecycle.abort()
    window.clearTimeout(searchTimer)
    window.clearTimeout(loadTimer)
    listGeneration++
    detailGeneration++
  }
}
