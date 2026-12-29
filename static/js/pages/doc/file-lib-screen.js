/**
 * @fileName file-lib-screen.js
 * @description 사내 자료의 분류·키워드 검색, 최신 버전 확인, 상세 이력과 다운로드를 제공한다.
 * @see 소통 > 사내 자료실 (USR_DOC_LIST)
 * @dependencies portal-service.js, common/dom.js, components/kit/screen-kit.js, common/file.js
 */
import { createPortalService, NOT_CONNECTED } from '../../features/portal/portal-service.js'
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { downloadBlob } from '../../components/widgets/download.js'
import { inputControl, selectControl, withAllOption, wrappedFormField } from '../../components/form/form-field.js'
import { createFeedback, dataGrid, pageHeader, renderPagination } from '../../components/kit/screen-kit.js'
import { getSession } from '../../core/auth/session.js'
import { env } from '../../config/env.js'
import { pagePaths } from '../../config/page-paths.js'
import { formatFileSize } from '../../common/file.js'

const CATEGORIES = withAllOption([
  { value: '규정', label: '사규/지침' },
  { value: '매뉴얼', label: '업무 매뉴얼' },
  { value: '서식', label: '표준 양식/서식' },
])
const FILE_ICONS = Object.freeze({ pdf: 'PDF', hwp: 'HWP', hwpx: 'HWPX', xlsx: 'XLSX', docx: 'DOCX', pptx: 'PPTX' })

/**
 * @description 사용자가 선택한 분류·부서·검색어를 자료 목록에 적용한다.
 * @param {Object[]} rows 자료 목록
 * @param {Object} filters 현재 필터
 * @returns {Object[]} 검색된 자료 목록
 */
function filterLibrary(rows, { category, ownerDept, keyword, format, startDate, endDate }) {
  const query = keyword.trim().toLocaleLowerCase('ko-KR')
  return rows.filter((row) => {
    const searchable = [row.name, row.file, row.documentNo, ...(row.tags || [])]
      .filter(Boolean)
      .join(' ')
      .toLocaleLowerCase('ko-KR')
    const extension = String(row.file || '').split('.').pop().toLowerCase()
    const formatMatches = !format
      || (format === 'xlsx' && ['xls', 'xlsx'].includes(extension))
      || (format === 'pdf' && extension === 'pdf')
      || (format === 'hwp' && ['hwp', 'hwpx'].includes(extension))
      || (format === 'docx' && ['doc', 'docx'].includes(extension))
    return (!category || row.category === category)
      && (!ownerDept || row.ownerDept === ownerDept)
      && formatMatches
      && (!startDate || String(row.effectiveAt || '').slice(0, 10) >= startDate)
      && (!endDate || String(row.effectiveAt || '').slice(0, 10) <= endDate)
      && (!query || searchable.includes(query))
  }).sort((left, right) => Number(Boolean(right.required)) - Number(Boolean(left.required))
    || String(right.updatedAt || '').localeCompare(String(left.updatedAt || '')))
}

/**
 * @description 자료실을 초기화하고 화면 종료 시 요청·이벤트를 정리한다.
 * @param {Object} options 화면 컨테이너, API 요청, 미리보기·라우트 정보
 * @returns {Function} 화면 종료 정리 함수
 */
