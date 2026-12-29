/**
 * @fileName svc-req-screen.js
 * @description 서비스 신청·현황·취소와 최고관리자 처리 화면을 제공한다.
 * @see 내 업무 > 서비스 신청 (MYW_SVC_REQ)
 * @dependencies svc-req-service.js, 공통 DOM·폼·모달·표 컴포넌트
 * @연계API portal/service-requests (서비스를 통해 호출)
 * @history 2026.11.21 기존 API 연결 및 화면 개선
 */
import { element } from '../../common/dom.js'
import { optionLabel } from '../../common/format.js'
import { actionButton } from '../../components/form/button.js'
import { mountDataTable } from '../../components/list/data-table.js'
import { formField, formInput, selectControl, wrappedFormField } from '../../components/form/form-field.js'
import { createModal } from '../../components/ui/modal.js'
import { createFeedback, pageHeader, renderPagination } from '../../components/kit/screen-kit.js'
import { getSession } from '../../core/auth/session.js'
import { createServiceRequestService, serviceStatuses, serviceTypes } from '../../features/systems/svc-req-service.js'

const label = (options, value) => optionLabel(options, value, value ?? '-')
const dateText = (value) => value ? String(value).slice(0, 10).replaceAll('-', '.') : '-'

/**
 * @name mount
 * @param {Object} options - 컨테이너, 경로, 미리보기, 요청 함수와 화면 종료 신호
 * @returns {Function} 표 인스턴스 정리 함수
 */
