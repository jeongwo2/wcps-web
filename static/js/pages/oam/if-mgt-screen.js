/** OAM_IF_MGT: 원천 상태·이력·실패 재처리. 실행 어댑터 미연결 시 서버와 화면에서 차단한다. */
import { element } from '../../common/dom.js'
import { addDays, todayKey } from '../../common/date.js'
import { actionButton } from '../../components/form/button.js'
import { formInput, selectControl, withAllOption, wrappedFormField } from '../../components/form/form-field.js'
import { createFeedback, dataGrid, pageHeader, renderPagination } from '../../components/kit/screen-kit.js'
import { createModal } from '../../components/ui/modal.js'
import { panel } from '../../components/ui/panel.js'
import { downloadCsv } from '../../components/widgets/download.js'
import { createInterfaceService, interfaceNames, interfaceStatuses } from './if-mgt-service.js'
import { createInterfacePopup } from './if-detail-popup.js'

const statusText = code => `${({ SUCCESS: '🟢', FAILED: '🔴', PARTIAL: '🟡', DELAYED: '🟡' })[code] || '⚪'} ${interfaceStatuses[code] || '미연결'}`
export function mount({ container, request, preview, signal, route }) {
  const lifecycle = new AbortController(), activeSignal = lifecycle.signal
  const service = createInterfaceService({ request, preview, signal: activeSignal })
  const feedback = createFeedback(), cards = element('div', { className: 'if-mgt__systems' }), table = element('div'), footer = element('div')
  const from = formInput('date', { value: todayKey(), id: 'if-from', attrs: { required: '' } })
  const to = formInput('date', { value: todayKey(), id: 'if-to', attrs: { required: '' } })
  const source = selectControl('if-source', withAllOption(Object.entries(interfaceNames).map(([value, label]) => ({ value, label }))), { attrs: { 'aria-label': '원천 시스템' } })
  const job = formInput('text', { id: 'if-job', attrs: { placeholder: '예: IF_APR_002', maxlength: '64' } })
  const state = selectControl('if-state', [{ value: 'FAILED', label: '실패 / 재처리 대기' }, { value: 'ALL', label: '전체' }, { value: 'SUCCESS', label: '성공' }])
  const keyword = formInput('search', { id: 'if-keyword', attrs: { placeholder: '트랜잭션 ID / 사번 / 문서번호 / 오류코드', maxlength: '100' } })
  const button = (label, action) => actionButton(label, action, { signal: activeSignal, className: 'button button-secondary' })
  let pageNumber = 1, size = 10, loading = false, version = 0, disposed = false, busy = false, rows = [], sources = []
  const selected = new Set(), modal = createModal()
  let confirmResolve, confirmTrigger
  const confirm = text => new Promise(resolve => {
    confirmResolve = resolve; confirmTrigger = document.activeElement
    modal.open('실행 확인', element('div', {}, [element('p', { text }), element('div', { className: 'ops-status__actions' }, [
      button('취소', () => modal.close()), button('확인 후 실행', () => { confirmResolve = undefined; modal.close(); resolve(true) }),
    ])]))
  })
  modal.element.addEventListener('close', () => { confirmResolve?.(false); confirmResolve = undefined; if (confirmTrigger?.isConnected) confirmTrigger.focus() }, { signal: activeSignal })
  const retry = button('선택 건 재처리', () => void retrySelected())
  const download = button('현재 페이지 CSV', () => downloadCsv(['발생일시', '원천 시스템', '연계업무', '방향', '성공', '실패', '처리대기', '상태'], rows.map(row => [row.createdAt, row.systemName, row.jobCode, row.direction, row.successCount, row.failedCount, row.pendingCount, interfaceStatuses[row.status]]), '연계이력-현재페이지.csv'))
  const total = element('p', { attrs: { role: 'status' } })
  // [CSS 표준] 조회폼 4열 그리드: 발생일 2개 + 빠른 기간(2칸) / 원천·업무ID·상태·검색어 / 우측 끝 조회 버튼
  const search = element('form', { className: 'search-box' }, [
    wrappedFormField('발생 시작일', from), wrappedFormField('발생 종료일', to),
    element('div', { className: 'form-field form-field-wide', attrs: { role: 'group', 'aria-label': '빠른 기간' } }, [
      element('span', { className: 'form-field-label', text: '빠른 기간' }),
      element('div', { className: 'form-radio-list' }, [
        ...[['오늘', 0], ['어제', -1], ['최근 7일', -6]].map(([text, days]) => button(text, () => { from.value = addDays(todayKey(), days); to.value = days === -1 ? from.value : todayKey(); pageNumber = 1; void load() })),
      ]),
    ]),
    wrappedFormField('원천 시스템', source), wrappedFormField('연계 업무 ID', job), wrappedFormField('처리 상태', state), wrappedFormField('검색어', keyword),
    element('div', { className: 'search-actions' }, [button('조회', () => { pageNumber = 1; void load() })]),
  ])
  search.addEventListener('submit', event => { event.preventDefault(); pageNumber = 1; void load() }, { signal: activeSignal })
  const page = element('div', { className: 'portal-page if-mgt' }, [...pageHeader(route, '원천 시스템 동기화 상태 및 실패 건 재처리', preview), feedback.node,
    button('연계 기준정보 설정', () => {
      modal.open('연계 기준정보 설정 · 조회 전용', element('div', {}, [element('p', { text: '승인된 서버 설정과 실행 어댑터를 사용합니다. 접속 주소와 인증정보는 이 화면에서 변경할 수 없습니다.' }),
        dataGrid([{ title: '시스템', render: r => r.name }, { title: '방식', render: r => r.mode }, { title: '설정', render: r => r.enabled && r.ready ? '사용 가능' : '실행 어댑터 미연결 또는 비활성' }, { title: '재시도 상한', render: r => `${r.retryLimit}회` }], sources, { caption: '연계 기준정보' })]))
    }), panel('원천 시스템별 연계 현황', [cards]), search, panel('연계 실행 및 송수신 이력', [total, element('div', { className: 'ops-status__actions' }, [retry, download]), table, footer,
      element('p', { text: '실패·부분성공 건은 전문 보기에서 실패 레코드만 선택할 수 있습니다. 실행 접수는 성공 완료와 구분됩니다.' })]), modal.element])
  container.append(page)
  const popup = createInterfacePopup({ container: page, service, signal: activeSignal, confirm, onSaved: load })
  function updateSelection() { retry.disabled = loading || busy || !selected.size }
  function renderCards() {
    cards.replaceChildren(...sources.map(item => {
      const filter = button(`${item.name} · ${statusText(item.lastStatus)}`, () => { if (busy) return; source.value = item.code; pageNumber = 1; void load() })
      filter.setAttribute('aria-pressed', String(source.value === item.code))
      const execute = button(item.code === 'SSO' ? '연결 테스트' : '지금 동기화', () => void executeSource(item))
      execute.disabled = busy || !item.enabled || !item.ready
      return element('section', { className: 'ops-status__system' }, [filter,
        element('p', { text: `방식: ${item.mode === 'UNCONFIGURED' ? '미설정' : item.mode}` }),
        element('p', { text: `최근: ${item.lastAt?.replace('T', ' ') || '실행 이력 없음'} · 실패 ${item.failures}건` }),
        execute, ...(!item.enabled || !item.ready ? [element('p', { text: '실행 어댑터 미연결 또는 비활성' })] : [])])
    }))
  }
  async function load() {
    if (disposed || busy) return
    const current = ++version; loading = true; rows = []; selected.clear(); updateSelection(); download.disabled = true
    table.replaceChildren(); footer.replaceChildren(); total.textContent = '연계 이력을 조회하고 있습니다.'
    try {
      const days = (Date.parse(to.value) - Date.parse(from.value)) / 86400000 + 1
      if (!Number.isFinite(days) || days < 1 || days > 31) throw new Error('시작일과 종료일은 최대 31일 범위로 선택해 주세요.')
      if (job.value && !/^[A-Z0-9_]{1,64}$/.test(job.value)) throw new Error('연계 업무 ID는 영문 대문자·숫자·밑줄로 입력해 주세요.')
      const [registry, data] = await Promise.all([service.sources(), service.search({ fromDate: from.value, toDate: to.value, systemCode: source.value, jobCode: job.value, state: state.value, keyword: keyword.value, page: pageNumber, size })])
      if (disposed || current !== version) return
      sources = registry; rows = data.content; renderCards()
      total.textContent = `총 ${data.totalCount}건 · 현재 페이지 ${rows.length}건 · 아래 선택은 현재 페이지 기준`
      table.replaceChildren(dataGrid([
        { title: '선택', render: row => {
          const input = element('input', { attrs: { type: 'checkbox', 'aria-label': `${row.jobCode} 선택` } })
          input.disabled = !row.failedCount || !sources.some(s => s.code === row.systemCode && s.ready && s.enabled)
          input.addEventListener('change', () => { if (input.checked) selected.add(row.id); else selected.delete(row.id); updateSelection() }, { signal: activeSignal })
          return input
        } }, { title: '발생 일시', render: row => row.createdAt?.replace('T', ' ') },
        { title: '원천 시스템', render: row => row.systemName }, { title: '연계 업무', render: row => `${row.jobName} (${row.jobCode})` },
        { title: '방향', render: row => row.direction === 'IN' ? '수신' : '송신' },
        { title: '처리 건수', render: row => `${row.successCount}/${row.totalCount}건 (실패 ${row.failedCount} · 대기 ${row.pendingCount})` },
        { title: '상태', render: row => statusText(row.status) }, { title: '재시도', render: row => `${row.attempts}/${row.retryLimit}회` },
        { title: '전문', render: row => button(`${row.jobCode} 전문 보기`, () => { if (!busy) void popup.open(row.id) }) },
      ], rows, { caption: '연계 송수신 이력', emptyText: '조건에 맞는 연계 이력이 없습니다.' }))
      renderPagination(footer, { page: pageNumber, size, totalPages: data.totalPages }, next => { pageNumber = next; void load() }, next => { size = next; pageNumber = 1; void load() }, activeSignal)
      download.disabled = !rows.length
    } catch (error) { if (!disposed && current === version) { total.textContent = ''; feedback.show(error.message, true) } }
    finally { if (!disposed && current === version) { loading = false; updateSelection() } }
  }
  async function executeSource(item) {
    if (busy || loading || !item.ready || !item.enabled) return
    if (item.code !== 'SSO' && !await confirm(`${item.name} 동기화를 즉시 접수하시겠습니까? 실행 중인 중복 요청은 차단됩니다.`)) return
    busy = true; renderCards(); updateSelection()
    try {
      const result = item.code === 'SSO' ? await service.test(item.code) : await service.sync(item.code, window.crypto.randomUUID())
      if (!disposed) feedback.show(item.code === 'SSO' ? result.message : '동기화 요청이 접수되었습니다. 실행 결과는 다시 조회하여 확인하세요.')
    } catch (error) { if (!disposed) feedback.show(error.message, true) }
    finally { busy = false; if (!disposed) { renderCards(); updateSelection() } }
  }
  async function retrySelected() {
    if (busy || loading || !selected.size || !await confirm(`${selected.size}개 실행 이력의 실패 레코드만 재처리 접수하시겠습니까? 최대 100개 실패 레코드까지 접수합니다.`)) return
    busy = true; updateSelection()
    try {
      const receipt = await service.retry({ runIds: [...selected], requestId: window.crypto.randomUUID() })
      if (!disposed) feedback.show(`${receipt.accepted}개 실패 레코드 재처리 접수 · 실행 결과는 다시 조회하여 확인하세요.`)
    } catch (error) { if (!disposed) feedback.show(error.status === 409 ? '대상 상태 변경 또는 재시도 한도 초과입니다. 다시 조회하고 전문 보기에서 대상을 확인하세요.' : error.message, true) }
    finally { busy = false; if (!disposed) await load() }
  }
  void load()
  const dispose = () => { disposed = true; version++; confirmResolve?.(false); popup.dispose(); modal.element.remove(); lifecycle.abort() }
  signal?.addEventListener('abort', dispose, { once: true })
  return dispose
}