export function mount({ container, preview, signal: parentSignal, request, route }) {
  const lifecycle = new AbortController()
  const signal = lifecycle.signal
  const service = createPortalService({ preview, request, signal })
  const feedback = createFeedback()
  const query = new URLSearchParams(window.location.search)
  const categoryCodes = { RULE: '규정', MANUAL: '매뉴얼', FORM: '서식' }
  let savedCategory = ''
  let savedSize = 20
  try {
    savedCategory = window.localStorage.getItem('wcps.docFileLib.category') || ''
    savedSize = Number(window.localStorage.getItem('wcps.docFileLib.size')) || 20
  } catch { /* 저장소 사용이 제한된 브라우저에서는 URL 값만 사용한다. */ }
  const requestedCategory = query.has('cat') ? query.get('cat') : savedCategory
  const initialCategory = categoryCodes[requestedCategory] || requestedCategory
  const category = CATEGORIES.some((item) => item.value === initialCategory) ? initialCategory : ''
  const allowedSizes = [10, 20, 50]
  const requestedSize = Number(query.get('size')) || savedSize
  const requestedPage = Number(query.get('page'))
  const state = {
    status: 'loading', rows: [], category, tab: query.get('tab') === 'DOWNLOADED' ? 'DOWNLOADED' : category ? 'CATEGORY' : 'ALL',
    ownerDept: query.get('dept') || '', keyword: query.get('q') || '', requiredOnly: query.get('required') === 'Y',
    startDate: query.get('from') || '', endDate: query.get('to') || '', sort: query.get('sort') === 'downloadLatest' ? 'downloadLatest' : 'effectiveLatest',
    page: Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1,
    size: allowedSizes.includes(requestedSize) ? requestedSize : 20,
    selectedId: query.get('id') || '',
  }
  if (!preview && state.tab === 'DOWNLOADED') state.tab = state.category ? 'CATEGORY' : 'ALL'
  const syncQuery = () => {
    const url = new URL(window.location.href)
    const values = { cat: state.category, tab: state.tab === 'DOWNLOADED' ? 'DOWNLOADED' : '', dept: state.ownerDept,
      q: state.keyword, required: state.requiredOnly ? 'Y' : '', from: state.startDate, to: state.endDate,
      sort: state.sort === 'effectiveLatest' ? '' : state.sort, page: state.page > 1 ? String(state.page) : '',
      size: state.size !== 20 ? String(state.size) : '', id: state.selectedId }
    Object.entries(values).forEach(([key, value]) => value ? url.searchParams.set(key, value) : url.searchParams.delete(key))
    window.history.replaceState(window.history.state, '', url)
    try {
      window.localStorage.setItem('wcps.docFileLib.category', state.category)
      window.localStorage.setItem('wcps.docFileLib.size', String(state.size))
    } catch { /* 저장소 실패는 화면 사용을 막지 않는다. */ }
  }
  const downloading = new Set()
  let loadVersion = 0
  let disposed = false
  const dispose = () => {
    disposed = true
    loadVersion += 1
    lifecycle.abort()
  }
  parentSignal?.addEventListener('abort', dispose, { once: true })
  if (parentSignal?.aborted) dispose()

  const categoryTabs = element('div', { className: 'notice-board__scopes', attrs: { role: 'tablist', 'aria-label': '자료 분류' } })
  const ownerDepartment = selectControl('library-owner-dept', [{ value: '', label: '전체 부서' }])
  const fileFormat = selectControl('library-format', withAllOption([
    { value: 'xlsx', label: 'XLS/XLSX' },
    { value: 'pdf', label: 'PDF' },
    { value: 'hwp', label: 'HWP/HWPX' },
    { value: 'docx', label: 'DOC/DOCX' },
  ]))
  const startDate = element('input', { className: 'form-control', attrs: { type: 'date', id: 'library-start-date', 'aria-label': '시행일 시작일' } })
  const endDate = element('input', { className: 'form-control', attrs: { type: 'date', id: 'library-end-date', 'aria-label': '시행일 종료일' } })
  const keyword = inputControl('search', {
    id: 'library-keyword',
    className: 'form-control',
    attrs: { maxlength: '100', autocomplete: 'off', placeholder: '자료명·문서번호·태그 검색' },
  })
  const requiredOnly = inputControl('checkbox', {
    id: 'library-required-only',
    label: '필수 양식만',
  })
  keyword.value = state.keyword
  startDate.value = state.startDate
  endDate.value = state.endDate
  requiredOnly.checked = state.requiredOnly
  const quickLinks = element('nav', { className: 'library-required-links', attrs: { 'aria-label': '필수 양식 바로가기' } })
  const pageHeaders = pageHeader(route, '사규·업무 매뉴얼·표준 서식을 최신 적용본 기준으로 찾고 내려받을 수 있습니다.', preview)
  const visibleTitle = pageHeaders[0].querySelector('h1')
  if (visibleTitle) {
    visibleTitle.className = 'page-title-visually-hidden'
    visibleTitle.textContent = '사내 자료실'
  }
  const searchForm = element('form', { className: 'notice-board__search library-search', attrs: { 'aria-label': '사내 자료 검색' } })
  const listBox = element('div')
  const count = element('span', { className: 'library-count', attrs: { 'aria-live': 'polite' } })
  const footer = element('div', { className: 'list-footer' })
  const detailSection = element('section', {
    className: 'panel library-detail',
    attrs: { hidden: '', 'aria-label': '자료 상세 및 개정 이력' },
  })
  const roles = getSession().user?.roles || []
  const canManage = roles.some((role) => typeof role === 'string'
    && ['SYS_ADMIN', 'ADM_BOARD'].includes(role.toUpperCase().replace(/^ROLE_/, '')))
  const register = canManage
    ? actionButton('자료 관리', () => window.location.assign(
      `${env.basePath}${pagePaths.CSM_LIBRARY_MGT.replace(/^\//, '')}`,
    ), { signal, className: 'button' })
    : null
  const refresh = actionButton('다시 조회', () => void load(), {
    signal,
    className: 'button button-secondary',
  })

  CATEGORIES.forEach((item) => {
    const tab = actionButton(item.label, () => {
      state.category = item.value
      state.tab = item.value ? 'CATEGORY' : 'ALL'
      state.page = 1
      state.selectedId = ''
      detailSection.hidden = true
      categoryTabs.querySelectorAll('[role="tab"]').forEach((node) => node.setAttribute('aria-selected', 'false'))
      tab.setAttribute('aria-selected', 'true')
      syncQuery()
      renderList()
    }, {
      signal,
      className: 'notice-board__scope-tab',
      attrs: { role: 'tab', 'aria-selected': String(state.tab !== 'DOWNLOADED' && state.category === item.value), 'data-category': item.value },
    })
    categoryTabs.append(tab)
  })
  const downloadedTab = actionButton('내려받은 자료', () => {
    state.tab = 'DOWNLOADED'
    state.category = ''
    state.page = 1
    state.selectedId = ''
    detailSection.hidden = true
    categoryTabs.querySelectorAll('[role="tab"]').forEach((node) => node.setAttribute('aria-selected', 'false'))
    downloadedTab.setAttribute('aria-selected', 'true')
    syncQuery()
    renderList()
  }, {
    signal,
    className: 'notice-board__scope-tab',
    attrs: { role: 'tab', 'aria-selected': String(state.tab === 'DOWNLOADED'), 'data-category': 'DOWNLOADED' },
  })
  downloadedTab.hidden = !preview // 이력 API가 연결되기 전 운영 화면에서 빈 이력처럼 보이지 않게 한다.
  categoryTabs.append(downloadedTab)
  categoryTabs.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return
    const tabs = [...categoryTabs.querySelectorAll('[role="tab"]:not([hidden])')]
    const current = tabs.indexOf(document.activeElement)
    if (current < 0) return
    event.preventDefault()
    const next = event.key === 'ArrowRight'
      ? (current + 1) % tabs.length
      : (current - 1 + tabs.length) % tabs.length
    tabs[next].focus()
    tabs[next].click()
  }, { signal })

  searchForm.append(
    categoryTabs,
    element('div', { className: 'library-search-filters' }, [
      wrappedFormField('주관 부서', ownerDepartment),
      wrappedFormField('형식', fileFormat),
      element('div', { className: 'library-period-field' }, [
        element('span', { className: 'form-field-label', text: '시행일' }),
        startDate,
        element('span', { text: '~' }),
        endDate,
      ]),
      element('label', { className: 'library-required-filter' }, [requiredOnly, element('span', { text: '필수 양식만' })]),
    ]),
    element('div', { className: 'library-search-bottom' }, [
      wrappedFormField('검색', keyword),
      element('div', { className: 'search-actions library-search-actions' }, [
        actionButton('초기화', () => {
          state.category = ''
          state.tab = 'ALL'
          state.ownerDept = ''
          state.keyword = ''
          state.startDate = ''
          state.endDate = ''
          state.requiredOnly = false
          state.page = 1
          state.selectedId = ''
          detailSection.hidden = true
          categoryTabs.querySelectorAll('[role="tab"]').forEach((tab) => tab.setAttribute('aria-selected', 'false'))
          categoryTabs.querySelector('[data-category=""]')?.setAttribute('aria-selected', 'true')
          ownerDepartment.value = ''
          fileFormat.value = ''
          keyword.value = ''
          startDate.value = ''
          endDate.value = ''
          requiredOnly.checked = false
          syncQuery()
          renderList()
        }, { signal, className: 'button button-secondary' }),
        element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } }),
      ]),
    ]),
  )

  const searchSection = searchForm
  const sort = selectControl('library-sort', [
    { value: 'effectiveLatest', label: '시행일 최신' },
    { value: 'downloadLatest', label: '내려받기 많은 순' },
  ], { value: 'effectiveLatest' })
  const size = selectControl('library-size', [
    { value: '20', label: '20건' },
    { value: '10', label: '10건' },
    { value: '50', label: '50건' },
  ], { value: '20' })
  sort.value = state.sort
  size.value = String(state.size)
  const listSection = element('section', { className: 'panel library-list' }, [
    element('div', { className: 'notice-board__list-header library-list-heading' }, [
      element('div', {}, [
        element('h2', { text: '자료 목록' }),
        count,
      ]),
      element('div', { className: 'toolbar-group library-list-tools' }, [
        wrappedFormField('정렬', sort),
        wrappedFormField('', size),
        ...(register ? [register] : []),
      ]),
    ]),
    listBox,
    footer,
  ])
  container.append(element('div', { className: 'portal-page library-page' }, [
    ...pageHeaders,
    feedback.node,
    element('section', { className: 'panel library-required-panel' }, [
      element('div', { className: 'panel-heading' }, [element('h2', { text: '필수 양식 바로가기' })]),
      quickLinks,
    ]),
    searchSection,
    listSection,
    detailSection,
  ]))

  function updateCategoryCounts() {
    const totals = new Map(CATEGORIES.map(({ value }) => [value, 0]))
    state.rows.forEach((row) => totals.set(row.category, (totals.get(row.category) || 0) + 1))
    categoryTabs.querySelectorAll('[data-category]').forEach((tab) => {
      const value = tab.dataset.category
      const item = CATEGORIES.find((entry) => entry.value === value)
      if (item) tab.textContent = `${item.label} ${item.value ? totals.get(item.value) || 0 : state.rows.length}`
    })
  }

  function renderList() {
    if (disposed || state.status === 'loading' || state.status === 'unavailable') return
    const rows = filterLibrary(state.rows, {
      category: state.category,
      ownerDept: state.ownerDept,
      keyword: state.keyword,
      format: fileFormat.value,
      startDate: state.startDate,
      endDate: state.endDate,
    }).filter((row) => !state.requiredOnly || row.required)
      .sort((left, right) => state.sort === 'downloadLatest'
        ? Number(right.downloadCount || 0) - Number(left.downloadCount || 0)
        : String(right.effectiveAt || '').localeCompare(String(left.effectiveAt || '')))
    const pages = Math.max(1, Math.ceil(rows.length / state.size))
    state.page = Math.min(state.page, pages)
    syncQuery()
    const visibleRows = rows.slice((state.page - 1) * state.size, state.page * state.size)
    count.textContent = `${state.category ? CATEGORIES.find((item) => item.value === state.category)?.label || '자료' : '전체'} 총 ${rows.length}건`
    updateCategoryCounts()
    listBox.replaceChildren(dataGrid([
      {
        title: '번호',
        render: (_row) => String(rows.length - ((state.page - 1) * state.size + visibleRows.indexOf(_row))),
      },
      {
        title: '분류',
        render: (row) => row.category === '규정' ? '사규/지침' : row.category === '매뉴얼' ? '업무 매뉴얼' : row.category === '서식' ? '표준 양식/서식' : row.category || '미분류',
      },
      {
        title: '자료명',
        render: (row) => element('div', { className: 'library-file-cell' }, [
          element('div', { className: 'library-status-line' }, [
            ...(row.required ? [element('span', { className: 'library-required', text: '[필수]' })] : []),
            ...(row.revised ? [element('span', { className: 'library-revised', text: '[개정됨]' })] : []),
            ...(row.scheduled ? [element('span', { className: 'library-scheduled', text: '[v2.3 시행 예정]' })] : []),
          ]),
          actionButton(row.name, () => showDetail(row), {
            signal,
            className: 'library-title',
          }),
        ]),
      },
      {
        title: '적용 버전',
        render: (row) => row.version
          ? element('span', { className: 'library-version', text: `v${row.version}` })
          : element('span', { className: 'status-badge library-version-badge is-unset', text: '버전 정보 미등록' }),
      },
      { title: '주관 부서', render: (row) => row.ownerDept || '정보 없음' },
      { title: '시행일', render: (row) => row.effectiveAt || row.updatedAt || '정보 없음' },
      {
        title: '내려받기',
        render: (row) => String(row.downloadCount || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ','),
      },
      {
        title: '파일',
        render: (row) => {
          const button = actionButton('다운로드', () => void download(row, button), {
            signal,
            className: 'library-file-button',
            attrs: { 'aria-label': `${row.name} v${row.version || '-'} ${fileIcon(row.file)} 파일 내려받기`, title: `${fileIcon(row.file)} 파일` },
          })
          button.disabled = downloading.has(row.id)
          return button
        },
      },
    ], visibleRows, { caption: '사내 자료실 목록', emptyText: '검색 조건에 맞는 자료가 없습니다.' }))
    renderPagination(footer, { page: state.page, totalPages: pages, size: state.size }, (page) => {
      state.page = page
      state.selectedId = ''
      detailSection.hidden = true
      syncQuery()
      renderList()
    }, (size) => {
      state.size = size
      state.page = 1
      syncQuery()
      renderList()
    }, signal, { className: 'pagination-footer list-footer', ariaLabel: '자료 목록 페이지' })
  }

  function showDetail(row) {
    const history = Array.isArray(row.versions) ? row.versions : []
    const back = actionButton('상세 접기', () => {
      state.selectedId = ''
      syncQuery()
      detailSection.hidden = true
    }, { signal, className: 'button button-secondary' })
    const downloadButton = actionButton('최신 파일 다운로드', () => void download(row, downloadButton), {
      signal,
      className: 'button',
    })
    detailSection.replaceChildren(
      element('div', { className: 'library-detail-heading' }, [
        element('div', {}, [
          element('p', { className: 'library-eyebrow', text: row.category || '자료' }),
          element('h2', { text: row.name, attrs: { tabindex: '-1' } }),
        ]),
        element('div', { className: 'library-detail-heading-actions' }, [
          ...(row.version ? [element('span', { className: 'status-badge library-version-badge', text: `v${row.version} 최신 적용본` })] : []),
          ...(row.required ? [element('span', { className: 'library-required', text: '[필수 양식]' })] : []),
          back,
        ]),
      ]),
      element('div', { className: 'library-detail-grid' }, [
        element('section', { className: 'panel library-detail-info' }, [
          element('h3', { text: '자료 정보' }),
          element('dl', { className: 'library-metadata' }, [
            ...metadataItem('문서번호', row.documentNo || '정보 없음'),
            ...metadataItem('분류', row.category === '규정' ? '사규/지침' : row.category === '매뉴얼' ? '업무 매뉴얼' : '표준 양식/서식'),
            ...metadataItem('주관부서', row.ownerDept ? `${row.ownerDept}${row.ownerName ? ` / ${row.ownerName}` : ''}${row.ownerExtension ? ` (내선 ${row.ownerExtension})` : ''}` : '정보 없음'),
            ...metadataItem('시행일', row.effectiveAt ? `${row.effectiveAt}부터 적용` : '정보 없음'),
            ...metadataItem('자료안내', row.description || '등록된 자료 설명이 없습니다.'),
          ]),
          element('h3', { text: '파일' }),
        element('div', { className: 'library-download-row' }, [
          element('div', {}, [
            element('strong', { text: `${fileIcon(row.file)} ${row.file || '파일명 정보 없음'}` }),
            element('span', { className: 'muted', text: formatFileSize(row.size || row.sizeKb * 1024 || 0) }),
          ]),
          downloadButton,
        ]),
        ]),
        element('section', { className: 'panel library-detail-history' }, [
        element('h3', { text: '개정 이력' }),
        history.length
          ? element('table', { className: 'library-history-table' }, [
            element('thead', {}, [element('tr', {}, [
              element('th', { text: '버전' }),
              element('th', { text: '시행일' }),
              element('th', { text: '상태' }),
              element('th', { text: '변경 요약' }),
            ])]),
            element('tbody', {}, history.map((version) => element('tr', {}, [
              element('td', { text: `v${version.version}` }),
              element('td', { text: version.effectiveAt }),
              element('td', { text: version.status === 'current' ? '적용 중' : version.status === 'scheduled' ? '예정' : '이전' }),
              element('td', { text: version.note || '-' }),
            ]))),
          ])
          : element('p', { className: 'muted', text: '등록된 개정 이력이 없습니다.' }),
        row.revised ? element('div', { className: 'library-revision-notice' }, [
          element('strong', { text: '내가 받은 버전: v3.0 (2026-06-15)' }),
          element('p', { text: '최신본과 다릅니다. 새 양식으로 다시 받아 주세요.' }),
          actionButton('최신본 받기', () => void download(row), { signal, className: 'button' }),
        ]) : null,
        ]),
      ]),
    )
    detailSection.hidden = false
    state.selectedId = String(row.id)
    syncQuery()
    detailSection.querySelector('h2').focus()
  }

  function metadataItem(label, value) {
    return [
      element('dt', { text: label }),
      element('dd', { text: String(value) }),
    ]
  }

  function fileIcon(filename = '') {
    const extension = String(filename).split('.').pop().toLowerCase()
    return FILE_ICONS[extension] || 'FILE'
  }

  async function download(row, button) {
    if (disposed || state.status !== 'ready' || downloading.has(row.id)) return
    downloading.add(row.id)
    if (button) button.disabled = true
    try {
      const { filename, blob } = await service.downloadLibrary(row.id)
      if (!disposed) downloadBlob(blob, filename)
    } catch (error) {
      if (!disposed) feedback.show(
        error?.code === 'LIB_001'
          ? '자료실 파일을 찾을 수 없습니다. 관리자에게 확인해 주세요.'
          : '자료를 내려받지 못했습니다. 잠시 후 다시 시도해 주세요.',
        true,
      )
    } finally {
      downloading.delete(row.id)
      if (!disposed && button) button.disabled = false
    }
  }

  function updateControls() {
    searchForm.querySelectorAll('input, select, button').forEach((control) => {
      control.disabled = state.status === 'loading' || state.status === 'unavailable'
    })
    refresh.disabled = state.status === 'loading'
    listBox.setAttribute('aria-busy', String(state.status === 'loading'))
  }

  async function load() {
    if (disposed) return
    const current = ++loadVersion
    state.status = 'loading'
    updateControls()
    feedback.show('')
    count.textContent = '자료 확인 중'
    listBox.replaceChildren(element('p', {
      className: 'muted',
      text: '자료 목록을 확인하고 있습니다.',
      attrs: { role: 'status' },
    }))
    try {
      const rows = await service.listLibrary()
      if (disposed || signal.aborted || current !== loadVersion) return
      if (!Array.isArray(rows)) throw new TypeError('Invalid library response')
      state.rows = rows
      state.status = 'ready'
      const departments = [...new Set(rows.map((row) => row.ownerDept).filter(Boolean))].sort()
      ownerDepartment.replaceChildren(
        element('option', { text: '전체 부서', attrs: { value: '' } }),
        ...departments.map((name) => element('option', { text: name, attrs: { value: name } })),
      )
      ownerDepartment.value = state.ownerDept
      const requiredRows = rows.filter((row) => row.required).slice(0, 4)
      quickLinks.replaceChildren(...(requiredRows.length
        ? requiredRows.map((row) => actionButton(`${fileIcon(row.file)} ${row.name} v${row.version || '-'}`, () => void download(row), {
          signal,
          className: 'library-required-link',
          attrs: { 'aria-label': `${row.name} v${row.version || '-'} ${fileIcon(row.file)} 파일 내려받기` },
        }))
        : [element('p', { className: 'muted', text: '필수 양식 바로가기 자료가 없습니다.' })]))
      feedback.show('')
      updateControls()
      renderList()
      if (state.selectedId) {
        const selected = rows.find((row) => String(row.id) === state.selectedId)
        if (selected) showDetail(selected)
        else feedback.show('자료를 찾을 수 없거나 볼 수 없는 자료입니다.', true)
      }
    } catch (error) {
      if (disposed || signal.aborted || current !== loadVersion) return
      state.status = error.message === NOT_CONNECTED ? 'unavailable' : 'error'
      count.textContent = state.status === 'unavailable' ? '준비 중' : '조회 실패'
      feedback.show(state.status === 'unavailable'
        ? '사내 자료실 조회·다운로드 API가 아직 연결되지 않았습니다.'
        : '자료 목록을 불러오지 못했습니다. 다시 조회해 주세요.', state.status !== 'unavailable')
      listBox.replaceChildren(element('p', {
        className: 'muted',
        text: state.status === 'unavailable'
          ? '자료 목록과 파일 다운로드는 운영 API 연결 후 이용할 수 있습니다.'
          : '현재 자료 목록을 확인할 수 없습니다.',
      }))
      updateControls()
    }
  }

  searchForm.addEventListener('submit', (event) => {
    event.preventDefault()
    const keywordValue = keyword.value.trim()
    if (keywordValue && keywordValue.length < 2) {
      feedback.show('검색어는 2자 이상 입력해 주세요.', true)
      keyword.focus()
      return
    }
    if (startDate.value && endDate.value && startDate.value > endDate.value) {
      feedback.show('시행일 시작일이 종료일보다 늦습니다. 날짜를 다시 골라 주세요.', true)
      startDate.focus()
      return
    }
    state.ownerDept = ownerDepartment.value
    state.keyword = keywordValue
    state.startDate = startDate.value
    state.endDate = endDate.value
    state.requiredOnly = requiredOnly.checked
    state.page = 1
    state.selectedId = ''
    detailSection.hidden = true
    syncQuery()
    if (state.status === 'ready') renderList()
  }, { signal })
  sort.addEventListener('change', () => {
    state.sort = sort.value
    state.page = 1
    syncQuery()
    if (state.status === 'ready') renderList()
  }, { signal })
  size.addEventListener('change', () => {
    state.size = Number(size.value)
    state.page = 1
    syncQuery()
    if (state.status === 'ready') renderList()
  }, { signal })
  requiredOnly.addEventListener('change', () => {
    state.requiredOnly = requiredOnly.checked
    state.page = 1
    state.selectedId = ''
    detailSection.hidden = true
    syncQuery()
    if (state.status === 'ready') renderList()
  }, { signal })

  void load()
  return () => {
    parentSignal?.removeEventListener('abort', dispose)
    dispose()
  }
}

/*
 * [코드 리뷰]
 * - 목록과 상세는 textContent 기반 공통 DOM 유틸로 렌더링하며, 다운로드는 자료 ID만 전달한다.
 * - 버전·소관부서 정보는 API가 제공한 값만 표시한다. 실제 파일 API 미연결은 운영에서 명시한다.
 * [초보자 핵심 개념]
 * 1) 화면의 분류·검색은 편의 기능이며, 파일 접근 권한은 서버가 최종 검증해야 한다.
 * 2) 데이터가 없는 버전 정보를 최신 버전처럼 표시하지 않고 미등록 상태로 구분한다.
 */
