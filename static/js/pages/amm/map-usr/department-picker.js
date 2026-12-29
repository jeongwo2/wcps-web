/**
 * @fileName department-picker.js
 * @description 소속 부서 선택 창(부서 트리 검색). 사용자별 권한 화면의 [찾기] 버튼에서 연다.
 * @history 2026.12.25 map-usr-exception-screen.js 에서 분리
 */
import { element } from '../../../common/dom.js'
import { formInput } from '../../../components/form/form-field.js'

/**
 * @param {Object} deps - organization(부서 API), departmentModal(createModal 결과), button(공통 버튼 생성 함수), signal, onPick(부서명 전달)
 * @returns {Function} openDepartmentPicker(inputElement)
 */
export function createDepartmentPicker({ organization, departmentModal, button, signal, onPick }) {
return function openDepartmentPicker(dept) {
  const search = formInput('search', { id: 'exc-department-search', attrs: { maxlength: '50', placeholder: '부서명 또는 부서코드', 'aria-label': '부서 검색어' } })
  const tree = element('div', { className: 'user-workspace__department-tree', attrs: { 'aria-label': '부서 트리' } })
  const status = element('p', { className: 'muted', attrs: { role: 'status' } })
  const selectAll = button('전사 전체', () => {
    dept.value = '전사 전체'
    dept.dataset.deptId = ''
    onPick('')
    departmentModal.close()
  }, 'button button-secondary user-workspace__department-all')
  const content = element('div', { className: 'user-workspace__department-picker' }, [
    element('form', { className: 'user-workspace__department-search' }, [search, element('button', { className: 'button', text: '검색', attrs: { type: 'submit' } })]),
    selectAll,
    status,
    tree,
  ])
  departmentModal.element.classList.add('user-workspace__department-modal')
  departmentModal.element.dataset.screenId = 'AMM_MAP_USR'
  departmentModal.open('소속 부서 선택', content)
  search.focus()

  async function load(keyword = '') {
    status.textContent = '부서 트리를 조회하고 있습니다.'
    tree.replaceChildren()
    try {
      const nodes = await organization.getTree(keyword)
      status.textContent = '부서를 선택하면 선택 부서와 하위 부서를 함께 조회합니다.'
      const renderNodes = (items, level = 0) => items.map((node) => {
        const row = element('div', { className: 'user-workspace__department-node' }, [])
        row.style.setProperty('--department-level', String(level))
        const choose = button(`${node.deptNm} (${node.deptCode || '-'})`, () => {
          dept.value = node.deptNm
          dept.dataset.deptId = String(node.deptId)
          onPick(node.deptNm)
          departmentModal.close()
        }, 'text-button text-button-link')
        row.append(choose)
        if (node.children?.length) row.append(...renderNodes(node.children, level + 1))
        return row
      })
      tree.replaceChildren(...(nodes.length ? renderNodes(nodes) : [element('p', { className: 'muted', text: '조회된 부서가 없습니다.' })]))
    } catch (error) {
      status.textContent = error.message
    }
  }
  content.querySelector('form').addEventListener('submit', (event) => {
    event.preventDefault()
    void load(search.value.trim())
  }, { signal })
  void load()
}
}
