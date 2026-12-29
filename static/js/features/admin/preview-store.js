/**
 * @fileName preview-store.js
 * @description 관리자 화면의 미리보기 데이터를 키별 메모리 저장소로 관리한다.
 * @see admin-kit.js, matrix-kit.js 및 관리자 화면 설정 파일
 * @중요기능 검색·등록·수정·삭제 흉내, 화면 이동 후에도 유지되는 미리보기 상태, 운영 모드 차단
 * @dependencies ../../config/constants.js
 * @연계API 없음. guardStore로 감싼 경우에만 운영 호출을 안내 오류로 차단한다.
 * @history 2026.11.14 신규 작성
 */
import { SERVICE_UNAVAILABLE_MESSAGE } from '../../config/constants.js'

export const NOT_CONNECTED = SERVICE_UNAVAILABLE_MESSAGE

// 화면을 이동해도 새로고침 전까지 변경 내용이 남도록 키별로 보관한다. (서버 DB 역할)
const registry = new Map()

/**
 * @name sampleDateTime
 * @description 미리보기 이력용 가짜 일시를 만든다. (index 가 클수록 과거)
 * @param {number} index - 0부터 시작하는 순번
 * @returns {string} YYYY-MM-DD HH:mm
 */
export const sampleDateTime = (index) => `2026-11-${String(14 - (index % 10)).padStart(2, '0')} ${String(9 + (index % 9)).padStart(2, '0')}:${String((index * 11) % 60).padStart(2, '0')}`

/**
 * @name defaultMatch
 * @description 검색조건 이름과 같은 컬럼을 비교한다. 빈 값은 무시, 문자열은 포함 검색이다.
 * @param {Object} row - 비교할 행
 * @param {Object} filters - 검색 조건
 * @returns {boolean} 모든 조건을 만족하면 true
 */
function defaultMatch(row, filters) {
  return Object.entries(filters).every(([name, value]) => {
    if (value === '' || value === null || value === undefined) return true
    return String(row[name] ?? '').toLocaleLowerCase().includes(String(value).toLocaleLowerCase())
  })
}

/**
 * @name createPreviewStore
 * @param {string} key - 저장소 식별자(화면 코드)
 * @param {Object[]} seed - 최초 행 데이터
 * @param {Object} [options] - match(row, filters) 사용자 정의 비교, sort(a, b) 정렬
 * @returns {Object} list/get/save/remove/patch 함수
 */
export function createPreviewStore(key, seed, { match = defaultMatch, sort } = {}) {
  if (!registry.has(key)) registry.set(key, { rows: globalThis.structuredClone(seed), nextId: seed.length + 1000 })
  const db = registry.get(key)
  /**
   * @description 지정 식별자에 해당하는 항목을 찾고 없는 항목 요청은 오류로 알린다.
   * @사용처 같은 파일의 get(), save(), patch().
   */
  const find = (id) => {
    const row = db.rows.find((item) => item.id === Number(id))
    if (!row) throw new Error('대상을 찾을 수 없습니다.')
    return row
  }
  return {
    /**
     * @description 검색 조건에 맞는 목록을 조회해 반환한다.
     * @사용처 features/calendar/calendar-service.js의 list(),
     * features/permissions/permission-service.js의 assignedUsers() → 반환 객체의 list().
     */
    async list(filters = {}) {
      const rows = db.rows.filter((row) => match(row, filters))
      return globalThis.structuredClone(sort ? [...rows].sort(sort) : rows)
    },
    /**
     * @description 식별자에 해당하는 항목을 조회해 반환한다.
     * @사용처 features/permissions/role-service.js의 save(), features/permissions/role-service.js의
     * remove() → 반환 객체의 get().
     */
    async get(id) {
      return globalThis.structuredClone(find(id))
    },
    /**
     * @description 신규·기존 항목의 입력값을 저장하고 결과를 반환한다.
     * @사용처 features/calendar/calendar-service.js의 save(),
     * features/permissions/permission-service.js의 saveMembership() → 반환 객체의 save().
     */
    async save(id, input) {
      if (id) {
        Object.assign(find(id), input)
        return Number(id)
      }
      const row = { ...input, id: db.nextId++ }
      db.rows.push(row)
      return row.id
    },
    /**
     * @description 선택 항목의 일부 상태값을 변경한다.
     * @사용처 pages/cim/hist-mgt-screen.js의 run(), pages/csm/brd-mgt-screen.js의 setStatus() → 반환 객체의
     * patch().
     */
    async patch(id, changes) {
      Object.assign(find(id), changes)
    },
    /**
     * @description 선택한 항목의 삭제를 처리한다.
     * @사용처 features/calendar/calendar-service.js의 remove(),
     * features/permissions/permission-service.js의 saveMembership() → 반환 객체의 remove().
     */
    async remove(id) {
      find(id)
      db.rows = db.rows.filter((row) => row.id !== Number(id))
    },
  }
}

