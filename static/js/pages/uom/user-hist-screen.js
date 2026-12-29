/**
 * @fileName user-hist-screen.js
 * @description 사용자 등록·수정·잠금과 로그인 이력을 조회한다(읽기 전용).
 * @see 사용자 관리 > 사용자 변경 이력 (UAM_USER_HIST)
 * @중요기능 변경구분·로그인 ID 검색, 이름·IP 마스킹 표시, 상세 보기, CSV 다운로드
 * @dependencies ../../components/kit/admin-kit.js, ../../features/admin/preview-store.js
 *               ../../features/admin/api-store.js, ../../features/users/sample-users.js
 *               ../../common/mask.js
 * @연계API operation/user-histories (사용자 변경 이력 + 로그인 이력, 최신 100건)
 * @history 2026.12.25 설계서(UAM_USER_HIST v0.2) 반영: 기간 버튼·분야 버튼·문장형 이력·상세 패널
 * @history 2026.11.14 화면 신규 구현
 * @history 2026.11.15 운영 모드를 서버 API 에 연결
 */
import { element } from '../../common/dom.js'
import { addDays, todayKey } from '../../common/date.js'
import { downloadCsv } from '../../components/widgets/download.js'
import { formInput, inputControl, selectControl, withAllOption, wrappedFormField } from '../../components/form/form-field.js'
import { createFeedback, dataGrid, pageHeader, paginate, renderPagination } from '../../components/kit/screen-kit.js'
import { createModal } from '../../components/ui/modal.js'
import { env } from '../../config/env.js'
import { pagePaths } from '../../config/page-paths.js'
import { createPreviewStore, sampleDateTime } from '../../features/admin/preview-store.js'
import { createApiStore, formatDateTime } from '../../features/admin/api-store.js'
import { sampleUsers } from '../../features/users/sample-users.js'
import { maskIp, maskName } from '../../common/mask.js'

/**
 * @description 서버 이력 유형을 화면의 변경·접속 구분으로 변환한다.
 * @사용처 같은 파일의 이벤트·목록 콜백.
 */
function historyAction(user, index) {
  if (user.lockStatusCode === 'LOCKED') return 'LOCK'
  if (user.accountStatusCode === 'DORMANT') return 'MODIFY'
  if (index % 7 === 0) return 'REGISTER'
  if (index % 5 === 0) return 'UNLOCK'
  return index % 2 === 0 ? 'LOGIN' : 'MODIFY'
}

const detailText = Object.freeze({
  REGISTER: '신규 사용자 계정 등록',
  MODIFY: '소속·직급·계정 상태 정보 변경',
  LOCK: '비밀번호 오류 누적으로 계정 잠금',
  UNLOCK: '관리자 확인 후 계정 잠금 해제',
  LOGIN: '웹 공통 플랫폼 로그인 성공',
})

const SEED = sampleUsers.map((user, index) => {
  const action = historyAction(user, index)
  return {
    id: index + 1,
    userId: user.id,
    changedAt: sampleDateTime(index),
    loginId: user.loginId,
    userName: user.userName,
    action,
    detail: `${detailText[action]} (${user.departmentCode})`,
    changedBy: action === 'LOGIN' ? user.loginId : action === 'REGISTER' ? 'system' : 'admin',
    ip: `10.20.${Math.floor(index / 10) + 1}.${20 + index}`,
  }
})

/**
 * @name mount
 * @param {Object} context - 라우터가 전달한 컨테이너·미리보기·신호·라우트
 * @returns {Function} 정리 함수
 */
export function mount(context) {
  const store = context.preview
    ? createPreviewStore('UOM_USER_HIST', SEED)
    : createApiStore({
      request: context.request, signal: context.signal, path: 'operation/user-histories',
      /**
       * @description 화면 검색 필드를 서버 목록 API의 검색 파라미터로 변환한다.
       * @사용처 mount() 내부 createApiStore()의 queryOf 옵션.
       */
      queryOf: (filters) => ({ keyword: filters.loginId, code: filters.action }),
      /**
       * @description 서버 응답의 필드와 표시값을 화면 목록 행 형식으로 변환한다.
       * @사용처 mount() 내부 createApiStore()의 rowOf 옵션.
       */
      rowOf: (row) => ({ id: row.rowKey, changedAt: formatDateTime(row.changedAt), loginId: row.loginId || '', userName: row.userName || '', action: row.actionCode, detail: row.detail || '', changedBy: row.changedBy || '', ip: row.ip || '' }),
    })
  return mountHistory(context, store)
}

