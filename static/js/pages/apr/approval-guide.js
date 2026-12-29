/**
 * @fileName approval-guide.js
 * @description 전자결재 네 화면 위쪽에 붙는 공통 안내: 업무 순서 메뉴, 이 화면에서 할 일, 용어 설명.
 * @중요기능 현재 화면 표시(aria-current), 용어 설명 펼치기
 * @history 2026.12.28 신규 작성(전자결재를 처음 쓰는 사람을 위한 안내)
 */
import { element } from '../../common/dom.js'

// 업무가 흘러가는 순서대로 놓는다. 파일은 모두 같은 /pages/apr/ 폴더에 있다.
const STEPS = [
  { code: 'APR_REQ_SUB', label: '① 문서 올리기', file: './req-sub.html', todo: ['양식 고르기', '결재할 사람 정하기', '제목·내용 쓰기', '[결재 요청] 누르기'] },
  { code: 'APR_BOX_WAIT', label: '② 내가 결재하기', file: './box-wait.html', todo: ['문서 제목 누르기', '내용 확인하기', '승인 또는 반려 누르기'] },
  { code: 'APR_BOX_DONE', label: '③ 진행 확인하기', file: './box-done.html', todo: ['탭(진행·완료·반려) 고르기', '문서 제목을 눌러 누가 결재 중인지 보기', '반려된 문서는 [고쳐서 다시 올리기]'] },
  { code: 'APR_LINE_MGT', label: '설정 · 결재선/대신 결재', file: './line-mgt.html', todo: ['자주 결재받는 순서를 저장하기', '휴가·출장 전에 대신 결재할 사람 정하기'] },
]

// 화면에 나오는 결재 용어를 쉬운 말로 푼다.
const TERMS = [
  ['기안', '결재받을 문서를 새로 쓰는 것'],
  ['상신', '쓴 문서를 결재해 달라고 보내는 것(결재 요청)'],
  ['결재', '문서를 보고 승인하거나 반려하는 것'],
  ['합의', '관련 부서가 함께 동의하는지 확인받는 것'],
  ['참조', '결재는 하지 않고 내용만 보는 사람'],
  ['반려', '결재자가 승인하지 않고 돌려보낸 것'],
  ['회수', '아직 아무도 처리하지 않은 내 문서를 다시 가져오는 것'],
  ['대결', '자리를 비운 사람 대신 결재하는 것'],
  ['전결', '위임받은 사람이 최종 결재하는 것'],
]

/**
 * @param {string} current - 지금 화면 코드(APR_…)
 * @returns {HTMLElement} 화면 위쪽에 붙일 안내 영역
 */
export function approvalGuide(current) {
  const here = STEPS.find((step) => step.code === current)
  const nav = element('nav', { className: 'approval-guide-nav', attrs: { 'aria-label': '전자결재 순서' } },
    STEPS.map((step) => element('a', { text: step.label, attrs: { href: step.file, ...(step === here ? { 'aria-current': 'page' } : {}) } })))
  const terms = element('details', { className: 'approval-guide-terms' }, [element('summary', { text: '결재 용어가 어려우신가요?' })])
  // 설명은 펼칠 때 만든다. 접힌 상태의 글자가 화면 검색·낭독에 섞이지 않게 하기 위해서다.
  terms.addEventListener('toggle', () => {
    if (!terms.open || terms.querySelector('dl')) return
    terms.append(element('dl', {}, TERMS.map(([word, meaning]) => element('div', {}, [element('dt', { text: word }), element('dd', { text: meaning })]))))
  })
  return element('div', { className: 'approval-guide' }, [
    nav,
    element('p', { className: 'approval-guide-todo', text: `이 화면에서 할 일: ${here.todo.join(' → ')}` }),
    terms,
  ])
}

/*
 * [코드 리뷰]
 * - 기능: 네 화면이 같은 안내를 쓰도록 문구를 한 곳에 모았다. 문구는 위 두 목록만 고치면 된다.
 * [초보자 핵심 개념]
 * 1) aria-current="page": 지금 보고 있는 메뉴를 화면낭독기에도 알려 준다.
 * 2) details/summary: 자바스크립트 없이도 펼치고 접을 수 있는 HTML 기본 요소.
 */
