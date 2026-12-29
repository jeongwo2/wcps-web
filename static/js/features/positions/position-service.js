/**
 * @fileName position-service.js
 * @description 직급·직책 등 인사 기준정보의 유효기간과 저장 조건을 관리한다.
 * @see pos-mgt.js
 * @중요기능 기준 구분, 적용 상태, 등록 검증 및 이력
 * @dependencies ../../common/validate.js, ../../common/date.js, ../../common/csv.js
 * @연계API hr/position 하위 인사 기준 API
 * @history 2026.11.14 기준 코드와 날짜 처리 주석 정리
 */
import { isRequired, hasMaxLength } from '../../common/validate.js'
import { formatDate } from '../../common/date.js'
import { toCsvBlob } from '../../common/csv.js'
import { createUnwrapper } from '../../common/api-response.js'

// 기준 구분: 직급, 직책, 직무, 직군. 서버 공통코드 연계 여부는 확인 필요.
export const POSITION_TYPES = Object.freeze([
  { value: 'GRADE', label: '직급' },
  { value: 'POSITION', label: '직책' },
  { value: 'JOB', label: '직무' },
  { value: 'JOB_GROUP', label: '직군' },
])
// 적용 상태는 임시저장 여부와 시작·종료일을 기준으로 계산한다.
export const APPLY_STATUSES = Object.freeze([
  { value: 'UPCOMING', label: '적용 예정' },
  { value: 'ACTIVE', label: '적용 중' },
  { value: 'EXPIRED', label: '만료' },
  { value: 'DRAFT', label: '임시저장' },
])
const API = 'hr/position'
/** 기준 구분별 코드 접두. 직급 GR, 직책 PO, 직무 JB, 직군 JG. */
const POSITION_CODE_PREFIX = Object.freeze({ GRADE: 'GR', POSITION: 'PO', JOB: 'JB', JOB_GROUP: 'JG' })
const samples = [
  [1, 'GRADE', 'GR00001', '수석', 'PRINCIPAL', null, 10, 'Y', ['ERP', 'WCP']],
  [2, 'GRADE', 'GR00002', '책임', 'SENIOR', null, 20, 'Y', ['ERP', 'WCP']],
  [3, 'GRADE', 'GR00003', '선임', 'ASSOCIATE', null, 30, 'Y', ['ERP', 'WCP']],
  [4, 'GRADE', 'GR00004', '사원', 'STAFF', null, 40, 'Y', ['ERP', 'WCP']],
  [5, 'GRADE', 'GR00005', '대리', 'ASSISTANT MANAGER', null, 50, 'Y', ['ERP', 'WCP']],
  [6, 'GRADE', 'GR00006', '과장', 'MANAGER', null, 60, 'Y', ['ERP', 'WCP']],
  [7, 'GRADE', 'GR00007', '차장', 'DEPUTY GENERAL MANAGER', null, 70, 'Y', ['ERP', 'WCP']],
  [8, 'GRADE', 'GR00008', '부장', 'GENERAL MANAGER', null, 80, 'Y', ['ERP', 'WCP']],
  [9, 'GRADE', 'GR00009', '이사', 'DIRECTOR', null, 90, 'Y', ['ERP', 'WCP']],
  [10, 'GRADE', 'GR00010', '상무', 'EXECUTIVE DIRECTOR', null, 100, 'Y', ['ERP', 'WCP']],
  [11, 'GRADE', 'GR00011', '전무', 'MANAGING DIRECTOR', null, 110, 'Y', ['ERP', 'WCP']],
  [90, 'GRADE', 'GR00090', '구)대리', 'FORMER ASSISTANT MANAGER', null, 120, 'N', ['ERP']],
  [12, 'POSITION', 'PO00001', '팀원', 'MEMBER', null, 10, 'Y', ['WCP']],
  [13, 'POSITION', 'PO00002', '파트장', 'PART LEADER', null, 20, 'Y', ['WCP']],
  [14, 'POSITION', 'PO00003', '팀장', 'TEAM LEADER', null, 30, 'Y', ['ERP', 'WCP']],
  [15, 'POSITION', 'PO00004', '부서장', 'DEPARTMENT HEAD', null, 40, 'Y', ['ERP', 'WCP']],
  [16, 'POSITION', 'PO00005', '본부장/실장', 'DIVISION HEAD', null, 50, 'Y', ['ERP', 'WCP']],
  [17, 'POSITION', 'PO00006', '대표', 'CHIEF EXECUTIVE OFFICER', null, 60, 'Y', ['WCP']],
  [18, 'POSITION', 'PO00007', '위원', 'COMMITTEE MEMBER', null, 70, 'Y', ['WCP']],
  [19, 'POSITION', 'PO00008', '조사역', 'SPECIAL ASSISTANT', null, 80, 'Y', ['WCP']],
  [20, 'JOB', 'JB00001', '인사', 'HUMAN RESOURCES', null, 10, 'Y', ['WCP']],
  [21, 'JOB', 'JB00002', '재무·회계', 'FINANCE AND ACCOUNTING', null, 20, 'Y', ['ERP', 'WCP']],
  [22, 'JOB', 'JB00003', '영업', 'SALES', null, 30, 'Y', ['SCM', 'WCP']],
  [23, 'JOB', 'JB00004', '개발', 'DEVELOPMENT', null, 40, 'Y', ['WCP']],
  [24, 'JOB', 'JB00005', '서비스 운영', 'SERVICE OPERATIONS', null, 50, 'Y', ['WCP']],
  [25, 'JOB', 'JB00006', '품질관리', 'QUALITY ASSURANCE', null, 60, 'Y', ['WCP']],
  [26, 'JOB', 'JB00007', '정보보안', 'INFORMATION SECURITY', null, 70, 'Y', ['WCP']],
  [27, 'JOB', 'JB00008', '마케팅', 'MARKETING', null, 80, 'Y', ['WCP']],
  [28, 'JOB', 'JB00009', '전략기획', 'STRATEGIC PLANNING', null, 90, 'Y', ['WCP']],
  [29, 'JOB', 'JB00010', '홍보', 'PUBLIC RELATIONS', null, 100, 'Y', ['WCP']],
  [30, 'JOB', 'JB00011', '교육', 'TRAINING', null, 110, 'Y', ['WCP']],
  [31, 'JOB', 'JB00012', '법무', 'LEGAL', null, 120, 'Y', ['WCP']],
  [32, 'JOB', 'JB00013', '감사', 'AUDIT', null, 130, 'Y', ['WCP']],
  [33, 'JOB', 'JB00014', '구매', 'PURCHASING', null, 140, 'Y', ['ERP', 'WCP']],
  [34, 'JOB', 'JB00015', '물류', 'LOGISTICS', null, 150, 'Y', ['ERP', 'WCP']],
  [35, 'JOB', 'JB00016', '생산', 'PRODUCTION', null, 160, 'Y', ['ERP', 'WCP']],
  [36, 'JOB', 'JB00017', '기술지원', 'TECHNICAL SUPPORT', null, 170, 'Y', ['WCP']],
  [37, 'JOB', 'JB00018', '디자인', 'DESIGN', null, 180, 'Y', ['WCP']],
  [38, 'JOB', 'JB00019', '사업개발', 'BUSINESS DEVELOPMENT', null, 190, 'Y', ['WCP']],
  [39, 'JOB', 'JB00020', '리스크관리', 'RISK MANAGEMENT', null, 200, 'Y', ['WCP']],
  [40, 'JOB', 'JB00021', '컴플라이언스', 'COMPLIANCE', null, 210, 'Y', ['WCP']],
  [41, 'JOB', 'JB00022', '고객지원', 'CUSTOMER SUPPORT', null, 220, 'Y', ['WCP']],
  [42, 'JOB', 'JB00023', '제품관리', 'PRODUCT MANAGEMENT', null, 230, 'Y', ['WCP']],
  [43, 'JOB', 'JB00024', '데이터', 'DATA', null, 240, 'Y', ['WCP']],
  [44, 'JOB_GROUP', 'JG00001', '경영지원직군', 'MANAGEMENT SUPPORT', null, 10, 'Y', ['ERP', 'WCP']],
  [45, 'JOB_GROUP', 'JG00002', '영업직군', 'SALES', null, 20, 'Y', ['SCM', 'WCP']],
  [46, 'JOB_GROUP', 'JG00003', '기술직군', 'TECHNOLOGY', null, 30, 'Y', ['WCP']],
  [47, 'JOB_GROUP', 'JG00004', '마케팅직군', 'MARKETING', null, 40, 'Y', ['WCP']],
  [48, 'JOB_GROUP', 'JG00005', '전략직군', 'STRATEGY', null, 50, 'Y', ['WCP']],
  [49, 'JOB_GROUP', 'JG00006', '관리직군', 'ADMINISTRATION', null, 60, 'Y', ['WCP']],
]

