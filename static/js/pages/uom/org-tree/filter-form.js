/**
 * @fileName filter-form.js
 * @description 부서 관리 상단 "조회 조건" 영역(부서명/코드, 부서장, 원천, 상태, 초기화·조회). [설계서] 중지 포함 체크박스는 삭제.
 * @see 화면설계서 UOM_DEPT_MGT ②
 * @dependencies helpers.js, components/form/form-field.js
 * @history 2026.12.25 org-tree-screen.js 에서 분리
 */
import { element } from '../../../common/dom.js'
import { selectControl, wrappedFormField } from '../../../components/form/form-field.js'
import { field } from './helpers.js'

/**
 * @param {Object} ctx - context.js 가 만든 공유 보따리
 * @returns {Object} element(폼) 과 각 입력(keyword, manager, source, use), reset()
 */
export function createFilterForm(ctx) {
  const keyword = field('filter-keyword', 'search', { 'aria-label': '부서명 또는 코드', maxlength: '50', placeholder: '부서명 또는 부서코드' })
  const manager = field('filter-manager', 'search', { 'aria-label': '부서장 성명 또는 사번', maxlength: '30', placeholder: '성명 / 사번' })
  const source = selectControl('dept-filter-source', [
    { value: 'ALL', label: '전체' },
    { value: 'HR', label: 'HR연동' },
    { value: 'LOCAL', label: '자체생성' },
  ], { value: 'ALL' })
  const use = selectControl('dept-filter-use', [
    { value: 'Y', label: '사용중' },
    { value: 'ALL', label: '전체' },
    { value: 'N', label: '사용중지' },
  ], { value: 'Y' })

  const resetButton = ctx.button('초기화', () => ctx.actions.resetFilters())
  const searchButton = element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } })

  const form = element('form', { className: 'organization-filter-form', attrs: { 'aria-label': '부서 조회 조건' } }, [
    wrappedFormField('부서명 / 코드', keyword),
    wrappedFormField('부서장', manager),
    wrappedFormField('원천', source),
    wrappedFormField('상태', use),
    element('div', { className: 'search-actions' }, [resetButton, searchButton]),
  ])

  // 조회 버튼: 서버에서 트리를 다시 받아온다.
  form.addEventListener('submit', (event) => {
    event.preventDefault()
    if (ctx.state.busy) return
    void ctx.parts.tree.load(keyword.value.trim())
  }, { signal: ctx.signal })

  // 아래 4개는 이미 받아 둔 트리를 화면에서 다시 걸러서 보여준다(서버 호출 없음).
  for (const [control, eventName] of [[manager, 'input'], [source, 'change'], [use, 'change']]) {
    control.addEventListener(eventName, () => ctx.parts.tree.render(), { signal: ctx.signal })
  }

  /** 조회 조건을 기본값으로 되돌린다(트리 재조회는 호출한 쪽에서). */
  function reset() {
    keyword.value = ''
    manager.value = ''
    source.value = 'ALL'
    use.value = 'Y'
  }

  return { element: form, keyword, manager, source, use, reset }
}
