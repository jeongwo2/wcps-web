/**
 * @fileName api-base.js
 * @description API 하위 상대 경로를 검증해 애플리케이션 서브패스와 결합한다.
 * @see api-client.js
 * @중요기능 외부 경로·상위 디렉터리 이동 차단
 * @dependencies 없음
 * @연계API 호출자가 전달한 API 상대 경로
 * @history 2026.11.14 경로 검증 주석 정리
 */
/**
 * @name createApiBase
 * @param {string} basePath - 애플리케이션 서브패스
 * @returns {Function} 검증된 API 경로를 반환하는 함수
 */
export function createApiBase(basePath) {
  const prefix = `${basePath.replace(/\/?$/, '/')}api/`
  return (path) => {
    // [경고] 절대 URL, 인코딩된 경로 구분자와 상위 경로를 막아 API 범위를 벗어나지 않게 한다.
    if (
      typeof path !== 'string' ||
      !path ||
      !/^[a-zA-Z0-9_-]/.test(path) ||
      /[\\#\s]/.test(path) ||
      /:|\/\/|%2e|%2f|%5c/i.test(path.split('?')[0]) ||
      path
        .split('?')[0]
        .split('/')
        .some((part) => part === '.' || part === '..')
    ) {
      throw new TypeError('API 경로는 api 하위 상대 경로여야 합니다.')
    }
    return `${prefix}${path}`
  }
}

/*
 * [코드 리뷰]
 * - 기능: API 호출 경로를 `<basePath>/api/` 아래로 제한해 만든다. 화면 코드가 경로를 직접 이어 붙이지 못하게 한다.
 * - 데이터 흐름: path 검증(상대경로·상위이동·인코딩 우회 차단) → prefix + path → api-client.js 가 fetch 에 사용.
 * - 개선점: 허용 문자가 늘어야 하면 정규식 한 곳만 수정하고, 서버 경로 검증과 함께 맞춘다.
 * [초보자 핵심 개념]
 * 1) 경로 조작(Path Traversal): ../ 나 %2e%2e 로 의도하지 않은 주소로 나가는 공격. 입력 경로를 검사해 막는다.
 * 2) 클로저: createApiBase 가 끝난 뒤에도 반환된 함수가 prefix 를 기억해 계속 사용한다.
 */