/**
 * @name positionToday
 * @returns {string} 서울 시간대의 오늘 날짜 (YYYY-MM-DD)
 */
export function positionToday() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date())
}

/**
 * @name positionStatus
 * @param {Object} row - 임시저장 여부와 적용기간을 포함한 기준정보
 * @param {string} [date] - 비교 기준일; 생략하면 서울 시간대의 오늘
 * @returns {string} DRAFT, UPCOMING, EXPIRED 또는 ACTIVE
 */
export function positionStatus(row, date = positionToday()) {
  if (row.draft) return 'DRAFT'
  if (row.valid_from && row.valid_from > date) return 'UPCOMING'
  if (row.valid_to && row.valid_to < date) return 'EXPIRED'
  return 'ACTIVE'
}

/**
 * @name validatePosition
 * @param {Object} input - 기준 구분, 코드, 적용기간 및 변경 사유
 * @returns {void}
 * @throws {Error} 필수 항목이나 적용기간이 유효하지 않은 경우
 */
export function validatePosition(input) {
  if (!POSITION_TYPES.some(({ value }) => value === input.type)) throw new Error('기준 구분을 선택해 주세요.')
  // 코드는 구분 접두 2자 + 숫자 5자리(총 7자)다. 서버(PositionCreateRequest)와 같은 규칙이며 서버 검증이 최종이다.
  const prefix = POSITION_CODE_PREFIX[input.type]
  if (!new RegExp(`^${prefix}[0-9]{5}$`).test(input.code || '')) {
    throw new Error(`코드는 ${prefix} + 숫자 5자리(7자리)로 입력해 주세요. 예: ${prefix}00001`)
  }
  if (!isRequired(input.name) || !hasMaxLength(input.name, 100)) throw new Error('명칭은 1~100자로 입력해 주세요.')
  if (!hasMaxLength(input.name_en || '', 100)) throw new Error('영문명은 100자 이내로 입력해 주세요.')
  if (!Number.isInteger(input.sort_order) || input.sort_order < 0 || input.sort_order > 2147483647) {
    throw new Error('정렬순서는 0~2147483647 사이 정수로 입력해 주세요.')
  }
  if (!['Y', 'N'].includes(input.use_yn)) throw new Error('사용여부를 선택해 주세요.')
  formatDate(input.valid_from)
  if (input.valid_to) {
    formatDate(input.valid_to)
    if (input.valid_to < input.valid_from) throw new Error('적용 종료일은 시작일보다 빠를 수 없습니다.')
  }
  if (!Array.isArray(input.system_codes) || !input.system_codes.length ||
      new Set(input.system_codes).size !== input.system_codes.length) {
    throw new Error('적용시스템을 하나 이상 선택해 주세요.')
  }
  if (!isRequired(input.change_reason) || !hasMaxLength(input.change_reason, 500)) {
    throw new Error('변경 사유는 1~500자로 입력해 주세요.')
  }
  if (!hasMaxLength(input.remark || '', 500)) throw new Error('비고는 500자 이내로 입력해 주세요.')
}

