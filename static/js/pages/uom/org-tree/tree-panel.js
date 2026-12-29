/**
 * @fileName tree-panel.js
 * @description 왼쪽 "전사 조직 트리" 영역: 엑셀·HR동기화, 최상위/하위부서 추가, 위로/아래로, 빠른검색, 트리 목록, 순서저장.
 * @see 화면설계서 UOM_DEPT_MGT ③
 * @dependencies helpers.js, components/ui/panel.js, components/widgets/download.js
 * @연계API getTree / export / saveOrder / hrAvailability (organization-service.js)
 * @history 2026.12.25 org-tree-screen.js 에서 분리
 */
import { element } from '../../../common/dom.js'
import { panel } from '../../../components/ui/panel.js'
import { downloadBlob } from '../../../components/widgets/download.js'
import { flatten } from './helpers.js'

/**
 * @param {Object} ctx - context.js 가 만든 공유 보따리
 * @returns {Object} element, render(), load(), findSiblingContext(), setInert(), treeSearch, syncButton
 */
export function createTreePanel(ctx) {
  const { state, service, feedback } = ctx
  const treeBox = element('ul', { className: 'organization-tree', attrs: { 'aria-label': '조직 목록' } })
  // [설계서] 트리 빠른검색은 삭제했다(검색은 위 조회조건 한 줄에서만). 기존 코드가 value 만 읽으므로 빈 값 객체를 둔다.
  const treeSearch = { value: '' }
  const countText = element('p')
  const orderStatus = element('span', { className: 'organization-order-status', text: '순서 변경 없음' })

  // ---------- 버튼 ----------
  const excelButton = ctx.button('조직도 엑셀', downloadExcel)
  const syncButton = ctx.button('HR 동기화', () => void ctx.actions.syncHr())
  syncButton.disabled = true
  syncButton.title = '승인된 HR 실행 어댑터 연결이 필요합니다.'
  // [설계서 ③] [+ 부서 추가] : 부서를 선택했으면 그 하위로, 선택이 없으면 최상위로 추가한다.
  const addButton = ctx.button('+ 부서 추가', () => ctx.actions.startCreate(state.selected || null))
  const moveUpButton = ctx.button('⬆ 위로', () => moveSelected(-1), { attrs: { 'aria-label': '위로' } })
  const moveDownButton = ctx.button('⬇ 아래', () => moveSelected(1), { attrs: { 'aria-label': '아래' } })
  const expandAllButton = ctx.button('전체펼침', () => {
    flatten(state.allTree).forEach((node) => state.openIds.add(String(node.deptId)))
    render()
  })
  const collapseAllButton = ctx.button('전체접기', () => {
    state.openIds.clear()
    render()
  })
  const saveOrderButton = ctx.button('순서저장', () => void saveOrders())

  // [순서 변경] 모드: 켜면 [위로][아래로]와 순서저장 줄이 나타난다.
  const orderBar = element('div', { className: 'organization-tree-actions organization-tree-footer', attrs: { hidden: '' } }, [moveUpButton, moveDownButton, orderStatus, saveOrderButton])
  const orderModeButton = ctx.button('순서 변경', () => {
    orderBar.hidden = !orderBar.hidden
    orderModeButton.setAttribute('aria-pressed', String(!orderBar.hidden))
  }, { attrs: { 'aria-pressed': 'false' } })
  // [더보기 v]: 자주 쓰지 않는 작업(전체 펼침/접기, 엑셀, HR 동기화, 삭제)을 모은다.
  const deleteButton = ctx.button('부서 삭제', () => ctx.parts.dialogs.openDeleteConfirm(), { className: 'button button-danger' })
  deleteButton.disabled = true
  const moreMenu = element('details', { className: 'organization-more' }, [
    element('summary', { className: 'button button-secondary', text: '더보기 ▾' }),
    element('div', { className: 'organization-more-menu' }, [expandAllButton, collapseAllButton, excelButton, syncButton, deleteButton]),
  ])

  const treePanel = panel('전사 조직 트리', [
    element('div', { className: 'organization-tree-summary organization-tree-toolbar' }, [addButton, orderModeButton, moreMenu]),
    orderBar,
    element('div', { className: 'organization-tree-scroll' }, [treeBox]),
    element('p', { className: 'muted organization-tree-legend', text: '※ 표시 없음 = 인사연동 부서 · [직접] 직접등록 · [중지] 사용중지' }),
  ], {
    action: countText,
    className: 'panel organization-tree-panel',
  })

  // ---------- 엑셀 / HR 연계 ----------
  async function downloadExcel() {
    try {
      const file = await service.export()
      if (!state.disposed) downloadBlob(file.blob, file.filename)
    } catch (error) {
      if (!state.disposed) feedback.show(error.message, true)
    }
  }

  // HR 동기화 가능 여부는 서버에 물어 버튼을 켜고 끈다.
  void service.hrAvailability().then((ready) => {
    if (state.disposed) return
    syncButton.disabled = !ready
    syncButton.title = ready ? '승인된 HR 동기화 접수' : '승인된 HR 실행 어댑터 연결이 필요합니다.'
  }).catch(() => {
    if (!state.disposed) syncButton.title = 'HR 연결 상태를 확인하지 못했습니다. 연계 시스템 관리에서 확인하세요.'
  })

  // ---------- 트리 데이터 ----------
  /** 서버에서 트리를 받아 그린다. 더 늦게 보낸 요청의 응답만 사용한다(version 번호표). */
  async function load(keyword = '') {
    const version = ++state.treeVersion
    try {
      const data = await service.getTree(keyword)
      if (state.disposed || version !== state.treeVersion) return false
      state.allTree = data
      if (!state.openIds.size) flatten(data).forEach((node) => state.openIds.add(String(node.deptId)))
      render()
      return true
    } catch (error) {
      if (!state.disposed && version === state.treeVersion) feedback.show(error.message, true)
      return false
    }
  }

  // ---------- 트리 그리기 ----------
  /** 조회 조건(원천·사용·부서장)과 빠른검색어로 노드를 걸러 낸다. 자식이 조건에 맞으면 부모는 남긴다. */
  function filterNode(node, filter) {
    const children = (node.children || []).map((child) => filterNode(child, filter)).filter(Boolean)
    const sourceMatches = filter.source.value === 'ALL' || node.sourceCode === filter.source.value
    const useMatches = matchesUse(node, filter)
    const managerQuery = filter.manager.value.trim().toLocaleLowerCase()
    const managerMatches = !managerQuery || String(node.managerName || '').toLocaleLowerCase().includes(managerQuery)

    if (!sourceMatches || !useMatches || !managerMatches) {
      return children.length ? { ...node, children } : null
    }
    const query = treeSearch.value.trim().toLocaleLowerCase()
    const queryMatches = !query || `${node.deptNm} ${node.deptCode}`.toLocaleLowerCase().includes(query)
    if (!queryMatches && !children.length) return null
    return { ...node, children }
  }

  function matchesUse(node, filter) {
    if (filter.use.value === 'ALL') return true
    return node.useYn === filter.use.value
  }

  /** 노드 뒤에 붙는 표기. [설계서 ③] 예외 상태([직접], [중지])만 꼬리표를 붙이고 인사연동 부서는 표시하지 않는다. 숫자는 주 소속 인원. */
  function metaText(node) {
    const people = Number(node.primaryCount || 0) ? `${node.primaryCount}명` : ''
    const tag = node.useYn === 'N' ? '[중지]' : node.sourceCode === 'HR' ? '' : '[직접]'
    return [tag, people].filter(Boolean).join(' ')
  }

  function toggleOpen(node) {
    const id = String(node.deptId)
    if (state.openIds.has(id)) state.openIds.delete(id)
    else state.openIds.add(id)
    render()
    // 다시 그린 뒤 키보드 사용자를 위해 같은 토글 버튼으로 포커스를 되돌린다.
    treeBox.querySelectorAll('.organization-tree-toggle').forEach((item) => {
      if (item.dataset.deptId === id) item.focus()
    })
  }

  function createRow(node, isSearching) {
    const opened = isSearching || state.openIds.has(String(node.deptId))
    const hasChildren = node.children.length > 0

    const toggle = hasChildren
      ? ctx.button(opened ? '−' : '+', () => toggleOpen(node), {
        className: 'organization-tree-toggle',
        attrs: {
          'data-dept-id': node.deptId,
          'aria-label': `${node.deptNm} 하위 부서 ${opened ? '접기' : '펼치기'}`,
          'aria-expanded': String(Boolean(opened)),
        },
      })
      : element('span', { className: 'organization-tree-spacer' })

    const choose = ctx.button(`${node.deptNm} (${node.deptCode})`, () => void ctx.actions.selectDepartment(node.deptId), {
      className: 'organization-tree-select',
      attrs: { 'aria-pressed': String(String(state.selected) === String(node.deptId)) },
    })

    const row = element('div', { className: 'organization-tree-row' }, [
      toggle,
      choose,
      element('small', { className: 'organization-tree-meta', text: metaText(node) }),
    ])
    const childList = hasChildren
      ? [element('ul', { className: 'organization-tree-children', attrs: opened ? {} : { hidden: '' } }, node.children.map((child) => createRow(child, isSearching)))]
      : []
    const nodeClass = `organization-tree-node${node.useYn === 'N' ? ' is-inactive' : ''}`
    return element('li', { className: nodeClass }, [row, ...childList])
  }

  /** 이미 받아 둔 트리(state.allTree)를 조건에 맞게 걸러 다시 그리고, 이동·저장 버튼 상태를 갱신한다. */
  function render() {
    const filter = ctx.parts.filter
    const isSearching = Boolean(treeSearch.value.trim())
    const nodes = state.allTree.map((node) => filterNode(node, filter)).filter(Boolean)
    treeBox.replaceChildren(...(nodes.length
      ? nodes.map((node) => createRow(node, isSearching))
      : [element('li', { text: '검색 결과가 없습니다.' })]))
    countText.textContent = `총 ${flatten(state.allTree).length}개 부서`

    const sibling = findSiblingContext(state.selected)
    moveUpButton.disabled = state.busy || !sibling || sibling.index === 0
    moveDownButton.disabled = state.busy || !sibling || sibling.index === sibling.siblings.length - 1
    saveOrderButton.disabled = state.busy || !state.pendingOrder.size
    orderStatus.textContent = state.pendingOrder.size ? `순서 변경 ${state.pendingOrder.size}건` : '순서 변경 없음'
  }

  // ---------- 형제 순서 바꾸기 ----------
  /** 같은 부모 아래에서의 형제 목록과 내 위치를 찾는다. */
  function findSiblingContext(deptId) {
    function search(nodes) {
      const index = nodes.findIndex((node) => String(node.deptId) === String(deptId))
      if (index >= 0) return { siblings: nodes, index }
      for (const node of nodes) {
        const found = search(node.children || [])
        if (found) return found
      }
      return null
    }
    return search(state.allTree)
  }

  /** 선택한 부서를 형제 사이에서 위(-1)/아래(1)로 옮긴다. 저장은 [순서저장] 에서 한 번에 한다. */
  function moveSelected(direction) {
    if (state.busy || !state.selected || ![-1, 1].includes(direction)) return
    const context = findSiblingContext(state.selected)
    if (!context) return
    const targetIndex = context.index + direction
    if (targetIndex < 0 || targetIndex >= context.siblings.length) return

    const currentNode = context.siblings[context.index]
    const targetNode = context.siblings[targetIndex]
    ;[currentNode.sortOrdr, targetNode.sortOrdr] = [targetNode.sortOrdr, currentNode.sortOrdr]
    for (const node of [currentNode, targetNode]) {
      state.pendingOrder.set(node.deptId, { deptId: node.deptId, sortOrdr: node.sortOrdr, version: node.version })
    }
    context.siblings[context.index] = targetNode
    context.siblings[targetIndex] = currentNode
    render()
  }

  async function saveOrders() {
    if (state.busy || !state.pendingOrder.size) {
      feedback.show('정렬 순서를 변경한 뒤 순서저장을 눌러 주세요.')
      return
    }
    if (state.dirty && !window.confirm('정렬 순서만 저장합니다. 다른 편집 내용은 초기화됩니다. 계속하시겠습니까?')) return

    state.busy = true
    try {
      await service.saveOrder([...state.pendingOrder.values()])
      if (state.disposed) return
      state.pendingOrder.clear()
      state.dirty = false
      state.busy = false
      await ctx.actions.refresh()
      feedback.show('변경한 부서의 정렬 순서가 저장되었습니다.')
    } catch (error) {
      if (!state.disposed) feedback.show(error.message, true)
    } finally {
      state.busy = false
    }
  }

  /** 저장 중에는 트리 클릭을 막는다. */
  function setInert(value) {
    treePanel.inert = value
  }

  /** 삭제 가능 여부(선택한 부서가 있고 인사연동이 아닐 때만)를 상세 폼이 알려 준다. */
  const setDeleteEnabled = (enabled) => { deleteButton.disabled = state.busy || !enabled }
  return { element: treePanel, treeSearch, syncButton, setDeleteEnabled, render, load, findSiblingContext, setInert }
}
