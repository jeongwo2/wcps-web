/**
 * @fileName event-screen.js
 * @description 행사·이벤트(USR_EVENT_LIST) 목록과 상세·신청(USR_EVENT_VIEW)·개설(USR_EVENT_WRITE) 화면. 3단 탭, 잔여 정원 게이지, 선착순 신청·예비 대기·취소를 제공한다.
 * @see features/participation/event-service.js
 * @중요기능 탭·유형·키워드 조회, 모집 현황 표시, 원클릭 신청/대기/취소, 담당자 전용 등록·마감·명단 다운로드
 * @dependencies ../../common/dom.js, ../../common/csv.js, ../../components/{button,form-field,download,modal,screen-kit}.js, ../../core/auth/session.js
 * @연계API 없음 (미리보기 전용. API 미연결 시 조회·신청을 차단하고 안내만 표시한다)
 * @history 2026.11.23 행사·이벤트 화면정의서 반영 (기존 공통 참여 화면 대체)
 */
import { element } from '../../common/dom.js'
import { createButtonFactory } from '../../components/form/button.js'
import { downloadCsv } from '../../components/widgets/download.js'
import { formInput, selectControl, wrappedFormField } from '../../components/form/form-field.js'
import { createModal } from '../../components/ui/modal.js'
import { badge, createFeedback, dataGrid, pageHeader, paginate, renderPagination } from '../../components/kit/screen-kit.js'
import { getSession } from '../../core/auth/session.js'
import { EVENT_STATE, EVENT_TABS, EVENT_TYPES, MY_STATE, createEventPreview } from '../../features/participation/event-service.js'

const MANAGER_PERMISSION = 'ROLE_ADM_BOARD' // 행사 개설·마감·명단 다운로드 권한
const DEFAULT_PAGE_SIZE = 10
const PAGE_SIZES = Object.freeze([10, 20, 50])
const TAB_LABELS = Object.freeze({ [EVENT_TABS.OPEN]: '모집 중/예정', [EVENT_TABS.MINE]: '내가 신청한 행사', [EVENT_TABS.ENDED]: '마감/종료' })
const STATE_VIEW = Object.freeze({
  [EVENT_STATE.OPEN]: { icon: '🟢', tone: '', label: '여유' },
  [EVENT_STATE.IMMINENT]: { icon: '🔥', tone: 'is-important', label: '마감임박' },
  [EVENT_STATE.FULL]: { icon: '⛔', tone: 'is-important', label: '정원 마감' },
  [EVENT_STATE.SCHEDULED]: { icon: '🕘', tone: '', label: '모집예정' },
  [EVENT_STATE.CLOSED]: { icon: '🔒', tone: '', label: '모집 종료' },
})
const TYPE_ICON = Object.freeze({ CULTURE: '🎉', LECTURE: '💡', WELFARE: '🏥', VOLUNTEER: '🤝' })

const typeLabel = (type) => `${TYPE_ICON[type] ?? ''} ${EVENT_TYPES[type] ?? type}`.trim()
const shortDate = (iso) => `${iso.slice(5, 7)}.${iso.slice(8, 10)}`
const whenLabel = (row) => (row.endDate !== row.startDate
  ? `${shortDate(row.startDate)} ~ ${shortDate(row.endDate)}`
  : `${shortDate(row.startDate)} ${row.startTime}`.trim())
const myLabel = (my) => ({ [MY_STATE.APPLIED]: '신청완료', [MY_STATE.WAITING]: `대기${my.waitNo}번` }[my.status] ?? '미신청')

