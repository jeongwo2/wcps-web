/**
 * @fileName api-response.js
 * @description 서버 공통 응답(ApiResponse: success·data·message)의 성공 여부를 확인하고 업무 데이터만 꺼낸다.
 * @see 업무 화면·features 서비스의 API 호출 결과 처리
 * @중요기능 success 검사, data 추출, 실패 시 화면 표시용 오류 생성
 * @dependencies 없음
 * @연계API ApiResponse 를 반환하는 모든 API
 * @history 2026.11.25 화면별 unwrap 중복을 공통화
 */

/**
 * @name unwrapApiResponse
 * @description success 필드가 있는 응답은 실패 시 오류를 던지고 data 를 반환한다. 기본은 success 가 없는 값(본문 없음·원본 데이터)을 그대로 반환한다.
 * @param {*} response - request() 가 돌려준 응답
 * @param {string} fallbackMessage - 실패 시 화면에 보여줄 기본 문구
 * @param {Object} [options] - useResponseMessage: 서버 message 우선 사용 / strict: success 가 정확히 true 인 응답만 허용 / requireData: data 가 없으면 실패
 * @returns {*} 업무 데이터(data) 또는 받은 값 그대로
 * @throws {Error} 실패 응답, strict 위반, requireData 위반
 * @사용처 usr-grp-screen.js, menu-tree-screen.js 및 features/ 서비스의 API 호출 직후
 */
export function unwrapApiResponse(response, fallbackMessage, { useResponseMessage = false, strict = false, requireData = false } = {}) {
  const wrapped = Boolean(response) && typeof response === 'object' && 'success' in response
  // [주의] strict 는 success 키가 없는 값도 실패로 본다(서버 응답 형식 오류를 정상 결과로 취급하지 않기 위함).
  if (!wrapped && !strict) return response
  // 서버 message 는 업무 문구만 담지만, 기본값은 호출부 문구를 쓴다(내부 정보 노출 방지).
  const failed = !wrapped || (strict ? response.success !== true : !response.success) || (requireData && response.data === undefined)
  if (failed) throw new Error((wrapped && useResponseMessage && response.message) || fallbackMessage)
  return response.data
}

/**
 * @name createUnwrapper
 * @description 화면·서비스마다 반복하던 `unwrap(response)` 래퍼를 한 줄로 만든다(문구·옵션만 고정).
 * @param {string} fallbackMessage - 실패 시 기본 문구
 * @param {Object} [options] - unwrapApiResponse 와 같은 옵션
 * @returns {Function} (response) => data
 * @사용처 features/ 서비스와 amm 화면의 `const unwrap = createUnwrapper(...)`
 */
export const createUnwrapper = (fallbackMessage, options) => (response) => unwrapApiResponse(response, fallbackMessage, options)

/**
 * @name createApiCall
 * @description 서비스·화면마다 반복하던 "요청 → success === true 확인 → data 반환" 함수를 만든다.
 * @param {Function} request - 라우터가 넘겨준 API 요청 함수
 * @param {string} fallbackMessage - 실패 시 화면에 보여줄 문구
 * @param {Object} [config] - signal: 화면 종료 신호 / useResponseMessage: 서버 오류 문구 사용 / basePath: 경로 앞부분
 * @returns {Function} async (path, options) => data
 * @사용처 features/ 서비스와 pages/ 화면의 `const call = createApiCall(...)`
 */
export function createApiCall(request, fallbackMessage, { signal, useResponseMessage = false, basePath = '' } = {}) {
  const defaults = useResponseMessage ? { signal, useResponseMessage } : { signal }
  return async (path, options) => unwrapApiResponse(
    await request(`${basePath}${path}`, { ...defaults, ...options }), fallbackMessage, { strict: true },
  )
}

/*
 * [코드 리뷰]
 * - 기능: ApiResponse 의 success 를 검사해 실패면 Error, 성공이면 data 를 돌려준다.
 * - 데이터 흐름: 화면 → api.xxx() → unwrapApiResponse(response, 문구) → data → 화면 상태/렌더링.
 * - 개선점: 로컬 unwrap 은 createUnwrapper(문구, 옵션) 한 줄로 통일했다. 응답 형식이 다른 core/auth·menu-tree 는 별도 유지.
 * [초보자 핵심 개념]
 * 1) 'success' in response: 객체에 해당 키가 있는지만 검사한다(값이 false 여도 true).
 * 2) 공통화 기준: 같은 규칙이 2곳 이상이면 한 곳으로 모으되, 업무별로 의미가 다르면 합치지 않는다.
 */
