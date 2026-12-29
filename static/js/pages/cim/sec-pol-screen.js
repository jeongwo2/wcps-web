/**
 * @fileName sec-pol-screen.js
 * @description 로그인보안 정책(CIM_SEC_POL): 비밀번호·로그인 실패/잠금·세션 18개 항목을 3개 탭으로 입력하고, 변경 요약·권고 비교·변경 사유와 함께 한 번에 저장한다.
 * @see 화면설계서 CIM_SEC_POL ①~⑨ (docs/03_Screen_Design/admin/CIM_SEC_POL_LoginSecurityPolicy.md), 시스템 관리 [3 로그인/보안 정책] 탭에서도 재사용
 * @dependencies ./sec-pol/fields.js(항목 정의), ./sec-pol/changes.js(변경·검증), components/*, pages/amm/menu-tree/dialogs.js(미저장 팝업)
 * @연계API master/security-policy (현재 서버는 4개 항목만 저장: 최소 길이·변경 주기·실패 횟수·세션 시간. 나머지는 서버 확장 후 저장 [확인 필요])
 * @history 2026.12.26 설계서 기준(탭·변경 요약·사유·하단 바)으로 재구성 / 2026.11.14 목록형 최초 구현
 */
import { element } from '../../common/dom.js'
import { createButtonFactory } from '../../components/form/button.js'
import { formInput, selectControl, wrappedFormField } from '../../components/form/form-field.js'
import { createModal } from '../../components/ui/modal.js'
import { badge, createFeedback } from '../../components/kit/screen-kit.js'
import { unwrapApiResponse } from '../../common/api-response.js'
import { openUnsavedDialog } from '../amm/menu-tree/dialogs.js'
import { DEFAULTS, SERVER_FIELDS, TAB, TAB_TITLES, fieldsOf } from './sec-pol/fields.js'
import { changeCountOf, changesOf, errorsOf, recommendations } from './sec-pol/changes.js'

/** 기본 경로는 기존 관리자 정책을 읽고, 시스템 관리 탭은 선택한 시스템의 정책을 읽는다. */
function policyPath(systemId) {
  return systemId ? 'com/systems/' + encodeURIComponent(systemId) + '/security-policy' : 'master/security-policy'
}
const MIN_REASON = 5
const MAX_REASON = 200
const TARGET_SYSTEMS = Object.freeze([{ value: 'ADM', label: '관리자 포털 (ADM)' }, { value: 'USR', label: '사용자 포털 (USR)' }, { value: 'DVP', label: '개발자 포털 (DVP)' }])
const ADMIN_SYSTEM = 'ADM'
/** 미리보기용 "서버 저장값": 설계서 예시(만료 90일, 세션 30분)와 같게 둔다. */
const PREVIEW_SAVED = Object.freeze({ ...DEFAULTS, pwMin: '9', pwExpireDays: '90', idleMinutes: '30' })


/**
 * @name loadSaved
 * @description 서버(또는 미리보기) 저장값을 18개 항목 모양으로 읽는다. 서버가 모르는 항목은 기본값을 쓴다.
 * @returns {Promise<Object>} { 항목키: 문자열 값 }
 */
async function loadSaved(context, systemId) {
  if (context.preview) return { values: { ...PREVIEW_SAVED }, version: null }
  const response = await context.request(policyPath(systemId), { signal: context.signal, useResponseMessage: true })
  const policy = unwrapApiResponse(response, '보안 정책을 불러오지 못했습니다.', { strict: true })
  const saved = { ...DEFAULTS }
  Object.entries(SERVER_FIELDS).forEach(([key, serverName]) => { if (policy[serverName] !== null && policy[serverName] !== undefined) saved[key] = String(policy[serverName]) })
  return { values: saved, version: policy.updatedAt }
}