/**
 * @description 빈 검색값을 제외하고 URL 쿼리 문자열을 만든다.
 * @사용처 같은 파일의 list(), history(), export().
 */
function displayPreviewCode(row) {
  const prefix = { GRADE: 'RANK', POSITION: 'DUTY', JOB: 'JOB', JOB_GROUP: 'JOB_GRP' }[row.type]
  const matched = row.code.match(/\d+/)?.[0]
  const number = Number.parseInt(matched || String(row.id), 10)
  return `${prefix}_${String(number).padStart(2, '0')}`
}

function queryString(values) {
  return new URLSearchParams(Object.entries(values).filter(([, value]) => value !== '' && value !== null && value !== undefined)).toString()
}

/**
 * @description 서버 응답의 성공 여부를 확인하고 업무 데이터 부분을 반환한다.
 * @사용처 같은 파일의 api().
 */
const unwrap = createUnwrapper('기준정보 요청을 처리하지 못했습니다.', { strict: true })

/**
 * @description 서버 페이지 응답의 필수 목록·건수·페이지 값을 검사한다.
 * @사용처 같은 파일의 list(), history().
 */
function pageResult(result) {
  if (!Array.isArray(result?.content) || !Number.isInteger(result.totalCount) ||
      !Number.isInteger(result.totalPages)) throw new Error('기준정보 목록 응답 형식이 올바르지 않습니다.')
  return result
}

