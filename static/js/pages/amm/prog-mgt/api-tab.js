/**
 * @fileName api-tab.js
 * @description [2 호출 API] 탭: 이 프로그램이 부르는 서버 API 표. 행 추가/수정/삭제 예정을 '변경' 열에 글자로 보여 주고 [저장] 때 한 번에 반영한다.
 * @see 화면설계서 AMM_PROG_MGT ⑤ 호출 API
 * @dependencies prog-mgt/changes.js, prog-mgt/constants.js, common/dom.js
 * @history 2026.12.25 prog-mgt-screen.js 에서 탭별로 분리, 삭제 예정·되돌리기 추가
 */
import { element } from '../../../common/dom.js'
import { ACTIONS, METHODS, label } from './constants.js'
import { apiRowState } from './changes.js'

const cell = (children, className = '') => element('td', { className }, Array.isArray(children) ? children : [children])
const head = (text) => element('th', { text, attrs: { scope: 'col' } })

/**
 * @name renderApiTab
 * @param {Object} args - draft, onChange(값만 바뀜), onRerender(행 수·상태가 바뀜), onFindApi(API 찾기 팝업 열기)
 * @returns {HTMLElement} 탭 내용
 */
export function renderApiTab({ draft, onChange, onRerender, onFindApi }) {
  const items = draft.mappings
  const isScreen = draft.type === 'SCR'
  const liveCount = items.filter((item) => !item.removed).length
  const selectedCount = () => items.filter((item) => item.selected).length

  const deleteButton = element('button', { className: 'button button-secondary', text: '선택 삭제', attrs: { type: 'button', disabled: '' } })
  const selectedText = element('span', { className: 'muted', text: '선택 0건' })
  const refreshSelection = () => {
    selectedText.textContent = `선택 ${selectedCount()}건`
    deleteButton.disabled = selectedCount() === 0
  }
  deleteButton.addEventListener('click', () => {
    // 저장된 행은 취소선(삭제 예정)으로 남기고, 아직 저장 전인 새 행은 바로 뺀다.
    const keep = []
    items.forEach((item) => {
      if (!item.selected) { keep.push(item); return }
      item.selected = false
      if (item.orig) { item.removed = true; keep.push(item) }
    })
    draft.mappings = keep
    onRerender()
  })

  const addButton = element('button', { className: 'button button-secondary', text: '직접 추가', attrs: { type: 'button' } })
  addButton.addEventListener('click', () => {
    items.push({ name: '', method: 'GET', path: '', action: draft.buttons[0] || 'READ', audit: false, useYn: 'Y', orig: null })
    onRerender(`prog-api-path-${items.length - 1}`)
  })
  const findButton = element('button', { className: 'button button-secondary', text: 'API 찾기', attrs: { type: 'button' } })
  findButton.addEventListener('click', onFindApi)

  const body = element('tbody')
  items.forEach((item, index) => {
    const state = apiRowState(item)
    const lock = Boolean(item.removed)
    const pick = element('input', { attrs: { type: 'checkbox', 'aria-label': `${item.name || item.path || '새 API'} 선택`, ...(lock ? { disabled: '' } : {}) } })
    pick.checked = Boolean(item.selected)
    pick.addEventListener('change', () => { item.selected = pick.checked; refreshSelection() })

    const text = (key, id, max, aria) => {
      const input = element('input', { className: 'form-control', attrs: { type: 'text', maxlength: String(max), 'aria-label': aria, id, ...(lock ? { disabled: '' } : {}) } })
      input.value = item[key] || ''
      input.addEventListener('input', () => { item[key] = input.value; onChange() })
      return input
    }
    const method = element('select', { className: 'form-control', attrs: { 'aria-label': 'API 방식', ...(lock ? { disabled: '' } : {}) } }, METHODS.map((value) => element('option', { text: value, attrs: { value } })))
    method.value = item.method
    method.addEventListener('change', () => { item.method = method.value; onChange() })

    // 필요 권한: 기본정보에서 체크한 버튼만 고를 수 있다(화면 유형만. API 공용은 전체).
    const action = element('select', { className: 'form-control', attrs: { 'aria-label': '필요 권한', ...(lock ? { disabled: '' } : {}) } }, ACTIONS.map(([value, name]) => {
      const blocked = isScreen && !draft.buttons.includes(value)
      return element('option', { text: blocked ? `${name} (기본정보에서 체크 필요)` : name, attrs: { value, ...(blocked ? { disabled: '' } : {}) } })
    }))
    action.value = item.action
    action.addEventListener('change', () => { item.action = action.value; onChange() })

    const check = (key, aria) => {
      const input = element('input', { attrs: { type: 'checkbox', 'aria-label': aria, ...(lock ? { disabled: '' } : {}) } })
      input.checked = key === 'useYn' ? item.useYn !== 'N' : Boolean(item[key])
      input.addEventListener('change', () => { item[key] = key === 'useYn' ? (input.checked ? 'Y' : 'N') : input.checked; onChange() })
      return input
    }
    const stateCell = [element('span', { text: state })]
    if (item.removed) {
      const undo = element('button', { className: 'button button-secondary', text: '되돌리기', attrs: { type: 'button' } })
      undo.addEventListener('click', () => { item.removed = false; onRerender() })
      stateCell.push(undo)
    }
    body.append(element('tr', { className: item.removed ? 'prog-api-removed' : '' }, [
      cell(pick), cell(text('name', `prog-api-name-${index}`, 100, 'API 이름')), cell(method), cell(text('path', `prog-api-path-${index}`, 300, 'API 경로')),
      cell(action), cell(check('audit', '성공하면 감사 기록 남김')), cell(check('useYn', '사용')), cell(stateCell, 'prog-api-state'),
    ]))
  })
  if (!items.length) body.append(element('tr', {}, [element('td', { text: '등록된 호출 API가 없습니다. [API 찾기]로 추가해 주세요.', attrs: { colspan: '8' } })]))

  refreshSelection()
  return element('div', { className: 'prog-tab-body' }, [
    element('div', { className: 'role-mgt-section-head' }, [
      element('h3', { text: `호출 API 총 ${liveCount}건 (이 화면이 부르는 서버 기능)` }),
      element('div', { className: 'toolbar-group' }, [selectedText, deleteButton, findButton, addButton]),
    ]),
    element('div', { className: 'table-scroll' }, [element('table', { className: 'data-table prog-api-table' }, [
      element('caption', { className: 'sr-only', text: '호출 API 목록' }),
      element('thead', {}, [element('tr', {}, ['선택', 'API 이름', '방식', 'API 경로', '필요 권한', '기록', '사용', '변경'].map(head))]),
      body,
    ])]),
    element('p', { className: 'muted', text: `* 기록: 이 API가 성공하면 감사 기록을 자동으로 남깁니다.  * 경로의 * 는 한 단계, ** 는 여러 단계입니다.  * ${label(ACTIONS, 'READ')} 외 권한이 필요하면 [1 기본정보] 탭에서 먼저 체크합니다.` }),
    element('p', { className: 'muted', text: '* 삭제 예정 행은 【저장】 전까지 [되돌리기]로 살릴 수 있습니다.' }),
    element('div', { className: 'prog-api-errors field-error', attrs: { 'data-error-for': 'api-summary', role: 'alert' } }),
  ])
}
