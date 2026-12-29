/** 결재선·대결 화면에서 사용할 포털 API 데이터와 버전을 관리한다. */
import { createApiCall } from '../../common/api-response.js'
import { createPortalService } from '../portal/portal-service.js'
import { createLeaveService } from '../leave/leave-service.js'
import { formatKstDateTime } from '../../common/date.js'

const LINES = 'portal/approvals/my-lines'
const PROXIES = 'portal/approvals/proxies'
const TYPES = { APPR: '결재', AGREE: '합의', CC: '참조' }
const typeCodes = Object.fromEntries(Object.entries(TYPES).map(([code, label]) => [label, code]))
const yn = (value) => value ? 'Y' : 'N'
const query = (params) => new URLSearchParams(params).toString()

export function createApprovalLineApi({ today, request, signal, me }) {
  const call = createApiCall(request, '결재선·대결 정보를 처리하지 못했습니다.', { signal, useResponseMessage: true })
  const portal = createPortalService({ request, signal })
  const leave = createLeaveService({ request, signal })
  const people = new Map()
  let lines = []
  let proxies = []
  let received = []
  let forms = []
  let vacations = []
  let departments = []
  let recent = []
  let scheduled = 0
  let receivedActive = 0

  function rememberPerson(id, fields) {
    people.set(id, { id, name: '', division: '', dept: '', position: '', ext: '', status: '재직', ...people.get(id), ...fields })
    return people.get(id)
  }

  function mapLine(row) {
    return {
      id: row.id, version: row.version, name: row.line_nm, form: String(row.form_id ?? ''),
      formName: row.form_nm, isDefault: row.default_yn === 'Y', useCount: row.use_cnt ?? 0,
      lastUsed: row.last_used_at?.slice(0, 10), updatedAt: row.updated_at?.slice(0, 10),
      unusable: row.unusable_cnt ?? 0, members: [],
    }
  }

  function mapProxy(row) {
    if (row.proxy_user_nm) rememberPerson(row.proxy_user_id, { name: row.proxy_user_nm, dept: row.proxy_dept_nm ?? '', position: row.proxy_position_nm ?? '' })
    if (row.owner_nm) rememberPerson(row.user_id, { name: row.owner_nm, dept: row.owner_dept_nm ?? '', position: row.owner_position_nm ?? '' })
    return {
      id: row.id, version: row.version, userId: row.proxy_user_id, ownerId: row.user_id,
      from: row.from_date, to: row.to_date, reason: row.reason ?? '', notify: row.notify_yn === 'Y',
      pending: row.wait_cnt, status: row.disp_status, createdAt: row.created_at && formatKstDateTime(row.created_at),
      stopped: row.disp_status, stoppedAt: row.released_at && formatKstDateTime(row.released_at),
    }
  }

  function proxyBody(input) {
    return {
      proxy_user_id: input.userId, from_date: input.from || null, to_date: input.to || null,
      reason: input.reason, notify_yn: yn(input.notify), version: input.version, proxy_id: input.id,
    }
  }

  async function loadLines() {
    lines = (await call(LINES)).map(mapLine)
  }

  async function loadCurrent() {
    const [current, history] = await Promise.all([
      call(`${PROXIES}/current`),
      call(`${PROXIES}?period=1Y&page=1&size=100`),
    ])
    scheduled = current.scheduled_cnt
    receivedActive = current.received_active_cnt
    proxies = history.list.filter((row) => row.disp_status === 'SCHEDULED').map(mapProxy)
    if (current.active) proxies.unshift(mapProxy(current.active))
  }

  return {
    today, me, live: true, loadLines, loadCurrent,
    lines: () => lines,
    proxies: () => proxies,
    received: () => received,
    counts: () => ({ proxy: scheduled + Number(proxies.some((row) => row.status === 'ACTIVE')), received: receivedActive }),
    person: (id) => people.get(id) ?? rememberPerson(id, {}),
    forms: () => forms,
    departments: () => departments,
    async loadDepartments() { departments = await call('departments/tree') },
    vacation: () => vacations.find((leave) => !proxies.some((proxy) => proxy.from <= leave.from && leave.to <= proxy.to)),
    loadForms: async () => {
      forms = (await portal.listFormFavorites()).list.map((form) => ({ value: String(form.form_id), label: form.form_nm }))
    },
    loadVacation: async () => {
      const year = Number(today.slice(0, 4))
      const results = await Promise.allSettled([year, year + 1].map((target) => leave.list(target)))
      vacations = results.flatMap((result) => result.status === 'fulfilled' ? result.value : [])
        .filter((leave) => leave.status === 'APPROVED' && leave.endDate >= today)
        .sort((a, b) => a.startDate.localeCompare(b.startDate))
        .map((leave) => ({ from: leave.startDate < today ? today : leave.startDate, to: leave.endDate }))
    },
    async searchPeople(keyword, page, deptId) {
      const data = await call(`portal/directory?${query({ keyword, page, size: 20, ...(deptId ? { dept_id: deptId } : {}) })}`)
      return {
        ...data,
        content: data.content.map((row) => rememberPerson(row.user_id, {
          name: row.user_nm, dept: row.dept_nm, deptId: row.dept_id, position: row.position_nm,
        })),
      }
    },
    recentPeople: () => recent.map((id) => people.get(id)),
    remember(id) { recent = [id, ...recent.filter((item) => item !== id)].slice(0, 5) },
    async detail(line) {
      const row = await call(`${LINES}/${line.id}`)
      const members = row.items.map((item) => {
        rememberPerson(item.user_id, {
          name: item.user_nm, dept: item.dept_nm ?? '', position: item.position_nm ?? '',
          status: item.usable_yn === 'Y' ? '재직' : item.status_nm ?? '사용 불가',
        })
        return {
          personId: item.user_id, type: TYPES[item.appr_type_code],
          proxy: item.proxy ? { from: item.proxy.from_date, to: item.proxy.to_date } : null,
        }
      })
      return { ...line, ...mapLine({ ...row, form_nm: line.formName, use_cnt: line.useCount,
        last_used_at: row.last_used_at ?? line.lastUsed, updated_at: row.updated_at ?? line.updatedAt,
        unusable_cnt: line.unusable }), members }
    },
    saveLine(line) {
      return call(line.id ? `${LINES}/${line.id}` : LINES, {
        method: line.id ? 'PUT' : 'POST',
        body: { line_nm: line.name.trim(), form_id: line.form ? Number(line.form) : null, default_yn: yn(line.isDefault), version: line.version,
          items: line.members.map((member) => ({ user_id: member.personId, appr_type_code: typeCodes[member.type] })) },
      })
    },
    deleteLine(line) {
      return call(`${LINES}/${line.id}?${query({ version: line.version })}`, { method: 'DELETE' })
    },
    saveOrder(items) {
      return call(`${LINES}/order`, { method: 'PATCH', body: { items: items.map(({ id, version }) => ({ id, version })) } })
    },
    async history(period, page, size) {
      const data = await call(`${PROXIES}?${query({ period: period === 'all' ? 'ALL' : `${period}Y`, page, size })}`)
      return { rows: data.list.map(mapProxy), total: data.total }
    },
    async loadReceived(status, page, size) {
      const filter = { live: 'ACTIVE,SCHEDULED', done: 'ENDED', all: 'ALL' }[status]
      const data = await call(`${PROXIES}/received?${query({ status: filter, page, size })}`)
      received = data.list.map(mapProxy)
      return { rows: received, total: data.total }
    },
    async check(input) {
      const data = await call(`${PROXIES}/check`, { method: 'POST', body: proxyBody(input) })
      return { ...data, errors: data.errors.map((error) => error.message), warnings: data.warnings.map((warning) => warning.message) }
    },
    saveProxy(input) {
      return call(input.id ? `${PROXIES}/${input.id}` : PROXIES, {
        method: input.id ? 'PUT' : 'POST', body: proxyBody(input),
      })
    },
    endProxy(proxy) {
      return call(`${PROXIES}/${proxy.id}/end`, { method: 'POST', body: { version: proxy.version } })
    },
  }
}
