/**
 * @fileName addr-screen.js
 * @description 부서·이름·직급·직책으로 임직원을 찾는다.
 * @see 조직 > 임직원 찾기 (CDV_ORG_ADDR)
 * @dependencies organization-service.js, common/dom.js, components/kit/screen-kit.js
 */
import { createOrganizationService } from '../../features/organization/organization-service.js'
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { inputControl, selectControl, wrappedFormField } from '../../components/form/form-field.js'
import { badge, createFeedback, dataGrid, pageHeader, renderPagination } from '../../components/kit/screen-kit.js'

const flattenDepartments = (departments) => departments.flatMap((department) => [
  department,
  ...flattenDepartments(department.children || []),
])

/**
 * @description 공개 업무 연락처 디렉터리를 초기화하고 화면 종료 시 요청·이벤트를 정리한다.
 * @param {Object} context 라우트, 공통 요청 함수와 수명 신호
 * @returns {Function} 화면 종료 정리 함수
 */
export function mount({ container, request, preview, signal: parentSignal, route }) {
  const lifecycle = new AbortController()
  const signal = lifecycle.signal
  const service = createOrganizationService({ request, preview, signal })
  const feedback = createFeedback()
  const state = { rows: [], total: 0, page: 1, size: 20, loading: false }
  let requestVersion = 0
  let disposed = false
  const dispose = () => {
    disposed = true
    lifecycle.abort()
  }
  parentSignal?.addEventListener('abort', dispose, { once: true })

  const department = selectControl('directory-department', [{ value: '', label: '전체 부서' }])
  const keyword = inputControl('search', {
    id: 'directory-keyword',
    className: 'form-control',
    attrs: { maxlength: '100', autocomplete: 'off', placeholder: '성명·부서·직급·직책' },
  })
  const results = element('div')
  const footer = element('div', { className: 'list-footer' })
  const form = element('form', { className: 'search-box', attrs: { 'aria-label': '임직원 검색' } }, [
    // [변경 2026.12.23] 공통 .search-box(4열 그리드) 안에 2열 detail-form-grid 가 중첩돼 부서·검색어 입력이 겹쳤다 → 공통 검색 그리드 규칙(addr-search-grid)으로 교체.
    element('div', { className: 'addr-search-grid' }, [
      wrappedFormField('부서', department),
      wrappedFormField('검색어', keyword),
      element('div', { className: 'search-actions grid-full' }, [
        element('button', { className: 'button', text: '검색', attrs: { type: 'submit' } }),
        actionButton('초기화', () => {
          department.value = ''
          keyword.value = ''
          void search(1)
        }, { signal, className: 'button button-secondary' }),
      ]),
    ]),
  ])
  container.append(element('div', { className: 'portal-page' }, [
    ...pageHeader(route, '성명과 부서, 직급·직책으로 임직원을 찾을 수 있습니다.'),
    feedback.node,
    form,
    element('section', { className: 'panel' }, [
      element('div', { className: 'panel-heading' }, [
        element('h2', { text: '검색 결과' }),
        badge('공개 인사 정보만 표시', 'is-muted'),
        element('span', { attrs: { role: 'status' }, text: '검색 전' }),
      ]),
      results,
      footer,
    ]),
  ]))

  form.addEventListener('submit', (event) => {
    event.preventDefault()
    void search(1)
  }, { signal })

  /**
   * @description 현재 페이지의 검색 결과와 진행 상태를 안전한 DOM 텍스트로 표시한다.
   * @사용처 loadDepartments(), search().
   */
  function render() {
    const emptyText = state.loading
      ? '임직원 정보를 조회하고 있습니다.'
      : state.total
        ? '검색 결과가 없습니다.'
        : '검색 결과가 없습니다. 부서 또는 검색어를 바꾸어 다시 검색해 주세요.'
    results.setAttribute('aria-busy', String(state.loading))
    results.replaceChildren(dataGrid([
      { title: '성명', render: (row) => row.employeeNm || '—' },
      { title: '부서', render: (row) => row.deptNm || '—' },
      { title: '직급', render: (row) => row.positionNm || '—' },
      { title: '직책·직무', render: (row) => row.dutyNm || '—' },
    ], state.loading ? [] : state.rows, {
      caption: '임직원 검색 결과',
      emptyText,
    }))
    const count = results.closest('.panel')?.querySelector('[role="status"]')
    if (count) count.textContent = state.loading ? '조회 중' : `총 ${new Intl.NumberFormat('ko-KR').format(state.total)}명`
    if (state.loading || state.total === 0) {
      footer.replaceChildren()
      return
    }
    renderPagination(footer, {
      page: state.page,
      totalPages: Math.max(1, Math.ceil(state.total / state.size)),
      size: state.size,
    }, (page) => {
      void search(page)
    }, (size) => {
      state.size = size
      void search(1)
    }, signal, { ariaLabel: '임직원 검색 결과 페이지' })
  }

  /**
   * @description 공개 조직 트리를 부서 선택 목록으로 펼친다.
   * @사용처 mount().
   */
  async function loadDepartments() {
    try {
      const tree = await service.getDirectoryTree()
      if (disposed || !Array.isArray(tree)) return
      const options = flattenDepartments(tree).map((item) => ({
        value: String(item.deptId),
        label: `${'　'.repeat(Math.max(0, (item.deptLevel || 1) - 1))}${item.deptNm}`,
      }))
      department.replaceChildren(
        element('option', { text: '전체 부서', attrs: { value: '' } }),
        ...options.map((option) => element('option', { text: option.label, attrs: { value: option.value } })),
      )
      const requestedDepartment = new URL(globalThis.location.href).searchParams.get('dept_id')
      if (requestedDepartment && options.some((option) => option.value === requestedDepartment)) {
        department.value = requestedDepartment
      }
    } catch {
      if (!disposed) feedback.show('부서 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.', true)
    }
  }

  /**
   * @description 검색 조건과 페이지 정보를 서비스에 전달하고 결과·오류 상태를 갱신한다.
   * @param {number} page 조회할 페이지
   * @사용처 검색 폼, 초기화, 페이지 이동.
   */
  async function search(page) {
    const current = ++requestVersion
    state.loading = true
    state.rows = []
    state.total = 0
    render()
    try {
      const result = await service.searchDirectoryEmployees({
        deptId: department.value || undefined,
        keyword: keyword.value.trim(),
        page,
        size: state.size,
      })
      if (disposed || current !== requestVersion) return
      if (!Array.isArray(result?.content)) throw new Error('Invalid directory response')
      state.rows = result.content
      state.total = result.totalCount ?? result.content.length
      state.page = page
      feedback.show('')
    } catch {
      if (disposed || current !== requestVersion) return
      feedback.show('임직원 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.', true)
    } finally {
      if (!disposed && current === requestVersion) {
        state.loading = false
        render()
      }
    }
  }

  void loadDepartments().then(() => {
    if (!disposed) void search(1)
  })
  return dispose
}
