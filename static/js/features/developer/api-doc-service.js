/**
 * @fileName api-doc-service.js
 * @description API 명세(DVP_API_DOC)의 조회 API, 주소 상태, 호출 예시 문자열.
 * @see pages/dvp/api-doc-screen.js
 * @중요기능 목록·상세·드리프트 요약·오류코드 사전·Swagger 정보, 미리보기 대체 조회
 * @dependencies ../../common/api-response.js
 * @연계API GET dev/catalog/apis[/modules|/{apiId}|/unmapped], dev/catalog/error-codes, dev/catalog/swagger, dev/env
 * @history 2026.12.28 신규 작성 (설계서 DVP_API_DOC 반영)
 */
import { createApiCall } from '../../common/api-response.js'

export const API_PAGE_SIZES = Object.freeze([20, 50, 100])
export const API_TABS = Object.freeze(['req', 'res', 'err', 'perm'])
export const METHODS = Object.freeze(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'])
export const MAP_STATES = Object.freeze({ MAPPED: 'OK 정상', UNMAPPED: '! 권한 미매핑', NOT_IMPL: '! 구현 없음', DISABLED: '중지' })
export const SPEC_STATES = Object.freeze({ AUTO: '자동 생성', NO_SPEC: '! 명세 없음' })
const DEFAULT_SIZE = 50
const text = (query, name, max) => (query.get(name) || '').slice(0, max)

/** 주소 쿼리를 화면 상태로 바꾼다. 허용 범위를 벗어난 값은 기본값을 쓴다. */
export function readApiState(search) {
  const query = new URLSearchParams(search)
  const page = Number(query.get('page'))
  const size = Number(query.get('size'))
  return {
    q: text(query, 'q', 100),
    module: text(query, 'module', 20),
    method: METHODS.includes(query.get('method')) ? query.get('method') : '',
    spec: Object.hasOwn(SPEC_STATES, query.get('spec') ?? '') ? query.get('spec') : '',
    map: Object.hasOwn(MAP_STATES, query.get('map') ?? '') ? query.get('map') : '',
    api: text(query, 'api', 270),
    tab: API_TABS.includes(query.get('tab')) ? query.get('tab') : API_TABS[0],
    page: Number.isInteger(page) && page > 0 ? page : 1,
    size: API_PAGE_SIZES.includes(size) ? size : DEFAULT_SIZE,
  }
}

/** 화면 상태를 주소 쿼리로 바꾼다. 기본값은 생략한다. */
export function writeApiState(state) {
  const query = new URLSearchParams()
  for (const name of ['q', 'module', 'method', 'spec', 'map', 'api']) if (state[name]) query.set(name, state[name])
  if (state.tab !== API_TABS[0]) query.set('tab', state.tab)
  if (state.page > 1) query.set('page', String(state.page))
  if (state.size !== DEFAULT_SIZE) query.set('size', String(state.size))
  const value = query.toString()
  return value ? `?${value}` : ''
}

/** 행을 구분하는 키. 권한표에 없는 API 는 번호가 없어 메서드와 경로를 쓴다. */
export const apiKey = (route) => (route.api_id ? String(route.api_id) : `${route.http_method} ${route.api_path}`)

/**
 * @name callExample
 * @description 복사용 호출 예시. 토큰·쿠키 값·운영 주소는 넣지 않는다.
 * @param {string} kind - 'curl' | 'request'
 * @param {Object} route - http_method, api_path
 * @param {string} baseUrl - 지금 보고 있는 환경의 출처 + context path
 */
export function callExample(kind, route, baseUrl) {
  const method = route.http_method
  const body = ['POST', 'PUT', 'PATCH'].includes(method)
  if (kind === 'request') {
    const path = route.api_path.replace(/^\/api\//, '')
    const options = method === 'GET' ? '' : `, { method: '${method}'${body ? ', body' : ''} }`
    return `await context.request('${path}'${options})`
  }
  return [
    `curl -X ${method} "${baseUrl}${route.api_path}"`,
    ...(body ? ['-H "Content-Type: application/json"'] : []),
    '-b "<로그인 쿠키>"',
    ...(method === 'GET' ? [] : ['-H "<CSRF 헤더>: <CSRF 토큰>"']),
    ...(body ? ["-d '{ }'"] : []),
  ].join(' \\\n  ')
}

/** 실서버 조회. 모든 호출은 호출자가 준 signal 로 취소할 수 있다. */
export function createApiDocService({ request }) {
  const call = createApiCall(request, 'API 명세를 불러오지 못했습니다.')
  const page = async (path, signal) => {
    const data = await call(path, { signal })
    if (!Array.isArray(data?.list)) throw new Error('API 명세 목록 응답을 확인할 수 없습니다.')
    return data
  }
  return {
    env: (signal) => call('dev/env', { signal }),
    modules: (signal) => call('dev/catalog/apis/modules', { signal }),
    list(state, signal) {
      const query = new URLSearchParams({ page: String(state.page), size: String(state.size) })
      const filters = { module_code: state.module, http_method: state.method, map_state: state.map, spec_status_code: state.spec, q: state.q.trim() }
      for (const [name, value] of Object.entries(filters)) if (value) query.set(name, value)
      return page(`dev/catalog/apis?${query}`, signal)
    },
    detail(route, signal) {
      return call(route.api_id ? `dev/catalog/apis/${encodeURIComponent(route.api_id)}`
        : `dev/catalog/apis/unmapped?${new URLSearchParams({ http_method: route.http_method, path: route.api_path })}`, { signal })
    },
    errorCodes(keyword, signal) {
      const query = new URLSearchParams({ page: '1', size: '100', ...(keyword ? { q: keyword } : {}) })
      return page(`dev/catalog/error-codes?${query}`, signal)
    },
    swagger: (signal) => call('dev/catalog/swagger', { signal }),
  }
}

/** 서버 없이 화면 흐름을 확인하는 대체 조회. 저장소 참고 목록만 보여 주고 명세 내용은 만들지 않는다. */
export function createPreviewApiDocService(records) {
  const rows = records.filter((row) => METHODS.includes(row.id.split(' ')[0])).map((row, index) => {
    const [method, path] = row.id.split(' ')
    return { api_id: index + 1, http_method: method, api_path: `/api/${path}`, api_nm: row.title, module_code: path.split('/')[0], spec_status_code: 'NO_SPEC', map_state: null }
  })
  return {
    env: async () => ({ env_code: 'PREVIEW', env_nm: '미리보기' }),
    modules: async () => ({ modules: [...new Set(rows.map((row) => row.module_code))].map((code) => ({ module_code: code, api_cnt: rows.filter((row) => row.module_code === code).length })), drift: {} }),
    async list({ q, module, method, page, size }) {
      const keyword = q.trim().toLowerCase()
      const found = rows.filter((row) => (!module || row.module_code === module) && (!method || row.http_method === method) &&
        `${row.api_path} ${row.api_nm}`.toLowerCase().includes(keyword))
      return { list: found.slice((page - 1) * size, page * size), total: found.length }
    },
    detail: async (route) => ({ route: rows.find((row) => row.api_id === route.api_id), prog: null, spec: null, request: { fields: [] }, response: { fields: [] }, openapi: null, suggested_action: null }),
  }
}

/*
 * [코드 리뷰]
 * - 기능: 서버 파라미터 이름(module_code, http_method, map_state, spec_status_code)을 화면 상태와 분리한다.
 * - 데이터 흐름: 주소 쿼리 → readApiState → service → 화면 → writeApiState → 주소.
 * - [주의] 서버에는 같은 경로의 옛 목록(keyword, method)이 있다. 새 화면은 그 이름을 보내지 않는다.
 * [초보자 핵심 개념]
 * 1) 화이트리스트: 주소로 들어온 값은 정해 둔 값만 받는다.
 * 2) CSRF 토큰: 값을 바꾸는 요청에 필요한 1회용 확인값. 예시에는 실제 값을 넣지 않는다.
 */
