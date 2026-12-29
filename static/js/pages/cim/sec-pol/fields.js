/**
 * @fileName fields.js
 * @description 로그인보안 정책(CIM_SEC_POL) 18개 항목의 정의: 탭, 라벨, 허용 범위, 기본값, "강화/완화" 판단 기준.
 * @see 화면설계서 CIM_SEC_POL ③④⑤ (docs/03_Screen_Design/admin/CIM_SEC_POL_LoginSecurityPolicy.md)
 * @history 2026.12.26 설계서 기준 18개 항목 정의 신규 작성
 */

/** 탭 키. */
export const TAB = Object.freeze({ PASSWORD: 'PASSWORD', LOCK: 'LOCK', SESSION: 'SESSION' })
export const TAB_TITLES = Object.freeze({ [TAB.PASSWORD]: '1 비밀번호', [TAB.LOCK]: '2 로그인 실패/잠금', [TAB.SESSION]: '3 세션' })

/** 현재 서버(master/security-policy)가 저장해 주는 항목만 key 와 연결한다. 나머지는 서버 확장 후 저장 [확인 필요]. */
export const SERVER_FIELDS = Object.freeze({ pwMin: 'passwordMinLength', pwExpireDays: 'passwordChangeCycle', failLimit: 'maxErrCnt', idleMinutes: 'sessionTimeoutMin' })

const YES_NO = [{ value: 'Y', label: '예' }, { value: 'N', label: '아니오' }]
const TYPES = [{ value: '2', label: '2종 이상' }, { value: '3', label: '3종 이상' }, { value: '4', label: '4종 모두' }]
const CONCURRENT = [{ value: 'ALLOW', label: '모두 허용' }, { value: 'KICK_OLD', label: '먼저 로그인한 쪽 종료' }, { value: 'BLOCK_NEW', label: '새 로그인 막기' }]
/** 0 은 "제한 없음"이라 가장 약한 값으로 취급한다. */
const zeroIsWeakest = (value) => (Number(value) === 0 ? -9999 : -Number(value))

/**
 * 항목 정의. type: number | select | radio.
 * strength(value) 는 "클수록 강한 정책"인 숫자를 돌려준다. 없으면 강화/완화 표시를 하지 않는다.
 * @type {Object[]}
 */
export const FIELDS = Object.freeze([
  { key: 'pwMin', tab: TAB.PASSWORD, label: '비밀번호 최소 길이', unit: '자', min: 8, max: 20, def: 8, type: 'number', strength: Number },
  { key: 'pwMax', tab: TAB.PASSWORD, label: '비밀번호 최대 길이', unit: '자', min: 16, max: 64, def: 20, type: 'number' },
  { key: 'pwTypes', tab: TAB.PASSWORD, label: '문자 종류', type: 'select', options: TYPES, def: '3', strength: Number, hint: '영문 대문자, 소문자, 숫자, 특수문자 중' },
  { key: 'pwNoId', tab: TAB.PASSWORD, label: '아이디 포함', type: 'radio', options: [{ value: 'Y', label: '금지' }, { value: 'N', label: '허용' }], def: 'Y', strength: (v) => (v === 'Y' ? 1 : 0) },
  { key: 'pwSeq', tab: TAB.PASSWORD, label: '연속 문자 금지', unit: '자리부터', min: 0, max: 5, allowed: [0, 3, 4, 5], def: 3, type: 'number', strength: zeroIsWeakest, hint: '(3~5, 0은 제한 없음) 예: abc, 123, aaa' },
  { key: 'pwReuse', tab: TAB.PASSWORD, label: '재사용 금지', unit: '개 (최근)', min: 0, max: 10, def: 3, type: 'number', strength: Number, hint: '(0~10, 0은 제한 없음)' },
  { key: 'pwExpireDays', tab: TAB.PASSWORD, label: '비밀번호 만료', unit: '일마다 변경', min: 0, max: 180, def: 90, type: 'number', strength: zeroIsWeakest, hint: '(0~180, 0은 만료 없음)' },
  { key: 'pwNotice', tab: TAB.PASSWORD, label: '만료 사전 안내', unit: '일 전부터', min: 0, max: 30, def: 14, type: 'number' },
  { key: 'failLimit', tab: TAB.LOCK, label: '연속 실패 잠금', unit: '회째에 계정 잠금', min: 3, max: 10, def: 5, type: 'number', strength: (v) => -Number(v) },
  { key: 'unlockMinutes', tab: TAB.LOCK, label: '자동 잠금 해제', unit: '분 후', min: 0, max: 1440, def: 0, type: 'number', strength: (v) => (Number(v) === 0 ? 9999 : -Number(v)), hint: '(0~1440, 0은 자동으로 풀리지 않음. 비밀번호 재설정 또는 관리자가 해제)' },
  { key: 'showFail', tab: TAB.LOCK, label: '실패 횟수 표시', type: 'radio', options: [{ value: 'Y', label: '표시' }, { value: 'N', label: '숨김' }], def: 'Y', hint: '로그인 화면에 "실패 3/5회"로 보입니다.' },
  { key: 'ipRate', tab: TAB.LOCK, label: '같은 IP 시도 제한', unit: '회 (1분)', min: 5, max: 100, def: 20, type: 'number', strength: (v) => -Number(v) },
  { key: 'idRate', tab: TAB.LOCK, label: '같은 아이디 시도 제한', unit: '회 (1분)', min: 3, max: 30, def: 10, type: 'number', strength: (v) => -Number(v) },
  { key: 'resetMinutes', tab: TAB.LOCK, label: '재설정 링크 유효', unit: '분 동안 1회 사용', min: 10, max: 60, def: 30, type: 'number', strength: (v) => -Number(v) },
  { key: 'idleMinutes', tab: TAB.SESSION, label: '자동 로그아웃', unit: '분 동안 쓰지 않으면 로그아웃', min: 10, max: 120, def: 30, type: 'number', strength: (v) => -Number(v) },
  { key: 'warnMinutes', tab: TAB.SESSION, label: '로그아웃 예고', unit: '분 전에 알림 창 표시', min: 1, max: 10, def: 5, type: 'number', hint: '(1~10, 자동 로그아웃 시간보다 짧게)' },
  { key: 'maxHours', tab: TAB.SESSION, label: '최대 로그인 유지', unit: '시간', min: 1, max: 24, def: 12, type: 'number', strength: (v) => -Number(v), hint: '계속 쓰고 있어도 이 시간이 지나면 다시 로그인합니다.' },
  { key: 'concurrent', tab: TAB.SESSION, label: '동시 로그인', type: 'select', options: CONCURRENT, def: 'KICK_OLD', strength: (v) => ['ALLOW', 'KICK_OLD', 'BLOCK_NEW'].indexOf(v) },
])

export const DEFAULTS = Object.freeze(Object.fromEntries(FIELDS.map((field) => [field.key, String(field.def)])))
export const fieldsOf = (tab) => FIELDS.filter((field) => field.tab === tab)
export { YES_NO }
