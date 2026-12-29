/**
 * @fileName dialogs.js
 * @description 결재선·대결 관리의 팝업: 확인창, 결재선 편집(⑨-1), 대결자 찾기(⑨-2).
 * @see ../line-mgt-screen.js
 * @중요기능 초성 검색, 결재/합의/참조 추가와 순서 변경, 선택 불가 사유 표시
 * @연계API portal/directory, departments/tree
 * @history 2026.12.28 신규 작성
 * @history 2026.12.28 설계서 ⑨-1 조직도 펼치기·인원 표시, ⑨-2 라디오 선택·부서 필터·최근 선택
 */
import { element } from '../../../common/dom.js'
import { actionButton } from '../../../components/form/button.js'
import { formInput, inputControl, selectControl } from '../../../components/form/form-field.js'
import { badge, dataGrid, pager as renderPager } from '../../../components/kit/screen-kit.js'
import { LIMITS, approversOf } from '../../../features/approval-lines/approval-line-service.js'
import { toChoseong } from '../../amm/menu-tree/dialogs.js'

/** 이름·부서·직책에 검색어가 있는지 확인한다. 'ㅈㅎㄴ' 처럼 초성만 입력해도 찾는다. */
function matches(person, keyword) {
  const text = `${person.name} ${person.dept} ${person.position}`
  return !keyword || text.includes(keyword) || (/^[ㄱ-ㅎ]+$/.test(keyword) && toChoseong(person.name).includes(keyword))
}

/** 검색어를 입력할 때마다 onSearch 를 부르는 입력칸. 한글 조합 중에도 초성 검색이 되도록 input 이벤트를 쓴다. */
function searchInput(id, value, onSearch, signal) {
  const input = formInput('search', { id, value, label: '검색', attrs: { maxlength: '30', autocomplete: 'off', placeholder: '이름, 부서, 초성(ㅂㅁㅈ)' } })
  input.addEventListener('input', () => onSearch(input.value.trim()), { signal })
  return element('div', { className: 'line-search' }, [element('label', { text: '검색', attrs: { for: id } }), input])
}

/** 검색 조건이 바뀌거나 팝업을 닫으면 늦게 도착한 결과를 버린다. */
function directoryResults(modal, signal, searchPeople, render) {
  const pager = element('div')
  const status = element('p', { className: 'muted', attrs: { role: 'status' } })
  let generation = 0
  let timer
  function load(keyword, deptId, page = 1, delay = 0) {
    const current = ++generation
    clearTimeout(timer)
    timer = setTimeout(async () => {
      if (signal.aborted || !pager.isConnected || !modal.element.open) return
      pager.replaceChildren()
      status.textContent = '검색 중입니다…'
      try {
        const data = await searchPeople(keyword, page, deptId)
        if (current !== generation || signal.aborted || !pager.isConnected || !modal.element.open) return
        status.textContent = `총 ${data.totalCount}건`
        render(data.content)
        if (data.totalPages > 1) pager.replaceChildren(renderPager(data, (next) => load(keyword, deptId, next), signal))
      } catch (error) {
        if (current === generation && !signal.aborted && pager.isConnected) status.textContent = error.message
      }
    }, delay)
  }
  return { pager, status, load }
}

/**
 * 확인창. 되돌리기 어려운 작업 전에 내용을 보여 주고, 처음 초점은 [취소]에 둔다.
 * @param {Object} options - { title, texts(문장 배열), okText, danger, onOk }
 */
export function openConfirm(modal, signal, { title, texts, okText, danger = false, onOk }) {
  const cancel = actionButton('취소', () => modal.close(), { signal, className: 'button button-secondary' })
  const ok = actionButton(okText, () => { modal.close(); onOk() }, { signal, className: danger ? 'button button-danger' : 'button' })
  modal.open(title, element('div', { className: 'line-dialog' }, [
    ...texts.map((text) => element('p', { text })),
    element('div', { className: 'modal-actions' }, [cancel, ok]),
  ]))
  cancel.focus()
}

/**
 * ⑨-1 결재선 편집. 원본을 건드리지 않고 복사본을 고친 뒤 [이대로 적용]에서만 돌려준다.
 * @param {Object} options - { line, people, me, keyword, onApply(members) }
 */