/** 모집 현황: 상태 배지 + 신청/정원 + 게이지(progress). 인라인 style 없이 CSP 를 지킨다. */
function recruitCell(row) {
  if (row.state === EVENT_STATE.SCHEDULED) {
    return element('div', { className: 'event-recruit' }, [
      element('span', { text: `모집 예정 ${row.applied}/${row.capacity}명` }),
      element('span', { className: 'muted', text: `${row.applyFrom} ${row.applyFromTime} 시작` }),
    ])
  }
  const text = row.state === EVENT_STATE.FULL
    ? `⛔ ${row.applied}/${row.capacity}명 정원 마감`
    : row.remaining <= 5
      ? `[!] ${row.applied}/${row.capacity}명 잔여 ${row.remaining}석`
      : `${row.applied}/${row.capacity}명 잔여 ${row.remaining}석`
  return element('div', { className: 'event-recruit' }, [
    element('span', { text }),
    element('progress', { className: 'event-gauge', text: `${row.applied}/${row.capacity}`, attrs: { max: row.capacity, value: Math.min(row.applied, row.capacity), 'aria-label': `신청 현황 ${row.applied}/${row.capacity}명` } }),
  ])
}

export function mount({ container, route, preview, signal, request }) {
  const previewService = preview ? createEventPreview() : null
  let service = previewService
  const canManage = getSession().permissions.includes(MANAGER_PERMISSION)
  const modal = createModal(), feedback = createFeedback()
  const state = { tab: EVENT_TABS.OPEN, type: '', month: '', keyword: '', sort: 'deadline', page: 1, size: DEFAULT_PAGE_SIZE, detailId: null }
  const root = element('div', { className: 'portal-page event-page' })
  const btn = createButtonFactory(signal)
  const guard = (task) => { try { task() } catch (error) { feedback.show(error.message, true) } }

  // ---------------- 목록 (USR_EVENT_LIST) ----------------
  function renderList() {
    const counts = service?.counts() ?? {}
    const tabs = element('div', { className: 'event-tabs', attrs: { role: 'tablist', 'aria-label': '행사 상태' } },
      Object.values(EVENT_TABS).map((tab) => btn(`${TAB_LABELS[tab]} (${counts[tab] ?? 0})`, () => { state.tab = tab; state.page = 1; render() },
        'event-tab', { role: 'tab', 'aria-selected': String(state.tab === tab), tabindex: state.tab === tab ? '0' : '-1', 'data-tab': tab })))
    tabs.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return
      const items = [...tabs.querySelectorAll('[role="tab"]')]
      const current = items.indexOf(document.activeElement)
      if (current < 0) return
      event.preventDefault()
      const next = event.key === 'ArrowRight' ? (current + 1) % items.length : (current - 1 + items.length) % items.length
      items[next].focus()
      items[next].click()
    }, { signal })
    const type = selectControl('event-type', [{ value: '', label: '전체(문화/특강/복지/봉사)' }, ...Object.entries(EVENT_TYPES).map(([value, label]) => ({ value, label }))], { value: state.type })
    const month = formInput('month', { id: 'event-month', value: state.month, attrs: { 'aria-label': '행사 월', autocomplete: 'off', title: '행사 월을 선택해 주세요' } })
    const keyword = formInput('search', { id: 'event-keyword', value: state.keyword, attrs: { maxlength: '100', placeholder: '행사명/장소/부서 검색', autocomplete: 'off' } })
    const searchRow = element('div', { className: 'event-search-row' }, [
      wrappedFormField('유형', type),
      wrappedFormField('행사 월', month),
      wrappedFormField('행사명/장소/부서', keyword),
      element('div', { className: 'event-search-actions' }, [
        btn('초기화', () => { state.type = ''; state.month = ''; state.keyword = ''; state.page = 1; render() }),
        element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } }),
      ]),
    ])
    const searchEvents = async () => {
      if (previewService) {
        render()
        return
      }
      if (typeof request !== 'function') {
        feedback.show('행사 조회 API가 연결되지 않았습니다.', true)
        return
      }
      const params = new URLSearchParams({ page: String(state.page), size: String(state.size), tab: state.tab })
      if (state.type) params.set('type', state.type)
      if (state.month) params.set('month', state.month)
      if (state.keyword) params.set('keyword', state.keyword)
      try {
        const response = await request(`participate/events?${params}`, { signal })
        if (response?.success !== true) throw new Error(response?.message || '행사 목록을 조회하지 못했습니다.')
        const data = response.data
        if (!Array.isArray(data?.content)) throw new Error('행사 목록 응답 형식을 확인할 수 없습니다.')
        service = {
          counts: () => data.summary || {},
          list: () => data.content,
          detail: (id) => data.content.find((row) => String(row.id) === String(id)) || null,
          apply: () => { throw new Error('행사 신청 API가 연결되지 않았습니다.') },
          cancel: () => { throw new Error('행사 취소 API가 연결되지 않았습니다.') },
          close: () => {},
          create: () => {},
          participants: () => [],
        }
        render()
      } catch (error) {
        feedback.show(error.message || '행사 목록을 불러오지 못했습니다.', true)
      }
    }

    const form = element('form', { className: 'notice-board__search event-search-form', attrs: { 'aria-label': '행사 검색' } }, [tabs, searchRow])
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      state.type = type.value
      const monthValue = month.value.trim()
      if (monthValue && !/^\d{4}-\d{2}$/.test(monthValue)) {
        feedback.show('행사 월은 YYYY-MM 형식으로 선택해 주세요.', true)
        month.focus()
        return
      }
      state.month = monthValue
      state.keyword = keyword.value.trim()
      state.page = 1
      void searchEvents()
    }, { signal })
    form.querySelectorAll('.event-search-row input, .event-search-row select').forEach((node) => {
      node.disabled = false
    })
    form.querySelectorAll('.event-search-actions button').forEach((node) => {
      node.disabled = false
    })

    let rows = service?.list(state) ?? []
    if (state.month) rows = rows.filter((row) => String(row.startDate).slice(0, 7) === state.month)
    const paged = paginate(rows, state.page, state.size)
    state.page = paged.page
    let grid
    if (state.tab === EVENT_TABS.MINE) {
      grid = dataGrid([
        { title: '번호', render: (row) => String(row.id) },
        { title: '유형', render: (row) => typeLabel(row.type) },
        { title: '행사명 / 장소', render: (row) => element('div', {}, [btn(row.title, () => { state.detailId = row.id; render() }, 'text-button'), element('div', { className: 'muted', text: row.place })]) },
        { title: '행사 일시', render: whenLabel },
        { title: '신청 일시', render: (row) => row.my.appliedAt || '-' },
        { title: '내 상태', render: (row) => element('div', {}, [element('span', { text: myLabel(row.my) }), element('div', { className: 'muted', text: row.my.status === MY_STATE.APPLIED ? '일정 등록됨' : '대기 신청' })]) },
        { title: '처리', render: (row) => row.my.status === MY_STATE.WAITING ? actionCell(row) : btn('신청 취소', () => cancel(row), 'button button-secondary') },
      ], paged.items, { caption: '내 신청 행사 목록', emptyText: '신청한 행사가 없습니다.' })
    } else if (state.tab === EVENT_TABS.ENDED) {
      grid = dataGrid([
        { title: '번호', render: (row) => String(row.id) },
        { title: '유형', render: (row) => typeLabel(row.type) },
        { title: '행사명 / 장소', render: (row) => element('div', {}, [btn(row.title, () => { state.detailId = row.id; render() }, 'text-button'), element('div', { className: 'muted', text: row.place })]) },
        { title: '행사 일시', render: whenLabel },
        { title: '모집 결과', render: (row) => `${row.applied}/${row.capacity}명 ${row.applied >= row.capacity ? '마감' : ''}` },
        { title: '내 상태', render: (row) => row.my.status === MY_STATE.APPLIED ? '참석 완료' : '미신청' },
        { title: '상태', render: (row) => row.canceled ? '행사 취소' : '행사 종료' },
      ], paged.items, { caption: '마감/종료 행사 목록', emptyText: '마감 또는 종료된 행사가 없습니다.' })
    } else {
      grid = dataGrid([
        { title: '번호', render: (row) => String(row.id) },
        { title: '유형', render: (row) => typeLabel(row.type) },
        { title: '행사명 / 장소', render: (row) => element('div', {}, [btn(row.title, () => { state.detailId = row.id; render() }, 'text-button'), element('div', { className: 'muted', text: `📍 ${row.place}` })]) },
        { title: '행사 일시 / 마감', render: (row) => element('div', {}, [element('span', { text: whenLabel(row) }), element('div', { className: 'muted', text: `마감 ${row.deadlineTime ? `${row.deadline} ${row.deadlineTime}` : row.deadline}` })]) },
        { title: '모집 현황', render: recruitCell },
        { title: '내 상태', render: (row) => row.my.status === MY_STATE.APPLIED ? '신청 완료' : row.my.status === MY_STATE.WAITING ? `대기 ${row.my.waitNo}번` : '미신청' },
        { title: '신청', render: (row) => actionCell(row) },
      ], paged.items, { caption: '모집 중/예정 행사 목록', emptyText: service ? '조건에 맞는 행사가 없습니다.' : '행사 API 연결 후 목록이 표시됩니다.' })
    }
    const footer = element('div')
    renderPagination(footer, { page: paged.page, totalPages: paged.totalPages, size: state.size }, (page) => { state.page = page; render() },
      (size) => { state.size = size; state.page = 1; render() }, signal, { pageSizes: PAGE_SIZES })
    const sort = selectControl('event-sort', [
      { value: 'deadline', label: state.tab === EVENT_TABS.MINE ? '행사 일시 가까운 순' : state.tab === EVENT_TABS.ENDED ? '행사 일시 최신 순' : '신청 마감 임박 순' },
      { value: 'latest', label: '행사 일시 최신 순' },
    ], { value: 'deadline' })
    sort.addEventListener('change', () => {
      state.sort = sort.value
      render()
    }, { signal })
    if (state.tab === EVENT_TABS.MINE) {
      const mineRows = rows.filter((row) => row.my.status !== MY_STATE.NONE)
      const applied = mineRows.filter((row) => row.my.status === MY_STATE.APPLIED).length
      const waiting = mineRows.filter((row) => row.my.status === MY_STATE.WAITING).length
      grid.prepend(element('div', { className: 'event-mine-summary', text: `내 신청  확정 ${applied}건  대기 ${waiting}건` }))
    }

    root.replaceChildren(
      ...pageHeader(route, '사내 행사 일정·장소·모집 정원을 확인하고 선착순으로 참여를 신청·취소합니다.', preview),
      feedback.node,
      element('section', { className: 'search-box event-search-panel' }, [form]),
      element('section', { className: 'panel' }, [
        element('div', { className: 'panel-heading' }, [
          element('h2', { text: state.tab === EVENT_TABS.MINE
            ? `내가 신청한 행사 ${rows.length}건`
            : state.tab === EVENT_TABS.ENDED
              ? `마감/종료 행사 ${rows.length}건`
              : `행사 ${rows.length}건 (신청 가능 ${rows.filter((row) => row.state !== EVENT_STATE.CLOSED && row.state !== EVENT_STATE.SCHEDULED).length}건)` }),
          element('div', { className: 'event-list-tools' }, [
            element('label', { className: 'event-sort', text: '정렬' }, [sort]),
          ]),
          ...(canManage && service ? [btn('➕ 행사 등록', openWrite, 'button')] : []),
        ]),
        grid, footer,
      ]),
      modal.element,
    )
  }

  /** 목록의 신청 버튼. 셔틀 옵션이 필요한 행사는 상세에서 옵션 입력 후 신청한다. */
  function actionCell(row) {
    if (row.my.status !== MY_STATE.NONE) {
      return btn(row.my.status === MY_STATE.WAITING ? '대기취소' : '신청취소', () => cancel(row))
    }
    if (row.state === EVENT_STATE.SCHEDULED) return element('span', { className: 'event-action-disabled', text: '(시작 전)' })
    if (row.state === EVENT_STATE.CLOSED) return element('span', { className: 'muted', text: '-' })
    const label = row.state === EVENT_STATE.FULL ? '⏳ 대기신청' : '신청하기'
    return btn(label, () => (row.type === 'CULTURE' ? (state.detailId = row.id, render()) : apply(row)), 'button')
  }

  // ---------------- 상세·신청 (USR_EVENT_VIEW) ----------------
  function renderDetail() {
    const row = service.detail(state.detailId)
    const view = STATE_VIEW[row.state]
    const needShuttle = row.type === 'CULTURE'
    const shuttle = selectControl('event-shuttle', [{ value: '', label: '선택해 주세요.' }, { value: 'SHUTTLE', label: '본사 셔틀 탑승' }, { value: 'SELF', label: '개별 이동 (현장 집결)' }], { value: row.my.shuttle ?? '' })
    const memo = formInput('text', { id: 'event-memo', value: row.my.memo ?? '', attrs: { maxlength: '200', placeholder: '동반/비고 메모' } })
    const joined = row.my.status !== MY_STATE.NONE
    shuttle.disabled = memo.disabled = joined || row.state === EVENT_STATE.CLOSED
    const info = (label, value) => element('p', {}, [element('strong', { text: `${label} : ` }), document.createTextNode(value)])
    const paragraphs = String(row.description).split('\n').filter(Boolean).map((line) => element('p', { className: 'portal-body', text: line }))

    const mainAction = joined
      ? btn(row.my.status === MY_STATE.WAITING ? '대기 취소' : '신청 취소', () => cancel(row, true), 'button button-danger')
      : row.state === EVENT_STATE.CLOSED ? null
        : btn(row.state === EVENT_STATE.FULL ? `⏳ 예비 대기 신청 (대기 ${row.waiting + 1}번)` : '🎉 참여 신청하기',
          () => guard(() => { if (needShuttle && !shuttle.value) throw new Error('셔틀버스 탑승 여부를 선택해 주세요.'); apply(row, { shuttle: shuttle.value, memo: memo.value }, true) }), 'button')
    const manager = canManage ? [btn('📥 신청자 명단 엑셀', () => exportParticipants(row)),
      ...(row.state !== EVENT_STATE.CLOSED ? [btn('🔒 모집 마감', () => { if (globalThis.confirm('모집을 마감하시겠습니까?')) { service.close(row.id); feedback.show('모집을 마감했습니다.'); render() } })] : [])] : []

    root.replaceChildren(
      ...pageHeader(route, '행사 상세 정보를 확인하고 선착순으로 참여를 신청합니다.', preview),
      feedback.node,
      element('section', { className: 'panel' }, [
        element('div', { className: 'panel-heading' }, [element('h2', { text: `${typeLabel(row.type)} ${row.title}` }), badge(`${view.icon} ${row.state === EVENT_STATE.IMMINENT ? `잔여 ${row.remaining}석 · ` : ''}${view.label}`, view.tone)]),
        info('행사 일시', `${row.startDate}${row.startTime ? ` ${row.startTime}` : ''}${row.endDate !== row.startDate ? ` ~ ${row.endDate}` : ''}`),
        info('신청 마감', row.deadline), info('행사 장소', row.place), info('참가 비용', row.cost || '-'), info('주관 부서', row.organizer),
        info('모집 정원', `선착순 ${row.capacity}명 중 현재 ${row.applied}명 신청 (잔여 ${row.remaining}석${row.waiting ? ` · 대기 ${row.waiting}명` : ''})`),
        recruitCell(row),
        ...(row.inCalendar ? [element('p', { className: 'notice', text: '📅 내 일정(사내 캘린더)에 행사 일시·장소가 자동 등록되었습니다.' })] : []),
      ]),
      element('section', { className: 'panel' }, [
        element('div', { className: 'panel-heading' }, [element('h2', { text: '행사 상세 안내 및 신청 옵션' })]),
        ...paragraphs,
        ...(row.attachment ? [element('p', { text: `📎 ${row.attachment} (미리보기: 첨부 파일 없음)` })] : []),
        ...(needShuttle ? [wrappedFormField('셔틀버스 탑승 여부 *', shuttle)] : []),
        wrappedFormField('동반/비고 메모', memo),
      ]),
      element('div', { className: 'form-actions' }, [...manager, btn('📋 목록', () => { state.detailId = null; render() }), ...(mainAction ? [mainAction] : [])]),
    )
  }

  // ---------------- 동작 ----------------
  function apply(row, options, stayDetail = false) {
    guard(() => {
      const result = service.apply(row.id, options)
      feedback.show(result.my.status === MY_STATE.WAITING ? `예비 대기 ${result.my.waitNo}번으로 접수했습니다. 취소가 생기면 자동 확정됩니다.` : '참여 신청이 완료되었습니다. 내 일정에 자동 등록했습니다.')
      if (!stayDetail) state.detailId = null
      render()
    })
  }
  function cancel(row, stayDetail = false) {
    if (!globalThis.confirm(row.my.status === MY_STATE.WAITING ? '예비 대기를 취소하시겠습니까?' : '참여 신청을 취소하시겠습니까?')) return
    guard(() => { service.cancel(row.id); feedback.show('신청을 취소했습니다.'); if (!stayDetail) state.detailId = null; render() })
  }
  function exportParticipants(row) {
    const rows = service.participants(row.id).map((item) => [item.name, item.status === MY_STATE.WAITING ? `대기${item.waitNo}` : '신청', item.shuttle, item.memo])
    downloadCsv(['이름', '상태', '셔틀', '비고'], rows, `event-${row.id}-participants.csv`)
  }

  // ---------------- 행사 개설 (USR_EVENT_WRITE, 담당자 전용) ----------------
  function openWrite() {
    const field = (id, type, label, attrs = {}) => ({ control: formInput(type, { id, attrs }), label })
    const kind = selectControl('event-write-type', [{ value: '', label: '선택' }, ...Object.entries(EVENT_TYPES).map(([value, label]) => ({ value, label }))])
    const fields = { title: field('event-write-title', 'text', '행사명 *', { maxlength: '100', required: '' }), place: field('event-write-place', 'text', '장소', { maxlength: '100' }),
      startDate: field('event-write-start', 'date', '행사일 *', { required: '' }), startTime: field('event-write-time', 'time', '시작 시간'),
      deadline: field('event-write-deadline', 'date', '신청 마감일 *', { required: '' }), capacity: field('event-write-capacity', 'number', '모집 정원 *', { min: '1', max: '10000', required: '' }) }
    const message = createFeedback()
    const form = element('form', { className: 'modal-form' }, [wrappedFormField('행사 유형 *', kind), ...Object.values(fields).map(({ control, label }) => wrappedFormField(label, control)), message.node,
      element('div', { className: 'modal-actions' }, [btn('닫기', () => modal.close()), element('button', { className: 'button', text: '등록', attrs: { type: 'submit' } })])])
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      try {
        service.create({ type: kind.value, ...Object.fromEntries(Object.entries(fields).map(([key, { control }]) => [key, control.value])) })
        modal.close(); feedback.show('행사를 등록했습니다.'); render()
      } catch (error) { message.show(error.message, true) }
    }, { signal })
    modal.open('행사 등록', form)
  }

  function render() {
    if (state.detailId !== null && service) renderDetail()
    else { state.detailId = null; renderList() }
  }

  container.append(root)
  render()
  return () => { if (modal.element.open) modal.close(); modal.element.remove() }
}

/*
 * [코드 리뷰]
 * - 기능: 한 화면 안에서 목록(USR_EVENT_LIST)과 상세·신청(USR_EVENT_VIEW)을 state.detailId 로 전환하고, 담당자 권한이면 개설·마감·명단 버튼을 노출한다.
 * - 데이터 흐름: 사용자 동작 → event-service(apply/cancel/close/create) → render() 가 service.list/detail 로 다시 그림.
 * - 개선점: [주의] 담당자 권한 표시는 화면 편의이며 실제 개설·마감 권한은 운영 API 에서 서버가 재검증해야 한다.
 *   TODO:[개선안] 운영 API 연결 시 event-service 를 API 어댑터로 교체하고 목록 페이징·검색은 서버 조건으로 전달한다.
 * [초보자 핵심 개념]
 * 1) 단일 render(): 상태(state)만 바꾸고 화면은 항상 render() 로 다시 그리면 화면과 데이터가 어긋나지 않는다.
 * 2) progress 요소: 인라인 style 없이 값(value/max)만으로 게이지를 그리므로 CSP 를 지키고 접근성도 확보된다.
 */
