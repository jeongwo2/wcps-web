/**
 * @fileName csp.js
 * @description 역방향 프록시에서 적용할 CSP 헤더의 기준값을 제공한다. 모듈 로드만으로 헤더가 적용되지는 않는다.
 * @dependencies 운영 프록시의 HTTP 응답 헤더 설정
 */
// 기존 보안 헤더와 함께 서버 설정에 반영할 값이며, 브라우저에서 import만 해서는 적용되지 않는다.
export const contentSecurityPolicy = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:", "font-src 'self'", "connect-src 'self'",
  "worker-src 'self' blob:", "object-src 'none'", "base-uri 'self'", "frame-ancestors 'self'",
].join('; ')

/*
 * [코드 리뷰]
 * - 기능: 운영 프록시(Nginx)에 넣을 Content-Security-Policy 기준값. 이 파일을 import 한다고 브라우저에 적용되지는 않는다.
 * - 개선점: style-src 'unsafe-inline' 은 인라인 스타일 때문에 허용 중이다. TODO:[개선안] 제거하면 ZAP 지적이 줄어든다. 헤더 변경은 승인 후 적용한다.
 * [초보자 핵심 개념]
 * 1) CSP: 어떤 출처의 스크립트·이미지·연결을 허용할지 브라우저에 알려 XSS 피해를 줄이는 보안 헤더.
 * 2) 'self': 현재 사이트와 같은 출처만 허용한다는 뜻.
 */
