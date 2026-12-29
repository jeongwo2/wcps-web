/**
 * @fileName batch-mgt-screen.js
 * @description 배치 스케줄 목록과 실행 이력을 마스터-디테일로 관리한다.
 * @see 운영감사 관리 > 배치스케줄 관리 (OAM_BATCH_MGT)
 */
import { createApiCall } from '../../common/api-response.js'
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { createModal } from '../../components/ui/modal.js'
import { badge, pager, paginate } from '../../components/kit/screen-kit.js'

const JOBS = [
  { id: 1, biz: 'DB품질/개발', name: '슬로우 쿼리 일일 분석/랭킹', code: 'JOB_DEV_SLOW_SQL', cron: '0 30 6 * * ?', cronKr: '매일 아침 06:30', next: '12-14 06:30', last: 'FAILED', useYn: 'Y', manual: 'Y', description: '1초 초과 쿼리 Top 20 추출 및 메일 발송' },
  { id: 2, biz: 'DB품질/개발', name: '미처리 예외/NPE 패턴 집계', code: 'JOB_DEV_ERR_PATTERN', cron: '0 0 7 * * ?', cronKr: '매일 아침 07:00', next: '12-14 07:00', last: 'SUCCESS', useYn: 'Y', manual: 'Y' },
  { id: 3, biz: '인사/계정', name: '임직원 계정/발령/퇴직 동기화', code: 'JOB_HR_USER_SYNC', cron: '0 30 1 * * ?', cronKr: '매일 새벽 01:30', next: '12-14 01:30', last: 'RUNNING', useYn: 'Y', manual: 'Y' },
  { id: 4, biz: '결재/알림', name: '실패 알림/메일 자동 재전송', code: 'JOB_NOTIF_RETRY', cron: '0 0/15 * * * ?', cronKr: '매 15분마다', next: '12-13 09:45', last: 'SUCCESS', useYn: 'Y', manual: 'Y' },
  { id: 5, biz: '콘텐츠/업무', name: '메뉴 즐겨찾기 인기 집계', code: 'JOB_CMN_POPULAR_MENU', cron: '0 0 8 * * ?', cronKr: '매일 아침 08:00', next: '12-14 08:00', last: 'SUCCESS', useYn: 'Y', manual: 'Y' },
  { id: 6, biz: '보안/통계', name: '개인정보 접근로그 분리보관/파기', code: 'JOB_OAM_LOG_ARCHIVE', cron: '0 0 4 * * 7', cronKr: '매주 일요일 04:00', next: '-', last: 'SUCCESS', useYn: 'N', manual: 'N' },
]

const RUNS = [
  { id: 90421, type: '수동', params: 'baseDate=20261212', start: '12-13 09:42', duration: '00:01:05', count: '820 / 800 / 0', status: 'RUNNING', requester: '박운영' },
  { id: 90418, type: '정기', params: 'baseDate=20261212', start: '12-13 06:30', duration: '00:00:38', count: '1,420 / 0 / 0', status: 'FAILED', requester: '시스템' },
  { id: 90388, type: '수동', params: 'baseDate=20261211', start: '12-12 14:22', duration: '00:00:24', count: '1,380 / 20 / 0', status: 'SUCCESS', requester: '김개발' },
  { id: 90351, type: '정기', params: 'baseDate=20261211', start: '12-12 06:30', duration: '00:00:21', count: '1,380 / 20 / 0', status: 'SUCCESS', requester: '시스템' },
  { id: 90312, type: '재시작', params: 'baseDate=20261210 (원본 #90297)', start: '12-11 10:05', duration: '00:00:19', count: '1,301 / 18 / 2', status: 'SUCCESS', requester: '박운영' },
]

const STATUS_LABEL = { SUCCESS: '성공', FAILED: '실패', RUNNING: '실행중', STOPPED: '중지됨' }
const STATUS_TONE = { SUCCESS: 'is-success', FAILED: 'is-danger', RUNNING: 'is-running', STOPPED: 'is-muted' }

function makeSelect(id, label, options, value = '') {
  const control = element('select', { className: 'form-control', attrs: { id } },
    options.map((option) => element('option', { text: option.label, attrs: { value: option.value, ...(option.value === value ? { selected: '' } : {}) } })))
  return element('label', { className: 'form-field batch-field' }, [
    element('span', { className: 'form-field-label', text: label }),
    control,
  ])
}

function makeInput(id, label, value = '', placeholder = '') {
  const control = element('input', { className: 'form-control', attrs: { id, value, type: 'text', placeholder } })
  return element('label', { className: 'form-field batch-field' }, [
    element('span', { className: 'form-field-label', text: label }),
    control,
  ])
}

