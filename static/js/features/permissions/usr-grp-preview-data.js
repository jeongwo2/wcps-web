/**
 * @fileName usr-grp-preview-data.js
 * @description 사용자그룹 관리 화면의 미리보기(서버 없음) 모드 전용 샘플 데이터.
 * @see pages/uom/usr-grp-screen.js (preview 모드에서만 사용)
 * @중요기능 샘플 그룹·구성원 후보·그룹별 구성원 ID·연결 가능 권한그룹 제공
 * @dependencies ../users/sample-users.js, ../users/user-codes.js
 * @연계API 없음
 * @history 2026.12.12 usr-grp-screen.js 에서 샘플 데이터를 분리(동작 변경 없음)
 */
import { codeLabel } from '../users/user-codes.js'
import { sampleUsers } from '../users/sample-users.js'

// [주의] 화면은 읽기 전용으로만 사용한다(변경이 필요하면 호출부에서 복사본을 만든다).
export const initialGroups = [
  {
    id: 'g1',
    code: 'GRP_CLOSE',
    name: '연말결산 TF',
    type: 'MAN',
    parent: '',
    useYn: 'Y',
    startDate: '2026-11-01',
    endDate: '2026-12-31',
    description: '2026 연말 결산 및 전 창고 재고실사 합동 TF',
    memberCount: 5,
    authGroupCount: 2,
  },
  {
    id: 'g2', code: 'GRP_ALL_EMP', name: '전사 임직원 기본', type: 'ORG', useYn: 'Y', startDate: '2026-01-01', endDate: '', description: '전사 재직 임직원의 기본 권한 그룹', memberCount: 142, authGroupCount: 1,
  },
  { id: 'g3', code: 'GRP_SHIP', name: '물류센터 출고담당', type: 'ORG', useYn: 'Y', startDate: '2026-01-01', endDate: '', description: '물류센터 출고 업무 담당자 자동 편입 그룹', memberCount: 18, authGroupCount: 2 },
  { id: 'g4', code: 'GRP_FIN_ACC', name: '재무회계 정산담당', type: 'ORG', useYn: 'Y', startDate: '2026-01-01', endDate: '', description: '재무회계 정산 업무 담당자 그룹', memberCount: 7, authGroupCount: 2 },
  { id: 'g5', code: 'GRP_PUR_PUR', name: '구매자재 담당자', type: 'ORG', useYn: 'Y', startDate: '2026-01-01', endDate: '', description: '구매자재 업무 담당자 그룹', memberCount: 12, authGroupCount: 1 },
  { id: 'g6', code: 'GRP_CS_SUP', name: '고객센터 지원담당', type: 'ORG', useYn: 'Y', startDate: '2026-01-01', endDate: '', description: '고객센터 지원 업무 담당자 그룹', memberCount: 9, authGroupCount: 1 },
  { id: 'g7', code: 'GRP_HR_OPS', name: '인사운영 담당자', type: 'ORG', useYn: 'Y', startDate: '2026-01-01', endDate: '', description: '인사운영 업무 담당자 그룹', memberCount: 6, authGroupCount: 2 },
  { id: 'g8', code: 'GRP_SALES', name: '영업본부 기본', type: 'ORG', useYn: 'Y', startDate: '2026-01-01', endDate: '', description: '영업본부 기본 권한 그룹', memberCount: 31, authGroupCount: 1 },
  { id: 'g9', code: 'GRP_LOGI_WH', name: '창고재고 담당자', type: 'ORG', useYn: 'Y', startDate: '2026-01-01', endDate: '', description: '창고재고 업무 담당자 그룹', memberCount: 14, authGroupCount: 2 },
  { id: 'g10', code: 'GRP_AUDIT', name: '내부감사 담당자', type: 'ORG', useYn: 'Y', startDate: '2026-01-01', endDate: '', description: '내부감사 업무 담당자 그룹', memberCount: 4, authGroupCount: 1 },
  { id: 'g11', code: 'GRP_SYS_OPS', name: '정보시스템 운영', type: 'ORG', useYn: 'Y', startDate: '2026-01-01', endDate: '', description: '정보시스템 운영 담당자 그룹', memberCount: 8, authGroupCount: 2 },
  { id: 'g12', code: 'GRP_CLOSE_AUDIT', name: '결산검증 TF', type: 'MAN', useYn: 'Y', startDate: '2026-11-10', endDate: '2026-12-31', description: '결산검증 합동 TF', memberCount: 6, authGroupCount: 2 },
  { id: 'g13', code: 'GRP_PROJECT_ALPHA', name: '차세대 포털 TF', type: 'MAN', useYn: 'Y', startDate: '2026-03-01', endDate: '2027-06-30', description: '차세대 업무포털 구축 TF', memberCount: 8, authGroupCount: 2 },
  { id: 'g14', code: 'GRP_SEC_TASK', name: '정보보호 점검 TF', type: 'MAN', useYn: 'Y', startDate: '2026-07-01', endDate: '2027-02-28', description: '정보보호 점검 프로젝트 그룹', memberCount: 4, authGroupCount: 1 },
  { id: 'g15', code: 'GRP_CLOSING', name: '월마감 결산 담당', type: 'MAN', useYn: 'Y', startDate: '2026-01-01', endDate: '', description: '월마감 결산 담당자 그룹', memberCount: 4, authGroupCount: 2 },
  { id: 'g16', code: 'GRP_NOTICE', name: '전사 공지 운영', type: 'MAN', useYn: 'Y', startDate: '2026-01-01', endDate: '', description: '전사 공지와 홍보 운영 그룹', memberCount: 3, authGroupCount: 1 },
  { id: 'g17', code: 'GRP_HR_REVIEW', name: '인사평가 운영 TF', type: 'MAN', useYn: 'Y', startDate: '2026-09-01', endDate: '2027-02-28', description: '정기 인사평가 운영 TF', memberCount: 5, authGroupCount: 1 },
  { id: 'g18', code: 'GRP_PARTNER', name: '협력사 프로젝트', type: 'MAN', useYn: 'Y', startDate: '2026-12-01', endDate: '2027-03-31', description: '협력사 공동 프로젝트 그룹', memberCount: 3, authGroupCount: 1 },
]

