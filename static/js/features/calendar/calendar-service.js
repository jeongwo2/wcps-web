/**
 * @fileName calendar-service.js
 * @description 공휴일 검색·등록·수정·삭제 요청과 미리보기 데이터를 제공한다.
 * @see pages/cim/cal-mgt.js
 * @중요기능 연도·구분·이름 검색, API 페이징 통합, 저장 요청 변환
 * @dependencies ../admin/preview-store.js
 * @연계API master/business-calendars
 */
import { createPreviewStore } from '../admin/preview-store.js'
import { createUnwrapper } from '../../common/api-response.js'

export const HOLIDAY_TYPES = Object.freeze([
  { value: 'LEGAL_HOLIDAY', label: '법정' },
  { value: 'TEMPORARY_HOLIDAY', label: '임시' },
])
export const LEGACY_HOLIDAY = 'HOLIDAY'
export const HOLIDAY_CODES = Object.freeze([...HOLIDAY_TYPES.map((type) => type.value), LEGACY_HOLIDAY])

const CALENDAR_PATH = 'master/business-calendars'
const FETCH_SIZE = 100
const SEED = [
  { id: 1, calType: 'LEGAL_HOLIDAY', name: '성탄절', startDate: '2026-12-25', endDate: '2026-12-25', repeatYn: 'Y', remark: '' },
  { id: 2, calType: 'TEMPORARY_HOLIDAY', name: '임시공휴일', startDate: '2026-08-17', endDate: '2026-08-17', repeatYn: 'N', remark: '' },
  { id: 3, calType: LEGACY_HOLIDAY, name: '기존 공휴일', startDate: '2026-01-01', endDate: '2026-01-01', repeatYn: 'Y', remark: '' },
]

/**
 * @description 공휴일 목록의 날짜와 식별자를 비교해 표시 순서를 정한다.
 * @사용처 같은 파일의 list()에서 참조.
 */
function sortCalendars(left, right) {
  return right.startDate.localeCompare(left.startDate) || Number(right.id) - Number(left.id)
}

/**
 * @description 서버 응답의 필드와 표시값을 화면 목록 행 형식으로 변환한다.
 * @사용처 같은 파일의 listCategory()에서 참조.
 */
function rowOf(row) {
  return {
    id: row.calId,
    calType: row.calTypeCode,
    name: row.calNm,
    startDate: row.startDate,
    endDate: row.endDate,
    repeatYn: row.repeatYn,
    remark: row.remark || '',
    version: row.updatedAt,
  }
}

/**
 * @description 화면 편집값을 서버 등록·수정 요청 본문으로 변환한다.
 * @사용처 같은 파일의 save().
 */
function bodyOf(input) {
  return {
    calTypeCode: input.calType,
    calNm: input.name,
    startDate: input.startDate,
    endDate: input.endDate,
    repeatYn: input.repeatYn,
    remark: input.remark || null,
  }
}

/**
 * @description 서버 응답의 성공 여부를 확인하고 업무 데이터 부분을 반환한다.
 * @사용처 같은 파일의 listCategory(), save(), remove().
 */
const unwrap = createUnwrapper('공휴일 요청을 처리하지 못했습니다.', { strict: true })

/**
 * @description 현재 검색 조건에 해당 항목이 포함되는지 판정한다.
 * @사용처 같은 파일의 이벤트·목록 콜백.
 */
function matchesFilters(row, filters) {
  const search = String(filters.name || '').trim().toLocaleLowerCase()
  if (filters.calType && row.calType !== filters.calType) return false
  if (search && !row.name.toLocaleLowerCase().includes(search)) return false
  if (filters.year) {
    const from = `${filters.year}-01-01`
    const to = `${Number(filters.year) + 1}-01-01`
    if (!(row.startDate < to && row.endDate >= from)) return false
  }
  return true
}

/**
 * @name createCalendarStore
 * @param {Object} context - 공통 요청 함수·화면 취소 신호·미리보기 여부
 * @returns {Object} list/save/remove 저장소
 */