/** 운영 로그 조회와 같은 날짜 조건을 미리보기 행에도 적용한다. */
export function createLogPreviewStore(key, seed, dateField) {
  return createPreviewStore(key, seed, { match: (row, filters) => {
    const { fromDate, toDate, ...other } = filters
    const date = String(row[dateField] ?? '').slice(0, 10)
    return (!fromDate || date >= fromDate) && (!toDate || date <= toDate) && defaultMatch(row, other)
  } })
}

/**
 * @name withUnique
 * @description 저장 전에 지정 컬럼(대소문자 무시)의 중복을 검사하는 저장소를 반환한다.
 * @param {Object} store - createPreviewStore 결과
 * @param {string} field - 중복 금지 컬럼
 * @param {string} message - 중복 시 안내 문구
 * @returns {Object} save 만 중복 검사로 감싼 저장소
 */
export function withUnique(store, field, message) {
  return {
    ...store,
    /**
     * @description 신규·기존 항목의 입력값을 저장하고 결과를 반환한다.
     * @사용처 features/permissions/role-service.js의 save() → 반환 객체의 save().
     */
    async save(id, input) {
      const rows = await store.list({})
      const value = String(input[field] ?? '').toUpperCase()
      // [주의] 서버에서도 UNIQUE 제약으로 한 번 더 막아야 동시 등록 경합을 피할 수 있다.
      if (rows.some((row) => row.id !== Number(id) && String(row[field] ?? '').toUpperCase() === value)) throw new Error(message)
      return store.save(id, input)
    },
  }
}

/**
 * @name guardStore
 * @description 미리보기가 아니면 모든 메서드가 연결 안내 오류를 던지도록 바꾼다.
 * @param {Object} store - createPreviewStore 결과
 * @param {boolean} preview - 미리보기 여부
 * @returns {Object} 미리보기면 원본, 아니면 오류를 던지는 동일 모양 객체
 */
export function guardStore(store, preview) {
  if (preview) return store
  // [주의] 운영 API 미연결 상태에서 샘플 데이터를 실제 결과처럼 보여주면 업무 사고로 이어진다.
  return Object.fromEntries(Object.keys(store).map((name) => [name, async () => { throw new Error(NOT_CONNECTED) }]))
}

/*
 * [코드 리뷰]
 * - 기능: 키별 메모리 DB. 흐름: 화면 → store.list/save → registry(Map) → 복사본 반환(원본 보호).
 * - 경계: 운영 저장소는 호출 화면에서 따로 선택한다. 이 저장소는 실제 서버 응답이나 영속 저장을 대신하지 않는다.
 * [초보자 핵심 개념]
 * 1) structuredClone: 객체를 깊은 복사해 화면이 원본 데이터를 실수로 바꾸지 못하게 한다.
 * 2) Map 모듈 변수: 모듈은 한 번만 로드되므로 화면 이동 후에도 값이 유지된다(새로고침 시 초기화).
 */
