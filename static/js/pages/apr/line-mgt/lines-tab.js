/**
 * @fileName lines-tab.js
 * @description [내 결재선] 탭: 목록(순서 바꾸기)과 상세(이름·양식·구성원) 편집.
 * @see ../line-mgt-screen.js, ./dialogs.js
 * @중요기능 순서 저장, 저장 전 이탈 확인, 사용 불가 결재자 빼기·후임 찾기
 * @연계API portal/approvals/my-lines
 * @history 2026.12.28 신규 작성
 * @history 2026.12.28 모바일 카드, 사용 불가 안내, 이름 오류 표시, 저장 대기 중 버튼 강조 전환
 */
import { element } from '../../../common/dom.js'
import { actionButton } from '../../../components/form/button.js'
import { formInput, inputControl, selectControl } from '../../../components/form/form-field.js'
import { badge, createFeedback, dataGrid } from '../../../components/kit/screen-kit.js'
import { createModal } from '../../../components/ui/modal.js'
import { LIMITS, LINE_FORMS, addDays, dateText, lineError, proxyStatus } from '../../../features/approval-lines/approval-line-service.js'
import { openConfirm, openLineEditor } from './dialogs.js'

/**
 * @param {Object} options - { store, modal, feedback, signal, onChange(건수 갱신) }
 * @returns {{ element: HTMLElement, hasUnsaved: Function, discard: Function, save: Function }}
 */