export function mount(context) {
  let jobs = context.preview ? JOBS : []
  let runs = context.preview ? RUNS : []
  let selected = jobs[0]
  let filtered = [...jobs]
  let counts = null
  let total = jobs.length
  let historyPage = 1
  const runFilter = { status: '', type: '' } // [실행 이력] 결과·유형 조건(받아 둔 이력을 화면에서 거름)
  let refreshTimer = null // 실행 중인 건이 있을 때 5초마다 이력을 다시 읽는 타이머
  let listRequest = 0
  let historyRequest = 0
  const call = createApiCall((...args) => context.request(...args), '배치 요청을 처리하지 못했습니다.', { signal: context.signal, useResponseMessage: true, basePath: 'oam/batches/' })
  const showError = (node, error) => node.replaceChildren(element('p', { text: error.message, attrs: { role: 'alert' } }))
  const formatTime = (value) => value?.replace('T', ' ').slice(0, 16) || '-' 

  const page = element('div', { className: 'portal-page batch-management-page' })
  const heading = element('div', { className: 'batch-heading' }, [
    element('div', {}, [
      element('div', { className: 'batch-breadcrumb', text: '관리자 > 운영감사 관리 > 배치스케줄 관리' }),
      element('span', { className: 'batch-screen-code', text: 'OAM_BATCH_MGT' }),
    ]),
    element('div', { className: 'batch-heading-actions' }, [
      element('span', { className: 'batch-base-time', text: '기준 09:43:10' }),
    ]),
  ])
  const refreshTop = actionButton('새로고침', () => loadList(), { signal: context.signal, className: 'button button-secondary' })
  const helpButton = actionButton('도움말', openHelp, { signal: context.signal, className: 'button button-secondary' })
  heading.querySelector('.batch-heading-actions').append(refreshTop, helpButton)

  const bizSelect = makeSelect('batch-biz', '업무구분', [
    { value: '', label: '전체 (5종)' }, { value: 'DB품질/개발', label: 'DB품질/개발' },
    { value: '인사/계정', label: '인사/계정' }, { value: '결재/알림', label: '결재/알림' },
    { value: '콘텐츠/업무', label: '콘텐츠/업무' }, { value: '보안/통계', label: '보안/통계' },
  ])
  const keyword = makeInput('batch-keyword', '검색어', '', '작업코드, 작업명, 설명, cron 키워드')
  const scheduleRadios = radioGroup('schedule', '스케줄', [['', '전체'], ['Y', '활성'], ['N', '중지']], '')
  const resultRadios = radioGroup('last', '직전결과', [['', '전체'], ['FAILED', '실패만'], ['RUNNING', '실행중']], '')

  // [CSS 표준] form.search-box 가 조회폼 4열 그리드: 라디오 묶음(3개 항목)은 한 칸(컨트롤 약 100px)에 안 들어가 2칸(form-field-wide)을 쓴다.
  // 배치: 1행 업무구분(1칸)+스케줄(2칸), 2행 직전결과(2칸)+검색어(1칸)+버튼(4열 고정 위치).
  const searchForm = element('form', { className: 'search-box batch-search-form', attrs: { 'aria-label': '배치 작업 검색' } }, [
    bizSelect, scheduleRadios, resultRadios, keyword,
    element('div', { className: 'search-actions' }, [
      actionButton('초기화', resetFilters, { signal: context.signal, className: 'button button-secondary' }),
      actionButton('조회', () => loadList(), { signal: context.signal, className: 'button', attrs: { type: 'submit' } }),
    ]),
  ])
  searchForm.addEventListener('submit', (event) => { event.preventDefault(); loadList() }, { signal: context.signal })

  const chipBox = element('div', { className: 'batch-chips' })
  const jobAdd = actionButton('잡 등록', openJobAdd, { signal: context.signal, className: 'button' })
  const audit = actionButton('감사로그', () => {}, { signal: context.signal, className: 'button button-secondary' })
  const countAndActions = element('div', { className: 'batch-summary-bar' }, [chipBox, element('div', { className: 'batch-summary-actions' }, [jobAdd, audit])])

  const jobBody = element('div', { className: 'batch-job-table' })
  const jobPanel = element('section', { className: 'panel batch-jobs-panel' }, [
    element('div', { className: 'panel-heading batch-panel-heading' }, [element('h2', { text: '배치 작업 목록' }), element('span', { className: 'muted', text: '행 선택: 클릭 또는 위/아래 방향키' })]),
    jobBody,
  ])

  const controlBar = element('section', { className: 'batch-control-bar' })
  const historyBody = element('div', { className: 'batch-history-body' })
  const historyTitle = element('h2', { text: '실행 이력' })
  const historyPanel = element('section', { className: 'panel batch-history-panel' }, [
    element('div', { className: 'panel-heading batch-panel-heading' }, [historyTitle]),
    historyBody,
  ])

  page.append(heading, searchForm, countAndActions, jobPanel, controlBar, historyPanel)
  context.container.replaceChildren(page)

  function radioGroup(name, label, items, value) {
    // 라디오 묶음도 일반 필드와 같은 구조(.form-field: 레이블 80px + 컨트롤)로 만들어 조회폼 그리드에 맞춘다.
    const list = element('div', { className: 'batch-radio-list' })
    items.forEach(([itemValue, text]) => {
      const radio = element('input', { attrs: { type: 'radio', name, value: itemValue, ...(itemValue === value ? { checked: '' } : {}) } })
      list.append(element('label', { className: 'batch-radio' }, [radio, element('span', { text })]))
    })
    return element('div', { className: 'form-field form-field-wide batch-radio-field', attrs: { role: 'radiogroup', 'aria-label': label } }, [
      element('span', { className: 'form-field-label', text: label }),
      list,
    ])
  }

  function resetFilters() {
    bizSelect.querySelector('select').value = ''
    keyword.querySelector('input').value = ''
    searchForm.querySelectorAll('input[type="radio"]').forEach((radio) => { radio.checked = radio.value === '' })
    loadList()
  }

  function getFilters() {
    const schedule = searchForm.querySelector('input[name="schedule"]:checked')?.value || ''
    const last = searchForm.querySelector('input[name="last"]:checked')?.value || ''
    return { biz: bizSelect.querySelector('select').value, schedule, last, keyword: keyword.querySelector('input').value.trim().toLowerCase() }
  }

  async function loadList() {
    const filters = getFilters()
    const requestId = ++listRequest
    if (!context.preview) {
      try {
        const q = new URLSearchParams({ size: '100', use_yn: filters.schedule || 'ALL', last_status: filters.last || 'ALL' })
        if (filters.keyword.length >= 2) q.set('keyword', filters.keyword)
        if (filters.biz) q.set('biz_group', filters.biz)
        const data = await call(`jobs?${q}`)
        if (requestId !== listRequest || context.signal.aborted) return
        jobs = data.list.map((job) => ({ id: job.batch_job_id, biz: job.biz_group_code, code: job.job_code,
          name: job.job_nm, cron: job.cron_expr || '-', cronKr: job.cron_desc || '-', next: formatTime(job.next_fire_at),
          last: job.last_status_code, lastAt: formatTime(job.last_started_at), useYn: job.use_yn, canRun: job.can_run }))
        total = data.total
        counts = data.counts
        const select = bizSelect.querySelector('select')
        const codes = new Set([...Array.from(select.options).map((option) => option.value).filter(Boolean), ...jobs.map((job) => job.biz).filter(Boolean)])
        select.replaceChildren(new Option('전체', ''), ...[...codes].filter((code) => /^[A-Z0-9_]+$/.test(code)).map((code) => new Option(code, code)))
        if (filters.biz) select.value = filters.biz
      } catch (error) {
        if (requestId === listRequest && !context.signal.aborted) showError(jobBody, error)
        return
      }
    }
    filtered = context.preview ? jobs.filter((job) =>
      (!filters.biz || job.biz === filters.biz) &&
      (!filters.schedule || job.useYn === filters.schedule) &&
      (!filters.last || job.last === filters.last) &&
      (!filters.keyword || `${job.code} ${job.name} ${job.description || ''} ${job.cron}`.toLowerCase().includes(filters.keyword)),
    ) : jobs
    selected = filtered.find((job) => job.id === selected?.id) || filtered[0]
    renderChips()
    renderJobs()
    renderControlAndHistory()
  }

  function renderChips() {
    const active = counts?.active ?? jobs.filter((job) => job.useYn === 'Y').length
    const stopped = counts?.inactive ?? jobs.length - active
    const failed = counts?.last_failed ?? jobs.filter((job) => job.last === 'FAILED').length
    const running = counts?.running ?? jobs.filter((job) => job.last === 'RUNNING').length
    chipBox.replaceChildren(
      element('span', { className: 'batch-total-chip', text: `배치 작업 총 ${total}건` }),
      chipButton('활성', active, 'Y', 'schedule'),
      chipButton('중지', stopped, 'N', 'schedule'),
      chipButton('직전 실패', failed, 'FAILED', 'last'),
      chipButton('실행 중', running, 'RUNNING', 'last'),
    )
  }

  function chipButton(label, count, value, name) {
    return actionButton(`${label} ${count}`, () => {
      searchForm.querySelectorAll(`input[name="${name}"]`).forEach((radio) => { radio.checked = radio.value === value })
      loadList()
    }, { signal: context.signal, className: 'batch-count-chip' })
  }

  function renderJobs() {
    if (!filtered.length) {
      jobBody.replaceChildren(element('div', { className: 'batch-empty' }, [
        element('strong', { text: '조건에 맞는 배치 작업이 없습니다.' }),
        element('span', { text: '업무구분이나 검색어를 바꿔 보세요.' }),
        actionButton('검색 조건 초기화', resetFilters, { signal: context.signal, className: 'button button-secondary' }),
      ]))
      controlBar.replaceChildren()
      historyBody.replaceChildren(element('div', { className: 'batch-empty compact', text: '아래 실행 이력은 작업을 선택하면 표시됩니다.' }))
      return
    }

    const table = element('table', { className: 'simple-table batch-job-grid' })
    const jobHead = ['선택', '업무구분', '배치 작업명 / 작업코드', 'Cron (한글 해석)', '다음 실행', '직전결과', '스케줄', '실행']
      .map((title) => element('th', { text: title, attrs: { scope: 'col' } }))
    table.append(element('thead', {}, [element('tr', {}, jobHead)]))
    const tbody = element('tbody')
    filtered.forEach((job) => {
      const row = element('tr', { className: job.useYn === 'N' ? 'is-stopped' : '' })
      row.classList.toggle('is-selected', job.id === selected?.id)
      row.tabIndex = 0
      row.dataset.jobId = String(job.id)
      const choose = element('button', { className: 'batch-row-radio', text: job.id === selected?.id ? '●' : '○', attrs: { type: 'button', 'aria-label': `${job.name} 선택`, 'aria-pressed': String(job.id === selected?.id) } })
      choose.addEventListener('click', (event) => { event.stopPropagation(); selectJob(job) }, { signal: context.signal })
      row.addEventListener('click', () => selectJob(job), { signal: context.signal })
      row.addEventListener('keydown', (event) => {
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
        event.preventDefault()
        const index = filtered.findIndex((item) => item.id === job.id)
        const nextIndex = event.key === 'ArrowDown' ? Math.min(filtered.length - 1, index + 1) : Math.max(0, index - 1)
        selectJob(filtered[nextIndex])
        tbody.querySelector(`[data-job-id="${filtered[nextIndex].id}"]`)?.focus()
      }, { signal: context.signal })

      row.append(
        element('td', {}, [choose]),
        element('td', { text: job.biz }),
        element('td', {}, [element('strong', { text: job.name }), element('span', { className: 'batch-code', text: job.code })]),
        element('td', {}, [element('code', { text: job.cron }), element('span', { className: 'batch-cron-kr', text: job.cronKr })]),
        element('td', { text: job.next }),
        element('td', {}, [badge(STATUS_LABEL[job.last] || job.last, STATUS_TONE[job.last] || '')]),
        element('td', { text: job.useYn === 'Y' ? '활성' : '중지' }),
        element('td', {}, [job.useYn === 'Y'
          ? actionButton('실행', () => openRun(job), { signal: context.signal, className: 'batch-inline-action', attrs: job.last === 'RUNNING' ? { disabled: '', title: '이미 실행 중인 작업입니다.' } : {} })
          : element('span', { className: 'muted', text: '-' })]),
      )
      tbody.append(row)
    })
    table.append(tbody)
    jobBody.replaceChildren(element('div', { className: 'table-scroll batch-job-scroll' }, [table]))
  }

  function selectJob(job) {
    selected = job
    renderJobs()
    renderControlAndHistory()
  }

  function renderControlAndHistory() {
    if (!selected) {
      controlBar.replaceChildren()
      historyBody.replaceChildren()
      return
    }
    controlBar.replaceChildren(
      element('div', { className: 'batch-selected-summary' }, [
        element('strong', { text: `선택 작업: ${selected.name}` }),
        element('span', { className: 'batch-code', text: `${selected.code}  |  cron ${selected.cron} (${selected.cronKr})  |  스케줄 ${selected.useYn === 'Y' ? '활성' : '중지'}` }),
      ]),
      element('div', { className: 'batch-control-fields' }, [
        makeDateField('periodFrom', '실행 기간', context.preview ? '2026-11-14' : ''),
        element('span', { className: 'batch-period-divider', text: '~' }),
        makeDateField('periodTo', ' ', context.preview ? '2026-12-13' : ''),
        ...[['7일', 6], ['30일', 29]].map(([text, days]) => actionButton(text, () => setPeriod(days), { signal: context.signal, className: 'button button-secondary' })),
        makeFilterSelect('결과', 'run-status', [['', '전체'], ['SUCCESS', '성공'], ['FAILED', '실패'], ['RUNNING', '실행중'], ['STOPPED', '중지됨']], 'status'),
        makeFilterSelect('유형', 'run-type', [['', '전체'], ['정기', '정기'], ['수동', '수동'], ['재시작', '재시작']], 'type'),
      ]),
      element('div', { className: 'batch-control-actions' }, [
        actionButton('스케줄 수정', () => openSchedule(selected), { signal: context.signal, className: 'button button-secondary' }),
        actionButton('이력 새로고침', () => void loadRuns(), { signal: context.signal, className: 'button button-secondary' }),
        actionButton('실행', () => openRun(selected), { signal: context.signal, className: 'button', attrs: selected.useYn !== 'Y' || selected.canRun === false ? { disabled: '' } : {} }),
      ]),
    )
    void loadRuns()
  }

  async function loadRuns(silent = false) {
    if (!selected) return
    if (!silent) historyPage = 1
    if (!context.preview) {
      const requestId = ++historyRequest
      const jobId = selected.id
      const query = new URLSearchParams({ size: '100' })
      const from = controlBar.querySelector('#periodFrom').value
      const to = controlBar.querySelector('#periodTo').value
      if (from) query.set('from', from)
      if (to) query.set('to', to)
      try {
        if (!silent) historyBody.textContent = '실행 이력을 불러오는 중입니다.'
        const data = await call(`jobs/${encodeURIComponent(jobId)}/executions?${query}`)
        if (requestId !== historyRequest || selected?.id !== jobId || context.signal.aborted) return
        runs = data.list.map((run) => ({ id: run.batch_run_id, type: run.trigger_type_code,
          params: run.job_params || '-', start: formatTime(run.started_at), duration: `${run.duration_sec}초`,
          count: [run.read_cnt, run.write_cnt, run.skip_cnt].map((value) => value ?? '-').join('/'),
          status: run.status_code, requester: run.requested_by || '-', canRestart: run.can_restart }))
      } catch (error) {
        if (requestId === historyRequest && !context.signal.aborted) showError(historyBody, error)
        return
      }
    }
    renderHistory()
  }

  /** 자동 갱신: 쪽·조건을 유지한 채 조용히 다시 읽는다. */
  const refreshRuns = () => loadRuns(true)
  context.signal.addEventListener('abort', () => globalThis.clearInterval(refreshTimer), { once: true })

  /** 7일/30일 버튼: 종료일을 오늘(미리보기는 고정일)로 두고 시작일을 앞당긴 뒤 이력을 다시 읽는다. */
  function setPeriod(days) {
    const end = context.preview ? new Date('2026-12-13T00:00:00') : new Date()
    const start = new Date(end.getTime() - days * 86400000)
    const iso = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    controlBar.querySelector('#periodFrom').value = iso(start)
    controlBar.querySelector('#periodTo').value = iso(end)
    void loadRuns()
  }

  function makeFilterSelect(label, id, options, key) {
    const control = element('select', { className: 'form-control', attrs: { id } }, options.map(([value, text]) => element('option', { text, attrs: { value, ...(runFilter[key] === value ? { selected: '' } : {}) } })))
    control.addEventListener('change', () => { runFilter[key] = control.value; historyPage = 1; renderHistory() }, { signal: context.signal })
    return element('label', { className: 'form-field batch-date-field' }, [element('span', { className: 'form-field-label', text: label }), control])
  }

  function makeDateField(id, label, value) {
    const control = element('input', { className: 'form-control', attrs: { id, type: 'date', value } })
    return element('label', { className: 'form-field batch-date-field' }, [element('span', { className: 'form-field-label', text: label }), control])
  }

  function renderHistory() {
    const table = element('table', { className: 'simple-table batch-history-grid' })
    const historyHead = ['실행ID', '유형', '실행 파라미터', '시작(KST)', '소요', 'Read/Write/Skip', '결과', '요청자', '조치']
      .map((title) => element('th', { text: title, attrs: { scope: 'col' } }))
    table.append(element('thead', {}, [element('tr', {}, historyHead)]))
    const tbody = element('tbody')
    const shown = runs.filter((run) => (!runFilter.status || run.status === runFilter.status) && (!runFilter.type || run.type === runFilter.type))
    const running = runs.filter((run) => run.status === 'RUNNING').length
    historyTitle.textContent = `실행 이력${running ? ` (실행 중 ${running}건${context.preview ? '' : ', 5초마다 자동 갱신 중'})` : ''}`
    globalThis.clearInterval(refreshTimer)
    if (running && !context.preview) refreshTimer = globalThis.setInterval(() => void refreshRuns(), 5000) // 실행 중이 끝나면 다음 렌더에서 타이머가 멈춘다
    const info = paginate(shown, historyPage, 5)
    shown.slice((historyPage - 1) * 5, historyPage * 5).forEach((run) => {
      const actions = element('div', { className: 'batch-row-actions' })
      actions.append(actionButton('로그', () => openStep(run), { signal: context.signal, className: 'batch-inline-action' }))
      if (context.preview && run.status === 'RUNNING') actions.append(actionButton('중지', () => openStop(run), { signal: context.signal, className: 'batch-inline-action' }))
      if (run.status === 'FAILED' && run.canRestart !== false) actions.append(actionButton('재시작', () => openRestart(run), { signal: context.signal, className: 'batch-inline-action' }))
      const tr = element('tr')
      tr.append(
        element('td', { text: `#${run.id}` }),
        element('td', { text: run.type }),
        element('td', { className: 'batch-params-cell', text: run.params }),
        element('td', { text: run.start }),
        element('td', { text: run.duration }),
        element('td', { className: 'mono', text: run.count }),
        element('td', {}, [badge(STATUS_LABEL[run.status], STATUS_TONE[run.status])]),
        element('td', { text: run.requester }),
        element('td', {}, [actions]),
      )
      tbody.append(tr)
    })
    table.append(tbody)
    historyBody.replaceChildren(
      element('div', { className: 'table-scroll batch-history-scroll' }, [table]),
      pager(info, (page) => { historyPage = page; renderHistory() }, context.signal, { ariaLabel: '실행 이력 페이지 이동', className: 'pagination batch-pager' }),
    )
  }

  function openHelp() {
    const modal = createModal()
    page.append(modal.element)
    modal.open('도움말 - 배치스케줄 관리 (OAM_BATCH_MGT)', element('div', { className: 'batch-help' }, [
      element('h3', { text: '1. 화면설명' }),
      element('p', { text: '사전에 등록된 배치 작업의 실행 주기(cron), 최근 실행 결과, 오류, 재처리를 한 화면에서 관리합니다.' }),
      element('h3', { text: '2. 사용방법' }),
      element('ol', {}, [
        element('li', { text: '업무구분, 스케줄 상태, 직전 결과로 작업을 찾습니다.' }),
        element('li', { text: '작업 행을 누르면 아래에 실행 이력이 나옵니다.' }),
        element('li', { text: '실행 사유와 파라미터를 입력해 수동 실행합니다.' }),
        element('li', { text: '실패한 실행은 로그를 확인한 뒤 멈춘 단계부터 재시작합니다.' }),
      ]),
    ]))
  }

  function openRun(job) {
    if (job.useYn !== 'Y' || job.canRun === false) return
    const modal = createModal()
    page.append(modal.element)
    const textarea = element('textarea', { className: 'form-control batch-textarea', attrs: { id: 'batch-run-params', maxlength: '500', placeholder: 'baseDate=20261212\nsyncMode=FULL' } })
    const reason = element('textarea', { className: 'form-control batch-textarea', attrs: { id: 'batch-run-reason', maxlength: '500', placeholder: '실행 사유를 10자 이상 입력해 주세요.' } })
    const count = element('span', { className: 'batch-char-count', text: '0 / 500' })
    reason.addEventListener('input', () => { count.textContent = `${reason.value.length} / 500` }, { signal: context.signal })
    const body = element('div', { className: 'batch-modal-form' }, [
      element('p', { text: `선택한 작업을 입력한 파라미터로 지금 실행합니다. 작업: ${job.name} (${job.code})` }),
      element('div', { className: 'batch-notice', text: '허용 키: baseDate(필수, yyyyMMdd, 오늘 이전), syncMode(선택, FULL | DELTA)' }),
      element('label', { className: 'form-field batch-field batch-wide' }, [element('span', { className: 'form-field-label', text: '실행 파라미터 (Key=Value, 최대 10줄)' }), textarea]),
      element('label', { className: 'form-field batch-field batch-wide' }, [element('span', { className: 'form-field-label', text: '실행 사유 *' }), reason, count]),
      element('div', { className: 'modal-actions' }, [
        actionButton('취소', () => modal.close(), { signal: context.signal, className: 'button button-secondary' }),
        actionButton('실행 요청', async () => {
          if (reason.value.trim().length < 10) { reason.focus(); return }
          if (!context.preview) {
            const entries = textarea.value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
            const params = entries.map((line) => /^([A-Za-z][A-Za-z0-9_]*)=(.*)$/.exec(line))
            if (params.some((item) => !item) || new Set(params.map((item) => item[1])).size !== params.length) {
              textarea.setCustomValidity('중복 없는 Key=Value 형식으로 입력해 주세요.')
              textarea.reportValidity()
              textarea.setCustomValidity('')
              return
            }
            try {
              await call(`jobs/${encodeURIComponent(job.id)}/run`, { method: 'POST', body: {
                job_params: Object.fromEntries(params.map((item) => [item[1], item[2]])), reason: reason.value.trim(),
              } })
            } catch (error) { reason.setCustomValidity(error.message); reason.reportValidity(); reason.setCustomValidity(''); return }
          }
          modal.close()
          void loadList()
        }, { signal: context.signal, className: 'button' }),
      ]),
    ])
    modal.open('배치 작업 수동 실행 (Start)', body)
  }

  function openRestart(run) {
    const modal = createModal()
    page.append(modal.element)
    const reason = element('textarea', { className: 'form-control batch-textarea', attrs: { maxlength: '500', placeholder: '재시작 사유를 10자 이상 입력해 주세요.' } })
    modal.open(`재시작 확인 - #${run.id}`, element('div', { className: 'batch-modal-form' }, [
      element('p', { text: `실패한 Step부터 이어서 실행합니다. 원본 파라미터: ${run.params}` }),
      element('label', { className: 'form-field batch-field batch-wide' }, [element('span', { className: 'form-field-label', text: '재시작 사유 *' }), reason]),
      element('div', { className: 'modal-actions' }, [
        actionButton('취소', () => modal.close(), { signal: context.signal, className: 'button button-secondary' }),
        actionButton('재시작', async () => {
          if (reason.value.trim().length < 10) { reason.focus(); return }
          if (!context.preview) {
            try {
              await call(`executions/${encodeURIComponent(run.id)}/restart`, { method: 'POST', body: { reason: reason.value.trim() } })
            } catch (error) { reason.setCustomValidity(error.message); reason.reportValidity(); reason.setCustomValidity(''); return }
          }
          modal.close()
          void loadList()
        }, { signal: context.signal, className: 'button' }),
      ]),
    ]))
  }

  function openStop(run) {
    const modal = createModal()
    page.append(modal.element)
    const reason = element('textarea', { className: 'form-control batch-textarea', attrs: { maxlength: '500', placeholder: '중지 사유를 10자 이상 입력해 주세요.' } })
    modal.open(`중지 요청 확인 - #${run.id}`, element('div', { className: 'batch-modal-form' }, [
      element('p', { text: '현재 처리 중인 청크가 끝난 뒤 멈춥니다.' }),
      element('div', { className: 'batch-notice', text: `진행 건수: ${run.count}` }),
      element('label', { className: 'form-field batch-field batch-wide' }, [element('span', { className: 'form-field-label', text: '중지 사유 *' }), reason]),
      element('div', { className: 'modal-actions' }, [
        actionButton('취소', () => modal.close(), { signal: context.signal, className: 'button button-secondary' }),
        actionButton('중지 요청', () => { if (reason.value.trim().length >= 10) modal.close() }, { signal: context.signal, className: 'button danger-button' }),
      ]),
    ]))
  }

  async function openStep(run) {
    if (!context.preview) {
      try {
        const details = await call(`executions/${encodeURIComponent(run.id)}/steps`)
        const modal = createModal()
        page.append(modal.element)
        modal.open(`실행 상세 #${run.id}`, element('div', {}, [
          element('p', { text: `결과: ${STATUS_LABEL[run.status] || run.status}` }),
          element('p', { text: details.error_msg || (details.steps.length ? `Step ${details.steps.length}건` : '기록된 Step이 없습니다.') }),
        ]))
      } catch (error) { showError(historyBody, error) }
      return
    }
    const modal = createModal()
    page.append(modal.element)
    const rows = [
      ['Step_SlowQueryExtract', 'COMPLETED', '820 / 800 / 0', '00:00:31', '정상'],
      ['Step_SlowQueryNotify', 'FAILED', '1 / 0 / 0', '00:00:07', '메일 서버 응답 시간 초과'],
    ]
    const table = element('table', { className: 'simple-table batch-step-grid' })
    const stepHead = ['Step', '종료코드', 'Read/Write/Skip', '소요시간', '오류']
      .map((title) => element('th', { text: title, attrs: { scope: 'col' } }))
    table.append(element('thead', {}, [element('tr', {}, stepHead)]))
    const tbody = element('tbody')
    rows.forEach((row) => tbody.append(element('tr', {}, row.map((value) => element('td', { text: value })))))
    table.append(tbody)
    modal.open(`Step 상세 로그 - #${run.id}`, element('div', { className: 'batch-modal-form' }, [
      element('div', { className: 'table-scroll' }, [table]),
      element('div', { className: 'batch-notice batch-error-log', text: 'StackTrace: 메일 발송 응답이 제한 시간 5초를 초과했습니다.' }),
      element('div', { className: 'modal-actions' }, [actionButton('닫기', () => modal.close(), { signal: context.signal, className: 'button' })]),
    ]))
  }

  function openSchedule(job) {
    if (context.preview) openScheduleModal(job, false)
    else void openLiveSchedule(job)
  }

  function openJobAdd() {
    if (context.preview) openScheduleModal({ code: '', name: '', description: '', cron: '', useYn: 'Y', manual: 'Y' }, true)
    else void openLiveSchedule(null)
  }

  async function openLiveSchedule(job) {
    try {
      const detail = job ? await call(`jobs/${encodeURIComponent(job.id)}`) : null
      const registry = job ? [] : await call('registry')
      const modal = createModal()
      page.append(modal.element)
      const field = (label, control) => element('label', { className: 'form-field' }, [element('span', { text: label }), control])
      const text = (value, max) => element('input', { className: 'form-control', attrs: { value: value || '', maxlength: max } })
      const code = document.createElement('select')
      code.className = 'form-control'
      code.replaceChildren(...(detail ? [new Option(detail.job_code)] : registry.map((item) => new Option(item.job_name))))
      code.disabled = Boolean(detail)
      const name = text(detail?.job_nm, 150)
      const biz = text(detail?.biz_group_code, 30)
      const cron = text(detail?.cron_expr, 50)
      const description = text(detail?.description, 200)
      const use = element('input', { attrs: { type: 'checkbox' } })
      use.checked = detail?.use_yn === 'Y'
      const manual = element('input', { attrs: { type: 'checkbox' } })
      manual.checked = detail?.manual_run_yn !== 'N'
      const reason = text('', 500)
      const feedback = element('p', { attrs: { role: 'status' } })
      let saving = false
      const save = async () => {
        if (saving) return
        if ((!job && !code.value) || !name.value.trim() || !biz.value.trim() || reason.value.trim().length < 10) {
          feedback.textContent = '작업코드·작업명·업무구분과 변경 사유 10자 이상을 입력해 주세요.'
          return
        }
        saving = true
        try {
          await call(job ? `jobs/${encodeURIComponent(job.id)}` : 'jobs', {
            method: job ? 'PUT' : 'POST', body: {
              job_name: code.value, job_nm: name.value.trim(), biz_group_code: biz.value.trim(),
              cron_expr: cron.value.trim(), use_yn: use.checked ? 'Y' : 'N', manual_run_yn: manual.checked ? 'Y' : 'N',
              param_schema: detail?.param_schema || [], description: description.value.trim(),
              reason: reason.value.trim(), version: detail?.version,
            },
          })
          modal.close()
          await loadList()
        } catch (error) { feedback.textContent = error.message } finally { saving = false }
      }
      const previewCron = async () => {
        if (!cron.value.trim()) { feedback.textContent = 'Cron 식을 입력해 주세요.'; return }
        try {
          const result = await call(`cron-preview?${new URLSearchParams({ cron_expr: cron.value.trim() })}`)
          feedback.textContent = result.valid ? [result.cron_desc, ...result.next_fire_times.map(formatTime)].join(' · ') : '유효하지 않은 Cron 식입니다.'
        } catch (error) { feedback.textContent = error.message }
      }
      modal.open(job ? '배치 스케줄 수정' : '배치 잡 등록', element('div', { className: 'batch-modal-form' }, [
        field('작업코드', code), field('작업명', name), field('업무구분 코드', biz), field('Cron', cron),
        field('설명', description), field('스케줄 활성', use), field('수동 실행 허용', manual),
        field('변경 사유', reason), feedback,
        element('div', { className: 'modal-actions' }, [
          actionButton('Cron 미리보기', () => void previewCron(), { signal: context.signal, className: 'button button-secondary' }),
          actionButton('취소', () => modal.close(), { signal: context.signal, className: 'button button-secondary' }),
          actionButton('저장', () => void save(), { signal: context.signal, className: 'button' }),
        ]),
      ]))
    } catch (error) { showError(jobBody, error) }
  }

  function openScheduleModal(job, isAdd) {
    const modal = createModal()
    page.append(modal.element)
    const code = element('input', { className: 'form-control mono', attrs: { value: job.code, ...(isAdd ? { placeholder: 'JOB_' } : { readonly: '' }) } })
    const spring = element('input', { className: 'form-control mono', attrs: { value: isAdd ? '' : job.code, ...(isAdd ? { placeholder: '배포 잡을 선택해 주세요' } : { readonly: '' }) } })
    const cron = element('input', { className: 'form-control mono', attrs: { id: 'batch-cron', value: job.cron || '', maxlength: '100' } })
    const reason = element('textarea', { className: 'form-control batch-textarea', attrs: { maxlength: '500', placeholder: '변경 사유를 10자 이상 입력해 주세요.' } })
    const preview = element('div', { className: 'batch-cron-preview', text: job.cron ? '매일 아침 06:30 (Asia/Seoul)\n다음 3회: 2026-12-14 06:30, 2026-12-15 06:30, 2026-12-16 06:30' : 'Cron 식을 입력해 주세요.' })
    cron.addEventListener('input', () => {
      preview.textContent = /^\S+\s+\S+\s+\S+\s+\S+\s+\S+\s+\S+$/.test(cron.value)
        ? 'Cron 형식이 유효합니다.\n다음 3회 미리보기는 서버와 연동 후 표시됩니다.'
        : 'Cron 식은 초 분 시 일 월 요일 6자리입니다.'
    }, { signal: context.signal })
    modal.open(isAdd ? '배치 잡 등록' : '배치 스케줄 수정', element('form', { className: 'batch-modal-form', attrs: { novalidate: '' } }, [
      element('div', { className: 'batch-modal-grid' }, [
        element('label', { className: 'form-field batch-field' }, [element('span', { className: 'form-field-label', text: '작업코드 *' }), code]),
        element('label', { className: 'form-field batch-field' }, [element('span', { className: 'form-field-label', text: 'Spring 잡 이름 *' }), spring]),
        element('label', { className: 'form-field batch-field batch-wide' }, [element('span', { className: 'form-field-label', text: '작업명 *' }), element('input', { className: 'form-control', attrs: { value: job.name } })]),
        element('label', { className: 'form-field batch-field batch-wide' }, [element('span', { className: 'form-field-label', text: '설명' }), element('input', { className: 'form-control', attrs: { value: job.description || '' } })]),
        element('label', { className: 'form-field batch-field batch-wide' }, [element('span', { className: 'form-field-label', text: 'Cron 식 *' }), cron, preview]),
        element('label', { className: 'form-field batch-field batch-wide' }, [element('span', { className: 'form-field-label', text: '변경 사유 *' }), reason]),
      ]),
      element('div', { className: 'modal-actions' }, [
        actionButton('취소', () => modal.close(), { signal: context.signal, className: 'button button-secondary' }),
        actionButton('저장', () => { if (reason.value.trim().length >= 10) modal.close() }, { signal: context.signal, className: 'button' }),
      ]),
    ]))
  }

  loadList()
}
