/**
 * @fileName account-request-admin.js
 * @description 최고관리자 계정 요청 목록·상세·처리 UI를 구성한다.
 * @중요기능 개인정보 마스킹 목록 조회, 본인 확인 후 상태 변경
 * @dependencies ../../common/dom.js, ../../components/ui/modal.js, ../../components/form/form-field.js
 *               ../../components/kit/screen-kit.js, ../../components/ui/panel.js
 * @연계API auth/admin/account-requests (공통 HTTP 요청 함수 사용)
 */
import { formatKstDateTime } from '../../common/date.js'
import { element } from '../../common/dom.js'
import { formField, selectControl } from '../../components/form/form-field.js'
import { createModal } from '../../components/ui/modal.js'
import { panel } from '../../components/ui/panel.js'
import { renderPagination } from '../../components/kit/screen-kit.js'

const requestTypeLabels = Object.freeze({
  SIGNUP: '가입 신청',
  ID_RECOVERY: '아이디 찾기',
  PASSWORD_RESET: '비밀번호 재설정',
})

const statusLabels = Object.freeze({
  REQUESTED: '접수',
  IN_PROGRESS: '확인 중',
  COMPLETED: '처리 완료',
  REJECTED: '반려',
})

/**
 * @name mountAccountRequestAdmin
 * @param {Object} options - 화면 컨테이너, 공통 요청 함수와 종료 신호
 * @returns {void}
 */