export function createLinesTab({ store, modal, feedback, signal, onChange }) {
  const root = element('div', { className: 'line-layout' })
  const mobile = window.matchMedia('(width <= 48rem)')
  const sheet = createModal()
  sheet.element.classList.add('line-detail-sheet')
  const sheetFeedback = createFeedback()
  const sheetContent = element('div')
  const listSlot = element('div', { className: 'line-list-slot' })
  const detailSlot = element('div', { className: 'line-detail-slot' })
  root.append(listSlot, detailSlot, sheet.element)
  let order = store.lines() // 화면에 보이는 순서(순서 저장 전까지 원본과 다를 수 있다)
  let draft = order[0] ? { ...order[0] } : null // 상세에서 고치는 복사본
  let dirty = false
  let dragId = null
  let busy = false
  let detailRequest = 0
  let detailError = null
  let listReady = !store.live
  let refreshError = ''

  const orderChanged = () => order.map((line) => line.id).join() !== store.lines().map((line) => line.id).join()
  const button = (text, run, className = 'button button-secondary', attrs = {}) => actionButton(text, run, { signal, className, attrs })
  const announce = (message, isError) => (sheet.element.open ? sheetFeedback : feedback).show(message, isError)

  /** 저장하지 않은 상세 변경이 있으면 버릴지 묻는다. */
  const leaveDraft = (next) => {
    if (busy || (dirty && !globalThis.confirm('저장하지 않은 변경이 있습니다. 버리고 이동하시겠습니까?'))) return false
    dirty = false
    draft = next
    detailRequest++
    detailError = null
    announce('')
    render()
    return true
  }
  async function loadDetail(line) {
    if (!line?.id || !store.detail) return
    const generation = ++detailRequest
    draft = { ...line, loading: true }
    detailError = null
    render()
    try {
      const detail = await store.detail(line)
      if (generation === detailRequest && !signal.aborted) draft = detail
    } catch (error) {
      if (generation === detailRequest && !signal.aborted) detailError = error.message
    } finally {
      if (generation === detailRequest && !signal.aborted) render()
    }
  }
  const openLine = (line) => {
    if (!leaveDraft({ ...line, members: line.members.map((member) => ({ ...member })) })) return
    openSheet()
    void loadDetail(line)
  }
  const openSheet = () => {
    if (mobile.matches && !sheet.element.open) sheet.open('결재선 상세', sheetContent)
  }

  async function reload(id = draft?.id, preserveOrder = false) {
    listReady = true
    const latest = store.lines()
    const byId = new Map(latest.map((line) => [line.id, line]))
    const ordered = preserveOrder ? order.map((line) => byId.get(line.id)).filter(Boolean) : []
    const kept = new Set(ordered.map((line) => line.id))
    order = [...ordered, ...latest.filter((line) => !kept.has(line.id))]
    draft = byId.get(id) ?? order[0] ?? null
    render()
    await loadDetail(draft)
  }

  async function refreshList(id, preserveOrder = false) {
    refreshError = ''
    try {
      await store.loadLines()
      await reload(id, preserveOrder)
    } catch (error) {
      refreshError = error.message
      render()
      throw error
    }
  }

  async function commit(run) {
    if (busy) return
    busy = true
    const restore = [...root.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled)')]
    restore.forEach((control) => { control.disabled = true })
    try {
      await run()
    } catch (error) {
      if (!signal.aborted) {
        const message = error.status === 409 ? `${error.message} 최신 내용을 확인한 뒤 다시 시도해 주세요.` : error.message
        announce(message, true)
        if (message.includes('이름')) root.querySelector('#line-name')?.setAttribute('aria-invalid', 'true')
      }
    } finally {
      busy = false
      restore.forEach((control) => { control.disabled = false })
      root.querySelector('[aria-invalid="true"]')?.focus()
    }
  }
  const markDirty = () => { dirty = true }
  const moveLine = (from, to) => {
    if (busy || from < 0 || to < 0 || to >= order.length || from === to) return
    const [line] = order.splice(from, 1)
    order.splice(to, 0, line)
    feedback.show(`${to + 1}번째로 옮겼습니다. [순서 저장]을 눌러야 저장됩니다.`)
    render()
  }

  /** 목록 한 칸: 이름과 상태를 글자로 함께 보여 준다(색만으로 구분하지 않는다). */
  const nameCell = (line) => {
    const unusable = line.unusable ?? line.members.filter((member) => store.person(member.personId).status !== '재직').length
    const stale = line.lastUsed && line.lastUsed < addDays(store.today, -365)
    return element('div', { className: 'line-name' }, [
      button(line.name, () => openLine(line), 'line-name-button', { 'aria-pressed': String(draft?.id === line.id) }),
      element('small', { text: line.formName ?? (store.live ? '양식 없음' : line.form || '양식 없음') }),
      element('small', { className: 'line-chain', text: line.members.filter((member) => member.type !== '참조').map((member) => `${store.person(member.personId).name}${member.type === '합의' ? '(합의)' : ''}`).join(' > ') }),
      button('열기', () => openLine(line), 'button button-secondary line-open', { 'aria-label': `${line.name} 열기` }),
      line.isDefault ? badge('기본', 'is-complete') : null,
      unusable ? badge(`사용 불가 결재자 ${unusable}명`, 'is-important') : null,
      stale ? badge('오래 안 씀', 'is-muted') : null,
    ].filter(Boolean))
  }

  function renderList() {
    const full = order.length >= LIMITS.lines
    const table = dataGrid([
      { title: '순서', render: (line) => {
        const index = order.indexOf(line)
        return element('span', { className: 'line-row-actions', attrs: { draggable: 'true', 'data-line': String(line.id) } }, [
          element('strong', { text: String(index + 1) }),
          button('▲', () => moveLine(index, index - 1), 'text-button', { 'aria-label': `${line.name} 위로`, ...(index === 0 ? { disabled: '' } : {}) }),
          button('▼', () => moveLine(index, index + 1), 'text-button', { 'aria-label': `${line.name} 아래로`, ...(index === order.length - 1 ? { disabled: '' } : {}) }),
        ])
      } },
      { title: '이름 / 연결 양식', render: nameCell },
      { title: '사용', render: (line) => `${line.useCount}회` },
      { title: '마지막', render: (line) => (line.lastUsed ? dateText(line.lastUsed) : '-') },
    ], order, { caption: '내 결재선 목록', emptyText: '저장한 결재선이 없습니다. [+ 새 결재선]으로 만들어 두면 기안할 때 한 번에 불러옵니다.' })
    // 끌어서 순서 바꾸기(키보드 사용자는 ▲▼ 버튼)
    table.addEventListener('dragstart', (event) => { dragId = Number(event.target.closest('[data-line]')?.dataset.line) }, { signal })
    table.addEventListener('dragover', (event) => event.preventDefault(), { signal })
    table.addEventListener('drop', (event) => {
      event.preventDefault()
      const target = event.target.closest('tr')?.querySelector('[data-line]')
      if (target && dragId) moveLine(order.findIndex((line) => line.id === dragId), order.findIndex((line) => line.id === Number(target.dataset.line)))
    }, { signal })
    const changed = orderChanged()
    return element('section', { className: 'panel line-list' }, [
      element('div', { className: 'panel-heading' }, [
        element('h2', { text: `내 결재선 ${order.length} / 최대 ${LIMITS.lines}` }),
        button('+ 새 결재선', () => {
          if (leaveDraft({ id: null, name: '', form: '', isDefault: false, useCount: 0, members: [] })) {
            openSheet()
            editMembers()
          }
        }, 'button button-secondary', full || !listReady || refreshError ? { disabled: '', ...(full ? { title: `${LIMITS.lines}개까지 저장할 수 있습니다.` } : {}) } : {}),
      ]),
      ...(refreshError ? [element('p', { className: 'line-error', text: '저장 후 목록을 갱신하지 못했습니다.' }),
        button('목록 다시 조회', () => commit(() => refreshList(draft?.id, orderChanged())))] : []),
      table,
      element('p', { className: 'muted', text: '▲▼ 버튼이나 끌기로 순서를 바꿉니다. 내 결재선은 나만 볼 수 있습니다.' }),
      element('div', { className: 'line-actions' }, [
        button('변경 취소', () => { order = store.lines(); feedback.show(''); render() }, 'button button-secondary', changed ? {} : { disabled: '' }),
        button('순서 저장', () => commit(async () => {
          await store.saveOrder(store.live ? order : order.map((line) => line.id))
          if (store.live) {
            try { await store.loadLines() } catch (error) { refreshError = error.message; render(); throw error }
            order = store.lines()
            if (draft?.id) draft.version = order.find((line) => line.id === draft.id)?.version ?? draft.version
          }
          feedback.show('순서를 저장했습니다.')
          render()
        }), changed ? 'button' : 'button button-secondary', changed && !refreshError ? {} : { disabled: '' }),
      ]),
    ])
  }

  /** ⑨-1 팝업을 열고, 적용한 구성은 저장 전 상태로만 반영한다. */
  function editMembers(keyword = '') {
    openLineEditor(modal, signal, { line: draft, people: store.people?.() ?? [], person: store.person, me: store.me,
      searchPeople: store.searchPeople, departments: store.departments?.(), recent: store.recentPeople(), remember: store.remember, keyword,
      onApply: (members) => { draft = { ...draft, members }; dirty = true; render() } })
  }

  /** 결재자가 지금 대결을 예약·진행 중이면 그 기간을 상태에 보여 준다. */
  function memberState(member) {
    const person = store.person(member.personId)
    if (person.status !== '재직') {
      return element('span', { className: 'line-row-actions' }, [
        badge(person.status === '사용 불가' ? person.status : `사용 불가(${person.status})`, 'is-important'),
        button('빼기', () => { draft.members = draft.members.filter((item) => item !== member); dirty = true; render() }, 'text-button', { 'aria-label': `${person.name} 빼기` }),
        button('후임 찾기', () => editMembers(person.dept), 'text-button'),
      ])
    }
    const away = member.proxy ?? store.received().find((proxy) => proxy.ownerId === person.id && ['SCHEDULED', 'ACTIVE'].includes(proxyStatus(proxy, store.today)))
    return away ? badge(`대결 ${away.from.slice(5)}~${away.to.slice(5)}`, 'is-important') : badge('사용 가능', 'is-complete')
  }

  function save() {
    if (!draft || draft.loading || refreshError) return
    return commit(async () => {
      const invalid = lineError(draft, store.lines())
      if (invalid) throw new Error(invalid)
      const preserveOrder = orderChanged()
      const saved = await store.saveLine(draft)
      dirty = false
      draft = { ...draft, ...saved }
      if (store.live) {
        await refreshList(saved.id, preserveOrder)
      } else {
        order = store.lines()
      }
      announce('저장했습니다.')
      render()
      onChange()
    })
  }

  function remove() {
    openConfirm(modal, signal, {
      title: '내 결재선 삭제 확인',
      texts: [`'${draft.name}' 결재선을 지웁니다. 지운 결재선은 되살릴 수 없습니다.`, '이미 기안한 문서의 결재선에는 영향이 없습니다.',
        ...(draft.isDefault ? [`'${draft.formName || draft.form}' 양식은 기본 결재선 없이 부서장 자동 지정을 씁니다.`] : [])],
      okText: '삭제',
      danger: true,
      onOk: () => commit(async () => {
        await store.deleteLine(store.live ? draft : draft.id)
        dirty = false
        if (store.live) await refreshList(null, orderChanged())
        else await reload(null, orderChanged())
        announce('결재선을 삭제했습니다.')
        render()
        onChange()
      }),
    })
  }

  function renderDetail() {
    if (!draft) return element('section', { className: 'panel' }, [element('p', { className: 'muted', text: '왼쪽에서 [+ 새 결재선]을 눌러 주세요.' })])
    if (draft.loading) return element('section', { className: 'panel', attrs: { role: 'status' } }, detailError
      ? [element('p', { className: 'line-error', text: detailError }), button('다시 시도', () => loadDetail(draft))]
      : [element('p', { text: '결재선 상세를 불러오는 중입니다…' })])
    const counter = element('span', { className: 'muted', text: `(${draft.name.length}/${LIMITS.name})` })
    const name = formInput('text', { id: 'line-name', value: draft.name, attrs: { maxlength: String(LIMITS.name), required: '' } })
    name.addEventListener('input', () => { draft.name = name.value; counter.textContent = `(${name.value.length}/${LIMITS.name})`; markDirty() }, { signal })
    const forms = store.forms?.() ?? LINE_FORMS.map((value) => ({ value, label: value }))
    const savedForm = draft.form && !forms.some(({ value }) => value === draft.form) ? [{ value: draft.form, label: draft.formName || draft.form }] : []
    const form = selectControl('line-form', [{ value: '', label: '양식 없음' }, ...forms, ...savedForm], { value: draft.form })
    form.addEventListener('change', () => { draft.form = form.value; markDirty() }, { signal })
    const isDefault = inputControl('checkbox', { id: 'line-default' })
    isDefault.checked = draft.isDefault
    isDefault.addEventListener('change', () => { draft.isDefault = isDefault.checked; markDirty() }, { signal })
    const approvers = draft.members.filter((member) => member.type !== '참조')
    const references = draft.members.filter((member) => member.type === '참조').map((member) => `${store.person(member.personId).name} ${store.person(member.personId).position}`)
    return element('section', { className: 'panel line-detail' }, [
      element('div', { className: 'panel-heading' }, [element('h2', { text: draft.id ? '결재선 상세' : '새 결재선' })]),
      element('div', { className: 'approval-line-fields line-fields' }, [
        element('div', { className: 'line-field is-required' }, [element('label', { text: '이름', attrs: { for: 'line-name' } }), name, counter]),
        element('div', { className: 'line-field' }, [element('label', { text: '연결 양식', attrs: { for: 'line-form' } }), form, element('label', { className: 'line-check' }, [isDefault, element('span', { text: '이 양식의 기본 결재선' })])]),
      ]),
      dataGrid([
        { title: '순번', render: (member) => String(approvers.indexOf(member) + 1) },
        { title: '구분', render: (member) => member.type },
        { title: '결재자 (부서)', render: (member) => `${store.person(member.personId).name} (${store.person(member.personId).dept})` },
        { title: '직책', render: (member) => store.person(member.personId).position },
        { title: '상태', render: memberState },
      ], approvers, { caption: '결재선 구성', emptyText: '[결재선 편집]에서 결재할 사람을 넣어 주세요.' }),
      element('p', { text: `참조  ${references.join(', ') || '없음'}` }),
      ...draft.members.map((member) => store.person(member.personId)).filter((person) => person.status !== '재직')
        .map((person) => element('p', { className: 'line-error', text: `${person.name} ${person.position} · ${person.status}. 결재선에서 빼거나 다른 사람으로 바꿔 주세요.` })),
      element('p', { className: 'muted', text: draft.id ? `마지막 수정 ${dateText(draft.updatedAt) || '-'} · 사용 ${draft.useCount}회` : '저장하기 전에는 목록에 나타나지 않습니다.' }),
      element('div', { className: 'line-actions' }, [
        button('삭제', remove, 'button button-danger', draft.id && !refreshError ? {} : { disabled: '' }),
        button('복사해서 새로 만들기', () => leaveDraft({ ...draft, id: null, name: `${draft.name} (복사)`.slice(0, LIMITS.name), isDefault: false, useCount: 0 }), 'button button-secondary', draft.id ? {} : { disabled: '' }),
        button('결재선 편집', () => editMembers()),
        // 순서 저장을 기다리는 중에는 강조 버튼을 하나만 두기 위해 [저장]을 일반으로 낮춘다.
        button('저장', save, orderChanged() ? 'button button-secondary' : 'button', refreshError ? { disabled: '' } : {}),
      ]),
    ])
  }

  function render() {
    const detail = renderDetail()
    listSlot.replaceChildren(renderList())
    detailSlot.hidden = mobile.matches
    if (mobile.matches) {
      detailSlot.replaceChildren()
      sheetContent.replaceChildren(sheetFeedback.node, detail)
    } else {
      if (sheet.element.open) sheet.close()
      sheetContent.replaceChildren()
      detailSlot.replaceChildren(detail)
    }
  }
  sheet.element.addEventListener('close', () => {
    sheetFeedback.show('')
    if (mobile.matches) listSlot.querySelector('.line-name-button[aria-pressed="true"] + small ~ .line-open, .line-list .panel-heading button')?.focus()
  }, { signal })
  mobile.addEventListener('change', render, { signal })
  render()

  return {
    element: root,
    hasUnsaved: () => dirty || orderChanged(),
    isBusy: () => busy,
    discard: () => { dirty = false; void reload() },
    reload,
    close: () => { if (sheet.element.open) sheet.close() },
    save,
  }
}

/*
 * [코드 리뷰]
 * - 기능: 목록은 순서만, 상세는 내용만 저장한다. 두 저장은 서로 섞이지 않는다.
 * - 데이터 흐름: 입력 → draft(복사본) → [저장] → store.saveLine → 목록 다시 그리기.
 * [초보자 핵심 개념]
 * 1) dirty 표시: 고친 뒤 저장하지 않았는지 기억해 실수로 잃는 것을 막는다.
 * 2) 다시 그리기: 상태를 바꾼 뒤 render() 하나로 화면을 맞춘다.
 */
