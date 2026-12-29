/**
 * @fileName constants.js
 * @description 프로그램 관리(AMM_PROG_MGT) 화면이 같이 쓰는 코드값·한글 이름·미리보기 데이터.
 * @see 화면설계서 AMM_PROG_MGT 2.4 항목별 UI 컴포넌트 명세
 * @history 2026.12.25 prog-mgt-screen.js 에서 상수를 분리
 */

/** 저장 값(SCR/API/BAT)은 그대로 두고 화면에는 한글만 보여 준다. */
export const TYPES = Object.freeze([['SCR', '화면'], ['API', 'API'], ['BAT', '배치']])
export const BUSINESSES = Object.freeze([
  ['FIN', '재무'], ['SALE', '영업'], ['PUR', '구매'], ['LOGI', '물류'], ['CS', 'CS'], ['HR', '인사'], ['AMM', '권한·메뉴'], ['CIM', '기준정보'], ['SYS', '시스템·권한'],
])
/** [저장 값, 화면 이름, 고위험 여부] - 고위험 버튼은 따로 줄을 나누고 ! 를 붙인다. */
export const ACTIONS = Object.freeze([
  ['READ', '조회', false], ['CREATE', '등록', false], ['UPDATE', '수정', false], ['DELETE', '삭제', false],
  ['EXCEL', '엑셀 다운로드', true], ['UNMASK', '민감정보 보기', true],
])
export const METHODS = Object.freeze(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'])
export const PAGE_SIZE = 20
export const CODE_PATTERN = /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)+$/
export const DESC_MAX = 500
/** 사용중지·삭제할 수 없는 시스템 필수 프로그램 [확인 필요: 관리 위치] */
export const SYSTEM_REQUIRED = Object.freeze(['AMM_PROG_MGT'])
/** 탭 이름. 신규 등록 중에는 연결 메뉴·변경이력 탭이 잠긴다. */
export const TABS = Object.freeze([['basic', '1 기본정보'], ['api', '2 호출 API'], ['menu', '3 연결 메뉴'], ['history', '변경이력']])

export const label = (items, value) => items.find(([key]) => key === value)?.[1] ?? value
export const options = (items) => items.map(([value, text]) => ({ value, label: text }))

/** 미리보기에서 연결 메뉴 경로를 보여 주기 위한 표(서버 연동 시에는 /programs/{id}/menus 응답 사용) */
export const PREVIEW_MENUS = Object.freeze({
  103001000: { path: '권한·메뉴 > 역할 관리', roles: 4, grants: '조회 4 / 등록 1 / 수정 1 / 삭제 1' },
  103005001: { path: '권한·메뉴 > 메뉴 권한 관리', roles: 2, grants: '조회 2 / 수정 1' },
})

const api = (name, method, path, action, audit = false) => ({ name, method, path, action, audit, useYn: 'Y' })

export const PREVIEW_PROGRAMS = Object.freeze([
  {
    id: 1, code: 'AMM_ROLE_MGT', name: '역할 관리', type: 'SCR', business: 'AMM', path: '/pages/amm/role-mgt.html', useYn: 'Y', loginReqYn: 'Y',
    description: '역할, 데이터범위, 기능 템플릿 관리', buttons: ['READ', 'CREATE', 'UPDATE', 'DELETE'], menuCode: '103001000', updatedAt: '2026-11-24 18:15', updatedBy: '박아키',
    mappings: [
      api('역할 목록 조회', 'GET', '/api/amm/roles', 'READ'), api('역할 상세 조회', 'GET', '/api/amm/roles/*', 'READ'),
      api('역할 등록', 'POST', '/api/amm/roles', 'CREATE', true), api('역할 수정', 'PUT', '/api/amm/roles/*', 'UPDATE', true),
      api('역할 삭제', 'DELETE', '/api/amm/roles/*', 'DELETE', true), api('역할코드 확인', 'GET', '/api/amm/roles/check', 'READ'),
    ],
  },
  {
    id: 2, code: 'AMM_MENU_AUTH', name: '메뉴 권한 관리', type: 'SCR', business: 'AMM', path: '/pages/amm/menu-auth.html', useYn: 'Y', loginReqYn: 'Y',
    description: '권한별 메뉴와 기능 권한 설정', buttons: ['READ', 'UPDATE'], menuCode: '103005001', updatedAt: '2026-11-20 09:30', updatedBy: '박아키',
    mappings: [api('메뉴 권한 조회', 'GET', '/api/access/roles/*/menus', 'READ'), api('메뉴 권한 저장', 'PUT', '/api/access/roles/*/menus', 'UPDATE', true)],
  },
  {
    id: 3, code: 'UAM_USER_MGT', name: '사용자 관리', type: 'SCR', business: 'AMM', path: '/pages/uam/user-mgt.html', useYn: 'Y', loginReqYn: 'Y',
    description: '사용자 계정 관리', buttons: ['READ', 'CREATE', 'UPDATE', 'DELETE', 'EXCEL'], menuCode: '101001000', updatedAt: '2026-11-18 10:00', updatedBy: '김관리',
    mappings: [api('사용자 목록 조회', 'GET', '/api/uam/users', 'READ')],
  },
  {
    id: 4, code: 'CIM_CODE_API', name: '공통코드 콤보', type: 'API', business: 'CIM', path: '', useYn: 'Y', loginReqYn: 'Y', buttons: [], menuCode: '',
    description: '공통코드를 콤보 박스에 채우는 공용 API', updatedAt: '2026-12-10 13:20', updatedBy: '김관리',
    mappings: [api('공통코드 그룹 조회', 'GET', '/api/cim/codes', 'READ'), api('공통코드 상세 조회', 'GET', '/api/cim/codes/*', 'READ')],
  },
  {
    id: 5, code: 'BAT_ROLE_EXP', name: '만료권한 회수', type: 'BAT', business: 'AMM', path: '', useYn: 'N', loginReqYn: 'Y', buttons: [], menuCode: '', mappings: [],
    description: '만료된 권한을 회수합니다.', job: 'roleExpireJob', cron: '0 10 0 * * *', updatedAt: '2026-12-12 00:10', updatedBy: '시스템',
  },
])
