/**
 * @fileName leave-screen.js
 * @description 휴가 신청(연차·반차), 내 연차 현황, 내 신청 현황·취소, 관리자 처리 대기 목록을 표시한다.
 * @see 내 업무 > 휴가관리 (MYW_LEAVE)
 * @중요기능 잔여일 표시, 신청 폼, 신청 목록·취소, (관리자) 승인·반려
 * @dependencies ../../features/leave/leave-service.js, ../../common/dom.js, ../../components/form/button.js
 *               ../../components/form/form-field.js, ../../components/kit/screen-kit.js
 * @연계API portal/leaves/balance, ?year=, 신청, {id}/cancel, pending, {id}/decision
 * @history 2026.12.28 연차 현황 한 줄 표시, 신청 폼 레이블·입력 같은 행, 요일 표시, 종료일 자동 입력
 * @history 2026.11.21 휴가 신청 폼 접근성·반응형 배치와 중복 제출 방지 개선
 * @history 2026.11.20 준비 중 화면을 실제 화면으로 교체
 */
import { createLeaveService, leaveStatusLabels, leaveTypes } from '../../features/leave/leave-service.js'
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { formField, formInput, inputControl, selectControl } from '../../components/form/form-field.js'
import { badge, createFeedback, dataGrid, pageHeader } from '../../components/kit/screen-kit.js'
import { getSession } from '../../core/auth/session.js'
import { createModal } from '../../components/ui/modal.js'

const typeLabel = (value) => leaveTypes.find((item) => item.value === value)?.label ?? value
const statusTone = (code) => ({ REJECTED: 'is-important', CANCELED: 'is-muted' }[code] ?? '')
/** 일수를 소수 첫째 자리까지 표시한다(0.5일 단위). */
const dayText = (value) => `${Number(value).toFixed(1)}일`
/** 'YYYY-MM-DD' 뒤에 요일을 붙인다. 예: 2026-12-28(월) */
const dateText = (value) => (value ? `${value}(${'일월화수목금토'[new Date(`${value}T00:00:00Z`).getUTCDay()]})` : '')
const periodText = (from, to) => (from === to ? dateText(from) : `${dateText(from)} ~ ${dateText(to)}`)

/**
 * @name mount
 * @param {Object} options - 컨테이너, 미리보기 여부, 취소 신호, 라우트, 공통 request
 * @returns {Function} 화면 종료 시 사용하는 정리 함수
 */