/** 화면에서 확인한 버전과 변경 사유를 함께 보내 다른 관리자의 수정 내용을 보호한다. */
async function saveToServer(context, systemId, values, version, changeReason) {
  const body = { version, changeReason }
  Object.entries(SERVER_FIELDS).forEach(([key, serverName]) => { body[serverName] = Number(values[key]) })
  unwrapApiResponse(await context.request(policyPath(systemId), { method: 'PUT', body, signal: context.signal, useResponseMessage: true }),
    '보안 정책을 저장하지 못했습니다.', { strict: true })
}

/** 저장 전 영향 미리보기: 서버 /impact 가 돌려주는 항목별 변경 전·후 값을 읽는다(저장하지 않음). */
async function previewFromServer(context, systemId, values, version, changeReason) {
  const body = { version }
  if (changeReason.length >= 5) body.changeReason = changeReason // 서버 검증: 5~200자(없으면 생략)
  Object.entries(SERVER_FIELDS).forEach(([key, serverName]) => { body[serverName] = Number(values[key]) })
  return unwrapApiResponse(await context.request(`${policyPath(systemId)}/impact`, { method: 'POST', body, signal: context.signal, useResponseMessage: true }),
    '영향 미리보기를 불러오지 못했습니다.', { strict: true })
}

/** 영향 미리보기 사용자 수 집계(건수만): 비밀번호/SSO 계정 수, 다음 실패에 잠길 계정 수. */
async function impactCountsFromServer(context, systemId, values, version) {
  const body = { version }
  Object.entries(SERVER_FIELDS).forEach(([key, serverName]) => { body[serverName] = Number(values[key]) })
  return unwrapApiResponse(await context.request(`${policyPath(systemId)}/impact-counts`, { method: 'POST', body, signal: context.signal, useResponseMessage: true }),
    '영향 사용자 수를 불러오지 못했습니다.', { strict: true })
}

/**
 * @name mount
 * @param {Object} context - 라우터가 전달한 컨테이너·요청 함수·미리보기 여부·취소 신호
 * @returns {Function} 정리 함수
 */
