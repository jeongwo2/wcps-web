/**
 * @fileName navigation-paths.js
 * @description 등록된 메뉴·별칭을 배포 컨텍스트 아래 HTML 주소로 변환하고 쿼리를 보존한다.
 * @dependencies ../config/menu-routes.js
 */
import { routes } from '../config/menu-routes.js'

/** 등록된 논리 URL·이전 별칭·HTML 주소만 변환하며 검색·상세 쿼리는 그대로 유지한다. */
export function pageHref(path, basePath = '/wcps/', registry = routes) {
  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//') || /[\\#]/.test(path)) throw new TypeError('앱 내부 경로가 필요합니다.')
  const base = basePath.replace(/\/?$/, '/')
  const url = new URL(path, 'https://wcps.invalid')
  const normalized = url.pathname.replace(/\/$/, '') || '/'
  const route = registry.find((entry) => entry.path === normalized || entry.htmlPath === normalized || entry.aliases?.includes(normalized))
  const errors = /^\/pages\/error\/(403|404|500)\.html$/.test(normalized)
  if (!route && !errors && normalized !== '/') throw new TypeError('등록되지 않은 화면 경로입니다.')
  return `${base}${(route?.htmlPath || route?.path || normalized).slice(1)}${url.search}`
}

/*
 * [코드 리뷰]
 * - 기능: 논리 경로(/login 등)나 별칭을 실제 HTML 주소로 바꾸고 ?쿼리는 유지한다. 등록되지 않은 경로는 거부한다.
 * - 데이터 흐름: path 검증 → 레지스트리(routes)에서 검색 → basePath + htmlPath + 쿼리.
 * - 개선점: 메뉴 정의는 config/menu-routes.js 한 곳만 수정한다. 여기에 경로를 직접 쓰지 않는다.
 * [초보자 핵심 개념]
 * 1) 오픈 리다이렉트 방지: 외부 주소(//evil.com)로 이동하지 못하도록 등록된 경로만 허용한다.
 * 2) new URL(path, 가짜기준): 상대 경로를 분해(pathname, search)하기 위해 임의 기준 주소를 붙여 쓴다.
 */
