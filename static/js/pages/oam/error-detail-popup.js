/** OAM_ERR_DETAIL_POP: 상세 조회·Trace ID 복사·조치 저장. 원본 스택이나 임의 재처리는 제공하지 않는다. */
import { element } from '../../common/dom.js'
import { createModal } from '../../components/ui/modal.js'
import { actionButton } from '../../components/form/button.js'
import { actionStatuses } from '../../features/operations/ops-status-service.js'

export function createErrorDetailPopup({ container, service, signal, onSaved = () => {} }) {
  const modal = createModal()
  container.append(modal.element)
  let sequence = 0
  let pending = false
  let disposed = false
  let trigger
  const button = (text, action, options = {}) => actionButton(text, action, { signal, className: 'button button-secondary', ...options })
  modal.element.addEventListener('cancel', (event) => { if (pending) event.preventDefault() }, { signal })
  modal.element.addEventListener('click', (event) => {
    if (pending) { event.preventDefault(); event.stopImmediatePropagation() }
  }, { capture: true, signal })
  modal.element.addEventListener('close', () => {
    sequence += 1
    if (trigger?.isConnected) trigger.focus()
  }, { signal })
  return {
    get isOpen() { return modal.element.open },
    async open(id, opener = document.activeElement) {
      if (disposed || pending) return
      trigger = opener
      const current = ++sequence
      const message = element('p', { attrs: { role: 'status', 'aria-live': 'polite' }, text: '오류 정보를 조회하고 있습니다.' })
      modal.open('애플리케이션 오류 상세 및 조치 상태 관리', message)
      try {
        const row = await service.detail(id)
        if (disposed || current !== sequence || !modal.element.open) return
        const trace = element('code', { text: row.traceId || '없음' })
        const copy = button('Trace ID 복사', async () => {
          try { await window.navigator.clipboard.writeText(row.traceId || ''); message.textContent = 'Trace ID를 복사했습니다.' }
          catch { message.textContent = '자동 복사를 사용할 수 없습니다. Trace ID를 선택해 복사해 주세요.' }
        })
        copy.disabled = !row.traceId
        const details = element('dl', { className: 'ops-status__detail-grid form-area' }, [
          ['Trace ID', element('span', {}, [trace, copy])], ['발생 일시', String(row.occurredAt || '').replace('T', ' ')],
          ['대상 시스템', row.systemName], ['요청 URI', `${row.httpMethod || ''} ${row.uri || ''}`],
          ['사용자 IP · 마스킹', row.userIp], ['발생 사용자 · 마스킹', row.actor], ['HTTP 상태', row.httpStatus], ['오류 코드', row.errorCode],
        ].flatMap(([label, value]) => [element('dt', { text: label }), element('dd', {}, [value instanceof globalThis.Node ? value : element('span', { text: value ?? '미제공' })])]))
        const memo = element('textarea', { className: 'form-control', attrs: { id: 'error-action-memo', rows: '4', maxlength: '1000' } })
        memo.value = row.memo || ''
        const radios = Object.entries(actionStatuses).map(([value, text]) => {
          const input = element('input', { attrs: { type: 'radio', name: 'error-action-status', value } })
          input.checked = row.status === value
          return { input, node: element('label', {}, [input, element('span', { text })]) }
        })
        const retry = button('연계 수동 재처리', () => {})
        retry.disabled = true
        retry.title = row.retryReason || '재처리 대상이 연결되지 않았습니다.'
        const close = button('닫기', () => modal.close())
        const save = element('button', { className: 'button', text: '저장', attrs: { type: 'submit' } })
        const form = element('form', { className: 'ops-status__action-form' }, [
          details, element('h3', { text: '오류 메시지 및 Stack Trace 요약' }),
          // [표준] 팝업 안의 구역은 폼 영역(#F8FAFC)으로 구분하고 바깥 틀·버튼 줄은 흰색 유지
          element('div', { className: 'form-area' }, [
            element('p', { text: row.summary || '공개 가능한 오류 요약이 없습니다.' }),
            element('pre', { className: 'ops-status__stack', text: row.stackSummary || '스택 요약 미제공' }),
          ]),
          element('div', { className: 'form-area' }, [
            element('fieldset', {}, [element('legend', { text: '운영자 조치 상태' }),
              element('div', { className: 'ops-status__actions' }, radios.map((entry) => entry.node))]),
            element('label', { text: '조치 메모 · 완료·예외무시 시 필수', attrs: { for: memo.id } }), memo,
          ]),
          message, element('p', { text: retry.title }), element('div', { className: 'ops-status__actions' }, [retry, close, save]),
        ])
        message.textContent = ''
        form.addEventListener('submit', async (event) => {
          event.preventDefault()
          if (pending || disposed) return
          pending = true
          memo.disabled = true
          radios.forEach(({ input }) => { input.disabled = true })
          form.setAttribute('aria-busy', 'true')
          save.disabled = true; close.disabled = true
          modal.element.querySelector('.modal-close').disabled = true
          try {
            const saved = await service.save(row.id, { status: radios.find((entry) => entry.input.checked)?.input.value, memo: memo.value, version: row.version })
            if (disposed) return
            pending = false
            modal.close()
            onSaved(saved)
          } catch (error) {
            if (!disposed) {
              message.setAttribute('role', 'alert')
              message.textContent = error.status === 409 ? '다른 운영자가 변경했습니다. 메모를 보관한 뒤 창을 닫고 최신 내용을 다시 확인해 주세요.'
                : error.status === 403 ? '조치 정보를 저장할 권한이 없습니다.' : '저장하지 못했습니다. 조치 메모와 상태를 확인한 후 다시 시도해 주세요.'
            }
          } finally {
            pending = false
            if (!disposed) { form.setAttribute('aria-busy', 'false'); save.disabled = false; close.disabled = false; memo.disabled = false; radios.forEach(({ input }) => { input.disabled = false }); modal.element.querySelector('.modal-close').disabled = false }
          }
        }, { signal })
        modal.element.querySelector('.modal-body').replaceChildren(form)
        copy.focus()
      } catch {
        if (!disposed && current === sequence) { message.setAttribute('role', 'alert'); message.textContent = '오류 상세를 조회하지 못했습니다. 권한·로그 존재 여부를 확인하고 다시 열어 주세요.' }
      }
    },
    dispose() { disposed = true; sequence += 1; if (modal.element.open) modal.close(); modal.element.remove() },
  }
}
