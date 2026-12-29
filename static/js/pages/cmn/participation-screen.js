/** 설문·행사의 모집 정보와 내 참여 내역을 구분하는 도메인 화면. 운영 API 연결 전에는 조회·저장을 차단한다. */
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { formInput, selectControl, withAllOption, wrappedFormField } from '../../components/form/form-field.js'
import { createFeedback, dataGrid, pageHeader } from '../../components/kit/screen-kit.js'
import { createModal } from '../../components/ui/modal.js'
import { createParticipationPreview } from '../../features/participation/participation-service.js'

export function mountParticipation({ container, route, preview, signal }, type) {
  const survey = type === 'SURV', education = type === 'EDU', label = survey ? '설문' : education ? '교육' : '행사'
  const service = preview ? createParticipationPreview(type) : null
  const modal = createModal(), feedback = createFeedback()
  const keyword = formInput('search', { id: 'participation-keyword', attrs: { maxlength: '100', disabled: !preview } })
  const status = selectControl('participation-status', withAllOption([{ value: 'OPEN', label: '참여 가능' }, { value: 'JOINED', label: '참여 완료' }]))
  status.disabled = !preview
  const list = element('div'), detail = element('div'), history = element('div')
  const button = (text, handler, className = 'button button-secondary') => actionButton(text, handler, { signal, className })
  let selectedId, disposed = false, surveyTab = 'OPEN'
  const drafts = new Map()
  const tabs = element('div', { className: 'tab-list', attrs: { 'aria-label': '?? ??' } })
  const form = element('form', { className: 'detail-form-grid search-grid', attrs: { 'aria-label': `${label} 검색` } }, [
    wrappedFormField('참여 상태', status), wrappedFormField(`${label} 제목`, keyword),
    element('div', { className: 'search-actions grid-full' }, [
      button('초기화', () => { keyword.value = ''; status.value = ''; render() }),
      element('button', { className: 'button', text: '검색', attrs: { type: 'submit', ...(!preview ? { disabled: '' } : {}) } }),
    ]),
  ])
  form.querySelectorAll('button').forEach(node => { node.disabled = !preview })
  container.append(element('div', { className: 'portal-page participation-page' }, [
    ...pageHeader(route, survey ? '설문 모집 정보를 확인하고 응답과 내 참여 내역을 관리합니다.' : `${label} 모집 정보를 확인하고 신청과 내 참여 내역을 관리합니다.`, preview),
    element('p', { className: 'notice', text: preview ? '미리보기입니다. 응답·신청은 실제로 전송되지 않으며 화면을 나가면 사라집니다.' : `${label} 목록·참여 API가 연결되지 않아 조회와 신청·응답은 제공되지 않습니다.` }),
    feedback.node,
    ...(survey ? [tabs] : []),
    element('section', { className: 'search-box' }, [element('h2', { className: 'section-title', text: `${label} 검색` }), form]),
    element('section', { className: 'panel' }, [element('div', { className: 'panel-heading' }, [element('h2', { text: `${label} 모집 목록` })]), list]),
    element('section', { className: 'panel' }, [element('div', { className: 'panel-heading' }, [element('h2', { text: `${label} 상세` })]), detail]),
    element('section', { className: 'panel' }, [element('div', { className: 'panel-heading' }, [element('h2', { text: '내 참여 내역' })]), history]),
    modal.element,
  ]))
  function renderDetail() {
    const row = service?.list().find(item => item.partId === selectedId)
    if (!row) { detail.replaceChildren(element('p', { className: 'muted', text: '목록에서 항목을 선택해 주세요.' })); return }
    const action = button(row.entry ? (survey ? '응답 확인' : '신청 확인') : (survey ? '설문 참여' : `${label} 신청`), () => open(row), 'button')
    detail.replaceChildren(element('h3', { text: row.title }), element('p', { className: 'portal-body', text: row.description }),
      element('p', { text: `모집 정원: ${row.maxCount ?? '제한 없음'}${preview ? ' (미리보기)' : ''}` }), action)
  }
  function render() {
    if (disposed) return
    const rows = service?.list() || []
    if (survey) {
      const groups = [
        ['OPEN', '?? ?', rows.filter(row => !row.closed && !row.entry).length],
        ['JOINED', '?? ??', rows.filter(row => row.entry).length],
        ['CLOSED', '???', rows.filter(row => row.closed).length],
      ]
      tabs.replaceChildren(...groups.map(([value, name, count]) => {
        const tab = button(`${name} (${count})`, () => { surveyTab = value; selectedId = undefined; render() }, `button ${surveyTab === value ? '' : 'button-secondary'}`)
        tab.setAttribute('aria-pressed', String(surveyTab === value))
        return tab
      }))
    }
    const word = keyword.value.trim().toLocaleLowerCase('ko-KR')
    const filtered = rows.filter(row => (!survey || (surveyTab === 'OPEN' ? !row.closed && !row.entry : surveyTab === 'JOINED' ? Boolean(row.entry) : row.closed)) && (!word || row.title.toLocaleLowerCase('ko-KR').includes(word)) &&
      (!status.value || (status.value === 'JOINED' ? row.entry : !row.closed && !row.entry)))
    list.replaceChildren(dataGrid([
      { title: `${label}명`, render: row => button(row.title, () => { selectedId = row.partId; renderDetail() }, 'text-button') },
      { title: '모집 정원', render: row => row.maxCount ?? '제한 없음' },
      { title: '모집 상태', render: row => row.closed ? '마감' : '모집 중' },
      { title: '내 참여 상태', render: row => row.entry ? (survey ? '응답 완료' : '신청 완료') : '미참여' },
    ], filtered, { caption: `${label} 모집 목록`, emptyText: preview ? '검색 조건에 맞는 모집이 없습니다.' : `${label} API 연결 후 모집 정보가 표시됩니다.` }))
    history.replaceChildren(dataGrid([
      { title: `${label}명`, render: row => row.title },
      { title: '상태', render: () => survey ? '응답 완료' : '신청 완료' },
      { title: '관리', render: row => button(survey ? '응답 확인' : '신청 확인', () => open(row)) },
    ], rows.filter(row => row.entry), { caption: '내 참여 내역', emptyText: '참여 내역이 없습니다.' }))
    renderDetail()
  }
  function open(row) {
    const body = element('form', { className: 'modal-form' }, [element('p', { text: row.description })])
    const answers = row.items.map(item => {
      const control = selectControl(`response-${item.id}`, [{ value: '', label: '선택해 주세요.' }, ...item.options.map(value => ({ value, label: value }))])
      control.required = true; control.value = row.entry?.response[item.id] || drafts.get(row.partId)?.[item.id] || ''; control.disabled = Boolean(row.entry)
      body.append(wrappedFormField(item.label, control))
      return { item, control }
    })
    const message = createFeedback()
    if (survey && !row.entry) {
      const progress = element('p', { attrs: { role: 'status' } })
      const updateProgress = () => { progress.textContent = `?? ??: ${answers.filter(({ control }) => control.value).length} / ${answers.length}??` }
      answers.forEach(({ control }) => control.addEventListener('change', updateProgress, { signal }))
      updateProgress()
      body.prepend(progress)
    }
    body.append(message.node)
    const close = button('닫기', () => modal.close())
    const actions = element('div', { className: 'modal-actions' }, [close])
    if (survey && !row.entry) actions.append(button('?? ??', () => {
      drafts.set(row.partId, Object.fromEntries(answers.map(({ item, control }) => [item.id, control.value])))
      modal.close(); render(); feedback.show('???? ??? ?? ??????. ? ??? ???? ?? ??? ?????.')
    }))
    if (!row.entry) actions.append(element('button', { className: 'button', text: survey ? '응답 제출' : '신청', attrs: { type: 'submit' } }))
    else {
      body.append(element('p', { text: survey ? '제출한 응답입니다.' : '신청이 완료되었습니다.' }))
      if (!survey) actions.append(button('신청 취소', () => {
        if (!globalThis.confirm(`${label} 신청을 취소하시겠습니까?`)) return
        service.cancel(row.partId); modal.close(); render(); feedback.show('미리보기 신청을 취소했습니다.')
      }, 'button button-danger'))
    }
    body.append(actions)
    body.addEventListener('submit', event => {
      event.preventDefault()
      if (row.entry) return
      try {
        service.submit(row.partId, Object.fromEntries(answers.map(({ item, control }) => [item.id, control.value])))
        drafts.delete(row.partId)
        modal.close(); render(); feedback.show(survey ? '미리보기 응답을 제출했습니다.' : '미리보기 신청을 완료했습니다.')
      } catch (error) { message.show(error.message, true) }
    }, { signal })
    modal.open(row.title, body)
  }
  form.addEventListener('submit', event => { event.preventDefault(); render() }, { signal })
  render()
  const dispose = () => { disposed = true; if (modal.element.open) modal.close(); modal.element.remove() }
  signal?.addEventListener('abort', dispose, { once: true })
  return dispose
}
