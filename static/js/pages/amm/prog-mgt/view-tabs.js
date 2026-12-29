/**
 * @fileName view-tabs.js
 * @description 조회 전용 탭 2개: [3 연결 메뉴]와 [변경이력]. 사용중지·삭제 전에 영향 범위를 확인하는 용도이다.
 * @see 화면설계서 AMM_PROG_MGT [3 연결 메뉴] 탭, [변경이력] 탭
 * @dependencies prog-mgt/constants.js, config/page-paths.js
 * @history 2026.12.25 신규 작성 (연결 메뉴 팝업을 탭으로 이동)
 */
import { element } from '../../../common/dom.js'
import { env } from '../../../config/env.js'
import { pagePaths } from '../../../config/page-paths.js'
import { ACTIONS, PREVIEW_MENUS, label } from './constants.js'

const pageHref = (key) => `${env.basePath}${pagePaths[key].replace(/^\//, '')}`
const table = (heads, rows, emptyText) => element('div', { className: 'table-scroll' }, [element('table', { className: 'data-table' }, [
  element('thead', {}, [element('tr', {}, heads.map((text) => element('th', { text, attrs: { scope: 'col' } })))]),
  element('tbody', {}, rows.length ? rows : [element('tr', {}, [element('td', { text: emptyText, attrs: { colspan: String(heads.length) } })])]),
])])

/** 연결된 메뉴 건수(목록의 '메뉴' 열과 탭 이름 숫자에 쓴다) */
export const linkedMenuCount = (row) => (row?.menuCode ? 1 : 0)

/** [3 연결 메뉴] 탭: 메뉴와 권한은 여기서 바꾸지 않고 이동 링크만 둔다. */
export function renderLinkedTab({ row, preview }) {
  const menus = row?.menuCode ? [{ id: row.menuCode, ...(PREVIEW_MENUS[row.menuCode] || {}) }] : []
  const line = menus.map((menu) => element('tr', {}, [
    element('td', { text: menu.id }),
    element('td', { text: menu.path || (preview ? '-' : '서버 연계 후 표시') }),
    element('td', { text: '표시' }), element('td', { text: row.useYn === 'Y' ? '사용' : '중지' }),
    element('td', { text: menu.roles === undefined ? '-' : `${menu.roles}개` }), element('td', { text: menu.grants || '-' }),
  ]))
  const roleTotal = menus.reduce((sum, menu) => sum + (menu.roles || 0), 0)
  return element('div', { className: 'prog-tab-body' }, [
    element('div', { className: 'role-mgt-section-head' }, [
      element('p', { text: `연결 메뉴 ${menus.length}건  |  권한을 받은 역할 ${roleTotal}개` }),
      element('div', { className: 'toolbar-group' }, [
        element('a', { className: 'button button-secondary', text: '메뉴 관리 이동', attrs: { href: pageHref('AMM_MENU_TREE') } }),
        element('a', { className: 'button button-secondary', text: '메뉴 권한 관리 이동', attrs: { href: pageHref('AMM_MENU_AUTH') } }),
      ]),
    ]),
    table(['메뉴ID', '메뉴 경로', '표시', '사용', '권한 역할', '역할별로 준 권한'], line, '연결된 메뉴가 없습니다. 메뉴 관리에서 이 화면을 연결해 주세요.'),
    element('p', { className: 'muted', text: '* 메뉴와 권한은 여기서 바꿀 수 없습니다. 메뉴 관리(AMM_MENU_TREE), 메뉴 권한 관리(AMM_MENU_AUTH)에서 바꿉니다.' }),
  ])
}

/** 변경이력 한 건 = { at, by, action, detail, reason } */
export function renderHistoryTab({ history, preview }) {
  const rows = history.map((item) => element('tr', {}, [
    element('td', { text: item.at }), element('td', { text: item.by }), element('td', { text: item.action }),
    element('td', { text: item.detail }), element('td', { text: item.reason || '-' }),
  ]))
  return element('div', { className: 'prog-tab-body' }, [
    table(['변경일시', '변경자', '작업', '바뀐 내용 (이전 -> 이후)', '사유'], rows, preview ? '아직 변경이력이 없습니다.' : '변경이력 조회 API 연계 전입니다. [확인 필요]'),
  ])
}

/** 저장 때 쌓는 변경이력 문구: 지원 버튼 바뀜 등을 "엑셀 다운로드: 예 -> 아니오" 형태로 만든다. */
export function describeButtonChanges(before = [], after = []) {
  return ACTIONS.filter(([key]) => before.includes(key) !== after.includes(key))
    .map(([key, name]) => `${label(ACTIONS, key) || name}: ${before.includes(key) ? '예' : '아니오'} -> ${after.includes(key) ? '예' : '아니오'}`)
}
