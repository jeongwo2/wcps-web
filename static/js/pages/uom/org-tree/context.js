/**
 * @fileName context.js
 * @description 부서 관리 화면의 영역(조회폼·트리·상세·소속원·팝업)이 함께 쓰는 "공유 보따리"를 만든다.
 * @중요기능 서비스(API)·피드백·모달·공유 상태(state)·영역 연결표(parts)·동작 연결표(actions) 제공
 * @dependencies features/organization/organization-service.js, components/*
 * @history 2026.12.25 org-tree-screen.js 를 org-tree/ 폴더로 분리
 */
import { createOrganizationService } from '../../../features/organization/organization-service.js'
import { actionButton } from '../../../components/form/button.js'
import { createFeedback } from '../../../components/kit/screen-kit.js'
import { createModal } from '../../../components/ui/modal.js'

/**
 * 화면 한 번 열 때마다 하나씩 만든다.
 * - ctx.state   : 여러 영역이 읽고 쓰는 값(선택한 부서, 작업 중 여부 등)
 * - ctx.parts   : 각 영역 모듈이 자기 자신을 등록하는 곳 (예: ctx.parts.tree.render())
 * - ctx.actions : 여러 영역이 호출하는 동작 모음 (actions.js 가 채운다)
 * 영역끼리 서로 import 하지 않고 ctx 를 통해서만 부르기 때문에 순환 참조가 생기지 않는다.
 * @param {Object} options - 라우터가 넘기는 request, preview, route
 */
export function createContext({ route, request, preview }) {
  const lifecycle = new AbortController()
  const signal = lifecycle.signal
  const modal = createModal()

  const ctx = {
    route,
    preview,
    lifecycle,
    signal,
    modal,
    service: createOrganizationService({ request, preview, signal }),
    feedback: createFeedback(),
    pageElement: null, // index.js 가 화면 루트를 만든 뒤 채운다 (aria-busy 표시용)
    parts: {},
    actions: {},
    state: {
      allTree: [], // 조직 트리 전체(서버 응답)
      selected: undefined, // 선택한 부서 ID
      current: undefined, // 선택한 부서 상세(서버 응답)
      mode: 'empty', // empty(선택 없음) | edit(수정) | create(신규)
      busy: false, // 저장·삭제 같은 작업 중이면 true (중복 클릭 방지)
      disposed: false, // 화면을 떠났으면 true (늦게 도착한 응답 무시)
      dirty: false, // 입력 폼에 저장 안 한 변경이 있으면 true
      managerChanged: false, // 부서장을 바꿨는지
      treeVersion: 0, // 아래 *Version 들은 "가장 최근 요청의 응답만 쓰기" 위한 번호표
      detailVersion: 0,
      memberVersion: 0,
      modalVersion: 0,
      memberPage: 1,
      memberSize: 20,
      openIds: new Set(), // 펼쳐진 부서 ID
      pendingOrder: new Map(), // 저장 전 정렬 변경 목록
      opener: undefined, // 팝업을 연 요소(닫을 때 포커스 복귀)
    },
  }

  /** 화면 전체에서 쓰는 공통 버튼 (화면 이탈 시 이벤트 자동 해제) */
  ctx.button = (text, action, extra = {}) =>
    actionButton(text, action, { signal, className: 'button button-secondary', ...extra })

  /** 팝업 열기: 닫을 때 원래 버튼으로 포커스를 돌려주기 위해 연 요소를 기억한다. */
  ctx.openModal = (title, content, className = '') => {
    ctx.state.opener = document.activeElement
    ctx.state.modalVersion++
    modal.element.className = `modal${className ? ` ${className}` : ''}`
    modal.open(title, content)
  }

  // 팝업 공통 동작: 닫힘 → 포커스 복귀 / 작업 중에는 ESC·바깥 클릭으로 닫히지 않게 막는다.
  modal.element.addEventListener('close', () => {
    ctx.state.modalVersion++
    if (ctx.state.opener?.isConnected) ctx.state.opener.focus()
  }, { signal })
  modal.element.addEventListener('cancel', (event) => {
    if (ctx.state.busy) event.preventDefault()
  }, { signal })
  modal.element.addEventListener('click', (event) => {
    if (!ctx.state.busy) return
    event.preventDefault()
    event.stopImmediatePropagation()
  }, { signal, capture: true })

  return ctx
}
