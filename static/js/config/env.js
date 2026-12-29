/**
 * @fileName env.js
 * @description 빌드 치환 없이 환경 상수를 제공하고 모듈 주소에서 배포 컨텍스트를 계산한다.
 * @dependencies 브라우저 URL API
 */
// 컨텍스트는 설정 모듈의 배포 위치에서 계산하며 미리보기·개발 로그는 기본으로 끈다.
export const env = Object.freeze({
  appTitle: '웹 공통 플랫폼',
  basePath: new URL('../../../', import.meta.url).pathname,
  preview: false,
  debug: false,
  cacheVersion: '20261118',
  // 통합인증(SSO) 포털 주소. 비어 있으면 링크를 표시하지 않는다. 설정 시 https 주소만 허용한다.
  ssoPortalUrl: '',
})

/*
 * [코드 리뷰]
 * - 기능: 화면 제목·배포 컨텍스트(basePath)·미리보기/디버그 여부·캐시 버전 등 환경 값.
 * - 데이터 흐름: import.meta.url 로 이 파일 위치에서 배포 루트를 계산 → env.basePath → api-client·router 가 사용.
 * - 개선점: preview·debug 는 운영에서 false 여야 한다. 켜면 권한 없이 화면이 열리거나 요청 로그가 출력된다.
 * [초보자 핵심 개념]
 * 1) import.meta.url: 지금 실행 중인 모듈 파일의 주소. 상대 경로를 계산하는 기준으로 쓴다.
 * 2) 빌드 치환 없이 상수 사용: 배포 환경마다 파일을 바꾸지 않아도 같은 코드가 어디에 놓여도 동작한다.
 */
