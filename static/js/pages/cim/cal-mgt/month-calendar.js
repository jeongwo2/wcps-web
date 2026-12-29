/**
 * @fileName month-calendar.js
 * @description 공휴일 관리 ③ 달력: 한 달 달력에 휴일 날짜를 글자(휴)로 표시하고, 날짜를 누르면 호출자에게 알린다.
 * @see 화면설계서 CIM_CAL_MGT ③ (docs/03_Screen_Design/admin/CIM_CAL_MGT_HolidayManagement.md)
 * @history 2026.12.27 신규 작성
 */
import { element } from '../../../common/dom.js'
import { actionButton } from '../../../components/form/button.js'

const WEEKDAYS = Object.freeze(['일', '월', '화', '수', '목', '금', '토'])
const pad = (value) => String(value).padStart(2, '0')
export const dateKey = (year, month, day) => `${year}-${pad(month)}-${pad(day)}` // month: 1~12

/**
 * @name createMonthCalendar
 * @param {{signal: AbortSignal, holidaysOf: Function, onPick: Function, today: string}} options
 *   holidaysOf(dateKey) → 그 날의 휴일 행(없으면 null), onPick(dateKey, row|null) 날짜를 눌렀을 때
 * @returns {{node: HTMLElement, show: Function, current: Function}} show(year, month) 로 달을 바꾼다
 */
export function createMonthCalendar({ signal, holidaysOf, onPick, today }) {
  const state = { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)), yearView: false }
  const node = element('div', { className: 'cal-mgt-calendar' })
  const btn = (text, handler, label) => actionButton(text, handler, { signal, className: 'button button-secondary', attrs: { 'aria-label': label ?? text } })

  function move(step) {
    const next = new Date(state.year, state.month - 1 + step, 1)
    show(next.getFullYear(), next.getMonth() + 1)
  }

  /** 한 달 표(요일 머리글 + 날짜 버튼)를 만든다. 연간 보기에서도 같은 함수를 쓴다. */
  function monthTable(year, month) {
    const first = new Date(year, month - 1, 1).getDay()
    const last = new Date(year, month, 0).getDate()
    const cells = [...Array(first).fill(null), ...Array.from({ length: last }, (_, index) => index + 1)]
    while (cells.length % 7) cells.push(null)
    const weeks = []
    for (let index = 0; index < cells.length; index += 7) weeks.push(cells.slice(index, index + 7))
    const dayCell = (day, column) => {
      if (!day) return element('td')
      const key = dateKey(year, month, day)
      const row = holidaysOf(key)
      const label = `${day}${row ? '휴' : ''}`
      const button = actionButton(label, () => onPick(key, row), {
        signal, className: `text-button cal-mgt-day${row ? ' is-holiday' : ''}${key === today ? ' is-today' : ''}${column === 0 || column === 6 ? ' is-weekend' : ''}`,
        attrs: { 'aria-label': `${key}${row ? ` ${row.name}` : ''}` },
      })
      return element('td', {}, [button])
    }
    return element('table', { className: 'cal-mgt-table', attrs: { 'aria-label': `${year}년 ${month}월 달력` } }, [
      element('thead', {}, [element('tr', {}, WEEKDAYS.map((name) => element('th', { text: name, attrs: { scope: 'col' } })))]),
      element('tbody', {}, weeks.map((week) => element('tr', {}, week.map(dayCell)))),
    ])
  }

  function show(year = state.year, month = state.month) {
    state.year = year
    state.month = month
    const todayYear = Number(today.slice(0, 4))
    const todayMonth = Number(today.slice(5, 7))
    const nav = state.yearView
      ? [btn('<', () => show(year - 1, month), '이전 해'), element('strong', { text: `${year}년` }), btn('>', () => show(year + 1, month), '다음 해')]
      : [btn('<', () => move(-1), '이전 달'), element('strong', { text: `${year}년 ${month}월` }), btn('>', () => move(1), '다음 달')]
    node.replaceChildren(
      element('div', { className: 'toolbar-group cal-mgt-nav' }, [
        ...nav,
        btn('오늘', () => show(todayYear, todayMonth)),
        btn(state.yearView ? '월 보기' : '연간 보기', () => { state.yearView = !state.yearView; show() }),
      ]),
      state.yearView
        ? element('div', { className: 'cal-mgt-year-grid' }, Array.from({ length: 12 }, (_, index) =>
          element('section', { className: 'cal-mgt-year-month' }, [element('h3', { text: `${index + 1}월` }), monthTable(year, index + 1)])))
        : monthTable(year, month),
      element('p', { className: 'muted', text: '휴 공휴일 · 주말(토, 일)은 시스템 관리에서 정합니다.' }),
    )
  }

  show()
  return { node, show, current: () => ({ ...state }) }
}
