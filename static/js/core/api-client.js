/**
 * @fileName api-client.js
 * @description 공통 API 경로, 인증, 요청 취소 및 오류 응답을 처리한다.
 * @see application.js, 각 업무 API 어댑터
 * @중요기능 CSRF·인증 헤더, 요청 제한, 401 처리 및 민감값을 가린 개발 요청 로그
 * @dependencies ../config/constants.js, ../config/env.js, ./api-base.js, ./request-activity.js
 * @연계API 호출자가 전달한 API 상대 경로
 * @history 2026.12.24 요청 진행 수 추적(request-activity) 연결 - 조회 버튼 aria-busy 지원
 * @history 2026.11.15 개발 요청 로그에 민감값 마스킹 추가
 * @history 2026.11.14 공통 통신 주석 정리
 */
import { REQUEST_TIMEOUT_MS } from '../config/constants.js'
import { env } from '../config/env.js'
import { createApiBase } from './api-base.js'
import { beginRequest, endRequest } from './request-activity.js'

const REDACTED_LOG_VALUE = '[REDACTED]'
const OMITTED_LOG_VALUE = '[OMITTED]'
const SAFE_LOG_PARAMETERS = new Set([
  'page',
  'size',
  'pagesize',
  'offset',
  'limit',
  'sort',
  'sortby',
  'sortorder',
  'direction',
  'period',
  'year',
  'month',
  'fromdate',
  'todate',
  'startdate',
  'enddate',
  'useyn',
  'displayyn',
  'enabled',
  'active',
  'status',
  'statuscode',
  'accountstatuscode',
  'lockstatuscode',
  'applystatus',
  'type',
  'menutype',
  'groupcode',
  'systemcode',
  'deptcode',
  'departmentcode',
  'rolecode',
  'menucode',
  'format',
  'includeinactive',
  'version',
  'draw',
])
const SENSITIVE_LOG_PARAMETER = new RegExp(
  [
    'password|passwd|token|secret|authorization|cookie|csrf|credential',
    'user|login|name|email|phone|mobile|address|rrn|resident|reason',
    'keyword|search|query|title|content|file|memo|comment|birth|personal|message',
  ].join('|'),
  'i',
)
const RESOURCE_COLLECTIONS = new Set([
  'users',
  'departments',
  'roles',
  'menus',
  'user-groups',
  'systems',
  'positions',
  'applications',
  'files',
  'notices',
  'boards',
  'documents',
  'notifications',
  'approvals',
  'comments',
  'members',
  'auth-groups',
  'permissions',
  'programs',
  'groups',
])
const STATIC_RESOURCE_ACTIONS = new Set([
  'options',
  'export',
  'unlock',
  'reorder',
  'login-id-availability',
  'menu-permissions',
  'status',
])

/**
 * @description 로그 필드 이름의 구분자와 대소문자를 통일해 민감값 판정을 일관되게 한다.
 * @사용처 같은 파일의 sanitizeLogValue().
 */
function normalizeLogParameter(key) {
  return key.replaceAll(/[_-]/g, '').toLowerCase()
}

/**
 * @description 요청 로그에 남길 값을 검사해 민감 필드와 과도한 상세 내용을 가린다.
 * @사용처 같은 파일의 이벤트·목록 콜백.
 */
function sanitizeLogValue(key, value, depth = 0) {
  const normalizedKey = normalizeLogParameter(key)
  if (SENSITIVE_LOG_PARAMETER.test(normalizedKey)) return REDACTED_LOG_VALUE
  if (depth > 4) return OMITTED_LOG_VALUE
  if (Array.isArray(value)) {
    if (!SAFE_LOG_PARAMETERS.has(normalizedKey)) return REDACTED_LOG_VALUE
    return value.slice(0, 20).map((item) => sanitizeLogValue(key, item, depth + 1))
  }
  if (value && typeof value === 'object') {
    if (Object.getPrototypeOf(value) !== Object.prototype) return OMITTED_LOG_VALUE
    return Object.fromEntries(
      Object.entries(value).map(([childKey, childValue]) => [
        childKey,
        sanitizeLogValue(childKey, childValue, depth + 1),
      ]),
    )
  }
  if (!SAFE_LOG_PARAMETERS.has(normalizedKey)) return REDACTED_LOG_VALUE
  if (typeof value === 'string') return value.slice(0, 80)
  if (typeof value === 'number' || typeof value === 'boolean' || value === null) return value
  return OMITTED_LOG_VALUE
}

