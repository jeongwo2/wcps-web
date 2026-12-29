/**
 * @fileName sample-users.js
 * @description 사용자 화면의 개발 미리보기용 가상 사용자 30명을 제공한다.
 * @see user-mgt.js, user-service.js, database/seed/_archive_2026-11/U20261112_sample_users_30.sql
 * @중요기능 부서·직급·계정 상태·잠금 상태별 목록 표시
 * @dependencies 없음
 * @연계API 없음
 * @history 2026.11.15 MariaDB·H2 시드와 동일한 사용자 30명으로 확장
 */
export const USER_TOTAL = 30

const PASSWORD_ERROR_LIMIT = 5
const LOCKED_IDS = new Set([1011, 1018, 1025, 1031])
const DORMANT_IDS = new Set([1015, 1020, 1028, 1033])

const positionLabels = Object.freeze({
  DIR: '이사',
  GEN_MGR: '부장',
  DEP_MGR: '차장',
  MGR: '과장',
  ASST_MGR: '대리',
  STAFF: '사원',
})

const dutyLabels = Object.freeze({ DIV_HEAD: '본부장/실장', TEAM_LEAD: '팀장', MEMBER: '팀원' })

// user_id, 로그인 ID, 사용자명, 부서코드, 직급코드, 직책코드
const baseUsers = [
  [1004, 'mgmt.head', '김경영', 'D0010', 'GR00006', 'PO00005'],
  [1005, 'sales.head', '이영업', 'D0011', 'GR00006', 'PO00005'],
  [1006, 'dev.head', '박개발', 'D0012', 'GR00006', 'PO00005'],
  [1007, 'mkt.head', '최마케팅', 'D0013', 'GR00006', 'PO00005'],
  [1008, 'plan.head', '정전략', 'D0014', 'GR00006', 'PO00005'],
  [1009, 'hr.lead', '강인사', 'D0020', 'GR00005', 'PO00003'],
  [1010, 'hr.m1', '윤서연', 'D0020', 'GR00002', 'PO00001'],
  [1011, 'ga.lead', '조총무', 'D0021', 'GR00005', 'PO00003'],
  [1012, 'ga.m1', '임도윤', 'D0021', 'GR00001', 'PO00001'],
  [1013, 'fin.lead', '한재무', 'D0022', 'GR00005', 'PO00003'],
  [1014, 'fin.m1', '오지후', 'D0022', 'GR00003', 'PO00001'],
  [1015, 'legal.lead', '서법무', 'D0023', 'GR00005', 'PO00003'],
  [1016, 'sdom.lead', '신국내', 'D0030', 'GR00005', 'PO00003'],
  [1017, 'sdom.m1', '권하준', 'D0030', 'GR00002', 'PO00001'],
  [1018, 'sglb.lead', '황해외', 'D0031', 'GR00005', 'PO00003'],
  [1019, 'sglb.m1', '안시우', 'D0031', 'GR00001', 'PO00001'],
  [1020, 'ssup.lead', '송영지', 'D0032', 'GR00004', 'PO00003'],
  [1021, 'dev.lead', '유개발', 'D0002', 'GR00005', 'PO00003'],
  [1022, 'dev.m1', '홍지민', 'D0002', 'GR00003', 'PO00001'],
  [1023, 'dev.m2', '전예준', 'D0002', 'GR00002', 'PO00001'],
  [1024, 'dev.m3', '문수아', 'D0002', 'GR00001', 'PO00001'],
  [1025, 'ops.lead', '배운영', 'D0003', 'GR00005', 'PO00003'],
  [1026, 'ops.m1', '백건우', 'D0003', 'GR00002', 'PO00001'],
  [1027, 'qa.lead', '남품질', 'D0040', 'GR00004', 'PO00003'],
  [1028, 'sec.lead', '노보안', 'D0041', 'GR00004', 'PO00003'],
  [1029, 'mkt.lead', '하마케팅', 'D0050', 'GR00005', 'PO00003'],
  [1030, 'mkt.m1', '곽서윤', 'D0050', 'GR00001', 'PO00001'],
  [1031, 'pr.lead', '성홍보', 'D0051', 'GR00004', 'PO00003'],
  [1032, 'plan.lead', '차기획', 'D0060', 'GR00005', 'PO00003'],
  [1033, 'plan.m1', '주민재', 'D0060', 'GR00002', 'PO00001'],
]

// 사번 = 입사일자(yyyymmdd) + 순번 3자리. 사용자 1001부터 3명씩 같은 날 입사한 것으로 본다(DB 예제 CHANGESQL 섹션 31 과 같은 값).
const HIRE_DATES = ['20150302', '20160104', '20170102', '20180402', '20190701', '20200302', '20210104', '20220801', '20230102', '20240304', '20250701']
/**
 * @description 미리보기 사용자의 순번에 맞는 사번 표시값을 만든다.
 * @사용처 같은 파일의 이벤트·목록 콜백.
 */
const employeeNumberOf = (id) => `${HIRE_DATES[Math.floor((id - 1001) / 3)]}${String(((id - 1001) % 3) + 1).padStart(3, '0')}`

export const sampleUsers = Object.freeze(
  baseUsers.map(([id, loginId, userName, departmentCode, positionCode, jobTitleCode], index) => {
    const locked = LOCKED_IDS.has(id)
    const dormant = DORMANT_IDS.has(id)
    const accountStatusCode = locked ? 'LOCKED' : dormant ? 'DORMANT' : 'ACTIVE'
    return Object.freeze({
      id,
      loginId,
      userName,
      employeeNumber: employeeNumberOf(id),
      departmentCode,
      position: `${positionLabels[positionCode]} / ${dutyLabels[jobTitleCode]}`,
      positionCode,
      jobTitleCode,
      accountStatusCode,
      useYn: id === 1033 ? 'N' : 'Y',
      roleGroupCode: jobTitleCode === 'PO00001' ? 'ROLE_USER' : 'ROLE_MANAGER',
      email: `${loginId}@example.com`,
      mobile: `010-1000-${id}`,
      note: dormant ? '장기 미접속으로 휴면 처리된 예제 계정' : '',
      lockStatusCode: locked ? 'LOCKED' : 'UNLOCKED',
      loginErrorCount: locked ? PASSWORD_ERROR_LIMIT : 0,
      lastLoginAt: `2026-11-${String(14 - (index % 14)).padStart(2, '0')} ${String(8 + (index % 10)).padStart(2, '0')}:00`,
    })
  }),
)

/*
 * [코드 리뷰]
 * - 기능: 개발 미리보기용 가상 사용자 30명. 운영에서는 사용하지 않는다(env.preview 일 때만 사용).
 * - 개선점: 실제 개인정보를 넣지 않는다. 이름·이메일·번호는 모두 가상 값이어야 한다.
 * [초보자 핵심 개념]
 * 1) 샘플(Mock) 데이터: 서버 없이 화면을 개발·확인하기 위한 가짜 데이터.
 * 2) 동결(freeze): 미리보기 데이터가 화면 코드에서 실수로 바뀌지 않게 한다.
 */
