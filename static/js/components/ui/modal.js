/**
 * @fileName modal.js
 * @description 공통 대화상자를 만들고 제목·본문과 닫기 동작을 관리한다.
 * @see 업무 화면의 등록·수정 모달
 * @중요기능 제목 연결, 대화상자 열기·닫기
 * @dependencies ../common/dom.js
 * @연계API 없음
 * @history 2026.11.14 모달 사용 계약 주석 정리
 *           2026.12.25 열릴 때 본문 첫 컨트롤로 포커스, 배경 드래그 시 닫힘 방지
 */
import { element } from '../../common/dom.js'

let sequence = 0

/**
 * @name createModal
 * @description dialog 셸만 제공한다. 입력 초점·복귀 위치·저장 중 닫기 제한은 호출 화면이 관리한다.
 * @returns {Object} dialog 요소와 열기·닫기 함수
 */
export function createModal() {
  const titleId = `modal-title-${++sequence}`
  const title = element('h2', { attrs: { id: titleId } })
  const close = element('button', {
    className: 'text-button modal-close',
    text: '닫기',
    attrs: { type: 'button', 'aria-label': '모달 닫기' },
  })
  const body = element('div', { className: 'modal-body' })
  const dialog = element(
    'dialog',
    { className: 'modal', attrs: { 'aria-labelledby': titleId } },
    [element('div', { className: 'modal-header' }, [title, close]), body],
  )
  close.addEventListener('click', () => dialog.close())
  // [주의] 본문 글자를 드래그하다 배경에서 손을 떼면 click 대상이 dialog 가 되어 닫히므로, 누른 위치도 배경일 때만 닫는다.
  let pressedOnBackdrop = false
  dialog.addEventListener('pointerdown', (event) => { pressedOnBackdrop = event.target === dialog })
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog && pressedOnBackdrop) dialog.close()
    pressedOnBackdrop = false
  })

  /**
   * 브라우저는 열릴 때 첫 포커스 가능 요소(닫기 버튼)에 초점을 둔다.
   * 본문에 입력·선택·버튼이 있으면 그쪽 첫 요소로 옮겨 바로 입력할 수 있게 한다.
   * 호출 화면이 open() 뒤에 직접 focus() 를 지정하면 그 값이 우선한다.
   */
  function focusFirstControl() {
    if (document.activeElement !== close) return
    const first = body.querySelector('input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])')
    first?.focus()
  }

  return {
    element: dialog,
    /**
     * @description 선택 항목의 내용을 읽어 상세 영역 또는 대화상자를 연다.
     * @사용처 components/kit/admin-kit.js의 openDetail(), components/kit/admin-kit.js의 openEditor() → 반환 객체의
     * open().
     */
    open(heading, content) {
      title.textContent = heading
      body.replaceChildren(content)
      dialog.showModal()
      focusFirstControl()
    },
    /**
     * @description 열려 있는 대화상자를 닫는다.
     * @사용처 components/kit/admin-kit.js의 이벤트·목록 콜백, pages/amm/map-grp-screen.js의 이벤트·목록 콜백 → 반환 객체의
     * close().
     */
    close() {
      dialog.close()
    },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 제목·본문·닫기 버튼이 있는 공통 <dialog> 를 만들고 open(제목, 내용)/close() 를 제공한다. 바깥(배경) 클릭으로도 닫힌다.
 * - 개선점: 제목은 textContent 로만 채운다. 본문(content)은 호출자가 안전한 DOM 으로 만들어 넘긴다.
 * [초보자 핵심 개념]
 * 1) <dialog>.showModal(): 브라우저 기본 모달. 배경 비활성화와 Esc 닫기를 브라우저가 처리한다.
 * 2) aria-labelledby: 대화상자의 이름을 제목 요소와 연결해 화면낭독기가 읽게 한다.
 */