export const previewPeople = sampleUsers.map((user) => ({
  userId: user.id,
  employeeNo: user.employeeNumber,
  name: user.userName,
  department: codeLabel('departments', user.departmentCode),
  departmentId: user.departmentCode,
  position: codeLabel('positions', user.positionCode),
  gradeCode: user.positionCode,
  duty: codeLabel('jobTitles', user.jobTitleCode),
  positionCode: user.jobTitleCode,
  status: user.accountStatusCode,
}))

export const previewGroupMemberIds = Object.freeze({
  g1: [1006, 1021, 1022, 1023, 1024],
  g2: [1004, 1009, 1010, 1011, 1012, 1013, 1014, 1015],
  g3: [1004, 1005, 1016, 1017, 1018, 1019, 1020, 1021, 1022, 1023, 1024, 1025, 1026, 1027, 1028, 1029, 1030, 1031],
  g4: [1008, 1021, 1022, 1023, 1024, 1025, 1027, 1032],
  g5: [1005, 1016, 1017, 1018, 1019, 1029],
  g6: [1006, 1025, 1027, 1028],
  g7: [1004, 1013, 1014, 1032],
  g8: [1007, 1029, 1030, 1031],
  g9: [1004, 1009, 1010, 1032],
})

export const authorityGroups = [
  { id: 1, linkId: 101, code: 'ROLE_FIN_ADM', name: '재무팀 관리자', functions: '조회·등록·엑셀', scope: 'DEPT', startDate: '2026-11-01', endDate: '2026-12-31', useYn: 'Y' },
  { id: 2, linkId: 102, code: 'ROLE_LOGI_ADM', name: '물류출고 관리자', functions: '조회·등록·수정', scope: 'DEPT', startDate: '2026-11-01', endDate: '2026-12-31', useYn: 'Y' },
  { id: 3, linkId: null, code: 'ROLE_PUR_USR', name: '구매 담당자', functions: '조회·등록', scope: 'DEPT', startDate: '', endDate: '', useYn: 'Y' },
  { id: 4, linkId: null, code: 'ROLE_SYS_ADMIN', name: '시스템 관리자', functions: '전체', scope: 'ALL', startDate: '', endDate: '', useYn: 'Y' },
  { id: 5, linkId: null, code: 'ROLE_PII_VIEW', name: '개인정보 열람', functions: '조회·해제', scope: 'DEPT', startDate: '', endDate: '', useYn: 'Y' },
]