export function openLineEditor(modal, signal, { line, people, person, me, keyword = '', searchPeople, departments, recent = [], remember, onApply }) {
  const members = line.members.map((member) => ({ ...member }))
  const nameOf = (id) => person?.(id) ?? people.find((person) => person.id === id)
  const results = element('div')
  const picked = element('div')
  const counter = element('p', { className: 'muted', attrs: { 'aria-live': 'polite' } })
  const tree = element('div')
  const message = element('p', { className: 'line-error', attrs: { role: 'alert' } })
  let query = keyword
  let candidates = people
  let deptId = ''
  const directory = searchPeople && directoryResults(modal, signal, searchPeople, (rows) => { candidates = rows; render() })

  /** 결재·합의·참조로 한 명 추가한다. 인원 상한을 넘으면 안내만 한다. */
  const add = (personId, type) => {
    const references = members.length - approversOf({ members }).length
    if (type === '참조' ? references >= LIMITS.references : approversOf({ members }).length >= LIMITS.approvers) {
      message.textContent = type === '참조' ? `참조는 ${LIMITS.references}명까지입니다.` : `결재·합의는 ${LIMITS.approvers}단계까지입니다.`
      return
    }
    members.push({ personId, type })
    remember?.(personId)
    render()
  }
  const move = (index, step) => {
    const [row] = members.splice(index, 1)
    members.splice(index + step, 0, row)
    render()
  }
  const small = (text, run, label, disabled = false) => actionButton(text, run, { signal, className: 'text-button', attrs: { 'aria-label': label, ...(disabled ? { disabled: '' } : {}) } })

  /** 본부 > 부서 > 사람 순서의 조직도. 검색어 없이도 골라 넣을 수 있다. */
  function renderTree(candidates) {
    const groups = (list, key) => [...new Set(list.map((person) => person[key]))].map((name) => [name, list.filter((person) => person[key] === name)])
    tree.replaceChildren(...groups(candidates, 'division').map(([division, inDivision]) => element('details', {}, [
      element('summary', { text: division }),
      ...groups(inDivision, 'dept').map(([dept, inDept]) => element('div', { className: 'line-tree-dept' }, [
        element('strong', { text: dept }),
        ...inDept.map((person) => (person.status !== '재직'
          ? element('span', { className: 'muted', text: `${person.name} ${person.position} (${person.status})` })
          : small(`${person.name} ${person.position}`, () => add(person.id, '결재'), `조직도에서 ${person.name} 결재로 추가`))),
      ])),
    ])))
  }

  function render() {
    message.textContent = ''
    const approverCount = approversOf({ members }).length
    counter.textContent = `결재/합의 ${approverCount} / ${LIMITS.approvers}, 참조 ${members.length - approverCount} / ${LIMITS.references}`
    if (!directory) renderTree(people.filter((person) => person.id !== me.id && !members.some((member) => member.personId === person.id)))
    // 본인·이미 넣은 사람은 결과에서 뺀다. 휴직·퇴직자는 이유를 보여 주고 추가 버튼을 두지 않는다.
    const found = candidates.filter((person) => person.id !== me.id && !members.some((member) => member.personId === person.id) && (directory || matches(person, query)))
    results.replaceChildren(dataGrid([
      { title: '이름', render: (person) => `${person.name} ${person.position}` },
      { title: '부서', render: (person) => person.dept },
      { title: '추가', render: (person) => (person.status !== '재직'
        ? badge(`선택 불가: ${person.status}`, 'is-muted')
        : element('span', { className: 'line-row-actions' }, ['결재', '합의', '참조'].map((type) => small(type, () => add(person.id, type), `${person.name} ${type}로 추가`)))) },
    ], found, { caption: '임직원 검색 결과', emptyText: '검색 결과가 없습니다.' }))
    picked.replaceChildren(dataGrid([
      { title: '순번', render: (row) => String(members.indexOf(row) + 1) },
      { title: '구분', render: (row) => row.type },
      { title: '결재자 (부서)', render: (row) => `${nameOf(row.personId).name} (${nameOf(row.personId).dept})` },
      { title: '직책', render: (row) => nameOf(row.personId).position },
      { title: '순서', render: (row) => {
        const index = members.indexOf(row)
        const name = nameOf(row.personId).name
        return element('span', { className: 'line-row-actions' }, [
          small('위', () => move(index, -1), `${name} 위로`, index === 0),
          small('아래', () => move(index, 1), `${name} 아래로`, index === members.length - 1),
          small('빼기', () => { members.splice(index, 1); render() }, `${name} 빼기`),
        ])
      } },
    ], members, { caption: '선택한 결재선', emptyText: '위에서 결재할 사람을 추가해 주세요.' }))
  }

  modal.open(`결재선 편집${line.name ? `: ${line.name}` : ''}`, element('div', { className: 'line-dialog' }, [
    searchInput('line-editor-keyword', query, (value) => { query = value; if (directory) directory.load(query, deptId, 1, 300); else render() }, signal),
    element('details', { className: 'line-tree' }, [element('summary', { text: '조직도 펼치기' }), tree]),
    ...(recent.length ? [element('div', { className: 'line-row-actions' }, [
      element('span', { className: 'muted', text: '최근 선택:' }),
      ...recent.map((user) => small(user.name, () => {
        if (members.some((member) => member.personId === user.id)) return
        add(user.id, '결재')
      }, `${user.name} 결재로 추가 (최근 선택)`, user.status !== '재직')),
    ])] : []),
    results,
    ...(directory ? [directory.status, directory.pager] : []),
    picked,
    counter,
    message,
    element('p', { className: 'muted', text: '기안자(본인)는 기안할 때 자동으로 맨 앞에 들어갑니다.' }),
    element('div', { className: 'modal-actions' }, [
      actionButton('취소', () => modal.close(), { signal, className: 'button button-secondary' }),
      actionButton('이대로 적용', () => { modal.close(); onApply(members) }, { signal, className: 'button' }),
    ]),
  ]))
  if (directory) {
    const branch = (nodes) => element('ul', {}, nodes.map((node) => element('li', {}, [
      small(node.deptNm, () => { deptId = node.deptId; directory.load(query, deptId) }, `${node.deptNm} 임직원 검색`),
      ...(node.children?.length ? [branch(node.children)] : []),
    ])))
    if (departments?.length) tree.replaceChildren(small('전체 부서', () => { deptId = ''; directory.load(query, deptId) }, '전체 부서 검색'), branch(departments))
    else tree.replaceChildren(element('p', { className: 'muted', text: '표시할 조직도가 없습니다.' }))
    directory.load(query, deptId)
  }
  render()
}