export function mount(context) {
  const { container, signal, preview } = context
  const modal = createModal()
  const feedback = createFeedback()
  const state = { saved: { ...DEFAULTS }, values: { ...DEFAULTS }, tab: TAB.PASSWORD, system: ADMIN_SYSTEM, reason: '', loaded: false, saving: false }
  const root = element('div', { className: 'portal-page sec-pol-page' })
  const btn = createButtonFactory(signal)
  let systems = preview ? TARGET_SYSTEMS : []
  let loadId = 0
  const selectedSystem = () => systems.find((item) => item.value === state.system)
  const isAdmin = () => preview ? state.system === ADMIN_SYSTEM : !selectedSystem() || selectedSystem().primary
  const supported = (key) => preview || (Object.hasOwn(SERVER_FIELDS, key) && (isAdmin() || key === 'idleMinutes'))

  async function reloadPolicy() {
    const id = ++loadId
    state.loaded = false
    draw()
    try {
      const saved = await loadSaved(context, selectedSystem()?.sysId)
      if (signal?.aborted || id !== loadId) return
      state.version = saved.version
      state.saved = saved.values
      state.values = { ...saved.values }
      state.loaded = true
      draw()
    } catch (error) {
      if (!signal?.aborted && id === loadId) feedback.show(error.message || '보안 정책을 불러오지 못했습니다.', true)
    }
  }

  async function initialize() {
    if (!preview) {
      const data = unwrapApiResponse(await context.request('system/applications?useYn=Y', { signal }), '시스템 목록을 불러오지 못했습니다.', { strict: true })
      systems = data.map((item) => ({
        value: String(item.sysId), sysId: item.sysId, label: item.sysNm, primary: ['WCP', 'ADM'].includes(item.sysCode),
      }))
      if (context.systemId && !systems.some((item) => item.value === String(context.systemId))) {
        systems.push({ value: String(context.systemId), sysId: context.systemId, label: context.systemName, primary: false })
      }
      const target = context.systemId ? systems.find((item) => item.value === String(context.systemId))
        : systems.find((item) => item.primary) ?? systems[0]
      if (!target) throw new Error('사용 가능한 시스템이 없습니다.')
      state.system = target.value
      state.tab = target.primary ? TAB.PASSWORD : TAB.SESSION
    }
    await reloadPolicy()
  }
  const changes = () => changesOf(state.saved, state.values)
  const editableTabs = () => (isAdmin() ? Object.values(TAB) : [TAB.SESSION]) // ADM 외 시스템은 세션만 바꿀 수 있다.

  /** 저장하지 않은 변경이 있으면 팝업으로 묻고 없으면 바로 실행한다. */
  function guardUnsaved(go) {
    const count = changes().length
    if (count) openUnsavedDialog(modal, count, go)
    else go()
  }

  // ---------------- ② 대상 시스템 줄 ----------------
  function buildTargetRow() {
    const select = selectControl('sec-pol-system', systems, { value: state.system })
    select.disabled = !state.loaded || state.saving || Boolean(context.systemId)
    select.addEventListener('change', () => {
      const next = select.value
      select.value = state.system
      guardUnsaved(() => { state.system = next; state.tab = isAdmin() ? TAB.PASSWORD : TAB.SESSION; state.reason = ''; void reloadPolicy() })
    }, { signal })
    const note = isAdmin() ? '편집 가능한 항목을 이 시스템의 정책으로 저장합니다.' : '이 시스템에서는 세션 만료 시간만 저장할 수 있습니다.'
    return element('section', { className: 'search-box sec-pol-target' }, [wrappedFormField('대상 시스템', select), element('p', { className: 'muted', text: note })])
  }

  // ---------------- ③④⑤ 탭 ----------------
  function buildTabs(errors) {
    const list = changes()
    return element('div', { className: 'role-tabs standard-tabs', attrs: { role: 'tablist', 'aria-label': '보안 정책 탭' } }, Object.values(TAB).map((key) => {
      const count = changeCountOf(list, key)
      const flag = errors.byTab(key) ? ' !' : ''
      const label = `${TAB_TITLES[key]}${count ? ` (${count})` : ''}${flag}`
      const tab = btn(label, () => { state.tab = key; draw() }, `button role-tab${state.tab === key ? ' is-active' : ''}`)
      tab.setAttribute('role', 'tab')
      tab.setAttribute('aria-selected', String(state.tab === key))
      return tab
    }))
  }

  /** 입력 한 칸: 값이 원래와 다르면 오른쪽에 [강화 90 -> 60] 표시, 범위를 벗어나면 아래에 오류 문구. */
  function buildField(field, errors) {
    const wrap = element('div', { className: 'sec-pol-row' })
    const changed = changes().find((item) => item.field.key === field.key)
    const error = errors.list.find((item) => item.field.key === field.key)
    let control
    if (field.type === 'radio') {
      control = element('div', { className: 'toolbar-group', attrs: { role: 'radiogroup', 'aria-label': field.label } }, field.options.map((option) => {
        const input = element('input', { attrs: { type: 'radio', name: `sec-${field.key}`, value: option.value } })
        input.checked = state.values[field.key] === option.value
        input.addEventListener('change', () => { state.values[field.key] = option.value; refresh() }, { signal })
        return element('label', {}, [input, ` ${option.label}`])
      }))
    } else if (field.type === 'select') {
      control = selectControl(`sec-${field.key}`, field.options, { value: state.values[field.key] })
      control.addEventListener('change', () => { state.values[field.key] = control.value; refresh() }, { signal })
    } else {
      control = formInput('number', { id: `sec-${field.key}`, value: state.values[field.key], attrs: { inputmode: 'numeric', min: String(field.min), max: String(field.max) } })
      control.addEventListener('input', () => { state.values[field.key] = control.value; refresh() }, { signal })
    }
    const canEdit = state.loaded && !state.saving && supported(field.key)
    if (control.matches('input, select')) control.disabled = !canEdit
    else control.querySelectorAll('input, select').forEach((input) => { input.disabled = !canEdit })
    if (!supported(field.key)) control.title = '현재 서버에서 저장할 수 없는 항목입니다.'
    const badgeNode = changed?.direction ? badge(`${changed.direction} ${changed.before} -> ${changed.after}`, changed.direction === '완화' ? 'is-important' : '') : ''
    wrap.append(
      element('label', { className: 'sec-pol-label', attrs: { for: `sec-${field.key}` } }, [element('abbr', { className: 'required-mark', text: '*', attrs: { title: '필수 입력' } }), ` ${field.label}`]),
      element('div', { className: 'sys-mgt-inline' }, [control, field.unit ? element('span', { text: field.unit }) : '', field.hint ? element('small', { className: 'muted', text: field.hint }) : '', badgeNode]),
    )
    if (error) wrap.append(element('p', { className: 'form-error', text: error.message, attrs: { role: 'alert' } }))
    return wrap
  }

  function buildPolicyPanel(errors) {
    const editable = editableTabs().includes(state.tab)
    const heading = element('h3', {}, [`${TAB_TITLES[state.tab].slice(2)}`, element('small', { className: 'muted', text: '  * 필수입력, 범위는 입력 칸 옆/아래에 표시됩니다' })])
    if (!editable) {
      return element('div', { className: 'role-mgt-form-grid sec-pol-form' }, [heading, element('p', { text: '관리자 포털(ADM) 값을 함께 씁니다. 바꾸려면 대상 시스템을 ADM으로 바꿔 주세요.' }), summaryOf(state.tab)])
    }
    const form = element('div', { className: 'role-mgt-form-grid sec-pol-form' }, [heading, ...fieldsOf(state.tab).map((field) => buildField(field, errors))])
    if (state.tab === TAB.PASSWORD) form.append(element('p', { className: 'muted', text: '관리자가 발급한 첫 비밀번호는 항상 바꿔야 합니다. (설정 대상 아님)' }))
    return form
  }

  /** ADM 외 시스템에서 보여 주는 읽기 전용 요약 한 줄. */
  function summaryOf(tab) {
    const text = fieldsOf(tab).map((field) => `${field.label} ${state.saved[field.key]}${field.unit ? ` ${field.unit.split(' ')[0]}` : ''}`).join(' / ')
    return element('p', { className: 'muted', text })
  }

  // ---------------- ⑥ 변경 요약·권고 · ⑦ 최근 변경 ----------------
  function buildSidePanel() {
    const list = changes()
    const stronger = list.filter((item) => item.direction === '강화').length
    const relaxed = list.filter((item) => item.direction === '완화').length
    const summary = element('section', { className: 'panel sec-pol-side' }, [
      element('h3', { text: `변경 요약  ${list.length}건 (강화 ${stronger} / 완화 ${relaxed})` }),
      ...(list.length ? list.map((item) => {
        const jump = btn(`${item.field.label}  ${item.before} -> ${item.after} ${item.direction ? `[${item.direction}]` : ''}`, () => { state.tab = item.field.tab; draw() }, 'text-button')
        return element('div', {}, [jump])
      }) : [element('p', { className: 'muted', text: '바뀐 항목이 없습니다.' })]),
    ])
    const recommend = element('section', { className: 'panel sec-pol-side' }, [
      element('h3', { text: '권고 기준 비교 (참고용)' }),
      ...recommendations(state.values).map((item) => element('p', {}, [badge(item.ok ? '충족' : '확인', item.ok ? '' : 'is-important'), ` ${item.text}`])),
      ...(Number(state.values.pwExpireDays) === 0 ? [element('p', { className: 'form-error', text: '[확인] 만료 없음은 별도 승인이 필요합니다.' })] : []),
    ])
    const recent = element('section', { className: 'panel sec-pol-side' }, [
      element('h3', { text: '최근 변경' }),
      element('p', { className: 'muted', text: '변경이력 API 연계 전입니다. [확인 필요]' }),
    ])
    return element('div', { className: 'sec-pol-sides' }, [summary, recommend, recent])
  }

  // ---------------- ⑧ 변경 사유·하단 바 ----------------
  function buildFooter(errors) {
    const count = changes().length
    const reason = formInput('text', { id: 'sec-pol-reason', value: state.reason, attrs: { maxlength: String(MAX_REASON), placeholder: '예: ISMS-P 심사 지적 반영' } })
    const counter = element('small', { className: 'muted', text: `(${state.reason.length}/${MAX_REASON})` })
    reason.addEventListener('input', () => { state.reason = reason.value; counter.textContent = `(${reason.value.length}/${MAX_REASON})`; updateButtons() }, { signal })
    const save = btn('저장', saveAll, 'button')
    const cancel = btn('취소', () => { state.values = { ...state.saved }; state.reason = ''; draw() })
    // 설계서 [영향 미리보기]: 저장 없이 바뀔 항목의 전·후 값을 팝업으로 보여 준다. 사용자 수 집계(즉시 만료 등)는 서버 집계 API 연계 후 제공한다.
    const impact = btn('영향 미리보기', async () => {
      try {
        const items = preview
          ? changes().map((item) => ({ key: item.field.label, previous: item.before, proposed: item.after }))
          : await previewFromServer(context, selectedSystem()?.sysId, state.values, state.version, state.reason.trim())
        const counts = preview ? null : await impactCountsFromServer(context, selectedSystem()?.sysId, state.values, state.version)
        const rows = items.length
          ? items.map((item) => element('tr', {}, [element('td', { text: item.key }), element('td', { text: String(item.previous ?? '-') }), element('td', { text: String(item.proposed ?? '-') })]))
          : [element('tr', {}, [element('td', { className: 'empty-cell', text: '바뀌는 항목이 없습니다.', attrs: { colspan: '3' } })])]
        modal.open('영향 미리보기', element('div', {}, [
          element('table', { className: 'simple-table compact-table' }, [element('thead', {}, [element('tr', {}, ['항목', '현재 값', '변경 값'].map((text) => element('th', { text, attrs: { scope: 'col' } })))]), element('tbody', {}, rows)]),
          counts ? element('p', {}, [`비밀번호 로그인 계정 ${counts.localUserCnt}명 / SSO 전용 ${counts.ssoOnlyCnt}명 · 다음 실패에 잠김 ${counts.lockNextFailCnt}명 · 이미 한도 도달 ${counts.lockNowCnt}명`]) : element('p', { className: 'muted', text: '미리보기 데이터에는 사용자 수 집계가 없습니다.' }),
          element('p', { className: 'muted', text: '* 저장하지 않았습니다. 즉시 만료·활성 세션 수는 비밀번호 변경일·세션 저장 구조가 없어 제공하지 않습니다. [확인 필요]' }),
          element('div', { className: 'modal-actions' }, [btn('닫기', () => modal.close())]),
        ]))
      } catch (error) { feedback.show(error.message || '영향 미리보기를 불러오지 못했습니다.', true) }
    })
    impact.disabled = count === 0
    // 설계서 [더보기 v] > [기본값 불러오기]: 서버 호출 없이 입력 칸만 기본값으로 바꾼다. 【저장】해야 반영된다.
    const loadDefaults = btn('기본값 불러오기', () => {
      const keys = Object.keys(DEFAULTS).filter((key) => supported(key) && state.values[key] !== DEFAULTS[key])
      const diff = keys.length
      if (!diff) { feedback.show('이미 모든 항목이 기본값입니다.'); return }
      if (!globalThis.confirm(`입력 칸 ${diff}개를 기본값으로 바꿉니다. 【저장】을 눌러야 반영됩니다.`)) return
      keys.forEach((key) => { state.values[key] = DEFAULTS[key] })
      draw()
    })
    footerButtons = { save, cancel, count: element('span', { className: 'muted', attrs: { role: 'status' }, text: '' }) }
    footerEl.replaceChildren(
      element('div', { className: 'form-inline-fill' }, [element('label', { attrs: { for: 'sec-pol-reason' } }, [element('abbr', { className: 'required-mark', text: '*', attrs: { title: '필수 입력' } }), ' 변경 사유']), reason, counter]),
      element('div', { className: 'form-actions-end' }, [footerButtons.count, impact, loadDefaults, cancel, save]),
    )
    updateButtons(errors, count)
  }

  function updateButtons(errors = errorsOf(state.values), count = changes().length) {
    const reasonOk = state.reason.trim().length >= MIN_REASON
    footerButtons.count.textContent = count ? `변경 ${count}건` : ''
    footerButtons.cancel.disabled = count === 0
    footerButtons.save.disabled = count === 0 || !reasonOk || errors.list.length > 0 || state.saving || !state.loaded
    footerButtons.save.title = count && !reasonOk ? `변경 사유를 ${MIN_REASON}자 이상 입력해 주세요.` : ''
  }

  let footerButtons = null
  const footerEl = element('div', { className: 'role-detail-actions sys-mgt-footer sec-pol-footer' })

  /** 입력 중에는 포커스를 지키려고 화면 전체가 아니라 탭 이름·요약·버튼만 갱신한다. */
  function refresh() {
    const errors = errorsOf(state.values)
    root.querySelector('.sec-pol-tabs-slot')?.replaceChildren(buildTabs(errors))
    root.querySelector('.sec-pol-side-slot')?.replaceChildren(buildSidePanel())
    updateButtons(errors)
  }

  async function saveAll() {
    const errors = errorsOf(state.values)
    if (errors.list.length) { state.tab = errors.list[0].field.tab; draw(); return } // 첫 오류가 있는 탭으로 이동
    state.saving = true
    updateButtons()
    try {
      if (!preview) {
        const sysId = selectedSystem()?.sysId
        await saveToServer(context, sysId, state.values, state.version, state.reason.trim())
        const saved = await loadSaved(context, sysId)
        state.version = saved.version
        state.saved = saved.values
        state.values = { ...saved.values }
      } else state.saved = { ...state.values }
      state.reason = ''
      feedback.show(preview ? '미리보기 데이터입니다. 변경 내용은 현재 브라우저 화면에서만 유지됩니다.' : '선택한 시스템의 보안 정책을 저장했습니다.')
    } catch (error) { feedback.show(error.message || '보안 정책을 저장하지 못했습니다.', true) } finally { state.saving = false; draw() }
  }

  function draw() {
    if (!container.contains(root)) return
    const errors = errorsOf(state.values)
    root.replaceChildren(
      feedback.node, buildTargetRow(),
      element('div', { className: 'sec-pol-workspace' }, [
        element('section', { className: 'panel sec-pol-main' }, [element('div', { className: 'sec-pol-tabs-slot' }, [buildTabs(errors)]), buildPolicyPanel(errors)]),
        element('div', { className: 'sec-pol-side-slot' }, [buildSidePanel()]),
      ]),
      footerEl, modal.element,
    )
    buildFooter(errors)
  }

  container.append(root)
  initialize().catch((error) => { if (!signal?.aborted) feedback.show(error.message || '보안 정책을 불러오지 못했습니다.', true) })
  draw()
  return () => { if (modal.element.open) modal.close(); modal.element.remove() }
}

/*
 * [코드 리뷰]
 * - 기능: 18개 정책 항목을 3개 탭에 나눠 입력하고, 바뀐 값을 강화/완화로 구분해 요약한다. 저장은 사유 5자 이상 + 오류 없음일 때만 가능하다.
 * - 데이터 흐름: 서버 값 → state.saved / 입력 → state.values → changesOf(비교) → 화면(탭 숫자·요약·버튼) → 저장 시 서버 4개 항목만 PUT.
 * - 개선점: TODO:[개선안] 서버가 18개 항목·변경이력·version 충돌 검사를 지원하면 saveToServer 와 "최근 변경" 영역을 연결한다.
 * [초보자 핵심 개념]
 * 1) saved 와 values 분리: 서버 값(saved)과 입력 값(values)을 따로 두면 "무엇이 바뀌었나"를 단순 비교로 구할 수 있다.
 * 2) 부분 갱신: 입력할 때마다 화면 전체를 다시 그리면 커서가 사라지므로, 입력 중에는 탭 이름·요약·버튼만 갱신한다.
 */