// ---------------- 화면 구성 (설계서 UAM_USER_HIST ②~⑥) ----------------
/** 분야 버튼: [코드, 이름, 포함하는 구분 코드]. 접속 기록은 기존 API 가 함께 주므로 별도 분야로 둔다. */
const CATEGORIES = Object.freeze([
  ['ALL', '전체', null],
  ['ACCOUNT', '계정 정보', ['REGISTER', 'MODIFY', 'LEAVE', 'RETURN', 'RESIGN']],
  ['SECURITY', '잠금·비밀번호', ['LOCK', 'UNLOCK']],
  ['PERMISSION', '권한', ['GRANT', 'REVOKE']],
  ['ACCESS', '접속 기록', ['LOGIN']],
])
/** [설계서 3.1.2] 이력 한 줄을 쉬운 문장으로 바꾼다. */
const EVENT_TEXT = Object.freeze({
  REGISTER: '계정을 새로 만듦', MODIFY: '계정 정보를 바꿈', LOCK: '비밀번호 오류로 잠김', UNLOCK: '잠금을 풂',
  LOGIN: '로그인함', LEAVE: '휴직 처리됨', RETURN: '복직 처리됨', RESIGN: '퇴사 처리됨', GRANT: '권한을 줌', REVOKE: '권한을 회수함',
})
const PERIODS = Object.freeze([['TODAY', '오늘', 0], ['WEEK', '1주일', 6], ['MONTH', '1개월', 30], ['QUARTER', '3개월', 90]])
const MAX_DAYS_DEFAULT = 92 // 누구를 지정하지 않으면 3개월까지
const MAX_DAYS_TARGET = 366 // 누구를 지정하면 1년까지
const PAGE_SIZES = [20, 50, 100]
const EXPORT_MAX = 10000 // 엑셀은 최대 1만 건
const REASON_MIN = 10, REASON_MAX = 200 // 사유(선택+상세)를 합쳐 10~200자
const UNMASK_SECONDS = 30 // 원문은 30초 동안만 보인다
const UNMASK_REASONS = ['고객 문의 확인', '장애 원인 조사', '감사·점검 대응', '기타']
const EXPORT_REASONS = ['정기 계정 점검', '감사·점검 대응', '업무 보고 자료', '기타']

/** 이력 한 건의 '바꾸기 전 -> 바꾼 후' 비교 행. 서버가 전/후 값을 주지 않는 구분은 변경 내용 한 줄로 보여 준다. */
function compareRows(row) {
  if (row.action === 'LOCK') return [['로그인 잠금', '아니오', '예']]
  if (row.action === 'UNLOCK') return [['로그인 잠금', '예', '아니오']]
  if (row.action === 'REGISTER') return [['계정 상태', '없음', '정상']]
  return [['변경 내용', '-', row.detail || '-']]
}
const resultText = (row) => (row.result === 'FAIL' ? '실패' : '성공')
const USER_MGT_URL = `${env.basePath}${pagePaths.UAM_USER_MGT.replace(/^\//, '')}`

const dayOf = (row) => String(row.changedAt).slice(0, 10)
const categoryOf = (row) => CATEGORIES.find(([, , codes]) => codes?.includes(row.action))?.[0] ?? 'ALL'
const eventText = (row) => EVENT_TEXT[row.action] ?? row.detail ?? '-'
/** 올해는 'MM-DD HH:mm', 이전 해는 연도를 포함한다. */
const whenText = (value) => (String(value).startsWith(todayKey().slice(0, 4)) ? String(value).slice(5, 16) : String(value).slice(0, 16))

/**
 * @name mountHistory
 * @description 사용자 변경 이력 화면(기간·누구 검색, 분야 버튼, 목록, 상세 패널)을 만든다. 이력은 읽기 전용이다.
 * @param {Object} context - 라우터가 전달한 컨테이너·미리보기·신호·라우트
 * @param {Object} store - 이력 저장소(list)
 * @returns {Function} 정리 함수
 */
