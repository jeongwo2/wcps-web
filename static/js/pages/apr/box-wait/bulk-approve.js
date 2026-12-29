/**
 * @fileName bulk-approve.js
 * @description 결재 대기함의 선택 일괄 승인: 확인창 → 한 건씩 처리 → 결과창.
 * @see ../box-wait-screen.js, 설계서 2.2 팝업 ⑨
 * @중요기능 안 읽은 문서 확인 체크, 부분 성공 표시, 실패 문서만 다시 선택
 * @연계API 일괄 API 가 없어 건별 승인 API 를 차례로 호출한다.
 * @history 2026.12.28 신규 작성
 */
import { element } from '../../../common/dom.js'
import { actionButton } from '../../../components/form/button.js'
import { inputControl } from '../../../components/form/form-field.js'
import { dataGrid } from '../../../components/kit/screen-kit.js'

export const BULK_LIMIT = 30

/**
 * @param {Object} options - { modal, signal, rows(선택 문서), readIds, approve(row), onDone(실패 id 목록) }
 */
export function openBulkApprove({ modal, signal, rows, readIds, approve, onDone }) {
  const unread = rows.filter((row) => !readIds.has(row.id)).length
  const checked = inputControl('checkbox', { id: 'bulk-checked' })
  const cancel = actionButton('취소', () => modal.close(), { signal, className: 'button button-secondary' })
  const ok = actionButton(`${rows.length}건 승인`, () => void run(), { signal, className: 'button' })
  // 열어 보지 않은 문서가 있으면 확인 체크를 받아야 승인할 수 있다.
  ok.disabled = unread > 0
  checked.addEventListener('change', () => { ok.disabled = !checked.checked }, { signal })

  /** 한 건이 실패해도 나머지는 계속 처리하고 결과를 건별로 모은다. */
  async function run() {
    ok.disabled = true
    cancel.disabled = true
    const results = []
    for (const row of rows) {
      try {
        await approve(row)
        results.push({ row, message: '승인 완료' })
      } catch (error) {
        results.push({ row, failed: true, message: error.status >= 400 && error.status < 500 ? error.message : '처리 결과를 확인하지 못했습니다.' })
      }
      if (signal.aborted) return
    }
    const failed = results.filter((item) => item.failed)
    await onDone(failed.map((item) => item.row.id))
    modal.open('일괄 승인 결과', element('div', { className: 'approval-wait-dialog' }, [
      element('p', { text: `${results.length}건 중 ${results.length - failed.length}건을 승인했고, ${failed.length}건은 처리하지 못했습니다.` }),
      element('ul', {}, results.map((item) => element('li', { text: `${item.failed ? '✗' : '✓'} ${item.row.title} - ${item.message}` }))),
      element('div', { className: 'modal-actions' }, [actionButton('확인', () => modal.close(), { signal, className: 'button' })]),
    ]))
  }

  modal.open('선택 문서 일괄 승인', element('div', { className: 'approval-wait-dialog' }, [
    element('p', { text: `선택한 문서 ${rows.length}건을 한 번에 승인합니다. 승인하면 되돌릴 수 없습니다.` }),
    dataGrid([
      { title: '양식', render: (row) => row.formName || '-' },
      { title: '제목', render: (row) => row.title },
      { title: '기안자', render: (row) => row.drafterName },
      { title: '열람', render: (row) => (readIds.has(row.id) ? '열람함' : '안 읽음') },
    ], rows, { caption: '일괄 승인 대상' }),
    unread ? element('label', { className: 'approval-wait-check' }, [checked, element('span', { text: `안 읽은 문서 ${unread}건의 내용을 확인했습니다.` })]) : null,
    element('div', { className: 'modal-actions' }, [cancel, ok]),
  ].filter(Boolean)))
}

/*
 * [코드 리뷰]
 * - 기능: 반려·전결 없이 일반 승인만 여러 건 처리한다.
 * - 개선점: 일괄 승인 API(actions/bulk)가 생기면 반복 호출을 한 번의 요청으로 바꾼다.
 * [초보자 핵심 개념]
 * 1) for...of + await: 요청을 동시에 쏟지 않고 순서대로 보낸다.
 * 2) 부분 성공: 실패한 것만 알려 주면 사용자가 다시 확인하기 쉽다.
 */
