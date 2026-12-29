/**
 * @fileName popups.js
 * @description 거래처 관리 팝업: 도움말, 이탈 확인, 사유 입력(사용중지·엑셀), 변경이력.
 * @see ../partner-screen.js
 * @dependencies 공통 element·dataGrid·renderPager·wrappedFormField
 * @연계API partner-service.js histories
 * @history 2026.12.28 신규 작성
 */
import { element } from '../../../common/dom.js'
import { wrappedFormField } from '../../../components/form/form-field.js'
import { dataGrid, renderPager } from '../../../components/kit/screen-kit.js'
import { historyText } from '../../../features/partners/partner-service.js'

export function createPartnerPopups({ modal, button, signal, service }) {
  const actions = (...buttons) => element('div', { className: 'search-actions' }, buttons)
  return {
    /** 저장하지 않은 입력을 버릴지 묻는다. @returns {Promise<boolean>} 버리면 true */
    confirmDiscard() {
      return new Promise((resolve) => {
        let answer = false
        modal.open('저장하지 않은 변경', element('div', {}, [
          element('p', { text: '저장하지 않은 변경이 있습니다. 버리고 이동할까요?' }),
          actions(button('계속 입력', () => modal.close()), button('버리고 이동', () => { answer = true; modal.close() }, 'button')),
        ]))
        modal.element.addEventListener('close', () => resolve(answer), { once: true, signal })
      })
    },
    /** 사유를 받아 run(reason) 을 실행한다. 처리 중에는 버튼을 잠그고 실패하면 입력을 남긴다. */
    reason({ title, lines, min, submitText, run }) {
      const input = element('textarea', { className: 'form-control', attrs: { id: 'partner-reason', rows: '3', maxlength: '200', required: '' } })
      const error = element('p', { className: 'field-error', attrs: { role: 'alert' } })
      const submit = button(submitText, async () => {
        const reason = input.value.trim()
        if (reason.length < min) { error.textContent = `사유는 ${min}~200자로 입력해 주세요.`; input.focus(); return }
        submit.disabled = true
        submit.textContent = '처리 중'
        try {
          await run(reason)
          if (!signal.aborted) modal.close()
        } catch (failure) {
          if (signal.aborted) return
          error.textContent = failure.message
          submit.disabled = false
          submit.textContent = submitText
        }
      }, 'button')
      modal.open(title, element('div', {}, [
        ...lines.map((text) => element('p', { text })),
        wrappedFormField('사유', input, { className: 'form-field is-required' }), error,
        actions(button('취소', () => modal.close()), submit),
      ]))
    },
    history(partner) {
      const list = element('div', { attrs: { 'aria-live': 'polite' } })
      const pages = element('div')
      async function load(page) {
        list.replaceChildren(element('p', { text: '불러오는 중입니다.' }))
        try {
          const data = await service.histories(partner.bp_id, page)
          if (signal.aborted) return
          list.replaceChildren(dataGrid([
            { title: '일시', render: (row) => String(row.created_at || '').slice(0, 16) },
            { title: '처리자', render: (row) => row.created_by || '-' },
            { title: '구분', render: (row) => historyText(row).action },
            { title: '바뀐 내용', render: (row) => historyText(row).detail },
          ], data.content, { caption: '변경이력', emptyText: '변경이력이 없습니다.' }))
          renderPager(pages, { page, totalPages: Math.max(1, data.totalPages) }, load, signal)
        } catch (failure) {
          if (!signal.aborted) list.replaceChildren(element('p', { text: failure.message }))
        }
      }
      modal.open(`변경이력 - ${partner.bp_nm}(${partner.bp_code})`, element('div', {}, [list, pages]))
      void load(1)
    },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 네 가지 팝업을 공통 모달 하나로 띄운다. 값은 textContent 로만 넣는다.
 * [초보자 핵심 개념]
 * 1) Promise: 사용자의 선택을 기다렸다가 다음 일을 이어 간다.
 * 2) aria-live: 내용이 바뀌면 화면낭독기가 알려 준다.
 */
