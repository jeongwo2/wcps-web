/** OAM_STAT_USE: 조회 조건·비교·내보내기를 화면 DOM과 분리한다. */
import { addDays, formatDate, todayKey } from '../../common/date.js'
import { toCsvBlob } from '../../common/csv.js'
import { unwrapApiResponse } from '../../common/api-response.js'

export const metrics = [
  ['visitors', '접속자수'], ['logins', '로그인 성공'], ['loginFailures', '로그인 실패'],
  ['posts', '게시글 등록'], ['submitted', '결재 생성'], ['approved', '결재 승인'],
  ['attendance', '근태 등록'], ['notifications', '알림 요청'], ['delivered', '알림 성공'],
]
export const sum = (days, key) => days.reduce((count, day) => count + day[key], 0)
export function change(current, previous) {
  if (!previous) return current ? '신규 (전기 0건)' : '변동 없음'
  const rate = (current - previous) * 100 / previous
  return rate ? `${rate > 0 ? '▲ +' : '▼ '}${rate.toFixed(1)}%` : '변동 없음'
}
export function periodPreset(key, today = todayKey()) {
  const [year, month] = today.split('-').map(Number)
  const monthStart = `${year}-${String(month).padStart(2, '0')}-01`
  if (key === 'month') return { from: monthStart, to: today }
  if (key === 'previous') {
    const to = addDays(monthStart, -1)
    return { from: `${to.slice(0, 7)}-01`, to }
  }
  if (key === 'quarter') return { from: `${year}-${String(Math.floor((month - 1) / 3) * 3 + 1).padStart(2, '0')}-01`, to: today }
  return { from: addDays(today, -29), to: today }
}
export function validateFilters(filters) {
  const from = formatDate(filters.from), to = formatDate(filters.to)
  const length = (Date.parse(to) - Date.parse(from)) / 86400000 + 1
  if (length < 1 || length > 93 || to > todayKey()) throw new Error('오늘까지 최대 93일 범위에서 시작일과 종료일을 확인해 주세요.')
  if (filters.departmentId && !/^[1-9]\d*$/.test(String(filters.departmentId))) throw new Error('대상 조직을 확인해 주세요.')
  return { from, to, workdaysOnly: Boolean(filters.workdaysOnly), ...(filters.departmentId ? { departmentId: String(filters.departmentId) } : {}) }
}
export function validateReport(data) {
  if (!data || !Array.isArray(data.days) || !Array.isArray(data.previousDays) || !Array.isArray(data.departments) || !data.generatedAt) throw new Error('통계 응답 형식이 올바르지 않습니다.')
  for (const rows of [data.days, data.previousDays]) {
    if (rows.length > 93 || rows.some(day => !day.date || typeof day.workday !== 'boolean' || metrics.some(([key]) => !Number.isSafeInteger(day[key]) || day[key] < 0))) throw new Error('통계 집계 값을 확인할 수 없습니다.')
  }
  if (data.departments.some(d => !Number.isSafeInteger(d.id) || d.id <= 0 || typeof d.name !== 'string' || !Number.isSafeInteger(d.employees) || !Number.isSafeInteger(d.active) || d.active < 0 || d.employees < d.active)) throw new Error('조직 집계 값을 확인할 수 없습니다.')
  return data
}
export function groupedDays(days, mode) {
  const grouped = new Map()
  for (const day of days) {
    const weekday = new Date(`${day.date}T00:00:00Z`).getUTCDay()
    const date = mode === 'month' ? day.date.slice(0, 7) : mode === 'week' ? addDays(day.date, -(weekday + 6) % 7) : day.date
    if (!grouped.has(date)) grouped.set(date, { date, ...Object.fromEntries(metrics.map(([key]) => [key, 0])) })
    for (const [key] of metrics) grouped.get(date)[key] += day[key]
  }
  return [...grouped.values()].reverse()
}
export function createStatisticsService({ request, preview, signal }) {
  function previewReport(filters) {
    const length = (Date.parse(filters.to) - Date.parse(filters.from)) / 86400000 + 1
    const make = (from, factor) => Array.from({ length }, (_, i) => {
      const date = addDays(from, i), weekday = new Date(`${date}T00:00:00Z`).getUTCDay()
      const base = filters.departmentId ? 8 : 80
      return { date, workday: weekday !== 0 && weekday !== 6, visitors: base + i % 9,
        logins: base * factor + i, loginFailures: i % 3, posts: 3 + i % 5, submitted: 8 + i % 4,
        approved: 7 + i % 4, attendance: base, notifications: base * factor, delivered: base * factor - 1 }
    })
    const previousFrom = addDays(filters.from, -length)
    return { ...filters, departmentId: filters.departmentId ? Number(filters.departmentId) : null,
      previousFrom, previousTo: addDays(filters.from, -1), generatedAt: `${todayKey()}T09:30:00`,
      days: make(filters.from, 3), previousDays: make(previousFrom, 2),
      departments: [{ id: 1, name: '디지털혁신팀', employees: 100, active: 89 }, { id: 2, name: '경영지원팀', employees: 120, active: 98 }] }
  }
  return {
    async report(input) {
      const filters = validateFilters(input)
      if (preview) return validateReport(previewReport(filters))
      const result = await request(`admin/statistics/report?${new URLSearchParams(filters)}`, { signal })
      return validateReport(unwrapApiResponse(result, '통계를 조회하지 못했습니다.', { strict: true }))
    },
    async export(input, data) {
      const filters = validateFilters(input)
      if (preview) return { filename: '통계-미리보기.csv', blob: toCsvBlob(['미리보기 기준일', ...metrics.map(([, label]) => label)], data.days.map(day => [day.date, ...metrics.map(([key]) => day[key])])) }
      return { filename: `포털통계-${filters.from}-${filters.to}.xlsx`, blob: await request(`admin/statistics/report/export?${new URLSearchParams(filters)}`, { signal, responseType: 'blob', expectedContentType: 'spreadsheetml.sheet' }) }
    },
  }
}