/** ⑨-2 대결자 찾기. 라디오로 고르고 [선택]을 누르면 onPick(person) 을 부른다. */
export function openPersonPicker(modal, signal, { people, me, recent, searchPeople, departments, onPick }) {
  let candidates = people.filter((person) => person.id !== me.id)
  const results = element('div')
  const total = element('p', { className: 'muted', attrs: { 'aria-live': 'polite' } })
  let keyword = ''
  let chosen = null
  const ok = actionButton('선택', () => { modal.close(); onPick(chosen) }, { signal, className: 'button' })
  ok.disabled = true
  const pick = (person) => { chosen = person; ok.disabled = false }
  const flatten = (nodes) => nodes.flatMap((node) => [{ value: String(node.deptId), label: node.deptNm }, ...flatten(node.children ?? [])])
  const depts = selectControl('proxy-dept', [{ value: '', label: '전체' }, ...(searchPeople
    ? flatten(departments ?? [])
    : [...new Set(candidates.map((person) => person.dept))].map((value) => ({ value, label: value })))])
  const directory = searchPeople && directoryResults(modal, signal, searchPeople, (rows) => { candidates = rows; render() })

  /** 선택할 수 없는 사람은 라디오를 끄고 이유를 글자로 적는다. */
  const note = (person) => {
    if (person.status !== '재직') return `선택 불가: ${person.status}`
    if (person.division && me.division && person.division !== me.division) return '다른 본부'
    return person.dept && person.dept === me.dept ? '같은 팀' : ''
  }
  const render = () => {
    const found = directory ? candidates : candidates.filter((person) => (!depts.value || person.dept === depts.value) && matches(person, keyword))
    total.textContent = `총 ${found.length}건`
    results.replaceChildren(dataGrid([
      { title: '선택', render: (person) => {
        const radio = inputControl('radio', { label: `${person.name} 선택`, attrs: { name: 'proxy-user-choice' } })
        radio.disabled = person.status !== '재직'
        radio.checked = chosen?.id === person.id
        radio.addEventListener('change', () => pick(person), { signal })
        return radio
      } },
      { title: '이름', render: (person) => person.name },
      { title: '부서', render: (person) => [person.division, person.dept].filter(Boolean).join(' / ') || '-' },
      { title: '직책', render: (person) => person.position },
      { title: '내선', render: (person) => person.ext },
      { title: '비고', render: note },
    ], found, { caption: '대결자 검색 결과', emptyText: '검색 결과가 없습니다.' }))
  }
  const search = (delay = 0) => {
    chosen = null
    ok.disabled = true
    if (directory) { candidates = []; render(); directory.load(keyword, depts.value, 1, delay) }
    else render()
  }
  depts.addEventListener('change', () => search(), { signal })
  modal.open('대결자 찾기', element('div', { className: 'line-dialog' }, [
    searchInput('proxy-keyword', '', (value) => { keyword = value; search(300) }, signal),
    element('div', { className: 'line-search' }, [element('label', { text: '부서', attrs: { for: 'proxy-dept' } }), depts]),
    recent.length ? element('div', { className: 'line-row-actions' }, [element('span', { className: 'muted', text: '최근 선택:' }),
      ...recent.map((person) => actionButton(`${person.name} ${person.position}`, () => { modal.close(); onPick(person) }, { signal, className: 'text-button' }))]) : null,
    results,
    ...(directory ? [directory.status, directory.pager] : [total]),
    element('p', { className: 'muted', text: '재직 중인 임직원만 고를 수 있습니다.' }),
    element('div', { className: 'modal-actions' }, [actionButton('취소', () => modal.close(), { signal, className: 'button button-secondary' }), ok]),
  ].filter(Boolean)))
  search()
}

/*
 * [코드 리뷰]
 * - 기능: 팝업 3종. 화면 상태를 직접 바꾸지 않고 콜백으로 결과만 돌려준다.
 * [초보자 핵심 개념]
 * 1) 콜백: 팝업은 "무엇을 골랐는지"만 알려 주고, 저장은 부른 쪽이 한다.
 * 2) 복사본 편집: [취소]를 누르면 원래 결재선이 그대로 남는다.
 */