export function createCalendarStore({ request, signal, preview }) {
  const previewStore = preview ? createPreviewStore('CIM_CAL_MGT', SEED) : null
  let systemId

  async function saveBatch({ creates, updates, deletes, reason }) {
    if (preview) {
      for (const row of deletes) await previewStore.remove(row.id)
      for (const row of updates) await previewStore.save(row.id, row)
      for (const row of creates) await previewStore.save(null, row)
      return
    }
    if (!systemId) {
      const systems = unwrap(await request('system/applications', { signal }))
      systemId = systems.find((row) => row.sysCode === 'WCP')?.sysId
      if (!systemId) throw new Error('WCPS 포털 시스템을 찾을 수 없습니다.')
    }
    const fields = (row) => ({
      holiday_nm: row.name, holiday_type_code: ({ LEGAL_HOLIDAY: 'LEGAL', TEMPORARY_HOLIDAY: 'TEMP', HOLIDAY: 'COMPANY' })[row.calType] || row.calType,
      work_yn: row.calType === 'WORKDAY' ? 'Y' : 'N', remark: row.remark || null,
    })
    unwrap(await request('com/holidays/batch', {
      method: 'POST', signal, useResponseMessage: true, body: {
        sys_id: systemId, reason,
        creates: creates.map((row) => ({ ...fields(row), holiday_date: row.startDate })),
        updates: updates.map((row) => ({ ...fields(row), holiday_id: Number(row.id), version: row.version })),
        deletes: deletes.map((row) => ({ holiday_id: Number(row.id), version: row.version })),
      },
    }))
  }

  /**
   * @description 공휴일 유형별 목록을 페이지 끝까지 조회해 하나의 결과로 합친다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  async function listCategory(calType, filters) {
    let page = 1
    let totalPages = 1
    const content = []
    let totalCount = 0
    do {
      const query = new URLSearchParams({ calTypeCode: calType, page: String(page), size: String(FETCH_SIZE) })
      if (filters.name) query.set('name', filters.name)
      if (filters.year) query.set('year', String(filters.year))
      const data = unwrap(await request(`${CALENDAR_PATH}?${query}`, { signal }))
      if (!Array.isArray(data?.content) || !Number.isInteger(data.totalPages) || !Number.isInteger(data.totalCount)) {
        throw new Error('공휴일 목록 응답 형식이 올바르지 않습니다.')
      }
      content.push(...data.content.map(rowOf))
      totalCount = data.totalCount
      totalPages = data.totalPages
      page += 1
    } while (page <= totalPages)
    return { content, totalCount }
  }

  return {
    saveBatch,
    /**
     * @description 검색 조건에 맞는 목록을 조회해 반환한다.
     * @사용처 pages/cim/cal-mgt-screen.js의 load() → 반환 객체의 list().
     */
    async list(filters = {}) {
      if (preview) {
        const rows = await previewStore.list()
        const content = rows.filter((row) => matchesFilters(row, filters)).sort(sortCalendars)
        return { content, totalCount: content.length }
      }
      if (typeof request !== 'function') throw new TypeError('공통 요청 함수가 필요합니다.')
      const categories = filters.calType ? [filters.calType] : HOLIDAY_CODES
      const results = await Promise.all(categories.map((calType) => listCategory(calType, filters)))
      const content = results.flatMap((result) => result.content).sort(sortCalendars)
      return { content, totalCount: results.reduce((sum, result) => sum + result.totalCount, 0) }
    },
    /**
     * @description 신규·기존 항목의 입력값을 저장하고 결과를 반환한다.
     * @사용처 pages/cim/cal-mgt-screen.js의 saveChanges() → 반환 객체의 save().
     */
    async save(id, input) {
      if (preview) return previewStore.save(id, input)
      const response = await request(id
        ? `${CALENDAR_PATH}/${encodeURIComponent(id)}`
        : CALENDAR_PATH, {
        method: id ? 'PUT' : 'POST',
        body: bodyOf(input),
        signal,
        useResponseMessage: true,
      })
      unwrap(response)
    },
    /**
     * @description 선택한 항목의 삭제를 처리한다.
     * @사용처 pages/cim/cal-mgt-screen.js의 saveChanges() → 반환 객체의 remove().
     */
    async remove(id) {
      if (preview) return previewStore.remove(id)
      const response = await request(`${CALENDAR_PATH}/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        signal,
        useResponseMessage: true,
      })
      unwrap(response)
    },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 공휴일·기념일 등 업무 달력의 검색·등록·수정·삭제를 API(master/business-calendars)와 미리보기 데이터로 처리한다.
 * - 데이터 흐름: 화면 → createCalendarStore → (preview 면 메모리 데이터, 아니면 request) → 화면용 행으로 변환.
 * - 개선점: 구 코드 HOLIDAY 도 허용 목록(LEGACY_HOLIDAY)에 둔다. 데이터 이전이 끝나면 제거한다. (TODO:[개선안])
 * [초보자 핵심 개념]
 * 1) 미리보기 모드: 서버 없이 화면을 확인하려고 같은 인터페이스로 가짜 데이터를 돌려주는 방식.
 * 2) encodeURIComponent: 경로·쿼리에 들어가는 값의 특수문자를 안전하게 바꿔 주소 조작을 막는다.
 */
