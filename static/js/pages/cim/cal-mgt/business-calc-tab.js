/**
 * @fileName business-calc-tab.js
 * @description 공휴일 관리 [영업일 계산] 탭: 기간의 영업일 수 / 며칠 뒤 영업일을 조회 전용으로 계산한다.
 *   저장된 휴일(store.list)과 주말로 계산하며, [휴일] 탭의 저장 전 변경은 반영하지 않는다.
 * @see 화면설계서 CIM_CAL_MGT 2-3 영업일 계산
 * @history 2026.12.27 신규 작성
 */
import { element } from '../../../common/dom.js'
import { unwrapApiResponse } from '../../../common/api-response.js'
import { actionButton } from '../../../components/form/button.js'
import { formInput, selectControl, wrappedFormField } from '../../../components/form/form-field.js'
import { holidayMap, countBusinessDays, addBusinessDays } from '../../../features/calendar/business-days.js'

const MODES = { RANGE: 'range', AFTER: 'after' }
const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토']
const label = (key) => `${key} (${WEEKDAY[new Date(`${key}T00:00:00Z`).getUTCDay()]})`

/**
 * @param {{panel: HTMLElement, store: {list: Function}, signal: AbortSignal, today: string}} options
 */
export function mountBusinessCalcTab({ panel, store, signal, today, request }) {
  const mode = { value: MODES.RANGE }
  const modeRange = element('input', { attrs: { type: 'radio', name: 'cal-calc-mode', value: MODES.RANGE, checked: '' } })
  const modeAfter = element('input', { attrs: { type: 'radio', name: 'cal-calc-mode', value: MODES.AFTER } })
  const system = selectControl('cal-calc-system', [{ value: request ? '' : 'WCP', label: request ? '시스템 조회 중' : 'WCPS 포털' }], {})
  let calculationId = 0
  const start = formInput('date', { id: 'cal-calc-start', attrs: { value: today } })
  const end = formInput('date', { id: 'cal-calc-end', attrs: { value: today } })
  const base = formInput('date', { id: 'cal-calc-base', attrs: { value: today } })
  const days = formInput('number', { id: 'cal-calc-days', attrs: { min: '1', max: '260', step: '1', value: '5' } })
  ;[start, end, base].forEach((input) => { input.value = today })
  days.value = '5'
  const rangeFields = [wrappedFormField('시작일', start), wrappedFormField('종료일', end)]
  const afterFields = [wrappedFormField('기준일', base), wrappedFormField('일수(1~260)', days)]
  const result = element('div', { className: 'cal-calc-result', attrs: { 'aria-live': 'polite', role: 'status' } })

  const syncMode = () => {
    calculationId += 1
    mode.value = modeAfter.checked ? MODES.AFTER : MODES.RANGE
    rangeFields.forEach((field) => { field.hidden = mode.value !== MODES.RANGE })
    afterFields.forEach((field) => { field.hidden = mode.value !== MODES.AFTER })
    result.replaceChildren()
  }
  modeRange.addEventListener('change', syncMode, { signal })
  modeAfter.addEventListener('change', syncMode, { signal })

  /** 저장된 휴일을 해당 연도 범위만큼 읽어 날짜→휴일명 Map 으로 만든다. */
  async function loadHolidays(fromYear, toYear) {
    const rows = []
    for (let year = fromYear; year <= toYear; year += 1) rows.push(...(await store.list({ year: String(year), calType: '', name: '' })).content)
    return holidayMap(rows)
  }
  const line = (title, text) => element('p', {}, [element('strong', { text: `${title} ` }), document.createTextNode(text)])
  const nameList = (items) => items.map((item) => `${label(item.date)} ${item.name}`).join(', ')

  async function calculateOnServer() {
    const id = ++calculationId
    calcButton.disabled = true
    try {
      const range = mode.value === MODES.RANGE
      const query = new URLSearchParams(range
        ? { sys_id: system.value, mode: 'COUNT', from: start.value, to: end.value }
        : { sys_id: system.value, mode: 'ADD', base_date: base.value, n: days.value })
      const response = await request('com/business-days/calc?' + query, { signal, useResponseMessage: true })
      const data = unwrapApiResponse(response, '영업일을 계산하지 못했습니다.', { strict: true })
      if (signal?.aborted || id !== calculationId) return
      const heading = range ? '영업일 ' + data.biz_day_cnt + '일' : label(data.base_date) + ' 이후 ' + data.n + '영업일 = ' + label(data.result_date)
      result.replaceChildren(element('h3', { text: heading }),
        line('뺀 날', data.excluded.map(label).join(', ') || '없음'),
        line('더한 날', data.included_workdays.map(label).join(', ') || '없음'))
    } catch (error) {
      if (!signal?.aborted && id === calculationId) result.replaceChildren(element('p', { className: 'notice', text: error.message, attrs: { role: 'alert' } }))
    } finally {
      if (!signal?.aborted) calcButton.disabled = !system.value
    }
  }

  async function calculate() {
    if (request) return calculateOnServer()
    try {
      if (mode.value === MODES.RANGE) {
        if (!start.value || !end.value) throw new Error('시작일과 종료일을 입력해 주세요.')
        const holidays = await loadHolidays(Number(start.value.slice(0, 4)), Number(end.value.slice(0, 4)))
        const sum = countBusinessDays(start.value, end.value, holidays)
        const minus = [nameList(sum.holidays), sum.weekendDays.length ? `주말 ${sum.weekendDays.length}일(${sum.weekendDays.map((key) => key.slice(5)).join(', ')})` : ''].filter(Boolean).join(', ')
        result.replaceChildren(
          element('h3', { text: `영업일 ${sum.business}일` }),
          element('p', { className: 'muted', text: `전체 ${sum.total}일 중 평일 ${sum.weekdays}일 - 평일 휴일 ${sum.holidays.length}일 + 근무지정일 ${sum.added.length}일` }),
          line('뺀 날', minus || '없음'),
          line('더한 날', sum.added.length ? nameList(sum.added) : '없음'),
        )
      } else {
        const holidays = await loadHolidays(Number(base.value.slice(0, 4)), Number(base.value.slice(0, 4)) + 2)
        const date = addBusinessDays(base.value, Number(days.value), holidays)
        result.replaceChildren(element('h3', { text: `${label(base.value)} 이후 ${days.value}영업일 = ${label(date)}` }), element('p', { className: 'muted', text: '기준일은 세지 않고 다음 날부터 셉니다.' }))
      }
    } catch (error) {
      result.replaceChildren(element('p', { className: 'notice', text: error.message, attrs: { role: 'alert' } }))
    }
  }

  const calcButton = actionButton('계산', () => void calculate(), { signal, className: 'button' })
  system.addEventListener('change', () => { calculationId += 1; result.replaceChildren() }, { signal })
  if (request) {
    calcButton.disabled = true
    request('system/applications?useYn=Y', { signal }).then((response) => {
      if (signal?.aborted) return
      const systems = unwrapApiResponse(response, '시스템 목록을 불러오지 못했습니다.', { strict: true })
      system.replaceChildren(...systems.map((item) => element('option', { text: item.sysNm, attrs: { value: String(item.sysId) } })))
      calcButton.disabled = !system.value
      if (!system.value) result.replaceChildren(line('시스템', '사용 중인 시스템이 없습니다.'))
    }).catch((error) => {
      if (!signal?.aborted) result.replaceChildren(element('p', { className: 'notice', text: error.message, attrs: { role: 'alert' } }))
    })
  }
  const resetButton = actionButton('초기화', () => { calculationId += 1; start.value = today; end.value = today; base.value = today; days.value = '5'; result.replaceChildren() }, { signal, className: 'button button-secondary' })
  panel.append(
    element('section', { className: 'search-box' }, [element('form', { className: 'role-search-form', attrs: { 'aria-label': '영업일 계산' } }, [
      element('fieldset', { className: 'form-field grid-full' }, [
        element('legend', { text: '무엇을 계산할까요?' }),
        element('label', {}, [modeRange, document.createTextNode(' 기간의 영업일 수 ')]),
        element('label', {}, [modeAfter, document.createTextNode(' 며칠 뒤 영업일')]),
      ]),
      wrappedFormField('대상시스템', system), ...rangeFields, ...afterFields,
      element('div', { className: 'search-actions' }, [resetButton, calcButton]),
    ])]),
    element('section', { className: 'panel' }, [result, element('p', { className: 'muted', text: '* 저장된 휴일로 계산합니다. [휴일] 탭에서 아직 저장하지 않은 변경은 들어가지 않습니다.' })]),
  )
  panel.querySelector('form').addEventListener('submit', (event) => { event.preventDefault(); void calculate() }, { signal })
  syncMode()
}
