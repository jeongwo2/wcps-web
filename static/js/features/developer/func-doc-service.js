/**
 * @fileName func-doc-service.js
 * @description 기능·화면 명세(DVP_FUNC_DOC)의 조회 API와 화면 상태(주소 쿼리) 변환.
 * @see pages/dvp/func-doc-screen.js
 * @중요기능 목록·상세·연관 API/테이블·소스 위치·추적표, 미리보기 대체 조회
 * @dependencies ../../common/api-response.js
 * @연계API GET dev/docs?doc_type=FUNC, dev/docs/{progId}[/apis|/tables|/sources], dev/docs/export, dev/env
 * @history 2026.12.28 신규 작성 (설계서 DVP_FUNC_DOC 반영)
 */
import { createApiCall } from '../../common/api-response.js'

export const PAGE_SIZES = Object.freeze([10, 20, 50, 100])
export const TABS = Object.freeze(['rule', 'api', 'db'])
const DEFAULT_SIZE = 20

/**
 * @name readState
 * @description 주소 쿼리를 화면 상태로 바꾼다. 허용 범위를 벗어난 값은 기본값을 쓴다.
 * @param {string} search - location.search
 * @returns {Object} { q, biz, inactive, screen, tab, page, size }
 */
export function readState(search) {
  const query = new URLSearchParams(search)
  const page = Number(query.get('page'))
  const size = Number(query.get('size'))
  return {
    q: (query.get('q') || '').slice(0, 100),
    biz: (query.get('biz') || '').slice(0, 10),
    inactive: query.get('inactive') === 'Y',
    screen: (query.get('screen') || '').slice(0, 60),
    tab: TABS.includes(query.get('tab')) ? query.get('tab') : TABS[0],
    page: Number.isInteger(page) && page > 0 ? page : 1,
    size: PAGE_SIZES.includes(size) ? size : DEFAULT_SIZE,
  }
}

/** 화면 상태를 주소 쿼리로 바꾼다. 기본값은 생략한다. */
export function writeState(state) {
  const query = new URLSearchParams()
  if (state.q) query.set('q', state.q)
  if (state.biz) query.set('biz', state.biz)
  if (state.inactive) query.set('inactive', 'Y')
  if (state.screen) query.set('screen', state.screen)
  if (state.tab !== TABS[0]) query.set('tab', state.tab)
  if (state.page > 1) query.set('page', String(state.page))
  if (state.size !== DEFAULT_SIZE) query.set('size', String(state.size))
  const text = query.toString()
  return text ? `?${text}` : ''
}

/** 업무 규칙 본문을 줄 단위로 나눈다. HTML 로 해석하지 않으며 제목(#)은 번호를 매기지 않는다. */
export function parseRules(markdown) {
  let number = 0
  return String(markdown || '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => (
    line.startsWith('#')
      ? { heading: true, text: line.replace(/^#+\s*/, '') }
      : { heading: false, number: ++number, text: line.replace(/^([-*]|\d+[.)])\s+/, '') }
  ))
}

/** 조회 조건을 서버 요청 쿼리로 바꾼다. */
function conditions({ q, biz, inactive }) {
  return {
    doc_type: 'FUNC', ...(q.trim() ? { q: q.trim() } : {}), ...(biz ? { biz_mod: biz } : {}),
    include_inactive: inactive ? 'Y' : 'N',
  }
}

/**
 * @name createFuncDocService
 * @description 실서버 조회. 모든 호출은 호출자가 준 signal 로 취소할 수 있다.
 * @param {Object} options - 공통 request 함수
 */
export function createFuncDocService({ request }) {
  const call = createApiCall(request, '기능 명세를 불러오지 못했습니다.')
  return {
    env: (signal) => call('dev/env', { signal }),
    async list(state, signal) {
      const query = new URLSearchParams({ ...conditions(state), page: String(state.page), size: String(state.size) })
      const data = await call(`dev/docs?${query}`, { signal })
      if (!Array.isArray(data?.list)) throw new Error('기능 명세 목록 응답을 확인할 수 없습니다.')
      return data
    },
    detail: (id, signal) => call(`dev/docs/${encodeURIComponent(id)}?doc_type=FUNC`, { signal }),
    apis: async (id, signal) => (await call(`dev/docs/${encodeURIComponent(id)}/apis`, { signal }))?.list ?? [],
    tables: async (id, signal) => (await call(`dev/docs/${encodeURIComponent(id)}/tables`, { signal }))?.list ?? [],
    sources: async (id, signal) => (await call(`dev/docs/${encodeURIComponent(id)}/sources`, { signal }))?.source_paths ?? [],
    exportFile: (state, includeNone, signal) => request(
      `dev/docs/export?${new URLSearchParams({ ...conditions(state), include_none: includeNone ? 'Y' : 'N' })}`,
      { signal, responseType: 'blob', expectedContentType: 'spreadsheetml.sheet' },
    ),
  }
}

/**
 * @name createPreviewFuncDocService
 * @description 서버 없이 화면 흐름을 확인하는 대체 조회. 등록된 화면 정의만 보여 주고 명세 내용은 만들지 않는다.
 * @param {Array} routes - config/menu-routes.js 의 routes
 */
export function createPreviewFuncDocService(routes) {
  const rows = routes.filter((route) => route.group && !route.hidden).map((route, index) => ({
    prog_id: index + 1, screen_id: route.code, screen_nm: route.title, screen_url: route.htmlPath || route.path,
    biz_mod: route.code.split('_')[0], use_yn: 'Y', spec_status_code: 'NONE', updated_at: null,
  }))
  const find = (id) => rows.find((row) => row.prog_id === id)
  return {
    env: async () => ({ env_code: 'PREVIEW', env_nm: '미리보기' }),
    async list({ q, biz, page, size }) {
      const keyword = q.trim().toLowerCase()
      const found = rows.filter((row) => (!biz || row.biz_mod === biz) &&
        `${row.screen_id} ${row.screen_nm} ${row.screen_url}`.toLowerCase().includes(keyword))
      return { list: found.slice((page - 1) * size, page * size), total: found.length }
    },
    detail: async (id) => ({ header: find(id), summary: null, biz_rule_md: null, source_path: `wcps-web${find(id).screen_url}` }),
    apis: async () => [],
    tables: async () => [],
    sources: async (id) => [`wcps-web${find(id).screen_url}`],
  }
}

/*
 * [코드 리뷰]
 * - 기능: 실서버와 미리보기가 같은 함수 모양을 가져 화면 코드는 둘을 구분하지 않는다.
 * - 데이터 흐름: 주소 쿼리 → readState → service.list/detail → 화면 → writeState → 주소.
 * - 개선점: TODO:[개선안] 서버가 요구사항ID·상태 필터·CRUD 를 제공하면 조건과 열을 늘린다.
 * [초보자 핵심 개념]
 * 1) 어댑터: 다른 데이터 원천을 같은 함수 이름으로 감싸 화면의 if 문을 줄인다.
 * 2) AbortSignal: 늦게 도착할 이전 요청을 취소해 화면이 뒤섞이지 않게 한다.
 */
