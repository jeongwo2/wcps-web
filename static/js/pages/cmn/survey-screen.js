import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { formInput, inputControl, selectControl, withAllOption, wrappedFormField } from '../../components/form/form-field.js'
import { createFeedback, dataGrid, renderPagination } from '../../components/kit/screen-kit.js'
import { createModal } from '../../components/ui/modal.js'
import { createParticipationPreview, createSurveyApi } from '../../features/participation/participation-service.js'

export function mount({ container, preview, request, signal }) {
  const service = preview ? createParticipationPreview('SURV') : null
  const api = !preview && typeof request === 'function' ? createSurveyApi({ request, signal }) : null
  const feedback = createFeedback(), modal = createModal(), drafts = new Map()
  const root = element('div', { className: 'portal-page survey-page' })
  const content = element('div'), tabs = element('div', { className: 'survey-tabs', attrs: { 'aria-label': '설문 상태' } })
  const keyword = formInput('search', { id: 'survey-search', attrs: { placeholder: '설문 제목 검색', maxlength: '100', 'aria-label': '설문 제목 검색' } })
  const button = (label, handler, className = 'button button-secondary') => actionButton(label, handler, { className, signal })
  let tab = 'OPEN', disposed = false, targetValue = '', anonymityValue = '', sortValue = 'deadline', version = 0, busy = false, page = 1, size = 10
  container.append(root)
  root.append(
    element('h1', { text: '설문조사' }),
    ...(preview || !api ? [element('p', { className: 'notice', text: preview ? '미리보기 데이터입니다. 응답은 실제로 제출되지 않으며 화면을 벗어나면 사라집니다.' : '설문 서비스 연결을 준비 중입니다. 실제 설문 조회와 응답은 제공되지 않습니다.' })] : []),
    feedback.node, content, modal.element)

  const normalize = row => ({ partId: row.id, title: row.title, anonymous: row.anonymous, target: row.targetType === 'DEPT' ? '부서' : '전사', startDate: row.startDate, endDate: row.endDate, organizer: row.organizer, minutes: row.minutes, participants: row.participants, maxCount: row.targetCount, items: Array.from({ length: row.questionCount }), closed: row.status === 'END', entry: row.myStatus === 'SUBMITTED', draftCount: row.myStatus === 'DRAFT' ? row.myAnsweredCount : null, resultOpen: row.resultOpen })
  async function renderList() {
    if (disposed) return
    const current = ++version
    let rows = service?.list() || [], counts
    if (api) {
      try {
        const params = { tab: tab === 'JOINED' ? 'DONE' : tab, sort: sortValue.toUpperCase() }
        if (keyword.value.trim()) params.keyword = keyword.value.trim()
        if (targetValue) params.target = targetValue === '부서' ? 'DEPT' : 'ALL'
        if (anonymityValue) params.anonymous = anonymityValue === 'anonymous' ? 'Y' : 'N'
        const response = await api.list(params)
        if (disposed || current !== version) return
        rows = response.items.map(normalize)
        counts = [response.openCount, response.doneCount, response.closedCount]
        feedback.show('')
      } catch (error) {
        if (!disposed && current === version) { feedback.show(error.message, true); content.replaceChildren(element('p', { text: '설문 목록을 불러오지 못했습니다.' }), button('다시 조회', renderList)) }
        return
      }
    }
    const groups = [
      ['OPEN', '진행 중 · 참여대상', counts?.[0] ?? rows.filter(row => !row.closed && !row.entry).length],
      ['JOINED', '내가 참여한 설문', counts?.[1] ?? rows.filter(row => row.entry).length],
      ['CLOSED', '종료됨 · 결과', counts?.[2] ?? rows.filter(row => row.closed).length],
    ]
    tabs.replaceChildren(...groups.map(([value, label, count]) => {
      const control = button(`${label} (${count})`, () => { tab = value; page = 1; renderList() }, 'survey-tab')
      control.setAttribute('aria-pressed', String(tab === value))
      return control
    }))
    const target = selectControl('survey-target', withAllOption([{ value: '전사', label: '전사' }, { value: '부서', label: '부서' }]), { value: targetValue })
    const anonymity = selectControl('survey-anonymity', withAllOption([{ value: 'anonymous', label: '익명' }, { value: 'named', label: '실명' }]), { value: anonymityValue })
    const sort = selectControl('survey-sort', [{ value: 'deadline', label: '마감임박순' }, { value: 'latest', label: '최신순' }], { value: sortValue })
    target.disabled = anonymity.disabled = sort.disabled = !preview && !api
    target.addEventListener('change', () => { targetValue = target.value; renderList() }, { signal })
    anonymity.addEventListener('change', () => { anonymityValue = anonymity.value; renderList() }, { signal })
    sort.addEventListener('change', () => { sortValue = sort.value; renderList() }, { signal })
    const resetButton = button('초기화', () => { keyword.value = ''; targetValue = ''; anonymityValue = ''; sortValue = 'deadline'; page = 1; renderList() })
    const searchButton = button('조회', () => { page = 1; renderList() }, 'button')
    const filterActions = element('div', { className: 'search-actions' }, [resetButton, searchButton])
    const filter = element('div', { className: 'survey-search-grid' }, [wrappedFormField('익명 여부', anonymity), wrappedFormField('대상', target), wrappedFormField('정렬', sort), wrappedFormField('키워드 검색', keyword), filterActions])
    const filtered = rows.filter(row => (tab === 'OPEN' ? !row.closed && !row.entry : tab === 'JOINED' ? Boolean(row.entry) : row.closed) && row.title.toLocaleLowerCase('ko-KR').includes(keyword.value.trim().toLocaleLowerCase('ko-KR')) && (!targetValue || row.target === targetValue) && (!anonymityValue || row.anonymous === (anonymityValue === 'anonymous')))
    filtered.sort((a, b) => sortValue === 'latest' ? b.startDate.localeCompare(a.startDate) : a.endDate.localeCompare(b.endDate))
    const cards = element('div', { className: 'survey-cards' })
    if (!filtered.length) {
      const empty = element('div', { className: 'survey-empty' }, [element('strong', { text: preview || api ? (tab === 'OPEN' ? '현재 참여 가능한 설문이 없습니다.' : '표시할 설문이 없습니다.') : '설문 서비스 연결 후 목록을 확인할 수 있습니다.' }), element('p', { text: preview || api ? '검색 조건 또는 다른 설문함을 확인해 주세요.' : '서비스 연결 상태는 관리자에게 문의해 주세요.' })])
      if ((preview || api) && tab === 'OPEN') empty.append(button('참여 완료 설문 보기', () => { tab = 'JOINED'; renderList() }))
      cards.append(empty)
    }
    page = Math.min(page, Math.max(1, Math.ceil(filtered.length / size)))
    const displayRows = filtered.slice((page - 1) * size, page * size).map((row, index) => {
      const saved = drafts.get(row.partId)
      const answered = value => Array.isArray(value) ? value.length > 0 : Boolean(value?.trim())
      const draftCount = saved ? Object.values(saved).filter(answered).length : row.draftCount
      const hasDraft = draftCount !== null && draftCount !== undefined
      const status = row.entry ? '제출 완료' : row.closed ? (row.resultOpen ? '종료 · 결과 공개' : '종료 · 결과 비공개') : hasDraft ? `작성 중 · ${draftCount}/${row.items.length}` : '참여 가능'
      const days = Math.ceil((Date.parse(`${row.endDate}T00:00:00+09:00`) - Date.parse(`${new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' })}T00:00:00+09:00`)) / 86400000)
      return { row, number: filtered.length - (page - 1) * size - index, status, deadline: row.closed ? '종료' : days >= 0 ? (days === 0 ? 'D-day' : `D-${days}`) : '기간 만료', hasDraft }
    })
    if (filtered.length) cards.append(dataGrid([
      { title: '번호', render: item => String(item.number) },
      { title: '마감상태', render: item => item.deadline },
      { title: '익명구분', render: item => item.row.anonymous ? '🔒 익명' : '👤 실명' },
      { title: '설문 제목 (예상 소요시간)', render: item => `${item.row.title} · 약 ${item.row.minutes}분 · ${item.row.items.length}문항` },
      { title: '참여 기간', render: item => element('div', { className: 'survey-period-cell' }, [
        element('span', { text: item.row.startDate }),
        element('span', { text: '~' }),
        element('span', { text: item.row.endDate }),
      ]) },
      { title: '내 상태', render: item => item.status },
      { title: '참여/결과', render: item => item.row.closed && item.row.resultOpen ? button('결과 통계 보기', () => openResult(item.row), 'button') : item.row.entry || item.row.closed ? '—' : button(item.hasDraft ? '계속 참여하기' : '참여하기', () => openForm(item.row), 'button') },
    ], displayRows, { caption: '설문조사 목록' }))
    const pagination = element('div', { className: 'list-footer' })
    renderPagination(pagination, { page, totalPages: Math.ceil(filtered.length / size), size }, next => { page = next; renderList() }, next => { size = next; page = 1; renderList() }, signal, { className: 'pagination-footer list-footer', ariaLabel: '설문 목록 페이지' })
    const searchRow = element('section', { className: 'survey-search-panel' }, [element('div', { className: 'survey-toolbar' }, [element('strong', { text: '설문 상태' }), tabs]), filter])
    content.replaceChildren(searchRow, element('div', { className: 'survey-list-heading', text: `목록 총 ${filtered.length}건` }), cards, pagination)
  }

  async function openForm(row) {
    if (!api) { renderForm(row); return }
    const current = ++version
    try {
      const detail = await api.detail(row.partId)
      if (disposed || current !== version) return
      const items = detail.questions.map(q => ({ id: String(q.qNo), label: q.title, type: q.type === 'MULTI' ? 'multiple' : q.type === 'TEXT' ? 'text' : 'single', required: q.reqYn === 'Y', options: q.opts || [], maxSelect: q.maxSelect || (q.opts || []).length, maxLength: q.maxLength || 500 }))
      drafts.set(row.partId, detail.myAnswers || {})
      renderForm({ ...normalize(detail.summary), description: detail.description, items })
    } catch (error) { if (!disposed && current === version) feedback.show(error.message, true) }
  }
  async function openResult(row) {
    if (!api) { renderResult(row); return }
    const current = ++version
    try {
      const result = await api.result(row.partId)
      if (disposed || current !== version) return
      const sections = result.questions.map(q => element('section', { className: 'survey-question' }, [
        element('h3', { text: `Q${q.qNo}. ${q.title} · ${q.answered}명 응답` }),
        ...(q.items || []).map(item => element('div', { className: 'survey-result-row' }, [element('span', { text: item.label }), element('progress', { attrs: { max: 100, value: item.percent, 'aria-label': `${item.label} 응답 비율` } }), element('span', { text: `${Number(item.percent).toFixed(1)}% (${item.count}명)` })])),
        ...(q.texts || []).map(text => element('p', { text })),
      ]))
      content.replaceChildren(element('div', { className: 'survey-form__heading' }, [element('div', {}, [element('h2', { text: `${row.title} — 결과 통계`, attrs: { tabindex: '-1' } }), element('p', { text: `응답 ${result.respondents}명 · ${row.startDate} ~ ${row.endDate}` })]), button('목록으로', renderList)]), ...sections, button('목록으로', renderList))
      content.querySelector('h2')?.focus()
    } catch (error) { if (!disposed && current === version) feedback.show(error.message, true) }
  }
  function renderForm(row) {
    const saved = drafts.get(row.partId) || {}
    const form = element('form', { className: 'survey-form' })
    const progressText = element('span', { attrs: { role: 'status' } })
    const progress = element('progress', { className: 'survey-progress', attrs: { max: row.items.length || 1, value: 0, 'aria-label': '응답 진행률' } })
    const controls = row.items.map((item, index) => {
      const question = element('fieldset', { className: 'survey-question' }, [element('legend', { text: `Q${index + 1}. ${item.label}${item.required ? ' *' : ''}${item.type === 'multiple' ? ` (최대 ${item.maxSelect}개)` : ''}` })])
      let read
      if (item.type === 'text') {
        const input = element('textarea', { className: 'form-control', attrs: { maxlength: item.maxLength, rows: 4, 'aria-label': item.label, ...(item.required ? { required: '' } : {}) } })
        input.value = saved[item.id] || ''
        const counter = element('p', { className: 'survey-counter' })
        const updateCounter = () => { counter.textContent = `${input.value.length} / ${item.maxLength}자` }
        input.addEventListener('input', updateCounter, { signal }); updateCounter()
        question.append(input, counter); read = () => input.value.trim()
      } else {
        const choices = item.options.map((value, optionIndex) => {
          const input = inputControl(item.type === 'multiple' ? 'checkbox' : 'radio', { value, attrs: { name: `survey-${item.id}`, id: `survey-${item.id}-${optionIndex}` } })
          input.value = value
          input.checked = item.type === 'multiple' ? (saved[item.id] || []).includes(value) : saved[item.id] === value
          if (item.type === 'single' && item.required) input.required = true
          return { value, input }
        })
        question.append(element('div', { className: 'survey-options' }, choices.map(({ value, input }) => element('label', {}, [input, document.createTextNode(value)]))))
        read = () => item.type === 'multiple' ? choices.filter(choice => choice.input.checked).map(choice => choice.value) : choices.find(choice => choice.input.checked)?.value || ''
      }
      form.append(question)
      return { item, question, read }
    })
    function updateProgress() {
      const count = controls.filter(({ read }) => { const value = read(); return Array.isArray(value) ? value.length : Boolean(value) }).length
      progress.value = count
      progressText.textContent = `${controls.length ? (count / controls.length * 100).toFixed(1) : 0}% · ${count} / ${controls.length}문항 응답 완료 · * 필수 응답`
    }
    form.addEventListener('input', updateProgress, { signal })
    updateProgress()
    const answers = () => Object.fromEntries(controls.map(({ item, read }) => [item.id, read()]))
    const save = button('임시 저장', async () => {
      if (busy) return
      busy = true; save.disabled = true
      try {
        if (api) await api.draft(row.partId, answers()); else drafts.set(row.partId, answers())
        if (disposed) return
        await renderList(); feedback.show(preview ? '미리보기 응답을 임시 저장했습니다. 화면을 벗어나면 사라집니다.' : '응답을 임시 저장했습니다.')
      } catch (error) { if (!disposed) feedback.show(error.message, true) }
      finally { busy = false; save.disabled = false }
    })
    const submit = element('button', { className: 'button', text: '설문 제출하기', attrs: { type: 'submit' } })
    form.append(element('div', { className: 'survey-form__actions' }, [button('목록으로', renderList), save, submit]))
    form.addEventListener('submit', event => {
      event.preventDefault()
      if (!form.reportValidity()) return
      for (const { item, question, read } of controls) {
        const value = read()
        if (item.type === 'multiple' && ((item.required && !value.length) || value.length > item.maxSelect)) {
          feedback.show(`${item.label}: 1개 이상 ${item.maxSelect}개 이하로 선택해 주세요.`, true); question.querySelector('input')?.focus(); return
        }
      }
      feedback.show('')
      const dialogBody = element('div', {}, [element('p', { text: '작성하신 응답을 최종 제출하시겠습니까?' }), element('p', { text: `설문 제목: ${row.title}` }), element('p', { text: progressText.textContent }), element('p', { text: '제출 후에는 응답을 수정하거나 취소할 수 없습니다.' })])
      dialogBody.append(element('div', { className: 'modal-actions' }, [button('취소', () => modal.close()), button('최종 제출', async event => {
        if (busy) return
        busy = true; event.currentTarget.disabled = true
        try {
          if (api) await api.submit(row.partId, answers()); else service.submit(row.partId, answers())
          if (disposed) return
          drafts.delete(row.partId); modal.close(); tab = 'JOINED'; await renderList(); feedback.show(preview ? '미리보기 응답을 제출했습니다. 실제로 저장되지는 않습니다.' : '설문 응답을 제출했습니다.')
        } catch (error) { if (!disposed) { modal.close(); feedback.show(error.message, true) } }
        finally { busy = false }
      }, 'button')]))
      modal.open('설문 최종 제출 확인', dialogBody)
    }, { signal })
    content.replaceChildren(element('div', { className: 'survey-form__heading' }, [element('div', {}, [element('h2', { text: row.title, attrs: { tabindex: '-1' } }), element('p', { text: `${row.anonymous ? '🔒 익명' : '👤 실명'} · ${row.target} 대상 · ${row.endDate}까지 · 약 ${row.minutes}분 · 총 ${row.items.length}문항` })]), button('목록으로', renderList)]),
      element('p', { className: 'notice', text: preview ? '응답은 미리보기로만 처리됩니다. 개인정보를 입력하지 마세요.' : row.description || '설문 내용을 확인한 후 응답해 주세요.' }),
      element('div', { className: 'survey-progress-wrap' }, [element('strong', { text: '응답 진행률' }), progress, progressText]), form)
    content.querySelector('h2')?.focus()
  }
  function renderResult(row) {
    if (!row.closed || !row.resultOpen) return
    const sections = row.items.filter(item => Array.isArray(item.results)).map((item, index) => {
      const total = item.results.reduce((sum, count) => sum + count, 0)
      return element('section', { className: 'survey-question' }, [element('h3', { text: `Q${index + 1}. ${item.label}` }), ...item.options.map((option, i) => {
        const count = item.results[i], percent = total ? count / total * 100 : 0
        return element('div', { className: 'survey-result-row' }, [element('span', { text: option }), element('progress', { attrs: { max: 100, value: percent, 'aria-label': `${option} 응답 비율` } }), element('span', { text: `${percent.toFixed(1)}% (${count}명)` })])
      })])
    })
    content.replaceChildren(element('div', { className: 'survey-form__heading' }, [element('div', {}, [element('h2', { text: `${row.title} — 결과 통계`, attrs: { tabindex: '-1' } }), element('p', { text: `응답 ${row.participants}명 / 대상 ${row.maxCount}명 · ${row.startDate} ~ ${row.endDate} · ${row.anonymous ? '익명 집계' : '실명 설문 집계'}` })]), button('목록으로', renderList)]), ...sections, button('목록으로', renderList))
    content.querySelector('h2')?.focus()
  }
  keyword.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); page = 1; void renderList() } }, { signal })
  renderList()
  const dispose = () => { disposed = true; if (modal.element.open) modal.close(); modal.element.remove() }
  signal?.addEventListener('abort', dispose, { once: true })
  return dispose
}
