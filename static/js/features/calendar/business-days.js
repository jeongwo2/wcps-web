/**
 * @fileName business-days.js
 * @description 공휴일 관리 화면의 영업일 계산(기간의 영업일 수 / 며칠 뒤 영업일)과 연간 요약을 순수 함수로 제공한다.
 *   주말(토·일)과 저장된 휴일을 쉬는 날로 본다. 근무지정일은 서버 유형이 확정되면 workDays 로 넘겨 더한다.
 * @see 화면설계서 CIM_CAL_MGT 2-3 영업일 계산 (docs/03_Screen_Design/admin/CIM_CAL_MGT_HolidayManagement.md)
 * @history 2026.12.27 신규 작성
 */
const DAY_MS = 86400000
const DATE = /^\d{4}-\d{2}-\d{2}$/

/** 'YYYY-MM-DD' → UTC 자정 Date (시간대 영향 없이 날짜만 다룬다) */
const toUtc = (key) => new Date(`${key}T00:00:00Z`)
const toKey = (date) => date.toISOString().slice(0, 10)
const isWeekend = (date) => date.getUTCDay() === 0 || date.getUTCDay() === 6

/** 휴일 행(startDate~endDate) 목록을 날짜 → 휴일명 Map 으로 펼친다. */
export function holidayMap(rows) {
  const map = new Map()
  rows.forEach((row) => {
    for (let time = toUtc(row.startDate).getTime(); time <= toUtc(row.endDate).getTime(); time += DAY_MS) {
      map.set(toKey(new Date(time)), row.name)
    }
  })
  return map
}

/**
 * @name countBusinessDays
 * @description 시작일~종료일(포함)의 영업일 수와 뺀 날·더한 날을 계산한다.
 * @returns {{total:number, weekdays:number, business:number, weekendDays:string[], holidays:{date:string,name:string}[], added:{date:string,name:string}[]}}
 */
export function countBusinessDays(start, end, holidays, workDays = new Map()) {
  if (!DATE.test(start) || !DATE.test(end) || end < start) throw new Error('시작일과 종료일을 확인해 주세요. 종료일은 시작일 이후여야 합니다.')
  const result = { total: 0, weekdays: 0, business: 0, weekendDays: [], holidays: [], added: [] }
  for (let time = toUtc(start).getTime(); time <= toUtc(end).getTime(); time += DAY_MS) {
    const date = new Date(time)
    const key = toKey(date)
    result.total += 1
    if (workDays.has(key)) { result.added.push({ date: key, name: workDays.get(key) }); result.business += 1; if (!isWeekend(date)) result.weekdays += 1; continue }
    if (isWeekend(date)) { result.weekendDays.push(key); continue }
    result.weekdays += 1
    if (holidays.has(key)) result.holidays.push({ date: key, name: holidays.get(key) })
    else result.business += 1
  }
  return result
}

/**
 * @name addBusinessDays
 * @description 기준일 다음 날부터 세어 n 번째 영업일을 돌려준다(기준일은 세지 않는다).
 */
export function addBusinessDays(base, days, holidays, workDays = new Map()) {
  if (!DATE.test(base) || !Number.isInteger(days) || days < 1 || days > 260) throw new Error('기준일과 일수(1~260)를 확인해 주세요.')
  let left = days
  let time = toUtc(base).getTime()
  while (left > 0) {
    time += DAY_MS
    const date = new Date(time)
    const key = toKey(date)
    if (workDays.has(key) || (!isWeekend(date) && !holidays.has(key))) left -= 1
  }
  return toKey(new Date(time))
}

/** 한 해/한 달의 영업일 수 (달력 아래 요약용) */
export const businessDaysOfRange = (start, end, holidays) => countBusinessDays(start, end, holidays).business
