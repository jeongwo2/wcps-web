/**
 * @fileName req-sub-screen.js
 * @description 권한·업무 결재 문서를 작성하고 결재선을 지정해 상신한다.
 * @see 승인·결재 > 결재 작성 (APR_REQ_SUB)
 * @중요기능 결재 유형·내용 입력, 결재선 순서 지정, 임시저장·상신
 * @dependencies ../../features/portal/portal-service.js, ../../common/dom.js
 *               ../../components/form/button.js, ../../components/form/form-field.js
 *               ../../components/kit/screen-kit.js
 * @연계API GET/POST platform/approvals, platform/approvals/approvers
 * @history 2026.11.14 화면 신규 구현
 * @history 2026.11.16 WCPS 전자결재 API 연계
 * @history 2026.12.28 금액 "240만" 입력, 빠진 항목 안내, 지난 문서 가져오기, 양식 검색, 중복 금액칸 제거
 */
import { APPROVAL_TYPES, createPortalService } from '../../features/portal/portal-service.js'
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { formInput, inputControl, selectControl, wrappedFormField } from '../../components/form/form-field.js'
import { createFeedback, dataGrid, pageHeader } from '../../components/kit/screen-kit.js'
import { createModal } from '../../components/ui/modal.js'
import { parseAmount } from '../../features/approval-draft/amount.js'
import { toChoseong } from '../amm/menu-tree/dialogs.js'
import { getSession } from '../../core/auth/session.js'
import { approvalGuide } from './approval-guide.js'
import { createApprovalLineApi } from '../../features/approval-lines/approval-line-api.js'

const MAX_LINE = 5

function toKoreanAmount(value) {
  if (!Number.isFinite(value) || value <= 0) return ''
  const numberToKorean = (number) => {
    const digits = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구']
    const units = ['', '십', '백', '천']
    return String(number).padStart(4, '0').split('').map((digit, index) => {
      const count = Number(digit)
      if (!count) return ''
      if (index === 3 && count === 1) return units[0]
      return `${count === 1 && index > 0 ? '' : digits[count]}${units[3 - index]}`
    }).join('')
  }
  let remainder = Math.trunc(value)
  const parts = []
  const 조 = Math.floor(remainder / 1000000000000)
  remainder %= 1000000000000
  const 억 = Math.floor(remainder / 100000000)
  remainder %= 100000000
  const 만 = Math.floor(remainder / 10000)
  remainder %= 10000
  if (조) parts.push(`${numberToKorean(조)}조`)
  if (억) parts.push(`${numberToKorean(억)}억`)
  if (만) parts.push(`${numberToKorean(만)}만`)
  if (remainder) parts.push(numberToKorean(remainder))
  return `${parts.join('')} 원`
}

/**
 * @name mount
 * @param {Object} options - 컨테이너, 미리보기 여부, 취소 신호, 이동 함수와 라우트
 * @returns {Function} 화면 종료 시 사용하는 정리 함수
 */
