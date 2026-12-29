/**
 * @fileName dialogs.js
 * @description 프로그램 관리 팝업: ⑦-1 API 찾기(+직접 입력), 확인창(권한 회수·유형 변경), ⑨ 도움말. 사유 입력 팝업은 menu-tree/dialogs.js 의 openReasonDialog 를 같이 쓴다.
 * @see 화면설계서 AMM_PROG_MGT 3) 팝업 화면
 * @dependencies common/dom.js, components/form/form-field.js
 * @history 2026.12.25 prog-mgt-screen.js 에서 팝업을 분리, API 찾기를 설계서 형식으로 변경
 */
import { element } from '../../../common/dom.js'
import { ACTIONS, METHODS, label, options } from './constants.js'
import { selectControl } from '../../../components/form/form-field.js'

/** API 명세 목록(미리보기용). 서버 연동 시 tb_dev_api_spec / OpenAPI 조회 결과로 바꾼다. [확인 필요] */
const API_CATALOG = Object.freeze([
  { name: '역할 복사', method: 'POST', path: '/api/amm/roles/*/copy', action: 'CREATE' },
  { name: '권한 매트릭스', method: 'GET', path: '/api/amm/roles/*/matrix', action: 'READ' },
  { name: '역할코드 확인', method: 'GET', path: '/api/amm/roles/check', action: 'READ' },
  { name: '내 역할 조회', method: 'GET', path: '/api/amm/roles/my', action: 'READ' },
  { name: '프로그램 목록 조회', method: 'GET', path: '/api/amm/programs', action: 'READ' },
])
const MAX_PATH = 300

const cancelRow = (modal, ...extra) => {
  const cancel = element('button', { className: 'button button-secondary', text: '취소', attrs: { type: 'button' } })
  cancel.addEventListener('click', () => modal.close())
  return element('div', { className: 'modal-actions' }, [cancel, ...extra])
}

/** 확인 / 취소 두 버튼만 있는 확인창 */
export function openConfirmDialog(modal, { title, lines, confirmText, onConfirm, danger = false }) {
  const ok = element('button', { className: `button${danger ? ' button-danger' : ''}`, text: confirmText, attrs: { type: 'button' } })
  ok.addEventListener('click', () => { modal.close(); onConfirm() })
  modal.open(title, element('div', { className: 'menu-dialog' }, [...lines.map((text) => element('p', { text })), cancelRow(modal, ok)]))
  ok.focus()
}

/**
 * ⑦-1 API 찾기: 목록에서 고르거나 직접 입력해 호출 API 행으로 돌려준다.
 * @param {Object} args - allRows(전체 프로그램: 쓰는 프로그램 계산용), draft(현재 프로그램), onAdd(추가할 행 배열)
 */