function mountHistory({ container, route, preview, signal }, store) {
  const feedback = createFeedback()
  const state = { rows: [], category: 'ALL', failOnly: false, page: 1, size: 20, selectedId: null, loaded: false }
  let disposed = false
  const button = (text, handler, className = 'button button-secondary', attrs = {}) => {
    const node = element('button', { className, text, attrs: { type: 'button', ...attrs } })
    node.addEventListener('click', handler, { signal })
    return node
  }

  // ② 조회 조건: 기간 버튼 + 시작일/종료일 + 누구, 나머지는 [상세조건]
  const from = formInput('date', { id: 'hist-from', label: '시작일' })
  const to = formInput('date', { id: 'hist-to', label: '종료일' })
  const target = formInput('search', { id: 'hist-target', attrs: { maxlength: '50', placeholder: '이름, 사번, ID 로 찾기', autocomplete: 'off' } })
  const actionType = selectControl('hist-action', withAllOption(Object.entries(EVENT_TEXT).map(([value, label]) => ({ value, label }))))
  const actor = formInput('search', { id: 'hist-actor', attrs: { maxlength: '50', placeholder: '바꾼 사람 (시스템 포함)' } })
  const periodButtons = PERIODS.map(([key, label, days]) => button(label, () => { setPeriod(days); search() }, 'button button-secondary period-button', { 'data-period': key }))
  // [설계서 ②] 첫 줄: 기간(시작~종료 + 바로 선택 버튼) / 둘째 줄: 누구 + [상세조건] [초기화] [조회]
  const rangeField = element('div', { className: 'form-field hist-span-4' }, [
    element('span', { className: 'form-field-label', text: '기간' }),
    element('div', { className: 'hist-period' }, [
      element('div', { className: 'form-range' }, [from, element('span', { className: 'form-range-sep', text: '~' }), to]),
      element('div', { className: 'form-radio-list', attrs: { role: 'group', 'aria-label': '기간 바로 선택' } }, periodButtons),
    ]),
  ])
  const detailBox = element('div', { className: 'role-search-detail', attrs: { id: 'hist-search-detail', hidden: '' } }, [
    wrappedFormField('변경 종류', actionType), wrappedFormField('바꾼 사람', actor),
  ])
  const detailToggle = button('상세조건 ▾', () => {
    detailBox.hidden = !detailBox.hidden
    detailToggle.textContent = detailBox.hidden ? '상세조건 ▾' : '상세조건 ▴'
    detailToggle.setAttribute('aria-expanded', String(!detailBox.hidden))
  }, 'button button-secondary', { 'aria-expanded': 'false', 'aria-controls': 'hist-search-detail' })
  const searchForm = element('form', { className: 'role-search-form', attrs: { role: 'search', 'aria-label': '사용자 변경 이력 검색' } }, [
    rangeField, wrappedFormField('누구', target, { className: 'form-field hist-span-2' }),
    element('div', { className: 'search-actions' }, [detailToggle, button('초기화', reset), element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } })]),
    detailBox,
  ])
  searchForm.addEventListener('submit', (event) => { event.preventDefault(); search() }, { signal })

  // ③ 분야 버튼(건수) + 실패만 + 엑셀
  const categoryBar = element('div', { className: 'hist-category-bar', attrs: { role: 'group', 'aria-label': '변경 분야' } })
  const failOnly = inputControl('checkbox', { label: '실패만' })
  const failLabel = element('label', { className: 'form-field-inline' }, [failOnly, element('span', { text: '실패만' })])
  failOnly.addEventListener('change', () => { state.failOnly = failOnly.checked; state.page = 1; render() }, { signal })
  const excel = button('엑셀', openExport, 'button button-secondary hist-pc-only')
  const toolbar = element('div', { className: 'hist-toolbar' }, [categoryBar, element('div', { className: 'toolbar-group' }, [failLabel, excel])])

  // ④ 목록 + ⑥ 상세 패널
  const summary = element('p', { className: 'muted hist-summary', attrs: { 'aria-live': 'polite' } })
  const listBox = element('div'), pager = element('div'), stateBox = element('div', { attrs: { role: 'status' } })
  const detailPanel = element('aside', { className: 'panel hist-detail', attrs: { 'aria-label': '변경 상세', hidden: '' } })
  const layout = element('div', { className: 'hist-layout' }, [element('div', {}, [stateBox, listBox, summary, pager]), detailPanel])
  container.append(element('div', { className: 'portal-page role-management-page' }, [
    ...pageHeader(route, '사용자 계정 변경 기록을 조회합니다. 이력은 수정·삭제할 수 없습니다.', preview),
    feedback.node, element('section', { className: 'search-box' }, [searchForm]), toolbar, layout,
  ]))

  /** 기간 버튼: 오늘부터 days 일 전까지. */
  function setPeriod(days) {
    to.value = todayKey()
    from.value = addDays(to.value, -days)
  }
  /** 검색조건(기간·누구·종류·바꾼 사람)으로 거른 행. 분야·실패 조건은 별도로 건수와 함께 적용한다. */
  const baseRows = () => {
    const who = target.value.trim().toLowerCase()
    const by = actor.value.trim().toLowerCase()
    return state.rows.filter((row) => dayOf(row) >= from.value && dayOf(row) <= to.value
      && (!who || `${row.userName} ${row.loginId}`.toLowerCase().includes(who))
      && (!actionType.value || row.action === actionType.value)
      && (!by || String(row.changedBy).toLowerCase().includes(by)))
  }
  const visibleRows = () => baseRows().filter((row) => (state.category === 'ALL' || categoryOf(row) === state.category) && (!state.failOnly || row.result === 'FAIL'))

  /** 기간 검증 후 이력을 읽어 온다. 누구를 지정하면 1년, 아니면 3개월까지 조회할 수 있다. */
  async function search() {
    const days = (new Date(to.value) - new Date(from.value)) / 86400000
    if (!from.value || !to.value || days < 0) { feedback.show('시작일과 종료일을 확인해 주세요.', true); return }
    if (days > (target.value.trim() ? MAX_DAYS_TARGET : MAX_DAYS_DEFAULT)) {
      feedback.show('3개월까지 조회할 수 있습니다. "누구"를 지정하면 1년까지 가능합니다.', true)
      return
    }
    feedback.show('')
    state.page = 1; state.selectedId = null
    stateBox.replaceChildren(element('p', { className: 'muted', text: '이력을 불러오는 중입니다...' }))
    try {
      state.rows = (await store.list({ loginId: target.value.trim(), action: actionType.value })).sort((a, b) => String(b.changedAt).localeCompare(String(a.changedAt)))
      if (disposed) return
      state.loaded = true
      render()
    } catch (error) {
      if (disposed) return
      stateBox.replaceChildren(element('p', { className: 'notice' }, [document.createTextNode('이력을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요. '), button('다시 시도', () => void search())]))
      listBox.replaceChildren(); pager.replaceChildren(); void error
    }
  }
  function reset() {
    target.value = ''; actionType.value = ''; actor.value = ''; failOnly.checked = false
    state.category = 'ALL'; state.failOnly = false
    setPeriod(preview ? 89 : 6)
    void search()
  }

  function renderCategories() {
    const base = baseRows()
    categoryBar.replaceChildren(...CATEGORIES.map(([key, label, codes]) => {
      const count = codes ? base.filter((row) => codes.includes(row.action)).length : base.length
      return button(`${label} ${count}`, () => { state.category = key; state.page = 1; render() },
        `button button-secondary${state.category === key ? ' is-active' : ''}`, { 'aria-pressed': String(state.category === key) })
    }))
  }

  function render() {
    renderCategories()
    const rows = visibleRows()
    excel.disabled = rows.length === 0
    const info = paginate(rows, state.page, state.size)
    state.page = info.page
    if (rows.length === 0) {
      const widen = button('3개월로 넓히기', () => { setPeriod(89); void search() })
      stateBox.replaceChildren(element('p', { className: 'notice' }, [document.createTextNode('조회 결과가 없습니다. 기간을 넓히거나 조건을 지워 보세요. '), widen, button('조건 초기화', reset)]))
    } else {
      stateBox.replaceChildren()
    }
    listBox.replaceChildren(dataGrid([
      { title: '언제', render: (row) => whenText(row.changedAt) },
      { title: '누구', render: (row) => `${preview ? maskName(row.userName) : row.userName}(${row.loginId})` },
      { title: '무슨 일', render: (row) => {
        const item = button(eventText(row), () => { state.selectedId = row.id; render() }, 'text-button', { 'aria-current': String(row.id === state.selectedId) })
        return row.result === 'FAIL' ? element('span', { className: 'hist-fail' }, [item]) : item
      } },
      { title: '바뀐 내용', render: (row) => row.detail },
      { title: '바꾼 사람', render: (row) => (row.changedBy === 'system' ? '시스템' : row.changedBy) },
      { title: '결과', render: (row) => element('span', { className: row.result === 'FAIL' ? 'hist-fail' : '', text: resultText(row) }) },
    ], info.items, { caption: '사용자 변경 이력', emptyText: '조회된 이력이 없습니다.', rowKey: (row) => row.id, selectedKey: state.selectedId }))
    const from1 = rows.length ? (info.page - 1) * state.size + 1 : 0
    summary.textContent = `${from1}–${Math.min(info.page * state.size, rows.length)} / ${rows.length}건`
    renderPagination(pager, { page: info.page, totalPages: info.totalPages, size: state.size }, (page) => { state.page = page; render() },
      (size) => { state.size = size; state.page = 1; render() }, signal, { ariaLabel: '이력 페이지', pageSizes: PAGE_SIZES })
    renderDetail(rows)
  }

  /** ⑥ 상세 패널: 요약 문장, 바뀐 내용, 바꾼 사람·시각·접속 IP, 이전/다음/닫기. */
  function renderDetail(rows) {
    const index = rows.findIndex((row) => row.id === state.selectedId)
    const row = rows[index]
    detailPanel.hidden = !row
    layout.classList.toggle('has-detail', Boolean(row))
    if (!row) { detailPanel.replaceChildren(); return }
    const move = (step) => { state.selectedId = rows[index + step]?.id ?? state.selectedId; render() }
    const prev = button('이전', () => move(-1)), next = button('다음', () => move(1))
    prev.disabled = index <= 0; next.disabled = index >= rows.length - 1
    const line = (label, value, ...extra) => element('p', { className: 'hist-detail-line' }, [element('strong', { text: label }), document.createTextNode(` ${value} `), ...extra])
    const sameTime = rows.filter((item) => item.id !== row.id && item.loginId === row.loginId && String(item.changedAt).slice(0, 16) === String(row.changedAt).slice(0, 16))
    const unmask = button('원문 보기', () => openUnmask(row), 'button button-secondary')
    unmask.disabled = !preview // [주의] 운영 원문 조회는 서버 API(사유 기록) 연결 후 열린다.
    if (!preview) unmask.title = '원문 보기 API가 연결되지 않았습니다.'
    const tech = element('details', { className: 'hist-tech' }, [element('summary', { text: '기술 정보' }),
      element('p', { text: `이력ID ${row.id} · 코드 ${row.action}` })])
    detailPanel.replaceChildren(
      element('div', { className: 'panel-heading' }, [element('h2', { text: '변경 상세' }), element('div', { className: 'toolbar-group' }, [prev, next, button('닫기', () => { state.selectedId = null; render() })])]),
      element('p', { text: `${preview ? maskName(row.userName) : row.userName}(${row.loginId})` }),
      element('p', { className: 'hist-detail-sentence', text: `"${eventText(row)}"` }),
      dataGrid([{ title: '항목', render: (item) => item[0] }, { title: '바꾸기 전', render: (item) => item[1] }, { title: '바꾼 후', render: (item) => item[2] }],
        compareRows(row), { caption: '바뀐 내용', emptyText: '' }),
      line('바꾼 사람', row.changedBy === 'system' ? '시스템 (자동)' : row.changedBy),
      line('바꾼 시각', row.changedAt),
      line('사유', row.reason || '-'),
      line('접속 IP', maskIp(row.ip), unmask),
      line('함께 바뀐 내역', sameTime.length ? `${sameTime.length}건 (${sameTime.map((item) => eventText(item)).join(', ')})` : '없음'),
      tech,
      element('a', { className: 'button button-secondary', text: '사용자 관리로 이동', attrs: { href: USER_MGT_URL } }),
    )
  }

  /** 사유 팝업 공통 부분: 사유 선택 + 상세 내용(n / 200자). 선택+상세 합쳐 10~200자여야 한다. */
  function reasonFields(idPrefix, reasons) {
    const choice = selectControl(`${idPrefix}-reason`, reasons.map((value) => ({ value, label: value })))
    const detailText = element('textarea', { className: 'form-control', attrs: { id: `${idPrefix}-detail`, rows: '2', maxlength: String(REASON_MAX), 'aria-label': '상세 내용' } })
    const count = element('span', { className: 'muted', text: `0 / ${REASON_MAX}자`, attrs: { 'aria-live': 'polite' } })
    detailText.addEventListener('input', () => { count.textContent = `${detailText.value.length} / ${REASON_MAX}자` }, { signal })
    const error = element('p', { className: 'form-error', attrs: { role: 'alert' } })
    const valid = () => {
      const length = `${choice.value} ${detailText.value.trim()}`.length
      error.textContent = length >= REASON_MIN && length <= REASON_MAX ? '' : `사유는 선택 항목과 상세 내용을 합쳐 ${REASON_MIN}~${REASON_MAX}자로 입력해 주세요.`
      return !error.textContent
    }
    return { nodes: [wrappedFormField('* 사유 선택', choice), wrappedFormField('* 상세 내용', detailText), count, error], valid }
  }

  /** [설계서 ⑨-1] 가려진 접속 IP 를 사유 입력 후 30초 동안만 보여 준다. 열람 사실은 서버 기록 대상이다. */
  function openUnmask(row) {
    const fields = reasonFields('hist-unmask', UNMASK_REASONS)
    const modal = createModal()
    container.append(modal.element)
    modal.open('가려진 정보 원문 보기', element('div', { className: 'role-mgt-modal-content' }, [
      element('p', { text: `대상 1건: ${row.loginId}의 접속 IP` }), ...fields.nodes,
      element('p', { className: 'notice', text: `! ${UNMASK_SECONDS}초 동안만 보입니다. 누가, 언제, 왜 봤는지 기록이 남습니다.` }),
      element('div', { className: 'form-actions-end' }, [button('취소', () => modal.close()), button('원문 보기', () => {
        if (!fields.valid()) return
        modal.close()
        feedback.show(`접속 IP 원문: ${row.ip} (${UNMASK_SECONDS}초 후 가려집니다)`)
        setTimeout(() => { if (!disposed) feedback.show('') }, UNMASK_SECONDS * 1000)
      }, 'button')]),
    ]))
  }

  /** [설계서 ⑨-2] 엑셀은 사유 입력 후 지금 조회한 건수만(최대 1만 건) 내려받는다. */
  function openExport() {
    const rows = visibleRows()
    const count = Math.min(rows.length, EXPORT_MAX)
    const fields = reasonFields('hist-export', EXPORT_REASONS)
    const modal = createModal()
    container.append(modal.element)
    modal.open('엑셀 다운로드', element('div', { className: 'role-mgt-modal-content' }, [
      element('p', { text: `지금 조회한 ${rows.length.toLocaleString('ko-KR')}건을 내려받습니다.` }),
      element('p', { className: 'muted', text: `조건: ${from.value} ~ ${to.value} / ${target.value.trim() || '전체 사용자'} / ${CATEGORIES.find(([key]) => key === state.category)[1]} 분야` }),
      element('p', { className: 'muted', text: `개인정보는 가린 상태로 저장합니다. (최대 ${EXPORT_MAX.toLocaleString('ko-KR')}건)` }), ...fields.nodes,
      element('div', { className: 'form-actions-end' }, [button('취소', () => modal.close()), button(`${count.toLocaleString('ko-KR')}건 내려받기`, () => {
        if (!fields.valid()) return
        modal.close(); exportCsv(count)
      }, 'button')]),
    ]))
  }

  /** 현재 조회 결과를 CSV 로 내려받는다. 이름·IP 는 화면과 같이 가려서 내보낸다. */
  function exportCsv(limit = EXPORT_MAX) {
    const rows = visibleRows().slice(0, limit).map((row) => [row.changedAt, row.loginId, preview ? maskName(row.userName) : row.userName, eventText(row), row.detail, row.changedBy, maskIp(row.ip)])
    downloadCsv(['언제', '로그인ID', '이름', '무슨 일', '바뀐 내용', '바꾼 사람', '접속 IP'], rows, 'user-history.csv')
  }

  setPeriod(preview ? 89 : 6) // 운영은 최근 7일, 미리보기 샘플은 11월 데이터라 3개월
  void search()
  return () => { disposed = true }
}

/*
 * [코드 리뷰]
 * - 기능: 사용자 변경·접속 이력을 검색하고 개인정보를 가려서 보여준다.
 * - 데이터 흐름: 검색 → store.list → 목록(admin-kit) → 행 상세/동작. 화면 파일은 설정과 샘플 데이터만 가진다.
 * - 연계: 운영은 요청 저장소, 미리보기는 메모리 저장소를 사용한다. 조회 상한과 페이징은 각 저장소 계약을 따른다.
 * [초보자 핵심 개념]
 * 1) 마스킹: 화면에는 이름·IP 일부만 보여 개인정보 노출을 줄인다.
 * 2) 이력은 수정·삭제 없이 조회만 제공해야 감사 증적으로 인정된다.
 */
