/**
 * @fileName faq-qna-mgt-screen.js
 * @description FAQ와 문의 답변 관리 화면을 구성한다.
 * @사용처 관리자 메뉴 라우터의 mount().
 * @연계API admin/faqs, admin/inquiries 목록·상세·변경
 * @history 2026.11.20 관리자 FAQ·Q&A 화면 구성
 */
import { col, mountRecordScreen, optionLabel, validateFields } from '../../components/kit/admin-kit.js'
import { badge, createFeedback } from '../../components/kit/screen-kit.js'
import { actionButton } from '../../components/form/button.js'
import { formInput, selectControl, wrappedFormField } from '../../components/form/form-field.js'
import { createModal } from '../../components/ui/modal.js'
import { createTabs } from '../../components/ui/tabs.js'
import { element } from '../../common/dom.js'
import { isRequired } from '../../common/validate.js'
import { createPreviewStore, guardStore } from '../../features/admin/preview-store.js'
import { inquiryCategories, inquiryStatuses } from '../../features/community/help-service.js'
import { createFaqQnaService } from '../../features/content/faq-qna-service.js'
import { faqCategories } from '../../features/community/faq-service.js'

const faqSamples = [
  { id: 1, category: 'IT', question: '비밀번호를 변경하려면 어떻게 하나요?', answer: '마이페이지의 내 정보에서 비밀번호를 변경할 수 있습니다.', sortOrder: 1 },
  { id: 2, category: 'APR', question: '결재 진행 상태는 어디에서 확인하나요?', answer: '전자결재의 결재 현황에서 확인할 수 있습니다.', sortOrder: 2 },
]
const inquirySamples = [
  { id: 1, type: 'QUESTION', title: '메뉴 이용 문의', body: '업무 메뉴 사용 방법을 문의합니다.', status: 'RECEIVED', answer: '' },
  { id: 2, type: 'IMPROVEMENT', title: '화면 개선 요청', body: '검색 조건 개선을 요청합니다.', status: 'ANSWERED', answer: '의견을 확인했습니다.' },
]

/**
 * @description FAQ·Q&A 탭을 열고 API 미연결 시 예시 데이터를 실제 데이터로 표시하지 않는다.
 * @param {Object} context 화면 컨테이너·라우트·미리보기·취소 신호
 * @returns {Function} 탭과 이벤트 정리 함수
 */
