/**
 * @fileName noti-mgt-screen.js
 * @description 전사 공지사항을 등록·수정·삭제하고 게시 여부와 상단 고정을 관리한다.
 * @see 콘텐츠알림 관리 > 공지사항 관리 (CSM_NOTI_MGT)
 * @중요기능 분류·상태 검색, 공지 등록·수정·삭제, 게시/게시중지 전환, 상단 고정
 * @dependencies ../../components/kit/admin-kit.js, ../../features/admin/preview-store.js
 *               ../../features/admin/api-store.js, ../../features/portal/portal-service.js
 * @연계API content/notices (조회·등록·수정·삭제, 게시 상태 PATCH {id}/status, 최신 100건)
 * @history 2026.11.14 화면 신규 구현
 * @history 2026.11.15 운영 모드를 서버 API 에 연결
 * @history 2026.11.20 검색 초기화와 게시 상태 표시 및 조회 한도 안내 추가
 */
import { element } from '../../common/dom.js'
import { actionButton, button } from '../../components/form/button.js'
import { downloadBlob } from '../../components/widgets/download.js'
import { createModal } from '../../components/ui/modal.js'
import { toast } from '../../components/ui/alert-dialog.js'
import { pageHeader } from '../../components/kit/screen-kit.js'
import { createApiCall } from '../../common/api-response.js'
import { createPreviewStore } from '../../features/admin/preview-store.js'

const STATUS_LABEL = {
  PUBLISHED: '게시중',
  RESERVED: '예약',
  DRAFT: '임시',
  ENDED: '종료',
  HIDDEN: '숨김',
  DELETED: '삭제',
}

const SEED = [
  { id: 148, no: 1, pin: 'P1', category: '긴급', title: '[N] 연말정산 일정/서류 제출', audience: '전사', audienceExtra: [], period: '11-23 ~ 12-31', status: 'PUBLISHED', attachments: 2, scan: 'NORMAL', viewRate: 81.0, department: '인사총무', files: [
    { name: '연말정산_매뉴얼.pdf', size: '3.2MB', scan: 'NORMAL' },
    { name: '공제신고서_예시.xlsx', size: '420KB', scan: 'NORMAL' },
  ] },
  { id: 147, no: 2, pin: 'P2', category: '안내', title: '동절기 사옥 보안점검 안내', audience: '전사', audienceExtra: [], period: '11-20 ~ 12-20', status: 'PUBLISHED', attachments: 1, scan: 'NORMAL', viewRate: 64.2, department: '총무지원', files: [{ name: '보안점검_안내.pdf', size: '1.1MB', scan: 'NORMAL' }] },
  { id: 146, no: 3, pin: '-', category: 'IT점검', title: 'WCPS 정기 점검(12/20 22시)', audience: '전사', audienceExtra: [], period: '12-15 ~ 12-21', status: 'RESERVED', attachments: 0, scan: 'NORMAL', viewRate: null, department: '클라우드', files: [] },
  { id: 145, no: 4, pin: '-', category: '부서', title: '주간업무보고 양식 변경', audience: '디지털혁신+2', audienceExtra: ['디지털혁신본부', '디지털전략팀', '데이터플랫폼팀'], period: '11-21 ~ 무기한', status: 'PUBLISHED', attachments: 1, scan: 'NORMAL', viewRate: 92.5, department: '디지털', files: [{ name: '업무보고양식.xlsx', size: '85KB', scan: 'NORMAL' }] },
  { id: 144, no: 5, pin: '-', category: '일반', title: '12월 구내식당 식단표', audience: '전사', audienceExtra: [], period: '11-19 ~ 11-30', status: 'ENDED', attachments: 1, scan: 'NORMAL', viewRate: 57.1, department: '복리후생', files: [{ name: '12월식단표.pdf', size: '640KB', scan: 'NORMAL' }] },
  { id: 143, no: 6, pin: '-', category: '인사', title: '2027 조직개편 안내(초안)', audience: '전사', audienceExtra: [], period: '미지정', status: 'DRAFT', attachments: 1, scan: 'INFECTED', viewRate: null, department: '인사총무', files: [{ name: '조직개편_초안.docx', size: '780KB', scan: 'INFECTED' }] },
]

for (let index = 7; index <= 148; index += 1) {
  const status = index % 12 === 0 ? 'HIDDEN' : index % 9 === 0 ? 'ENDED' : index % 14 === 0 ? 'RESERVED' : index % 17 === 0 ? 'DRAFT' : 'PUBLISHED'
  SEED.push({
    id: index + 100,
    no: index,
    pin: '-',
    category: ['일반', '안내', '인사', '부서', 'IT점검'][index % 5],
    title: `부서 공지사항 안내 ${String(index).padStart(3, '0')}`,
    audience: '전사',
    audienceExtra: [],
    period: '12-01 ~ 12-31',
    status,
    attachments: index % 4 === 0 ? 1 : 0,
    scan: 'NORMAL',
    viewRate: status === 'PUBLISHED' ? 58 + (index % 37) : null,
    department: ['인사총무', '디지털', '영업지원', '물류운영', '고객지원'][index % 5],
    files: index % 4 === 0 ? [{ name: `공지첨부_${index}.pdf`, size: '320KB', scan: 'NORMAL' }] : [],
  })
}

