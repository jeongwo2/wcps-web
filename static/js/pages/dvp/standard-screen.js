/** 표준 조회·본인 신청·업무 담당자 검토를 기존 개발자 포털 Service에 연결한다. */
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { panel } from '../../components/ui/panel.js'
import { dataGrid } from '../../components/kit/screen-kit.js'

const statuses = { REQUESTED: '신청', SUPPLEMENT: '보완 요청', APPROVED: '승인', REJECTED: '반려' }

/** 표준 API 연결 화면을 구성하고 이동 시 후속 렌더링을 중단한다. */
export function mountStandards({ container, code, service, signal }) {
  let disposed = false
  let version = 0
  let page = 1
  let editing
  let selected
  let definition
  const review = code === 'DVP_STD_REVIEW'
  const inquiry = code === 'DVP_STD_INQ'
  const feedback = element('p', { attrs: { role: 'status', 'aria-live': 'polite' } })
  const list = element('div', { attrs: { 'aria-live': 'polite' } })
  const detail = element('div', { className: 'developer-page__detail' }, [element('p', { text: '목록에서 항목을 선택해 주세요.' })])
  /** 화면 생명주기와 공통 버튼 스타일을 적용한다. */
  const button = (text, action) => actionButton(text, action, { signal, className: 'button button-secondary' })
  /** 명시적 레이블이 연결된 입력 컨트롤을 만든다. */
  function field(name, title, type = 'text', attrs = {}) {
    const control = element(type === 'textarea' ? 'textarea' : 'input', { className: 'form-control', attrs: {
      id: `std-${name}`, name, ...(type === 'textarea' ? { rows: '4' } : { type }), ...attrs,
    } })
    return { control, node: element('div', {}, [element('label', { text: title, attrs: { for: `std-${name}` } }), control]) }
  }
  /** 선택 항목의 값을 읽기 전용 상세에 표시한다. */
  function show(row) {
    selected = row
    if (review && definition) definition.control.value = row.description || ''
    const text = Object.entries(row).filter(([, value]) => value !== null && value !== undefined)
      .map(([key, value]) => `${key}: ${value}`).join('\n')
    detail.replaceChildren(element('h3', { text: row.name || '상세 정보' }), element('pre', { text }))
    if (inquiry && kind.value === 'terms') {
      const words = element('p', { text: '구성 단어를 불러오는 중입니다.', attrs: { role: 'status' } })
      detail.append(words)
      void service.termWords(row.id).then((items) => {
        if (!disposed && selected === row) words.textContent = items.length
          ? `구성 단어: ${items.map((item) => `${item.name} (${item.abbr})`).join(' → ')}`
          : '등록된 구성 단어가 없습니다.'
      }).catch(() => { if (!disposed && selected === row) words.textContent = '구성 단어를 조회하지 못했습니다.' })
    }
    if (inquiry && kind.value === 'terms') detail.append(button('이 용어의 사용처 조회', async () => {
      try {
        const rows = await service.usages(row.id)
        if (!disposed && selected === row) detail.append(element('pre', { text: rows.length ? JSON.stringify(rows, null, 2) : '현재 DB에서 같은 컬럼명을 사용하는 테이블이 없습니다.' }))
      } catch { if (!disposed) feedback.textContent = '사용처를 조회하지 못했습니다.' }
    }))
    if (!inquiry && !review && ['SUPPLEMENT', 'REJECTED'].includes(row.status)) detail.append(button('내용 보완 후 재신청', () => {
      editing = row.id
      for (const [name, control] of Object.entries(controls)) control.value = row[name] ?? ''
      submit.textContent = '보완 내용 재신청'
      updateFields()
      controls.name.focus()
    }))
    decisions.forEach((entry) => { entry.disabled = row.status !== 'REQUESTED' })
  }
  const kind = element('select', { className: 'form-control', attrs: { id: 'std-kind' } }, (inquiry
    ? [['terms', '용어'], ['words', '단어'], ['domains', '도메인'], ['codes', '코드']]
    : [['', '전체 상태'], ...Object.entries(statuses)]).map(([value, text]) => element('option', { text, attrs: { value } })))
  if (review) kind.value = 'REQUESTED'
  const keyword = field('keyword', '검색어', 'search', { maxlength: '50', placeholder: '표준 명칭·영문명 검색' })
  const count = element('span', { className: 'developer-page__count' })
  const previous = button('이전', () => { page -= 1; void load() })
  const next = button('다음', () => { page += 1; void load() })
  const refresh = button('조회', () => { page = 1; void load() })
  const decisions = []
  const controls = {}
  let submit
  /** 표준 목록 또는 신청·검토 목록을 조회하고 결과 건수·페이지를 갱신한다. */
  async function load() {
    const current = ++version
    refresh.disabled = true; previous.disabled = true; next.disabled = true
    list.setAttribute('aria-busy', 'true')
    try {
      const data = inquiry ? await service.standards(kind.value, keyword.control.value.trim(), page) : await service.requests(review, kind.value)
      if (disposed || current !== version) return
      const rows = inquiry ? data.content : data
      if (!Array.isArray(rows)) throw new Error('Invalid list')
      const total = inquiry ? data.totalCount : rows.length
      count.textContent = `${total}건${inquiry ? ` · ${page}페이지` : ''}`
      selected = null
      if (review && definition) definition.control.value = ''
      decisions.forEach((entry) => { entry.disabled = true })
      detail.replaceChildren(element('p', { text: '목록에서 항목을 선택해 주세요.' }))
      list.replaceChildren(dataGrid([
        { title: '명칭', render: (row) => button(row.name || row.value, () => show(row)) },
        { title: inquiry ? '영문·식별자' : '신청 유형', render: (row) => inquiry ? row.eng || row.abbr || row.value || row.id : row.type === 'TERM' ? '용어' : '도메인' },
        { title: inquiry ? '도메인·타입' : '처리 상태', render: (row) => inquiry ? row.domainName || row.dataType || row.groupName || '—' : statuses[row.status] || row.status },
      ], rows, { caption: inquiry ? '승인 표준 조회 결과' : review ? '검토 대상 표준 신청' : '내 표준 신청 목록' }))
      previous.disabled = !inquiry || page <= 1
      next.disabled = !inquiry || page * 20 >= total
    } catch {
      if (!disposed && current === version) list.replaceChildren(element('p', { text: '정보를 조회하지 못했습니다. 개발 환경·권한을 확인하고 다시 조회해 주세요.', attrs: { role: 'alert' } }))
    } finally {
      if (!disposed && current === version) { refresh.disabled = false; list.setAttribute('aria-busy', 'false') }
    }
  }
  kind.addEventListener('change', () => { page = 1; void load() }, { signal })
  container.append(feedback, panel(inquiry ? '표준 찾기' : review ? '검토 대상 조회' : '내 신청 조회', [
    element('div', { className: 'developer-page__filters' }, [
      element('div', {}, [element('label', { text: inquiry ? '표준 구분' : '처리 상태', attrs: { for: 'std-kind' } }), kind]),
      ...(inquiry ? [keyword.node] : []), refresh,
    ]), count,
  ]), element('div', { className: 'developer-page__split' }, [panel('조회 결과', [list, ...(inquiry ? [element('div', { className: 'developer-page__actions' }, [previous, next])] : [])]), panel('선택 항목 상세', [detail])]))

  /** 유형에 필요한 필드만 활성화하고 서버 검증을 위한 필수값을 안내한다. */
  function updateFields() {
    const term = controls.type.value === 'TERM'
    for (const name of ['eng', 'domainId']) { controls[name].disabled = !term; controls[name].required = term }
    for (const name of ['dataType', 'dataLength', 'decimalLen']) controls[name].disabled = term
    controls.dataType.required = !term
  }
  if (!inquiry && !review) {
    const form = element('form', { className: 'developer-page__form' })
    const type = element('select', { className: 'form-control', attrs: { id: 'std-type' } }, [['TERM', '용어 등록 신청'], ['DOMAIN', '도메인 등록 신청']].map(([value, text]) => element('option', { text, attrs: { value } })))
    controls.type = type
    form.append(element('div', {}, [element('label', { text: '신청 유형', attrs: { for: 'std-type' } }), type]))
    for (const [name, title, inputType, attrs] of [
      ['name', '신청 명칭', 'text', { required: '', maxlength: '100' }],
      ['eng', '컬럼 영문명', 'text', { maxlength: '100', pattern: '[a-z][a-z0-9_]{1,99}' }],
      ['domainId', '표준 도메인 ID · 표준 조회에서 확인', 'number', { min: '1', step: '1' }],
      ['dataLength', '길이·정밀도', 'number', { min: '1', max: '4000', step: '1' }],
      ['decimalLen', '소수 자릿수', 'number', { min: '0', max: '30', step: '1' }],
      ['description', '업무 정의·신청 사유', 'textarea', { required: '', maxlength: '500' }],
    ]) { const input = field(name, title, inputType, attrs); controls[name] = input.control; form.append(input.node) }
    controls.dataType = element('select', { className: 'form-control', attrs: { id: 'std-dataType' } }, ['VARCHAR', 'CHAR', 'INT', 'BIGINT', 'DECIMAL', 'DATE', 'DATETIME', 'TIME'].map((value) => element('option', { text: value, attrs: { value } })))
    form.append(element('div', {}, [element('label', { text: '데이터 타입 · 도메인 신청', attrs: { for: 'std-dataType' } }), controls.dataType]))
    submit = element('button', { className: 'button', text: '등록 신청', attrs: { type: 'submit' } })
    form.append(element('div', { className: 'developer-page__actions' }, [submit, button('새 신청 작성', () => { editing = null; form.reset(); submit.textContent = '등록 신청'; updateFields(); controls.name.focus() })]))
    type.addEventListener('change', updateFields, { signal })
    form.addEventListener('submit', async (event) => {
      event.preventDefault()
      if (!form.reportValidity() || submit.disabled) return
      const term = type.value === 'TERM'
      const body = { type: type.value, name: controls.name.value.trim(), description: controls.description.value.trim(),
        ...(term ? { eng: controls.eng.value.trim(), domainId: Number(controls.domainId.value) } : {
          dataType: controls.dataType.value, dataLength: controls.dataLength.value ? Number(controls.dataLength.value) : null,
          decimalLen: controls.decimalLen.value ? Number(controls.decimalLen.value) : null,
        }) }
      if (!body.name || !body.description) { feedback.textContent = '신청 명칭과 업무 정의를 입력해 주세요.'; return }
      submit.disabled = true
      try {
        await service.submit(body, editing)
        if (disposed) return
        editing = null; form.reset(); updateFields(); submit.textContent = '등록 신청'
        feedback.textContent = '신청을 접수했습니다. 검토 결과를 목록에서 확인해 주세요.'
        await load()
      } catch { if (!disposed) feedback.textContent = '신청을 접수하지 못했습니다. 입력값·도메인·신청 상태를 확인해 주세요.' }
      finally { if (!disposed) submit.disabled = false }
    }, { signal })
    updateFields()
    container.append(panel('용어·도메인 등록 신청', [element('p', { className: 'developer-page__note', text: '승인 전에는 컬럼 표준으로 사용할 수 없습니다. 입력값·중복·도메인·신청자·상태는 서버에서 재검증합니다.' }), form]))
  }
  if (review) {
    definition = field('definition', '검토 업무 정의 · 승인 시 표준에 반영', 'textarea', { maxlength: '500' })
    const opinion = field('opinion', '검토 의견 · 보완·반려 시 필수', 'textarea', { maxlength: '500' })
    for (const [decision, title] of [['APPROVE', '승인'], ['SUPPLEMENT', '보완 요청'], ['REJECT', '반려']]) {
      const action = button(title, async () => {
        if (!selected || selected.status !== 'REQUESTED') return
        const comment = opinion.control.value.trim()
        const description = definition.control.value.trim()
        if (decision !== 'APPROVE' && !comment) { feedback.textContent = '보완·반려 사유를 입력해 주세요.'; opinion.control.focus(); return }
        if (decision === 'APPROVE' && !description) { feedback.textContent = '승인할 업무 정의를 입력해 주세요.'; definition.control.focus(); return }
        const id = selected.id
        if (!window.confirm(`선택한 신청을 ${title} 처리하시겠습니까?`)) return
        decisions.forEach((entry) => { entry.disabled = true })
        try { await service.review(id, decision, comment, description || undefined); if (!disposed) { feedback.textContent = `${title} 처리했습니다.`; opinion.control.value = ''; await load() } }
        catch { if (!disposed) { feedback.textContent = '검토를 처리하지 못했습니다. 권한·상태를 확인한 후 다시 조회해 주세요.'; await load() } }
      })
      action.disabled = true
      decisions.push(action)
    }
    container.append(panel('검토 결과 입력', [definition.node, opinion.node, element('div', { className: 'developer-page__actions' }, decisions)]))
  }
  void load()
  return () => { disposed = true; version += 1 }
}