/**
 * @description 요청 파라미터를 순회해 로그에 노출할 수 있는 항목으로 변환한다.
 * @사용처 같은 파일의 sanitizeLogBody(), logApiRequest().
 */
function sanitizeLogEntries(entries) {
  const values = {}
  for (const [key, value] of entries) {
    if (Object.prototype.hasOwnProperty.call(values, key)) {
      values[key] = Array.isArray(values[key]) ? [...values[key], value] : [values[key], value]
    } else {
      values[key] = value
    }
  }
  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => [key, sanitizeLogValue(key, value)]),
  )
}

/**
 * @description 로그용 요청 경로에서 식별자 등 민감한 경로 값을 가린다.
 * @사용처 같은 파일의 logApiRequest().
 */
function sanitizeLogPath(pathname) {
  const segments = pathname.split('/')
  segments.forEach((segment, index) => {
    const next = segments[index + 1]
    if (
      RESOURCE_COLLECTIONS.has(segment.toLowerCase()) &&
      next &&
      !STATIC_RESOURCE_ACTIONS.has(next.toLowerCase())
    ) {
      segments[index + 1] = ':id'
    }
  })
  return segments.join('/')
}

/**
 * @description 요청 본문에서 로그에 남길 수 없는 내용을 가려 로그용 값으로 만든다.
 * @사용처 같은 파일의 logApiRequest().
 */
function sanitizeLogBody(body) {
  if (body === undefined || body === null) return undefined
  if (body instanceof URLSearchParams) return sanitizeLogEntries(body.entries())
  if (body instanceof FormData) {
    return Object.fromEntries(
      [...new Set([...body.keys()])].map((key) => [key, REDACTED_LOG_VALUE]),
    )
  }
  if (Array.isArray(body) || Object.getPrototypeOf(body) !== Object.prototype) {
    return OMITTED_LOG_VALUE
  }
  return Object.fromEntries(
    Object.entries(body).map(([key, value]) => [key, sanitizeLogValue(key, value)]),
  )
}

/**
 * @description 개발 로그가 허용된 경우 민감값을 가린 요청 정보를 기록한다.
 * @사용처 같은 파일의 request().
 */
function logApiRequest(method, url, body, debug) {
  // [경고] 개발자 도구 로그에도 개인정보·인증정보가 남지 않도록 안전한 값만 공개한다.
  if (!debug) return
  const parsedUrl = new URL(url, 'http://localhost')
  const query = sanitizeLogEntries(parsedUrl.searchParams.entries())
  const parameters = {}
  if (Object.keys(query).length) parameters.query = query
  const sanitizedBody = sanitizeLogBody(body)
  if (sanitizedBody !== undefined) parameters.body = sanitizedBody
  console.info('[WCPS API 요청]', {
    method,
    path: sanitizeLogPath(parsedUrl.pathname),
    parameters,
  })
}