export function mount(context) {
  const store = context.preview ? createPreviewStore('CSM_NOTI_MGT', SEED, {
    sort: (a, b) => (a.pin === '-' ? 1 : 0) - (b.pin === '-' ? 1 : 0) || a.no - b.no,
  }) : null
  const controller = new AbortController()
  const call = createApiCall((...args) => context.request(...args), '공지사항 요청에 실패했습니다.', { signal: controller.signal, useResponseMessage: true })
  const modal = createModal()
  const state = { rows: [], selected: new Set(), page: 1, size: 20, status: '', selectedRow: null, loading: false }

  const page = element('div', { className: 'noti-mgt-page' })
  page.append(...pageHeader(context.route, '전사 공지사항을 등록하고 게시·열람 현황을 관리합니다.', context.preview))
  page.append(modal.element)

  const searchBox = element('section', { className: 'noti-search-box' })
  searchBox.append(element('h2', { className: 'section-title', text: '조회 조건' }))
  const searchForm = element('form', { className: 'noti-search-grid', attrs: { 'aria-label': '공지 검색' } })
  const controls = {}

  const field = (labelText, control, wide = false) => element('label', { className: `form-field${wide ? ' form-field-wide' : ''}` }, [
    element('span', { className: 'form-field-label', text: labelText }),
    control,
  ])
  const select = (name, values) => {
    const control = element('select', { className: 'form-control', attrs: { name } })
    values.forEach(([value, label]) => control.append(new Option(label, value)))
    controls[name] = control
    return control
  }
  const input = (name, type = 'text') => {
    const control = element('input', { className: 'form-control', attrs: { name, type } })
    controls[name] = control
    return control
  }

  searchForm.append(
    field('게시범위', select('scope', [['', '전체'], ['ALL', '전사'], ['DEPT', '부서']])),
    field('대상부서', element('span', { className: 'noti-dept-search' }, [
      input('department'),
      button('찾기', { className: 'button button-secondary' }),
    ])),
    field('구분', select('category', [['', '전체'], ['긴급', '긴급'], ['안내', '안내'], ['IT점검', 'IT점검'], ['부서', '부서'], ['인사', '인사'], ['일반', '일반']])),
    field('상태', select('status', [['', '전체(삭제제외)'], ['PUBLISHED', '게시중'], ['RESERVED', '예약'], ['DRAFT', '임시'], ['ENDED', '종료'], ['HIDDEN', '숨김'], ['DELETED', '삭제']])),
    field('고정', select('pin', [['', '전체'], ['Y', '고정'], ['N', '일반']])),
    field('게시기간', element('span', { className: 'noti-period' }, [input('from', 'date'), element('span', { text: '~' }), input('to', 'date')]), true),
    field('검색어', input('keyword')),
  )
  if (new URLSearchParams(globalThis.location.search).get('role_id') === 'ROLE_DEPT_NOTI') {
    controls.scope.value = 'DEPT'
    controls.scope.disabled = true
    controls.department.value = '디지털혁신팀'
  }
  // 필드가 7개 이상이라 2행이 모두 차므로 버튼 영역은 별도 행(search-actions-row)에 두고, 삭제 포함 체크는 버튼 왼쪽에 둔다.
  const searchActions = element('div', { className: 'search-actions search-actions-row' })
  const resetButton = actionButton('초기화', () => {
    searchForm.reset()
    state.status = ''
    void load()
  }, { className: 'button button-secondary', signal: controller.signal })
  const searchButton = button('조회', { className: 'button' })
  searchButton.setAttribute('type', 'submit')
  searchActions.append(element('label', { className: 'noti-delete-check' }, [input('includeDeleted', 'checkbox'), element('span', { text: '삭제 포함' })]), resetButton, searchButton)
  searchForm.append(searchActions)
  searchForm.addEventListener('submit', (event) => {
    event.preventDefault()
    if (controls.from.value && controls.to.value && controls.from.value > controls.to.value) {
      void toast('게시기간 시작일이 종료일보다 늦습니다.')
      controls.from.focus()
      return
    }
    state.page = 1
    void load()
  }, { signal: controller.signal })
  searchBox.append(searchForm)
  page.append(searchBox)

  const toolbar = element('section', { className: 'noti-toolbar panel' })
  const toolbarTop = element('div', { className: 'noti-toolbar-top' })
  const totalText = element('strong', { className: 'noti-total', text: '공지 목록 총 148건' })
  const tabs = element('div', { className: 'noti-status-tabs', attrs: { role: 'tablist' } })
  const toolbarRight = element('div', { className: 'noti-toolbar-actions' })
  toolbarRight.append(
    actionButton('고정순서', () => openPinManager(), { className: 'button button-secondary', signal: controller.signal }),
    actionButton('엑셀', () => void exportNotices(), { className: 'button button-secondary', signal: controller.signal }),
    actionButton('+공지등록', () => openEditor(), { className: 'button', signal: controller.signal }),
  )
  toolbarTop.append(totalText, tabs, toolbarRight)

  const toolbarRow = element('div', { className: 'noti-selection-row' })
  const selectedText = element('span', { className: 'noti-selected-count', text: '선택 0건' })
  const editCopy = element('div', { className: 'noti-selection-actions' })
  const editButton = actionButton('수정', () => openEditor(state.selectedRow), { className: 'button button-secondary', signal: controller.signal })
  const copyButton = actionButton('복사등록', () => openEditor(null, true), { className: 'button button-secondary', signal: controller.signal })
  editCopy.append(editButton, copyButton)
  const bulk = element('div', { className: 'noti-bulk-actions' })
  const bulkButtons = [
    ['게시종료', 'END'],
    ['숨김', 'HIDDEN'],
    ['삭제', 'DELETED'],
    ['복구', 'PUBLISHED'],
  ].map(([label, action]) => {
    const control = actionButton(label, () => void runBulk(action, label), { className: 'button button-secondary', signal: controller.signal })
    bulk.append(control)
    return control
  })
  const sortControl = selectControl('noti-sort', [['FIXED', '고정 > 시작일시 최신'], ['START_DESC', '시작일시 최신'], ['VIEW_DESC', '열람률 높은순']])
  sortControl.addEventListener('change', () => void load(), { signal: controller.signal })
  toolbarRow.append(selectedText, editCopy, bulk)
  toolbarRow.append(element('span', { className: 'noti-sort-label', text: '정렬' }), sortControl)
  toolbar.append(toolbarTop, toolbarRow)
  page.append(toolbar)

  const mobileStatusTabs = element('div', { className: 'noti-mobile-tabs', attrs: { role: 'tablist' } })
  page.append(mobileStatusTabs)
  const gridTitle = element('h2', { className: 'section-title noti-grid-title', text: '공지 목록 (행 클릭: 하단 요약 갱신 / 더블클릭: 수정)' })
  const gridBox = element('div', { className: 'noti-grid-box' })
  const paginationBox = element('div', { className: 'noti-pagination-row' })
  page.append(gridTitle, gridBox, paginationBox)

  const summaryGrid = element('div', { className: 'noti-summary-grid' })
  const summaryPanel = element('section', { className: 'panel noti-summary-panel' })
  const readPanel = element('section', { className: 'panel noti-read-panel' })
  summaryGrid.append(summaryPanel, readPanel)
  page.append(summaryGrid)
  page.append(element('footer', { className: 'noti-footer' }, [
    element('span', { text: '게시 상태는 서버 기준일시로 계산합니다.' }),
    actionButton('요약 접기 ▲', () => {
      summaryGrid.hidden = !summaryGrid.hidden
    }, { className: 'text-button', signal: controller.signal }),
  ]))

  context.container.append(page)

  function selectControl(name, options) {
    const control = element('select', { className: 'form-control', attrs: { name } })
    options.forEach(([value, label]) => control.append(new Option(label, value)))
    return control
  }

  function matches(row) {
    const scope = controls.scope?.value
    const department = controls.department?.value.trim()
    const category = controls.category?.value
    const status = state.status || controls.status?.value
    const pin = controls.pin?.value
    const keyword = controls.keyword?.value.trim()
    if (scope === 'DEPT' && row.audience !== '전사') return false
    if (department && !row.department.includes(department)) return false
    if (category && row.category !== category) return false
    if (status && row.status !== status) return false
    if (pin === 'Y' && row.pin === '-') return false
    if (pin === 'N' && row.pin !== '-') return false
    if (keyword && !row.title.includes(keyword)) return false
    if (!controls.includeDeleted.checked && row.status === 'DELETED') return false
    if (controls.from.value && row.period !== '미지정') {
      const toText = controls.to.value
      const searchFrom = controls.from.value
      const searchTo = toText || '9999-12-31'
      const periodParts = row.period.match(/(\d{2})-(\d{2})\s*~\s*(?:(\d{2})-(\d{2})|무기한)/)
      if (periodParts) {
        const rowFrom = `2026-${periodParts[1]}-${periodParts[2]}`
        const rowTo = periodParts[3] ? `2026-${periodParts[3]}-${periodParts[4]}` : '9999-12-31'
        if (rowFrom > searchTo || rowTo < searchFrom) return false
      }
    }
    return true
  }

  async function load() {
    state.loading = true
    renderLoading()
    let rows
    try {
      if (store) rows = (await store.list({})).filter(matches)
      else {
        const q = new URLSearchParams({ size: '100', include_deleted: String(controls.includeDeleted.checked) })
        const filters = { scope: controls.scope.value, category_nm: controls.category.value,
          status: ({ PUBLISHED: 'POSTING', RESERVED: 'SCHEDULED' })[state.status || controls.status.value] || state.status || controls.status.value, pinned: controls.pin.value, from: controls.from.value,
          to: controls.to.value, keyword: controls.keyword.value.trim() }
        Object.entries(filters).forEach(([key, value]) => { if (value) q.set(key, value) })
        const data = await call(`admin/notices?${q}`)
        rows = data.content.map((row) => {
          const date = (value) => value?.slice(0, 10) || ''
          const start = date(row.publish_from)
          return { id: row.notice_id, no: row.notice_id, version: row.version, title: row.title,
            status: ({ POSTING: 'PUBLISHED', SCHEDULED: 'RESERVED' })[row.disp_status] || row.disp_status,
            category: row.category_nm, audience: row.target_label, audienceExtra: [],
            department: row.post_dept_nm || '-', pin: row.pin_yn === 'Y' ? `P${row.pin_ordr}` : '-',
            period: start ? `${start} ~ ${date(row.publish_to) || '무기한'}` : '미지정',
            files: [], attachments: row.file_cnt, viewRate: null, createdBy: row.created_by, updatedAt: row.updated_at }
        }).filter((row) => !controls.department.value.trim() || row.department.includes(controls.department.value.trim()))
      }
    } catch (error) {
      state.loading = false
      gridBox.replaceChildren(element('p', { text: error.message, attrs: { role: 'alert' } }))
      return
    }
    state.loading = false
    state.rows = rows.sort((a, b) => {
      if (sortControl.value === 'VIEW_DESC') {
        return (b.viewRate ?? -1) - (a.viewRate ?? -1)
      }
      if (a.pin !== '-' && b.pin !== '-') return Number(a.pin.slice(1)) - Number(b.pin.slice(1))
      if (a.pin !== '-') return -1
      if (b.pin !== '-') return 1
      return b.no - a.no
    })
    state.selectedRow = state.rows.find((row) => row.id === state.selectedRow?.id) || state.rows[0] || null
    renderTabs()
    renderGrid()
    renderSummary()
  }

  async function exportNotices() {
    if (store) { void toast('미리보기에서는 공지 엑셀을 내려받을 수 없습니다.'); return }
    try {
      const q = new URLSearchParams({ include_deleted: String(controls.includeDeleted.checked) })
      const status = state.status || controls.status.value
      const filters = { scope: controls.scope.value, category_nm: controls.category.value,
        status: ({ PUBLISHED: 'POSTING', RESERVED: 'SCHEDULED' })[status] || status, pinned: controls.pin.value,
        from: controls.from.value, to: controls.to.value, keyword: controls.keyword.value.trim() }
      Object.entries(filters).forEach(([key, value]) => { if (value) q.set(key, value) })
      const blob = await context.request(`admin/notices/export?${q}`,
        { signal: controller.signal, responseType: 'blob', expectedContentType: 'spreadsheetml.sheet' })
      downloadBlob(blob, 'notices.xlsx')
    } catch (error) { void toast(error.message) }
  }

  function renderLoading() {
    if (!state.loading) return
    gridBox.replaceChildren(element('div', { className: 'noti-loading-state', attrs: { role: 'status', 'aria-live': 'polite' } }, [
      element('div', { className: 'noti-loading-bar' }),
      element('p', { text: '공지 목록을 불러오는 중입니다...' }),
    ]))
  }

  function renderTabs() {
    const base = state.rows
    const counts = {
      ALL: base.length,
      PUBLISHED: base.filter((row) => row.status === 'PUBLISHED').length,
      RESERVED: base.filter((row) => row.status === 'RESERVED').length,
      DRAFT: base.filter((row) => row.status === 'DRAFT').length,
      ENDED: base.filter((row) => row.status === 'ENDED').length,
      HIDDEN: base.filter((row) => row.status === 'HIDDEN').length,
    }
    tabs.replaceChildren(
      tabButton('전체', 'ALL', counts.ALL),
      tabButton('게시중', 'PUBLISHED', counts.PUBLISHED),
      tabButton('예약', 'RESERVED', counts.RESERVED),
      tabButton('임시', 'DRAFT', counts.DRAFT),
      tabButton('종료', 'ENDED', counts.ENDED),
      tabButton('숨김', 'HIDDEN', counts.HIDDEN),
    )
    mobileStatusTabs.replaceChildren(
      tabButton('게시중', 'PUBLISHED', counts.PUBLISHED),
      tabButton('예약', 'RESERVED', counts.RESERVED),
      tabButton('임시', 'DRAFT', counts.DRAFT),
      tabButton('종료', 'ENDED', counts.ENDED),
    )
  }

  function tabButton(label, value, count) {
    const active = state.status === value || (!state.status && value === 'ALL')
    const control = actionButton(`${label} ${count}`, () => {
      state.status = value === 'ALL' ? '' : value
      controls.status.value = ''
      state.page = 1
      void load()
    }, { className: `noti-status-tab${active ? ' is-active' : ''}`, signal: controller.signal })
    return control
  }

  function renderGrid() {
    totalText.textContent = `공지 목록 총 ${state.rows.length}건`
    const totalPages = Math.max(1, Math.ceil(state.rows.length / state.size))
    state.page = Math.min(state.page, totalPages)
    const start = (state.page - 1) * state.size
    const pageRows = state.rows.slice(start, start + state.size)
    const table = element('table', { className: 'noti-table' })
    table.append(
      element('thead', {}, [element('tr', {}, [
        thCheck(),
        element('th', { text: 'No', attrs: { scope: 'col' } }),
        element('th', { text: '고정', attrs: { scope: 'col' } }),
        element('th', { text: '구분', attrs: { scope: 'col' } }),
        element('th', { text: '제목', attrs: { scope: 'col' } }),
        element('th', { text: '공개대상', attrs: { scope: 'col' } }),
        element('th', { text: '게시기간', attrs: { scope: 'col' } }),
        element('th', { text: '상태', attrs: { scope: 'col' } }),
        element('th', { text: '첨부', attrs: { scope: 'col' } }),
        element('th', { text: '열람률', attrs: { scope: 'col' } }),
        element('th', { text: '게시부서', attrs: { scope: 'col' } }),
      ])]),
    )
    const body = element('tbody')
    pageRows.forEach((row, index) => {
      const tr = element('tr', { className: row.pin !== '-' ? 'is-pinned' : '' })
      if (state.selectedRow?.id === row.id) tr.classList.add('is-selected')
      const checkbox = element('input', { attrs: { type: 'checkbox', 'aria-label': `${row.title} 선택` } })
      checkbox.checked = state.selected.has(row.id)
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) state.selected.add(row.id)
        else state.selected.delete(row.id)
        updateSelection()
      }, { signal: controller.signal })
      tr.append(
        element('td', {}, [checkbox]),
        element('td', { text: String(start + index + 1) }),
        element('td', { text: row.pin === '-' ? '-' : `📌${row.pin}` }),
        element('td', { text: row.category }),
        element('td', { className: 'noti-title-cell', text: row.title }),
        element('td', { text: row.audience, attrs: row.audienceExtra.length ? { title: row.audienceExtra.join(', ') } : {} }),
        element('td', { text: row.period }),
        element('td', {}, [statusBadge(row.status)]),
        element('td', {}, [attachmentCell(row)]),
        element('td', { text: row.viewRate === null ? '-' : `${row.viewRate.toFixed(1)}%` }),
        element('td', { text: row.department }),
      )
      tr.addEventListener('click', (event) => {
        if (event.target instanceof HTMLInputElement) return
        state.selectedRow = row
        renderGrid()
        renderSummary()
      }, { signal: controller.signal })
      tr.addEventListener('dblclick', () => openEditor(row), { signal: controller.signal })
      body.append(tr)
    })
    table.append(body)
    const mobileCards = element('div', { className: 'noti-mobile-list' })
    pageRows.forEach((row) => {
      const card = element('article', { className: 'noti-mobile-card' })
      card.append(
        element('div', { className: 'noti-mobile-card-head' }, [
          element('span', { className: 'noti-mobile-pin', text: row.pin === '-' ? row.category : `고정${row.pin}` }),
          element('strong', { text: row.title }),
        ]),
        element('div', { className: 'noti-mobile-meta', text: `${row.audience}  ${row.period}  ${STATUS_LABEL[row.status]}` }),
        element('div', { className: 'noti-mobile-card-actions' }, [
          element('span', { text: `열람 ${row.viewRate === null ? '-' : `${row.viewRate.toFixed(1)}%`}  첨부 ${row.attachments}` }),
          row.status === 'PUBLISHED' ? actionButton('게시종료', () => {
            state.selected = new Set([row.id])
            updateSelection()
            void runBulk('END', '게시종료')
          }, { className: 'button button-secondary', signal: controller.signal }) : element('span'),
        ]),
      )
      card.addEventListener('click', () => {
        state.selectedRow = row
        renderSummary()
        if (globalThis.innerWidth <= 704) {
          summaryGrid.classList.add('is-mobile-open')
        }
        summaryGrid.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, { signal: controller.signal })
      mobileCards.append(card)
    })
    gridBox.replaceChildren(
      element('div', { className: 'table-scroll noti-table-scroll' }, [table]),
      mobileCards,
    )
    renderPagination(start, state.rows.length)
  }

  function thCheck() {
    const th = element('th', { attrs: { scope: 'col' } })
    const all = element('input', { attrs: { type: 'checkbox', 'aria-label': '현재 페이지 전체 선택' } })
    all.addEventListener('change', () => {
      const start = (state.page - 1) * state.size
      state.rows.slice(start, start + state.size).forEach((row) => all.checked ? state.selected.add(row.id) : state.selected.delete(row.id))
      renderGrid()
      updateSelection()
    }, { signal: controller.signal })
    th.append(all)
    return th
  }

  function statusBadge(status) {
    return element('span', { className: `noti-status-badge status-${status.toLowerCase()}`, text: STATUS_LABEL[status] })
  }

  function attachmentCell(row) {
    if (!row.attachments) return element('span', { text: '-' })
    const box = element('span', { className: 'noti-attachment' })
    box.append(element('span', { text: `📎${row.attachments}` }))
    if (row.scan === 'INFECTED' || row.scan === 'CHECKING') box.append(element('span', { className: 'noti-security-warning', text: '⚠1' }))
    return box
  }

  function renderPagination(start, total) {
    paginationBox.replaceChildren()
    paginationBox.append(
      element('label', { className: 'noti-page-size' }, [element('span', { text: '페이지당' }), element('select', { className: 'form-control', attrs: { 'aria-label': '페이지당 건수' }, text: '' })]),
    )
    const sizeSelect = paginationBox.querySelector('select')
    ;[20, 50, 100].forEach((size) => sizeSelect.append(new Option(`${size}건`, String(size))))
    sizeSelect.value = String(state.size)
    sizeSelect.addEventListener('change', () => { state.size = Number(sizeSelect.value); state.page = 1; renderGrid() }, { signal: controller.signal })

    const nav = element('nav', { className: 'noti-pager', attrs: { 'aria-label': '공지 목록 페이지' } })
    const totalPages = Math.max(1, Math.ceil(total / state.size))
    const add = (label, target, disabled = false, active = false) => nav.append(actionButton(label, () => { state.page = target; renderGrid() }, { className: `page-button${active ? ' is-active' : ''}`, signal: controller.signal, attrs: { disabled: disabled ? '' : null } }))
    add('처음', 1, state.page === 1)
    add('<', Math.max(1, state.page - 1), state.page === 1)
    for (let pageNo = 1; pageNo <= totalPages; pageNo += 1) {
      if (pageNo <= 5 || pageNo > totalPages - 2) add(String(pageNo), pageNo, false, state.page === pageNo)
    }
    add('>', Math.min(totalPages, state.page + 1), state.page === totalPages)
    add('마지막', totalPages, state.page === totalPages)
    paginationBox.append(nav)
    paginationBox.append(element('span', { className: 'noti-page-count', text: `합계 ${total} | 누계 ${SEED.length}` }))
  }

  function updateSelection() {
    const count = state.selected.size
    selectedText.textContent = `선택 ${count}건`
    const single = count === 1
    editButton.disabled = !single
    copyButton.disabled = !single
    bulkButtons.forEach((control) => { control.disabled = count === 0 })
    editButton.title = count > 1 ? '단건 작업은 1건만 선택해 주세요.' : ''
    copyButton.title = count > 1 ? '단건 작업은 1건만 선택해 주세요.' : ''
  }

  function renderSummary() {
    const row = state.selectedRow
    if (!row) {
      summaryPanel.replaceChildren(element('p', { className: 'noti-empty-summary', text: '선택된 공지가 없습니다.' }))
      readPanel.replaceChildren(element('p', { className: 'noti-empty-summary', text: '열람 현황을 표시할 공지를 선택해 주세요.' }))
      return
    }
    summaryPanel.replaceChildren(
      element('div', { className: 'noti-panel-heading' }, [
        element('h2', { text: `선택 공지 요약 (ID: NOTI-2026-${String(row.id).padStart(4, '0')})` }),
        element('div', { className: 'noti-summary-actions' }, [
          actionButton('포털 미리보기', () => openPreview(row), { className: 'button button-secondary', signal: controller.signal }),
          actionButton('변경이력', () => openHistory(row), { className: 'button button-secondary', signal: controller.signal }),
          actionButton('수정', () => openEditor(row), { className: 'button', signal: controller.signal }),
        ]),
      ]),
      element('div', { className: 'noti-summary-title' }, [
        element('span', { className: 'noti-category-badge', text: row.category }),
        row.pin !== '-' ? element('span', { className: 'noti-pin-badge', text: `고정 ${row.pin}` }) : element('span'),
        element('strong', { text: row.title }),
      ]),
      element('dl', { className: 'noti-detail-list' }, [
        detail('공개대상', row.audience),
        detail('게시기간', `${row.period} (KST)`),
        detail('상단고정', row.pin === '-' ? '-' : `${row.pin} (고정 종료: 2026-12-15 18:00)`),
        detail('작성정보', store ? '인사총무팀 정인사 / 수정 2026-11-24 10:12' : [row.createdBy, row.updatedAt].filter(Boolean).join(' / ')),
        detail('첨부', row.files.length ? row.files.map((file) => element('span', { className: `noti-file${file.scan !== 'NORMAL' ? ' is-warning' : ''}`, text: `• ${file.name} (${file.size} / ${file.scan === 'NORMAL' ? '검사 정상' : file.scan === 'CHECKING' ? '검사중' : '감염'}${file.scan !== 'NORMAL' ? ' · 수정 화면에서 삭제해 주세요' : ''})` })) : '-'),
        detail('알림발송', store ? '웹 알림 발송완료 1,520건 (2026-11-23 09:00)' : '-'),
      ]),
    )

    if (!store) {
      readPanel.replaceChildren(element('h2', { text: '열람 현황' }),
        actionButton('열람현황', () => void openReadStatus(row), { className: 'button button-secondary', signal: controller.signal }))
      return
    }

    if (!['PUBLISHED', 'PUBLISHED'].includes(row.status) && row.status === 'RESERVED' || row.status === 'DRAFT' || row.status === 'ENDED') {
      readPanel.replaceChildren(
        element('h2', { text: '열람 현황 요약' }),
        element('div', { className: 'noti-read-disabled', text: '예약·임시·종료 공지는 열람 현황 집계 대상이 아닙니다.' }),
      )
      return
    }
    const departments = [
      ['영업1팀', 118, 80, 67.8],
      ['물류운영팀', 85, 62, 72.9],
      ['고객지원팀', 64, 49, 76.6],
    ]
    const readTableBody = element('tbody')
    departments.forEach((dept) => {
      const rowNode = element('tr')
      dept.forEach((value, index) => rowNode.append(element('td', { text: index === 3 ? `${value.toFixed(1)}%` : String(value) })))
      readTableBody.append(rowNode)
    })
    const readTable = element('table', { className: 'noti-read-table' }, [
      element('thead', {}, [element('tr', {}, [
        element('th', { text: '부서명 (열람률순)' }),
        element('th', { text: '대상(명)' }),
        element('th', { text: '열람(명)' }),
        element('th', { text: '열람률' }),
      ])]),
      readTableBody,
    ])
    readPanel.replaceChildren(
      element('div', { className: 'noti-panel-heading' }, [
        element('h2', { text: '열람 현황 요약 (실시간 집계)' }),
        element('div', { className: 'noti-read-actions' }, [
          actionButton('독촉발송', () => openReminder(), { className: 'button button-secondary', signal: controller.signal }),
          actionButton('열람현황', () => openReadStatus(row), { className: 'button button-secondary', signal: controller.signal }),
        ]),
      ]),
      element('strong', { text: `대상 1,520명 중 ${Math.round(1520 * (row.viewRate ?? 81) / 100)}명 열람 (${(row.viewRate ?? 81).toFixed(1)}%)` }),
      element('div', { className: 'noti-progress', attrs: { role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(row.viewRate ?? 81) } }, [element('span', { style: '', text: '' })]),
      readTable,
      element('p', { className: 'noti-read-note', text: '* 미열람 인원이 많은/열람률 하위 3개 부서 우선 노출' }),
    )
    const progressBar = readPanel.querySelector('.noti-progress span')
    if (progressBar) progressBar.style.width = `${row.viewRate ?? 81}%`
  }

  function detail(labelText, value) {
    const node = element('dd', { className: 'noti-detail-value' })
    if (Array.isArray(value)) node.append(...value)
    else node.textContent = value
    return element('div', { className: 'noti-detail-row' }, [
      element('dt', { text: labelText }),
      node,
    ])
  }

  async function openLiveEditor(row, copy) {
    try {
      const saved = row ? await call(`admin/notices/${encodeURIComponent(row.id)}`) : null
      const editing = Boolean(saved) && !copy
      const [titleLabel, title] = fieldEditor('제목', 'text', copy ? `[복사] ${saved.title}` : saved?.title || '')
      title.maxLength = 100
      const [categoryLabel, category] = fieldEditor('구분', 'text', saved?.category_nm || '일반')
      category.maxLength = 30
      const [fromLabel, from] = fieldEditor('게시 시작', 'datetime-local', saved?.publish_from || '')
      const [toLabel, to] = fieldEditor('게시 종료', 'datetime-local', saved?.publish_to || '')
      const body = element('textarea', { className: 'form-control', attrs: { 'aria-label': '공지 본문', rows: 7, maxlength: 20000 } })
      body.value = saved?.body || ''
      const errorBox = element('p', { attrs: { role: 'alert' } })
      const form = element('div', { className: 'noti-editor-popup' }, [
        element('label', {}, [titleLabel, title]), element('label', {}, [categoryLabel, category]),
        element('label', {}, [fromLabel, from]), element('label', {}, [toLabel, to]),
        element('p', { text: saved?.scope === 'DEPT' ? '공개 범위: 기존 대상 부서' : '공개 범위: 전사' }),
        body, errorBox,
      ])
      let saving = false
      const save = async (action) => {
        if (saving) return
        if (!title.value.trim() || !category.value.trim()) { errorBox.textContent = '제목과 구분을 입력해 주세요.'; return }
        saving = true
        try {
          await call(editing ? `admin/notices/${encodeURIComponent(row.id)}` : 'admin/notices', {
            method: editing ? 'PUT' : 'POST',
            body: {
              action, title: title.value.trim(), category_nm: category.value.trim(),
              urgent_yn: saved?.urgent_yn || 'N', scope: saved?.scope || 'ALL',
              targets: saved?.targets?.map(({ dept_id, include_sub_yn }) => ({ dept_id, include_sub_yn })),
              publish_from: from.value || null, publish_to: to.value || null,
              post_dept_id: saved?.post_dept_id, pin_yn: editing ? saved.pin_yn : 'N',
              pin_ordr: editing ? saved.pin_ordr : null, pin_to: editing ? saved.pin_to : null,
              notify_yn: editing ? saved.notify_yn : 'N', file_grp_id: editing ? saved.file_grp_id : null,
              body: body.value, version: editing ? saved.version : null,
            },
          })
          modal.close()
          await load()
          void toast('공지를 저장했습니다.')
        } catch (error) { errorBox.textContent = error.message } finally { saving = false }
      }
      form.append(element('div', { className: 'noti-editor-actions' }, [
        actionButton('취소', () => modal.close(), { signal: controller.signal, className: 'button button-secondary' }),
        actionButton('임시저장', () => void save('DRAFT'), { signal: controller.signal, className: 'button button-secondary',
          attrs: editing && saved.status_code === 'PUBLISHED' ? { disabled: '' } : {} }),
        actionButton(editing ? '게시 반영' : '게시', () => void save('PUBLISH'), { signal: controller.signal, className: 'button' }),
      ]))
      modal.open(editing ? '공지 수정' : '공지 등록', form)
    } catch (error) { void toast(error.message) }
  }

  function openEditor(row = null, copy = false) {
    if (!store) { void openLiveEditor(row, copy); return }
    const editing = Boolean(row) && !copy
    const title = copy ? `[복사] ${row?.title || ''}` : row?.title || ''
    const body = element('div', { className: 'noti-editor-popup' })
    const titleControl = fieldEditor('제목', 'text', title, '27/250')
    const categoryControl = fieldEditor('구분', 'text', row?.category || '인사')
    const departmentControl = fieldEditor('게시부서', 'text', row?.department || '인사총무팀')

    const basic = element('section', { className: 'noti-editor-section' }, [
      element('h3', { text: '1. 기본 정보' }),
      element('div', { className: 'noti-editor-grid' }, [
        element('label', { className: 'noti-editor-field noti-editor-field-wide' }, [titleControl[0], titleControl[1]]),
        element('label', { className: 'noti-editor-field' }, [categoryControl[0], categoryControl[1]]),
        element('label', { className: 'noti-editor-check' }, [element('input', { attrs: { type: 'checkbox', checked: row?.category === '긴급' ? '' : undefined } }), element('span', { text: '긴급(빨간 배지)' })]),
        element('label', { className: 'noti-editor-field' }, [departmentControl[0], departmentControl[1]]),
      ]),
    ])

    const audience = element('section', { className: 'noti-editor-section' }, [
      element('h3', { text: '2. 공개 대상' }),
      element('div', { className: 'noti-audience-options' }, [
        element('label', {}, [element('input', { attrs: { type: 'radio', name: 'audience', checked: '' } }), element('span', { text: '전사' })]),
        element('label', {}, [element('input', { attrs: { type: 'radio', name: 'audience' } }), element('span', { text: '부서' })]),
        element('strong', { text: '예상 대상 1,520명' }),
        actionButton('대상 다시 계산', () => void toast('대상 인원을 다시 계산했습니다.'), { className: 'button button-secondary', signal: controller.signal }),
      ]),
      element('div', { className: 'noti-target-depts' }, [
        element('span', { className: 'noti-tag', text: '영업1팀 ×' }),
        element('span', { className: 'noti-tag', text: '영업2팀 ×' }),
        element('span', { className: 'noti-tag', text: '디지털혁신팀 ×' }),
        actionButton('찾기', () => void toast('담당 부서 목록을 표시합니다.'), { className: 'button button-secondary', signal: controller.signal }),
      ]),
    ])

    const schedule = element('section', { className: 'noti-editor-section' }, [
      element('h3', { text: '3. 게시기간과 고정' }),
      element('div', { className: 'noti-editor-grid' }, [
        fieldEditorInline('게시시작', '2026-11-23', '09:00'),
        fieldEditorInline('게시종료', row?.period?.includes('무기한') ? '' : '2026-12-31', '18:00'),
        element('label', { className: 'noti-editor-check' }, [element('input', { attrs: { type: 'checkbox' } }), element('span', { text: '종료일 없음(무기한)' })]),
        element('label', { className: 'noti-editor-check' }, [element('input', { attrs: { type: 'checkbox', checked: row?.pin !== '-' ? '' : undefined } }), element('span', { text: '상단고정' })]),
        element('label', { className: 'noti-editor-field' }, [element('span', { text: '고정순서' }), selectControl('noti-pin-order', [['P1', 'P1'], ['P2', 'P2'], ['P3', 'P3'], ['P4', 'P4'], ['P5', 'P5']])]),
        element('label', { className: 'noti-editor-check' }, [element('input', { attrs: { type: 'checkbox', checked: '' } }), element('span', { text: '게시 시점에 대상자에게 웹 알림 발송' })]),
      ]),
    ])

    const bodyEditor = element('section', { className: 'noti-editor-section' }, [
      element('h3', { text: '4. 본문' }),
      element('div', { className: 'noti-rich-toolbar', text: '[B] [I] [U] [S] | [목록] [번호] [표] [링크] [이미지] | [HTML 보기]' }),
      element('textarea', { className: 'noti-rich-body', text: '안녕하십니까, 인사총무팀입니다.\n2026년 귀속 연말정산 일정 및 소득/세액공제 증명서류 제출 방법을 안내드립니다.', attrs: { 'aria-label': '공지 본문', rows: '7' } }),
      element('div', { className: 'noti-editor-byte', text: '12,480 / 500,000 byte' }),
    ])

    const attachments = element('section', { className: 'noti-editor-section' }, [
      element('h3', { text: '5. 첨부파일 (2/10개, 3.6MB / 개당 20MB)' }),
      element('div', { className: 'noti-attachment-hint', text: '허용: pdf, hwp, hwpx, docx, xlsx, pptx, jpg, png  [파일 선택]' }),
      element('div', { className: 'noti-attachment-row' }, [element('strong', { text: '≡ 연말정산_매뉴얼.pdf' }), element('span', { text: '3.2 MB · 검사 정상' }), actionButton('위로', () => {}, { className: 'text-button', signal: controller.signal }), actionButton('아래로', () => {}, { className: 'text-button', signal: controller.signal }), actionButton('삭제', () => {}, { className: 'text-button danger-link', signal: controller.signal })]),
      element('div', { className: 'noti-attachment-row' }, [element('strong', { text: '≡ 공제신고서_예시.xlsx' }), element('span', { text: '420 KB · 검사 정상' }), actionButton('위로', () => {}, { className: 'text-button', signal: controller.signal }), actionButton('아래로', () => {}, { className: 'text-button', signal: controller.signal }), actionButton('삭제', () => {}, { className: 'text-button danger-link', signal: controller.signal })]),
      element('p', { className: 'noti-upload-drop', text: '여기로 파일을 끌어다 놓아도 됩니다. 검사중 또는 감염 파일이 있으면 【게시】가 잠깁니다.' }),
    ])

    if (copy) {
      attachments.replaceChildren(element('h3', { text: '5. 첨부파일 (0/10개)' }), element('p', { className: 'noti-upload-drop', text: '복사등록에서는 원본 첨부파일을 복사하지 않습니다.' }))
    }

    const footer = element('div', { className: 'noti-editor-footer' }, [
      element('span', { className: 'noti-editor-meta', text: `최종수정 정인사 2026-11-24 10:12` }),
      element('div', { className: 'noti-editor-actions' }, [
        actionButton('미리보기', () => openPreview(row), { className: 'button button-secondary', signal: controller.signal }),
        actionButton('임시저장', () => void toast('게시중 공지는 임시저장할 수 없습니다.'), { className: 'button button-secondary', signal: controller.signal, attrs: editing && ['PUBLISHED', 'RESERVED'].includes(row?.status) ? { disabled: '' } : {} }),
        actionButton('취소', () => modal.close(), { className: 'button button-secondary', signal: controller.signal }),
        actionButton(editing ? '게시 반영' : '게시', () => { modal.close(); void toast(editing ? '공지 게시 반영이 완료되었습니다.' : '공지 등록이 완료되었습니다.') }, { className: 'button', signal: controller.signal }),
      ]),
    ])
    body.append(basic, audience, schedule, bodyEditor, attachments, footer)
    modal.open(copy ? '⑦-1 공지 등록 (복사)' : editing ? `⑦-1 공지 수정  NOTI-${String(row.id).padStart(4, '0')}` : '⑦-1 공지 등록', body)
  }

  function fieldEditor(labelText, type, value, countText) {
    const control = element('input', { className: 'form-control', attrs: { type } })
    control.value = value
    if (countText) control.setAttribute('aria-description', countText)
    return [element('span', { text: labelText }), control]
  }

  function fieldEditorInline(labelText, dateValue, timeValue) {
    return element('label', { className: 'noti-editor-field noti-editor-period-field' }, [
      element('span', { text: labelText }),
      element('span', { className: 'noti-inline-period' }, [
        Object.assign(element('input', { className: 'form-control', attrs: { type: 'date' } }), { value: dateValue }),
        Object.assign(element('input', { className: 'form-control', attrs: { type: 'time' } }), { value: timeValue }),
      ]),
    ])
  }

  async function openPreview(row) {
    if (!store) {
      try {
        const saved = await call(`admin/notices/${encodeURIComponent(row.id)}`)
        modal.open(saved.title, element('div', { className: 'noti-preview-popup' }, [
          element('p', { text: saved.category_nm }), element('pre', { text: saved.body || '' }),
        ]))
      } catch (error) { void toast(error.message) }
      return
    }
    const body = element('div', { className: 'noti-preview-popup' })
    body.append(
      element('div', { className: 'noti-preview-toolbar' }, [
        element('span', { text: '홈 > 소통 > 공지사항 > 공지 상세 보기' }),
        element('label', { className: 'noti-preview-view' }, [element('span', { text: '보기' }), selectControl('noti-preview-view', [['PC', 'PC'], ['MOBILE', '모바일']])]),
      ]),
      element('article', { className: 'noti-preview-article' }, [
        element('div', { className: 'noti-preview-badges', text: '[필독] [긴급] [전사]' }),
        element('h2', { text: row?.title || '연말정산 일정 및 서류 제출 안내' }),
        element('dl', { className: 'noti-preview-meta' }, [
          element('div', {}, [element('dt', { text: '작성 부서 / 작성자' }), element('dd', { text: '인사총무팀 / 정인사' })]),
          element('div', {}, [element('dt', { text: '등록일시' }), element('dd', { text: '2026-11-23 09:00 (예정)' })]),
          element('div', {}, [element('dt', { text: '공지 대상 / 게시기간' }), element('dd', { text: '전사 임직원 / 2026-11-23 ~ 2026-12-31' })]),
        ]),
        element('div', { className: 'noti-preview-body', text: '안녕하십니까, 인사총무팀입니다.\n2026년 귀속 연말정산 일정 및 소득/세액공제 증명서류 제출 방법을 안내드립니다.\n1. 국세청 간소화 자료 일괄제공 동의 기한 : 2026년 12월 15일(화) 18:00까지' }),
        element('div', { className: 'noti-preview-files', text: '첨부파일 (2건)  연말정산_매뉴얼.pdf (3.2 MB)  공제신고서_예시.xlsx (420 KB)' }),
      ]),
      element('div', { className: 'noti-preview-warning', text: "! 미리보기는 서버 정제 후 본문으로 그립니다. 정제로 제거된 위험 요소 1건: '<iframe>' (동영상은 링크 삽입)" }),
      element('div', { className: 'noti-editor-actions' }, [
        actionButton('편집으로 돌아가기', () => openEditor(row), { className: 'button', signal: controller.signal }),
      ]),
    )
    const previewView = body.querySelector('select')
    const previewArticle = body.querySelector('.noti-preview-article')
    previewView?.addEventListener('change', () => {
      previewArticle?.classList.toggle('is-mobile', previewView.value === 'MOBILE')
    }, { signal: controller.signal })
    modal.open('⑦-2 포털 미리보기', body)
  }

  async function openReadStatus(row) {
    if (!store) {
      try {
        const data = await call(`admin/notices/${encodeURIComponent(row.id)}/reads`)
        modal.open('열람 현황', element('div', {}, [
          element('p', { text: `대상 ${data.summary.target_cnt}명 중 ${data.summary.read_cnt}명 열람` }),
          element('ul', {}, (data.by_dept || []).map((dept) => element('li', { text: `${dept.dept_nm}: ${dept.read_cnt}/${dept.target_cnt}` }))),
        ]))
      } catch (error) { void toast(error.message) }
      return
    }
    const body = element('div', { className: 'noti-read-popup' })
    const head = element('div', { className: 'noti-read-summary' }, [
      element('strong', { text: '대상 1,520명   열람 1,231명 (81.0%)   미열람 289명' }),
      element('span', { text: '기준 2026-12-15 09:08' }),
      actionButton('새로고침', () => void toast('열람 현황을 새로고침했습니다.'), { className: 'button button-secondary', signal: controller.signal }),
    ])
    const filters = element('div', { className: 'noti-read-filters' }, [
      element('label', { className: 'noti-editor-field' }, [element('span', { text: '부서' }), selectControl('read-dept', [['ALL', '전체'], ['영업1팀', '영업1팀'], ['고객지원팀', '고객지원팀']])]),
      element('label', { className: 'noti-editor-field' }, [element('span', { text: '열람여부' }), selectControl('read-status', [['UNREAD', '미열람'], ['READ', '열람']])]),
      element('label', { className: 'noti-editor-field' }, [element('span', { text: '이름' }), element('input', { className: 'form-control', attrs: { type: 'text' } })]),
      actionButton('조회', () => void toast('열람 명단을 조회했습니다.'), { className: 'button', signal: controller.signal }),
    ])
    const readRows = [
      ['영업1팀', '118', '80', '38', '67.8%', '김*수', '-'],
      ['영업1팀', '', '', '', '', '이*희', '-'],
      ['고객지원팀', '64', '45', '19', '70.3%', '박*진', '-'],
      ['디지털혁신팀', '35', '33', '2', '94.3%', '홍*동', '-'],
    ]
    const table = element('table', { className: 'noti-read-popup-table' })
    const readHead = element('tr')
    ;['부서', '대상', '열람', '미열람', '열람률', '이름', '첫 열람일시'].forEach((title) => readHead.append(element('th', { text: title })))
    table.append(element('thead', {}, [readHead]))
    const tbody = element('tbody')
    readRows.forEach((values) => tbody.append(element('tr', {}, values.map((value) => element('td', { text: value })))))
    table.append(tbody)
    const reason = element('input', { className: 'form-control', attrs: { maxlength: '200', 'aria-label': '명단 엑셀 사유', placeholder: '미열람자 개별 안내 메일 발송 (인사총무팀 요청)' } })
    body.append(
      head,
      element('div', { className: 'noti-read-filter-row' }, [filters]),
      element('div', { className: 'noti-read-popup-scroll' }, [table]),
      element('p', { className: 'noti-read-note', text: '* 개인정보 보호를 위해 이름은 가운데 글자를 마스킹합니다. 명단 엑셀은 사유 입력 후 다운로드할 수 있습니다.' }),
      element('div', { className: 'noti-read-excel-row' }, [element('label', { text: '명단 엑셀 사유' }), reason]),
      element('div', { className: 'noti-editor-actions' }, [
        actionButton('닫기', () => modal.close(), { className: 'button button-secondary', signal: controller.signal }),
        actionButton('명단 엑셀(사유 필수)', () => {
          if (reason.value.trim().length < 10) { void toast('사유를 10~200자로 입력해 주세요.') ; return }
          void toast('명단 엑셀 다운로드를 준비했습니다.')
        }, { className: 'button', signal: controller.signal }),
      ]),
    )
    modal.open(`⑦-3 열람 현황  NOTI-${String(row.id).padStart(4, '0')} ${row.title}`, body)
  }

  async function openHistory(row) {
    if (!store) {
      try {
        const data = await call(`admin/notices/${encodeURIComponent(row.id)}/histories`)
        modal.open('공지 변경 이력', element('ul', {}, data.content.map((item) =>
          element('li', { text: [item.created_at, item.action_code, item.change_reason].filter(Boolean).join(' · ') }))))
      } catch (error) { void toast(error.message) }
      return
    }
    const history = [
      ['2026-11-24 10:12', '수정', '게시종료 12-20 18:00 -> 12-31 18:00', '제출 기한 연장', '정인사'],
      ['2026-11-23 09:00', '알림', '웹 알림 1,520건 발송(배치)', '-', '시스템'],
      ['2026-11-22 17:40', '게시', '임시 -> 예약(시작 11-23 09:00), 고정 P1', '-', '정인사'],
      ['2026-11-22 16:05', '등록', '임시저장, 첨부 2건', '-', '정인사'],
    ]
    const table = element('table', { className: 'noti-history-table' })
    const historyHead = element('tr')
    ;['처리일시', '유형', '변경 내용', '사유', '처리자'].forEach((title) => historyHead.append(element('th', { text: title })))
    table.append(element('thead', {}, [historyHead]))
    const tbody = element('tbody')
    history.forEach((values) => tbody.append(element('tr', {}, values.map((value) => element('td', { text: value })))))
    table.append(tbody)
    modal.open(`⑦-4 공지 변경 이력  NOTI-${String(row.id).padStart(4, '0')} ${row.title}`, element('div', { className: 'noti-history-popup' }, [
      table,
      element('div', { className: 'noti-history-footer' }, [element('span', { text: '총 4건' }), actionButton('닫기', () => modal.close(), { className: 'button button-secondary', signal: controller.signal })]),
    ]))
  }

  async function openPinManager() {
    let pinned = state.rows.filter((row) => row.pin !== '-').slice(0, 5)
    if (!store) {
      try {
        const page = await call('admin/notices?pinned=Y&size=100')
        pinned = await Promise.all(page.content.map(async (row) => {
          const detail = await call(`admin/notices/${encodeURIComponent(row.notice_id)}`)
          return { id: detail.notice_id, title: detail.title, version: detail.version, pinTo: detail.pin_to,
            order: detail.pin_ordr, status: ({ POSTING: 'PUBLISHED', SCHEDULED: 'RESERVED' })[detail.disp_status] || detail.disp_status }
        }))
        pinned.sort((left, right) => left.order - right.order)
      } catch (error) { void toast(error.message); return }
    }
    const original = [...pinned]
    const body = element('div', { className: 'noti-pin-popup' })
    const list = element('div', { className: 'noti-pin-list' })

    const renderList = () => {
      list.replaceChildren()
      pinned.forEach((row, index) => {
        const item = element('div', { className: 'noti-pin-row' })
        item.append(
          element('strong', { text: `P${index + 1}` }),
          element('span', { className: 'noti-pin-title', text: row.title }),
          statusBadge(row.status),
          element('span', { text: row.status === 'RESERVED' ? '게시 시작 시점부터' : row.pinTo || '-' }),
          actionButton('위로', () => {
            if (index === 0) return
            [pinned[index - 1], pinned[index]] = [pinned[index], pinned[index - 1]]
            renderList()
          }, { className: 'text-button', signal: controller.signal, attrs: index === 0 ? { disabled: '' } : {} }),
          actionButton('아래로', () => {
            if (index === pinned.length - 1) return
            [pinned[index], pinned[index + 1]] = [pinned[index + 1], pinned[index]]
            renderList()
          }, { className: 'text-button', signal: controller.signal, attrs: index === pinned.length - 1 ? { disabled: '' } : {} }),
          actionButton('해제', () => {
            pinned.splice(index, 1)
            renderList()
          }, { className: 'text-button danger-link', signal: controller.signal }),
        )
        list.append(item)
      })
    }
    renderList()
    body.append(
      element('div', { className: 'noti-pin-head', text: `현재 고정 ${pinned.length} / 최대 5건` }),
      list,
      element('p', { className: 'noti-read-note', text: '* 행 드래그와 키보드 접근성용 위로/아래로를 지원합니다. 예약 공지는 게시 시작 시점부터 고정됩니다.' }),
      element('div', { className: 'noti-editor-actions' }, [
        actionButton('취소', () => modal.close(), { className: 'button button-secondary', signal: controller.signal }),
        actionButton('순서 저장', async () => {
          try {
            if (!store && original.length) {
              const items = original.map((row) => {
                const index = pinned.indexOf(row)
                return { id: row.id, version: row.version, pin_yn: index < 0 ? 'N' : 'Y',
                  pin_ordr: index < 0 ? null : index + 1, pin_to: index < 0 ? null : row.pinTo }
              })
              await call('admin/notices/pins', { method: 'PATCH', body: { items } })
            }
            modal.close()
            await load()
            void toast('고정 순서를 저장했습니다.')
          } catch (error) { void toast(error.message) }
        }, { className: 'button', signal: controller.signal }),
      ]),
    )
    modal.open('⑦-5 상단 고정 순서', body)
  }

  async function runBulk(action, label) {
    const targets = [...state.selected].map((id) => state.rows.find((row) => row.id === id)).filter(Boolean)
    if (!targets.length) return
    const possible = targets.filter((row) => {
      if (action === 'END') return row.status === 'PUBLISHED'
      if (action === 'HIDDEN') return row.status !== 'DELETED'
      if (action === 'DELETED') return row.status !== 'DELETED'
      return row.status === 'DELETED' || row.status === 'HIDDEN'
    })
    const body = element('div', { className: 'noti-bulk-popup' })
    body.append(element('p', { className: 'noti-bulk-summary', text: `선택한 공지 ${targets.length}건 중 ${possible.length}건을 지금 ${label}합니다.` }))
    const list = element('div', { className: 'noti-bulk-list' })
    targets.forEach((row) => {
      const eligible = possible.includes(row)
      list.append(element('div', { className: eligible ? 'noti-bulk-row' : 'noti-bulk-row is-excluded' }, [
        element('span', { className: 'noti-bulk-category', text: eligible ? `[${row.category}]` : '(제외)' }),
        element('strong', { text: row.title }),
        element('span', { text: eligible ? `${STATUS_LABEL[row.status]}${action === 'END' && row.pin !== '-' ? ' · 고정 해제' : ''}` : `${STATUS_LABEL[row.status]} · 처리 대상이 아닙니다.` }),
      ]))
    })
    const reason = element('input', { className: 'form-control', attrs: { type: 'text', maxlength: action === 'DELETED' ? '200' : '200', 'aria-label': '처리 사유', placeholder: '처리 사유를 입력해 주세요.' } })
    const reasonWrap = element('label', { className: 'noti-bulk-reason' }, [element('span', { text: '처리 사유' }), reason])
    body.append(list, reasonWrap)
    if (action === 'END') body.append(element('p', { className: 'noti-bulk-warning', text: '! 종료한 공지는 포털 목록에서 즉시 사라집니다. 이미 발송된 웹 알림은 회수되지 않습니다.' }))
    if (action === 'DELETED') body.append(element('p', { className: 'noti-bulk-warning', text: '! 삭제 처리는 5~200자 처리 사유가 필요합니다.' }))

    const execute = actionButton(`【${label}】`, async () => {
      if ((action === 'DELETED' || action === 'END') && reason.value.trim().length < (action === 'DELETED' ? 5 : 1)) {
        void toast(action === 'DELETED' ? '삭제 사유를 5~200자로 입력해 주세요.' : '처리 사유를 입력해 주세요.')
        reason.focus()
        return
      }
      if (!possible.length) return
      try {
        if (store) await Promise.all(possible.map((row) => store.patch(row.id, { status: action === 'END' ? 'ENDED' : action })))
        else {
          const result = await call('admin/notices/status', { method: 'PATCH', body: {
            action: ({ ENDED: 'END', HIDDEN: 'HIDE', DELETED: 'DELETE', PUBLISHED: 'RESTORE' })[action] || action,
            reason: reason.value.trim(), items: possible.map(({ id, version }) => ({ id, version })),
          } })
          if (result.fail_cnt) {
            modal.close()
            await load()
            void toast(`성공 ${result.success_cnt}건, 실패 ${result.fail_cnt}건`)
            return
          }
        }
      } catch (error) {
        void toast(error.message)
        return
      }
      state.selected.clear()
      updateSelection()
      modal.close()
      await load()
      void toast(`${label} 처리가 완료되었습니다.`)
    }, { className: action === 'DELETED' ? 'button button-danger' : 'button', signal: controller.signal })
    body.append(element('div', { className: 'noti-editor-actions' }, [
      actionButton('취소', () => modal.close(), { className: 'button button-secondary', signal: controller.signal }),
      execute,
    ]))
    modal.open(`⑧ ${label} 확인`, body)
  }

  function openReminder() {
    modal.open('미열람자 독촉발송', element('div', { className: 'noti-reminder' }, [
      element('p', { text: '열람률이 낮은 하위 3개 부서의 미열람자에게 알림을 재발송합니다.' }),
      element('p', { className: 'noti-reminder-target', text: '영업1팀 38명 · 물류운영팀 23명 · 고객지원팀 15명' }),
      element('div', { className: 'noti-editor-actions' }, [
        button('취소', { className: 'button button-secondary' }),
        actionButton('독촉발송', () => { modal.close(); void toast('미열람자 알림 재발송을 시작했습니다.') }, { className: 'button', signal: controller.signal }),
      ]),
    ]))
  }

  void load()
  return () => {
    controller.abort()
  }
}

/*
 * [코드 리뷰]
 * - 기능: 공지 내용과 게시 상태를 관리자가 한곳에서 관리한다.
 * - 데이터 흐름: 폼 입력 → validateFields(공통) → beforeSave(업무 규칙) → store.save → 목록 갱신.
 * - 연계: 운영은 요청 저장소, 미리보기는 메모리 저장소를 사용한다. 조회 상한과 페이징은 각 저장소 계약을 따른다.
 * [초보자 핵심 개념]
 * 1) 삭제 대신 "게시중지" 상태를 두면 잘못 올린 공지도 이력을 남기며 내릴 수 있다.
 * 2) 본문은 화면에서 textContent 로만 출력해 스크립트 삽입(XSS)을 막는다.
 */