export function mount({ container, preview, signal, route, navigate, request }) {
  const service = createPortalService({ preview, request, signal })
  const feedback = createFeedback()
  const confirmModal = createModal()
  const draftModal = createModal()
  const lineModal = createModal()
  const previewModal = createModal()
  const allFormsModal = createModal()
  const lineFeedback = createFeedback()
  const state = { approvers: [], line: [], lineTypes: new Map(), forms: [], quickFormCodes: [], recentForms: [], formDataByCode: new Map(), draftId: null, draftVersion: null }
  let disposed = false
  let submitting = false
  let dirty = false
  let revision = 0
  const markDirty = () => { dirty = true; revision++ }
  const authorInfo = element('span', { className: 'approval-draft-static', text: getSession().user?.name || '현재 사용자' })

  const controls = {
    type: selectControl('req-type', APPROVAL_TYPES, { attrs: { 'aria-label': '결재 유형' } }),
    title: formInput('text', { id: 'req-title', attrs: { maxlength: '100', required: '' } }),
    urgent: inputControl('checkbox', { id: 'req-urgent', label: '긴급 문서' }),
    department: selectControl('req-department', [{ value: '', label: '소속 부서 조회 중' }], { attrs: { 'aria-label': '기안부서', required: '' } }),
    content: element('textarea', { className: 'form-control', attrs: { id: 'req-content', 'aria-label': '내용', maxlength: '2000', rows: '8', required: '' } }),
    approver: selectControl('req-approver', [{ value: '', label: '결재자 선택' }], { attrs: { 'aria-label': '결재자 선택' } }),
  }
  const lineBox = element('div')
  const savedStatus = element('span', { className: 'muted', text: preview ? '미리보기에서는 자동 저장되지 않습니다.' : '제목과 본문을 작성하면 60초마다 임시저장됩니다.', attrs: { 'aria-live': 'polite' } })
  const retention = element('span', { text: '선택한 양식 기준' })
  const lineSummary = element('div', { className: 'approval-line-summary', attrs: { 'aria-label': '현재 결재선' } })
  const references = element('p', { className: 'approval-line-references' })
  const lineType = selectControl('req-line-type', [{ value: 'APPR', label: '결재' }, { value: 'AGREE', label: '합의' }, { value: 'REVIEW', label: '검토' }, { value: 'CC', label: '참조' }])
  lineType.disabled = preview
  let lineSnapshot
  const lineStore = preview ? null : createApprovalLineApi({ request, signal })
  const savedLine = selectControl('req-my-line', [{ value: '', label: '내 결재선 선택' }])
  savedLine.addEventListener('change', () => void applySavedLine(), { signal })
  const lineSignature = () => JSON.stringify(state.line.map(id => [id, state.lineTypes.get(id)?.type]))
  const formsBox = element('div', { className: 'approval-form-choices', attrs: { role: 'group', 'aria-label': '결재 양식' } })
  const recentForms = element('div', { className: 'approval-draft-recent-forms', attrs: { role: 'group', 'aria-label': '최근 사용 양식' } })
  formsBox.append(recentForms)
  const allFormsButton = actionButton('전체 양식 찾기', () => openAllForms(), { signal, className: 'button button-secondary', attrs: { disabled: '' } })
  const formSelect = selectControl('req-form', [{ value: '', label: '양식 없이 작성' }])
  const formInfo = element('p', { className: 'muted', text: '양식을 선택하면 해당 양식의 기준을 확인할 수 있습니다.' })
  const retryForms = actionButton('양식 다시 조회', () => void loadForms(), { signal, className: 'button button-secondary', attrs: { hidden: '' } })
  const leaveType = selectControl('req-leave-type', [{ value: 'ANNUAL', label: '연차' }, { value: 'HALF_AM', label: '오전 반차' }, { value: 'HALF_PM', label: '오후 반차' }])
  const leaveStart = formInput('date', { id: 'req-leave-start', })
  const leaveEnd = formInput('date', { id: 'req-leave-end', })
  const formFields = element('div', { className: 'detail-form-grid', attrs: { hidden: '' } }, [wrappedFormField('휴가 종류', leaveType), wrappedFormField('휴가 시작일', leaveStart), wrappedFormField('휴가 종료일', leaveEnd)])
  const amount = formInput('text', { id: 'req-amount', attrs: { inputmode: 'numeric', maxlength: '15', placeholder: '예: 2,400,000 또는 240만' } })
  const scheduleDate = formInput('date', { id: 'req-schedule-date' })
  const account = formInput('text', { id: 'req-account', attrs: { maxlength: '100' } })
  const addButton = actionButton('결재선 추가', () => addApprover(), { signal, className: 'button button-secondary' })
  const draftButton = actionButton('임시저장', () => void submit(true), { signal, className: 'button button-secondary' })
  const titleCount = element('span', { className: 'approval-draft-count', text: '0/100', attrs: { 'aria-live': 'polite' } })
  const contentCount = element('span', { className: 'approval-draft-count', text: '0/2,000자', attrs: { 'aria-live': 'polite' } })
  const amountKorean = element('span', { className: 'approval-draft-amount-korean', text: '' })
  const attachmentInput = element('input', { attrs: { type: 'file', multiple: '', accept: '.pdf,.hwp,.hwpx,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.zip', hidden: '' } })
  const attachmentList = element('div', { className: 'approval-draft-attachment-list', attrs: { 'aria-live': 'polite' } })
  const attachmentCount = element('span', { className: 'approval-draft-attachment-count', text: '첨부파일 연결 준비 중' })
  const attachmentFiles = []
  controls.title.addEventListener('input', () => { titleCount.textContent = `${controls.title.value.length}/100`; markDirty() }, { signal })
  controls.content.addEventListener('input', () => { contentCount.textContent = `${controls.content.value.length.toLocaleString('ko-KR')}/2,000자`; markDirty() }, { signal })
  // 숫자만 입력하는 동안에는 쉼표를 넣고, "240만"처럼 단위를 쓰면 칸을 벗어날 때 숫자로 바꾼다.
  const showAmount = (won) => {
    amount.value = won ? won.toLocaleString('ko-KR') : ''
    amountKorean.textContent = won ? toKoreanAmount(won) : ''
  }
  amount.addEventListener('input', () => {
    if (!/[억만.]/.test(amount.value)) showAmount(Number(amount.value.replace(/[^\d]/g, '')))
    markDirty()
  }, { signal })
  amount.addEventListener('change', () => showAmount(parseAmount(amount.value)), { signal })

  function formatFileSize(bytes) {
    if (!bytes) return '0KB'
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)}MB`
    return `${Math.max(1, Math.ceil(bytes / 1024))}KB`
  }

  function renderAttachments() {
    attachmentCount.textContent = `첨부 ${attachmentFiles.length}/10개 · ${formatFileSize(attachmentFiles.reduce((sum, file) => sum + file.size, 0))} / 개당 50MB`
    attachmentList.replaceChildren(...attachmentFiles.map((file, index) => element('div', { className: 'approval-draft-attachment-item' }, [
      element('span', { className: 'approval-draft-attachment-name', text: file.name }),
      element('span', { className: 'muted', text: formatFileSize(file.size) }),
      element('span', { className: 'approval-draft-attachment-state', text: '추가됨' }),
      actionButton('위로', () => moveAttachment(index, -1), { signal, className: 'button button-secondary', attrs: { disabled: index === 0 ? '' : undefined } }),
      actionButton('아래로', () => moveAttachment(index, 1), { signal, className: 'button button-secondary', attrs: { disabled: index === attachmentFiles.length - 1 ? '' : undefined } }),
      actionButton('삭제', () => removeAttachment(index), { signal, className: 'text-button danger-link' }),
    ])))
  }
  function moveAttachment(index, delta) {
    const target = index + delta
    if (target < 0 || target >= attachmentFiles.length) return
    ;[attachmentFiles[index], attachmentFiles[target]] = [attachmentFiles[target], attachmentFiles[index]]
    markDirty()
    renderAttachments()
  }
  function removeAttachment(index) {
    attachmentFiles.splice(index, 1)
    markDirty()
    renderAttachments()
  }
  attachmentInput.addEventListener('change', () => {
    for (const file of attachmentInput.files || []) {
      if (attachmentFiles.length >= 10) break
      if (file.size > 50 * 1024 * 1024) { feedback.show(`${file.name}: 개당 50MB를 초과할 수 없습니다.`, true); continue }
      attachmentFiles.push(file)
    }
    attachmentInput.value = ''
    markDirty()
    renderAttachments()
  }, { signal })

  const missingBox = element('div', { className: 'approval-draft-missing', attrs: { 'aria-live': 'polite' } })
  /** 결재 요청에 필요한데 비어 있는 항목. 버튼은 잠그지 않고 무엇이 빠졌는지만 알려 준다. */
  function renderMissing() {
    const hasApprover = state.line.some((id) => state.lineTypes.get(id)?.type !== 'CC')
    const missing = [
      !controls.title.value.trim() && ['제목', () => controls.title.focus()],
      !controls.content.value.trim() && ['본문', () => controls.content.focus()],
      !hasApprover && ['결재선', () => openLine()],
    ].filter(Boolean)
    missingBox.replaceChildren(...(missing.length
      ? [element('span', { text: `빠진 항목 ${missing.length}개:` }), ...missing.map(([label, focus]) => actionButton(label, focus, { signal, className: 'text-button' }))]
      : []))
  }

  /** 내 지난 문서의 제목·본문만 가져온다. 첨부와 결재선은 그대로 둔다. */
  async function openPastDocuments() {
    try {
      const rows = (await service.listMyApprovals({})).filter((row) => row.status !== 'DRAFT').slice(0, 10)
      if (disposed) return
      const use = async (row) => {
        try {
          const item = service.getApproval ? await service.getApproval(row.id) : row
          if (disposed) return
          if ((controls.title.value.trim() || controls.content.value.trim()) && !globalThis.confirm('작성 중인 제목과 본문을 덮어쓸까요?')) return
          controls.title.value = item.title || ''
          controls.content.value = item.content || ''
          controls.title.dispatchEvent(new Event('input', { bubbles: true }))
          controls.content.dispatchEvent(new Event('input', { bubbles: true }))
          draftModal.close()
          feedback.show('지난 문서의 제목과 본문을 가져왔습니다. 내용을 확인해 고쳐 주세요.')
        } catch (error) { if (!disposed) feedback.show(error.message, true) }
      }
      draftModal.open('지난 문서에서 가져오기', element('div', {}, rows.length
        ? rows.map((row) => actionButton(row.title, () => void use(row), { signal, className: 'button button-secondary' }))
        : [element('p', { text: '가져올 지난 문서가 없습니다.' })]))
    } catch (error) { if (!disposed) feedback.show(error.message, true) }
  }

  const form = element('form', { className: 'approval-draft-form', attrs: { 'aria-label': '결재 문서 작성', novalidate: '' } }, [
    element('section', { className: 'approval-draft-form-tabs' }, [
      element('div', { className: 'approval-form-tab-title', text: '양식' }),
      formsBox,
      allFormsButton,
    ]),
    element('div', { className: 'approval-draft-overview' }, [
      element('section', { className: 'panel approval-draft-section approval-draft-info' }, [
        element('h2', { text: '기안 정보' }),
        wrappedFormField('작성자', authorInfo),
        wrappedFormField('기안부서', controls.department),
        wrappedFormField('작성일', element('span', { className: 'approval-draft-static', text: new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short' }).format(new Date()) })),
        wrappedFormField('보존연한', retention),
        wrappedFormField('긴급 결재', element('label', { className: 'approval-draft-check' }, [controls.urgent, element('span', { text: '긴급 결재로 요청' })])),
      ]),
      element('section', { className: 'panel approval-draft-section approval-draft-line' }, [
        element('div', { className: 'panel-heading' }, [
          element('h2', { text: '결재선' }),
          actionButton('결재선 지정', () => openLine(), { signal, className: 'button button-secondary' }),
        ]),
        element('p', { className: 'approval-line-hint', text: '기안부서와 양식에 맞는 결재선을 확인한 뒤 요청해 주세요.' }),
        lineSummary,
        references,
      ]),
    ]),
    element('section', { className: 'panel approval-draft-section approval-draft-document' }, [
      element('h2', { text: '문서 작성' }),
      actionButton('지난 문서에서 가져오기', () => void openPastDocuments(), { signal, className: 'button button-secondary' }),
      element('div', { className: 'approval-title-field' }, [
        wrappedFormField('제목', controls.title),
        titleCount,
      ]),
      element('div', { className: 'approval-body-field' }, [
        controls.content,
        contentCount,
      ]),
      element('div', { className: 'approval-draft-expense-grid' }, [
        element('div', { className: 'approval-draft-amount-field' }, [
          wrappedFormField('금액', amount),
          amountKorean,
        ]),
        wrappedFormField('집행 예정일', scheduleDate),
        wrappedFormField('계정과목', account),
      ]),
      formFields,
    ]),
    element('section', { className: 'panel approval-draft-section approval-draft-attachment' }, [
      element('h2', { text: '첨부' }),
      element('div', { className: 'approval-attachment-toolbar' }, [
        attachmentCount,
        actionButton('파일 선택', () => attachmentInput.click(), { signal, className: 'button button-secondary', attrs: { disabled: '', title: '첨부파일 저장 기능이 연결되지 않았습니다.' } }),
        attachmentInput,
      ]),
      attachmentList,
      element('p', { className: 'muted', text: '첨부파일 저장 기능이 연결되지 않아 현재는 파일을 추가할 수 없습니다.' }),
    ]),
    element('div', { className: 'approval-draft-actions' }, [
      missingBox,
      savedStatus,
      ...(navigate ? [actionButton('취소', () => { if (!dirty || globalThis.confirm('작성 중인 내용을 나가시겠습니까? 저장되지 않은 변경 사항은 사라집니다.')) navigate('/pages/apr/box-done.html') }, { signal, className: 'button button-secondary' })] : []),
      actionButton('미리보기', () => openPreview(), { signal, className: 'button button-secondary' }),
      draftButton,
      element('button', { className: 'button', text: '결재 요청', attrs: { type: 'submit' } }),
    ]),
    previewModal.element,
    allFormsModal.element,
  ])

  const headers = pageHeader(route, '권한 신청과 업무 요청을 결재 문서로 작성하여 결재를 요청합니다.', preview)
  const pageTitle = headers[0].querySelector('h1')
  if (pageTitle) pageTitle.className = 'approval-draft-page-title'
  headers[0].append(element('div', { className: 'toolbar-group approval-draft-header-actions' }, [
    ...(!preview && service.getApproval ? [actionButton('임시저장함', () => void openDrafts(), { signal, className: 'button button-secondary' })] : []),
  ]))
  container.append(element('div', { className: 'portal-page approval-draft-page' }, [
    ...headers,
    approvalGuide('APR_REQ_SUB'),
    element('hr', { className: 'approval-draft-divider' }),
    feedback.node,
    form, confirmModal.element, draftModal.element, lineModal.element,
  ]))

  /**
   * @description 저장해 둔 내 결재선을 현재 결재선에 채운다. 사용할 수 없는 구성원이 있으면 적용하지 않는다.
   * @사용처 '내 결재선' 선택 상자의 change 이벤트.
   */
  async function applySavedLine() {
    const line = lineStore.lines().find(item => String(item.id) === savedLine.value)
    if (!line) return
    try {
      const { members } = await lineStore.detail(line)
      // [주의] 조회 중 창을 닫았거나 다른 결재선을 골랐으면 늦게 온 응답을 버린다
      if (disposed || !lineModal.element.open || String(line.id) !== savedLine.value) return
      if (members.length > MAX_LINE) return lineFeedback.show(`기안 결재선은 최대 ${MAX_LINE}명입니다. 결재선 인원을 확인해 주세요.`, true)
      if (members.some(member => !state.approvers.some(user => user.id === member.personId))) {
        return lineFeedback.show('지금 지정할 수 없는 사람이 있습니다. 결재선·대결 관리에서 확인해 주세요.', true)
      }
      const codes = { 결재: 'APPR', 합의: 'AGREE', 참조: 'CC' }
      state.line = members.map(member => member.personId)
      state.lineTypes = new Map(members.map(member => [member.personId, { type: codes[member.type], delegate: false }]))
      state.myLine = { id: line.id, signature: lineSignature() }
      markDirty()
      lineFeedback.show('')
      renderLine()
    } catch (error) {
      if (!disposed) lineFeedback.show(error.message, true)
    }
  }

  /**
   * @description 선택 결재자를 중복 여부 확인 후 현재 결재선에 추가한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  function addApprover() {
    const id = Number(controls.approver.value)
    if (!id) return lineFeedback.show('추가할 결재자를 선택해 주세요.', true)
    if (state.line.includes(id)) return lineFeedback.show('이미 추가한 결재자입니다.', true)
    if (state.line.length >= MAX_LINE) return lineFeedback.show(`결재선은 최대 ${MAX_LINE}명까지 지정할 수 있습니다.`, true)
    state.line.push(id)
    if (!preview) state.lineTypes.set(id, { type: lineType.value, delegate: false })
    markDirty()
    controls.approver.value = ''
    lineFeedback.show('')
    renderLine()
  }

  /**
   * @description 결재선의 결재자와 순서 변경·삭제 동작을 표시한다.
   * @사용처 같은 파일의 addApprover(), move(), 이벤트·목록 콜백.
   */
  function renderLine() {
    const typeNames = { APPR: '결재', AGREE: '합의', REVIEW: '검토', CC: '참조' }
    const stamp = (label, name, info = '') => element('div', { className: 'approval-line-chip' }, [element('span', { text: label }), element('strong', { text: name }), element('small', { text: info || ' ' })])
    const approvers = state.line.filter(id => state.lineTypes.get(id)?.type !== 'CC')
    lineSummary.replaceChildren(stamp('기안', getSession().user?.name || '현재 사용자'), ...(!approvers.length ? [stamp('결재', '지정 필요')] : approvers.map((id, index) => {
      const person = state.approvers.find(user => user.id === id)
      const type = state.lineTypes.get(id)?.type || 'APPR'
      return stamp(type === 'APPR' && index === approvers.length - 1 ? '최종결재' : typeNames[type], person?.name || `사용자 ${id}`, [person?.dept, person?.position].filter(Boolean).join(' · '))
    })))
    const names = state.line.filter(id => state.lineTypes.get(id)?.type === 'CC').map(id => state.approvers.find(user => user.id === id)?.name || `사용자 ${id}`)
    references.textContent = `참조: ${names.length ? names.join(', ') : '지정된 참조자 없음'}`
    /**
     * @description 선택한 결재자의 위치를 바꿔 결재선 순서를 갱신한다.
     * @사용처 같은 파일의 이벤트·목록 콜백.
     */
    const move = (index, delta) => {
      const target = index + delta
      if (target < 0 || target >= state.line.length) return
      ;[state.line[index], state.line[target]] = [state.line[target], state.line[index]]
      markDirty()
      renderLine()
    }
    /**
     * @description 선택 식별자에 대응하는 결재자 표시값을 찾는다.
     * @사용처 같은 파일의 render().
     */
    const person = (id) => state.approvers.find((user) => user.id === id)
    lineBox.replaceChildren(dataGrid([
      { title: '순서', /**
         * @description 「순서」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderLine() 내부 dataGrid()의 render 옵션.
         */
        
         render: (id) => String(state.line.indexOf(id) + 1) },
      { title: '결재자', /**
         * @description 「결재자」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderLine() 내부 dataGrid()의 render 옵션.
         */
        
         render: (id) => person(id)?.name || '' },
      { title: '구분', render: id => typeNames[state.lineTypes.get(id)?.type || 'APPR'] },
      { title: '부서·직급', /**
         * @description 「부서·직급」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderLine() 내부 dataGrid()의 render 옵션.
         */
        
         render: (id) => `${person(id)?.dept || ''} ${person(id)?.position || ''}`.trim() },
      { title: '관리', /**
         * @description 「관리」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderLine() 내부 dataGrid()의 render 옵션.
         */
        
         render: (id) => {
        const index = state.line.indexOf(id)
        return element('span', { className: 'toolbar-group' }, [
          actionButton('위로', () => move(index, -1), { signal }),
          actionButton('아래로', () => move(index, 1), { signal }),
          actionButton('제거', () => { state.line.splice(index, 1); state.lineTypes.delete(id); markDirty(); renderLine() }, { signal, className: 'text-button danger-link' }),
        ])
      } },
    ], state.line, { emptyText: '결재선을 지정해 주세요.' }))
    renderMissing()
  }

  function openLine() {
    lineSnapshot = { line: [...state.line], types: new Map(state.lineTypes), dirty, revision }
    lineFeedback.show('')
    const body = element('div', {}, [element('p', { className: 'muted', text: `결재자와 유형을 선택하고 추가하세요. 최대 ${MAX_LINE}명까지 지정할 수 있습니다.` }), lineFeedback.node,
      ...(lineStore ? [wrappedFormField('내 결재선 불러오기', savedLine)] : []),
      element('div', { className: 'toolbar-group' }, [controls.approver, wrappedFormField('결재 유형', lineType), addButton]), lineBox,
      element('div', { className: 'modal-actions' }, [actionButton('취소', () => lineModal.close(), { signal, className: 'button button-secondary' }), actionButton('결재선 적용', () => { lineSnapshot = null; lineModal.close(); renderLine() }, { signal, className: 'button' })])])
    savedLine.value = ''
    lineModal.open('결재선 지정', body)
  }
  lineModal.element.addEventListener('close', () => {
    if (lineSnapshot) { state.line = lineSnapshot.line; state.lineTypes = lineSnapshot.types; dirty = lineSnapshot.dirty; revision = lineSnapshot.revision; lineSnapshot = null; renderLine() }
  }, { signal })

  /**
   * @description 기안 입력과 결재선을 모아 임시 저장 또는 상신을 처리한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  async function submit(draft) {
    if (disposed || signal?.aborted || submitting) return
    if (!controls.department.value) return feedback.show('기안부서를 확인할 수 없습니다. 다시 조회해 주세요.', true)
    submitting = true
    const savedRevision = revision
    form.setAttribute('aria-busy', 'true')
    const buttonStates = [...form.querySelectorAll('button')].map(button => [button, button.disabled])
    buttonStates.forEach(([button]) => { button.disabled = true })
    try {
      const selectedForm = state.forms.find(item => item.code === formSelect.value)
      const input = {
        type: controls.type.value, title: controls.title.value, content: controls.content.value,
        draftDeptId: preview ? null : Number(controls.department.value),
        urgent: controls.urgent.checked, line: [...state.line],
        ...(state.lineTypes.size ? { lines: state.line.map(id => ({ userId: id, type: state.lineTypes.get(id)?.type || 'APPR', delegate: Boolean(state.lineTypes.get(id)?.delegate) })) } : {}),
        // 불러온 뒤 구성원·유형·순서를 바꾸지 않았을 때만 그 결재선의 사용으로 센다
        ...(state.myLine?.signature === lineSignature() ? { myLineId: state.myLine.id } : {}),
        ...(selectedForm ? { formCode: selectedForm.code } : {}),
        ...(selectedForm && state.formDataByCode.has(selectedForm.code) ? { formData: { ...state.formDataByCode.get(selectedForm.code) } } : {}),
        ...(selectedForm?.bizLinkType === 'LEAVE' ? { formData: { ...(state.formDataByCode.get(selectedForm.code) || {}), type: leaveType.value, startDate: leaveStart.value, endDate: leaveEnd.value } } : {}),
        ...(selectedForm?.code === 'EXPENSE' ? { formData: { ...(state.formDataByCode.get(selectedForm.code) || {}), amount: amount.value ? Number(amount.value.replace(/[^\d]/g, '')) : null, account: account.value.trim() } } : {}),
      }
      const result = state.draftId ? await service.updateApprovalDraft(state.draftId, state.draftVersion, input, draft) : await service.submitApproval(input, draft)
      if (disposed) return
      if (draft) { if (service.updateApprovalDraft) { state.draftId = result.id; state.draftVersion = result.version } dirty = revision !== savedRevision; savedStatus.textContent = dirty ? '저장 후 변경된 내용이 있습니다.' : `임시저장됨 (${new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit' }).format(new Date())})`; return feedback.show(dirty ? '임시저장 후 변경된 내용이 있습니다. 다시 저장해 주세요.' : '임시저장했습니다. 기안·완료함에서 확인할 수 있습니다.') }
      feedback.show(`결재를 요청했습니다. (문서번호 ${result.id})`)
      navigate?.('/pages/apr/box-done.html')
    } catch (error) {
      if (!disposed) feedback.show(error.message, true)
    } finally {
      submitting = false
      if (!disposed && !signal?.aborted) {
        form.removeAttribute('aria-busy')
        buttonStates.forEach(([button, disabled]) => { button.disabled = disabled })
      }
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault()
    if (submitting || confirmModal.element.open) return
    if (!controls.title.value.trim()) { feedback.show('제목을 입력해 주세요.', true); controls.title.focus(); return }
    if (!controls.content.value.trim()) { feedback.show('내용을 입력해 주세요.', true); controls.content.focus(); return }
    if (!state.line.some(id => state.lineTypes.get(id)?.type !== 'CC')) { feedback.show('결재 또는 합의 담당자를 한 명 이상 지정해 주세요.', true); return }
    if (state.forms.find(item => item.code === formSelect.value)?.bizLinkType === 'LEAVE' && (!leaveStart.value || !leaveEnd.value || leaveStart.value > leaveEnd.value)) { feedback.show('휴가 시작일과 종료일을 확인해 주세요.', true); leaveStart.focus(); return }
    const labels = state.line.map(id => state.approvers.find(user => user.id === id)?.name || '결재자')
    const body = element('div', {}, [element('p', { text: '아래 내용으로 결재를 요청하시겠습니까?' }),
      element('p', { text: `결재 양식: ${state.forms.find(item => item.code === formSelect.value)?.name || '양식 없이 작성'}` }),
      element('p', { text: `문서 제목: ${controls.title.value}` }), element('p', { text: `결재 경로: ${labels.join(' → ')}` }),
      ...(/첨부|견적|영수증/.test(controls.content.value) ? [element('p', { className: 'notice', text: '본문에 첨부 관련 표현이 있습니다. 현재 이 화면에서는 첨부파일을 연결할 수 없습니다.' })] : []),
      element('div', { className: 'modal-actions' }, [actionButton('취소', () => confirmModal.close(), { signal, className: 'button button-secondary' }), actionButton('결재 요청하기', () => { confirmModal.close(); void submit(false) }, { signal, className: 'button' })])])
    confirmModal.open('결재 요청 확인', body)
  }, { signal })

  function renderForms() {
    const current = formSelect.value
    formSelect.replaceChildren(element('option', { text: '양식 없이 작성', attrs: { value: '' } }), ...state.forms.map(item => element('option', { text: item.name, attrs: { value: item.code } })))
    formSelect.value = state.forms.some(item => item.code === current) ? current : ''
    const quickForms = state.quickFormCodes.length ? state.quickFormCodes.map(code => state.forms.find(item => item.code === code)).filter(Boolean) : state.forms.slice(0, 5)
    const choices = quickForms.map(item => actionButton(item.name, () => selectFormCode(item.code), { signal, className: 'button button-secondary', attrs: { 'aria-pressed': String(item.code === formSelect.value) } }))
    // 최근 사용은 지출 결의서와 함께 찾도록 그 버튼 뒤에 둔다.
    const expenseIndex = quickForms.findIndex(item => item.code === 'EXPENSE')
    choices.splice(expenseIndex < 0 ? choices.length : expenseIndex + 1, 0, recentForms)
    formsBox.replaceChildren(...choices)
    allFormsButton.textContent = `전체 양식 ${state.forms.length}종 찾기`
    allFormsButton.disabled = !state.forms.length
  }
  function renderRecentForms() {
    recentForms.replaceChildren(element('span', { className: 'muted', text: '최근 사용:' }),
      ...(state.recentForms.length ? state.recentForms.map(item => actionButton(item.name, () => selectFormCode(item.code), { signal, className: 'approval-draft-recent-link' })) : [element('span', { className: 'muted', text: '없음' })]))
  }
  function selectForm(track = true) {
    const selected = state.forms.find(item => item.code === formSelect.value)
    if (selected && APPROVAL_TYPES.some(type => type.value === selected.type)) controls.type.value = selected.type
    formInfo.textContent = selected ? [selected.description, selected.keepYears ? `보존 ${selected.keepYears}년` : '', selected.delegateRole ? `전결 기준: ${selected.delegateRole}` : ''].filter(Boolean).join(' · ') : '양식을 선택하면 해당 양식의 기준을 확인할 수 있습니다.'
    retention.textContent = selected?.keepYears ? `${selected.keepYears}년` : '양식 선택 시 표시'
    formFields.hidden = selected?.bizLinkType !== 'LEAVE'
    document.querySelector('.approval-draft-expense-grid')?.toggleAttribute('hidden', !selected || !['GENERAL', 'EXPENSE'].includes(selected.code))
    if (track) markDirty()
    renderForms()
  }
  function selectFormCode(code) {
    if (!state.forms.some(item => item.code === code)) return
    formSelect.value = code
    selectForm()
  }
  function openAllForms() {
    const list = element('div', { className: 'approval-draft-form-list' })
    const search = formInput('search', { id: 'approval-form-search', label: '양식 검색', attrs: { placeholder: '양식명 또는 초성으로 검색' } })
    const show = () => {
      const word = search.value.trim()
      const items = state.forms.filter(item => item.name.includes(word) || toChoseong(item.name).includes(word))
      list.replaceChildren(...(items.length
        ? items.map(item => actionButton(item.name, () => { selectFormCode(item.code); allFormsModal.close() }, { signal, className: 'button button-secondary' }))
        : [element('p', { text: '검색 결과가 없습니다.' })]))
    }
    search.addEventListener('input', show, { signal })
    show()
    allFormsModal.open('전체 양식 찾기', element('div', { className: 'approval-draft-form-search' }, [search, list]))
  }
  function openPreview() {
    const selectedForm = state.forms.find(item => item.code === formSelect.value)
    previewModal.open('문서 미리보기', element('div', { className: 'approval-draft-preview' }, [
      element('h2', { text: controls.title.value.trim() || '제목 미입력' }),
      element('p', { className: 'muted', text: `${selectedForm?.name || '양식 없이 작성'} · ${getSession().user?.name || '현재 사용자'} · ${controls.department.selectedOptions[0]?.textContent || '소속 미확인'}` }),
      element('div', { className: 'approval-draft-preview-body', text: controls.content.value.trim() || '본문을 입력해 주세요.' }),
      amount.value ? element('p', { text: `금액: ${amount.value}원 (${amountKorean.text})` }) : element('span'),
      element('div', { className: 'modal-actions' }, [
        actionButton('닫기', () => previewModal.close(), { signal, className: 'button button-secondary' }),
        actionButton('결재 요청', () => { previewModal.close(); form.requestSubmit() }, { signal, className: 'button' }),
      ]),
    ]))
  }
  formSelect.addEventListener('change', () => selectForm(), { signal })
  form.addEventListener('input', markDirty, { signal })
  form.addEventListener('input', renderMissing, { signal })
  form.addEventListener('change', markDirty, { signal })
  async function openDrafts() {
    if (submitting) return
    try {
      const rows = await service.listMyApprovals({ status: 'DRAFT' })
      if (disposed) return
      const body = element('div', {}, rows.length ? rows.map(row => actionButton(row.title, async () => {
        try {
          const item = await service.getApproval(row.id)
          if (disposed) return
          state.draftId = item.id; state.draftVersion = item.version; state.line = (item.line || []).map(step => step.id); state.lineTypes = new Map((item.line || []).map(step => [step.id, { type: step.type || 'APPR', delegate: step.delegate }]))
          state.formDataByCode = new Map(item.formCode && item.formData ? [[item.formCode, item.formData]] : [])
          controls.type.value = item.type; controls.title.value = item.title; controls.content.value = item.content; controls.urgent.checked = item.urgent
          formSelect.value = item.formCode || ''; leaveType.value = item.formData?.type || 'ANNUAL'; leaveStart.value = item.formData?.startDate || ''; leaveEnd.value = item.formData?.endDate || ''
          amount.value = item.formData?.amount ?? ''; account.value = item.formData?.account || ''
          selectForm(); dirty = false; renderLine(); draftModal.close(); feedback.show('임시저장 문서를 불러왔습니다.')
        } catch (error) { feedback.show(error.message, true); draftModal.close() }
      }, { signal, className: 'button button-secondary' })) : [element('p', { text: '임시저장한 문서가 없습니다.' })])
      draftModal.open('임시저장함', body)
    } catch (error) { if (!disposed) feedback.show(error.message, true) }
  }
  const autoSave = globalThis.setInterval(() => {
    if (!preview && service.updateApprovalDraft && dirty && !submitting && !confirmModal.element.open && !lineModal.element.open && !draftModal.element.open && controls.title.value.trim() && controls.content.value.trim()) void submit(true)
  }, 60000)

  /**
   * @description 현재 조회 조건으로 데이터를 읽고 목록·상세·오류 상태를 갱신한다.
   * @사용처 같은 파일의 mount().
   */
  async function loadForms() {
    retryForms.disabled = true
    try {
      const forms = await service.listApprovalForms()
      if (!Array.isArray(forms)) throw new Error('양식 목록 응답을 확인할 수 없습니다.')
      if (disposed || signal?.aborted) return
      state.forms = forms; retryForms.hidden = true; renderForms()
      if (!state.draftId && !formSelect.value && state.forms.some(item => item.code === 'GENERAL')) { formSelect.value = 'GENERAL'; selectForm(false) }
      else formInfo.textContent = forms.length ? '양식을 선택하면 해당 양식의 기준을 확인할 수 있습니다.' : '사용 가능한 결재 양식이 없습니다. 관리자에게 확인해 주세요.'
    } catch (error) {
      if (disposed || signal?.aborted) return
      retryForms.hidden = false
      formInfo.textContent = error.status === 403 ? '결재 양식을 조회할 권한이 없습니다. 관리자에게 확인해 주세요.' : '결재 양식을 불러오지 못했습니다. 연결 상태를 확인한 뒤 다시 조회해 주세요.'
    } finally { retryForms.disabled = false }
  }
  /**
   * @description 상단 빠른 양식과 최근 사용 목록을 읽는다. 조회 실패 시에도 기본 양식 선택은 유지한다.
   * @사용처 load().
   */
  async function loadFavorites() {
    if (preview || !service.listFormFavorites) return
    try {
      const data = await service.listFormFavorites()
      if (disposed || signal?.aborted) return
      state.quickFormCodes = (data?.quick || []).map(item => item.form_code)
      state.recentForms = (data?.recent || []).map(item => state.forms.find(form => form.code === item.form_code)).filter(Boolean)
      renderForms()
      renderRecentForms()
    } catch { return }
  }
  async function load() {
    try {
      const profile = await service.getDraftProfile()
      if (disposed || signal?.aborted) return
      const deptId = profile.hr?.main_dept_id ?? profile.hr?.mainDeptId
      const deptName = profile.hr?.main_dept_nm ?? profile.hr?.mainDeptNm
      if (!deptId || !deptName) throw new Error('사용자 소속 부서를 확인할 수 없습니다.')
      controls.department.replaceChildren(element('option', { text: deptName, attrs: { value: String(deptId) } }))
      authorInfo.textContent = `${getSession().user?.name || '현재 사용자'} / ${deptName}`
    } catch (error) {
      if (!disposed) {
        controls.department.replaceChildren(element('option', { text: '소속 부서 조회 실패', attrs: { value: '' } }))
        feedback.show(error.message, true)
      }
    }
    if (preview) {
      state.forms = [{ code: 'GENERAL', name: '일반 품의서', type: 'WORK', keepYears: 5 }, { code: 'LEAVE', name: '휴가 신청서', type: 'WORK', bizLinkType: 'LEAVE' }, { code: 'EXPENSE', name: '지출 결의서', type: 'WORK' }]
      renderForms(); renderRecentForms(); formSelect.value = 'GENERAL'; selectForm(false)
    }
    if (!preview && service.listApprovalForms) {
      await loadForms()
      await loadFavorites()
    }
    try {
      const approvers = await service.listApprovers()
      if (disposed) return
      state.approvers = approvers
      if (lineStore) {
        // 저장 결재선을 못 불러와도 직접 지정으로 기안할 수 있어야 한다
        lineStore.loadLines().then(() => {
          if (!disposed) lineStore.lines().forEach(line => savedLine.append(element('option', { text: line.name, attrs: { value: line.id } })))
        }).catch(error => { if (!disposed) lineFeedback.show(error.message, true) })
      }
      approvers.forEach((user) => controls.approver.append(element('option', { text: `${user.name} (${user.dept} ${user.position})`, attrs: { value: user.id } })))
      if (service.defaultApprovalLine) {
        const ids = await service.defaultApprovalLine()
        if (disposed || signal?.aborted) return
        if (!state.line.length) state.line = ids.filter(id => approvers.some(user => user.id === id))
      }
    } catch (error) {
      if (!disposed) feedback.show(error.message, true)
    }
    if (!preview && service.getApproval) {
      const params = new URLSearchParams(globalThis.location.search)
      const documentId = params.get('doc_id') || params.get('copy_of')
      if (documentId) {
        try {
          const item = await service.getApproval(documentId)
          if (disposed || signal?.aborted) return
          state.line = (item.line || []).map(step => step.id).filter(Boolean)
          state.lineTypes = new Map((item.line || []).map(step => [step.id, { type: step.type || 'APPR', delegate: Boolean(step.delegate) }]).filter(([id]) => id))
          state.formDataByCode = new Map(item.formCode && item.formData ? [[item.formCode, item.formData]] : [])
          controls.type.value = item.type || controls.type.value
          controls.title.value = item.title || ''
          controls.content.value = item.content || ''
          controls.urgent.checked = params.get('doc_id') ? Boolean(item.urgent) : params.get('urgent') === '1'
          formSelect.value = item.formCode || ''
          if (params.get('doc_id')) {
            state.draftId = item.id
            state.draftVersion = item.version
            savedStatus.textContent = '임시 문서를 이어서 작성하고 있습니다.'
          } else {
            state.draftId = null
            state.draftVersion = null
            savedStatus.textContent = '회수·반려 문서를 새 기안으로 복사했습니다.'
            dirty = true
          }
          leaveType.value = item.formData?.type || 'ANNUAL'
          leaveStart.value = item.formData?.startDate || ''
          leaveEnd.value = item.formData?.endDate || ''
          amount.value = item.formData?.amount ? Number(item.formData.amount).toLocaleString('ko-KR') : ''
          amount.dispatchEvent(new Event('input', { bubbles: true }))
          account.value = item.formData?.account || ''
          selectForm(false)
          titleCount.textContent = `${controls.title.value.length}/100`
          contentCount.textContent = `${controls.content.value.length.toLocaleString('ko-KR')}/2,000자`
          feedback.show(params.get('doc_id') ? '임시저장 문서를 불러왔습니다.' : '원문을 복사해 새 기안으로 준비했습니다.')
        } catch (error) {
          if (!disposed) feedback.show(error.message, true)
        }
      }
    }
    renderLine()
  }

  renderRecentForms()
  void load()
  return () => { disposed = true; globalThis.clearInterval(autoSave); if (confirmModal.element.open) confirmModal.close(); if (draftModal.element.open) draftModal.close(); if (lineModal.element.open) lineModal.close(); if (previewModal.element.open) previewModal.close(); if (allFormsModal.element.open) allFormsModal.close() }
}

/*
 * [코드 리뷰]
 * - 기능: 결재 문서 작성·결재선 지정·상신. 흐름: 입력 → 서비스 검증(중복·최대 인원) → 상신 → 기안함 이동.
 * - 개선점: 첨부파일은 미구현이다. 결재선 순서 변경은 키보드 접근 가능한 버튼으로 제공한다. TODO:[개선안] 첨부와 위임 결재
 * [초보자 핵심 개념]
 * 1) 임시저장은 검증을 완화하고 상신은 전체 검증을 적용한다.
 * 2) 구조 분해로 배열 두 요소의 위치를 바꾸면 임시 변수 없이 순서를 바꿀 수 있다.
 */
