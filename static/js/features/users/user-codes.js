/**
 * @fileName user-codes.js
 * @description 사용자 화면이 사용하는 선택 코드와 표시 명칭을 정의한다.
 * @see 사용자 검색 및 사용자 입력 폼
 * @중요기능 부서·직급·계정 상태 등의 샘플 코드
 * @dependencies 없음
 * @연계API 없음
 * @history 2026.11.14 코드북 사용 범위 주석 정리
 */
/**
 * @description 코드값과 표시 명칭을 변경할 수 없는 선택 항목으로 만든다.
 * @사용처 같은 파일의 모듈 초기화.
 */
const code = (value, label) => Object.freeze({ value, label })

// 서버 기준정보 연동 시 이 코드북만 API 응답으로 교체합니다.
export const USER_CODEBOOKS = Object.freeze({
  departments: Object.freeze([
    code('D0001', '본사'), code('D0010', '경영지원본부'), code('D0011', '영업본부'), code('D0012', '개발본부'),
    code('D0013', '마케팅실'), code('D0014', '전략기획실'), code('D0020', '인사팀'),
    code('D0021', '총무팀'), code('D0022', '재무회계팀'), code('D0023', '법무팀'),
    code('D0030', '국내영업팀'), code('D0031', '해외영업팀'),
    code('D0032', '영업지원팀'), code('D0002', '개발팀'), code('D0003', '운영팀'),
    code('D0040', '품질관리팀'), code('D0041', '정보보안팀'), code('D0050', '마케팅팀'),
    code('D0051', '홍보팀'), code('D0060', '기획팀'),
  ]),
  positions: Object.freeze([
    code('GR00001', '사원'), code('GR00002', '대리'), code('GR00003', '과장'),
    code('GR00004', '차장'), code('GR00005', '부장'), code('GR00006', '이사'),
  ]),
  jobTitles: Object.freeze([
    code('PO00001', '팀원'), code('PO00003', '팀장'), code('PO00005', '본부장/실장'),
  ]),
  accountStatuses: Object.freeze([
    code('ACTIVE', '정상'), code('LOCKED', '잠김'), code('DORMANT', '휴면'),
  ]),
  lockStatuses: Object.freeze([code('UNLOCKED', '정상'), code('LOCKED', '잠김')]),
  useStatuses: Object.freeze([code('Y', '사용'), code('N', '미사용')]),
  roleGroups: Object.freeze([
    code('ROLE_ADMIN', '시스템 관리자'),
    code('ROLE_MANAGER', '업무 관리자'),
    code('ROLE_AUDITOR', '감사 담당자'),
    code('ROLE_USER', '일반 사용자'),
  ]),
})

/**
 * @name codeLabel
 * @param {string} book - 코드북 이름
 * @param {string} value - 코드값
 * @returns {string} 표시 명칭; 일치 항목이 없으면 '-'
 */
export function codeLabel(book, value) {
  return USER_CODEBOOKS[book]?.find((item) => item.value === value)?.label ?? '-'
}

/*
 * [코드 리뷰]
 * - 기능: 사용자 화면의 선택 코드(상태 등)와 표시 이름을 변경 불가 객체로 정의하고 codeLabel 로 이름을 찾는다.
 * - 개선점: 서버 공통코드와 값이 같아야 한다. 코드가 늘면 공통코드 API(common/code-manager)로 옮긴다. (TODO:[개선안])
 * [초보자 핵심 개념]
 * 1) 코드값과 표시명 분리: 화면은 이름을 보여 주고 서버에는 코드값을 보낸다.
 * 2) Object.freeze: 상수 표를 실수로 바꾸지 못하게 한다.
 */