export function mountAccountRequestAdmin({ container, request, signal }) {
  const typeFilter = selectControl('account-request-type-filter', [
    { value: '', label: '전체 요청 유형' },
    ...Object.entries(requestTypeLabels).map(([value, label]) => ({ value, label })),
  ])
  const statusFilter = selectControl('account-request-status-filter', [
    { value: 'REQUESTED', label: '접수' },
    { value: 'IN_PROGRESS', label: '확인 중' },
    { value: '', label: '전체 상태' },
    { value: 'COMPLETED', label: '처리 완료' },
    { value: 'REJECTED', label: '반려' },
  ], { value: 'REQUESTED' })
  const feedback = element('p', { className: 'users-feedback', attrs: { role: 'status', 'aria-live': 'polite' } })
  const count = element('span', { attrs: { 'aria-live': 'polite' } })
  const tbody = element('tbody')
  const pagination = element('div')
  const modal = createModal()
  const detail = element('div', { className: 'modal-form' })
  const detailFeedback = element('p', { attrs: { role: 'status', 'aria-live': 'polite' } })
  const detailStatus = selectControl('account-request-status', [
    { value: 'IN_PROGRESS', label: '확인 중' },
    { value: 'COMPLETED', label: '처리 완료' },
    { value: 'REJECTED', label: '반려' },
  ])
  const adminComment = element('textarea', {
    className: 'form-control',
    attrs: { id: 'account-request-admin-comment', name: 'admin_comment', maxlength: '500', rows: '3' },
  })
  const saveButton = element('button', {
    className: 'button',
    text: '처리 상태 저장',
    attrs: { type: 'button' },
  })
  let page = 1
  let size = 20
  let requestNumber = 0
  let activeRequestId = null
  let detailRequestNumber = 0
  let detailBusy = false
  let returnFocus = null

  modal.element.addEventListener('close', () => {
    const target = returnFocus?.isConnected ? returnFocus : typeFilter
    target.focus()
  }, { signal })

  function readPayload(response) {
    if (!response || response.success !== true || !response.data) {
      throw new Error('계정 요청 응답을 확인해 주세요.')
    }
    return response.data
  }

  function queryString() {
    const params = new URLSearchParams({ page: String(page), size: String(size) })
    if (typeFilter.value) params.set('requestTypeCode', typeFilter.value)
    if (statusFilter.value) params.set('statusCode', statusFilter.value)
    return params.toString()
  }

  function renderRows(rows) {
    tbody.replaceChildren()
    if (!rows.length) {
      tbody.append(element('tr', {}, [
        element('td', { text: '해당하는 계정 요청이 없습니다.', attrs: { colspan: '5' } }),
      ]))
      return
    }
    rows.forEach((item) => {
      const row = element('tr', {}, [
        element('td', { text: requestTypeLabels[item.requestTypeCode] || '기타 요청' }),
        element('td', { text: item.applicantNameMasked || '-' }),
        element('td', { text: item.emailMasked || '-' }),
        element('td', { text: statusLabels[item.statusCode] || item.statusCode || '-' }),
        element('td', { text: formatKstDateTime(item.createdAt) }),
      ])
      const action = element('button', {
        className: 'text-button text-button-link',
        text: '상세 확인',
        attrs: { type: 'button' },
      })
      action.addEventListener('click', () => void openDetail(item.authRequestId), { signal })
      row.append(element('td', {}, [action]))
      tbody.append(row)
    })
  }

  async function load() {
    const current = ++requestNumber
    feedback.textContent = '계정 요청 목록을 불러오는 중입니다.'
    tbody.replaceChildren()
    try {
      const data = readPayload(await request(`auth/admin/account-requests?${queryString()}`, { signal }))
      if (signal.aborted || current !== requestNumber) return
      if (!Array.isArray(data.content) || !Number.isInteger(data.totalPages) || !Number.isFinite(data.totalCount)) {
        throw new Error('계정 요청 목록 형식이 올바르지 않습니다.')
      }
      count.textContent = `총 ${data.totalCount.toLocaleString()}건`
      feedback.textContent = ''
      renderRows(data.content)
      renderPagination(pagination, { page: data.page, totalPages: data.totalPages, size }, (target) => {
        page = target
        void load()
      }, (nextSize) => {
        size = nextSize
        page = 1
        void load()
      }, signal, { ariaLabel: '계정 요청 페이지' })
    } catch (error) {
      if (!signal.aborted && current === requestNumber) {
        feedback.textContent = error.message || '계정 요청 목록을 불러오지 못했습니다.'
        count.textContent = ''
      }
    }
  }

  function detailLine(label, value) {
    return element('div', { className: 'account-request-detail-line' }, [
      element('strong', { text: label }),
      element('span', { text: value || '-' }),
    ])
  }

  async function openDetail(id) {
    const current = ++detailRequestNumber
    returnFocus = document.activeElement instanceof globalThis.HTMLElement ? document.activeElement : null
    activeRequestId = id
    detailBusy = true
    saveButton.disabled = true
    detail.replaceChildren(
      element('p', { text: '상세 정보를 불러오는 중입니다.' }),
      detailFeedback,
    )
    modal.open('계정 요청 상세 및 처리', detail)
    try {
      const item = readPayload(await request(
        `auth/admin/account-requests/${encodeURIComponent(id)}`,
        { signal },
      ))
      if (signal.aborted || current !== detailRequestNumber) return
      detailStatus.value = item.statusCode === 'REQUESTED' ? 'IN_PROGRESS' : item.statusCode
      adminComment.value = item.adminComment || ''
      detailFeedback.textContent = ''
      detail.replaceChildren(
        element('p', {
          className: 'notice',
          text: '관리자 본인 확인 후 처리해 주세요. 완료 상태는 계정 생성이나 비밀번호 변경을 자동 수행하지 않습니다.',
        }),
        detailLine('요청 유형', requestTypeLabels[item.requestTypeCode]),
        detailLine('성명', item.applicantName),
        detailLine('로그인 ID', item.loginId),
        detailLine('소속 부서', item.departmentName),
        detailLine('회신용 이메일', item.email),
        detailLine('휴대전화번호', item.mobileNo),
        detailLine('요청 사유', item.message),
        detailLine('접수 일시', formatKstDateTime(item.createdAt)),
        detailLine('현재 상태', statusLabels[item.statusCode] || item.statusCode),
        formField('처리 상태', detailStatus),
        formField('관리자 메모 (선택)', adminComment),
        detailFeedback,
        saveButton,
      )
      saveButton.disabled = !['REQUESTED', 'IN_PROGRESS'].includes(item.statusCode)
    } catch (error) {
      if (!signal.aborted && current === detailRequestNumber) {
        detail.replaceChildren(
          element('p', { className: 'feedback is-error', text: error.message || '상세 정보를 불러오지 못했습니다.' }),
        )
      }
    } finally {
      if (current === detailRequestNumber) detailBusy = false
    }
  }

  saveButton.addEventListener('click', async () => {
    if (detailBusy || activeRequestId === null) return
    detailBusy = true
    saveButton.disabled = true
    detailFeedback.textContent = '처리 결과를 저장하고 있습니다.'
    try {
      readPayload(await request(`auth/admin/account-requests/${encodeURIComponent(activeRequestId)}`, {
        method: 'PUT',
        body: {
          status_code: detailStatus.value,
          admin_comment: adminComment.value.trim() || undefined,
        },
        signal,
        useResponseMessage: true,
      }))
      if (signal.aborted) return
      detailFeedback.textContent = '처리 상태를 저장했습니다.'
      saveButton.disabled = ['COMPLETED', 'REJECTED'].includes(detailStatus.value)
      await load()
    } catch (error) {
      if (!signal.aborted) {
        detailFeedback.textContent = error.message || '처리 상태를 저장하지 못했습니다.'
        saveButton.disabled = false
      }
    } finally {
      detailBusy = false
    }
  }, { signal })

  const filterForm = element('form', { className: 'users-search-form' }, [
    element('div', { className: 'users-search-grid' }, [
      formField('요청 유형', typeFilter),
      formField('처리 상태', statusFilter),
    ]),
    element('div', { className: 'users-form-actions' }, [
      element('button', { className: 'button button-secondary', text: '초기화', attrs: { type: 'reset' } }),
      element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } }),
    ]),
  ])
  filterForm.addEventListener('submit', (event) => {
    event.preventDefault()
    page = 1
    void load()
  }, { signal })
  filterForm.addEventListener('reset', (event) => {
    event.preventDefault()
    typeFilter.value = ''
    statusFilter.value = 'REQUESTED'
    page = 1
    void load()
  }, { signal })

  container.append(panel('로그인 전 계정 요청', [
    element('p', {
      className: 'page-description',
      text: '가입·아이디 확인·비밀번호 재설정 요청을 확인합니다. 목록의 성명과 이메일은 마스킹되며, 상세 조회와 처리는 개인정보 접근 이력에 기록됩니다.',
    }),
    filterForm,
    element('div', { className: 'users-list-meta' }, [count]),
    feedback,
    element('div', { className: 'table-scroll users-table-scroll' }, [
      element('table', { className: 'simple-table users-table' }, [
        element('thead', {}, [element('tr', {}, [
          '요청 유형', '신청자', '회신용 이메일', '상태', '접수 일시', '관리',
        ].map((text) => element('th', { text, attrs: { scope: 'col' } })))]),
        tbody,
      ]),
    ]),
    pagination,
  ], { className: 'panel account-request-admin-panel' }), modal.element)

  void load()
}