export function mount({ container, route, preview, request, signal }) {
  const service = createServiceRequestService({ request, preview, signal })
  const feedback = createFeedback()
  const formFeedback = createFeedback()
  const adminFeedback = createFeedback()
  const modal = createModal()
  let types = serviceTypes // 공통코드 조회 전·실패 시 대체값
  const type = selectControl('service-category', types, { attrs: { required: '' } })
  // 신청 유형은 공통코드(SVC_TYPE)를 따른다. 조회에 실패하면 대체 목록을 유지하고 서버가 최종 검증한다.
  service.typeOptions().then((options) => {
    if (signal?.aborted) return
    types = options
    type.replaceChildren(...options.map((item) => element('option', { text: item.label, attrs: { value: item.value } })))
  }).catch(() => {})
  const title = formInput('text', { id: 'service-title', attrs: { maxlength: '100', required: '', placeholder: '신청 제목을 입력해 주세요' } })
  const content = element('textarea', { className: 'form-control', attrs: { id: 'service-detail', rows: '5', maxlength: '2000', required: '', placeholder: '요청하실 내용을 입력해 주세요' } })
  const submitButton = element('button', { className: 'button', text: '신청 등록', attrs: { type: 'submit', disabled: '' } })
  const form = element('form', { className: 'service-request__form' }, [
    element('p', { className: 'service-request__hint', text: '유형을 선택하고 제목과 요청 내용을 입력해 주세요. 비밀번호 등 민감한 정보는 입력하지 마세요.' }),
    element('div', { className: 'form-area detail-form-grid', attrs: { role: 'group', 'aria-label': '서비스 신청 입력' } }, [
      formField('신청 유형', type),
      formField('제목', title),
      formField('요청 내용', content, { className: 'service-request__content' }),
    ]),
    formFeedback.node,
    element('div', { className: 'service-request__actions' }, [submitButton]),
  ])
  const status = selectControl('service-status', [{ value: '', label: '전체 상태' }, ...serviceStatuses])
  const table = element('table', { className: 'simple-table', attrs: { 'aria-label': '나의 서비스 신청 목록' } })
  const mineCount = element('span', { className: 'muted', attrs: { role: 'status' } })
  const minePagination = element('div')
  const adminTable = element('table', { className: 'simple-table', attrs: { 'aria-label': '관리자 서비스 신청 목록' } })
  const admin = getSession().user?.roles?.includes('SYS_ADMIN') === true
  const adminPanel = element('section', { className: 'panel service-request__admin', attrs: { hidden: '', 'aria-labelledby': 'service-admin-heading' } })
  let disposed = false
  let listVersion = 0
  let adminVersion = 0
  let listReady = false
  let submitting = false
  let actionPending = false
  let returnFocus = null

  const active = () => !disposed && !signal?.aborted
  const button = (text, handler, className = 'text-button text-button-link') =>
    actionButton(text, handler, { className, signal })
  const statusFilter = element('form', { className: 'search-box', attrs: { 'aria-label': '나의 신청 현황 조회' } }, [
    wrappedFormField('처리 상태', status),
    element('div', { className: 'search-actions' }, [
      element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } }),
    ]),
  ])
  container.append(element('div', { className: 'portal-page service-request' }, [
    ...pageHeader(route, 'IT·총무·인사 등 필요한 서비스를 신청하고 처리 상태를 확인합니다.', preview),
    ...(preview ? [element('p', { className: 'notice', text: '미리보기에서 신청한 내용은 실제로 접수되지 않으며 화면을 나가면 사라집니다.' })] : []),
    feedback.node,
    element('section', { className: 'panel' }, [
      element('div', { className: 'panel-heading' }, [element('h2', { text: '서비스 신청' })]),
      form,
    ]),
    element('section', { className: 'panel', attrs: { 'aria-labelledby': 'service-mine-heading' } }, [
      element('div', { className: 'panel-heading' }, [
        element('h2', { text: '나의 신청 현황', attrs: { id: 'service-mine-heading' } }), mineCount,
      ]),
      statusFilter,
      element('p', { className: 'service-request__hint', text: '접수 상태에서만 신청을 취소할 수 있습니다. 제목을 선택하면 요청 내용과 처리 의견을 확인할 수 있습니다.' }),
      element('div', { className: 'table-scroll' }, [table]),
      minePagination,
    ]),
    adminPanel,
    modal.element,
  ]))

  function mountRequestList(target, { columns, count, pagination, pagingLabel }) {
    const { instance, dispose } = mountDataTable(target, {
      columns, ordering: false, autoWidth: false,
      layout: { topStart: null, topEnd: 'search', bottomStart: null, bottomEnd: null },
    })

    // 각 표의 로컬 검색 결과를 기준으로 해당 목록의 건수와 페이지를 갱신한다.
    function renderRequestPagination() {
      const { page, pages, length, recordsTotal, recordsDisplay } = instance.page.info()
      count.textContent = recordsTotal === recordsDisplay
        ? `전체 ${recordsTotal}건`
        : `검색 결과 ${recordsDisplay}건 / 전체 ${recordsTotal}건`
      const focused = pagination.contains(document.activeElement) ? document.activeElement : null
      renderPagination(pagination, { page: page + 1, totalPages: pages, size: length },
        (next) => instance.page(next - 1).draw('page'),
        (size) => instance.page.len(size).draw(),
        signal, { ariaLabel: pagingLabel })
      if (focused) pagination.querySelector(focused.matches('select') ? 'select' : '[aria-current="page"]')?.focus()
    }

    instance.on('draw', renderRequestPagination)
    renderRequestPagination()
    return {
      instance,
      dispose() {
        instance.off('draw', renderRequestPagination)
        dispose()
      },
    }
  }

  const grid = mountRequestList(table, {
    count: mineCount, pagination: minePagination, pagingLabel: '나의 신청 현황 페이지 이동',
    columns: [
      { title: '신청일', data: (row) => dateText(row.createdAt) },
      { title: '유형', data: (row) => label(types, row.type) },
      { title: '제목', data: 'title', createdCell(cell, _value, row) {
        cell.replaceChildren(button(row.title, () => openDetail(row, false)))
      } },
      { title: '처리 상태', data: (row) => label(serviceStatuses, row.status) },
      { title: '관리', data: null, render: () => '', createdCell(cell, _value, row) {
        if (row.status === 'REQUESTED') cell.replaceChildren(button('신청 취소', () => void cancel(row)))
      } },
    ],
  })

  let adminGrid
  if (admin) {
    const adminCount = element('span', { className: 'muted', attrs: { role: 'status' } })
    const adminPagination = element('div')
    adminPanel.hidden = false
    adminPanel.append(
      element('div', { className: 'panel-heading' }, [
        element('h2', { text: '처리 대기 신청 (최고관리자)', attrs: { id: 'service-admin-heading' } }), adminCount,
      ]),
      adminFeedback.node,
      element('p', { className: 'service-request__hint', text: '접수·처리 중인 신청을 선택해 처리 상태와 의견을 등록합니다.' }),
      element('div', { className: 'table-scroll' }, [adminTable]),
      adminPagination,
    )
    adminGrid = mountRequestList(adminTable, {
      count: adminCount, pagination: adminPagination, pagingLabel: '처리 대기 신청 페이지 이동',
      columns: [
        { title: '신청일', data: (row) => dateText(row.createdAt) },
        { title: '신청자', data: (row) => row.requesterName || '-' },
        { title: '유형', data: (row) => label(types, row.type) },
        { title: '제목', data: 'title', createdCell(cell, _value, row) {
          cell.replaceChildren(button(row.title, () => openDetail(row, true)))
        } },
        { title: '처리 상태', data: (row) => label(serviceStatuses, row.status) },
      ],
    })
  }

  function showRows(target, rows) {
    target.instance.clear()
    target.instance.rows.add(rows)
    target.instance.draw()
  }

  async function loadMine({ preserveFeedback = false } = {}) {
    const version = ++listVersion
    listReady = false
    submitButton.disabled = true
    if (!preserveFeedback) feedback.show('신청 목록을 불러오는 중입니다.')
    try {
      const rows = await service.listMine(status.value)
      if (!active() || version !== listVersion) return false
      showRows(grid, rows)
      listReady = true
      if (!preserveFeedback) feedback.show('')
      return true
    } catch (error) {
      if (active() && version === listVersion) {
        showRows(grid, [])
        feedback.show(error.message || '신청 목록을 불러오지 못했습니다. 다시 조회해 주세요.', true)
      }
      return false
    } finally {
      if (active() && version === listVersion) submitButton.disabled = !listReady || submitting
    }
  }

  async function loadAdmin() {
    if (!adminGrid) return
    const version = ++adminVersion
    try {
      const rows = await service.listOpen()
      if (!active() || version !== adminVersion) return
      showRows(adminGrid, rows)
      adminFeedback.show('')
    } catch (error) {
      if (active() && version === adminVersion) {
        showRows(adminGrid, [])
        adminFeedback.show(error.message || '처리 대기 목록을 불러오지 못했습니다.', true)
      }
    }
  }

  function detailLine(name, value) {
    return element('div', { className: 'service-request__detail-row' }, [
      element('strong', { text: name }),
      element('span', { text: value || '-' }),
    ])
  }

  function openDetail(row, forAdmin) {
    if (actionPending) return
    returnFocus = document.activeElement instanceof globalThis.HTMLElement ? document.activeElement : null
    const detail = element('div', { className: 'modal-form service-request__detail' }, [
      detailLine('신청 유형', label(types, row.type)),
      ...(forAdmin ? [detailLine('신청자', row.requesterName)] : []),
      detailLine('제목', row.title),
      detailLine('요청 내용', row.content),
      detailLine('신청일', dateText(row.createdAt)),
      detailLine('처리 상태', label(serviceStatuses, row.status)),
      detailLine('처리 의견', row.resultComment),
    ])
    if (forAdmin) {
      const decision = selectControl('service-decision', [
        { value: 'IN_PROGRESS', label: '처리 중' },
        { value: 'COMPLETED', label: '완료' },
        { value: 'REJECTED', label: '반려' },
      ], { value: 'IN_PROGRESS' })
      const comment = element('textarea', { className: 'form-control', attrs: { id: 'service-comment', maxlength: '500', rows: '3', placeholder: '반려 시 사유를 입력해 주세요' } })
      const detailFeedback = createFeedback()
      const save = button('처리 저장', async () => {
        if (actionPending) return
        actionPending = true
        save.disabled = true
        try {
          await service.decide(row.id, decision.value, comment.value)
          if (!active()) return
          if (modal.element.open) modal.close()
          feedback.show('처리 결과를 저장했습니다.')
          await Promise.all([loadMine({ preserveFeedback: true }), loadAdmin()])
        } catch (error) {
          if (active()) {
            const target = modal.element.open ? detailFeedback : adminFeedback
            target.show(error.message || '처리 결과를 저장하지 못했습니다.', true)
          }
        } finally {
          actionPending = false
          save.disabled = false
        }
      }, 'button')
      detail.append(
        element('div', { className: 'form-area detail-form-grid', attrs: { role: 'group', 'aria-label': '서비스 신청 처리 입력' } }, [
          formField('처리 상태', decision),
          formField('처리 의견', comment, { className: 'service-request__content' }),
        ]),
        detailFeedback.node,
        element('div', { className: 'modal-actions' }, [save]),
      )
    }
    modal.open(forAdmin ? '서비스 신청 처리' : '서비스 신청 상세', detail)
  }

  modal.element.addEventListener('close', () => {
    if (returnFocus?.isConnected) returnFocus.focus()
  }, { signal })
  statusFilter.addEventListener('submit', (event) => {
    event.preventDefault()
    void loadMine()
  }, { signal })
  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (submitting || !listReady) return
    const input = { type: type.value, title: title.value, content: content.value }
    submitting = true
    submitButton.disabled = true
    submitButton.textContent = '신청 중...'
    formFeedback.show('신청을 접수하고 있습니다.')
    try {
      await service.create(input)
      if (!active()) return
      if (title.value === input.title && content.value === input.content) {
        title.value = ''
        content.value = ''
      }
      formFeedback.show(status.value && status.value !== 'REQUESTED'
        ? '서비스 신청이 접수되었습니다. 신청 내역은 처리 상태를 전체 또는 접수로 변경하면 확인할 수 있습니다.'
        : '서비스 신청이 접수되었습니다.')
      await Promise.all([loadMine(), loadAdmin()])
    } catch (error) {
      if (active()) formFeedback.show(error.message || '서비스 신청을 접수하지 못했습니다.', true)
    } finally {
      submitting = false
      if (active()) {
        submitButton.disabled = !listReady
        submitButton.textContent = '신청 등록'
      }
    }
  }, { signal })

  async function cancel(row) {
    if (actionPending || !window.confirm('선택한 서비스 신청을 취소하시겠습니까?')) return
    actionPending = true
    try {
      await service.cancel(row.id)
      if (!active()) return
      feedback.show('서비스 신청을 취소했습니다.')
      await Promise.all([loadMine({ preserveFeedback: true }), loadAdmin()])
    } catch (error) {
      if (active()) feedback.show(error.message || '신청을 취소하지 못했습니다.', true)
    } finally {
      actionPending = false
    }
  }

  void loadMine()
  void loadAdmin()
  return () => {
    disposed = true
    listVersion++
    adminVersion++
    grid.dispose()
    adminGrid?.dispose()
  }
}

/*
 * [코드 리뷰] 신청·취소·관리자 처리는 기존 서비스 API를 사용하고 상세 값은 텍스트로 표시한다.
 * [초보자 핵심 개념] 1) 요청 순서 번호는 이전 조회가 최신 결과를 덮는 일을 막는다.
 * 2) 버튼 노출은 편의 기능이며 서버가 신청자·관리자 권한을 다시 확인한다.
 */