export function mount(context) {
  const lifecycle = new AbortController()
  let tabController
  let cleanup
  let currentContent
  let detailFeedback
  let disposed = false
  let detailPending = false
  const faqStore = guardStore(createPreviewStore('CSM_FAQ_ADMIN', faqSamples), context.preview)
  const inquiryStore = guardStore(createPreviewStore('CSM_QNA_ADMIN', inquirySamples), context.preview)
  const service = context.preview ? null : createFaqQnaService({ request: context.request, signal: lifecycle.signal })
  const modal = createModal()

  /** 상세 입력을 저장한 뒤 목록을 현재 조건으로 다시 조회한다. */
  function refreshList() {
    currentContent?.querySelector('form[aria-label$=" 검색"]')?.requestSubmit()
  }

  async function showDetail(open, row) {
    const activeTab = tabController
    const feedback = detailFeedback
    feedback?.show('')
    try {
      await open(row)
    } catch (error) {
      if (!disposed && !activeTab?.signal.aborted) feedback?.show(error.message, true)
    }
  }

  async function openFaq(row) {
    if (detailPending || modal.element.open) return
    detailPending = true
    const activeTab = tabController
    let data
    try { data = await service.detail('faqs', row.id) } finally { detailPending = false }
    if (disposed || activeTab?.signal.aborted || !currentContent) return
    const category = selectControl('faq-edit-category', faqCategories, { value: data.category })
    const question = formInput('text', { id: 'faq-edit-question', value: data.question, attrs: { maxlength: '200', required: '' } })
    const answer = element('textarea', { className: 'form-control', attrs: { id: 'faq-edit-answer', maxlength: '4000', rows: '6', required: '' } })
    answer.value = data.answer ?? ''
    const sortOrder = formInput('number', { id: 'faq-edit-order', value: String(data.sortOrder), attrs: { min: '0', max: '9999', required: '' } })
    const message = createFeedback()
    const save = element('button', { className: 'button', text: '저장', attrs: { type: 'submit' } })
    const form = element('form', { className: 'modal-form', attrs: { novalidate: '' } }, [
      message.node, element('div', { className: 'detail-form-grid' }, [
        wrappedFormField('분류', category), wrappedFormField('정렬 순서', sortOrder),
        wrappedFormField('질문', question, { className: 'form-field grid-full' }),
        wrappedFormField('답변', answer, { className: 'form-field grid-full' }),
      ]), element('div', { className: 'modal-actions' }, [save]),
    ])
    form.addEventListener('submit', async (event) => {
      event.preventDefault()
      if (save.disabled) return
      const input = { category: category.value, question: question.value.trim(), answer: answer.value.trim(),
        sortOrder: sortOrder.value === '' ? null : Number(sortOrder.value) }
      save.disabled = true
      try {
        validateFields(faqFields, input)
        await service.updateFaq(row.id, input)
        if (disposed || activeTab?.signal.aborted || !modal.element.open || !form.isConnected) return
        modal.close()
        detailFeedback?.show('FAQ를 수정했습니다.')
        refreshList()
      } catch (error) {
        if (!disposed && !activeTab?.signal.aborted && modal.element.open && form.isConnected) message.show(error.message, true)
      } finally {
        save.disabled = false
      }
    }, { signal: lifecycle.signal })
    modal.open('FAQ 수정', form)
  }

  async function openInquiry(row) {
    if (detailPending || modal.element.open) return
    detailPending = true
    const activeTab = tabController
    let data
    try { data = await service.detail('inquiries', row.id) } finally { detailPending = false }
    if (disposed || activeTab?.signal.aborted || !currentContent) return
    const message = createFeedback()
    const answer = element('textarea', { className: 'form-control', attrs: { id: 'inquiry-answer', maxlength: '2000', rows: '6' } })
    answer.value = data.answer ?? ''
    const save = element('button', { className: 'button', text: '답변 저장', attrs: { type: 'submit' } })
    const start = actionButton('처리 시작', () => void perform(() => service.startInquiry(row.id)), { className: 'button button-secondary', signal: lifecycle.signal })
    start.disabled = data.status !== 'RECEIVED'
    save.disabled = data.status === 'CANCELED'
    answer.disabled = data.status === 'CANCELED'
    const form = element('form', { className: 'modal-form', attrs: { novalidate: '' } }, [
      message.node,
      element('div', { className: 'detail-form-grid' }, [
        element('p', { className: 'grid-full', text: `처리 상태: ${optionLabel(inquiryStatuses, data.status)}` }),
        element('div', { className: 'form-field grid-full' }, [element('strong', { text: '제목' }), element('p', { text: data.title })]),
        element('div', { className: 'form-field grid-full' }, [element('strong', { text: '문의 내용' }), element('p', { className: 'portal-body', text: data.body })]),
        wrappedFormField('답변', answer, { className: 'form-field grid-full' }),
      ]),
      element('div', { className: 'modal-actions' }, [start, save]),
    ])
    let pending = false
    async function perform(action) {
      if (pending) return
      pending = true
      start.disabled = true
      save.disabled = true
      try {
        await action()
        if (disposed || activeTab?.signal.aborted || !modal.element.open || !form.isConnected) return
        modal.close()
        detailFeedback?.show('문의를 처리했습니다.')
        refreshList()
      } catch (error) {
        if (!disposed && !activeTab?.signal.aborted && modal.element.open && form.isConnected) message.show(error.message, true)
      } finally {
        pending = false
        start.disabled = data.status !== 'RECEIVED'
        save.disabled = data.status === 'CANCELED'
      }
    }
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      if (!isRequired(answer.value)) { message.show('답변을 입력해 주세요.', true); return }
      void perform(() => service.answerInquiry(row.id, answer.value.trim()))
    }, { signal: lifecycle.signal })
    modal.open('문의 상세·답변', form)
  }

  const faqFields = [
    { name: 'category', label: '분류', type: 'select', options: faqCategories, required: true },
    { name: 'sortOrder', label: '정렬 순서', type: 'number', required: true, min: 0, max: 9999 },
    { name: 'question', label: '질문', required: true, max: 200, wide: true },
    { name: 'answer', label: '답변', type: 'textarea', required: true, max: 4000, wide: true },
  ]

  const configurations = [
    {
      code: 'CSM_FAQ_ADMIN', description: '자주 묻는 질문을 분류별로 등록하고 순서를 관리합니다.',
      entityName: 'FAQ', store: faqStore,
      filters: [{ name: 'question', label: '질문' }, { name: 'category', label: '분류', type: 'select', options: faqCategories }],
      columns: [{ title: '분류', render: (row) => optionLabel(faqCategories, row.category) }, col('질문', 'question'), col('정렬 순서', 'sortOrder')],
      defaults: () => ({ category: 'HR', sortOrder: 0 }), fields: faqFields,
    },
    {
      code: 'CSM_QNA_ADMIN', description: '접수된 문의의 처리 상태와 답변을 확인합니다.',
      entityName: '문의', store: inquiryStore, canCreate: false, canDelete: false,
      filters: [{ name: 'title', label: '제목' }, { name: 'type', label: '문의 유형', type: 'select', options: inquiryCategories },
        { name: 'status', label: '처리 상태', type: 'select', options: inquiryStatuses }],
      columns: [{ title: '문의 유형', render: (row) => optionLabel(inquiryCategories, row.type) }, col('제목', 'title'),
        { title: '처리 상태', render: (row) => badge(optionLabel(inquiryStatuses, row.status), row.status === 'RECEIVED' ? 'is-important' : '') }],
      fields: [{ name: 'title', label: '제목', required: true, max: 100, wide: true, readonlyOnEdit: true },
        { name: 'body', label: '문의 내용', type: 'textarea', required: true, max: 2000, wide: true, readonlyOnEdit: true },
        { name: 'status', label: '처리 상태', type: 'select', options: inquiryStatuses.filter((item) => item.value !== 'CANCELED'), required: true },
        { name: 'answer', label: '답변', type: 'textarea', max: 2000, wide: true, hint: '답변 완료로 변경하려면 답변을 입력해 주세요.' }],
      beforeSave: (input) => {
        if (input.status === 'ANSWERED' && !isRequired(input.answer)) throw new Error('답변 완료로 변경하려면 답변을 입력해 주세요.')
      },
    },
  ]

  const liveConfigurations = [
    {
      code: 'CSM_FAQ_ADMIN', description: 'FAQ 검색 결과 중 최대 100건을 표시하며 건수는 표시된 목록 기준입니다.',
      entityName: 'FAQ', canCreate: true, canEdit: false, canDelete: true,
      store: service?.faq, fields: faqFields, defaults: () => ({ category: 'HR', sortOrder: 0 }),
      filters: [{ name: 'keyword', label: '검색어', max: 50 }, { name: 'category', label: '분류', type: 'select', options: faqCategories }],
      columns: [{ title: '분류', render: (row) => optionLabel(faqCategories, row.category) }, col('질문', 'question'),
        col('정렬 순서', 'sortOrder'), col('조회 수', 'viewCount'),
        { title: '수정', render: (row) => actionButton('수정', () => void showDetail(openFaq, row), { signal: tabController.signal }) }],
    },
    {
      code: 'CSM_QNA_ADMIN', description: '문의 검색 결과 중 최대 100건을 표시하며 건수는 표시된 목록 기준입니다.',
      entityName: '문의', canCreate: false, canEdit: false, canDelete: false,
      store: service?.inquiries,
      filters: [{ name: 'keyword', label: '검색어', max: 50 }, { name: 'status', label: '처리 상태', type: 'select', options: inquiryStatuses }],
      columns: [{ title: '문의 유형', render: (row) => optionLabel(inquiryCategories, row.type) }, col('제목', 'title'),
        { title: '처리 상태', render: (row) => badge(optionLabel(inquiryStatuses, row.status)) },
        col('문의자', 'requesterName'), col('접수일', 'createdAt'),
        { title: '문의 처리', render: (row) => actionButton('내용·답변', () => void showDetail(openInquiry, row), { signal: tabController.signal }) }],
    },
  ]

  const tabs = createTabs({
    label: 'FAQ·Q&A 관리', items: ['FAQ 관리', 'Q&A 문의 관리'], signal: lifecycle.signal,
    onSelect(index, content) {
      tabController?.abort()
      cleanup?.()
      if (modal.element.open) modal.close()
      currentContent?.replaceChildren()
      currentContent = content
      tabController = new AbortController()
      detailFeedback = createFeedback()
      content.append(detailFeedback.node)
      const { code, ...config } = (context.preview ? configurations : liveConfigurations)[index]
      cleanup = mountRecordScreen({
        ...context, preview: false, container: content, signal: tabController.signal,
        route: { ...context.route, code },
        config,
      })
    },
  })
  context.container.append(
    element('p', { className: 'notice', text: context.preview
      ? '미리보기 예시입니다. 변경 내용은 실제로 저장되지 않으며 브라우저를 새로고침하면 사라집니다.'
      : 'FAQ와 문의를 관리합니다. 삭제한 FAQ는 사용 중지 처리됩니다.' }),
    tabs.element, modal.element,
  )

  /** 화면 종료 시 탭과 해당 탭의 이벤트를 함께 해제한다. */
  function dispose() {
    if (disposed) return
    disposed = true
    context.signal?.removeEventListener('abort', dispose)
    tabController?.abort()
    cleanup?.()
    lifecycle.abort()
    tabs.dispose()
  }
  context.signal?.addEventListener('abort', dispose, { once: true })
  if (context.signal?.aborted) dispose()
  return dispose
}

/*
 * [코드 리뷰] 공통 탭·목록·입력 UI를 사용하고 운영에서는 관리자 API를 호출한다.
 * 데이터 흐름: 검색·편집 → 서비스 → 공통 HTTP. 메뉴와 API의 서버 권한은 별도로 확인한다.
 * [초보자 핵심 개념] 탭 정리는 이전 탭의 이벤트를 해제한다. 미리보기 데이터는 운영 데이터가 아니다.
 */
