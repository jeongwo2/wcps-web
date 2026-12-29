/** 사용자 관리 전용 집계·보안 조치. 실제 API와 미리보기 상태를 분리한다. */
import { createUserApi } from './user-api.js'
import { createUserService } from './user-service.js'
import { sampleUsers } from './sample-users.js'
import { USER_CODEBOOKS, codeLabel } from './user-codes.js'
import { todayKey } from '../../common/date.js'
import { toCsvBlob } from '../../common/csv.js'
import { createUnwrapper } from '../../common/api-response.js'

export function accountState(user, today = todayKey()) {
  if (user.useYn === 'N' || (user.validFrom && user.validFrom > today) || (user.validTo && user.validTo < today)
      || (user.employeeId && user.employeeStatus && user.employeeStatus !== 'ACTIVE') || !['ACTIVE', 'LOCKED'].includes(user.statusCode)) return 'INACTIVE'
  return user.lockYn === 'Y' || user.statusCode === 'LOCKED' ? 'LOCKED' : 'NORMAL'
}
const unwrap = createUnwrapper('사용자 관리 응답을 확인해 주세요.', { strict: true, requireData: true })

export function createUserWorkspaceService({ request, preview, signal }) {
  const api = preview ? null : createUserApi(request)
  const existing = preview ? null : createUserService({ request: (path, options) => request(path, { ...options, signal }), signal })
  let next = 3000
  const rows = sampleUsers.map(user => ({ userId: user.id, loginId: user.loginId, userNm: user.userName,
    employeeId: user.id + 899000, employeeNo: user.employeeNumber, employeeStatus: 'ACTIVE', externalNo: '',
    deptId: Number(user.departmentCode.slice(1)), deptNm: codeLabel('departments', user.departmentCode), positionCode: user.positionCode,
    dutyCode: user.jobTitleCode, positionNm: codeLabel('positions', user.positionCode), dutyNm: codeLabel('jobTitles', user.jobTitleCode),
    statusCode: user.accountStatusCode, statusNm: user.accountStatusCode, lockYn: user.lockStatusCode === 'LOCKED' ? 'Y' : 'N',
    passwordErrCnt: user.loginErrorCount, useYn: user.useYn, authTypeCode: 'LOCAL', validFrom: '2024-01-01', validTo: '9999-12-31',
    email: user.email, mobileNo: user.mobile, userNmEn: '', extensionTel: '', adminMemo: '', concurrentCount: 0,
    roles: [{ authorGrpId: 1, authorGrpNm: '일반 사용자', authorGrpCode: 'ROLE_USER' }], version: '2026-11-21T09:00:00', lastLoginAt: user.lastLoginAt }))
  rows.push({ ...rows[0], userId: 2001, employeeId: null, employeeNo: '', externalNo: 'EXT-2001', loginId: 'ext_park01', userNm: '박외주', userNmEn: 'Park', validTo: `${todayKey().slice(0, 4)}-12-31`, concurrentCount: 1 })
  const find = id => { const row = rows.find(row => row.userId === Number(id)); if (!row) throw new Error('사용자 정보를 찾을 수 없습니다.'); return row }
  const page = (items, number = 1, size = 20) => ({ content: items.slice((number - 1) * size, number * size).map(row => ({ ...row })), totalCount: items.length, page: number, size, totalPages: Math.ceil(items.length / size) })
  const departmentDescendants = new Map([
    [1, [10, 11, 12, 13, 14, 20, 21, 22, 23, 30, 31, 32, 2, 3, 40, 41, 50, 51, 60]],
    [10, [20, 21, 22, 23]],
    [11, [30, 31, 32]],
    [12, [2, 3, 40, 41]],
    [13, [50, 51]],
    [14, [60]],
  ])
  const departmentIds = deptId => {
    if (!deptId) return null
    const id = Number(deptId)
    return new Set([id, ...(departmentDescendants.get(id) || [])])
  }
  const bump = row => { row.version = new Date().toISOString().replace('Z', ''); return row }
  const checkVersion = (row, action) => { if (row.version !== action.version) throw new Error('다른 관리자가 변경했습니다. 다시 조회해 주세요.'); if (!action.reason?.trim()) throw new Error('처리 사유를 입력해 주세요.') }
  return {
    async list(filters) {
      if (!preview) return existing.list(filters)
      const selectedDepartments = departmentIds(filters.deptId)
      const matched = rows.filter(row => (!selectedDepartments || selectedDepartments.has(Number(row.deptId))) &&
        (!filters.accountType || filters.accountType === 'ALL' || (filters.accountType === 'STAFF') === Boolean(row.employeeId)) &&
        (!filters.accountState || filters.accountState === 'ALL' || filters.accountState === accountState(row)) &&
        (!filters.locked || filters.locked === 'ALL' || (filters.locked === 'Y') === (row.lockYn === 'Y')) &&
        `${row.userNm} ${row.loginId} ${row.employeeNo} ${row.externalNo} ${row.email} ${row.mobileNo}`.toLowerCase().includes((filters.keyword || '').toLowerCase()))
      return page(matched, Number(filters.page), Number(filters.size))
    },
    async summary() {
      if (!preview) return unwrap(await api.summary(signal))
      return { total: rows.length, normal: rows.filter(row => accountState(row) === 'NORMAL').length, locked: rows.filter(row => accountState(row) === 'LOCKED').length, inactive: rows.filter(row => accountState(row) === 'INACTIVE').length }
    },
    async options() {
      if (!preview) {
        const [departments, roles, codes] = await Promise.all([api.departments(signal), api.roles(signal), api.codeOptions(signal)])
        const codeList = unwrap(codes)
        return { departments: unwrap(departments), roles: unwrap(roles), positions: codeList.filter(c => c.groupCode === 'POSI_CODE'), duties: codeList.filter(c => c.groupCode === 'DUTY_CODE') }
      }
      return { departments: USER_CODEBOOKS.departments.map(d => ({ deptId: Number(d.value.slice(1)), deptNm: d.label })), roles: [{ authorGrpId: 1, authorGrpNm: '일반 사용자' }, { authorGrpId: 2, authorGrpNm: '업무 관리자' }],
        positions: USER_CODEBOOKS.positions.map(d => ({ code: d.value, name: d.label })), duties: USER_CODEBOOKS.jobTitles.map(d => ({ code: d.value, name: d.label })) }
    },
    async get(id) { return preview ? { ...find(id), roles: find(id).roles.map(role => ({ ...role })) } : existing.get(id) },
    async employees(keyword = '', number = 1) {
      if (!preview) return unwrap(await api.employees(signal, { keyword, page: number, size: 20, statusCode: 'ACTIVE' }))
      const staff = rows.filter(row => row.employeeId).map(row => ({ employeeId: row.employeeId, employeeNo: row.employeeNo, employeeNm: row.userNm, deptId: row.deptId, deptNm: row.deptNm, positionCode: row.positionCode, dutyCode: row.dutyCode }))
      staff.push({ employeeId: 999001, employeeNo: '20261121001', employeeNm: '신입사원', deptId: 2, deptNm: '개발팀' })
      return page(staff.filter(row => `${row.employeeNo} ${row.employeeNm}`.includes(keyword)), number, 20)
    },
    checkLogin: async login => preview ? !rows.some(row => row.loginId === login) : existing.checkLoginId(login),
    async checkNumber(number, id, staff) {
      if (!preview) return Boolean(unwrap(await api.number(number, id, staff, signal)).available)
      return staff ? !rows.some(row => row.employeeNo === number && row.userId !== id) : !rows.some(row => row.externalNo === number && row.userId !== id)
    },
    async save(id, input) {
      if (!preview) return existing.save(id, input)
      if (!input.employeeId && (!input.externalNo || !input.validTo || input.validTo.startsWith('9999'))) throw new Error('외부 계정 관리번호와 만료일을 입력해 주세요.')
      if (input.validFrom > input.validTo) throw new Error('계정 유효기간을 확인해 주세요.')
      if (id && find(id).version !== input.version) throw new Error('다른 관리자가 변경했습니다. 다시 조회해 주세요.')
      const row = id ? find(id) : { userId: next++, statusCode: 'ACTIVE', lockYn: 'N', passwordErrCnt: 0, roles: [], employeeStatus: 'ACTIVE' }
      if (!id) rows.push(row)
      if (row.employeeId && row.employeeId !== input.employeeId) throw new Error('연결된 직원은 변경할 수 없습니다.')
      Object.assign(row, input, { roles: input.useYn === 'N' ? [] : input.authorGrpIds.map(authorGrpId => ({ authorGrpId, authorGrpNm: authorGrpId === 1 ? '일반 사용자' : '업무 관리자' })) })
      bump(row)
      return { userId: row.userId, version: row.version, ...(!id && input.authTypeCode === 'LOCAL' ? { temporaryPassword: 'Preview-only!2026' } : {}) }
    },
    async unlock(ids, reason) {
      if (!preview) return existing.unlock(ids, reason)
      if (!reason.trim()) throw new Error('처리 사유를 입력해 주세요.')
      let successCount = 0
      ids.forEach(id => { const row = find(id); if (accountState(row) === 'LOCKED') { Object.assign(row, { lockYn: 'N', statusCode: 'ACTIVE', passwordErrCnt: 0 }); bump(row); successCount++ } })
      return { successCount, skippedCount: ids.length - successCount, failedCount: 0 }
    },
    async disable(row, reason) {
      if (!preview) return unwrap(await api.disable(row.userId, { version: row.version || row.updatedAt, reason }, signal))
      const current = find(row.userId); checkVersion(current, { ...row, reason }); current.useYn = 'N'; current.roles = []; bump(current)
    },
    async reset(row, reason) {
      if (!preview) return unwrap(await api.reset(row.userId, { version: row.version || row.updatedAt, reason }, signal))
      const current = find(row.userId); checkVersion(current, { ...row, reason })
      if (current.authTypeCode !== 'LOCAL') throw new Error('자체 로그인 계정만 초기화할 수 있습니다.')
      bump(current); return { userId: row.userId, loginId: current.loginId, temporaryPassword: 'Preview-only!2026' }
    },
    async activity(id) {
      if (!preview) return unwrap(await api.activity(id, signal))
      return { logins: [], changes: [{ type: 'MODIFY', result: '', at: find(id).version }], concurrent: find(id).concurrentCount ? [{ department: '데이터표준TF', duty: '팀원', from: '2026-01-01', to: '2026-12-31' }] : [] }
    },
    async export(filters, reason) {
      if (!preview) return { filename: '사용자목록.xlsx', blob: await existing.export(filters, reason) }
      if (!reason.trim()) throw new Error('다운로드 사유를 입력해 주세요.')
      const data = await this.list({ ...filters, page: 1, size: rows.length })
      return { filename: '사용자목록-미리보기.csv', blob: toCsvBlob(['로그인ID', '계정유형', '사용여부'], data.content.map(row => [row.loginId, row.employeeId ? '직원' : '외부', row.useYn])) }
    },
  }
}
