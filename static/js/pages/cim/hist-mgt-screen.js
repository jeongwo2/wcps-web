/**
 * @fileName hist-mgt-screen.js
 * @description 기준정보 변경 이력(CIM_HIST_MGT): 기간·대상으로 조회한 이력 목록 + 선택한 이력의 변경 전/후·처리 정보. 조회 전용(복원은 상세에서만).
 * @see 화면설계서 CIM_HIST_MGT ①~⑧ (docs/03_Screen_Design/admin/CIM_HIST_MGT_ReferenceDataChangeHistory.md)
 * @중요기능 기간 빠른 선택, 구분 버튼(건수), 발생일시 정렬, 변경 전/후 비교, 엑셀(CSV), 기존 복원 기능 유지
 * @dependencies ../../features/admin/preview-store.js, ../../features/admin/api-store.js, components/*
 * @연계API operation/master-change-histories (조회, 복원 POST {id}/restore). 결과·처리자 부서·사유·IP·추적번호는 서버 필드 확정 후 연결 [확인 필요]
 * @history 2026.12.27 설계서 기준(기간 조회·구분 버튼·상세 패널)으로 재구성 / 2026.11.15 운영 모드를 서버 API 에 연결 / 2026.11.14 최초 구현
 */
import { element } from '../../common/dom.js'
import { createButtonFactory } from '../../components/form/button.js'
import { formInput, wrappedFormField } from '../../components/form/form-field.js'
import { downloadCsv } from '../../components/widgets/download.js'
import { createFeedback, badge, paginate, todayKey } from '../../components/kit/screen-kit.js'
import { createPreviewStore, sampleDateTime } from '../../features/admin/preview-store.js'
import { createApiStore, formatDateTime } from '../../features/admin/api-store.js'
import { goPage } from '../../features/admin/log-helpers.js'
import { createModal } from '../../components/ui/modal.js'

const TARGETS = [{ value: 'CODE', label: '공통코드' }, { value: 'POSITION', label: '직급·직책' }, { value: 'ORG', label: '조직' }]
const PERIODS = Object.freeze([{ label: '오늘', days: 0 }, { label: '7일', days: 6 }, { label: '1개월', days: 29 }, { label: '3개월', days: 89 }])
const DEFAULT_DAYS = 6
// 변경유형 코드 → 화면 글자(서버 action_code). 목록에 없는 코드는 코드 그대로 보여 준다.
const ACTIONS = Object.freeze({ CREATE: '등록', UPDATE: '수정', DELETE: '삭제' })
const actionLabel = (code) => ACTIONS[code] ?? code ?? '-'
const MANAGE_SCREEN = Object.freeze({ CODE: 'CIM_CODE_MGT', POSITION: 'UOM_POS_MGT', ORG: 'UOM_DEPT_MGT' }) // 구분 → 관리 화면ID
const MS_PER_DAY = 86400000
const shiftDate = (key, days) => new Date(new Date(`${key}T00:00:00`).getTime() + days * MS_PER_DAY).toISOString().slice(0, 10)
const labelOf = (value) => TARGETS.find((target) => target.value === value)?.label ?? value
const SEED = Array.from({ length: 14 }, (_, index) => ({
  id: index + 1, changedAt: `${shiftDate(todayKey(), -(index % 10))} ${sampleDateTime(index).slice(11)}`, target: TARGETS[index % 3].value, key: ['USER_STATUS', 'GRADE_01', 'DEV'][index % 3],
  before: `이전값 ${index + 1}`, after: `변경값 ${index + 1}`, changedBy: 'admin', restored: 'N', action: 'UPDATE', reason: '', ip: '',
}))

/** 미리보기/서버 저장소를 만든다. */
function createHistoryStore(context) {
  return context.preview
    ? createPreviewStore('CIM_HIST_MGT', SEED)
    : createApiStore({
      request: context.request, signal: context.signal, path: 'operation/master-change-histories',
      actionPath: (id, name) => `operation/master-change-histories/${encodeURIComponent(id)}/${name}`,
      queryOf: (filters) => ({ keyword: filters.key, code: filters.target }),
      rowOf: (row) => ({ id: row.changeHisId, changedAt: formatDateTime(row.changedAt), target: row.targetCode, key: row.targetKey, before: row.beforeText, after: row.afterText, changedBy: row.changedBy || '', action: row.actionCode, reason: row.changeReason || '', ip: row.connectIp || '', restored: row.restoredYn, restorable: row.restorable }),
    })
}

