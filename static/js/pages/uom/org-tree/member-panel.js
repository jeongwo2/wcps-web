/**
 * @fileName member-panel.js
 * @description 오른쪽 아래 "소속원 관리" 영역: 겸직자 포함 체크, 사용자 관리 이동, 소속 구분·검색, 소속원 표, 페이징.
 * @see 화면설계서 UOM_DEPT_MGT ⑤
 * @dependencies helpers.js, components/kit/screen-kit.js
 * @연계API listMembers (organization-service.js)
 * @history 2026.12.25 org-tree-screen.js 에서 분리
 */
import { element } from '../../../common/dom.js'
import { panel } from '../../../components/ui/panel.js'
import { selectControl, wrappedFormField } from '../../../components/form/form-field.js'
import { dataGrid, renderPagination } from '../../../components/kit/screen-kit.js'
import { LABELS, field } from './helpers.js'

/**
 * @param {Object} ctx - context.js 가 만든 공유 보따리
 * @returns {Object} element, load(page), clear(), showSummary(values), setCountText(text)
 */
export function createMemberPanel(ctx) {
  const { state, service, feedback } = ctx

  const memberCount = element('p', { attrs: { role: 'status' } })
  const memberBox = element('div')
  const memberFooter = element('div')
  const searchInput = field('member-search', 'search', { maxlength: '100', 'aria-label': '소속원 성명 또는 사번', placeholder: '성명 / 사번' })
  const affiliation = selectControl('dept-affiliation', [
    { value: 'ALL', label: '전체' },
    { value: 'PRIMARY', label: '원소속' },
    { value: 'CONCURRENT', label: '겸직자' },
  ], { attrs: { 'aria-label': '소속 구분' } })
  const includeConcurrent = field('include-concurrent', 'checkbox')
  includeConcurrent.checked = true

  const goUserButton = ctx.button('사용자 관리 이동', () => feedback.show('사용자 관리 화면으로 이동할 수 있도록 메뉴 권한을 확인해 주세요.'))
  const searchForm = element('form', { className: 'organization-member-search' }, [
    wrappedFormField('소속 구분', affiliation),
    wrappedFormField('성명 / 사번', searchInput),
    ctx.button('조회', () => void load(1)),
    ctx.button('겸직자 추가', () => void ctx.parts.dialogs.addConcurrent()),
  ])
  const toolbar = element('div', { className: 'organization-member-toolbar' }, [
    element('label', { className: 'organization-inactive-filter', attrs: { for: includeConcurrent.id } }, [
      includeConcurrent,
      element('span', { text: '겸직자 포함' }),
    ]),
    goUserButton,
  ])
  const panelElement = panel('소속원 관리', [
    element('div', { className: 'organization-member-heading' }, [memberCount, toolbar]),
    searchForm,
    memberBox,
    memberFooter,
  ], { className: 'panel organization-members-panel' })

  searchForm.addEventListener('submit', (event) => {
    event.preventDefault()
    void load(1)
  }, { signal: ctx.signal })
  includeConcurrent.addEventListener('change', () => {
    if (state.mode === 'edit') void load(1)
  }, { signal: ctx.signal })

  /** 표·페이징을 비운다(부서를 바꾸거나 신규 등록으로 전환할 때). */
  function clear() {
    memberBox.replaceChildren()
    memberFooter.replaceChildren()
  }

  function setCountText(text) {
    memberCount.textContent = text
  }

  /** 부서 상세를 채울 때 제목 줄 문구를 갱신한다. */
  function showSummary(values) {
    memberCount.textContent = state.mode === 'edit'
      ? `소속원 (원소속 ${values.primaryCount || 0}명 / 겸직 ${values.concurrentCount || 0}명)`
      : '소속원'
  }

  /** 소속원 표 컬럼 정의 */
  function memberColumns() {
    return [
      { title: '소속구분', render: (row) => LABELS[row.affiliation] },
      { title: '사번 / 외부 계정', render: (row) => row.employeeNo },
      { title: '성명', render: (row) => row.name },
      { title: '직급', render: (row) => row.position || '-' },
      { title: '직책', render: (row) => row.duty || '-' },
      { title: '부서장', render: (row) => (row.head ? '부서장' : '-') },
      { title: '겸직 유효기간', render: (row) => (row.affiliation === 'CONCURRENT' ? `${row.startDate} ~ ${row.endDate || '계속'}` : '-') },
      { title: '재직 / 계정상태', render: (row) => `${LABELS[row.employeeStatus] || row.employeeStatus} / ${LABELS[row.accountStatus] || row.accountStatus}` },
    ]
  }

  /** 선택한 부서의 소속원을 서버에서 받아 표로 그린다. */
  async function load(pageNumber = 1) {
    if (state.mode !== 'edit') return
    const version = ++state.memberVersion
    const id = state.selected
    state.memberPage = pageNumber
    clear()
    memberCount.textContent = '소속원을 조회하고 있습니다.'

    try {
      // 겸직자 포함을 끄면 원소속만 조회한다.
      const requestedAffiliation = !includeConcurrent.checked && affiliation.value === 'ALL' ? 'PRIMARY' : affiliation.value
      const result = await service.listMembers(id, {
        page: state.memberPage, size: state.memberSize, affiliation: requestedAffiliation, keyword: searchInput.value.trim(),
      })
      if (state.disposed || version !== state.memberVersion || state.selected !== id) return

      memberCount.textContent = `소속원 (원소속 ${state.current?.primaryCount || 0}명 / 겸직 ${state.current?.concurrentCount || 0}명) · 총 ${result.totalCount}명`
      memberBox.replaceChildren(dataGrid(memberColumns(), result.content, {
        caption: '부서 소속원 및 겸직자', emptyText: '조건에 맞는 소속원이 없습니다.',
      }))
      renderPagination(
        memberFooter,
        { ...result, size: state.memberSize, page: state.memberPage },
        (next) => void load(next),
        (size) => { state.memberSize = size; void load(1) },
        ctx.signal,
      )
    } catch (error) {
      if (state.disposed || version !== state.memberVersion) return
      memberCount.textContent = ''
      feedback.show(error.message, true)
    }
  }

  return { element: panelElement, load, clear, setCountText, showSummary }
}
