/**
 * @fileName order-dialog.js
 * @description 직급직무 기준 [순서 변경] 창. 위/아래 버튼으로 순서를 바꾸고, [순서 저장]을 눌러야 반영한다.
 * @see 화면설계서 UOM_POS_MGT ⑦ 순서 변경
 * @dependencies common/dom.js, components/form/button.js
 * @history 2026.12.25 pos-mgt-screen.js 에서 분리해 신규 작성
 */
import { element } from '../../../common/dom.js'
import { actionButton } from '../../../components/form/button.js'

/**
 * 순서 변경 창을 연다.
 * @param {Object} options
 * @param {Object} options.modal - createModal() 결과
 * @param {AbortSignal} options.signal - 화면이 닫힐 때 이벤트를 함께 해제하기 위한 신호
 * @param {string} options.typeLabel - '직급' 같은 유형 이름
 * @param {Array<{id:number,name:string}>} options.rows - 현재 순서대로 정렬된 항목
 * @param {Function} options.onSave - 저장 버튼 눌렀을 때 새 순서 배열(id 목록)로 호출. Promise 반환
 */
export function openOrderDialog({ modal, signal, typeLabel, rows, onSave }) {
  const original = rows.map((row) => row.id)
  const current = rows.map((row) => ({ id: row.id, name: row.name }))

  const changedCount = element('span', { className: 'muted', attrs: { role: 'status' } })
  const list = element('ol', { className: 'position-order-list' })
  const saveButton = actionButton('순서 저장', save, { signal, className: 'button' })

  // 위치가 원래와 다른 항목 수
  const countChanged = () => current.filter((item, index) => item.id !== original[index]).length

  function move(index, direction) {
    const target = index + direction
    if (target < 0 || target >= current.length) return
    ;[current[index], current[target]] = [current[target], current[index]]
    draw()
  }

  function draw() {
    list.replaceChildren(...current.map((item, index) => {
      const changed = item.id !== original[index]
      return element('li', { className: 'position-order-item' }, [
        element('span', { className: 'position-order-no', text: String(index + 1) }),
        element('span', { className: 'position-order-name', text: item.name }),
        actionButton('위', () => move(index, -1), { signal, className: 'button button-secondary', attrs: { 'aria-label': `${item.name} 위로`, ...(index === 0 ? { disabled: '' } : {}) } }),
        actionButton('아래', () => move(index, 1), { signal, className: 'button button-secondary', attrs: { 'aria-label': `${item.name} 아래로`, ...(index === current.length - 1 ? { disabled: '' } : {}) } }),
        element('span', { className: 'muted', text: changed ? '바뀜' : '' }),
      ])
    }))
    const count = countChanged()
    changedCount.textContent = `바꾼 항목 ${count}건`
    saveButton.disabled = count === 0
  }

  async function save() {
    saveButton.disabled = true
    await onSave(current.map((item) => item.id))
  }

  draw()
  modal.open(`${typeLabel} 순서 변경`, element('div', { className: 'modal-form' }, [
    changedCount,
    element('p', { className: 'muted', text: `위에 있을수록 높은 ${typeLabel}입니다. 저장하기 전에는 다른 화면에 반영되지 않습니다.` }),
    list,
    element('div', { className: 'modal-actions' }, [
      actionButton('취소', () => modal.close(), { signal, className: 'button button-secondary' }),
      saveButton,
    ]),
  ]))
}
