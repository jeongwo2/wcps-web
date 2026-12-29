/**
 * @fileName constants.js
 * @description 시스템 관리(CIM_SYS_MGT) 화면에서 함께 쓰는 고정값(탭, 포털 유형, 목록 크기).
 * @see pages/cim/sys-application-screen.js
 * @history 2026.12.26 설계서 v2026-12-25 화면 재구성으로 신규 작성
 */

/** 상세 탭. 번호는 새 시스템의 설정 순서이다(설계서 ④). */
export const TAB = Object.freeze({ BASIC: 'BASIC', CONFIG: 'CONFIG', SECURITY: 'SECURITY', FILE: 'FILE' })
export const TAB_TITLES = Object.freeze({
  [TAB.BASIC]: '1 기본정보',
  [TAB.CONFIG]: '2 환경설정',
  [TAB.SECURITY]: '3 로그인/보안 정책',
  [TAB.FILE]: '4 파일 업로드 정책',
})

/** 포털 유형 코드 → 화면 표시 이름. 서버에 유형 값이 없으면 시스템 코드로 짐작한다([확인 필요]). */
export const PORTAL_TYPES = Object.freeze([
  { value: 'ADM', label: '관리자' }, { value: 'USR', label: '사용자' }, { value: 'DVP', label: '개발자' }, { value: 'EXT', label: '연계업무' },
])

/** 목록 쪽당 건수 선택지. */
export const PAGE_SIZES = Object.freeze([10, 20, 50])

/** 지금 접속 중인 관리자 포털의 시스템 코드: 사용중지를 막는다(설계서 ④-2). */
export const CURRENT_PORTAL_CODES = Object.freeze(['ADM', 'WCP'])

/** @returns {string} 포털 유형 코드(ADM/USR/DVP/EXT) */
export function portalTypeOf(system) {
  if (system.portalType) return system.portalType
  if (CURRENT_PORTAL_CODES.includes(system.sysCode)) return 'ADM' // 관리자 포털(ADM, 서버 시드 WCP)
  return PORTAL_TYPES.some((type) => type.value === system.sysCode) ? system.sysCode : 'EXT'
}

/** @returns {string} 포털 유형 표시 이름 */
export function portalLabelOf(system) {
  return PORTAL_TYPES.find((type) => type.value === portalTypeOf(system))?.label ?? '연계업무'
}
