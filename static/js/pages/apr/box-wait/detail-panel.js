/**
 * @fileName detail-panel.js
 * @description 결재 대기함의 문서 미리보기: 본문·결재선, 결재 의견, 자주 쓰는 의견, 처리 버튼.
 * @see ../box-wait-screen.js, ../approval-detail.js
 * @중요기능 합의 문서는 [부동의]/[동의], 반려 사유 5자 이상, 이전·다음 문서 이동
 * @연계API 없음(처리 요청은 부른 화면이 보낸다)
 * @history 2026.12.28 화면 파일에서 분리하고 설계서 2.2 기준으로 정리
 */
import { element } from '../../../common/dom.js'
import { actionButton } from '../../../components/form/button.js'
import { approvalDetail, typeLabel } from '../approval-detail.js'

/** 반려 사유 최소 글자 수(설계서 1.2). 서버도 같은 검사를 해야 한다. */
export const REJECT_MIN_LENGTH = 5
const COMMENT_MAX_LENGTH = 500
const PHRASES = ['승인합니다.', '검토 완료했습니다.', '금액 근거가 부족합니다.', '첨부 파일이 누락되었습니다.', '일정 조정이 필요합니다.']

/** 제목이 이미 '[긴급]' 으로 시작하면 접두어를 다시 붙이지 않는다. */
export const urgentTitle = (row) => (row.urgent && !String(row.title).startsWith('[긴급]') ? `[긴급] ${row.title}` : row.title)
/** 합의 단계는 버튼 이름이 다르다. */
export const actionNames = (row) => (row.lineRole === 'AGREE' ? { APPROVE: '동의', REJECT: '부동의' } : { APPROVE: '승인', REJECT: '반려' })

/**
 * @param {Object} options - { row, position, total, signal, onMove(-1|1), onDecide(decision, comment) }
 * @returns {HTMLElement[]} 미리보기에 넣을 노드 목록
 */
export function detailContent({ row, position, total, signal, onMove, onDecide }) {
  const names = actionNames(row)
  const comment = element('textarea', { className: 'form-control', attrs: { id: 'wait-comment', maxlength: String(COMMENT_MAX_LENGTH), rows: '3' } })
  const counter = element('span', { className: 'muted', text: `0/${COMMENT_MAX_LENGTH}` })
  const error = element('p', { className: 'approval-wait-error', attrs: { id: 'wait-comment-error', role: 'alert' } })
  const update = () => { counter.textContent = `${comment.value.length}/${COMMENT_MAX_LENGTH}`; error.textContent = ''; comment.removeAttribute('aria-invalid') }
  comment.addEventListener('input', update, { signal })

  /** 반려 사유가 짧으면 입력칸 옆에 알려 주고 보내지 않는다. */
  const decide = (decision) => {
    if (decision === 'REJECT' && comment.value.trim().length < REJECT_MIN_LENGTH) {
      error.textContent = `${names.REJECT} 사유를 ${REJECT_MIN_LENGTH}자 이상 입력해 주세요. 기안자가 무엇을 고쳐야 하는지 적어 주세요.`
      comment.setAttribute('aria-invalid', 'true')
      comment.setAttribute('aria-describedby', error.id)
      comment.focus()
      return
    }
    onDecide(decision, comment.value)
  }
  const button = (text, run, className = 'button button-secondary', attrs = {}) => actionButton(text, run, { signal, className, attrs })
  const move = (text, step, disabled) => {
    const node = button(text, () => onMove(step))
    node.disabled = disabled
    node.dataset.boundary = String(disabled)
    return node
  }

  return [
    element('div', { className: 'approval-wait-preview-heading' }, [
      element('span', { className: 'approval-wait-badge', text: row.urgent ? '[긴급]' : '결재 문서' }),
      element('h3', { text: row.title }),
      element('p', { className: 'muted', text: `${row.formName || typeLabel(row.type)} · ${row.drafterName || '-'} · ${row.department || '-'}` }),
    ]),
    element('div', { className: 'approval-wait-navigation' }, [
      move('이전 문서', -1, position <= 0),
      element('span', { className: 'muted', text: position >= 0 ? `${position + 1} / ${total}` : '' }),
      move('다음 문서', 1, position < 0 || position >= total - 1),
    ]),
    ...approvalDetail(row),
    element('div', { className: 'approval-wait-comment' }, [
      element('label', { text: '결재 의견 (반려 시 필수)', attrs: { for: 'wait-comment' } }),
      comment,
      counter,
      error,
      element('div', { className: 'approval-wait-phrases', attrs: { role: 'group', 'aria-label': '자주 쓰는 의견' } }, PHRASES.map((phrase) => button(phrase, () => {
        comment.value = `${comment.value}${comment.value ? ' ' : ''}${phrase}`.slice(0, COMMENT_MAX_LENGTH)
        update()
      }, 'approval-wait-phrase'))),
    ]),
    element('div', { className: 'approval-wait-actions' }, [
      button(names.REJECT, () => decide('REJECT'), 'button button-danger'),
      button(names.APPROVE, () => decide('APPROVE'), 'button'),
    ]),
  ]
}

/*
 * [코드 리뷰]
 * - 기능: 문서 한 건의 표시와 입력만 담당한다. 흐름: 버튼 → 사유 검사 → onDecide.
 * - 개선점: 전결·첨부 미리보기는 서버 응답(delegate_info, 첨부)이 생기면 추가한다.
 * [초보자 핵심 개념]
 * 1) 콜백(onDecide): 이 파일은 저장하지 않고 화면에 "눌렸다"고만 알린다.
 * 2) aria-invalid: 화면낭독기도 어느 칸이 잘못됐는지 알 수 있다.
 */
