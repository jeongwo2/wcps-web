/**
 * @fileName developer-views.js
 * @description 통합된 개발자 화면에서 "이 주소로 무엇을 보여줄지"를 정한다.
 * @see pages/dvp/developer-screen.js
 * @중요기능 탭 선택, 통합 전 주소의 이동, 탭별 권한 확인
 * @dependencies ../../config/menu-routes.js
 * @연계API 없음; 데이터 접근 권한은 서버 API 가 검사한다.
 * @history 2026.12.28 신규 작성 (개발자 포털 화면 통합)
 */
import { developerTabs, retiredDeveloperScreens } from '../../config/menu-routes.js'

const HOME = 'DVP_HOME'

/** 대표 화면의 논리 주소. 원래 주소의 나머지 조건(trace, kind 등)은 유지한다. */
function parentPath(parent, value, search) {
  const query = new URLSearchParams(search)
  if (value) query.set(developerTabs[parent].param, value)
  const text = query.toString()
  return `/developer/${developerTabs[parent].slug}${text ? `?${text}` : ''}`
}

/**
 * @name resolveDeveloperView
 * @description 화면 코드와 쿼리로 표시할 내용을 결정한다.
 * @param {string} code - 현재 주소의 화면 코드
 * @param {string} search - location.search
 * @param {Function} canOpen - (화면 코드) => 접근 가능 여부
 * @returns {Object} { redirect } 또는 { code: 표시할 화면, parent: 대표 화면, tabs: 탭 목록 }
 * @사용처 pages/dvp/developer-screen.js
 */
export function resolveDeveloperView(code, search, canOpen) {
  // 삭제된 화면: 개발 홈으로 보낸다. 홈 권한이 없으면 삭제 안내만 남긴다.
  if (retiredDeveloperScreens.includes(code)) {
    return canOpen(HOME) ? { redirect: parentPath(HOME, '', '') } : { code, parent: null, tabs: [] }
  }
  for (const [parent, group] of Object.entries(developerTabs)) {
    // 통합 전 주소: 대표 화면 권한이 있으면 해당 탭으로 이동하고, 없으면 그 자리에서 보여 줘 접근이 끊기지 않게 한다.
    const merged = group.tabs.find((tab) => tab.code === code && tab.code !== parent)
    if (merged) {
      return canOpen(parent) ? { redirect: parentPath(parent, merged.value, search) } : { code, parent: null, tabs: [] }
    }
    if (parent !== code) continue
    // [경고] 쿼리로 탭을 바꿔도 그 탭의 화면 권한이 없으면 기본 탭을 보여 준다.
    const tabs = group.tabs.filter((tab) => tab.code === parent || canOpen(tab.code))
    const requested = new URLSearchParams(search).get(group.param)
    const active = tabs.find((tab) => tab.value === requested) ?? tabs[0]
    return { code: active.code, parent, tabs: tabs.map((tab) => ({ ...tab, path: parentPath(parent, tab.value, '') })) }
  }
  return { code, parent: null, tabs: [] }
}

/*
 * [코드 리뷰]
 * - 기능: 화면 8개 + 탭 구조를 한 함수에서 해석한다. 탭 정의의 원본은 config/menu-routes.js 다.
 * - 데이터 흐름: route.code + 쿼리 → 이동 주소 또는 표시할 화면 코드·탭 → developer-screen 렌더링.
 * - 개선점: 탭을 문서 이동(MPA)으로 바꾼다. 입력 중인 내용을 유지해야 하는 탭이 생기면 pushState 방식을 검토한다.
 * [초보자 핵심 개념]
 * 1) 순수 함수: 화면이나 서버를 건드리지 않고 입력만으로 결과가 정해져 테스트가 쉽다.
 * 2) 함수 주입: canOpen 을 밖에서 받아 권한 확인 방식을 바꿔 가며 시험할 수 있다.
 */