/** 공통 HTTP 오류의 코드와 상태를 화면에서 구분할 수 있도록 유지한다. */
export class HttpError extends Error {
  /**
   * @description HTTP 오류의 코드·메시지·상태값과 필드별 검증 오류를 예외 객체에 보관한다.
   * @param {Array<{field: string, message: string}>} [fieldErrors] - 서버 검증 실패 항목(입력값 원문 없음)
   * @사용처 같은 파일의 모듈 초기화에서 참조.
   */
  constructor(code, message, status = 0, fieldErrors = []) {
    super(message)
    this.name = 'HttpError'
    this.code = code
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

/**
 * @name describeFieldErrors
 * @description 서버 검증 오류를 "분류: 허용되지 않는 값입니다." 형태의 한 줄 문구로 만든다. 일반 오류 문구("입력값을 확인해 주세요.")만으로는
 *              어느 항목이 왜 틀렸는지 알 수 없어 화면이 이 문구를 덧붙여 보여 준다.
 * @param {*} error - 요청에서 받은 예외(HttpError 가 아니면 빈 문자열)
 * @param {Object<string, string>} [labels] - 필드명 → 화면 표시 이름. 없으면 필드명을 그대로 쓰지 않고 '입력값'으로 표시한다.
 * @returns {string} 오류 문구. 필드 오류가 없으면 ''
 */
export function describeFieldErrors(error, labels = {}) {
  if (!(error instanceof HttpError) || !error.fieldErrors?.length) return ''
  return error.fieldErrors
    .map(({ field, message }) => `${labels[field] ?? '입력값'}: ${message}`)
    .filter((text, index, list) => list.indexOf(text) === index)
    .join(' / ')
}

/**
 * @name readCsrfToken
 * @description 서버가 발급한 CSRF 쿠키를 헤더에 사용할 수 있게 디코딩한다.
 * @returns {string|null} 토큰이 없으면 null
 * @throws {HttpError} 쿠키가 잘못 인코딩된 경우
 */
export function readCsrfToken() {
  const cookie = document.cookie.split('; ').find((part) => part.startsWith('XSRF-TOKEN='))
  if (!cookie) return null
  try {
    return decodeURIComponent(cookie.slice('XSRF-TOKEN='.length))
  } catch {
    throw new HttpError(
      'INVALID_CSRF',
      '보안 토큰을 읽을 수 없습니다. 새로고침 후 다시 시도해 주세요.',
    )
  }
}

/**
 * @name createHttpClient
 * @description 공통 인증·오류 정책을 적용하는 API 요청 함수를 만든다.
 * @param {Object} options - 기본 경로, 인증·취소 및 요청 설정
 * @returns {Function} 상대 경로와 요청 옵션을 받아 응답을 반환하는 비동기 함수
 * @주의 동일 요청의 중복 저장 방지는 호출 화면·Service가 관리한다. 이 모듈은 요청별 취소·시간 제한을 적용한다.
 */
export function createHttpClient({
  basePath,
  enabled = true,
  debug = env.debug,
  fetchImpl = (...args) => fetch(...args),
  getToken = () => null,
  getCsrfToken = readCsrfToken,
  onUnauthorized = () => {},
  timeout = REQUEST_TIMEOUT_MS,
}) {
  const apiPath = createApiBase(basePath)
  // Access 토큰이 만료돼 401 이 여러 요청에서 동시에 나도 재발급은 한 번만 보낸다(Refresh Token 회전 중복 방지).
  let refreshing = null
  async function prepareCsrf(signal) {
    let csrf = getCsrfToken()
    if (csrf) return csrf
    const response = await fetchImpl(apiPath('auth/csrf'), {
      method: 'GET',
      headers: new Headers({ Accept: 'application/json' }),
      credentials: 'same-origin',
      redirect: 'error',
      signal,
    })
    if (!response.ok || !(csrf = getCsrfToken())) {
      throw new HttpError('CSRF_SETUP_FAILED', '보안 토큰을 준비할 수 없습니다. 새로고침 후 다시 시도해 주세요.')
    }
    return csrf
  }
  /**
   * @description Refresh 쿠키로 Access 토큰을 재발급한다. 성공하면 true, 실패(만료·위조)하면 false.
   * @사용처 같은 파일의 request() 401 처리.
   */
  function refreshAccess() {
    if (!refreshing) {
      refreshing = (async () => {
        try {
          const headers = new Headers({ Accept: 'application/json' })
          const csrf = getCsrfToken()
          if (csrf) headers.set('X-XSRF-TOKEN', csrf)
          const response = await fetchImpl(apiPath('auth/refresh'), {
            method: 'POST',
            headers,
            credentials: 'same-origin',
            redirect: 'error',
          })
          return response.ok
        } catch {
          return false
        } finally {
          refreshing = null
        }
      })()
    }
    return refreshing
  }
  return /** @description 공통 HTTP 요청에 경로·옵션을 전달하고 응답 또는 요청 실패를 호출부에 돌려준다. @사용처 createHttpClient() 내부의 지역 함수. */ async function request(path, options = {}) {
    if (!enabled) throw new HttpError('PREVIEW_MODE', '미리보기에서는 API를 호출할 수 없습니다.')
    const url = apiPath(path)
    const {
      signal,
      timeoutMs = timeout,
      useResponseMessage = false,
      skipUnauthorizedHandler = false,
      retriedAfterRefresh = false,
      responseType = 'json',
      expectedContentType,
      ...init
    } = options
    if (!['json', 'blob'].includes(responseType)) throw new TypeError('지원하지 않는 응답 형식입니다.')
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
      throw new TypeError('요청 제한 시간은 양수여야 합니다.')
    }
    // AbortController는 외부 화면 종료와 시간 제한을 하나의 fetch 취소 신호로 전달한다.
    const controller = new AbortController()
    /**
     * @description 상위 취소 신호를 현재 HTTP 요청의 AbortController에 전달한다.
     * @사용처 같은 파일의 request().
     */
    const abort = () => controller.abort()
    if (signal?.aborted) abort()
    else signal?.addEventListener('abort', abort, { once: true })
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      controller.abort()
    }, timeoutMs)
    beginRequest() // 조회 버튼 aria-busy 해제 시점 판단용 진행 요청 수
    try {
      const method = (init.method || 'GET').toUpperCase()
      const headers = new Headers(init.headers)
      // 파일 요청도 실패하면 공통 JSON 오류를 받아야 콘텐츠 협상이 가능하다.
      headers.set('Accept', responseType === 'blob' ? 'application/octet-stream, application/json' : 'application/json')
      const token = getToken()
      if (token) headers.set('Authorization', `Bearer ${token}`)
      // [경고] 상태 변경은 서버가 검증할 CSRF 토큰을 함께 보내야 한다.
      if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
        headers.set('X-XSRF-TOKEN', await prepareCsrf(controller.signal))
      }
      const isJson =
        init.body !== null &&
        typeof init.body === 'object' &&
        (Array.isArray(init.body) || Object.getPrototypeOf(init.body) === Object.prototype)
      if (isJson) headers.set('Content-Type', 'application/json')
      logApiRequest(method, url, init.body, debug)
      const response = await fetchImpl(url, {
        ...init,
        method,
        headers,
        body: isJson ? JSON.stringify(init.body) : init.body,
        credentials: 'same-origin',
        redirect: 'error',
        signal: controller.signal,
      })
      // 로그인 실패는 화면에서 안내하고, 일반 API의 401은 공통 세션 만료 처리로 위임한다.
      if (response.status === 401 && !skipUnauthorizedHandler) {
        // 인증 API 자체의 401 은 재발급 대상이 아니다. 그 외에는 한 번만 재발급 후 원래 요청을 다시 보낸다.
        if (!retriedAfterRefresh && !/^\/?auth\//.test(path)) {
          await prepareCsrf(controller.signal)
          if (await refreshAccess()) {
            return request(path, { ...options, retriedAfterRefresh: true })
          }
        }
        onUnauthorized()
        throw new HttpError('UNAUTHORIZED', '로그인이 필요합니다.', 401)
      }
      if (!response.ok) {
        const fallbackMessage =
          response.status === 401
            ? '아이디 또는 비밀번호를 확인해 주세요.'
            : response.status === 403
            ? '접근 권한이 없습니다.'
            : response.status >= 500
              ? '서버 요청 처리 중 오류가 발생했습니다.'
              : '요청을 처리할 수 없습니다.'
        let serverError
        if (response.headers.get('content-type')?.includes('application/json')) {
          try {
            serverError = await response.json()
          } catch {
            serverError = null
          }
        }
        // [경고] 서버 메시지는 호출자가 명시적으로 허용한 경우에만 노출한다.
        const message =
          useResponseMessage &&
          typeof serverError?.message === 'string' &&
          serverError.message.trim()
            ? serverError.message
            : fallbackMessage
        const code =
          useResponseMessage && typeof serverError?.code === 'string' && serverError.code
            ? serverError.code
            : 'HTTP_ERROR'
        // 필드 오류는 서버 메시지 노출을 허용한 호출에서만 보관한다(필드명·문구만 있고 입력값 원문은 없다).
        const fieldErrors =
          useResponseMessage && Array.isArray(serverError?.fieldErrors)
            ? serverError.fieldErrors
                .filter((item) => typeof item?.field === 'string' && typeof item?.message === 'string')
                .slice(0, 10)
                .map(({ field, message: text }) => ({ field, message: text }))
            : []
        throw new HttpError(code, message, response.status, fieldErrors)
      }
      if (response.status === 204 || method === 'HEAD') return null
      if (responseType === 'blob') {
        if (expectedContentType && !response.headers.get('content-type')?.includes(expectedContentType)) {
          throw new HttpError('INVALID_RESPONSE', '서버 응답 형식을 확인해 주세요.', response.status)
        }
        return await response.blob()
      }
      if (!response.headers.get('content-type')?.includes('application/json')) {
        throw new HttpError('INVALID_RESPONSE', '서버 응답 형식을 확인해 주세요.', response.status)
      }
      try {
        return await response.json()
      } catch (error) {
        if (controller.signal.aborted) throw error
        throw new HttpError('INVALID_RESPONSE', '서버 응답을 읽을 수 없습니다.', response.status)
      }
    } catch (error) {
      if (error instanceof HttpError) throw error
      if (controller.signal.aborted) {
        throw new HttpError(
          timedOut ? 'TIMEOUT' : 'ABORTED',
          timedOut ? '요청 시간이 초과되었습니다.' : '요청이 취소되었습니다.',
        )
      }
      throw new HttpError('NETWORK_ERROR', '네트워크 연결을 확인해 주세요.')
    } finally {
      // 완료·실패·취소 모두 타이머와 외부 취소 구독을 해제한다.
      clearTimeout(timer)
      signal?.removeEventListener('abort', abort)
      endRequest()
    }
  }
}

/*
 * [코드 리뷰]
 * - 기능: 모든 화면이 쓰는 단일 HTTP 클라이언트. 경로 제한, 인증·CSRF 헤더, 시간 제한, 취소, 오류 정리, 개발 로그 마스킹을 맡는다.
 * - 데이터 흐름: request(path, 옵션) → 경로 검증 → 헤더 구성 → fetch → 401/오류 변환 → JSON·Blob 반환 / HttpError.
 * - 개선점: 로그 마스킹 목록(SAFE_LOG_PARAMETERS 등)은 새 API 가 늘면 함께 갱신한다. 서버 메시지는 useResponseMessage 로 허용한 때만 노출한다.
 * [초보자 핵심 개념]
 * 1) CSRF 토큰: 로그인 상태를 악용한 위조 요청을 막으려고 POST/PUT/PATCH/DELETE 에 서버가 준 토큰을 헤더로 되돌려 보낸다.
 * 2) 타임아웃 + 취소: setTimeout 으로 일정 시간 뒤 AbortController 로 요청을 끊고, finally 에서 타이머·구독을 반드시 해제한다.
 */