/**
 * @name createPositionService
 * @description 실운영 API와 인스턴스별 미리보기 데이터를 분리한다.
 * @param {Object} options - 요청 함수, 미리보기 여부와 취소 신호
 * @returns {Object} 인사 기준정보 업무 함수 모음
 */
export function createPositionService({ request, preview = false, signal }) {
  let rows = samples.map(([id, type, code, name, name_en, parent_id, sort_order, use_yn, system_codes]) => ({
    id, type, code, name, name_en, parent_id, sort_order, use_yn, system_codes,
    valid_from: '2026-01-01', valid_to: id === 90 ? '2025-12-31' : null, remark: '', version: 1, draft: false,
    change_reason: '초기 기준 등록',
  }))
  let nextId = 50
  const histories = []
  const systems = [
    { code: 'WCP', name: '웹 공통 플랫폼' },
    { code: 'ERP', name: '전사 자원관리' },
    { code: 'SCM', name: '공급망 관리' },
  ]
  // structuredClone은 미리보기의 중첩 데이터와 변경 이력을 원본과 독립된 복사본으로 만든다.
  const clone = (value) => globalThis.structuredClone(value)
  /**
   * @description 식별자에 해당하는 항목을 조회해 반환한다.
   * @사용처 같은 파일의 validateDemo(), detail(), save().
   */
  const get = (id) => {
    const row = rows.find((item) => item.id === Number(id))
    if (!row) throw new Error('기준정보를 찾을 수 없습니다.')
    return row
  }
  /**
   * @description 인사 기준정보에 상위 명칭과 기준일 적용 상태를 결합한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, detail(), save().
   */
  const decorate = (row, date) => ({
    ...clone(row),
    parent_name: rows.find((item) => item.id === row.parent_id)?.name || null,
    apply_status: positionStatus(row, date),
  })
  /**
   * @description 미리보기 기준정보의 변경 전후 값과 사유를 이력에 추가한다.
   * @사용처 같은 파일의 save(), remove(), 이벤트·목록 콜백.
   */
  const record = (before, after, action, reason) => histories.unshift({
    id: histories.length + 1, targetId: (after || before).id, action, change_reason: reason,
    before: clone(before), after: clone(after), changed_at: new Date().toISOString(), changed_by: '미리보기',
  })
  /**
   * @description 미리보기 기준정보 저장 전에 입력값과 상태 조건을 검증한다.
   * @사용처 같은 파일의 save().
   */
  const validateDemo = (input, id) => {
    if (rows.some((row) => row.id !== id && row.type === input.type &&
        (row.code === input.code || row.name === input.name))) throw new Error('같은 구분에 이미 등록된 코드 또는 명칭입니다.')
    if (!input.system_codes.every((code) => systems.some((system) => system.code === code))) {
      throw new Error('적용시스템을 확인해 주세요.')
    }
    // [주의] 상위 기준을 따라가며 기존 항목을 다시 만나면 순환 관계이므로 저장하지 않는다.
    const seen = new Set([id])
    let parentId = input.parent_id
    while (parentId !== null && parentId !== undefined) {
      if (seen.has(parentId)) throw new Error('상위 기준에 순환 관계를 만들 수 없습니다.')
      seen.add(parentId)
      const parent = get(parentId)
      if (parent.type !== input.type || parent.draft) throw new Error('같은 구분의 저장된 상위 기준을 선택해 주세요.')
      parentId = parent.parent_id
    }
  }
  /**
   * @description 인사 기준정보 API 접두사와 화면 취소 신호를 공통 요청에 적용한다.
   * @사용처 같은 파일의 systems(), list(), detail().
   */
  const api = async (path, options = {}) => unwrap(await request(`${API}${path}`, {
    signal, useResponseMessage: true, ...options,
  }))
  const service = {
    /**
     * @description 인사 기준정보에 적용할 시스템 목록을 조회하고 응답을 검사한다.
     * @사용처 createPositionService() 내부 service.systems 호출부.
     */
    async systems() {
      const result = preview ? clone(systems) : await api('/systems')
      if (!Array.isArray(result)) throw new Error('적용시스템 응답 형식이 올바르지 않습니다.')
      return result
    },
    /**
     * @description 검색 조건에 맞는 목록을 조회해 반환한다.
     * @사용처 createPositionService() 내부 service.list 호출부.
     */
    async list(filters = {}) {
      if (!preview) return pageResult(await api(`?${queryString(filters)}`))
      const date = filters.base_date || positionToday()
      let filtered = rows.filter((row) =>
        (!filters.type || row.type === filters.type) &&
        ((!filters.code && !filters.name) ||
          (filters.code && (row.code.includes(filters.code) || displayPreviewCode(row).includes(filters.code))) ||
          (filters.name && row.name.includes(filters.name))) &&
        (!filters.use_yn || row.use_yn === filters.use_yn) &&
        (!filters.system_code || row.system_codes.includes(filters.system_code)) &&
        (!filters.apply_status || positionStatus(row, date) === filters.apply_status))
      filtered = [...filtered].sort((a, b) => {
        if (filters.sort === 'POS_CODE') return a.code.localeCompare(b.code)
        if (filters.sort === 'POS_NM') return a.name.localeCompare(b.name, 'ko')
        if (filters.sort === 'UPDATED_AT') return b.version - a.version || b.id - a.id
        return a.type.localeCompare(b.type) || a.sort_order - b.sort_order || a.code.localeCompare(b.code)
      })
      const size = Number(filters.size || 10), page = Number(filters.page || 1)
      return { content: filtered.slice((page - 1) * size, page * size).map((row) => decorate(row, date)),
        totalCount: filtered.length, totalPages: Math.ceil(filtered.length / size), size, page }
    },
    /**
     * @description 선택 기준정보 유형의 모든 페이지를 조회해 하나의 목록으로 합친다.
     * @사용처 createPositionService() 내부 service.all 호출부.
     */
    async all(type) {
      const result = []
      let page = 1, totalPages
      do {
        const data = await service.list({ type, page, size: 100 })
        result.push(...data.content)
        totalPages = data.totalPages
        page++
      } while (page <= totalPages)
      return result
    },
    /**
     * @description 선택 항목의 상세 정보를 운영 API 또는 미리보기 상태에서 읽는다.
     * @사용처 createPositionService() 내부 service.detail 호출부.
     */
    async detail(id) {
      return preview ? decorate(get(id)) : api(`/${id}`)
    },
    /**
     * @description 신규·기존 항목의 입력값을 저장하고 결과를 반환한다.
     * @사용처 createPositionService() 내부 service.save 호출부.
     */
    async save(id, input) {
      validatePosition(input)
      if (!preview) {
        const update = { ...input }
        delete update.type
        return api(id === null ? '' : `/${id}`, { method: id === null ? 'POST' : 'PUT', body: id === null ? input : update })
      }
      validateDemo(input, id)
      const before = id === null ? null : clone(get(id))
      if (before && before.version !== input.version) throw new Error('다른 사용자가 변경한 데이터입니다. 다시 조회해 주세요.')
      const saved = { ...clone(input), id: id ?? nextId++, version: (before?.version || 0) + 1 }
      if (saved.draft) saved.use_yn = 'N'
      rows = before ? rows.map((row) => row.id === id ? saved : row) : [...rows, saved]
      record(before, saved, saved.draft ? 'DRAFT' : before ? 'UPDATE' : 'CREATE', input.change_reason)
      return decorate(saved)
    },
    /**
     * @description 선택한 항목의 삭제를 처리한다.
     * @사용처 createPositionService() 내부 service.remove 호출부.
     */
    async remove(row, reason) {
      if (!preview) return api(`/${row.id}`, { method: 'DELETE', body: { version: row.version, change_reason: reason } })
      const before = clone(get(row.id))
      if (before.version !== row.version) throw new Error('다른 사용자가 변경한 데이터입니다.')
      if (rows.some((item) => item.parent_id === row.id)) throw new Error('하위 기준이 있어 삭제할 수 없습니다.')
      rows = rows.filter((item) => item.id !== row.id)
      record(before, null, 'DELETE', reason)
    },
    /**
     * @description 선택한 기준정보들의 사용 여부를 변경 사유와 함께 저장한다.
     * @사용처 createPositionService() 내부 service.useStatus 호출부.
     */
    async useStatus(ids, use_yn, change_reason) {
      if (!ids.length || new Set(ids).size !== ids.length) throw new Error('변경할 기준을 선택해 주세요.')
      if (!preview) return api('/use-status', { method: 'PATCH', body: { ids, use_yn, change_reason } })
      const targets = ids.map(get)
      if (targets.some((row) => row.draft && use_yn === 'Y')) throw new Error('임시저장 기준은 저장 후 사용으로 전환해 주세요.')
      targets.forEach((row) => {
        const before = clone(row)
        row.use_yn = use_yn
        row.version++
        record(before, row, 'USE', change_reason)
      })
    },
    /**
     * @description 선택 유형의 기준정보 표시 순서를 저장한다.
     * @사용처 createPositionService() 내부 service.sort 호출부.
     */
    async sort(type, items) {
      if (!preview) return api('/sort-order', { method: 'PUT', body: { type, items } })
      if (new Set(items.map((item) => item.id)).size !== items.length ||
          items.some((item) => get(item.id).version !== item.version || get(item.id).type !== type ||
          !Number.isInteger(item.sort_order) || item.sort_order < 0)) {
        throw new Error('정렬 대상 또는 버전을 확인해 주세요.')
      }
      items.forEach((item) => {
        const row = get(item.id), before = clone(row)
        row.sort_order = item.sort_order
        row.version++
        record(before, row, 'ORDER', '정렬순서 일괄 변경')
      })
    },
    /**
     * @description 선택 기준정보의 변경 이력을 검색·페이지 조건에 맞춰 조회한다.
     * @사용처 createPositionService() 내부 service.history 호출부.
     */
    async history(id, filters = {}) {
      if (!preview) return pageResult(await api(`/${id}/histories?${queryString(filters)}`))
      const data = histories.filter((row) => row.targetId === id &&
        (!filters.from_date || row.changed_at.slice(0, 10) >= filters.from_date) &&
        (!filters.to_date || row.changed_at.slice(0, 10) <= filters.to_date))
      const page = Number(filters.page || 1), size = Number(filters.size || 10)
      return { content: clone(data.slice((page - 1) * size, page * size)),
        totalCount: data.length, totalPages: Math.ceil(data.length / size), page, size }
    },
    /**
     * @description 조회 조건에 맞는 다운로드 데이터를 요청하거나 미리보기 파일을 만든다.
     * @사용처 createPositionService() 내부 service.export 호출부.
     */
    async export(filters) {
      if (!preview) return { blob: await request(`${API}/export?${queryString(filters)}`, {
        signal, responseType: 'blob', expectedContentType: 'spreadsheetml.sheet', useResponseMessage: true,
      }), filename: 'position-standards.xlsx' }
      // 미리보기 CSV는 실제 Excel 파일로 가장하지 않으며 수식 문자를 무력화한다.
      const data = (await service.list({ ...filters, page: 1, size: rows.length || 1 })).content
      const csv = [['구분', '코드', '명칭', '영문명', '상위 기준', '순서', '사용여부', '적용시작일', '적용종료일', '적용시스템'],
        ...data.map((row) => [POSITION_TYPES.find((type) => type.value === row.type)?.label, row.code, row.name,
          row.name_en, row.parent_name, row.sort_order, row.use_yn, row.valid_from, row.valid_to, row.system_codes.join(', ')])]
      return { blob: toCsvBlob(csv[0], csv.slice(1)),
        filename: 'position-standards-preview.csv' }
    },
  }
  return service
}

/*
 * [코드 리뷰]
 * - 기능: 직급·직책 등 인사 기준정보의 적용 기간·상태 계산, 입력 검증, 저장·조회·내려받기 요청을 담당한다.
 * - 데이터 흐름: pos-mgt.js → validatePosition(검증) → createPositionService → request(hr/position...) → 행 변환.
 * - 개선점: 적용 상태(예정·적용중·종료)는 서버 값과 날짜 기준이 같아야 한다. 기준일은 서울 시간(positionToday)을 쓴다.
 * [초보자 핵심 개념]
 * 1) 유효기간 모델: 시작일·종료일 사이면 "적용중"으로 본다. 비어 있으면 과거·미래로 간주한다.
 * 2) 순수 함수: 같은 입력이면 같은 결과를 내는 함수(validatePosition 등)는 테스트하기 쉽다.
 */
