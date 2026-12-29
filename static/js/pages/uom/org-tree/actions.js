/**
 * @fileName actions.js
 * @description 부서 관리 화면의 "동작" 모음: 부서 선택·신규·저장·삭제·새로고침·조건 초기화·HR 동기화.
 *              여러 영역(트리·상세·소속원·팝업)이 함께 부르므로 ctx.actions 에 등록해 둔다.
 * @dependencies helpers.js
 * @연계API getDepartment / save / deleteDepartment / syncHr (organization-service.js)
 * @history 2026.12.25 org-tree-screen.js 에서 분리
 */
import { DEPT_CODE_PATTERN } from './helpers.js'

/**
 * 동작 함수들을 만들어 ctx.actions 에 등록한다.
 * @param {Object} ctx - context.js 가 만든 공유 보따리
 */
export function registerActions(ctx) {
  const { state, service, feedback } = ctx
  const parts = () => ctx.parts // 영역 모듈은 나중에 등록되므로 쓸 때마다 꺼낸다.

  /** 작업 중 표시: 저장·삭제 동안 화면에 aria-busy 를 붙여 보조기기에 알린다. */
  const setPageBusy = (value) => {
    if (value) ctx.pageElement.setAttribute('aria-busy', 'true')
    else ctx.pageElement.removeAttribute('aria-busy')
  }

  /** 조회 조건과 트리 빠른검색을 기본값으로 되돌리고 트리를 다시 조회한다. */
  function resetFilters() {
    parts().filter.reset()
    parts().tree.treeSearch.value = ''
    void parts().tree.load()
  }

  /** 부서를 선택해 상세와 소속원을 불러온다. force=true 면 "저장 안 한 변경" 확인을 건너뛴다. */
  async function selectDepartment(id, force = false) {
    if (state.busy || (!force && !parts().detail.discard())) return
    const version = ++state.detailVersion
    state.memberVersion++
    state.selected = id
    state.current = null
    state.mode = 'empty'
    parts().detail.fill({})
    parts().tree.render()
    parts().members.clear()
    parts().members.setCountText('소속원 조회 중')
    feedback.show('부서 정보를 조회하고 있습니다.')

    try {
      const data = await service.getDepartment(id)
      if (state.disposed || version !== state.detailVersion) return
      state.current = data
      state.mode = 'edit'
      parts().detail.fill(data)
      feedback.show('')
      await parts().members.load(1)
    } catch (error) {
      if (state.disposed || version !== state.detailVersion) return
      parts().members.setCountText('')
      feedback.show(error.message, true)
    }
  }

  /** 신규 부서 등록 모드로 전환한다. parentId 가 있으면 그 아래 하위 부서로 만든다. */
  function startCreate(parentId) {
    if (state.busy || !parts().detail.discard()) return
    state.detailVersion++
    state.memberVersion++
    state.current = null
    state.selected = null
    state.mode = 'create'
    parts().members.clear()
    parts().members.setCountText('')
    parts().detail.fill({ parentId, deptTypeCode: 'TF' })
    parts().tree.render()
    parts().detail.controls.deptCode.focus()
  }

  /** 입력 검증 후 등록(POST)/수정(PUT) 한다. 최종 검증은 서버에서도 한다. */
  async function saveDepartment() {
    const { detail, tree } = parts()
    if (state.busy || state.mode === 'empty' || !detail.editor.reportValidity()) return

    const input = Object.fromEntries(Object.entries(detail.controls).map(([key, control]) => [key, control.value.trim()]))
    input.managerUserId = Number(input.managerUserId) || null
    input.managerChanged = state.managerChanged
    if (!DEPT_CODE_PATTERN.test(input.deptCode)) {
      feedback.show('부서코드는 D + 숫자 4자리(5자리)로 입력해 주세요.', true)
      return
    }
    if (input.validFrom > input.validTo) {
      feedback.show('유효 시작일과 종료일을 확인해 주세요.', true)
      return
    }

    state.busy = true
    detail.saveButton.disabled = true
    setPageBusy(true)
    detail.setInert(true)
    tree.setInert(true)
    try {
      const saved = await service.save(state.mode === 'edit' ? state.selected : null, { ...input, version: state.current?.version })
      if (state.disposed) return
      state.dirty = false
      state.busy = false
      state.pendingOrder.delete(saved.deptId)
      await tree.load(parts().filter.keyword.value.trim())
      await selectDepartment(saved.deptId, true)
      feedback.show('저장되었습니다.')
    } catch (error) {
      if (!state.disposed) feedback.show(error.message, true)
    } finally {
      state.busy = false
      if (!state.disposed) {
        detail.saveButton.disabled = false
        detail.setInert(false)
        tree.setInert(false)
        setPageBusy(false)
      }
    }
  }

  /** 선택한 부서를 삭제한다(HR연동 부서는 불가). 하위·인원 검증은 서버가 한다. */
  async function deleteDepartment() {
    if (state.busy || state.mode !== 'edit' || state.current?.sourceCode === 'HR') return
    state.busy = true
    setPageBusy(true)
    try {
      await service.deleteDepartment(state.selected)
      if (state.disposed) return
      state.selected = null
      state.current = null
      state.mode = 'empty'
      state.dirty = false
      await parts().tree.load(parts().filter.keyword.value.trim())
      parts().detail.fill({})
      feedback.show('부서가 삭제되었습니다.')
    } catch (error) {
      if (!state.disposed) feedback.show(error.message, true)
    } finally {
      state.busy = false
      if (!state.disposed) setPageBusy(false)
    }
  }

  /** 트리를 다시 받아오고, 선택한 부서가 있으면 상세도 다시 불러온다. */
  async function refresh() {
    if (state.busy || !parts().detail.discard()) return
    const loaded = await parts().tree.load(parts().filter.keyword.value.trim())
    if (loaded && state.selected) await selectDepartment(state.selected, true)
  }

  /** HR 동기화 요청을 접수한다. 승인된 어댑터가 연결된 경우에만 버튼이 켜진다. */
  async function syncHr() {
    const syncButton = parts().tree.syncButton
    if (state.busy || syncButton.disabled) return
    if (!window.confirm('HR 동기화 요청을 접수하시겠습니까? 실행 완료 후 조직 정보를 새로고침하세요.')) return
    state.busy = true
    syncButton.disabled = true
    try {
      await service.syncHr()
      if (!state.disposed) feedback.show('HR 동기화가 접수되었습니다. 실행 결과는 연계 시스템 관리에서 확인하세요.')
    } catch (error) {
      if (!state.disposed) feedback.show(error.message, true)
    } finally {
      state.busy = false
      if (!state.disposed) syncButton.disabled = false
    }
  }

  Object.assign(ctx.actions, { resetFilters, selectDepartment, startCreate, saveDepartment, deleteDepartment, refresh, syncHr })
}