export function openApiFinder(modal, { allRows, draft, onAdd }) {
  const owner = (item) => allRows.find((row) => (row.mappings || []).some((m) => m.method === item.method && m.path === item.path))
  const mine = (item) => (draft.mappings || []).some((m) => !m.removed && m.method === item.method && m.path === item.path)
  const statusOf = (item) => (mine(item) ? '이미 추가됨' : owner(item) && owner(item).code !== draft.code ? '다른 곳에서 사용' : '추가 가능')

  const method = selectControl('prog-finder-method', [{ value: '', label: '전체' }, ...METHODS.map((value) => ({ value, label: value }))])
  const keyword = element('input', { className: 'form-control', attrs: { type: 'search', maxlength: '100', placeholder: '/api/amm/roles', 'aria-label': 'API 경로' } })
  const onlyFree = element('input', { attrs: { type: 'checkbox' } })
  const body = element('tbody')
  const summary = element('span', { className: 'muted', text: '선택 0건' })
  const picked = new Set()

  const draw = () => {
    const word = keyword.value.trim().toLowerCase()
    const rows = API_CATALOG.filter((item) => (!method.value || item.method === method.value) && (!word || item.path.toLowerCase().includes(word)) && (!onlyFree.checked || statusOf(item) === '추가 가능'))
    body.replaceChildren(...rows.map((item) => {
      const status = statusOf(item)
      const box = element('input', { attrs: { type: 'checkbox', 'aria-label': `${item.path} 선택`, ...(status === '추가 가능' ? {} : { disabled: '' }) } })
      box.checked = picked.has(item)
      box.addEventListener('change', () => { if (box.checked) picked.add(item); else picked.delete(item); summary.textContent = `선택 ${picked.size}건` })
      const user = owner(item)
      return element('tr', {}, [element('td', {}, [box]), element('td', { text: item.name }), element('td', { text: item.method }), element('td', { text: item.path }), element('td', { text: user?.name || '-' }), element('td', { text: status })])
    }))
    if (!rows.length) body.append(element('tr', {}, [element('td', { text: '조건에 맞는 API가 없습니다.', attrs: { colspan: '6' } })]))
  }
  ;[method, keyword].forEach((control) => control.addEventListener('input', draw))
  onlyFree.addEventListener('change', draw)
  draw()

  // 목록에 없으면 직접 입력
  const directMethod = selectControl('prog-direct-method', options(METHODS.map((v) => [v, v])))
  const directPath = element('input', { className: 'form-control', attrs: { type: 'text', maxlength: String(MAX_PATH), placeholder: '/api/amm/roles/*/users', 'aria-label': '직접 입력 경로' } })
  const directAction = selectControl('prog-direct-action', options(ACTIONS.filter(([key]) => draft.type !== 'SCR' || draft.buttons.includes(key)).map(([k, n]) => [k, n])))
  const directMessage = element('small', { className: 'muted', attrs: { role: 'status' } })
  const check = element('button', { className: 'button button-secondary', text: '중복확인', attrs: { type: 'button' } })
  check.addEventListener('click', () => {
    const item = { method: directMethod.value, path: directPath.value.trim() }
    if (!/^\/api\/\S+$/.test(item.path)) { directMessage.textContent = '경로는 /api/ 로 시작해야 합니다.'; return }
    directMessage.textContent = mine(item) ? '이미 이 프로그램에 추가되어 있습니다.' : owner(item) ? `이미 ${owner(item).name}에서 쓰는 경로입니다.` : '쓸 수 있는 경로입니다.'
  })

  const add = element('button', { className: 'button', text: '추가', attrs: { type: 'button' } })
  add.addEventListener('click', () => {
    const rows = [...picked].map((item) => ({ name: item.name, method: item.method, path: item.path, action: draft.type === 'SCR' && !draft.buttons.includes(item.action) ? draft.buttons[0] || 'READ' : item.action, audit: item.method !== 'GET', useYn: 'Y', orig: null }))
    const typed = directPath.value.trim()
    if (typed) {
      if (!/^\/api\/\S+$/.test(typed)) { directMessage.textContent = '경로는 /api/ 로 시작해야 합니다.'; return }
      rows.push({ name: '', method: directMethod.value, path: typed, action: directAction.value, audit: directMethod.value !== 'GET', useYn: 'Y', orig: null })
    }
    if (!rows.length) { directMessage.textContent = '추가할 API를 고르거나 경로를 입력해 주세요.'; return }
    modal.close()
    onAdd(rows)
  })

  modal.open('API 찾기', element('div', { className: 'menu-dialog' }, [
    element('div', { className: 'toolbar-group' }, [element('label', {}, ['방식 ', method]), keyword, element('label', {}, [onlyFree, ' 추가 가능한 API만'])]),
    element('div', { className: 'table-scroll' }, [element('table', { className: 'data-table' }, [
      element('thead', {}, [element('tr', {}, ['선택', 'API 이름', '방식', 'API 경로', '쓰는 프로그램', '상태'].map((text) => element('th', { text, attrs: { scope: 'col' } })))]),
      body,
    ])]),
    element('p', { className: 'muted', text: '* 다른 프로그램이 쓰는 API는 고를 수 없습니다. 함께 쓰려면 유형을 API로 골라 따로 등록해 주세요. (목록 출처: API 명세 [확인 필요])' }),
    element('h4', { text: '목록에 없으면 직접 입력' }),
    element('div', { className: 'toolbar-group' }, [element('label', {}, ['방식 ', directMethod]), directPath, element('label', {}, ['필요 권한 ', directAction]), check, directMessage]),
    element('div', { className: 'modal-actions' }, [summary, cancelRow(modal, add)]),
  ]))
}

/** ⑨ 도움말 */
export function openHelp(modal) {
  const close = element('button', { className: 'button', text: '닫기', attrs: { type: 'button' } })
  close.addEventListener('click', () => modal.close())
  modal.open('도움말 프로그램 관리 (AMM_PROG_MGT)', element('div', { className: 'menu-dialog' }, [
    element('h3', { text: '1. 화면설명' }),
    element('p', { text: '화면, API, 배치 프로그램을 등록하고, 화면이 쓰는 지원 버튼과 호출 API를 정합니다.' }),
    element('p', { text: '여기서 정한 지원 버튼과 필요 권한이 메뉴 권한 설정과 서버 API 차단의 기준이 됩니다.' }),
    element('h3', { text: '2. 사용법 (따라하기)' }),
    element('ol', {}, [
      '위쪽 조건을 고르고 [조회]를 누릅니다.', '왼쪽 목록에서 프로그램을 누르면 오른쪽에 기본정보가 열립니다.',
      '화면 유형은 실제 화면에 있는 버튼만 체크합니다.', '[2 호출 API] 탭에서 [API 찾기]로 부르는 API와 필요 권한을 넣습니다.', '아래 【저장】을 누르면 두 탭의 변경이 한 번에 저장됩니다.',
    ].map((text) => element('li', { text }))),
    element('h3', { text: '3. 용어설명' }),
    element('p', { text: `지원 버튼: ${ACTIONS.map(([key]) => label(ACTIONS, key)).join(', ')}  (엑셀 다운로드·민감정보 보기는 고위험)` }),
    element('p', { text: '경로 패턴: * 는 한 단계, ** 는 여러 단계를 뜻합니다.' }),
    element('div', { className: 'modal-actions' }, [close]),
  ]))
}