export function mount({ container, preview, signal, route, request }) {
  const service = createLeaveService({ request, preview, signal })
  const feedback = createFeedback()
  const formFeedback = createFeedback()
  const confirmModal = createModal()
  const year = new Date().getFullYear()
  let disposed = false
  let loadVersion = 0
  let submitting = false
  const headers = pageHeader(route, '연차·반차를 신청하고 잔여일과 신청 현황을 확인합니다. 일수는 주말·공휴일을 제외해 서버가 계산합니다.', preview)
  const visibleTitle = headers[0].querySelector('h1')
  if (visibleTitle) visibleTitle.className = 'leave-page-title'

  const balanceBox = element('div', { className: 'leave-balance-grid', attrs: { role: 'status', 'aria-live': 'polite' } })
  const requestStatus = selectControl('leave-status-filter', [
    { value: '', label: '전체 상태' },
    { value: 'REQUESTED', label: '승인 대기' },
    { value: 'APPROVED', label: '승인' },
    { value: 'REJECTED', label: '반려' },
    { value: 'CANCELED', label: '취소' },
  ])
  requestStatus.setAttribute('aria-label', '신청 상태')
  let allRows = []
  const typeSelect = selectControl('leave-type', leaveTypes, { value: 'ANNUAL', attrs: { required: '' } })
  const startInput = formInput('date', { id: 'leave-start', label: '시작일', attrs: { required: '' } })
  const endInput = formInput('date', { id: 'leave-end', label: '종료일', attrs: { 'aria-describedby': 'leave-end-hint' } })
  const reasonInput = formInput('text', { id: 'leave-reason', label: '신청 사유', attrs: { maxlength: '500', autocomplete: 'off', placeholder: '예) 병원 진료, 가족 행사' } })
  const calcNote = element('p', { className: 'leave-request__hint', attrs: { role: 'status', 'aria-live': 'polite' } })
  let calcVersion = 0
  const listBox = element('div')
  const pendingPanel = element('section', { className: 'panel', attrs: { hidden: '' } })
  const rejectInput = inputControl('text', { id: 'leave-reject', label: '반려 사유', attrs: { maxlength: '500', autocomplete: 'off' } })
  const endHint = element('p', { className: 'leave-request__hint', attrs: { id: 'leave-end-hint', 'aria-live': 'polite' } })
  const endField = formField('종료일', endInput)
  endField.append(endHint)
  const submitButton = element('button', { className: 'button', text: '휴가 신청', attrs: { type: 'submit' } })
  const form = element('form', { className: 'leave-request__form' }, [
    element('div', { className: 'leave-request__fields' }, [
      formField('휴가 유형', typeSelect),
      formField('시작일', startInput),
      endField,
      formField('신청 사유 *', reasonInput, { className: 'leave-request__reason leave-request__required' }),
    ]),
    element('p', {
      className: 'leave-request__notice',
      text: '* 표시는 필수입니다. 주말·공휴일은 차감하지 않으며, 반차는 시작일 하루만 신청됩니다.',
    }),
    calcNote,
    formFeedback.node,
    element('div', { className: 'leave-request__actions' }, [submitButton]),
  ])

  /** 반차는 하루만 신청하므로 종료일 입력을 비활성화한다. */
  const syncEndInput = () => {
    const annual = typeSelect.value === 'ANNUAL'
    endInput.disabled = !annual
    endInput.required = annual
    endField.classList.toggle('is-required', annual)
    endHint.textContent = annual ? '하루 휴가는 시작일만 고르면 자동 입력됩니다.' : '반차는 시작일에만 적용됩니다.'
  }
  /** 유형·기간이 정해지면 서버 규칙(주말·공휴일 제외, 잔여·중복)으로 차감 일수를 미리 보여 준다. 실패하면 안내만 지운다. */
  const refreshCalc = async () => {
    const version = ++calcVersion
    const startDate = startInput.value
    const endDate = typeSelect.value === 'ANNUAL' ? endInput.value : startInput.value
    if (!startDate || !endDate) { calcNote.textContent = ''; return }
    try {
      const result = await service.calc({ type: typeSelect.value, startDate, endDate })
      if (disposed || version !== calcVersion) return
      const warn = result.overlapped ? ' 이미 신청한 기간과 겹칩니다.' : (result.allowed ? '' : ' 잔여 연차가 부족합니다.')
      calcNote.textContent = `예상 차감 ${dayText(result.days)} · 신청 후 잔여 ${dayText(result.remainingAfter)}.${warn}`
    } catch {
      if (!disposed && version === calcVersion) calcNote.textContent = ''
    }
  }
  typeSelect.addEventListener('change', () => { syncEndInput(); void refreshCalc() }, { signal })
  startInput.addEventListener('change', () => {
    // 하루 휴가가 가장 흔하므로, 비어 있거나 시작일보다 이른 종료일은 시작일로 맞춘다.
    if (typeSelect.value === 'ANNUAL' && startInput.value && (!endInput.value || endInput.value < startInput.value)) endInput.value = startInput.value
    void refreshCalc()
  }, { signal })
  endInput.addEventListener('change', () => void refreshCalc(), { signal })
  form.addEventListener('submit', (event) => {
    event.preventDefault()
    void submit()
  }, { signal })
  requestStatus.addEventListener('change', () => renderHistory(), { signal })
  syncEndInput()

  /**
   * @description 연차 현황과 내 신청 목록을 서버에서 다시 읽어 표시한다.
   * @사용처 같은 파일의 신청·취소·처리 후, mount().
   */
  async function load() {
    const current = ++loadVersion
    try {
      const [balance, rows] = await Promise.all([service.balance(year), service.list(year)])
      if (disposed || signal?.aborted || current !== loadVersion) return
      allRows = rows
      balanceBox.replaceChildren(...[
        ['총 발생', balance.total, `${balance.year}년 발생 기준`, ''],
        ['사용·승인 예정', balance.used, '승인 및 사용 예정 포함', ''],
        ['결재 대기', balance.pending, '신청 가능 일수에서 차감', ' leave-balance-card--pending'],
        ['신청 가능', balance.remaining, '소멸 예정일은 인사 정책에 따름', ' leave-balance-card--available'],
      ].map(([label, days, note, tone]) => element('div', { className: `leave-balance-card${tone}`, attrs: { title: note } }, [element('span', { text: label }), element('strong', { text: dayText(days) })])))
      renderHistory()
    } catch (error) {
      if (!disposed && !signal?.aborted && current === loadVersion) {
        balanceBox.replaceChildren(element('div', { className: 'leave-balance-error', attrs: { role: 'alert' } }, [
          element('strong', { text: '연차 현황을 불러오지 못했습니다.' }),
          element('button', { className: 'button button-secondary', text: '다시 조회', attrs: { type: 'button' } }),
        ]))
        balanceBox.querySelector('button')?.addEventListener('click', () => void load(), { signal })
        feedback.show(error.message, true)
      }
    }
  }

  function renderHistory() {
    const status = requestStatus.value
    const rows = allRows.filter((row) => !status || row.status === status)
    listBox.replaceChildren(dataGrid([
        { title: '유형', render: (row) => typeLabel(row.type) },
        { title: '기간', render: (row) => periodText(row.startDate, row.endDate) },
        { title: '일수', render: (row) => dayText(row.days) },
        { title: '사유', render: (row) => row.reason ?? '' },
        { title: '상태', render: (row) => badge(leaveStatusLabels[row.status] ?? row.status, statusTone(row.status)) },
        { title: '처리 의견', render: (row) => row.decisionComment ?? '' },
        { title: '관리', render: (row) => (row.status === 'REQUESTED' || row.status === 'APPROVED'
          ? actionButton('취소', () => cancel(row.id), { className: 'text-button', signal }) : '') },
      ], rows, { caption: `${year}년 내 휴가 신청 현황`, emptyText: status ? '선택한 상태의 휴가 신청 내역이 없습니다.' : '휴가 신청 내역이 없습니다.' }))
  }

  /** 신청을 전송하고 목록을 새로 고친다. 입력 검증 오류는 메시지로 보여 준다. */
  async function submit() {
    if (submitting) return
    const requestData = {
      type: typeSelect.value,
      startDate: startInput.value,
      endDate: typeSelect.value === 'ANNUAL' ? endInput.value : startInput.value,
      reason: reasonInput.value,
    }
    if (!requestData.startDate) {
      formFeedback.show('시작일을 선택해 주세요.', true)
      startInput.focus()
      return
    }
    if (requestData.type === 'ANNUAL' && !requestData.endDate) {
      formFeedback.show('종료일을 선택해 주세요.', true)
      endInput.focus()
      return
    }
    if (requestData.endDate < requestData.startDate) {
      formFeedback.show('종료일은 시작일보다 빠를 수 없습니다.', true)
      endInput.focus()
      return
    }
    if (!requestData.reason.trim()) {
      formFeedback.show('신청 사유를 입력해 주세요.', true)
      reasonInput.focus()
      return
    }
    const typeName = typeLabel(requestData.type)
    const period = periodText(requestData.startDate, requestData.endDate)
    confirmModal.open('휴가 신청 확인', element('div', { className: 'leave-confirm' }, [
      element('p', { text: '아래 내용으로 휴가를 신청하시겠습니까?' }),
      element('dl', {}, [
        element('dt', { text: '휴가 종류' }),
        element('dd', { text: typeName }),
        element('dt', { text: '신청 기간' }),
        element('dd', { text: period }),
        element('dt', { text: '신청 사유' }),
        element('dd', { text: requestData.reason.trim() }),
      ]),
      element('div', { className: 'leave-confirm-actions' }, [
        actionButton('취소', () => confirmModal.close(), { signal, className: 'button button-secondary' }),
        element('button', { className: 'button', text: '결재 요청', attrs: { type: 'button' } }),
      ]),
    ]))
    const confirmButton = confirmModal.element.querySelector('.leave-confirm-actions .button:last-child')
    confirmButton?.addEventListener('click', () => {
      confirmModal.close()
      void submitConfirmed(requestData)
    }, { signal, once: true })
  }

  async function submitConfirmed(requestData) {
    if (submitting) return
    submitting = true
    submitButton.disabled = true
    submitButton.textContent = '신청 중...'
    form.setAttribute('aria-busy', 'true')
    formFeedback.show('휴가 신청을 처리하고 있습니다.')
    try {
      await service.create(requestData)
      if (disposed || signal?.aborted) return
      formFeedback.show('휴가를 신청했습니다. 승인 결과는 신청 현황에서 확인해 주세요.')
      if (reasonInput.value === requestData.reason) reasonInput.value = ''
      await load()
    } catch (error) {
      if (!disposed && !signal?.aborted) formFeedback.show(error.message || '휴가를 신청하지 못했습니다.', true)
    } finally {
      submitting = false
      submitButton.disabled = false
      submitButton.textContent = '휴가 신청'
      form.removeAttribute('aria-busy')
    }
  }

  /** 내 신청을 취소한다(처리 전 또는 시작 전 승인 건만 서버가 허용). */
  async function cancel(id) {
    const row = allRows.find((item) => String(item.id) === String(id))
    if (!globalThis.confirm(`선택한 휴가 신청 1건을 취소하시겠습니까?\n기간: ${row ? `${row.startDate} ~ ${row.endDate}` : ''}`)) return
    try {
      await service.cancel(id)
      if (disposed) return
      feedback.show('신청을 취소했습니다.')
      await load()
    } catch (error) {
      if (!disposed && !signal?.aborted) feedback.show(error.message, true)
    }
  }

  /**
   * @description 처리 대기 목록(관리자)을 조회한다. 관리자가 아니면 서버가 403 을 주므로 패널을 숨긴 채 둔다.
   * @사용처 같은 파일의 mount(), 승인·반려 후.
   */
  async function loadPending() {
    // 일반 사용자가 매번 403 을 받아 접근 거부 로그가 쌓이지 않도록, 관리자 역할일 때만 요청한다(권한 판단은 서버가 다시 한다)
    if (preview || !getSession().user?.roles?.includes('SYS_ADMIN')) return
    try {
      const rows = await service.pending()
      if (disposed) return
      pendingPanel.hidden = false
      pendingPanel.replaceChildren(
        element('div', { className: 'panel-heading' }, [element('h2', { text: '처리 대기 신청 (관리자)' })]),
        formField('반려 사유', rejectInput),
        dataGrid([
          { title: '신청자', render: (row) => row.applicantName ?? '' },
          { title: '유형', render: (row) => typeLabel(row.type) },
          { title: '기간', render: (row) => periodText(row.startDate, row.endDate) },
          { title: '일수', render: (row) => dayText(row.days) },
          { title: '처리', render: (row) => element('span', {}, [
            actionButton('승인', () => decide(row.id, 'APPROVE'), { className: 'text-button', signal }),
            actionButton('반려', () => decide(row.id, 'REJECT'), { className: 'text-button', signal }),
          ]) },
        ], rows, { caption: '처리 대기 휴가 신청', emptyText: '처리할 신청이 없습니다.' }),
      )
    } catch {
      // 관리자가 아니면 이 패널은 보이지 않는다(서버 403). 일반 사용자 화면에는 오류를 표시하지 않는다.
      if (!disposed) pendingPanel.hidden = true
    }
  }

  /** 승인·반려를 처리하고 두 목록을 새로 고친다. */
  async function decide(id, decision) {
    try {
      await service.decide(id, decision, rejectInput.value)
      if (disposed) return
      feedback.show(decision === 'APPROVE' ? '승인했습니다.' : '반려했습니다.')
      rejectInput.value = ''
      await Promise.all([load(), loadPending()])
    } catch (error) {
      if (!disposed && !signal?.aborted) feedback.show(error.message, true)
    }
  }

  container.append(element('div', { className: 'portal-page leave-page' }, [
    ...headers,
    feedback.node,
    element('section', { className: 'panel leave-balance-panel' }, [element('div', { className: 'panel-heading' }, [element('h2', { text: '내 연차 현황' })]), balanceBox]),
    element('div', { className: 'leave-request-layout' }, [
      element('section', { className: 'panel leave-request' }, [
        element('div', { className: 'panel-heading' }, [element('h2', { text: '휴가 신청' })]),
        form,
      ]),
      element('section', { className: 'panel leave-history-panel' }, [
        element('div', { className: 'panel-heading' }, [element('h2', { text: '내 휴가 신청 내역' }), element('span', { className: 'muted', text: `${year}년` })]),
        element('div', { className: 'leave-history-filter' }, [requestStatus, actionButton('새로고침', () => void load(), { className: 'button button-secondary', signal })]),
        listBox,
      ]),
    ]),
    pendingPanel,
    confirmModal.element,
  ]))

  const mobileCollapsed = window.matchMedia('(width <= 48rem)').matches
  if (mobileCollapsed) document.documentElement.classList.add('sidebar-collapsed')

  void load()
  void loadPending()
  return () => {
    disposed = true
    loadVersion++
    if (confirmModal.element.open) confirmModal.close()
    if (mobileCollapsed) document.documentElement.classList.remove('sidebar-collapsed')
  }
}

/*
 * [코드 리뷰]
 * - 기능: 휴가 신청·현황·취소와 관리자 승인·반려. 흐름: 폼 → service.create(검증) → 서버가 일수 계산 → load 로 목록·잔여 갱신.
 * - 개선점: 처리 대기 패널은 관리자 여부를 서버 403 으로 판단한다(화면에서 권한을 추측하지 않는다). TODO:[개선안] 전자결재 연계 시 이 패널은 결재함으로 이동.
 * [초보자 핵심 개념]
 * 1) Promise.all: 잔여 현황과 신청 목록을 동시에 요청해 대기 시간을 줄인다.
 * 2) 서버 권한: 승인 버튼이 보이는지는 편의일 뿐이고, 승인 권한은 서버가 매번 확인한다.
 */