/**
 * @name mount
 * @param {Object} context - 라우터가 전달한 컨테이너·요청 함수·미리보기 여부·취소 신호
 * @returns {Function} 정리 함수
 */
export function mount(context) {
  const { container, signal, preview } = context
  const store = createHistoryStore(context)
  const feedback = createFeedback()
  const modal = createModal()
  const today = todayKey()
  const state = { rows: [], from: shiftDate(today, -DEFAULT_DAYS), to: today, key: '', target: '', category: '', action: '', user: '', moreOpen: false, desc: true, page: 1, size: 20, selectedId: null, detailOpen: true, queriedAt: '' }
  const root = element('div', { className: 'portal-page hist-mgt-page' })
  const btn = createButtonFactory(signal)
  const inPeriod = (row) => row.changedAt.slice(0, 10) >= state.from && row.changedAt.slice(0, 10) <= state.to
  const periodRows = () => state.rows.filter((row) => inPeriod(row) && (!state.key || row.key.toLowerCase().includes(state.key.toLowerCase())) && (!state.action || row.action === state.action) && (!state.user || (row.changedBy || '').toLowerCase().includes(state.user.toLowerCase())))
  const shownRows = () => periodRows().filter((row) => !state.category || row.target === state.category).sort((a, b) => (state.desc ? b.changedAt.localeCompare(a.changedAt) : a.changedAt.localeCompare(b.changedAt)))
  const selected = () => state.rows.find((row) => row.id === state.selectedId) ?? null

  async function load() {
    try {
      state.rows = await store.list({ key: state.key, target: state.category })
      state.queriedAt = `${today} ${new Date().toTimeString().slice(0, 5)}`
      state.page = 1
      const first = shownRows()[0]
      state.selectedId = first ? first.id : null
      draw()
    } catch (error) { feedback.show(error.message || '변경 이력을 불러오지 못했습니다.', true) }
  }

  // ---------------- ② 조회조건 ----------------
  function buildSearch() {
    const from = formInput('date', { id: 'hist-from', value: state.from, attrs: { lang: 'ko-KR', 'aria-label': '조회 시작일' } })
    const to = formInput('date', { id: 'hist-to', value: state.to, attrs: { lang: 'ko-KR', 'aria-label': '조회 종료일' } })
    const key = formInput('search', { id: 'hist-key', value: state.key, attrs: { maxlength: '100', placeholder: '대상 이름 또는 코드' } })
    const quick = PERIODS.map((period) => btn(period.label, () => { from.value = shiftDate(today, -period.days); to.value = today }, 'button button-secondary')) // 날짜만 바꾸고 [조회]를 눌러야 반영
    // 상세조건(설계서 ②): 변경유형·처리자. 받아 둔 목록을 화면에서 거르므로 [조회]를 누르면 반영된다.
    const actionSelect = element('select', { className: 'form-control', attrs: { id: 'hist-action', 'aria-label': '변경유형' } }, [element('option', { text: '전체', attrs: { value: '' } }), ...Object.entries(ACTIONS).map(([value, text]) => element('option', { text, attrs: { value } }))])
    actionSelect.value = state.action
    const user = formInput('search', { id: 'hist-user', value: state.user, attrs: { maxlength: '50', placeholder: '처리자 ID' } })
    const more = element('div', { className: 'code-mgt-more', attrs: { hidden: '' } }, [wrappedFormField('변경유형', actionSelect), wrappedFormField('처리자', user)])
    more.hidden = !state.moreOpen
    const applied = [state.action && `변경유형 ${actionLabel(state.action)}`, state.user && `처리자 ${state.user}`].filter(Boolean)
    const moreButton = btn(`상세조건${applied.length ? ` ${applied.length}` : ''} ${state.moreOpen ? '^' : 'v'}`, () => { state.moreOpen = !state.moreOpen; more.hidden = !state.moreOpen; moreButton.textContent = `상세조건${applied.length ? ` ${applied.length}` : ''} ${state.moreOpen ? '^' : 'v'}` })
    const form = element('form', { className: 'role-search-form hist-search-form', attrs: { role: 'search' } }, [
      wrappedFormField('기간 *', element('div', { className: 'toolbar-group' }, [from, ' ~ ', to])), element('div', { className: 'toolbar-group' }, quick), wrappedFormField('대상', key),
      element('div', { className: 'search-actions' }, [moreButton, btn('초기화', () => { Object.assign(state, { from: shiftDate(today, -DEFAULT_DAYS), to: today, key: '', category: '', action: '', user: '' }); void load() }), element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } })]),
      more,
    ])
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      if (!from.value || !to.value || from.value > to.value) { feedback.show('기간을 확인해 주세요. 시작일은 종료일보다 늦을 수 없습니다.', true); return }
      Object.assign(state, { from: from.value, to: to.value, key: key.value.trim(), action: actionSelect.value, user: user.value.trim() })
      void load()
    }, { signal })
    return element('section', { className: 'search-box' }, [form])
  }

  // ---------------- ③ 구분 버튼 · ④ 목록 ----------------
  function buildList() {
    const base = periodRows()
    const chips = [{ value: '', label: '전체', count: base.length }, ...TARGETS.map((target) => ({ value: target.value, label: target.label, count: base.filter((row) => row.target === target.value).length }))]
    const chipBar = element('div', { className: 'toolbar-group' }, chips.map((chip) => btn(`${chip.label}${chip.value ? ` ${chip.count}` : ''}`, () => { state.category = chip.value; state.page = 1; const first = shownRows()[0]; state.selectedId = first ? first.id : null; draw() }, state.category === chip.value ? 'button' : 'button button-secondary')))
    const rows = shownRows()
    const paged = paginate(rows, state.page, state.size)
    state.page = paged.page
    const sortButton = btn(`발생일시 ${state.desc ? 'v' : '^'}`, () => { state.desc = !state.desc; draw() }, 'text-button')
    const body = paged.items.map((row) => {
      const open = btn('', () => { state.selectedId = row.id; draw() }, 'text-button sys-mgt-system-name')
      open.append(element('strong', { text: `${row.id === state.selectedId ? '> ' : ''}${row.key}` }))
      return element('tr', { className: row.id === state.selectedId ? 'is-selected' : '' }, [
        element('td', { text: row.changedAt }), element('td', { text: labelOf(row.target) }), element('td', {}, [open]),
        element('td', { text: `${row.before} -> ${row.after}`, attrs: { title: `${row.before} -> ${row.after}` } }), element('td', {}, [badge(actionLabel(row.action))]), element('td', { text: row.changedBy }), element('td', {}, [row.restored === 'Y' ? badge('복원됨') : '-']),
      ])
    })
    const prev = btn('<', () => { state.page -= 1; draw() }), next = btn('>', () => { state.page += 1; draw() })
    prev.disabled = paged.page <= 1
    next.disabled = paged.page >= paged.totalPages
    return element('section', { className: 'panel' }, [
      element('div', { className: 'map-usr-detail-toolbar' }, [element('h2', { text: `총 ${rows.length}건` }), btn('엑셀', exportCsv)]),
      chipBar,
      element('div', { className: 'table-scroll table-frame section-gap' }, [element('table', { className: 'simple-table compact-table hist-mgt-table' }, [
        element('thead', {}, [element('tr', {}, [element('th', { attrs: { scope: 'col' } }, [sortButton]), ...['구분', '대상 (코드)', '바뀐 내용', '변경유형', '처리자', '복원'].map((text) => element('th', { text, attrs: { scope: 'col' } }))])]),
        element('tbody', {}, body.length ? body : [element('tr', {}, [element('td', { className: 'empty-cell', text: '조건에 맞는 이력이 없습니다.', attrs: { colspan: '7' } })])]),
      ])]),
      element('div', { className: 'map-usr-pager' }, [prev, element('span', { text: `${paged.page} / ${paged.totalPages}` }), next, element('small', { className: 'muted', text: `조회 기준 ${state.queriedAt}` })]),
    ])
  }

  // ---------------- ⑥ 변경 상세 · ⑦ 처리 정보 ----------------
  function buildDetail() {
    const row = selected()
    if (!row) return element('section', { className: 'panel' }, [element('p', { className: 'muted', text: '목록에서 이력을 선택해 주세요.' })])
    const restore = btn('복원', async () => {
      if (!globalThis.confirm(`"${row.key}" 을(를) "${row.before}" 으로 복원하시겠습니까?`)) return
      try { await (preview ? store.patch(row.id, { restored: 'Y' }) : store.act(row.id, 'restore')); feedback.show('복원했습니다.'); await load() } catch (error) { feedback.show(error.message, true) }
    }, 'button button-danger')
    restore.hidden = !(preview ? row.restored !== 'Y' : row.restorable) // [주의] 복원은 현재 기준정보를 덮어쓴다. 이미 복원된 건은 숨긴다.
    // 설계서: [이 대상만 보기] 선택 행의 구분+코드로 재조회, [관리 화면 열기] 해당 관리 화면으로 이동(이전 값 되돌리기는 거기서 다시 저장).
    const onlyTarget = btn('이 대상만 보기', () => { state.key = row.key; state.category = row.target; void load() })
    const manage = btn('관리 화면 열기', () => { try { goPage(MANAGE_SCREEN[row.target]) } catch (error) { feedback.show(error.message, true) } })
    manage.hidden = !MANAGE_SCREEN[row.target]
    const big = btn('크게 보기', () => { const body = element('div', {}, [compare.cloneNode(true)]); modal.open(`${row.key} 변경 전/후`, body) })
    const toggle = btn(state.detailOpen ? '상세 접기 ^' : '상세 펼치기 v', () => { state.detailOpen = !state.detailOpen; draw() })
    const compare = element('table', { className: 'simple-table compact-table' }, [
      element('thead', {}, [element('tr', {}, ['항목', '변경 전', '변경 후'].map((text) => element('th', { text, attrs: { scope: 'col' } })))]),
      element('tbody', {}, [element('tr', {}, [element('td', {}, [element('strong', { text: '* 값' })]), element('td', { text: row.before }), element('td', {}, [element('strong', { text: row.after })])])]),
    ])
    return element('div', { className: 'map-usr-workspace hist-mgt-detail' }, [
      element('section', { className: 'panel' }, [element('div', { className: 'map-usr-detail-toolbar' }, [element('h2', {}, [`${row.key} `, badge(labelOf(row.target)), ' ', badge(actionLabel(row.action))]), element('div', { className: 'toolbar-group' }, [onlyTarget, manage, restore, big, toggle])]), ...(state.detailOpen ? [compare, element('p', { className: 'muted', text: '* 바뀐 항목은 굵게 표시합니다.' })] : [])]),
      element('section', { className: 'panel' }, [
        element('h3', { text: '처리 정보' }),
        element('p', { text: `처리자  ${row.changedBy || '-'}` }), element('p', { text: `처리일시  ${row.changedAt}` }), element('p', { text: `이력ID  ${row.id}` }),
        ...(row.reason ? [element('p', { text: `사유  ${row.reason}` })] : []), ...(row.ip ? [element('p', { text: `접속IP  ${row.ip}` })] : []),
        element('p', { className: 'muted', text: '추적번호는 서버 필드 확정 후 표시합니다. [확인 필요]' }),
      ]),
    ])
  }

  function exportCsv() {
    const rows = shownRows()
    downloadCsv(['발생일시', '구분', '대상', '변경 전', '변경 후', '처리자'], rows.map((row) => [row.changedAt, labelOf(row.target), row.key, row.before, row.after, row.changedBy]), 'master-change-history.csv')
  }

  function draw() {
    if (!container.contains(root)) return
    root.replaceChildren(feedback.node, buildSearch(), buildList(), buildDetail(), modal.element)
  }

  container.append(root)
  void load()
  return () => {}
}

/*
 * [코드 리뷰]
 * - 기능: 기간·대상으로 변경 이력을 보고, 구분 버튼으로 좁히고, 선택한 이력의 전/후 값을 비교한다. 이력 자체는 수정할 수 없다.
 * - 데이터 흐름: store.list → state.rows → (기간·대상·구분) 필터 → 정렬·쪽 나누기 → 목록, 선택 id → 상세.
 * - 개선점: TODO:[개선안] 서버에 결과(성공/실패)·사유·시스템·추적번호·여러 항목 변경 필드가 생기면 열과 처리 정보를 채운다.
 * [초보자 핵심 개념]
 * 1) 조회 전용 화면: 이력은 증거 자료라 화면에서 고치거나 지우지 않는다(복원은 "새 변경"으로 처리).
 * 2) 클라이언트 필터: 이미 받은 목록을 화면에서 걸러 쓰면 구분 버튼 건수를 서버 호출 없이 바로 보여 줄 수 있다.
 */
