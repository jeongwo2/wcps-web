/**
 * @fileName index.js
 * @description 부서 관리(UOM_DEPT_MGT) 화면 진입점. 영역별 모듈을 만들어 한 화면으로 조립하고, 화면을 떠날 때 정리한다.
 * @see 조직·사용자 관리 > 조직·부서 관리 (UOM_DEPT_MGT), 화면설계서 UOM_DEPT_MGT_DepartmentManagement.md
 * @구성 context(공유 상태) / filter-form(조회조건) / tree-panel(조직 트리) / detail-form(부서 상세)
 *       / member-panel(소속원) / dialogs(팝업) / actions(저장·삭제 등 동작) / helpers(상수·도우미)
 * @dependencies 같은 폴더의 모듈, components/kit/screen-kit.js
 * @history 2026.12.25 org-tree-screen.js(단일 600줄 파일)를 org-tree/ 폴더로 분리
 */
import { element } from '../../../common/dom.js'
import { pageHeader } from '../../../components/kit/screen-kit.js'
import { createContext } from './context.js'
import { registerActions } from './actions.js'
import { createFilterForm } from './filter-form.js'
import { createTreePanel } from './tree-panel.js'
import { createDetailForm } from './detail-form.js'
import { createMemberPanel } from './member-panel.js'
import { createDialogs } from './dialogs.js'

/** 최고 상단 제목 줄: 경로·화면코드·새로고침·도움말 */
function createPageHeader(ctx) {
  const headers = pageHeader(ctx.route, '조직 트리 및 부서 기준정보 관리', ctx.preview)
  headers[0].className = 'organization-page-heading'
  headers[0].replaceChildren(
    element('h1', { className: 'page-title-visually-hidden', text: '부서 관리' }),
    element('div', { className: 'organization-topbar' }, [
      element('div', { className: 'organization-topbar__breadcrumb' }, [
        element('span', { className: 'organization-breadcrumb', text: '조직·사용자 관리 > 조직·부서 관리' }),
        element('span', { className: 'organization-screen-code', text: 'UOM_DEPT_MGT' }),
      ]),
      element('div', { className: 'organization-heading-actions' }, [
        ctx.button('새로고침', () => void ctx.actions.refresh()),
        ctx.button('도움말', () => ctx.parts.dialogs.showHelp()),
      ]),
    ]),
  )
  return headers
}

/**
 * 라우터가 호출하는 화면 시작 함수.
 * @returns {Function} 화면을 떠날 때 호출되는 정리 함수
 */
export function mount({ container, route, request, preview, signal }) {
  const ctx = createContext({ route, request, preview })
  const { state } = ctx

  // [1 단계] 동작 등록 → 영역 모듈 생성 (서로는 ctx.parts 로만 부른다)
  registerActions(ctx)
  ctx.parts.filter = createFilterForm(ctx)
  ctx.parts.tree = createTreePanel(ctx)
  ctx.parts.detail = createDetailForm(ctx)
  ctx.parts.members = createMemberPanel(ctx)
  ctx.parts.dialogs = createDialogs(ctx)
  const { filter, tree, detail, members } = ctx.parts

  // [2 단계] 화면 조립: 조회조건 위, 아래는 왼쪽 트리 + 오른쪽 상세(제목·기본정보·소속원)
  document.body.classList.add('organization-management-page')
  ctx.pageElement = element('div', { className: 'portal-page organization-page' }, [
    ...createPageHeader(ctx),
    ctx.feedback.node,
    filter.element,
    element('div', { className: 'organization-content' }, [
      tree.element,
      element('section', { className: 'organization-detail-column', attrs: { 'aria-label': '선택 부서 상세' } }, [
        detail.headingElement,
        detail.tabBar,
        detail.element,
        members.element,
        detail.historyPanel,
      ]),
    ]),
    detail.footerElement,
    ctx.modal.element,
  ])
  container.append(ctx.pageElement)

  // [3 단계] 첫 화면: 빈 상세 + 트리 조회
  detail.fill({})
  void tree.load()

  // 화면을 떠날 때: 늦게 오는 응답을 무시하도록 번호표를 올리고 이벤트·요청을 모두 취소한다.
  const dispose = () => {
    state.disposed = true
    state.treeVersion++
    state.detailVersion++
    state.memberVersion++
    state.modalVersion++
    ctx.modal.element.remove()
    document.body.classList.remove('organization-management-page')
    ctx.lifecycle.abort()
  }
  signal?.addEventListener('abort', dispose, { once: true })
  return dispose
}
