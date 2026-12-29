/** OAM_IF_DETAIL_POP: 마스킹된 전문과 실패 레코드만 선택해 재처리 접수한다. */
import { element } from '../../common/dom.js'
import { createModal } from '../../components/ui/modal.js'
import { actionButton } from '../../components/form/button.js'
import { dataGrid } from '../../components/kit/screen-kit.js'
import { interfaceStatuses } from './if-mgt-service.js'

export function createInterfacePopup({ container, service, signal, confirm, onSaved }) {
  const modal = createModal(); container.append(modal.element)
  let sequence = 0, pending = false, trigger
  const button = (text, action) => actionButton(text, action, { signal, className: 'button button-secondary' })
  const message = element('p', { attrs: { role: 'status' } })
  modal.element.classList.add('if-mgt__modal')
  modal.element.addEventListener('cancel', event => { if (pending) event.preventDefault() }, { signal })
  modal.element.addEventListener('click', event => { if (pending) { event.preventDefault(); event.stopImmediatePropagation() } }, { signal, capture: true })
  modal.element.addEventListener('close', () => { sequence++; if (trigger?.isConnected) trigger.focus() }, { signal })
  async function open(id, refresh = false) {
    if (pending || signal.aborted) return
    if (!refresh) trigger = document.activeElement
    const current = ++sequence
    if (!modal.element.open) modal.open('연계 전문 상세 및 실패 건 재처리', message)
    message.textContent = '전문을 조회하고 있습니다.'
    try {
      const detail = await service.detail(id)
      if (signal.aborted || current !== sequence || !modal.element.open) return
      const row = detail.run, selection = new Set()
      const retry = button('선택 실패 건 즉시 재처리', () => void submit())
      retry.disabled = true
      const records = dataGrid([
        { title: '선택', render: record => {
          const checkbox = element('input', { attrs: { type: 'checkbox', 'aria-label': `${record.businessKey} 선택` } })
          checkbox.disabled = !record.retryable
          checkbox.addEventListener('change', () => { if (checkbox.checked) selection.add(record.id); else selection.delete(record.id); retry.disabled = !selection.size }, { signal })
          return checkbox
        } },
        { title: '레코드 (마스킹)', render: r => r.businessKey },
        { title: '상태', render: r => interfaceStatuses[r.status] || r.status },
        { title: '재시도', render: r => `${r.attempts}/${row.retryLimit}회` },
      ], detail.records, { caption: '레코드별 처리 상태' })
      const request = JSON.stringify(detail.requestPayload, null, 2)
      const copy = button('요청 전문 복사 (마스킹)', async () => {
        try { await window.navigator.clipboard.writeText(request); message.textContent = '마스킹된 전문을 복사했습니다.' }
        catch { message.textContent = '전문을 선택해 직접 복사해 주세요.' }
      })
      const content = element('div', {}, [element('dl', { className: 'ops-status__detail-grid' }, [
        ['트랜잭션 ID', row.transactionId], ['원천 시스템', row.systemName], ['연계 업무', `${row.jobName} (${row.jobCode})`],
        ['발생 일시', row.createdAt?.replace('T', ' ')], ['방향', row.direction === 'IN' ? '외부 → WCPS' : 'WCPS → 외부'],
        ['처리 상태', interfaceStatuses[row.status]], ['호출 URL (조회 전용)', detail.requestUrl], ['Trace ID', detail.traceId || '없음'],
      ].flatMap(([label, value]) => [element('dt', { text: label }), element('dd', { text: value || '미제공' })])),
      element('h3', { text: '오류 사유 요약' }), element('p', { text: `${detail.errorCode || ''} ${detail.errorSummary || ''}` }),
      element('h3', { text: '송수신 전문 · 개인정보 마스킹' }), copy,
      element('div', { className: 'if-mgt__payloads' }, [['요청 전문', request], ['응답 전문', JSON.stringify(detail.responsePayload, null, 2)]].map(([title, text]) =>
        element('section', {}, [element('h4', { text: title }), element('pre', { className: 'ops-status__stack', text })]))),
      element('h3', { text: '실패 레코드 선택' }),
      element('p', { text: detail.truncated ? '최대 100개 표시 · 실패 건 우선. 접수 후 다시 조회하여 남은 실패 건을 확인하세요.' : '성공·처리 대기·최대 재시도 초과 건은 선택할 수 없습니다.' }),
      ...(!detail.ready ? [element('p', { text: '승인된 실행 어댑터가 연결되지 않아 재처리를 사용할 수 없습니다.' })] : []), records,
      element('h3', { text: '최근 재처리 실행 이력 (최대 20건)' }),
      dataGrid([{ title: '접수 시각', render: r => r.createdAt?.replace('T', ' ') }, { title: '처리 상태', render: r => ({ REQUESTED: '접수·실행 대기', RUNNING: '실행 중', SUCCESS: '성공', FAILED: '실패' })[r.status] || r.status }, { title: '담당자 (마스킹)', render: r => r.actor }], detail.attempts, { caption: '재처리 실행 이력' }),
      message, element('div', { className: 'ops-status__actions' }, [button('닫기', () => modal.close()), retry])])
      modal.element.querySelector('.modal-body').replaceChildren(content)
      message.textContent = refresh ? '재처리가 접수되었습니다. 실행 결과는 다시 조회하여 확인하세요.' : ''
      async function submit() {
        if (pending || !selection.size || !await confirm(`${selection.size}개 실패 레코드를 재처리 접수하시겠습니까? 성공 건은 재처리하지 않습니다.`) || signal.aborted || !modal.element.open) return
        pending = true; retry.disabled = true
        modal.element.querySelector('.modal-close').disabled = true
        message.textContent = '재처리를 접수하고 있습니다.'
        try {
          await service.retry({ recordIds: [...selection], requestId: window.crypto.randomUUID() })
          pending = false
          if (signal.aborted) return
          await onSaved(); await open(id, true)
        } catch (error) { if (!signal.aborted) message.textContent = error.status === 409 ? '대상 상태가 변경되었습니다. 상세를 닫고 다시 조회해 주세요.' : error.message }
        finally { pending = false; modal.element.querySelector('.modal-close').disabled = false; retry.disabled = false }
      }
    } catch (error) { if (!signal.aborted && current === sequence) message.textContent = error.message }
  }
  return { open, dispose: () => { sequence++; modal.element.remove() } }
}
