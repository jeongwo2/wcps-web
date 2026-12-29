# WCPS 프로젝트 개발 일정 (초안)

| 항목 | 내용 |
|---|---|
| 작성일 | 2026-12-27 |
| 대상 | `wcps-web`, `wcps-api`, DB |
| 기간 | 2027-01-04 ~ 2027-07-30 (약 7개월) |
| 상태 | **초안** - 착수일·인원·공수는 가정입니다. 승인 전에 조정하세요. |

## 0. 일자별 화면 개발 일정

- **1일차**는 화면 개발 시작일(2027-02-01)이며 근무일만 셉니다. 표는 **60일차**(2027-04-28)까지입니다. 이후 결함 흡수·통합·보안·UAT·오픈은 3장 일정을 따릅니다.
- **담당자**는 2개 조(FE 1명 + BE 1명)입니다. 실명은 착수 때 채웁니다.
- **모든 화면 공통 완료 기준:** 실제 API 연결, 정상·오류·401/403 확인, 테스트 통과, 요구사항 현황표에 근거 기록. 표에는 화면별 추가 기준만 적었습니다.
- 메뉴 제외 제안 3건(CSM_APPR_CFG, SERVICE_APPROVAL, SUPPORT_DATA_DICTIONARY)은 넣지 않았습니다.
- **2026-12-28 메뉴 정리 반영:** 화면 1개 삭제(OAM_BAK_MGT), 6개 탭·첫 화면 통합, 거래처 화면 2개 추가. 아래 표의 `←` 는 합쳐 넣는 화면입니다.
- **[확인 필요]:** FAQ·Q&A, 자료실, 배너·팝업의 탭 통합은 확정 전입니다. `OAM_STAT_USE` 는 1차에서 제외하는 것으로 적었습니다.
- **일자에서 뺀 결정 항목:** `UOM_AUTH_GRP`, `AMM_MAP_GRP`, `CDV_CODE_DIR`, `CIM_CAT_TREE` 의 유지·제거는 착수 때 결정합니다.
- **기간 재배분 (2026-12-28):** 개발자 10일 → 5일, 줄인 5일은 어드민 5일·일반사용자 5일(조별 1일씩)로 배정. 전체 60일은 같습니다.
- **개발자 화면:** 개발자 메뉴트리의 화면 8개·탭 4개 기준입니다. 개발 홈의 Jira 링크는 넣지 않습니다(2026-12-28 확정).

| 일차 | 구분 | 메뉴 | 화면명(ID) | 담당자 | 주요 작업 및 완료 기준 |
|---|---|---|---|---|---|
| **S1 인증·공통·권한** (8일 소요) | | | | | |
| 1일차 | 공통 | 인증 | 로그인 (LOGIN) 1/2 | FE1·BE1 | 로그인·로그아웃·세션 만료 API 연결 → 성공·실패·잠금·만료 확인 |
| 1일차 | 관리자 | 권한·메뉴 관리 | 메뉴 관리 (AMM_MENU_TREE) 1/3 | FE2·BE2 | 메뉴 트리 조회·순서 변경 → DB와 화면 일치 |
| 2일차 | 공통 | 인증 | 로그인 (LOGIN) 2/2 | FE1·BE1 | 비밀번호 재설정, CSRF·401 처리 → 테스트 통과 |
| 2일차 | 관리자 | 권한·메뉴 관리 | 메뉴 관리 (AMM_MENU_TREE) 2/3 | FE2·BE2 | 메뉴 등록·수정·중지 → 하위 메뉴·중복 ID 검증 |
| 3일차 | 공통 | 공통 레이아웃 | 통합검색·즐겨찾기·사용자 홈 틀 1/2 | FE1·BE1 | 역할별 메뉴 표시와 통합검색 → 권한 없는 메뉴 미노출 |
| 3일차 | 관리자 | 권한·메뉴 관리 | 메뉴 관리 (AMM_MENU_TREE) 3/3 | FE2·BE2 | 프로그램 연결 → 메뉴 노출·접근 확인 |
| 4일차 | 공통 | 공통 레이아웃 | 통합검색·즐겨찾기·사용자 홈 틀 2/2 | FE1·BE1 | 즐겨찾기·최근 메뉴, 공통 오류 화면(403/404/500) → 동작 확인 |
| 4일차 | 관리자 | 권한·메뉴 관리 | 프로그램 관리 (AMM_PROG_MGT) 1/3 | FE2·BE2 | 프로그램 목록·상세 API → 조회 조건 확인 |
| 5일차 | 관리자 | 권한·메뉴 관리 | 역할 관리 (AMM_ROLE_MGT) 1/2 | FE1·BE1 | 조회·등록·수정 API 연결 → 중복·필수값 검증 |
| 5일차 | 관리자 | 권한·메뉴 관리 | 프로그램 관리 (AMM_PROG_MGT) 2/3 | FE2·BE2 | API 매핑 저장 → 중복·형식 검증 |
| 6일차 | 관리자 | 권한·메뉴 관리 | 역할 관리 (AMM_ROLE_MGT) 2/2 | FE1·BE1 | 삭제 제한·권한 검사 → 401/403/400 테스트 통과 |
| 6일차 | 관리자 | 권한·메뉴 관리 | 프로그램 관리 (AMM_PROG_MGT) 3/3 | FE2·BE2 | 권한 연계 → 서버 인가 테스트 통과 |
| 7일차 | 관리자 | 권한·메뉴 관리 | 권한별 사용자 관리 (AMM_MAP_USR) 1/2 | FE1·BE1 | 역할 부여·회수·기간 → 저장 후 재조회 일치 |
| 7일차 | 관리자 | 권한·메뉴 관리 | 역할 관리 [권한설정 탭] (AMM_ROLE_MGT ← AMM_MENU_AUTH, AMM_PROG_AUTH) | FE2·BE2 | 메뉴·API 권한 탭 저장 → 직접 URL 접근 차단 확인 |
| 8일차 | 관리자 | 권한·메뉴 관리 | 권한별 사용자 관리 (AMM_MAP_USR) 2/2 | FE1·BE1 | 예외 권한·변경 이력 → 감사 기록 확인 |
| 8일차 | 관리자 | 권한·메뉴 관리 | 권한 통합 점검 | FE2·BE2 | 역할별 메뉴·API 인가 교차 확인 → 권한 우회 0건 |
| **S2 사용자·조직** (10일 소요) | | | | | |
| 9일차 | 관리자 | 사용자 관리 | 사용자 관리 (등록·수정 팝업 포함) (UAM_USER_MGT, UAM_USER_POP, UAM_USER_EDIT) 1/3 | FE1·BE1 | 검색·페이징·상세 팝업 → 마스킹 확인 |
| 9일차 | 관리자 | 조직 관리 | 부서 관리 (UOM_DEPT_MGT) 1/3 | FE2·BE2 | 트리·상세 조회 → HR 원천 항목 잠금 |
| 10일차 | 관리자 | 사용자 관리 | 사용자 관리 (등록·수정 팝업 포함) (UAM_USER_MGT, UAM_USER_POP, UAM_USER_EDIT) 2/3 | FE1·BE1 | 등록·수정·중지·잠금 해제 → 검증·이력 확인 |
| 10일차 | 관리자 | 조직 관리 | 부서 관리 (UOM_DEPT_MGT) 2/3 | FE2·BE2 | 등록·수정·정렬·부서장 → 사용 중지 제한 검증 |
| 11일차 | 관리자 | 사용자 관리 | 사용자 관리 (등록·수정 팝업 포함) (UAM_USER_MGT, UAM_USER_POP, UAM_USER_EDIT) 3/3 | FE1·BE1 | 비밀번호 초기화·엑셀 → 권한·접근 이력 기록 |
| 11일차 | 관리자 | 조직 관리 | 부서 관리 (UOM_DEPT_MGT) 3/3 | FE2·BE2 | 겸직·엑셀 → 테스트 통과 |
| 12일차 | 관리자 | 사용자 관리 | 사용자그룹 관리 (UAM_USER_GRP) 1/2 | FE1·BE1 | 그룹 CRUD·트리 → 순환 구조 차단 |
| 12일차 | 관리자 | 조직 관리 | 사원 관리 (등록·수정 팝업 포함) (UOM_EMP_MGT, UOM_EMP_POP, UOM_EMP_EDIT) 1/2 | FE2·BE2 | 목록·검색·상세 → 마스킹 확인 |
| 13일차 | 관리자 | 사용자 관리 | 사용자그룹 관리 (UAM_USER_GRP) 2/2 | FE1·BE1 | 구성원 추가·기간·CSV → 저장 결과 일치 |
| 13일차 | 관리자 | 조직 관리 | 사원 관리 (등록·수정 팝업 포함) (UOM_EMP_MGT, UOM_EMP_POP, UOM_EMP_EDIT) 2/2 | FE2·BE2 | 등록·수정 → 사번 중복·필수값 검증 |
| 14일차 | 관리자 | 사용자 관리 | 사용자 변경 이력 (UAM_USER_HIST) | FE1·BE1 | 조회 조건·상세·CSV → 변경 작업이 이력에 남음 |
| 14일차 | 관리자 | 조직 관리 | 직급·직책 관리 (UOM_POS_MGT) | FE2·BE2 | CRUD·정렬 → 사용 중 항목 삭제 차단 |
| 15일차 | 관리자 | 기준정보 관리 | 거래처 관리 (CIM_BP_MGT) 1/2 | FE1·BE1 | 목록·상세·담당자 조회 → 사업자번호 검증·중복 차단 (테이블 DDL 승인 선행) |
| 15일차 | 관리자 | 조직 관리 | 인사발령 관리 (UOM_APPT_MGT) 1/3 | FE2·BE2 | 발령 대상·내용 등록 → 유효일 검증 |
| 16일차 | 사용자 | 조직조회 | 조직도 (CDV_ORG_DIR) | FE1·BE1 | 조직 트리·구성원 조회 → 비공개 항목 미노출 |
| 16일차 | 관리자 | 조직 관리 | 인사발령 관리 (UOM_APPT_MGT) 2/3 | FE2·BE2 | 발령 반영·권한 영향 → 반영 결과 확인 |
| 17일차 | 사용자 | 조직조회 | 임직원 찾기 (CDV_ORG_ADDR) | FE1·BE1 | 검색·상세 → 개인정보 노출 범위 확인 |
| 17일차 | 관리자 | 조직 관리 | 인사발령 관리 [겸직 탭] (UOM_APPT_MGT ← UOM_CONCURRENT_MGT) 3/3 | FE2·BE2 | 겸직 등록·종료·기간 → 중복 겸직 차단 |
| 18일차 | 관리자 | 기준정보 관리 | 거래처 관리 (CIM_BP_MGT) 2/2 | FE1·BE1 | 등록·수정·사용중지·엑셀 → 기준정보 변경 이력에 남음 |
| 18일차 | 관리자 | 조직 관리 | 인사변경 이력 (UOM_HIST) · 휴직·복직·퇴사 [인사발령 탭] (UOM_LEAVE_MGT) | FE2·BE2 | 이력 조회, 휴직·복직·퇴사 처리 → 계정 상태 연동 확인 |
| **S3 결재·근무·마이** (11일 소요) | | | | | |
| 19일차 | 사용자 | 전자결재 | 기안 작성 (APR_REQ_SUB) 1/3 | FE1·BE1 | 양식·임시저장 → 재진입 시 복원 |
| 19일차 | 사용자 | 홈 | 사용자 홈 (MYW_DASH_MAIN) 1/2 | FE2·BE2 | 카드·바로가기 실데이터 → 영역별 오류 분리 |
| 20일차 | 사용자 | 전자결재 | 기안 작성 (APR_REQ_SUB) 2/3 | FE1·BE1 | 결재선·긴급 → 본인·퇴직자 제외 |
| 20일차 | 사용자 | 홈 | 사용자 홈 (MYW_DASH_MAIN) 2/2 | FE2·BE2 | 결재 대기·근태·일정 요약 → 건수 일치, 빈 상태·오류 확인 |
| 21일차 | 사용자 | 전자결재 | 기안 작성 (APR_REQ_SUB) 3/3 | FE1·BE1 | 상신·첨부 → 파일 제한·중복 상신 차단 |
| 21일차 | 관리자 | 관리자 홈 | 관리자 홈·대시보드 (DASHBOARD) | FE2·BE2 | 지표·최근 이력 API → 권한별 표시 확인 (관리자용 설계서 작성 필요 [확인 필요]) |
| 22일차 | 사용자 | 전자결재 | 결재 대기 (APR_BOX_WAIT) 1/3 | FE1·BE1 | 목록·상세 → 본인 결재 건만 조회 |
| 22일차 | 사용자 | 근태휴가 | 출퇴근 등록 (MYW_ATT) | FE2·BE2 | 출근·퇴근·이력 → 중복 등록 차단 |
| 23일차 | 사용자 | 전자결재 | 결재 대기 (APR_BOX_WAIT) 2/3 | FE1·BE1 | 승인·반려 → 상태 전이·동시 처리 검증 |
| 23일차 | 사용자 | 근태휴가 | 휴가 신청 (MYW_LEAVE) 1/2 | FE2·BE2 | 잔여 연차·신청·취소 → 결재 연계 확인 |
| 24일차 | 사용자 | 전자결재 | 결재 대기 (APR_BOX_WAIT) 3/3 | FE1·BE1 | 일괄 승인·의견·첨부 확인 → 긴 목록·모바일 폭에서 사용성 확인 |
| 24일차 | 사용자 | 근태휴가 | 휴가 신청 (MYW_LEAVE) 2/2 | FE2·BE2 | 반차·기간 겹침·반려 후 재신청 → 잔여일 일치 (원천 [확인 필요]) |
| 25일차 | 사용자 | 전자결재 | 결재 현황 (APR_BOX_DONE) 1/2 | FE1·BE1 | 상태별 조회·검색 → 소유권 확인 |
| 25일차 | 사용자 | 일정관리 | 일정관리 (MYW_TODO_CAL) | FE2·BE2 | 일정·할 일 CRUD → 타인 일정 접근 차단 |
| 26일차 | 사용자 | 전자결재 | 결재 현황 (APR_BOX_DONE) 2/2 | FE1·BE1 | 회수·재상신 → 허용 상태 검증 |
| 26일차 | 사용자 | 업무지원 | 회의실 예약 (USR_MEET_RSV) | FE2·BE2 | 예약·취소 → 시간 겹침 차단 |
| 27일차 | 사용자 | 전자결재 | 결재선·대결 관리 (APR_LINE_MGT) | FE1·BE1 | 결재선 저장·대결 기간 → 기안에 반영 |
| 27일차 | 사용자 | 업무지원 | 서비스 신청 (MYW_SVC_REQ) | FE2·BE2 | 신청·상태 조회 → 결재 동기화 확인 |
| 28일차 | 관리자 | 전자결재 관리 | 결재 기준 관리 (팝업 포함) (APR_CFG, CSM_APPR_POP) 1/2 | FE1·BE1 | 준비 화면 구현 범위 결정 → 결정 기록·착수 범위 확정 |
| 28일차 | 사용자 | 마이페이지 | 내 정보·비밀번호 변경 (MYW_PROF_MGT, MYP_PWD) | FE2·BE2 | 정보 수정·비밀번호 → 정책 검증 |
| 29일차 | 관리자 | 전자결재 관리 | 결재 기준 관리 (팝업 포함) (APR_CFG, CSM_APPR_POP) 2/2 | FE1·BE1 | 결재 기준 저장·적용 기간 → 기안 결재선에 반영 확인 |
| 29일차 | 사용자 | 마이페이지 | 내 권한·접속 이력, 내 신청 이력 (MYW_PROF_AUTH, MYP_HIST) | FE2·BE2 | 본인 이력 조회 → 타인 조회 차단 |
| **S4 소통·콘텐츠·문서** (11일 소요) | | | | | |
| 30일차 | 사용자 | 소통관리 | 공지사항 (CMN_NOTI_VIEW) | FE1·BE1 | 목록·상세·첨부 → 대상·기간 제한 확인 |
| 30일차 | 관리자 | 콘텐츠·알림 관리 | 공지사항 관리 (CSM_NOTI_MGT) 1/2 | FE2·BE2 | 등록·수정·예약 게시 → 상태 전이 확인 |
| 31일차 | 사용자 | 소통관리 | 게시판 (CMN_BRD_POST) 1/3 | FE1·BE1 | 목록·작성·수정 → 게시판 권한·XSS 확인 |
| 31일차 | 관리자 | 콘텐츠·알림 관리 | 공지사항 관리 (CSM_NOTI_MGT) 2/2 | FE2·BE2 | 대상 지정·첨부·열람 현황 → 사용자 화면 반영 |
| 32일차 | 사용자 | 소통관리 | 게시판 (CMN_BRD_POST) 2/3 | FE1·BE1 | 댓글·첨부 → 본인만 수정·삭제 |
| 32일차 | 관리자 | 콘텐츠·알림 관리 | 게시판 관리 (CSM_BRD_MGT) 1/2 | FE2·BE2 | 게시판 정책 설정 → 읽기·쓰기 권한 반영 |
| 33일차 | 사용자 | 소통관리 | 게시판 (CMN_BRD_POST) 3/3 | FE1·BE1 | 검색·페이징·임시저장 → 입력 유실 방지, 예외 확인 |
| 33일차 | 관리자 | 콘텐츠·알림 관리 | 게시판 관리 (CSM_BRD_MGT) 2/2 | FE2·BE2 | 게시물 조치 → 사유·이력 기록 |
| 34일차 | 사용자 | 소통관리 | 문의하기(Q&A) (CMN_HELP) | FE1·BE1 | 등록·답변 조회 → 본인 문의만 조회 |
| 34일차 | 관리자 | 콘텐츠·알림 관리 | 통합 파일 관리·업로드 정책 (CSM_FILE_MGT, CSM_FILE_POL) | FE2·BE2 | 확장자·용량 정책, 파일 조치 → 경로 조작 차단 |
| 35일차 | 사용자 | 소통관리 | 자주 묻는 질문(FAQ) (CMN_FAQ) | FE1·BE1 | 검색·분류 → 게시 상태 반영 |
| 35일차 | 관리자 | 콘텐츠·알림 관리 | 게시판 관리 [FAQ·Q&A 탭] (CSM_BRD_MGT ← CSM_FAQ_QNA_MGT) 1/2 | FE2·BE2 | FAQ CRUD·문의 답변 → 사용자 화면 반영 |
| 36일차 | 사용자 | 커뮤니티 | 설문조사 (CMN_SURVEY) | FE1·BE1 | 응답·임시저장·제출 → 중복 제출 차단 |
| 36일차 | 관리자 | 콘텐츠·알림 관리 | 게시판 관리 [FAQ·Q&A 탭] (CSM_BRD_MGT ← CSM_FAQ_QNA_MGT) 2/2 | FE2·BE2 | 답변 상태·알림·공개 여부 → 비공개 문의 미노출 |
| 37일차 | 사용자 | 마이페이지 | 알림함 (CMN_MSG_BOX) | FE1·BE1 | 조회·읽음 처리 → 본인 알림만 표시 |
| 37일차 | 공통 | 콘텐츠·알림 관리 | 게시판 관리 [자료실 탭] · 사내 자료실 (CSM_BRD_MGT ← CSM_LIBRARY_MGT, DOC_FILE_LIB) | FE2·BE2 | 등록·다운로드 → ID 기반 다운로드, 권한 확인 |
| 38일차 | 사용자 | 커뮤니티 | 행사·이벤트 (CDV_ORG_EVENT) | FE1·BE1 | 조회·참여 신청 → 정원·기간 검증 |
| 38일차 | 사용자 | 자료·문서 | 업무 문서함 (DOC_SHR_MGT) | FE2·BE2 | 문서 등록·공유·삭제 → 범위 밖 접근 404 |
| 39일차 | 사용자 | 커뮤니티 | 갤러리 (USR_GALLERY_LIST) | FE1·BE1 | 조회·등록 → 이미지 확장자·크기 제한 |
| 39일차 | 관리자 | 콘텐츠·알림 관리 | 공지사항 관리 [배너·팝업 탭] (CSM_NOTI_MGT ← CSM_BANNER_MGT) | FE2·BE2 | CRUD·게시 기간 → 기간 외 미노출 |
| 40일차 | 사용자 | 업무지원 | 교육관리 (USR_EDU_LIST) | FE1·BE1 | 과정 조회·수강 신청 범위 확정·구현 → 결과 기록 |
| 40일차 | 관리자 | 콘텐츠·알림 관리 | 알림 템플릿 관리 (CSM_MSG_TPL) 1/2 | FE2·BE2 | 템플릿·채널 저장 → 치환값 검증 |
| **S5 기준정보·운영감사** (12일 소요) | | | | | |
| 41일차 | 관리자 | 기준정보 관리 | 시스템 관리·환경설정 (CIM_SYS_MGT, CIM_SYS_CFG) 1/2 | FE1·BE1 | 시스템 CRUD → 비밀값 마스킹 |
| 41일차 | 관리자 | 운영·보안 관리 | 시스템 모니터링 [운영 현황 첫 화면] (OAM_ERR_LOG ← OAM_OPS_STATUS) 1/2 | FE2·BE2 | 지표 조회·갱신 → 미측정 항목 표시, 백업 지표 제외 |
| 42일차 | 관리자 | 기준정보 관리 | 시스템 관리·환경설정 (CIM_SYS_MGT, CIM_SYS_CFG) 2/2 | FE1·BE1 | 환경설정 저장 → 형식 검증·이력 |
| 42일차 | 관리자 | 운영·보안 관리 | 연계 시스템·I/F 이력 (OAM_IF_MGT, OAM_LOG_IF) 1/3 | FE2·BE2 | 원천·이력 조회 → 전문 마스킹 |
| 43일차 | 관리자 | 기준정보 관리 | 로그인보안 정책 (CIM_SEC_POL) | FE1·BE1 | 정책 저장 → 로그인에 반영 확인 |
| 43일차 | 관리자 | 운영·보안 관리 | 연계 시스템·I/F 이력 (OAM_IF_MGT, OAM_LOG_IF) 2/3 | FE2·BE2 | 재처리 접수 → 성공 건 차단·중복 방지 |
| 44일차 | 관리자 | 기준정보 관리 | 공통코드 관리 (CIM_CODE_MGT) 1/3 | FE1·BE1 | 그룹·상세 CRUD → 중복·기간 검증 |
| 44일차 | 관리자 | 운영·보안 관리 | 연계 시스템·I/F 이력 (OAM_IF_MGT, OAM_LOG_IF) 3/3 | FE2·BE2 | 오류 유형·재처리 결과 확인 → 실패 건 추적 가능 |
| 45일차 | 관리자 | 기준정보 관리 | 공통코드 관리 (CIM_CODE_MGT) 2/3 | FE1·BE1 | 엑셀·사용 여부 → 업무 화면 반영 |
| 45일차 | 관리자 | 운영·보안 관리 | 사용자 접속 이력 [접근 차단 탭] (OAM_LOG_LGN ← OAM_LOG_DENY) 1/2 | FE2·BE2 | 기간 검색·다운로드·차단 이력 → 최대 조회 기간·403 기록 확인 |
| 46일차 | 관리자 | 기준정보 관리 | 공통코드 관리 (CIM_CODE_MGT) 3/3 | FE1·BE1 | 참조 화면 영향 확인·정렬 → 사용 중 코드 삭제 차단 |
| 46일차 | 관리자 | 운영·보안 관리 | 사용자 접속 이력 [접근 차단 탭] (OAM_LOG_LGN ← OAM_LOG_DENY) 2/2 | FE2·BE2 | 잠금·차단 사유·엑셀 → 마스킹·다운로드 이력 확인 |
| 47일차 | 관리자 | 기준정보 관리 | 메시지 관리 (CIM_MSG_MGT) | FE1·BE1 | CRUD → 코드 중복 차단 |
| 47일차 | 관리자 | 운영·보안 관리 | 개인정보 접근 이력 (OAM_LOG_PII) | FE2·BE2 | 조회·사유 → 접근 기록 누락 0건 |
| 48일차 | 관리자 | 기준정보 관리 | 공휴일 관리 (CIM_CAL_MGT) | FE1·BE1 | 공휴일·영업일 계산 → 근태·휴가 반영 |
| 48일차 | 관리자 | 운영·보안 관리 | 데이터 변경 감사 (OAM_LOG_AUDIT) | FE2·BE2 | 조회·상세 → 변경 작업 기록 확인 |
| 49일차 | 관리자 | 기준정보 관리 | 기준정보 변경 이력 (CIM_HIST_MGT) | FE1·BE1 | 조회·전후 비교 → 변경이 이력에 남음 |
| 49일차 | 관리자 | 운영·보안 관리 | 시스템 모니터링 (OAM_ERR_LOG) 2/2 | FE2·BE2 | 오류 상세·조치 → 스택·개인정보 미노출 |
| 50일차 | 사용자 | 내 업무 | 거래처 조회·검색 팝업 (MYW_BP_INQ, COM_BP_SEARCH_POP) 1/2 | FE1·BE1 | 조회·등록 요청 → 직원은 수정 불가 확인 |
| 50일차 | 관리자 | 운영·보안 관리 | 배치스케줄 관리 (OAM_BATCH_MGT) 1/2 | FE2·BE2 | 배치 목록·이력 → 상태 표시 정확 |
| 51일차 | 사용자 | 내 업무 | 거래처 조회·검색 팝업 (MYW_BP_INQ, COM_BP_SEARCH_POP) 2/2 | FE1·BE1 | 등록 요청 처리 상태·팝업 연동 → 선택 값 반영 확인 |
| 51일차 | 관리자 | 운영·보안 관리 | 배치스케줄 관리 (OAM_BATCH_MGT) 2/2 | FE2·BE2 | 수동 실행 요청 → 중복 실행 차단 |
| 52일차 | 관리자 | 콘텐츠·알림 관리 | 알림 템플릿 관리 [발송 이력 탭] (CSM_MSG_TPL ← CSM_MSG_HIST) 2/2 | FE1·BE1 | 조회·실패 사유 → 수신자 마스킹 |
| 52일차 | 관리자 | 공통 | 예비 (통합 탭 보완) | FE2·BE2 | 권한설정·겸직·접근 차단 등 통합 탭 결함 보완 |
| **S6 개발자 포털** (5일 소요) | | | | | |
| 53일차 | 개발자 | 개발 홈 | 개발 홈 [내 할 일 탭] (DVP_HOME ← DVP_MY_TASK) | FE1·BE1 | 홈 실데이터·내 할 일 탭 흡수, DVP_DEV_SCHEDULE 삭제·메뉴 정리 → 본인 건만 조회 |
| 53일차 | 개발자 | 명세·카탈로그 | 인터페이스 명세 [이력·테스트 탭] (DVP_IF_DOC ← DVP_DEV_LOG, DVP_MOCK_TEST) 1/2 | FE2·BE2 | 명세 조회·이력 탭 통합 → 접속 정보·민감정보 마스킹 |
| 54일차 | 개발자 | 명세·카탈로그 | 기능·화면 명세 (DVP_FUNC_DOC) | FE1·BE1 | 목록·검색·상세, 화면-설계서 연결 → 링크 오류 0건 |
| 54일차 | 개발자 | 명세·카탈로그 | 인터페이스 명세 [이력·테스트 탭] (DVP_IF_DOC ← DVP_DEV_LOG, DVP_MOCK_TEST) 2/2 | FE2·BE2 | 테스트 탭·기존 주소 이동 → 외부 실호출 없음, 탭별 권한 확인 |
| 55일차 | 개발자 | 명세·카탈로그 | API 명세 (DVP_API_DOC) 1/2 | FE1·BE1 | Swagger(OpenAPI) 연동 방식 확정·표시 → 실제 API와 일치, 운영 비노출 |
| 55일차 | 개발자 | 명세·카탈로그 | 데이터 사전 [검토 탭] (DVP_STD_INQ ← DVP_STD_REVIEW) | FE2·BE2 | 용어 검색·검토 탭 통합 → 검토 권한 확인, DVP_STD_REQ 처리 [확인 필요] |
| 56일차 | 개발자 | 명세·카탈로그 | API 명세 (DVP_API_DOC) 2/2 | FE1·BE1 | 검색·상세 → 비밀값·내부 주소 미노출, 권한 확인 |
| 56일차 | 개발자 | 공통 모듈·가이드 | 공통 UI·모듈 예제 (DVP_UI_KIT) | FE2·BE2 | 현재 폴더 구조·공통 함수 반영 → 경로 오류 0건 |
| 57일차 | 개발자 | 명세·카탈로그 | DB 명세 (DVP_DB_DOC) | FE1·BE1 | 테이블·컬럼 조회·검색 → 권한 없는 조회 차단 |
| 57일차 | 개발자 | 공통 모듈·가이드 | 개발환경·표준 가이드 (DVP_GUIDE) | FE2·BE2 | 내용 최신화 → 새 화면 가이드 링크 확인 |
| **통합 회귀** (3일 소요) | | | | | |
| 58일차 | 공통 | 전체 | 업무 흐름 통합 회귀 | 전원 | 로그인→권한→결재→근태 흐름 점검 → 결함 목록 작성 |
| 59일차 | 공통 | 전체 | 역할별 회귀 | 전원 | 사용자·관리자·개발자 시나리오 → 권한 우회 0건 |
| 60일차 | 공통 | 전체 | 결함 조치·마감 | 전원 | 요구사항 현황표 갱신 → 치명·중대 결함 0건 |

---

# WCPS 일자별 화면 개발 상세 계획
# WCPS 실무 개발 일정 (2027-02-01 ~ 2027-04-28)

문서 상태: 초안(Draft) ➡️ **검토요청(Review)** ➡️ 확정(Confirm)  ｜ 작성일 2026-12-28 ｜ 기준: dev-schedule_v2.md 0장

## 1. 어떻게 개발하나 (공통)

```text
▪ 기술 기준: Spring Boot 3.5.4 · Java 17 · MyBatis · MariaDB · Nginx(/api 프록시) · JWT HttpOnly Cookie
▪ 화면 기준: jQuery · Bootstrap · Tabulator/DataTables(목록) · Select2(선택) · Flatpickr(날짜) · SweetAlert2(확인창) · SheetJS(엑셀), Fetch 공통 함수
           1개
▪ 기능 1개 순서: ① DTO·입력 검증 ➡️ ② Mapper SQL ➡️ ③ Service(트랜잭션·이력) ➡️ ④ Controller(@PreAuthorize) ➡️ ⑤ 화면 JS 호출·결과 처리
           ➡️ ⑥ 테스트
▪ 하루 순서: 09:00 범위 확인 ➡️ 오전 기능 ➡️ 오후 기능 ➡️ 16:30 화면·API 연동 테스트
▪ 담당: 1조(FE1·BE1), 2조(FE2·BE2). FE는 [화면] 줄, BE는 [API]·[서버] 줄을 맡아 같이 진행
★ API·Service·Mapper 이름은 설계서 기준입니다. 소스에 이미 있는 것은 점검·보완합니다. [확인 필요]
※ [DB] 줄이 없는 기능은 설계서 6.3에서 Mapper를 특정하지 못한 것입니다. 착수 때 채웁니다.
```

## 2. 먼저 결정할 것

```text
▪ 5일차 02/05(금) 전: 권한 화면 API 기본 경로 통일 (설계서에 /api/access, /api/amm, /api/admin 혼재)
▪ 15일차 02/23(화) 전: 거래처 테이블(tb_bp 계열) DDL 승인
▪ 18일차 02/26(금) 전: 휴직·복직·퇴사(UOM_LEAVE_MGT) 설계 확인: 별도 설계서 없음
▪ 21일차 03/04(목) 전: 관리자 홈 설계서 작성
▪ 23일차 03/08(월) 전: 휴가 잔여일 원천 결정
▪ 28일차 03/15(월) 전: 결재 기준 관리 구현 범위 결정
▪ 35일차 03/24(수) 전: FAQ·Q&A, 자료실, 배너·팝업 탭 통합 확정
▪ 53일차 04/19(월) 전: 개발자 포털 API(/api/dev) 제안안 승인
▪ 55일차 04/21(수) 전: API 명세 Swagger(OpenAPI) 연동 방식 결정
```

## 3. 기능이 몰리는 날 (하루 20개 이상)

```text
▪ 7일차 02/11(목) 2조 │ 역할 관리 [권한설정 탭] (AMM_ROLE_MGT ← AMM_MENU_AUTH, AMM_PROG_AUTH) │ 20개
▪ 29일차 03/16(화) 2조 │ 내 권한·접속 이력, 내 신청 이력 (MYW_PROF_AUTH, MYP_HIST) │ 21개
▪ 34일차 03/23(화) 2조 │ 통합 파일 관리·업로드 정책 (CSM_FILE_MGT, CSM_FILE_POL) │ 25개
▪ 37일차 03/26(금) 2조 │ 게시판 관리 [자료실 탭] · 사내 자료실 (CSM_BRD_MGT ← CSM_LIBRARY_MGT, DOC_FILE_LIB) │ 29개
▪ 38일차 03/29(월) 2조 │ 업무 문서함 (DOC_SHR_MGT) │ 26개
▪ 40일차 03/31(수) 2조 │ 알림 템플릿 관리 (CSM_MSG_TPL) 1/2 │ 21개
▪ 47일차 04/09(금) 2조 │ 개인정보 접근 이력 (OAM_LOG_PII) │ 25개
▪ 48일차 04/12(월) 1조 │ 공휴일 관리 (CIM_CAL_MGT) │ 22개
▪ 55일차 04/21(수) 2조 │ 데이터 사전 [검토 탭] (DVP_STD_INQ ← DVP_STD_REVIEW) │ 24개
★ 착수 전에 이미 구현된 기능을 확인해, 남은 것이 많으면 앞뒤 날짜로 나누거나 인원을 보강합니다. [확인 필요]
```

## 4. 일자별 개발 일정

---

## S1 인증·공통·권한

### 1일차 · 02/01(월)

```text
▪ 1조 │ 로그인 (LOGIN) 1/2
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: Caps Lock 감지, 비밀번호 보기, 아이디 찾기, 비밀번호 재설정, 재설정 이동, 팝업 공통
 3) 내 정보 조회
    화면: 화면 로드: 200이면 이동(이미 로그인). 401이면 저장 아이디 채움, 포커스, 안내 띠, 공지 조회 / 로그인 성공 이동: 아이디 저장 처리 →
           return_url 검증(같은 출처, /pages/ 또는 /dashboard) → location.replace
    API : GET /api/auth/me  (요청: - (access 쿠키))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) 통합인증(SSO) 로그인
    화면: 사내 통합인증(SSO) 로그인: 화면 이동. return_url은 같은 검증을 거친 값만 붙임
    API : GET /api/auth/sso/login  (요청: query return_url)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) 통합인증 결과 처리
    화면: 목록·상세 영역에 값 표시
    API : GET /api/auth/sso/callback  (요청: query code, state, error)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) 공지 조회
    화면: 공지 조회: 최대 3건. 실패해도 오류 알림 없음
    API : GET /api/auth/notices  (요청: query size (최대 3))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 7) 상세 조회 (notices)
    화면: 공지 열기: 상세 표시, [이전][다음]은 받아 둔 목록 안에서 이동
    API : GET /api/auth/notices/{id}
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 8) 정책 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/auth/policy
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 9) 로그인 이력 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/auth/login-histories  (요청: query 기간, page, size)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 10) 로그인
    화면: 로그인: 검증 → 잠금 → 호출 → 성공 분기(변경 필요/이동) 또는 오류 분기. 실패 시 비밀번호 비움
    API : POST /api/auth/login  (요청: LoginRequest {login_id, password})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 11) 로그인 연장(토큰 갱신)
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/auth/refresh  (요청: - (refresh 쿠키))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 12) 로그아웃
    화면: 로그아웃: 204 → 로그인 화면(?reason=logout)
    API : POST /api/auth/logout
    서버: Service 메서드 이름 정하기 (설계서에 없음)

▪ 2조 │ 메뉴 관리 (AMM_MENU_TREE) 1/3
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [도움말(?)] / [즐겨찾기], [조회] / [초기화], 상태 칩, [메뉴 추가] 맨 위 단계, [메뉴 추가] 같은 단계, [메뉴 추가] 하위, [메뉴 추가] 선택 메뉴
           복사, [위로] / [아래로], [전체펼침] / [전체접기], 상위메뉴 [변경], 연계 이동 3종, 확인창 실행 버튼, [버리고 이동] / 【계속 편집】, [조회] /
           [선택], 검색어 입력, Ctrl+S 저장, 사유 …
 3) 메뉴 트리 (평면)
    화면: 대상시스템 변경 (cboSys): ⑦-6 확인 → GET /api/amm/menus/tree → 선택 해제
    API : GET /api/amm/menus/tree  (요청: 쿼리: sys_id(필수), include_hidden, include_unused)
    서버: MenuAdminService.getTree
[오후]
 4) 메뉴 상세
    화면: 메뉴 선택 (grdMenuTree): ⑦-6 확인 → GET /api/amm/menus/{id} → ④⑤⑥, version 보관
    API : GET /api/amm/menus/{id}  (요청: 경로: id (9자리 메뉴 ID))
    서버: MenuAdminService.getDetail
 5) 코드 확인
    화면: 메뉴코드 벗어남 (txtMenuCode): GET .../code-availability → 입력칸 아래 안내
    API : GET /api/amm/menus/code-availability
    서버: MenuAdminService.checkCode
```

### 2일차 · 02/02(화)

```text
▪ 1조 │ 로그인 (LOGIN) 2/2
[오전]
 1) 재설정 링크 확인
    화면: 목록·상세 영역에 값 표시
    API : GET /api/auth/reset-password/verify  (요청: query token)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 2) 변경 후 계속
    화면: 변경 후 계속: 204 → return_url 이동. 400 규칙 위반, 401 현재 비밀번호 틀림, 409 재사용
    API : PUT /api/auth/password  (요청: PasswordChangeRequest {current_password, new_password})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 3) 메일 받기
    화면: 메일 받기: 202 → 접수 문구, [다시 받기]로 바뀌고 60초 잠금. 429면 남은 초 표시
    API : POST /api/auth/find-id  (요청: {user_nm, email})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 4) 링크 받기
    화면: 링크 받기: 202 → 접수 문구와 2단계(메일 확인) 표시, [다시 받기]로 바뀌고 60초 잠금
    API : POST /api/auth/find-password  (요청: {login_id, email})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) 비밀번호 재설정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/auth/reset-password  (요청: {reset_token, new_password})
    서버: Service 메서드 이름 정하기 (설계서에 없음)

▪ 2조 │ 메뉴 관리 (AMM_MENU_TREE) 2/3
[오전]
 1) 메뉴 등록
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/amm/menus  (요청: 본문: sys_id, parent_menu_id, menu_code, menu_nm, menu_type_code …)
    서버: MenuAdminService.create
 2) 메뉴 수정/이동
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/amm/menus/{id}  (요청: 본문: 등록 항목 + version(필수), 이동·사용중지·잠금 시 change_reason 필수)
    서버: MenuAdminService.update-> MenuService.reparentMenuIds
[오후]
 3) 메뉴 삭제
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : DELETE /api/amm/menus/{id}  (요청: 쿼리: version, reason(2~200자))
    서버: MenuAdminService.delete
```

### 3일차 · 02/03(수)

```text
▪ 1조 │ 통합검색·즐겨찾기·사용자 홈 틀 1/2
[오전]
 1) 권한별 메뉴 표시
    화면: 왼쪽·상단 메뉴를 권한에 맞게 그리기
    서버: 메뉴 조회 API (설계서 목록 없음 [확인 필요])
 2) 통합검색
    화면: 상단 검색 입력 → 결과 목록 → 화면 이동
    서버: 검색 API [확인 필요]
[오후]
 3) 즐겨찾기·최근 메뉴
    화면: 별 아이콘 등록·해제, 최근 방문 목록
    서버: 즐겨찾기 API [확인 필요]
 4) 공통 오류 화면
    화면: 403·404·500 화면과 돌아가기
    서버: Nginx·API 오류 응답 형식 통일

▪ 2조 │ 메뉴 관리 (AMM_MENU_TREE) 3/3
[오전]
 1) 영향 건수
    화면: 목록·상세 영역에 값 표시
    API : GET /api/amm/menus/{id}/impact  (요청: 쿼리: action(DELETE/UNUSE/MOVE), new_parent_id)
    서버: MenuAdminService.getImpact
 2) 변경이력
    화면: [변경이력] (btnHistory): ⑧-3 GET .../{id}/histories?page=1&size=20
    API : GET /api/amm/menus/{id}/histories  (요청: 쿼리: from, to, action_code, page, size)
    서버: MenuAdminService.getHistories
[오후]
 3) 순서저장
    화면: [순서저장] / [되돌리기] (btnSaveSort, btnUndoSort): 상위별 형제 전체 → PATCH /api/amm/menus/sort 1회 / 원복
    API : PATCH /api/amm/menus/sort  (요청: 본문: sys_id, groups[{parent_menu_id, items[{menu_id, version}]}])
    서버: MenuAdminService.sort
```

### 4일차 · 02/04(목)

```text
▪ 1조 │ 통합검색·즐겨찾기·사용자 홈 틀 2/2
[오전]
 1) 즐겨찾기·최근 메뉴 마무리
    화면: 순서 변경·빈 상태 처리
    서버: 즐겨찾기 API [확인 필요]
[오후]
 2) 사용자 홈 틀
    화면: 카드 영역 배치, 영역별 로딩·오류 분리
    서버: 영역별 API 연결 자리 마련

▪ 2조 │ 프로그램 관리 (AMM_PROG_MGT) 1/3
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [즐겨찾기], [초기화], [상세조건 v], 시스템, [<< 목록 접기], 페이징, [신규등록], [복사], 유형, [전체선택]/[조회 만], [직접 추가], [선택
           삭제], 경로/메서드 셀, 【저장】, [취소], 【추가】(API 찾기), 이동 링크, 【사용중지】/【 삭제】(확인), [도움말]
 3) 상세 조회 (programs)
    화면: 목록·상세 영역에 값 표시
    API : GET /api/amm/programs/{id}  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) apis 조회
    화면: 목록 행 (grdProg): 미저장 변경 있으면 확인창 → GET /{id}와 GET /{id}/apis 병렬 호출 → ③④⑤ 갱신
    API : GET /api/amm/programs/{id}/apis  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 5) menus 조회
    화면: [3 연결 메뉴] 탭 (tabLinkedMenu): GET /api/amm/programs/{id}/menus 후 탭 안에 표시. ⑧-2의 [연결 메뉴 보기]도 이 탭을 엶
    API : GET /api/amm/programs/{id}/menus  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) 이력 조회
    화면: [변경이력] 탭 (tabHistory): GET /api/amm/programs/{id}/histories 후 탭 안에 표시 [확인 필요]
    API : GET /api/amm/programs/{id}/histories  (요청: page, size)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 7) check-code 조회
    화면: 프로그램ID (txtProgCode): 형식 검사 후 GET /api/amm/programs/check-code 중복 확인 [확인 필요]
    API : GET /api/amm/programs/check-code  (요청: sys_id, program_code)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 8) api-catalog 조회
    화면: [API 찾기] (btnApiSearch): ⑦-1 오픈 → GET /api/amm/programs/api-catalog [확인 필요]
    API : GET /api/amm/programs/api-catalog  (요청: sys_id, http_method, path, unmapped_only)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
```

### 5일차 · 02/05(금)

```text
▪ 1조 │ 역할 관리 (AMM_ROLE_MGT) 1/2
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [즐겨찾기], [도움말], [초기화], [상세조건], [신규], 페이지/건수, 탭 전환, 하위 전환, [목록 접기], 매트릭스 체크, [기본값 적용], [되돌리기],
           [메뉴 권한 기준 맞춤], [+그룹 추가], [해제], [사용자그룹 관리 이동], 범위 선택, 기본 권한 체크, [전체선택]/[조회 전용]/[되돌리기],
           【저장】, [취소], 【추가】
 3) 역할 목록
    화면: 대상시스템 (cboSys): 미저장 확인 → GET /api/amm/roles?sys_id= 1페이지 재조회 / [조회] (btnSearch): 검색어 길이 검증 → GET /api/amm/roles
           (sys_id, role_code, role_nm, use_yn, page)
    API : GET /api/access/roles  (요청: RoleSearchRequest)
    서버: RoleService.getRoles
    DB  : selectRoleList/selectRoleCount (tb_author_grp tb_user_author tb_user_grp_author tb_user_grp_map)
 4) 역할 선택
    화면: 목록·상세 영역에 값 표시
    API : GET /api/access/roles/options  (요청: 없음)
    서버: RoleService.getRoleOptions
    DB  : selectRoleList/selectRoleCount (tb_author_grp tb_user_author tb_user_grp_author tb_user_grp_map)
 5) 역할 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/access/roles/{id}  (요청: 경로 id)
    서버: RoleService.getRole
    DB  : selectRoleDetail (tb_author_grp)
 6) 코드 중복확인
    화면: [중복확인] (btnCheckCode): GET /api/amm/roles/code-availability?sys_id=&role_code= [확인 필요]
    API : GET /api/access/roles/code-availability  (요청: code)
    서버: RoleService.isRoleCodeAvailable
    DB  : countRoleCode (tb_author_grp)
 7) API 권한 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/access/roles/{id}/api-permissions  (요청: 경로 id)
    서버: ProgramService.getApiPermissions
    DB  : selectApiAuthList (tb_prog_api tb_api_author)
 8) 그룹 역할 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/user-groups/{id}/auth-groups  (요청: group id, page)
    서버: UserGroupService.searchAuthLinks
[오후]
 9) 변경이력 공통
    화면: 목록·상세 영역에 값 표시
    API : GET /api/operation/master-change-histories  (요청: code=ROLE, page)
    서버: HistoryService.getMasterChanges
    DB  : selectRoleHistList (tb_audit_log)
 10) 매트릭스 조회
    화면: [검색] (btnApiSearch): GET /api/amm/programs + GET /api/amm/roles/{id}/matrix 결합
    API : GET /api/amm/roles/{id}/matrix  (요청: 경로 id)
    서버: 사용안함
 11) 할당 사용자
    화면: 인원 링크 (lnkUserCnt): ⑧-1 오픈 → GET /api/amm/roles/{id}/users?keyword=&page= / [검색]/[엑셀] (btnImpactSearch / btnImpactExcel): GET
           /api/amm/roles/{id}/users 재조회 / 명단 다운로드(마스킹)
    API : GET /api/amm/roles/{id}/users  (요청: 검색 조건)
    서버: 사용안함
 12) 변경이력
    화면: [조회] (btnHistSearch): GET /api/amm/roles/{id}/histories?from_date=&to_date=&page=
    API : GET /api/amm/roles/{id}/histories  (요청: 기간, page, size)
    서버: 사용안함
    DB  : selectRoleHistList (tb_audit_log)
 13) 메뉴 트리
    화면: 목록·상세 영역에 값 표시
    API : GET /api/access/systems/{sysId}/menus  (요청: sysId, keyword)
    서버: MenuService.getMenuTree
    DB  : selectMenuAuthMatrix (tb_menu tb_menu_author)
 14) 프로그램 목록
    화면: [검색] (btnApiSearch): GET /api/amm/programs + GET /api/amm/roles/{id}/matrix 결합
    API : GET /api/access/programs  (요청: ProgramSearchReq)
    서버: ProgramService.getPrograms
 15) 영향도
    화면: 목록·상세 영역에 값 표시
    API : GET /api/amm/roles/{id}/impact  (요청: 경로 id)
    서버: 사용안함
 16) 역할 등록
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/access/roles  (요청: RoleSaveRequest)
    서버: RoleService.createRole
    DB  : insertRole/updateRole (tb_author_grp)

▪ 2조 │ 프로그램 관리 (AMM_PROG_MGT) 2/3
[오전]
 1) programs 등록
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/amm/programs  (요청: sys_id, program_code, program_nm, type, screen_url, supp_*_yn, use_yn, apis[])
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 2) 수정 (programs)
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/amm/programs/{id}  (요청: 수정 필드 + version + apis[](전체 교체, 행별 version), use_yn=N이면 reason)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 3) 영향도 확인
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/amm/programs/{id}/impact  (요청: supp_*_yn 6종(바꿀 값), removed_api_ids[])
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 4) 중복확인(직접 입력)
    화면: [중복확인](직접 입력) (btnPopCheckRoute): POST /api/amm/programs/route-check → 소유 프로그램 있으면 안내 [확인 필요]
    API : POST /api/amm/programs/route-check  (요청: sys_id, http_method, api_path_pattern, exclude_program_id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) 삭제 (programs)
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : DELETE /api/amm/programs/{id}  (요청: version, reason)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
```

### 6일차 · 02/10(수)

```text
▪ 1조 │ 역할 관리 (AMM_ROLE_MGT) 2/2
[오전]
 1) 역할 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/access/roles/{id}  (요청: RoleSaveRequest)
    서버: RoleService.updateRole
    DB  : insertRole/updateRole (tb_author_grp)
 2) 메뉴 권한 저장
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/access/roles/{id}/menu-permissions  (요청: MenuPermissionSaveRequest)
    서버: RoleService.saveMenuPermissions
    DB  : insertApiAuth/deleteApiAuth (tb_api_author)
 3) API 권한 저장
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/access/roles/{id}/api-permissions  (요청: ApiPermissionSave Request)
    서버: ProgramService.saveApiPermissions
    DB  : insertApiAuth/deleteApiAuth (tb_api_author)
 4) 직접 할당 변경
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/access/roles/{id}/users  (요청: RoleUserAssignmentRequest)
    서버: UserAuthorityService.updateRoleUsers
 5) 그룹 역할 연결
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/user-groups/{id}/auth-groups  (요청: AuthGroupLink Request)
    서버: UserGroupService.linkAuthGroup
[오후]
 6) 그룹 역할 종료
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PATCH /api/user-groups/{id}/auth-groups/end  (요청: UserGroupBulkEnd Request)
    서버: UserGroupService.endAuthLinks
 7) 역할 복사
    화면: [복사] (btnCopy): ⑧-2 → 중복확인 → POST /api/amm/roles/{id}/copy → 201, 새 역할 선택 / 【복사】 (btnCopyOk): POST
           /api/amm/roles/{id}/copy {role_code, role_nm} → 팝업 닫고 목록 재조회
    API : POST /api/amm/roles/{id}/copy  (요청: RoleCopyRequest)
    서버: 사용안함
    DB  : insertRoleCopy/insertMenuAuthCopy/insertApiAuthCopy (tb_author_grp tb_menu_author tb_api_author)
 8) 매트릭스 저장
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/amm/roles/{id}/matrix  (요청: RoleMatrixReq)
    서버: 사용안함
 9) 역할 삭제
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : DELETE /api/access/roles  (요청: RoleDeleteRequest)
    서버: RoleService.deleteRoles
    DB  : deleteRoleLogical (tb_author_grp)
 10) 역할 엑셀
    화면: [엑셀] (btnExcel): 버튼 잠금 → POST /api/amm/roles/export [확인 필요] → 파일 저장
    API : POST /api/amm/roles/export  (요청: 검색 조건)
    서버: 사용안함

▪ 2조 │ 프로그램 관리 (AMM_PROG_MGT) 3/3
[오전]
 1) 엑셀 내보내기
    화면: [엑셀] (btnExcel): 버튼 잠금 → GET /api/amm/programs/export → 파일 저장 → 잠금 해제
    API : GET /api/amm/programs/export  (요청: 목록 조회 조건 동일)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
```

### 7일차 · 02/11(목)

```text
▪ 1조 │ 권한별 사용자 관리 (AMM_MAP_USR) 1/2
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [도움말(?)] / [즐겨찾기], [상세조건 v], 상태 칩, 탭, 대상 시스템, [이 사용자 권한 복사], 권한그룹 검색, 좌우 체크, [부여 >>], [<< 회수],
           [선택 기간 연장], [사용자그룹 관리로 이동], [메뉴 화면 미리보기], [전체펼침] / [전체접기], [버리고 이동] / 【계속 편집】
 3) 권한 상세
    화면: 사용자 행 (grdUsers): 미저장 확인(⑧-3) → GET .../authorities → ④⑤⑥
    API : GET /api/admin/users/{userId}/authorities
    서버: UserAuthorityAdminService.getAuthorities
 4) 권한그룹 목록
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/systems/{sysId}/role-groups
    서버: UserAuthorityAdminService.getRoleOptions
[오후]
 5) 변경 이력
    화면: [변경이력] (btnHistory): ⑦-3 → GET .../authority-history
    API : GET /api/admin/users/{userId}/authority-history
    서버: UserAuthorityService.getHistory
 6) 일괄 저장
    화면: [취소] / 【저장】 (btnCancel, btnSave): 대기 변경 초기화 / ⑧-1 → PUT .../authorities / 팝업 확인 버튼 (btnSaveConfirm, btnExtendConfirm,
           btnCopyConfirm): PUT .../authorities / 연장 예정 표시 / POST .../user-authority-copies → ⑧-5
    API : PUT /api/admin/users/{userId}/authorities
    서버: UserAuthorityAdminService.saveAuthorities
 7) 일괄회수
    화면: [개인 예외 모두 회수] (btnRevokeAll): ⑧-2 → POST .../revoke-all → 토스트·재조회
    API : POST /api/admin/users/{userId}/authorities/revoke-all
    서버: UserAuthorityAdminService.revokeAll
 8) 권한복사
    화면: 팝업 확인 버튼 (btnSaveConfirm, btnExtendConfirm, btnCopyConfirm): PUT .../authorities / 연장 예정 표시 / POST .../user-authority-copies →
           ⑧-5
    API : POST /api/admin/user-authority-copies
    서버: UserAuthorityAdminService.copyAuthorities

▪ 2조 │ 역할 관리 [권한설정 탭] (AMM_ROLE_MGT ← AMM_MENU_AUTH, AMM_PROG_AUTH)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [? 도움말], [즐겨찾기], 탭, [상세조건] / [조회] / [초기화], 대상시스템 변경, 역할 행 / 인원 / [역할 관리로 이동], [변경이력], [잠금 해제],
           [가져오기], [전체펼침] / [전체접기], [조회만] / [등록·수정까지] / [엑셀 켜기] / [엑셀 끄기], 권한 체크 / 머리글 체크, [엑셀], [모든 권한
           해제], [취소], 【권한 저장】, [버리고 이동] / …
 3) 역할 목록
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/menu-auth/roles  (요청: 쿼리: sys_id, role_type_code(SYS/BIZ), use_yn, keyword(1~50자), page, size)
    서버: MenuAuthService.searchRoles
 4) 시스템 목록
    화면: 목록·상세 영역에 값 표시
    API : GET /api/system/applications  (요청: 쿼리: useYn=Y)
    서버: ApplicationService.getSystems(기존 재사용)
 5) 메뉴 트리
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/systems/{sysId}/menu-tree
    서버: MenuAuthService.getMenuTree
 6) 매트릭스 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/roles/{roleId}/matrix  (요청: Path: roleId)
    서버: MenuAuthService.getMatrix
 7) 보유자 명단
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/roles/{roleId}/holders  (요청: 쿼리: base_date(±1년), keyword, page, size)
    서버: MenuAuthService.getHolders
 8) 변경이력
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/roles/{roleId}/matrix/history
    서버: MenuAuthService.getHistory
 9) 실효 권한 조회(탭2)
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/users/{userId}/effective-authorities
    서버: UserAuthorityAdminService.getEffective (기존 재사용)
 10) 프로그램 목록
    화면: 목록·상세 영역에 값 표시
    API : GET /api/amm/programs
    서버: ProgramService.getPrograms
    DB  : selectApiAuthList (tb_prog, tb_author_prog, tb_menu_prog, tb_author_menu)
[오후]
 11) 점검 요약
    화면: [조회] (btnSearch): 역할 필수 검증 → GET .../api-auths/summary, GET .../api-auths 병렬 호출
    API : GET /api/amm/roles/{id}/api-auths/summary  (요청: 조건)
    서버: ApiAuthService.getSummary
    DB  : selectApiAuthSummary (tb_prog, tb_author_prog, tb_menu_prog, tb_author_menu)
 12) API 권한 목록
    화면: [조회] (btnSearch): 역할 필수 검증 → GET .../api-auths/summary, GET .../api-auths 병렬 호출 / 점검 카드 (pnlCheckSummary): ② 점검 상태
           설정 → 1페이지 GET .../api-auths 재조회
    API : GET /api/amm/roles/{id}/api-auths  (요청: 조건, page)
    서버: ApiAuthService.getList
    DB  : selectApiAuthList (tb_prog, tb_author_prog, tb_menu_prog, tb_author_menu)
 13) 전체 우회 점검
    화면: [전체 역할 우회 점검] (btnBypassAll): GET /api/amm/api-auths/bypass-check?sys_id= → ⑦-2
    API : GET /api/amm/api-auths/bypass-check  (요청: sys_id)
    서버: ApiAuthBypassChecker.checkAll
    DB  : selectBypassByRole (tb_author_grp, tb_author_prog, tb_menu_prog, tb_author_menu)
 14) 매트릭스 저장
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/admin/roles/{roleId}/matrix  (요청: 본문: version(필수), items[{menu_id, actions[]}](변경분, 최대 500), change_reason(엑셀 신규 …)
    서버: MenuAuthService.saveMatrix
 15) 전체초기화
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/admin/roles/{roleId}/matrix/reset
    서버: MenuAuthService.resetMatrix
 16) 시뮬레이션(탭2 )
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/admin/users/{userId}/effective-authorities/simulate
    서버: MenuAuthService.simulate
 17) API 권한 저장
    화면: 【저장】(확인) (btnSaveConfirm): 버튼 잠금 → PUT .../api-auths(changes, reason, updated_at) → ⑧-2 → 재조회
    API : PUT /api/amm/roles/{id}/api-auths
    서버: ApiAuthService.save
 18) 기준 맞춤 미리보기
    화면: [메뉴 권한 기준 맞춤] (btnAlign): POST .../api-auths/align-preview → ⑦-1 → 【반영】 변경 대기 추가
    API : POST /api/amm/roles/{id}/api-auths/align-preview  (요청: sys_id)
    서버: ApiAuthService.previewAlign
 19) 엑셀
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/roles/{roleId}/matrix/excel
    서버: MenuAuthService.exportMatrix
 20) 엑셀
    화면: [엑셀 다운로드] (btnExcel): 버튼 잠금 → POST .../api-auths/export → 파일 저장 → 잠금 해제
    API : POST /api/amm/roles/{id}/api-auths/export  (요청: 조건)
    서버: ApiAuthExcelExporter.export
```

### 8일차 · 02/12(금)

```text
▪ 1조 │ 권한별 사용자 관리 (AMM_MAP_USR) 2/2
[오전]
 1) 권한그룹 진단
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/amm/roles/check  (요청: - (미구현))
[오후]
 2) 엑셀
    화면: [엑셀 다운로드] (btnExcel): ⑧-4 사유 → POST .../export → 파일 저장
    API : POST /api/admin/users/authorities/export
    서버: UserAuthorityAdminService.export

▪ 2조 │ 권한 통합 점검
[오전]
 1) 메뉴 노출 점검
    화면: 역할 3종 계정으로 메뉴·버튼 비교
    서버: 메뉴 권한 데이터 수정
[오후]
 2) 직접 URL·API 차단 점검
    화면: 권한 없는 계정으로 주소·API 직접 호출
    서버: @PreAuthorize 누락 API 보완
```

---

## S2 사용자·조직

### 9일차 · 02/15(월)

```text
▪ 1조 │ 사용자 관리 (등록·수정 팝업 포함) (UAM_USER_MGT, UAM_USER_POP, UAM_USER_EDIT) 1/3
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [초기화], 【신규】, 페이지/건수, [취소]/[목록], [도움말]
 3) 상태 요약
    화면: [조회] (btnSearch): 검색어 길이 검증 → GET /users/summary, GET /users 병렬 호출
    API : GET /api/admin/users/summary  (요청: ③ 조회 조건)
    서버: UserAdminService.getSummary
    DB  : selectUserSummary (tb_user, tb_auth_request)
 4) 목록
    화면: 상태 카드 (pnlStatusSummary): ③ 상태값 설정 → 1페이지로 GET /users 재조회 / 요청 카드는 GET /auth-requests → ⑦-2 / [조회] (btnSearch):
           검색어 길이 검증 → GET /users/summary, GET /users 병렬 호출
    API : GET /api/admin/users
    서버: UserAdminService.getList
    DB  : selectUserList (tb_user, tb_employee, tb_dept, tb_cmmn_code)
 5) 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/users/{id}
    서버: UserAdminService.getDetail
    DB  : selectUserDetail (tb_user, tb_employee)
[오후]
 6) ID 중복
    화면: [중복확인] (btnCheckId): GET /users/login-id-availability?login_id= → 결과 문구, 통과 표시
    API : GET /api/admin/users/login-id-availability  (요청: login_id)
    서버: UserAdminService.checkLoginId
    DB  : countLoginId (tb_user)
 7) 사원 후보
    화면: [찾기] 연결 사원 (btnFindEmp): ⑦-1 → GET /users/employee-candidates → 선택
    API : GET /api/admin/users/employee-candidates  (요청: keyword)
    서버: UserAdminService.empCandidates
    DB  : selectEmployeeCandidates (tb_employee, tb_user)
 8) 마스킹 해제
    화면: [마스킹 해제] (btnUnmask): 사유 입력 → GET /users/{id}/pii?purpose_desc= → 30초 표시 후 재마스킹
    API : GET /api/admin/users/{id}/pii  (요청: purpose_desc)
    서버: UserPiiService.unmask
 9) 요청 목록
    화면: 상태 카드 (pnlStatusSummary): ③ 상태값 설정 → 1페이지로 GET /users 재조회 / 요청 카드는 GET /auth-requests → ⑦-2
    API : GET /api/admin/auth-requests  (요청: type, status)
    서버: UserAuthRequestService.list
    DB  : selectUserList (tb_user, tb_employee, tb_dept, tb_cmmn_code)
 10) 팝업: 사용자 등록
    화면: UAM_USER_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 부서 관리 (UOM_DEPT_MGT) 1/3
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [초기화], [+최상위], [+하위부서], [위로]/[아래로], [찾기](상위부서), 그리드 행, 【저장】, [취소], 【선택】(팝업), 【사용중지】(확 인),
           [도움말]
 3) 조직 트리
    화면: [조회] (btnSearch): 조건 검증 → GET /departments/tree → 트리 렌더 → 이전 선택 노드 복원
    API : GET /api/admin/departments/tree
    서버: DeptService.getTree
    DB  : selectDeptTreeList (tb_dept, tb_employee)
[오후]
 4) 부서 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/departments/{id}
    서버: DeptService.getDetail
    DB  : selectDeptDetail (tb_dept, tb_dept_manager, tb_employee)
 5) 소속원
    화면: 트리 노드 (grdDeptTree): 미저장 변경 있으면 확인창 → GET /{id}와 GET /{id}/members 병렬 호출 → ④⑤ 갱신 / 겸직자 포함
           (chkIncludeConcurrent): GET /{id}/members?include_concurrent=Y|N 재조회, 1페이지로 이동
    API : GET /api/admin/departments/{id}/members  (요청: include_concurrent, page)
    서버: DeptService.getMembers
    DB  : selectDeptMemberList (tb_employee, tb_user, tb_user_concurrent_post, tb_cmmn_code)
 6) 변경이력
    화면: [변경이력] (btnHistory): GET /{id}/histories 팝업 또는 UOM_HIST 탭 열기 [확인 필요]
    API : GET /api/admin/departments/{id}/histories  (요청: page, size)
    서버: DeptService.getHistories
    DB  : selectDeptHistoryList (tb_sys_log)
```

### 10일차 · 02/16(화)

```text
▪ 1조 │ 사용자 관리 (등록·수정 팝업 포함) (UAM_USER_MGT, UAM_USER_POP, UAM_USER_EDIT) 2/3
[오전]
 1) 등록
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/admin/users
    서버: UserAdminService.create
    DB  : insertUser (tb_user)
 2) 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/admin/users/{id}
    서버: UserAdminService.update
    DB  : updateUser (tb_user)
 3) 일괄 잠금해제
    화면: [선택 잠금해제] (btnUnlock): ⑧ 확인창 → POST /users/unlock {user_ids, reason} → ⑧-2 결과
    API : POST /api/admin/users/unlock  (요청: user_ids, reason)
    서버: UserAdminService.unlock
    DB  : updateUserUnlock (tb_user)
[오후]
 4) 일괄 사용중지
    화면: [선택 사용중지] (btnSuspend): ⑧ 확인창 → POST /users/suspend {user_ids, reason} → ⑧-2 결과
    API : POST /api/admin/users/suspend  (요청: user_ids, reason)
    서버: UserAdminService.suspend
    DB  : updateUserSuspend (tb_user)
 5) 요청 처리
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PATCH /api/admin/auth-requests/{id}  (요청: status_code)
    서버: UserAuthRequestService.process
    DB  : updateAuthRequestDone (tb_auth_request)

▪ 2조 │ 부서 관리 (UOM_DEPT_MGT) 2/3
[오전]
 1) 부서 등록
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/admin/departments
    서버: DeptService.create
    DB  : insertDept (tb_dept)
 2) 부서 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/admin/departments/{id}
    서버: DeptService.update
    DB  : updateDept (tb_dept)
[오후]
 3) 순서 저장
    화면: [순서저장] (btnSaveOrder): PATCH /departments/order 호출(형제 전체 순서+updated_at) → 토스트 → 트리 재조회
    API : PATCH /api/admin/departments/order  (요청: DeptOrderReq)
    서버: DeptService.saveOrder
    DB  : updateDeptSortOrdr (tb_dept)
 4) 부서 삭제
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : DELETE /api/admin/departments/{id}  (요청: updated_at, reason)
    서버: DeptService.delete
    DB  : deleteDept (tb_dept)
```

### 11일차 · 02/17(수)

```text
▪ 1조 │ 사용자 관리 (등록·수정 팝업 포함) (UAM_USER_MGT, UAM_USER_POP, UAM_USER_EDIT) 3/3
[오전]
 1) 임시 비밀번호
    화면: [임시 비밀번호] (btnPwdReset): 확인창 → POST /users/{id}/password-reset → 발송 완료 토스트
    API : POST /api/admin/users/{id}/password-reset  (요청: reason)
    서버: UserAdminService.resetPwd
    DB  : updateUserPassword (tb_user)
[오후]
 2) 엑셀
    화면: [엑셀] (btnExcel): 버튼 잠금 → POST /users/export → 파일 저장 → 잠금 해제
    API : POST /api/admin/users/export  (요청: ③ 조회 조건)
    서버: UserExcelExporter.export

▪ 2조 │ 부서 관리 (UOM_DEPT_MGT) 3/3
[오전]
 1) 엑셀
    화면: [엑셀] (btnExcel): 버튼 잠금 → GET /departments/export → 파일 저장 → 잠금 해제
    API : GET /api/admin/departments/export  (요청: 트리 조건 동일)
    서버: DeptExcelExporter.export
    DB  : selectDeptExcelList (tb_dept, tb_dept_manager, tb_employee)
```

### 12일차 · 02/18(목)

```text
▪ 1조 │ 사용자그룹 관리 (UAM_USER_GRP) 1/2
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [도움말], [초기화], 인원 클릭, [현재그룹 복사], [신규그룹], 그룹유형 변경, [부서 선택], [범위], [해제], [역할관리 이동], [구성원 추가],
           [선택 제외], [변경이력], [취소], 【추가】, 【저장】, 【n명 제외】
 3) 그룹 목록
    화면: [조회] (btnSearch): 검색어 길이 검증 → GET /user-groups 1페이지 → 첫 행 자동 선택
    API : GET /api/admin/user-groups  (요청: 조건+page,size)
    서버: UserGroupAdminService.getList
    DB  : selectUserGroupList (tb_user_group, tb_user_group_member)
 4) 그룹 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/user-groups/{id}  (요청: path id)
    서버: UserGroupAdminService.getDetail
    DB  : selectUserGroupDetail (tb_user_group, tb_user)
 5) 구성원
    화면: 행 클릭 (grdGroups): 변경 대기 시 버림 확인창 → GET /{id} + GET /{id}/members 병렬 → ⑤ 바인딩 / 페이지/건수 (pagMembers): GET
           /{id}/members?page= (대기 내용 유지)
    API : GET /api/admin/user-groups/{id}/members  (요청: keyword, page)
    서버: UserGroupMemberService.getList
    DB  : selectGroupMembers (tb_user_group_member, tb_user, tb_employee)
 6) 코드 중복
    화면: [중복확인] (btnCheckCode): GET /user-groups/code-availability?group_code= → 결과 문구. 코드 바꾸면 재확인
    API : GET /api/admin/user-groups/code-availability  (요청: group_code)
    서버: UserGroupAdminService.checkCode
 7) 동기화 미리보기
    화면: [지금 동기화] (btnSyncNow): GET /{id}/sync-preview → ⑧-4 → POST /{id}/sync → 구성원 재조회
    API : GET /api/admin/user-groups/{id}/sync-preview
    서버: UserGroupSyncService.diff
[오후]
 8) 삭제 검사
    화면: [그룹 삭제] (btnDelete): GET /{id}/delete-check → 차단이면 ⑧-3 안내만, 가능하면 사유 입력 → DELETE /{id}
    API : GET /api/admin/user-groups/{id}/delete-check
    서버: UserGroupAdminService.check
    DB  : selectDeleteCheck (tb_user_group_member, tb_user_group_auth)
 9) 유효권한
    화면: 모드 탭 (tabMode): 변경 대기 시 버림 확인창 → 탭2면 GET /{id}/effective-perms, GET /{id}/histories / [조회] (btnEffSearch): GET
           /{id}/effective-perms?sys_id=&keyword=&granted_only=
    API : GET /api/admin/user-groups/{id}/effective-perms
    서버: UserGroupAuthorService.effective
    DB  : selectGroupEffectivePerms (tb_user_group_auth, tb_author_menu, tb_author_grp)
 10) 변경 이력
    화면: 모드 탭 (tabMode): 변경 대기 시 버림 확인창 → 탭2면 GET /{id}/effective-perms, GET /{id}/histories / [조회] (btnHistSearch): GET
           /{id}/histories?from=&to=&action_code=&page=
    API : GET /api/admin/user-groups/{id}/histories  (요청: from, to, page)
    서버: UserGroupAdminService.getHist
    DB  : selectGroupHistories (tb_sys_log)
 11) 역할 선택
    화면: [역할 추가] (btnAddRole): ⑦-2 → GET /api/amm/roles?linkable_for_group=Y → 선택 역할 추가 대기
    API : GET /api/amm/roles
    서버: RoleService.getList
 12) 역할 기준 그룹
    화면: 목록·상세 영역에 값 표시
    API : GET /api/amm/roles/{id}/groups
    서버: UserGroupAuthorService.byRole
    DB  : selectGroupRoles (tb_user_group_auth, tb_author_grp)
 13) 등록
    화면: 【저장】 (btnSave): 검증 → ⑧-1 요약 → 신규 POST /user-groups / 수정 PUT /{id} → 토스트, 목록 갱신
    API : POST /api/admin/user-groups  (요청: UserGroupSaveReq)
    서버: UserGroupAdminService.create
    DB  : insertUserGroup (tb_user_group)
 14) 원스톱 저장
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/admin/user-groups/{id}  (요청: SaveReq diff+updated_at)
    서버: UserGroupAdminService.save

▪ 2조 │ 사원 관리 (등록·수정 팝업 포함) (UOM_EMP_MGT, UOM_EMP_POP, UOM_EMP_EDIT) 1/2
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [초기화], 【신규】, 페이지/건수, [취소]/[목록], [도움말]
 3) 현황 요약
    화면: [조회] (btnSearch): 검색어 길이/기간 검증 → GET /employees/summary, GET/employees 병렬 호출
    API : GET /api/admin/employees/summary  (요청: ③ 조회 조건)
    서버: EmployeeService.getSummary
    DB  : selectEmployeeSummary (tb_employee, tb_user)
 4) 목록
    화면: 현황 카드 (pnlEmpSummary): ③ 조건 설정 → 1페이지로 GET /employees 재조회
    API : GET /api/admin/employees  (요청: 조건+page,size,sort)
    서버: EmployeeService.getList
    DB  : selectEmployeeList (tb_employee, tb_dept, tb_cmmn_code, tb_user)
 5) 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/employees/{id}  (요청: path id)
    서버: EmployeeService.getDetail
    DB  : selectEmployeeDetail (tb_employee, tb_dept, tb_user)
[오후]
 6) 예상 사번
    화면: 입사일 변경 (dtpHireDate): GET /employees/next-no?hire_date= → 예상 사번 표시(확정 아님)
    API : GET /api/admin/employees/next-no  (요청: hire_date)
    서버: EmployeeService.peekNo
 7) 마스킹 해제
    화면: [마스킹 해제] (btnUnmask): 사유 입력 → GET /employees/{id}/pii?purpose_desc= → 30초 표시 후 재마스킹
    API : GET /api/admin/employees/{id}/pii  (요청: purpose_desc)
    서버: EmployeePiiService.unmask
 8) 계정 후보
    화면: [기존 계정 연결] (btnLinkAccount): ⑦-1 → GET /employees/{id}/account-candidates → 【연결】 POST /employees/{id}/account-link
    API : GET /api/admin/employees/{id}/account-candidates  (요청: keyword)
    서버: EmpAccountLinkService.candidates
    DB  : selectAccountCandidates (tb_user)
 9) 소속 이력
    화면: [소속/발령 이력] (tabEmpEdit): GET /employees/{id}/assignments → 이력 표(조회 전용)
    API : GET /api/admin/employees/{id}/assignments  (요청: path id)
    서버: EmployeeService.assignments
    DB  : selectEmployeeAssignments (tb_user_transfer, tb_user_concurrent_post, tb_dept)
 10) 팝업: 사원 등록
    화면: UOM_EMP_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 13일차 · 02/19(금)

```text
▪ 1조 │ 사용자그룹 관리 (UAM_USER_GRP) 2/2
[오전]
 1) 복사
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/admin/user-groups/{id}/copy  (요청: group_code, group_nm)
    서버: UserGroupAdminService.copy
 2) 퇴사자 제외
    화면: [퇴사자 일괄제외] (btnExcludeInactive): ⑧-2 → POST /{id}/members/exclude-inactive {reason, updated_at} → 재조회
    API : POST /api/admin/user-groups/{id}/members/exclude-inactive
    서버: UserGroupMemberService.exclude
 3) 규칙 미리보기
    화면: [미리보기] (btnSyncPreview): POST /user-groups/sync-preview {rule} (저장 전 규칙도 가능) → ⑧-4 읽기 전용
    API : POST /api/admin/user-groups/sync-preview  (요청: sync_rule)
    서버: UserGroupSyncService.preview
 4) 동기화
    화면: [지금 동기화] (btnSyncNow): GET /{id}/sync-preview → ⑧-4 → POST /{id}/sync → 구성원 재조회 / 【동기화】 (btnConfirmSync): POST
           /{id}/sync → 결과(편입 n/제외 n) 토스트
    API : POST /api/admin/user-groups/{id}/sync  (요청: base_date, reason)
    서버: UserGroupSyncService.sync
[오후]
 5) 역할 기준 그룹
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/amm/roles/{id}/groups
    서버: UserGroupAuthorService.byRole
 6) 삭제
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : DELETE /api/admin/user-groups/{id}  (요청: updated_at, reason)
    서버: UserGroupAdminService.delete
    DB  : deleteUserGroup (tb_user_group 외)
 7) 엑셀
    화면: [엑셀] (btnExcel): 버튼 잠금 → POST /user-groups/export → 파일 저장 → 잠금 해제
    API : POST /api/admin/user-groups/export  (요청: 조건, reason)
    서버: UserGroupExcelExporter.export

▪ 2조 │ 사원 관리 (등록·수정 팝업 포함) (UOM_EMP_MGT, UOM_EMP_POP, UOM_EMP_EDIT) 2/2
[오전]
 1) 등록
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/admin/employees  (요청: EmpSaveReq)
    서버: EmployeeService.create
    DB  : insertEmployee (tb_employee)
 2) 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/admin/employees/{id}  (요청: EmpUpdateReq)
    서버: EmployeeService.update
    DB  : updateEmployee (tb_employee)
 3) 계정 연결
    화면: [계정 생성] (btnCreateAccount): UAM_USER_POP 열기 → 저장 이벤트(user_id) → POST /employees/{id}/account-link / [기존 계정 연결]
           (btnLinkAccount): ⑦-1 → GET /employees/{id}/account-candidates → 【연결】 POST /employees/{id}/account-link
    API : POST /api/admin/employees/{id}/account-link  (요청: user_id, updated_at)
    서버: EmpAccountLinkService.link
    DB  : updateUserLinkEmployee (tb_user)
 4) 삭제 점검
    화면: [선택 삭제] (btnDelete): POST /employees/delete-check → ⑧ 확인창 → POST /employees/delete {employee_ids, reason} → ⑧-2
    API : POST /api/admin/employees/delete-check  (요청: employee_ids[])
    서버: EmployeeService.checkDelete
[오후]
 5) 일괄 삭제
    화면: [선택 삭제] (btnDelete): POST /employees/delete-check → ⑧ 확인창 → POST /employees/delete {employee_ids, reason} → ⑧-2
    API : POST /api/admin/employees/delete  (요청: employee_ids[], reason)
    서버: EmployeeService.delete
 6) 연결 해제
    화면: [연결 해제] (btnUnlinkAccount): 확인창(사유) → DELETE /employees/{id}/account-link → 토스트, 상세 재조회
    API : DELETE /api/admin/employees/{id}/account-link  (요청: reason)
    서버: EmpAccountLinkService.unlink
    DB  : updateUserUnlinkEmployee (tb_user)
 7) 엑셀
    화면: [엑셀] (btnExcel): 버튼 잠금 → POST /employees/export → 파일 저장 → 잠금 해제
    API : POST /api/admin/employees/export  (요청: ③ 조회 조건)
    서버: EmployeeExcelExporter.export
 8) 팝업: 사원 수정
    화면: UOM_EMP_EDIT 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 14일차 · 02/22(월)

```text
▪ 1조 │ 사용자 변경 이력 (UAM_USER_HIST)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 기간 빠른 선택, 찾기, 초기화, 크게 보기, 추적 로그, 추적ID 복사, 사용자 관리로 이동, 원본 JSON 보기
 3) 이력 목록
    화면: 화면 로드 (-): API(GET histories): URL 파라미터(user_id, from, to, trace_id) 반영 후 목록/요약 동시 조회. 첫 행 자동 선택 / 조회
           (btnSearch): API(GET histories): 클라이언트 검증(기간, 처리자 길이) 후 page=1 조회 + summary 조회. 처리 중 버튼 잠금
    API : GET /api/admin/users/histories  (요청: 기간·대상·구분 등)
    서버: UserHistoryService.getList
 4) 구분별 건수
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/users/histories/summary  (요청: 목록 조건)
    서버: UserHistoryService.summary
    DB  : selectUserHistorySummary (tb_audit_log)
 5) 이력 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/users/histories/{audit_id}  (요청: path audit_id)
    서버: UserHistoryService.getDetail
    DB  : selectUserHistoryDetail (tb_audit_log)
 6) 사용자별 최근
    화면: 화면 로드 (-): API(GET histories): URL 파라미터(user_id, from, to, trace_id) 반영 후 목록/요약 동시 조회. 첫 행 자동 선택 / 조회
           (btnSearch): API(GET histories): 클라이언트 검증(기간, 처리자 길이) 후 page=1 조회 + summary 조회. 처리 중 버튼 잠금
    API : GET /api/admin/users/{id}/histories  (요청: page, size)
    서버: UserHistoryService.byUser
[오후]
 7) 마스킹 해제
    화면: 마스킹 해제 (btnUnmask): API(POST unmask): ⑨-2 사유 입력 → 원문 30초 표시 → 타이머 종료 시 화면 값 재마스킹, 메모리 값 삭제 / 해제 (-):
           API(POST unmask): 사유 검증 → 호출 → 성공 시 팝업 닫고 ⑥ 값 교체. 실패 시 팝업 유지, 오류 문구
    API : POST /api/admin/users/histories/{audit_id}/unmask  (요청: fields, reason)
    서버: UserHistoryService.unmask
 8) 엑셀
    화면: 엑셀 (btnExcel): API(POST export): ⑨-3 사유 입력 → blob 다운로드. 파일명 user-hist_YYYYMMDD_HHmm.xlsx / 다운로드 (-): API(POST export):
           사유 검증 → 호출(처리 중 잠금) → 성공 토스트 "248건을 내려받았습니다."
    API : POST /api/admin/users/histories/export  (요청: 목록 조건+reason)
    서버: UserHistoryService.export
 9) 팝업: 변경 상세
    화면: UAM_USER_HIST_DTL_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 10) 팝업: 마스킹 해제 사유
    화면: UAM_USER_HIST_UNMASK_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 11) 팝업: 엑셀 다운로드 사유
    화면: UAM_USER_HIST_EXPORT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 직급·직책 관리 (UOM_POS_MGT)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [도움말], [초기화], [신규], [위로]/[아래로], 페이지/건수, [취소], [사원 관리 이동], 팝업 [조회], 【사용중지】
 3) 유형 건수
    화면: [조회] (btnSearch): 검색어 길이 검증 → GET /positions/summary, GET /positions 병렬 호출
    API : GET /api/admin/positions/summary  (요청: 조회 조건)
    서버: PositionAdminService.getSummary
    DB  : selectPositionTypeSummary (tb_cmmn_code_grp, tb_cmmn_code)
 4) 목록
    화면: 유형 탭 (tabPosType): 변경 중이면 버림 확인창 → 유형 설정 → GET /positions 1페이지 재조회 / [조회] (btnSearch): 검색어 길이 검증 → GET
           /positions/summary, GET /positions 병렬 호출
    API : GET /api/admin/positions
    서버: PositionAdminService.getList
    DB  : selectPositionList (tb_cmmn_code, tb_uom_position_standard, _sys, tb_sys)
 5) 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/positions/{id}  (요청: path id)
    서버: PositionAdminService.getDetail
    DB  : selectPositionDetail (tb_cmmn_code, tb_uom_position_standard, tb_cmmn_code_attr)
 6) 코드 중복
    화면: [중복확인] (btnCheckCode): GET /positions/code-availability → 결과 문구, 통과 표시. 코드 바꾸면 재확인
    API : GET /api/admin/positions/code-availability  (요청: grp, code_val)
    서버: PositionAdminService.checkCode
    DB  : countPositionCode (tb_cmmn_code)
 7) 사용 현황
    화면: 사용여부 변경 (rdoUseYn): 중지 선택 시 GET /positions/{id}/usages?count_only=Y → 사용 중이면 안내 / [사용현황] (btnUsage): GET
           /positions/{id}/usages → ⑦-1
    API : GET /api/admin/positions/{id}/usages  (요청: status_code, page)
    서버: PositionUsageService.getList
    DB  : selectPositionUsageList (tb_employee, tb_user_concurrent_post, tb_user, tb_dept)
[오후]
 8) 변경 이력
    화면: [변경이력] (btnHistory): GET /positions/{id}/histories → ⑦-2
    API : GET /api/admin/positions/{id}/histories  (요청: from, to, action_code)
    서버: PositionAdminService.getHist
    DB  : selectPositionHistory (tb_uom_position_standard_his)
 9) 등록
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/admin/positions  (요청: PositionSaveReq)
    서버: PositionAdminService.create
    DB  : insertCmmnCode/insertPositionStandard (tb_cmmn_code, tb_uom_position_standard)
 10) 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/admin/positions/{id}  (요청: PositionSaveReq+version)
    서버: PositionAdminService.update
    DB  : updateCmmnCode/updatePositionStandard (tb_cmmn_code, tb_uom_position_standard)
 11) 순서저장
    화면: [순서저장] (btnSaveOrder): PATCH /positions/order {code_grp_code, updated_reason, items[{cmmn_code_id, sort_ordr …
    API : PATCH /api/admin/positions/order  (요청: PositionOrderReq)
    서버: PositionOrderService.save
    DB  : updateCodeSortOrdr (tb_cmmn_code, tb_uom_position_standard)
 12) 사용중지
    화면: [선택 사용중지] (btnSuspendSel): ⑧ 확인창 → PATCH /positions/use {cmmn_code_ids, use_yn:N, valid_to, updated_reason} → ⑧-2 / [사용중지]
           (btnSuspend): ⑧ 확인창(1건) → PATCH /positions/use → ⑧-2
    API : PATCH /api/admin/positions/use  (요청: PositionUseReq)
    서버: PositionAdminService.changeUse
    DB  : updateCmmnCodeUse/updatePositionStandardEnd (tb_cmmn_code, tb_uom_position_standard)
 13) 삭제
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : DELETE /api/admin/positions/{id}  (요청: version, updated_reason)
    서버: PositionAdminService.delete
    DB  : deletePositionSys (tb_uom_position_standard_sys)
 14) 엑셀
    화면: [엑셀] (btnExcel): 버튼 잠금 → POST /positions/export → 파일 저장 → 잠금 해제
    API : POST /api/admin/positions/export  (요청: 목록 조건)
    서버: PositionExcelExporter.export
```

### 15일차 · 02/23(화)

```text
▪ 1조 │ 거래처 관리 (CIM_BP_MGT) 1/2
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [초기화], [+ 신규 등록], [그 거래처 보기], [+ 행 추가], [x] 행 삭제, [취소], [닫기] / Esc
 3) 거래처 목록
    화면: 【조회】 / Enter (btnSearch): 검색어 길이 검사 → page=1 → GET /cim/partners → 주소 조건 갱신
    API : GET /api/cim/partners  (요청: 쿼리: keyword, bp_type_code, use_yn, page, size)
    서버: PartnerAdminService.getList
[오후]
 4) 거래처 상세
    화면: 행 선택 (grdPartner): 작성 중이면 ⑧-4 → GET /cim/partners/{id} → ④⑤⑥ 채움
    API : GET /api/cim/partners/{bp_id}  (요청: 경로: bp_id)
    서버: PartnerAdminService.getDetail
 5) 중복 확인
    화면: 사업자번호 입력 (txtBizRegNo): 10자리 → 검증번호 → GET duplicate-check(300ms)
    API : GET /api/cim/partners/duplicate-check
    서버: PartnerAdminService.checkDuplicate
 6) 변경이력
    화면: [변경이력] (btnHistory): ⑧-3 → GET /{id}/histories
    API : GET /api/cim/partners/{bp_id}/histories
    서버: PartnerAdminService.getHistories

▪ 2조 │ 인사발령 관리 (UOM_APPT_MGT) 1/3
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 화면 탭, 상태 건수, [초기화], 【신규】, 페이지/건수, 발령유형 변경, [취소], 【선택】, [도움말]
 3) 상태 요약
    화면: [조회] (btnSearch): 기간 검증 → GET /appointments/summary, GET /appointments 병렬
    API : GET /api/admin/appointments/summary  (요청: ③ 조회 조건)
    서버: AppointmentService.summary
    DB  : selectTransferSummary (tb_user_transfer, tb_batch_run)
 4) 목록
    화면: [조회] (btnSearch): 기간 검증 → GET /appointments/summary, GET /appointments 병렬
    API : GET /api/admin/appointments  (요청: 조건+page,size)
    서버: AppointmentService.getList
    DB  : selectTransferList (tb_user_transfer, tb_user, tb_employee, tb_dept)
 5) 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/appointments/{id}  (요청: path id)
    서버: AppointmentService.getDetail
    DB  : selectTransferDetail (tb_user_transfer)
 6) 현재 소속
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/users/{id}/assignments  (요청: base_date)
    서버: AppointmentService.assignments
    DB  : selectUserAssignments (tb_user, tb_employee, tb_user_concurrent_post, tb_dept)
[오후]
 7) 휴직 목록
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/leaves  (요청: 조건+page,size)
    서버: LeaveAdminService.getList
    DB  : selectTransferList (tb_user_transfer, tb_user, tb_employee, tb_dept)
 8) 사전 검증
    화면: [사전검증] (btnValidate): POST /appointments/validate → errors[]/warnings[] 표시
    API : POST /api/admin/appointments/validate  (요청: 등록 본문)
    서버: AppointmentValidator.check
 9) 등록
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/admin/appointments  (요청: TransferSaveReq)
    서버: AppointmentService.create
    DB  : insertTransfer (tb_user_transfer)
 10) 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/admin/appointments/{id}  (요청: SaveReq+updated_at)
    서버: AppointmentService.update
    DB  : updateTransfer (tb_user_transfer)
 11) 일괄 취소
    화면: [선택 취소] (btnCancelAppt): ⑧ → POST /appointments/cancel {transfer_ids, reason} → ⑧-2 / [선택 취소] (btnLeaveCancel): 확인창 → POST
           /leaves/cancel {leave_ids, reason}
    API : POST /api/admin/appointments/cancel  (요청: transfer_ids, reason)
    서버: AppointmentService.cancel
```

### 16일차 · 02/24(수)

```text
▪ 1조 │ 조직도 (CDV_ORG_DIR)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [도움말], [임직원 찾기], [찾기] / Enter, 즐겨찾기 칩, [복사](대표 전화), [메일 쓰기], 페이지 이동, [복사](내선/이메일 ), [전화](사무실),
           [번호 보기] / [전화](휴대), [크게 보기], 소속 부서명, 【메일 창 열기】, [주소 복사], [다시 시도]
 3) depts 상세 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/org/depts/{id}  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) favorite-depts 목록 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/org/favorite-depts  (요청: (없음))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) favorite-depts 저장
    화면: 즐겨찾기 별표 (btnFavDept): 칩 목록 즉시 갱신 → PUT /org/favorite-depts(전체 목록+version) → 실패 시 되돌림/안내
    API : PUT /api/portal/org/favorite-depts  (요청: dept_ids[](순서 포함, 최대 10), version)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 6) 팝업: 임직원 프로필(임직원 찾기와 공용)
    화면: CDV_ORG_PROFILE_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 7) 팝업: 휴대전화 번호 보기 확인
    화면: CDV_ORG_MOBILE_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 8) 팝업: 선택 메일 쓰기 확인
    화면: CDV_ORG_MAIL_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 9) 팝업: 도움말
    화면: CDV_ORG_HELP_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 인사발령 관리 (UOM_APPT_MGT) 2/3
[오전]
 1) 즉시적용
    화면: [선택 즉시적용] (btnApplyNow): 확인창 → POST /appointments/apply {transfer_ids, reason} → ⑧-2
    API : POST /api/admin/appointments/apply  (요청: transfer_ids, reason)
    서버: AppointmentApplyService.applyOne
 2) 휴직 등록
    화면: 【신규】 (btnLeaveNew): ⑦ 형식 팝업 → POST /leaves (REQUESTED, [저장 후 승인] 옵션)
    API : POST /api/admin/leaves  (요청: LeaveSaveReq)
    서버: LeaveAdminService.create
    DB  : insertTransfer (tb_user_transfer)
 3) 승인/반려
    화면: [선택 승인] (btnLeaveApprove): 확인창 → POST /leaves/approve {leave_ids} → 결과 요약, 시작일이 오늘이면 즉시 반영
    API : POST /api/admin/leaves/approve  (요청: reject)
    서버: UPDATE
    DB  : updateLeaveDecision (tb_user_leave)
[오후]
 4) 휴직 취소
    화면: [선택 취소] (btnCancelAppt): ⑧ → POST /appointments/cancel {transfer_ids, reason} → ⑧-2 / [선택 취소] (btnLeaveCancel): 확인창 → POST
           /leaves/cancel {leave_ids, reason}
    API : POST /api/admin/leaves/cancel  (요청: leave_ids, reason)
    서버: LeaveAdminService.cancel
 5) 엑셀
    화면: [엑셀] (btnExcel): 버튼 잠금 → POST /appointments/export → 파일 저장 → 잠금 해제
    API : POST /api/admin/appointments/export  (요청: ③ 조회 조건)
    서버: AppointmentExcelExporter.export
```

### 17일차 · 02/25(목)

```text
▪ 1조 │ 임직원 찾기 (CDV_ORG_ADDR)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 화면 로드, [초기화], 최근 검색어 칩, [지우기], 정렬 변경, 보기 전환, [메일 쓰기], [복사v] 메뉴, [조직도], [전화](모바일), 페이지 이동,
           [연락처 전체 복사], 【이 부서로 찾기】, [다시 시도], 뒤로 가기
 3) suggest 목록 조 회
    화면: 검색 입력 (txtKeyword): 0.3초 디바운스 → 이전 요청 취소 → GET /directory/suggest?q= → 목록 표시
    API : GET /api/portal/directory/suggest  (요청: q(2~50자))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) 임직원 검색 상세 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/directory/{id}  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 5) positions 목록 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/org/positions  (요청: type=RANK|DUTY)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) mobile 등록
    화면: [번호 보기] (btnShowMobile): ⑦ → POST /directory/{id}/mobile(CDV_ORG_DIR 공유)
    API : POST /api/portal/directory/{id}/mobile  (요청: purpose_code(CALL|COPY|VIEW))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 7) 팝업: 부서 선택
    화면: CDV_ADDR_DEPT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 8) 팝업: 도움말
    화면: CDV_ADDR_HELP_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 인사발령 관리 [겸직 탭] (UOM_APPT_MGT ← UOM_CONCURRENT_MGT) 3/3
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [초기화], 【겸직 등록】, 페이지/건수, 시작일/종료일, [취소], [도움말]
 3) 현황 요약
    화면: [조회] (btnSearch): 기준일/검색어 검증 → GET .../summary, GET /concurrent-assignments 병렬 호출
    API : GET /api/admin/concurrent-assignments/summary  (요청: ③ 조회 조건)
    서버: ConcurrentService.getSummary
    DB  : selectConcSummary (tb_user_concurrent_post)
 4) 목록
    화면: 현황 카드 (pnlConcSummary): ③ 상태값 설정 → 1페이지로 GET /concurrent-assignments 재조회 / [조회] (btnSearch): 기준일/검색어 검증 → GET
           .../summary, GET /concurrent-assignments 병렬 호출
    API : GET /api/admin/concurrent-assignments  (요청: 조건+page,size)
    서버: ConcurrentService.getList
    DB  : selectConcList (tb_user_concurrent_post, tb_user, tb_employee, tb_dept, tb_cmmn_code)
 5) 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/concurrent-assignments/{id}  (요청: path id)
    서버: ConcurrentService.getDetail
    DB  : selectConcDetail (tb_user_concurrent_post)
 6) 대상자 검색
    화면: [찾기] 대상자 (btnFindTarget): ⑦-1 → GET /concurrent-assignments/targets → 선택 → GET /users/{id}/assignments
    API : GET /api/admin/concurrent-assignments/targets  (요청: dept_id, keyword)
    서버: ConcurrentService.findTargets
    DB  : selectConcTargets (tb_user, tb_employee, tb_dept, tb_user_concurrent_post)
[오후]
 7) 사전검증
    화면: [사전검증] (btnValidate): POST /concurrent-assignments/validate → 오류/경고 목록, 오류 0이면 【저장】 활성
    API : POST /api/admin/concurrent-assignments/validate  (요청: ConcSaveReq)
    서버: ConcurrentValidator.validate
 8) 등록
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/admin/concurrent-assignments  (요청: ConcSaveReq)
    서버: ConcurrentService.create
    DB  : insertConcPost (tb_user_concurrent_post)
 9) 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/admin/concurrent-assignments/{id}  (요청: ConcUpdateReq)
    서버: ConcurrentService.update
    DB  : updateConcPost (tb_user_concurrent_post)
 10) 일괄 해제
    화면: [선택 해제] (btnEnd): ⑧ 확인창 → POST /concurrent-assignments/end {conc_ids, end_date, reason} → ⑧-2
    API : POST /api/admin/concurrent-assignments/end  (요청: conc_ids, end_date)
    서버: ConcurrentService.end
    DB  : updateConcEnd (tb_user_concurrent_post)
 11) 일괄 취소
    화면: [선택 취소] (btnCancelPlan): ⑧ 확인창 → POST /concurrent-assignments/cancel {conc_ids, reason} → ⑧-2
    API : POST /api/admin/concurrent-assignments/cancel  (요청: conc_ids, reason)
    서버: ConcurrentService.cancel
    DB  : updateConcCancel (tb_user_concurrent_post)
 12) 엑셀
    화면: [엑셀] (btnExcel): 버튼 잠금 → POST /concurrent-assignments/export → 파일 저장 → 잠금 해제
    API : POST /api/admin/concurrent-assignments/export  (요청: ③ 조회 조건)
    서버: ConcurrentExcelExporter.export
```

### 18일차 · 02/26(금)

```text
▪ 1조 │ 거래처 관리 (CIM_BP_MGT) 2/2
[오전]
 1) 거래처 등록
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/cim/partners  (요청: 본문: PartnerSaveRequest)
    서버: PartnerAdminService.create
 2) 거래처 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/cim/partners/{bp_id}  (요청: 본문: PartnerSaveRequest + updated_at(필수))
    서버: PartnerAdminService.update
[오후]
 3) 사용 여부
    화면: [사용중지]/[다시 사용] (btnUseToggle): ⑧-1 사유 → PATCH /{id}/use → 재조회
    API : PATCH /api/cim/partners/{bp_id}/use  (요청: 본문: {use_yn, reason, updated_at})
    서버: PartnerAdminService.changeUse
 4) 엑셀
    화면: [엑셀] (btnExcel): ⑧-2 → POST /cim/partners/export → 파일 저장
    API : POST /api/cim/partners/export  (요청: 본문: {reason, keyword, bp_type_code, use_yn})
    서버: PartnerAdminService.export

▪ 2조 │ 인사변경 이력 (UOM_HIST) · 휴직·복직·퇴사 [인사발령 탭] (UOM_LEAVE_MGT)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [즐겨찾기], 탭 전환, 기간 빠른 선택, 사원 찾기, 상세조건, 초기화, 크게 보기, 감사 기록 열기, 시간순 기록 보기, 추적번호 복사, 발령 열기,
           부서 관리 열기 / 사용자 관리 열기, 상세 접기, 원본 데이터 보기
 3) 이력 조회
    화면: 화면 로드 (-): URL 파라미터(tab, dept_id, user_id, from, to, trace_id) 반영 후 해당 탭 목록/요약 동시 조회 (API: GET … / 조회 (btnSearch):
           클라이언트 검증(기간, 처리자 길이) 후 page=1 목록 + summary (API: GET histories). 처리 중 버튼 잠금
    API : GET /api/admin/departments/histories  (요청: from, to, dept_id, include_sub, src_type, kind, actor_keyword, result …)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) 요약 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/departments/histories/summary  (요청: 1번과 같은 조건(page/size/sort 제외))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) 상세 조회 (histories)
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/departments/histories/{audit_id}  (요청: path audit_id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) personnel-histories 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/personnel-histories  (요청: from, to, user_id, dept_id, include_sub, appt_type, src_type, include_canceled …)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 7) 요약 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/personnel-histories/summary  (요청: 5번과 같은 조건)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 8) 상세 조회 (personnel-histories)
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/personnel-histories/{src}/{id}  (요청: path src(appt|emp), id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 9) assignments 조회
    화면: 소속 이력 보기 (btnTimeline): ⑨-3 팝업 (API: GET assignments). 겸직 포함/취소 표시 토글은 화면 필터(재호출 없음)
    API : GET /api/admin/personnel-histories/users/{user_id}/assignments  (요청: include_conc(Y/N))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 10) 상세 조회 (audit)
    화면: 목록·상세 영역에 값 표시
    API : GET /api/oam/logs/audit/{id}
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 11) 개인정보 보기
    화면: 개인정보 보기 (btnUnmask): ⑨-4 사유 → 원문 30초 표시 (API: POST unmask) → 타이머 종료 시 재마스킹, 메모리 값 삭제 / 개인정보 보기
           (btnUnmaskOk): 사유 검증 → 호출 (API: POST unmask) → 성공 시 팝업 닫고 ⑥ 값 교체. 실패 시 팝업 유지, 오류 문구
    API : POST /api/admin/personnel-histories/{src}/{id}/unmask  (요청: {fields[], reason})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 12) 엑셀
    화면: 엑셀 (btnExcel): ⑨-5 사유 → blob 다운로드 (API: POST export). 파일명 org-hist-dept|emp_YYYYMMDD_HHmm.xlsx / 다운로드 (btnExportOk): 사유
           검증 → 호출(처리 중 잠금, API: POST export) → 성공 토스트 "133건을 내려받았습니다."
    API : POST /api/admin/departments/histories/export  (요청: 1번 조건 + {reason})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 13) 엑셀
    화면: 엑셀 (btnExcel): ⑨-5 사유 → blob 다운로드 (API: POST export). 파일명 org-hist-dept|emp_YYYYMMDD_HHmm.xlsx / 다운로드 (btnExportOk): 사유
           검증 → 호출(처리 중 잠금, API: POST export) → 성공 토스트 "133건을 내려받았습니다."
    API : POST /api/admin/personnel-histories/export  (요청: 5번 조건 + {reason})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 14) 팝업: 변경 상세
    화면: UOM_HIST_DTL_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 15) 팝업: 소속 이력
    화면: UOM_HIST_TIMELINE_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 16) 팝업: 개인정보 보기 사유
    화면: UOM_HIST_UNMASK_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 17) 팝업: 엑셀 다운로드 사유
    화면: UOM_HIST_EXPORT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

---

## S3 결재·근무·마이

### 19일차 · 03/02(화)

```text
▪ 1조 │ 기안 작성 (APR_REQ_SUB) 1/3
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 금액 입력, 첨부 [삭제] / [위로][아래로], [미리보기], 【결재 요청】, [결재로/합의로/참조 로 추가], 【결재선 적용】, [결재 현황에서 보기] /
           [새 기안 작성], [닫기](도움말)
 3) 양식 상세 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/approvals/forms/{form_id}  (요청: path form_id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 4) 결재선 추천 조회
    화면: 양식 칩 / 최근 사용: 본문 있으면 ⑨-2 → 템플릿/결재선/첨부 정책 로드 / 기안부서 변경: 자동 결재선 재계산(직접 고친 결재선이 있으면 확인 후
           교체)
    API : GET /api/portal/approvals/line-suggest  (요청: form_id, draft_dept_id, amount)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) 팝업: 결재선 지정(결재선 관리와 공용)
    화면: APR_LINE_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 6) 팝업: 전체 양식 찾기
    화면: APR_FORM_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 사용자 홈 (MYW_DASH_MAIN) 1/2
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 오늘 진행분 재계산, [계산 기준], [연장근무 신청], 결재 숫자, 휴가 숫자 / [휴가 신청], 서비스 숫자 / [서비스 신청], 이력 행, [전체 보기],
           [명단 내려받기], [취소] / Esc, 【정정 신청하러 가기】, [닫기] / Esc
 3) work-dashboard 목록 조회
    화면: 화면 로드: 카드 6종 일괄 조회. 카드별 스켈레톤 → 결과. URL의 week_start 반영 / [새로고침]: 전체 재조회, 기준시각 갱신
    API : GET /api/portal/work-dashboard  (요청: week_start(선택), widgets(선택: WEEK,APPR,LEAVE,SVC,HIST,TEAM), dept_id(선택))
    서버: PortalHomeService.getWorkDashboard
 4) weekly-report 목 록 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/attendance/weekly-report  (요청: week_start (월요일, 필수))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) 근태 목록 조회
    화면: 부서 선택 / 하위 포함: ⑤ 갱신(size=4). 선택값은 sessionStorage에 기억 / 상태 칩: status 조건 추가 조회. 칩 숫자는 바뀌지 않음(전체 기준)
    API : GET /api/portal/dept-members/attendance  (요청: dept_id, base_date, include_sub_yn, status, name, warn_only, page, size, sort)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 6) applications(재 사용) 목록 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/me/applications  (요청: page=1, size=5)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
    DB  : selectRecentApplications
 7) service-requests (재사용) 목록 조 회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/service-requests  (요청: status)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 8) 팝업: 일별 근무 상세
    화면: MYW_DASH_DAY_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 9) 팝업: 부서원 현황 전체
    화면: MYW_DASH_TEAM_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 20일차 · 03/03(수)

```text
▪ 1조 │ 기안 작성 (APR_REQ_SUB) 2/3
[오전]
 1) 임시저장 등록
    화면: 자동 저장: 변경 있을 때만. 실패 시 sessionStorage 보관, 30초 재시도 / [임시저장]: 즉시 저장, "임시저장했습니다" 토스트
    API : POST /api/portal/approvals/drafts  (요청: DraftSaveReq)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 2) 임시저장 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/portal/approvals/drafts/{id}  (요청: DraftSaveReq + version (+force))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 3) 결재 등록
    화면: 【요청 확정】: 잠금 → 201 완료 화면 / 4xx 칸 표시 → 잠금 해제
    API : POST /api/portal/approvals  (요청: SubmitReq(doc_id?, version?, 전 체 본문) + Idempotency-Key)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 4) 임시저장 삭제
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : DELETE /api/portal/approvals/drafts/{id}  (요청: version(query))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) 팝업: 임시저장함
    화면: APR_TEMP_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 6) 팝업: 결재 요청 최종 확인
    화면: APR_SUBMIT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 사용자 홈 (MYW_DASH_MAIN) 2/2
[오전]
 1) 엑셀 내려받기
    화면: 【내려받기】: 200 파일 저장 + 토스트 "명단을 내려받았습니다." / 400 칸 옆 오류
    API : POST /api/portal/dept-members/attendance/export  (요청: {dept_id, base_date, include_sub_yn, status, name, warn_only, reason})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 2) 팝업: 명단 내려받기 사유
    화면: MYW_DASH_EXPORT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
[오후]
 3) 팝업: 주 52시간 계산 기준
    화면: MYW_DASH_RULE_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 21일차 · 03/04(목)

```text
▪ 1조 │ 기안 작성 (APR_REQ_SUB) 3/3
[오전]
 1) 내 결재선 목록 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/approvals/my-lines
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 2) favorite 저장
    화면: 즐겨찾기: 즉시 저장, 칩 목록 갱신, "즐겨찾기에 추가했습니다" 토스트
    API : PUT /api/portal/approvals/forms/{form_id}/favorite  (요청: {fav_yn})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 3) 팝업: 문서 미리보기
    화면: APR_PREVIEW_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 관리자 홈·대시보드 (DASHBOARD)
[오전]
 1) 지표 카드
    화면: 카드 배치·권한별 표시
    서버: 지표 API 범위 확정 [확인 필요]
[오후]
 2) 최근 이력·바로가기
    화면: 목록 5건·화면 이동
    서버: 최근 이력 API [확인 필요]
```

### 22일차 · 03/05(금)

```text
▪ 1조 │ 결재 대기 (APR_BOX_WAIT) 1/3
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [대결 설정 >], [초기화], [선택 일괄 승인], 체크박스, [반려]/[부동의], [전결 승인], [닫기] / Esc, 【확인】
 3) 요약 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/approvals/summary  (요청: box=WAIT (다른 조건 없음))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) 결재 상세 조회
    화면: 행 클릭 / 방향키: ⑦ 미리보기 갱신(분할 보기). 이전 요청은 취소(AbortController) / 행 더블클릭 / Enter: ⑧-1 결재 처리 팝업. 1600px 미만은
           행 클릭도 팝업
    API : GET /api/portal/approvals/{id}  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 5) 양식 목록 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/approvals/forms  (요청: scope=WAIT(내 대기함에 있는 양식 만))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) 내 정보 목록 조 회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/approvals/proxies/me
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 7) unread-count(재 사용) 목록 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/notifications/unread-count  (요청: type=APPROVAL [확인 필요])
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 8) 팝업: 결재 처리
    화면: APR_BOX_ACT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 출퇴근 등록 (MYW_ATT)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [외근/재택 신청하기], [사후 연장 신청], 탭 전환, 행 클릭, [정정 요청], 날짜 칸, [최근 사유], [초기화], 【다시 신청】, [결재 문서 보기],
           [도움말] / F1
 3) 기록 목록 조회
    화면: [지난주] [다음 주] [이번 주]: from=월요일, to=일요일 KST 날짜로 조회
    API : GET /api/portal/attendance/records  (요청: from, to, att_type, page, size, sort)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) monthly 목록 조 회
    화면: [이전 달] [다음 달] [이번 달]: ym=YYYY-MM. 휴일/휴가/근태를 한 번에 받음
    API : GET /api/portal/attendance/monthly  (요청: ym(YYYY-MM))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) ot-limit 목록 조 회
    화면: 구분/일자/시간 변경: 주 52시간 잔여/신청 가능 여부/사전/사후 판정 표시
    API : GET /api/portal/attendance/ot-limit  (요청: req_type_code, work_date, start_hm, end_hm, exclude_req_id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) requests 목록 조 회
    화면: [조회]: 1페이지부터 조회
    API : GET /api/portal/attendance/requests  (요청: ym, req_type_code, status_code, work_date, page, size)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 7) requests 상세 조 회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/attendance/requests/{id}  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 8) 결재선 미리보기 조회
    화면: [결재선 보기]: 양식 ATT_OT/ATT_OUT 기본 결재선과 결재자 직급/부서
    API : GET /api/portal/approvals/line-preview  (요청: form_code)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 9) combo(재사용) 목 록 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/codes/combo  (요청: grp_code=ATT_FIX_REASON / ATT_EARLY_REASON)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 10) requests 등록
    화면: 【신청하기】: 검증 → 잠금 → 201 토스트 "결재를 올렸습니다." → ⑦ 비움, ⑧ 다시 조회, ③ 갱신
    API : POST /api/portal/attendance/requests  (요청: Idempotency-Key, AttReqSave)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 11) 취소
    화면: [취소]: ⑨-5 사유 입력 → 결재 회수/취소 → ⑧ ③ 갱신
    API : POST /api/portal/attendance/requests/{id}/cancel  (요청: ReasonVersionRequest{reason, version})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 12) corrections 등록
    화면: 【정정 요청하기】: 검증 → 잠금 → 201 "정정 요청을 올렸습니다." → 팝업 닫기, ⑤ 행 "정정 결재중"
    API : POST /api/portal/attendance/corrections  (요청: Idempotency-Key, AttFixSave)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 13) 엑셀 내려받기
    화면: [월간 엑셀]: 본인 해당 월 xlsx. 실패 시 "엑셀을 만들지 못했습니다. 다시 시도해 주세요."
    API : GET /api/portal/attendance/export  (요청: ym)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 14) 팝업: 출퇴근 정정 요청
    화면: MYW_ATT_FIX_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 15) 팝업: 일자 상세
    화면: MYW_ATT_DAY_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 16) 팝업: 신청 상세·반려 사유
    화면: MYW_ATT_REQ_DTL_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 23일차 · 03/08(월)

```text
▪ 1조 │ 결재 대기 (APR_BOX_WAIT) 2/3
[오전]
 1) 결재 처리
    화면: 【승인】/【동의】: action=APPROVE, line_id, version, comment. 성공 토스트 → 자동 다음 문서 → ③⑥ 갱신 / 【반려하기】: 사유 5~500자 검증
           → 확인창 → action=REJECT. 400이면 칸 옆 오류
    API : POST /api/portal/approvals/{id}/actions  (요청: ActionRequest{action, line_id, version, comment} + Idempotency-Key)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 2) 일괄 처리
    화면: 【n건 승인】: 버튼 잠금 → 진행 막대 → ⑨-2 결과. 성공 건 목록에서 제거
    API : POST /api/portal/approvals/actions/bulk  (요청: items[{id, line_id, version}], comment, confirm_unread_yn + Idempotency-Key)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 3) 팝업: 일괄 승인 확인
    화면: APR_BULK_CONFIRM_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 휴가 신청 (MYW_LEAVE) 1/2
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [최근 사유] 칩, 【신청하기】, [초기화], [돌아가서 고치기] / Esc, [취소] / [취소 요청], [다시 신청], [결재 문서 보기], [도움말] / F1, 작성 중
           이탈
 3) 휴가 목록 조회
    화면: [조회](필터 변경): 1페이지부터 조회, 조건은 URL 쿼리와 동기화(뒤로 가기 유지)
    API : GET /api/portal/leaves  (요청: base_year, status_code, leave_type_code, page, size, sort)
    서버: LeaveService.listMine
 4) 일수 계산 조회
    화면: 종류/기간/대리자 변경: 차감 일수/제외 내역/잔여/겹침/연도 나눔/대리자 부재 표시, 버튼 활성 판정
    API : GET /api/portal/leaves/calc  (요청: leave_type_code, half_day_code, sub_type_code, start_date, end_date …)
    서버: LeaveService.calc
 5) 휴가 상세 조회
    화면: 행 클릭 / [반려 사유]: ⑤-3 상세(일자별 차감, 결재 이력, 반려 의견)
    API : GET /api/portal/leaves/{id}  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 6) 달력 조회
    화면: [달력]: ⑤-5 열기(현재 달 앞뒤 1개월 휴일/내 휴가), 【이 기간으로】 시 기간 채움
    API : GET /api/portal/leaves/calendar  (요청: from, to (최대 93일))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 7) 휴가 등록
    화면: 【결재 요청하기】: Idempotency-Key, expected_deduct_days 전송 → 201 토스트 → ② ④ 갱신, ③ 비움
    API : POST /api/portal/leaves  (요청: Idempotency-Key, LeaveApplyReq)
    서버: LeaveService.create
 8) 취소
    화면: 【휴가 신청 취소】 / 【취소 요청하기】: {reason, version} → 200 result에 따라 토스트 → ② ④ 갱신
    API : POST /api/portal/leaves/{id}/cancel  (요청: ReasonVersionRequest{reason, version})
    서버: LeaveService.cancel
 9) 팝업: 신청 취소·취소 요청
    화면: MYW_LEAVE_CANCEL_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 10) 팝업: 신청 상세·반려 사유
    화면: MYW_LEAVE_DTL_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 24일차 · 03/09(화)

```text
▪ 1조 │ 결재 대기 (APR_BOX_WAIT) 3/3
[오전]
 1) print 목록 조회
    화면: [인쇄]: 인쇄용 HTML 새 창 → window.print(). 감사 PRINT
    API : GET /api/portal/approvals/{id}/print  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 2) preview 목록 조 회
    화면: 첨부 [미리보기]: ⑩ 열기. 1쪽부터 이미지 로드, 다음 쪽은 넘길 때 요청 / 쪽 이동 / 확대: PageUp/PageDown 쪽 이동, +/- 확대. 워터마크는 서버
           합성
    API : GET /api/com/files/{id}/preview  (요청: page(1부터), doc_id(권한 확인용))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 3) 팝업: 첨부 미리보기
    화면: APR_FILE_VIEW_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 휴가 신청 (MYW_LEAVE) 2/2
[오전]
 1) 엑셀 내려받기
    화면: [엑셀]: 본인 기준연도 xlsx. 실패 시 "엑셀을 만들지 못했습니다. 다시 시도해 주세요."
    API : GET /api/portal/leaves/export  (요청: base_year)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 2) 정책 목록 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/files/policies  (요청: biz_type=LEAVE_EVID)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 3) 팝업: 기간 선택 달력
    화면: MYW_LEAVE_DATE_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 25일차 · 03/10(수)

```text
▪ 1조 │ 결재 현황 (APR_BOX_DONE) 1/2
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 【새 기안 작성】, [회수불가 (i)], [휴가 재신청 >], [다시 시도]
 3) pdf 목록 조회
    화면: [PDF 저장] / [인쇄]: GET /{id}/pdf(신규) / 인쇄 전용 화면. 감사 로그 PRINT
    API : GET /api/portal/approvals/{id}/pdf
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 4) 팝업: 문서 상세
    화면: APR_BOX_VIEW_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 5) 팝업: 상신 회수
    화면: APR_RECALL_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 일정관리 (MYW_TODO_CAL)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 레이어 토글, [키우기] / [줄이기], [전체보기] / 닫기 / Esc, 빈 칸 더블클릭 / 범위 선택
 3) 일정 상세 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/schedules/{id}  (요청: id (EVENT/TODO만))
    서버: Service.delete
 4) 할 일 목록 조회
    화면: 탭: 내 할 일 [조회]: 조건 검증 후 목록 조회, 페이지 1로
    API : GET /api/portal/schedules/todos  (요청: status=OPEN|DONE|ALL, due_from, due_to, priority_code, keyword, page, size, sort)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) scopes 목록 조회
    화면: 화면 진입: pref_json으로 탭/보기 복원, scopes와 일정/할 일 동시 조회(Promise.allSettled)
    API : GET /api/portal/schedules/scopes  (요청: (없음, 로그인 사용자 기준))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) 일정 등록
    화면: ⑦ 【저장】(등록): 필수/길이/기간/31일 상한 검사, 버튼 잠금, 성공 시 그 기간 다시 그림 / 할 일 빠른 입력 Enter: 빈 값/100자 초과 막음. 성공
           시 입력칸 비우고 초점 유지
    API : POST /api/portal/schedules  (요청: ScheduleSave (cal_type_code, dept_id, title, starts_at, ends_at, all_day_yn …)
    서버: Service.add
[오후]
 7) 일정 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/portal/schedules/{id}  (요청: ScheduleSave + version)
    서버: Service.delete
 8) move 수정
    화면: 일정 끌어 놓기 / 길이 조절: MY는 바로 저장, DEPT/ALL은 ⑧-4 확인 후 저장. 실패 시 info.revert() / [실행 취소]: 직전 이동의 원래 값과 새
           version으로 다시 이동. 10초 지나면 버튼 사라짐
    API : PATCH /api/portal/schedules/{id}/move  (요청: starts_at, ends_at, all_day_yn, version)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 9) done 수정
    화면: 할 일 체크: 낙관적 표시(바로 줄 긋기) 후 실패하면 되돌림 / ⑩ [완료 표시] / [삭제]: 선택 건 순서대로 처리, 결과 "3건 중 3건 완료" 요약
    API : PATCH /api/portal/schedules/{id}/done  (요청: done_yn, version)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
    DB  : updateTodoDone
 10) 일정 삭제
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : DELETE /api/portal/schedules/{id}  (요청: body {version} (논리삭제))
    서버: Service.delete
 11) 팝업: 일정 등록·수정
    화면: MYW_CAL_EDIT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 12) 팝업: 일정 보기
    화면: MYW_CAL_VIEW_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 26일차 · 03/11(목)

```text
▪ 1조 │ 결재 현황 (APR_BOX_DONE) 2/2
[오전]
 1) copy 등록
    화면: [복사 재기안]: ⑨ 열기 → POST /{id}/copy → 기안 작성 이동
    API : POST /api/portal/approvals/{id}/copy
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 2) remind 등록
    화면: [다시 알림]: ⑩ 열기 → 【보내기】 POST /{id}/remind(신규)
    API : POST /api/portal/approvals/{id}/remind
    서버: Service 메서드 이름 정하기 (설계서에 없음)
    DB  : updateRemindAt
 3) read-all 등록
    화면: [모두 읽음]: 확인 후 POST /approvals/cc/read-all(신규)
    API : POST /api/portal/approvals/cc/read-all
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 4) 엑셀 내려받기
    화면: [엑셀 다운로드]: GET /approvals/export(신규). 감사 로그 EXCEL
    API : GET /api/portal/approvals/export
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) 팝업: 다시 알림
    화면: APR_REMIND_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 회의실 예약 (USR_MEET_RSV)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [오늘로], 필터 5종(층·인원 등), 빈 칸 pointerdown→over →up, 빈 칸 Enter(click detail 0), 【회의실 빠른 예약】, 내 예약 칸 클릭·[수정],
           다른 예약 칸 클릭, 모달 닫기
 3) 회의실·하루 예약
    화면: [조회] submit: date·history 로 두 API 재조회, loadVersion 으 로 늦은 응답 폐기
    API : GET /api/portal/meeting-rooms  (요청: date(필수, yyyy-MM-dd))
    서버: rooms
 4) 내 예약 목록
    화면: 예약 구분 변경: history 값으로 내 예약 재조회(서버·FE 이중 필 터)
    API : GET /api/portal/meeting-reservations  (요청: view=UPCOMING|PAST|ALL)
    서버: mine
[오후]
 5) 참석자 검색
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/meeting-reservations/attendees  (요청: keyword(1~50자))
    서버: searchAttendees
 6) 예약 등록
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/portal/meeting-reservations  (요청: MeetingReservationRequest)
    서버: create
    DB  : insertSchedule/updateSchedule/deleteSchedule
 7) 예약 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/portal/meeting-reservations/{reservationId}  (요청: MeetingReservationRequest)
    서버: update
 8) 예약 취소
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : DELETE /api/portal/meeting-reservations/{reservationId}  (요청: path @Positive)
    서버: cancel
```

### 27일차 · 03/12(금)

```text
▪ 1조 │ 결재선·대결 관리 (APR_LINE_MGT)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 탭 전환, 끌기 / [위][아래], [변경 취소], [+ 새 결재선], [복사해서 새로 만들기], 사용 불가 [빼기], [입력 지우기], [대기 문서 보기],
           [닫기](도움말)
 3) 내 결재선 상세 조회
    화면: 행 클릭: ④ 상세(구성원 상태/대결 예정 포함). 편집 중이면 확인
    API : GET /api/portal/approvals/my-lines/{id}  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) current 목록 조 회
    화면: 화면 로드: 대결 띠/배지, 쿼리 tab 탭 열기(기본 lines)
    API : GET /api/portal/approvals/proxies/current
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) 대결 목록 조회
    화면: 이력 조회 / 페이지: 기간 필터/페이지 이동
    API : GET /api/portal/approvals/proxies  (요청: period(1Y/3Y/ALL), page, size)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) received 목록 조 회
    화면: [조회]: 상태 조건 조회
    API : GET /api/portal/approvals/proxies/received  (요청: status(ACTIVE,SCHEDULED/ALL), page, size)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 7) 내 결재선 등록
    화면: 【저장】: 검증(이름, 1단계 이상) → 저장 → 목록 갱신. 409는 칸별 안내
    API : POST /api/portal/approvals/my-lines  (요청: MyLineSaveReq{line_nm, form_id, default_yn, items[]})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 8) 내 결재선 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/portal/approvals/my-lines/{id}  (요청: MyLineSaveReq + version)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 9) order 수정
    화면: [순서 저장]: 전체 id 순서 + version 목록 전송, 성공 토스트
    API : PATCH /api/portal/approvals/my-lines/order  (요청: items[{id, version}] (보낸 순서 = 정렬))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 10) check 등록
    화면: 대결자/기간 변경: 겹침/순환/재위임/범위 경고, 대기 건수, 공휴일 표시
    API : POST /api/portal/approvals/proxies/check  (요청: {proxy_user_id, from_date, to_date, proxy_id?})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 11) 대결 등록
    화면: 【대결 지정】/【대결 변경】: 화면 검증 → ⑨-3 → 저장 → "대결을 지정했습니다. 정하늘 수석에게 알렸습니다."
    API : POST /api/portal/approvals/proxies  (요청: ProxySaveReq{proxy_user_id, from_date, to_date, reason, notify_yn})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 12) 대결 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/portal/approvals/proxies/{id}  (요청: ProxySaveReq + version (진행 중 은 to_date, reason만))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 13) end 등록
    화면: [예약 취소] / [지금 해제]: ⑨-4 확인 → 종료 처리 → 카드/이력 갱신
    API : POST /api/portal/approvals/proxies/{id}/end  (요청: {version})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 14) 내 결재선 삭제
    화면: [삭제]: ⑨-5 확인 → 삭제 → 다음 행 선택
    API : DELETE /api/portal/approvals/my-lines/{id}  (요청: version(query))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 15) 팝업: 대결자 찾기
    화면: APR_PROXY_USER_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 16) 팝업: 대결 지정 확인
    화면: APR_PROXY_CONFIRM_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 17) 팝업: 대결자 설정(결재 대기함에서 열기) [확인 필요]
    화면: USR_APPR_PROXY_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 서비스 신청 (MYW_SVC_REQ)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: ④ [결재 문서 보기]
 3) service-requests 상세 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/service-requests/{id}  (요청: id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) service-types 목 록 조회
    화면: 화면 진입: 유형/내 신청 동시 조회(Promise.allSettled). 해시 없으면 진행 중 건 유무로 탭 결정
    API : GET /api/portal/service-types  (요청: category(선택))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) assignees 목록 조회
    화면: ⑩ [배정] -> ⑧-4: 부서장/운영 관리자. 담당자 후보 조회 후 배정/이관
    API : GET /api/portal/service-requests/assignees  (요청: handle_dept_id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) service-requests 등록
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/portal/service-requests  (요청: SvcRequestSave + save_mode=DRAFT |SUBMIT, 헤더 Idempotency-Key)
    서버: ServiceRequestService.create
 7) assignment 수정
    화면: ⑩ [내가 맡기]: 선택 미배정 건을 나에게 배정(건별 version). 부분 성공 안내 / ⑩ [배정] -> ⑧-4: 부서장/운영 관리자. 담당자 후보 조회 후
           배정/이관
    API : PATCH /api/portal/service-requests/{id}/assignment  (요청: assignee_id, handle_dept_id, memo, version)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 8) 결재 처리
    화면: ⑩ [처리 시작]: ASSIGNED → IN_PROGRESS. 확인창 없음, 실행 후 토스트 / ⑩ [보완 요청] / [반려]: ⑧-5 사유 필수 → SUPPLEMENT / REJECTED
    API : POST /api/portal/service-requests/{id}/actions  (요청: action=START|SUPPLEMENT|COMPLETE |REJECT, comment, version)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 9) service-requests 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/portal/service-requests/{id}  (요청: SvcRequestSave + save_mode + version (DRAFT일 때만))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 10) 취소
    화면: ④ [신청 취소]: ⑧-2 사유 선택 후 취소. 성공 시 목록/상세 갱신
    API : POST /api/portal/service-requests/{id}/cancel  (요청: reason_code, reason_txt, version)
    서버: ServiceRequestService.cancel
 11) memos 등록
    화면: ⑥ [메모 등록]: 공백만 입력 막기, 500자. 성공 시 목록 끝에 추가 + 입력칸 비움 / ⑥ 【보완 제출】: 보완 내용 필수, 파일 추가 선택. 상태
           IN_PROGRESS로
    API : POST /api/portal/service-requests/{id}/memos  (요청: memo, supplement_yn, file_grp_id (보완 시))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 12) 팝업: 서비스 신청서
    화면: MYW_SVC_APPLY_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 13) 팝업: 담당자 배정
    화면: MYW_SVC_ASSIGN_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 28일차 · 03/15(월)

```text
▪ 1조 │ 결재 기준 관리 (팝업 포함) (APR_CFG, CSM_APPR_POP) 1/2
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [초기화], [상세편집], [+ 기준 추가], [선택 삭제], 【적용】, [도움말]
 3) 양식 목록
    화면: [조회] (btnSearch): 검색어 길이 검증 → GET /api/admin/approval-forms → ③ 렌더, 첫 행 선택
    API : GET /api/admin/approval-forms  (요청: 조건, page)
    서버: ApprovalFormService.getList
    DB  : selectFormList (tb_aprv_form, tb_aprv_doc)
 4) 양식 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/approval-forms/{id}  (요청: path id)
    서버: ApprovalFormService.getDetail
    DB  : selectFormDetail (tb_aprv_form)
 5) 기준 조회
    화면: 양식 행 (grdForms): 변경 대기 확인 → GET /api/admin/approval-forms/{id}/rules → ④ 렌더, ⑥ 진행 문서 건수
    API : GET /api/admin/approval-forms/{id}/rules  (요청: rule_ver)
    서버: ApprovalRuleService.getRules
[오후]
 6) 버전 비교
    화면: [버전 비교] (btnCompare): GET .../rule-updated_ats/compare?from=&to= → ⑦-2
    API : GET /api/admin/approval-forms/{id}/rule-updated_ats/compare  (요청: from, to)
    서버: ApprovalRuleService.compare
 7) 정책 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/approval-policy
    서버: ApprovalPolicyService.get
    DB  : selectApprPolicyList (tb_sys_config)
 8) 양식 등록
    화면: [양식 등록] / 행 더블클릭 (btnNewForm): ⑦-1 → 검증 → POST /api/admin/approval-forms 또는 PUT/api/admin/approval-forms/{id} → 목록 재조회
    API : POST /api/admin/approval-forms  (요청: FormSaveReq)
    서버: ApprovalFormService.create
    DB  : insertForm/updateForm (tb_aprv_form)
 9) 팝업: 결재선 상세편집 [확인 필요]
    화면: CSM_APPR_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 내 정보·비밀번호 변경 (MYW_PROF_MGT, MYP_PWD)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [사진 삭제], 내선/담당 업무 입력, [번호 변경], [지난 발령 보기], [결재 대기함], [결재선/대결 관리], [비밀번호 변경], [통합인증포털 열기],
           [알림 수신 설정] / [내 권한/접속 이력], [<] [>] [x] / 끌기, [처음 상태로], [변경 취소], [취소] / Esc, 메뉴 찾기 입력, 【선택 완료】, 【저장
           후 이동】, 새 비밀번호 입력, 확인 칸 입력 …
 3) status 목록 조회
    화면: 화면 진입: 병렬 조회. SSO면 ⑧, LOCAL이면 입력 폼. 정책 실패는 기본값
    API : GET /api/auth/password/status
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) 내 정보 목록 조 회
    화면: 화면 로드: 병렬 조회(apiFetch). 한쪽 실패는 그 영역만 오류
    API : GET /api/portal/me/profile
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) 내 정보 수정
    화면: 【저장】: 검증 → 잠금 → 바뀐 영역만 순차 호출 → 결과 토스트/⑨-4 → 다시 조회
    API : PATCH /api/portal/me/profile  (요청: MyProfilePatchReq{office_tel_no? , work_desc?, photo_file_id? …)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) verifications 등 록
    화면: [인증번호 받기]: 201: 카운트다운 시작, 인증번호 칸 초점 / 409/429 문구
    API : POST /api/portal/me/profile/mobile/verifications  (요청: {mobile_no})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 7) confirm 등록
    화면: 【확인】: 200: verify_token 보관, 닫기, ③ 갱신 / 400 남은 횟수 / 410 만료
    API : POST /api/portal/me/profile/mobile/verifications/{id}/confirm  (요청: {code})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 8) 팝업: 휴대전화 변경·본인 확인
    화면: MYW_PROF_MOBILE_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 9) 팝업: 즐겨찾기 메뉴 선택
    화면: MYW_PROF_FAV_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 10) 팝업: 프로필 사진
    화면: MYW_PROF_PHOTO_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 11) 팝업: 저장 확인
    화면: MYW_PROF_CONFIRM_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 12) 팝업: 변경 완료
    화면: MYP_PWD_DONE_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 13) 팝업: 입력 중 나가기
    화면: MYP_PWD_LEAVE_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 14) 팝업: 계정 잠김
    화면: MYP_PWD_LOCK_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 29일차 · 03/16(화)

```text
▪ 1조 │ 결재 기준 관리 (팝업 포함) (APR_CFG, CSM_APPR_POP) 2/2
[오전]
 1) 양식 수정
    화면: [양식 등록] / 행 더블클릭 (btnNewForm): ⑦-1 → 검증 → POST /api/admin/approval-forms 또는 PUT/api/admin/approval-forms/{id} → 목록 재조회
    API : PUT /api/admin/approval-forms/{id}  (요청: FormSaveReq+updated_at)
    서버: ApprovalFormService.update
    DB  : insertForm/updateForm (tb_aprv_form)
 2) 양식 사용중지
    화면: [선택 사용중지] (btnDisable): ⑧-1(대상 n건, 사유) → POST /api/admin/approval-forms/disable → ⑧-2
    API : POST /api/admin/approval-forms/disable  (요청: form_ids[], reason)
    서버: ApprovalFormService.disable
 3) 새 버전
    화면: [새 버전 만들기] (btnNewVer): POST /api/admin/approval-forms/{id}/rule-updated_ats → 작성중 vN+1 표시
    API : POST /api/admin/approval-forms/{id}/rule-updated_ats  (요청: path id)
    서버: ApprovalRuleService.newVersion
 4) 기준 임시저장
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/admin/approval-forms/{id}/rule-updated_ats/{ver}  (요청: rules[])
    서버: ApprovalRuleService.saveDraft
    DB  : updateFormLineJson (tb_aprv_form)
 5) 기준 검증
    화면: 【게시】 (btnPublish): 변경 대기 있으면 먼저 저장 → POST .../validate → ⑧ → POST .../publish
    API : POST /api/admin/approval-forms/{id}/rule-updated_ats/{ver}/validate
    서버: RuleValidator.validate
[오후]
 6) 게시
    화면: 【게시】 (btnPublish): 변경 대기 있으면 먼저 저장 → POST .../validate → ⑧ → POST .../publish
    API : POST /api/admin/approval-forms/{id}/rule-updated_ats/{ver}/publish  (요청: updated_at)
    서버: ApprovalRuleService.publish
 7) 결재선 미리보기
    화면: [미리보기] (btnPreview): POST /api/admin/approval-forms/line-preview → 실제 결재자 경로 표시
    API : POST /api/admin/approval-forms/line-preview  (요청: steps, drafter)
    서버: ApprovalRuleService.preview
 8) 정책 저장
    화면: [정책 저장] (btnSavePolicy): 값 검증 → 확인창 → PUT /api/admin/approval-policy(items[], updated_at)
    API : PUT /api/admin/approval-policy  (요청: items[]+updated_at)
    서버: ApprovalPolicyService.save
    DB  : updateApprPolicy (tb_sys_config)
 9) 양식 삭제
    화면: [삭제] (btnDelete): ⑧-1(대상 n건) → DELETE /api/admin/approval-forms/{id} 건별 → ⑧-2(문서 있는 양식 실패)
    API : DELETE /api/admin/approval-forms/{id}  (요청: updated_at, reason)
    서버: ApprovalFormService.delete
    DB  : deleteForm (tb_aprv_form)
 10) 엑셀
    화면: [엑셀 다운로드] (btnExcel): 버튼 잠금 → POST /api/admin/approval-forms/export → 파일 저장
    API : POST /api/admin/approval-forms/export  (요청: 조건)
    서버: ApprovalFormExcelExporter.export

▪ 2조 │ 내 권한·접속 이력, 내 신청 이력 (MYW_PROF_AUTH, MYP_HIST)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 화면 로드, 새로고침, 내가 아니에요, 이 기기 로그아웃, 다른 기기 모두 로그아웃, 비밀번호 변경, 기간 빠른 선택, 기안 작성으로 이동, 탭
           전환(모바일), 도움말, [엑셀 내려받기], [문의하기], [대안 화면] / [확인]
 3) my 목록 조회
    화면: 끝난 권한 보기: include_expired_days=30|0으로 다시 조회. 선택값 sessionStorage 기억(화면 상태)
    API : GET /api/amm/roles/my  (요청: include_expired_days(0|30, 기본 0))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) security-summary 목록 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/auth/me/security-summary
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) my 목록 조회
    화면: 끝난 권한 보기: include_expired_days=30|0으로 다시 조회. 선택값 sessionStorage 기억(화면 상태)
    API : GET /api/auth/devices/my
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) menus 목록 조회
    화면: 메뉴 보기: ⑧-5 열기. 404면 안내 후 ④ 새로고침
    API : GET /api/amm/roles/my/{author_grp_id}/menus  (요청: path author_grp_id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 7) requestable 목록 조회
    화면: 연장 신청: ⑧-4를 EXTEND + 해당 권한그룹으로 열기 / 권한 신청: ⑧-4를 NEW로 열기
    API : GET /api/amm/roles/requestable  (요청: type(EXTEND|NEW))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 8) 요약 조회
    화면: 보기 구분 탭: 보기 바꾸면 유형/상태 조건 초기화, 요약도 다시 조회 / 연도: 요약 카드 숫자와 목록을 함께 갱신
    API : GET /api/portal/me/applications/summary  (요청: view, year (선택: biz_type, status, keyword, if_error_only → matched_cnt))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 9) {biz_type} 상세 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/me/applications/{biz_type}/{id}  (요청: path biz_type(APPR/LEAVE/SVC/EVENT/TRAIN), id(양의 정수))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 10) link 목록 조회
    화면: [업무 상세]: allowed면 MDI 탭으로 원천 화면, 아니면 ⑩-2. 중복 클릭 방지
    API : GET /api/portal/me/applications/{biz_type}/{id}/link  (요청: path biz_type, id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 11) revoke 등록
    화면: 로그아웃 확인: 200: 토스트 "기기 2개에서 로그아웃했습니다." + ⑥ 새로고침. 409/404: 안내 후 새로고침
    API : POST /api/auth/devices/my/{sid}/revoke  (요청: path sid)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 12) revoke-others 등 록
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/auth/devices/my/revoke-others  (요청: {} (현재 기기 제외 전체))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 13) report 등록
    화면: 신고하기: 201: ⑧-2 표시, ⑤ 그 줄 "신고됨", logout_others면 ⑥ 새로고침. 409: 접수번호 안내
    API : POST /api/auth/login-histories/{id}/report  (요청: {report_type, description, logout_others})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 14) 엑셀 내려받기
    화면: [n건 내려받기]: Blob 내려받기, 400/429 문구, 성공 토스트, 팝업 닫고 초점 복귀
    API : POST /api/portal/me/applications/export  (요청: 목록 조건 + {purpose_code, purpose_text})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 15) 팝업: 내가 아닌 접속 신고
    화면: MYW_PROF_AUTH_REPORT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 16) 팝업: 기기 로그아웃 확인
    화면: MYW_PROF_AUTH_LOGOUT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 17) 팝업: 권한·연장 신청
    화면: MYW_PROF_AUTH_REQ_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 18) 팝업: 권한별 사용 메뉴
    화면: MYW_PROF_AUTH_MENU_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 19) 팝업: 엑셀 내려받기 확인
    화면: MYP_HIST_EXCEL_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 20) 팝업: 업무 화면 이동 불가
    화면: MYP_HIST_LINK_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 21) 팝업: 연계 오류 안내
    화면: MYP_HIST_IFERR_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

---

## S4 소통·콘텐츠·문서

### 30일차 · 03/17(수)

```text
▪ 1조 │ 공지사항 (CMN_NOTI_VIEW)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 첨부 수, 본문 외부 링크, [링크 복사], [인쇄], [공지 등록], 온라인 복귀, [닫기](도움말)
 3) 공지 목록 조회
    화면: 범위 탭: 탭 전환 즉시 1페이지 재조회. 마지막 선택 탭을 localStorage에 기억 / 내 부서 선택: scope=MY_DEPT&dept_id=.. (서버가 본인 소속인지
           검사, 아니면 400)
    API : GET /api/portal/notices  (요청: scope(ALL|COMPANY|MY_DEPT|UNREAD ), dept_id, category_code, from, to …)
    서버: NoticeService.getPublishedNotices
 4) 요약 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/notices/summary  (요청: category_code, from, to, search_type, keyword (scope/page 제외))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 5) 공지 상세 조회
    화면: 제목 클릭: pushState(?id=) → 상세 조회 → 열람 기록(서버) → 스크롤 맨 위, 제목(h2)에 포커스 / 이전글 / 다음글: 응답 prev.id/next.id로 상세
           재조회, replaceState
    API : GET /api/portal/notices/{id}  (요청: path id + 목록 조건(scope, dept_id, category_code, keyword, search_type, sort: …)
    서버: NoticeService.getPublishedNotice
 6) archive 목록 조 회
    화면: [전체 내려받기]: 신규 API. 버튼 잠금 → zip 저장 → 해제. 파일명 "공지_1048_첨부.zip"
    API : GET /api/portal/notices/{id}/files/archive  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 7) 팝업: 첨부 목록
    화면: CMN_NOTI_FILE_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 8) 팝업: 도움말
    화면: CMN_NOTI_HELP_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 공지사항 관리 (CSM_NOTI_MGT) 1/2
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [즐겨찾기], [초기화], 기간 빠른 선택, [상세조건], [미리보기], [미열람자 알림], [요약 접기], 첨부 [삭제], [닫기] / [취소], [닫기](도움말)
 3) 공지 목록
    화면: [조회] (btnSearch): 조건 검증(기간) → page=1 조회 (API: GET /api/admin/notices) → 이전 선택 공지가 있으면 유지 / 상태 버튼 (chipStatus):
           상태 조건 바꿔 1페이지 재조회 (API: GET /api/admin/notices)
    API : GET /api/admin/notices  (요청: NoticeSearch)
    서버: NoticeAdminService.getNotices
    DB  : selectNoticeList (tb_notice, tb_notice_target, tb_dept, tb_file, tb_notice_read)
 4) 공지 등록
    화면: [임시저장] (btnDraft): action=DRAFT (API: POST /api/admin/notices 또는 PUT). 필수: 제목만. 저장 후 version 갱신, 팝업 유지 / 【게시】
           (btnPublish): action=PUBLISH. 전체 검증 → 저장 (API: POST /api/admin/notices 또는 PUT) → 토스트(게시/예약) → 팝업 닫기, 재조회
    API : POST /api/admin/notices  (요청: NoticeSave)
    서버: NoticeAdminService.saveNotice
    DB  : insertNotice (tb_notice)
 5) 공지 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/admin/notices/{id}  (요청: NoticeSave)
    서버: NoticeAdminService.saveNotice
    DB  : updateNotice (tb_notice)
 6) 상태 조치
    화면: [게시종료] (btnEnd): ⑧ → action=END, 사유 (API: PATCH /api/admin/notices/status). 게시중/예약만 대상(예약은 시작 전 취소) / [숨김]
           (btnHide): ⑧ → action=HIDE, 사유 필수 (API: PATCH /api/admin/notices/status). 포털에서 즉시 사라지고 관리자만 봄
    API : PATCH /api/admin/notices/status  (요청: StatusChange)
    서버: NoticeAdminService.changeStatus
    DB  : updateNoticeStatus (tb_notice)
[오후]
 7) 고정 순서
    화면: 【순서 저장】 (btnPinSave): 전체 고정 목록 순서/해제 + version 전송 (API: PATCH /api/admin/notices/pins), 성공 시 목록 재조회
    API : PATCH /api/admin/notices/pins  (요청: PinSave)
    서버: NoticeAdminService.savePins
    DB  : updateNoticePin (tb_notice)
 8) 미리보기
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/admin/notices/preview  (요청: 본문)
    서버: 없음
 9) 팝업: 공지 등록·수정
    화면: CSM_NOTI_EDIT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 10) 팝업: 미리보기
    화면: CSM_NOTI_PREVIEW_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 11) 팝업: 열람 현황
    화면: CSM_NOTI_READ_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 31일차 · 03/18(목)

```text
▪ 1조 │ 게시판 (CMN_BRD_POST) 1/3
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [첨부](목록), [답글], 자동 저장, [취소], [닫기](도움말)
 3) 게시판 목록 조회
    화면: 화면 로드: URL > sessionStorage > localStorage(최근 게시판) 순 조건 결정, 목록 또는 상세/작성 모드
    API : GET /api/portal/boards
    서버: Service.boards
    DB  : selectBoardInfo
 4) 게시판 상세 조회
    화면: 【글쓰기】: 작성 모드(pushState). 말머리/양식/정책 로드, 자동 저장본 확인 / 게시판 변경(작성): 말머리/정책 갱신. 본문이 비어 있을 때만 양식
           채움
    API : GET /api/portal/boards/{id}  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) 게시글 목록 조회
    화면: 게시판 탭 / 부서 선택: 1페이지 재조회, 최근 게시판/부서 기억, 검색 조건 유지(말머리는 초기화) / [조회] / Enter: 검색어 2자 검사 → 1페이지
           조회 → URL replaceState
    API : GET /api/portal/boards/{id}/posts  (요청: dept_id, category_code, search_type, keyword, mine, has_file, page, size(최대 …)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 6) 게시글 상세 조회
    화면: 제목 클릭: 상세 모드, 제목(h2)에 포커스. 비공개(남의 글)는 클릭 불가 / [수정]: 최신 원문/version 로드 후 수정 모드
    API : GET /api/portal/posts/{id}  (요청: path id + 목록 조건(이웃 글 계산 ), for=edit(선택))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 7) 댓글 목록 조회
    화면: [댓글 더 보기]: 다음 50개 이어 붙임
    API : GET /api/portal/posts/{id}/comments  (요청: cursor(cmt_id), size(기본 50, 최 대 100))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 8) 게시글 등록
    화면: [임시저장]: action=DRAFT, 제목만 필수. 성공 "임시저장했습니다. (10:22)" / 【등록】 / 【수정 완료】: action=PUBLISH. 검증 → 저장 → 상세로.
           승인 게시판은 "승인 후 게시됩니다."
    API : POST /api/portal/boards/{id}/posts  (요청: PostSaveReq{action, title, body, category_code, post_dept_id, secret_yn …)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 9) 게시글 수정
    화면: [임시저장]: action=DRAFT, 제목만 필수. 성공 "임시저장했습니다. (10:22)" / 【등록】 / 【수정 완료】: action=PUBLISH. 검증 → 저장 → 상세로.
           승인 게시판은 "승인 후 게시됩니다."
    API : PUT /api/portal/posts/{id}  (요청: PostSaveReq + version)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 10) 팝업: 임시저장 글 목록
    화면: CMN_BRD_DRAFT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 공지사항 관리 (CSM_NOTI_MGT) 2/2
[오전]
 1) 상태 건수
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/notices/summary  (요청: NoticeSearch)
    서버: NoticeAdminService.getSummary
    DB  : selectNoticeSummary (tb_notice, tb_dept)
 2) 예상 대상 인원
    화면: 공개대상 / 대상부서 변경 (rdoScope, tagTargetDept): 300ms 디바운스로 받는 사람 수 재계산 (API: GET /api/admin/notices/target-count)
    API : GET /api/admin/notices/target-count  (요청: scope dept_ids include_sub_yn)
    서버: NoticeAdminService.getTargetCount
    DB  : countTargetUsers (tb_user, tb_employee)
 3) 공지 상세
    화면: [수정] (btnEdit): 최신 상세/version 로드 (API: GET /api/admin/notices/{id}) 후 ⑦-1 수정 모드 / [복사] (btnCopy): 본문/대상만 복사한 등록
           모드(기간/고정/알림/첨부 비움) (API: GET /api/admin/notices/{id})
    API : GET /api/admin/notices/{id}  (요청: id)
    서버: NoticeAdminService.getNotice
    DB  : selectNoticeDetail (tb_notice, tb_dept)
 4) 열람 현황
    화면: [열람 현황 보기] (btnReadDetail): ⑦-3 열기, 기본 미열람 명단 (API: GET /api/admin/notices/{id}/reads) / [조회] (btnReadSearch):
           부서/열람여부/이름 조건 명단 조회(마스킹) (API: GET /api/admin/notices/{id}/reads)
    API : GET /api/admin/notices/{id}/reads  (요청: ReadSearch)
    서버: NoticeAdminService.getReads
    DB  : countReadUsers (tb_user, tb_employee, tb_notice_read)
 5) 변경 이력
    화면: [변경이력] (btnHistory): ⑦-4 열기 (API: GET /api/admin/notices/{id}/histories)
    API : GET /api/admin/notices/{id}/histories  (요청: PageCondition)
    서버: NoticeAdminService.getHistories
    DB  : selectHistories/countHistories (tb_master_change_his)
 6) 포털 목록
    화면: 화면 로드 (-): 기본 조건으로 목록/상태 건수 동시 조회 (API: GET notices, summary), 첫 행 선택 후 상세 조회 / [조회] (btnSearch): 조건
           검증(기간) → page=1 조회 (API: GET /api/admin/notices) → 이전 선택 공지가 있으면 유지
    API : GET /api/portal/notices  (요청: NoticeSearchRequest)
    서버: NoticeService.getPublishedNotices
    DB  : selectNoticeList (tb_notice, tb_notice_target, tb_dept, tb_file, tb_notice_read)
[오후]
 7) 포털 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/notices/{id}  (요청: id)
    서버: NoticeService.getPublishedNotice
    DB  : selectNoticeDetail (tb_notice, tb_dept)
 8) 목록 엑셀
    화면: [엑셀] (btnExcel): 버튼 잠금 → 다운로드 (API: GET /api/admin/notices/export) → 해제. 10,000건 초과 시 기간 축소 안내
    API : GET /api/admin/notices/export  (요청: NoticeSearch)
    서버: NoticeAdminService.exportNotices
    DB  : selectNoticeExport (tb_notice 외)
 9) 명단 엑셀
    화면: [명단 엑셀] (btnReaderExcel): 사유 검증 → 다운로드 (API: POST /api/admin/notices/{id}/reads/export) → tb_pii_access_log(EXCEL)
    API : POST /api/admin/notices/{id}/reads/export  (요청: ReadExport)
    서버: NoticeAdminService.exportReaders
 10) 첨부 업로드
    화면: [파일 선택] / 끌어놓기 (fupAttach): 정책 선검사 → 업로드 (API: POST /api/com/files) → 검사 상태 폴링(5초, 최대 1분)
    API : POST /api/com/files  (요청: multipart)
    서버: 없음
 11) 팝업: 변경 이력
    화면: CSM_NOTI_HIST_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 12) 팝업: 고정 순서
    화면: CSM_NOTI_PIN_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 32일차 · 03/19(금)

```text
▪ 1조 │ 게시판 (CMN_BRD_POST) 2/3
[오전]
 1) like 등록
    화면: [추천]: 낙관적 갱신 후 실패 시 되돌림. 응답 like_cnt로 확정
    API : POST /api/portal/posts/{id}/like  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 2) 댓글 등록
    화면: [등록](댓글): {body, parent_cmt_id}. 성공 시 목록 끝에 추가, 댓글 수 +1
    API : POST /api/portal/posts/{id}/comments  (요청: CmtSaveReq{body, parent_cmt_id, anon_yn})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 3) 댓글 수정
    화면: [수정](댓글) 저장: {body, version}. 409면 최신 댓글로 바꾸고 입력 유지
    API : PUT /api/portal/comments/{id}  (요청: {body, version})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) 게시글 삭제
    화면: [삭제]: ⑨-1 → version 전송 → "글을 삭제했습니다." → 목록(현재 페이지 재조회)
    API : DELETE /api/portal/posts/{id}  (요청: version (query))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 5) like 삭제
    화면: [추천]: 낙관적 갱신 후 실패 시 되돌림. 응답 like_cnt로 확정
    API : DELETE /api/portal/posts/{id}/like  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) 댓글 삭제
    화면: [삭제](댓글): ⑨-2 → 답글 있으면 자리 남김, 없으면 목록에서 제거
    API : DELETE /api/portal/comments/{id}  (요청: version (query))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 7) 팝업: 첨부 목록
    화면: CMN_BRD_FILE_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 게시판 관리 (CSM_BRD_MGT) 1/2
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [즐겨찾기], 탭 전환, 설정 탭 전환, 유형 변경, 공개 범위 변경, [취소], [게시물 보기], [오늘] [7일] [1개월], [상세조건], 팝업 닫기
 3) 게시판 등록
    화면: 【저장】 (btnBoardSave): POST|PUT /api/admin/boards, PUT .../authors → 검증 → 기본/정책/양식 저장 → 권한 전체 교체를 서버 한 트랜잭션으로
           …
    API : POST /api/admin/boards  (요청: BoardSave)
    서버: BoardAdminService.createBoard
    DB  : insertBoard,updateBoard,touchBoard,updateBoardSort (tb_board)
 4) 순서 저장
    화면: [순서저장] (btnSortSave): PATCH /api/admin/boards/sort → items[{id, sort_ordr, version}] 전체 전송. 1건 충돌 시 전체 취소 후 재조회
    API : PATCH /api/admin/boards/sort  (요청: SortSave)
    서버: BoardAdminService.saveSort
    DB  : updateBoardSort
 5) 게시판 수정
    화면: [사용중지] [다시 사용] (btnBoardDisable btnBoardEnable): 미저장 변경이 있으면 먼저 저장/취소 안내 → ⑨-3 확인 → PUT
           /api/admin/boards/{id}(use_yn, version) → 토스트, 목록과 …
    API : PUT /api/admin/boards/{boardId}  (요청: BoardSave)
    서버: BoardAdminService.updateBoard
    DB  : insertBoard,updateBoard,touchBoard,updateBoardSort (tb_board)
 6) 권한 교체
    화면: 【저장】 (btnBoardSave): POST|PUT /api/admin/boards, PUT .../authors → 검증 → 기본/정책/양식 저장 → 권한 전체 교체를 서버 한 트랜잭션으로
           …
    API : PUT /api/admin/boards/{boardId}/authors  (요청: AuthorsSave)
    서버: BoardAdminService.saveAuthors
    DB  : insertBoardAuthor,countUsableRoles (tb_board_author, tb_author_grp)
[오후]
 7) 게시물 조치
    화면: [숨김] [숨김해제] (btnHide btnUnhide): PATCH /api/admin/posts/status → ⑨-3 → action HIDE(사유 필수)/UNHIDE. 작성자 알림 선택 / [삭제]
           [복구] (btnDel btnRestore): PATCH /api/admin/posts/status → ⑨-3 → DELETE(사유 필수, 위험 버튼)/RESTORE(직전 상태)
    API : PATCH /api/admin/posts/status  (요청: PostStatus)
    서버: PostModerationService.changePosts
 8) 댓글 조치
    화면: 댓글 조치 (btnCmtHide btnCmtUnhide btnCmtDel btnCmtRestore): PATCH /api/admin/comments/status → ⑨-3 → HIDE/UNHIDE/DELETE/RESTORE. 대댓글
           있는 댓글 삭제는 자리 유지
    API : PATCH /api/admin/comments/status  (요청: CommentStatus)
    서버: PostModerationService.changeComments
 9) 작성자 확인
    화면: [작성자 확인] (btnUnmask): POST .../posts/{id}/author-unmask → ⑨-5 사유 10~200자 → 성공 시 실명 표시, 팝업 닫으면 다시 마스킹
    API : POST /api/admin/posts/{postId}/author-unmask  (요청: Reason)
    서버: PostModerationService.unmask
 10) 팝업: 권한그룹 추가
    화면: CSM_BRD_AUTH_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 11) 팝업: 게시물 상세·댓글
    화면: CSM_BRD_POST_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 33일차 · 03/22(월)

```text
▪ 1조 │ 게시판 (CMN_BRD_POST) 3/3
[오전]
 1) 임시저장 목록 조 회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/posts/drafts  (요청: board_id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 2) 팝업: 도움말
    화면: CMN_BRD_HELP_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 게시판 관리 (CSM_BRD_MGT) 2/2
[오전]
 1) 게시판 목록
    화면: 화면 로드 (-): GET /api/admin/boards → URL 해시로 탭 결정. 설정 탭은 목록 조회 후 첫 행 상세, 게시물 탭은 게시판 콤보 로드 / [조회]
           (btnBoardSearch): GET /api/admin/boards → 조건으로 목록 재조회, 선택 게시판이 남아 있으면 유지
    API : GET /api/admin/boards  (요청: BoardSearch)
    서버: BoardAdminService.getBoards
    DB  : selectBoardList,countBoardList (tb_board, tb_board_post)
 2) 코드 확인
    화면: 코드 입력 (txtBoardCode): GET /api/admin/boards/check-code → 형식 오류는 서버 호출 없이 표시. 사용 가능/중복 문구 aria-live
    API : GET /api/admin/boards/check-code  (요청: code)
    서버: BoardAdminService.checkCode
 3) 게시판 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/boards/{boardId}  (요청: boardId)
    서버: BoardAdminService.getBoard
    DB  : selectBoardDetail,selectBoardForUpdate (tb_board)
 4) 권한 목록
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/boards/{boardId}/authors  (요청: boardId)
    서버: BoardAdminService.getAuthors
    DB  : selectBoardAuthors,deleteBoardAuthors (tb_board_author)
 5) 변경 이력
    화면: [변경이력] (btnBoardHist): GET /api/admin/boards/{id}/histories → ⑨-4 열기(20건씩)
    API : GET /api/admin/boards/{boardId}/histories  (요청: PageCondition)
    서버: BoardAdminService.getHistories
    DB  : selectHistories,countHistories (tb_master_change_his)
 6) 게시물 목록
    화면: [조회] (btnPostSearch): GET /api/admin/posts, .../summary → 기간 검증 → 1페이지 조회 + 칩 건수 병렬 / 상태 칩 (chipPostStatus): GET
           /api/admin/posts → 상태 조건 바꿔 1페이지 재조회
    API : GET /api/admin/posts  (요청: PostSearch)
    서버: PostModerationService.getPosts
    DB  : selectPostList,countPostList,selectPostExport,selectPostSummary (tb_board_post)
 7) 상태 건수
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/posts/summary  (요청: PostSearch)
    서버: PostModerationService.getSummary
    DB  : selectPostSummary
[오후]
 8) 게시물 상세
    화면: [본문 보기] (btnPostView): GET /api/admin/posts/{id} → ⑨-2 열기(본문, 첨부, 댓글 전체 트리)
    API : GET /api/admin/posts/{postId}  (요청: postId)
    서버: PostModerationService.getPost
    DB  : selectPostDetail,selectPostForUpdate,updatePostStatus,updatePostPin (tb_board_post)
 9) 댓글 목록
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/posts/{postId}/comments  (요청: include_deleted PageCondition)
    서버: PostModerationService.getComments
    DB  : selectCommentList,countCommentList (tb_board_comment)
 10) 포털 글
    화면: [조회] (btnPostSearch): GET /api/admin/posts, .../summary → 기간 검증 → 1페이지 조회 + 칩 건수 병렬 / 상태 칩 (chipPostStatus): GET
           /api/admin/posts → 상태 조건 바꿔 1페이지 재조회
    API : GET /api/portal/boards/posts  (요청: 게시판 권한)
    서버: PortalBoardController(기존)
 11) 게시물 엑셀
    화면: [엑셀] (btnPostExcel): GET /api/admin/posts/export → 현재 조건, 10,000건 초과 시 조건 축소 안내. 수식 무력화
    API : GET /api/admin/posts/export  (요청: PostSearch)
    서버: PostModerationService.exportPosts
    DB  : selectPostList,countPostList,selectPostExport,selectPostSummary (tb_board_post)
 12) 다운로드
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/files/{id}/download  (요청: path id)
    서버: 기존 파일 API경로 확인
 13) 팝업: 변경 이력
    화면: CSM_BRD_HIST_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 14) 팝업: 작성자 확인 사유
    화면: CSM_BRD_UNMASK_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 34일차 · 03/23(화)

```text
▪ 1조 │ 문의하기(Q&A) (CMN_HELP)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [자주 묻는 질문 보기], 기간 빠른 선택, [초기화], [문의 취소], 【해결됐어요】, [추가로 물어보기], 분야 변경, 자동 임시저장, [닫기] / [취소]
           /Esc, [닫기](도움말)
 3) 문의 목록 조회
    화면: 탭 전환: scope 갱신, page=1. 공개 탭은 상태 칩 숨김 / 상태 칩: status 조건 동기화 후 1페이지 재조회
    API : GET /api/portal/inquiries  (요청: scope(MY|PUBLIC), status, category_code, target_dept_id, from, to, keyword …)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) 요약 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/inquiries/summary  (요청: -(본인 기준))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) categories 목록 조회
    화면: 화면 로드: 주소 복원. id 있으면 상세, mode=new면 등록 팝업(넘겨받은 값 채움)
    API : GET /api/portal/inquiries/categories
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) 문의 상세 조회
    화면: 행 클릭 / Enter: 주소 ?id= push → ⑥⑦⑧ 그림. 본인 문의면 서버가 읽음 처리, 칩 새 답변 수 갱신 / [수정]: 최신 상태/version 확인 후
           RECEIVED면 ⑨ 수정 모드, 아니면 H 안내
    API : GET /api/portal/inquiries/{id}  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 7) 댓글 목록 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/inquiries/{id}/comments  (요청: after_cmt_id(선택, 새 댓글만))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 8) 문의 등록
    화면: 【등록】: 검증 → 잠금 → 201이면 접수번호 안내/상세 이동/임시저장 삭제. 오류는 칸별 표시
    API : POST /api/portal/inquiries  (요청: InquirySaveReq{category_code, target_dept_id, title, body, secret_yn …)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 9) 문의 수정
    화면: 【저장】(수정): version 포함. 409 STATE면 입력을 댓글 칸으로 옮길지 묻기
    API : PUT /api/portal/inquiries/{id}  (요청: InquirySaveReq + version)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 10) 취소
    화면: 【문의 취소】: reason_code, version → 문의를 취소했습니다. → 상세 갱신(취소됨)
    API : POST /api/portal/inquiries/{id}/cancel  (요청: reason_code, version)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 11) close 등록
    화면: 【종료하기】: satisfaction_score, comment, version → 문의를 종료했습니다. 고맙습니다.
    API : POST /api/portal/inquiries/{id}/close  (요청: satisfaction_score, comment, version)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 12) 댓글 등록
    화면: 댓글 [등록]: 1~1,000자 검증 → 등록 → 목록 끝에 추가. 답변 완료 상태면 처리 중으로 바뀜 안내
    API : POST /api/portal/inquiries/{id}/comments  (요청: body)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 13) answer 등록
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/admin/inquiries/{id}/answer  (요청: answer_html, file_ids, version)
    서버: InquiryService.answer
 14) 댓글 삭제
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : DELETE /api/portal/inquiries/{id}/comments/{cmtId}  (요청: path)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 15) 팝업: 문의 등록·수정
    화면: CMN_HELP_EDIT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 16) 팝업: 문의 취소
    화면: CMN_HELP_CANCEL_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 17) 팝업: 해결 처리·만족도
    화면: CMN_HELP_CLOSE_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 18) 팝업: 도움말
    화면: CMN_HELP_HELP_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 통합 파일 관리·업로드 정책 (CSM_FILE_MGT, CSM_FILE_POL)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 화면 로드, [즐겨찾기], 기간 빠른 선택, 조회, 상세조건, 상태 칩, 통계, 업로드 정책, 선택 n건 [삭제], 선택 n건 [복구], 행 선택, 페이지 이동,
           업무 이동, 목록 접기/펼치기, 탭 전환, 이 버전 복원, 이력 조회, 새 버전 등록, 삭제 / 복구
 3) 첨부 파일
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/files  (요청: file_nm, biz_type, uploader_id, uploader_keyword, ext, size_min, size_max …)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) 요약 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/files/summary  (요청: 목록과 같은 조건(page/size/sort 제외))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) 상세 조회 (files)
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/files/{id}  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) versions 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/files/{id}/versions  (요청: page, size)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 7) access 조회
    화면: 사용자별 확인 (btnAccessCheck): GET {id}/access?user_id= → 결과 문구 표시. 판정 근거(공유 READ, 게시판 권한 등) 함께 표시
    API : GET /api/com/files/{id}/access  (요청: user_id(선택: 사용자별 판정))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 8) downloads 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/files/{id}/downloads  (요청: from, to, action, result, user_id, page, size)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 9) 엑셀
    화면: 엑셀 (btnExcel): POST files/export → ⑨-5 엑셀 모드 → blob 다운로드. 파일명 file-mgt_YYYYMMDD_HHmm.xlsx / 선택 버전 다운로드
           (btnVerExport): POST {id}/export → version_no 지정 반출
    API : POST /api/com/files/{id}/export  (요청: {version_no, reason})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 10) 삭제 (files)
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : DELETE /api/com/files/{id}  (요청: ReasonVersionRequest{version, reason})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 11) 복원
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/com/files/{id}/restore  (요청: ReasonVersionRequest + {rescan_yn})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 12) bulk-status 등록
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/com/files/bulk-status  (요청: {action: DELETE|RESTORE, dry_run, items[{file_id, version}], reason})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 13) 복원
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/com/files/{id}/versions/{ver}/restore  (요청: ReasonVersionRequest)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 14) validate 등록
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/com/files/validate  (요청: FileValidateRequest)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 15) 재검사
    화면: 재검사 (btnRescan): POST {id}/rescan → 확인창 "다시 검사하는 동안 다운로드가 막힙니다." → PENDING 표시, 폴링 시작
    API : POST /api/com/files/{id}/rescan  (요청: {version, reason})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 16) stats 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/files/stats  (요청: from, to, biz_type)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 17) 상태 변경
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/files/storage/status
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 18) 엑셀
    화면: 엑셀 (btnExcel): POST files/export → ⑨-5 엑셀 모드 → blob 다운로드. 파일명 file-mgt_YYYYMMDD_HHmm.xlsx / 선택 버전 다운로드
           (btnVerExport): POST {id}/export → version_no 지정 반출
    API : POST /api/com/files/export  (요청: 목록 조건 + {reason})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 19) 팝업: 파일 삭제 확인
    화면: CSM_FILE_MGT_DEL_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 20) 팝업: 파일 복구 확인
    화면: CSM_FILE_MGT_RESTORE_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 21) 팝업: 버전 복원 확인
    화면: CSM_FILE_MGT_VER_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 22) 팝업: 새 버전 등록
    화면: CSM_FILE_MGT_UPLOAD_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 23) 팝업: 반출·엑셀 사유
    화면: CSM_FILE_MGT_EXPORT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 24) 팝업: 파일 통계·저장 용량
    화면: CSM_FILE_MGT_STAT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 25) 팝업: 업로드 정책 보기
    화면: CSM_FILE_MGT_POL_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 35일차 · 03/24(수)

```text
▪ 1조 │ 자주 묻는 질문(FAQ) (CMN_FAQ)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: / 키, 관련 메뉴 바로가기, [링크 복사], [관리 수정], 【문의하기】, [닫기](도움말)
 3) FAQ 목록 조회
    화면: 뒤로 가기: 주소 조건으로 탭/검색어/페이지 복원 후 재조회(펼친 질문 유지) / [검색] / Enter: 검증(1~50자, 글자 포함) → 주소 갱신 → 1페이지
           조회 → 최근 검색어 저장
    API : GET /api/portal/faqs  (요청: category, keyword, sort, page, size)
    서버: FaqService.getFaqs
    DB  : selectFaqCategoryCnt
 4) categories 목록 조회
    화면: 화면 로드: 주소 조건 복원 → 세 API 동시 호출 → faq 파라미터 있으면 펼침/스크롤
    API : GET /api/portal/faqs/categories  (요청: keyword(선택, 검색 결과 건수용))
    서버: FaqService.getCategories
 5) top 목록 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/faqs/top  (요청: size(기본 5, 최대 10))
    서버: FaqService.getTop
    DB  : selectFaqTop
 6) suggest 목록 조 회
    화면: 검색어 입력: 300ms 디바운스, 2자 이상(초성은 1자 이상). 이전 요청 취소
    API : GET /api/portal/faqs/suggest  (요청: keyword(1~50자))
    서버: FaqService.getSuggestions
[오후]
 7) FAQ 상세 조회
    화면: 자동완성 선택: 검색어를 질문으로 바꾸고 해당 질문 펼침 / TOP 5 항목: 목록에 있으면 그 질문 펼침, 없으면 분류 전체/검색어 없이 열고 펼침
    API : GET /api/portal/faqs/{id}  (요청: path id)
    서버: FaqService.getFaq
    DB  : selectFaqCategoryCnt
 8) feedback 저장
    화면: [예]: helpful_yn=Y 저장 → 의견 감사합니다 안내, 도움 인원 갱신 / [아니요]: helpful_yn=N 저장 → ⑦-1 팝업 열기 → ⑧ 강조
    API : PUT /api/portal/faqs/{id}/feedback  (요청: helpful_yn(Y|N), reason_code, comment)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 9) feedback 삭제
    화면: 같은 버튼 다시 누름: 의견 취소(선택 해제). 의견을 취소했습니다 안내
    API : DELETE /api/portal/faqs/{id}/feedback  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 10) 팝업: 의견 보내기
    화면: CMN_FAQ_FEEDBACK_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 11) 팝업: 도움말
    화면: CMN_FAQ_HELP_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 게시판 관리 [FAQ·Q&A 탭] (CSM_BRD_MGT ← CSM_FAQ_QNA_MGT) 1/2
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 업무 탭 전환, [초기화], [FAQ로], 행 끌어 놓기, [닫기](도움말)
 3) 문의 목록
    화면: [조회] (btnSearch): 조건 검증 → page=1 조회 → API GET /api/admin/inquiries 또는 /api/admin/faqs / 상태 칩 (rdoQnaChip): 상태 조건 바꿔
           재조회 → API GET /api/admin/inquiries
    API : GET /api/admin/inquiries  (요청: category, status(OPEN|...|ALL), dept_id, assignee(ALL|NONE|ME|id), from, to …)
    서버: InquiryAdminService.getList
    DB  : selectInquiryAdminList (tb_board_post, tb_user, tb_dept)
 4) 문의 상태 건수
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/inquiries/summary  (요청: 목록 조건(status 제외))
    서버: InquiryAdminService.getSummary
    DB  : countInquiryAdminList/selectInquirySummary (tb_board_post)
 5) 문의 상세
    화면: 행 클릭 / 위아래 키 (grdQna): 작성 중이면 J 확인 → ⑤⑥ 로드 → API GET/api/admin/inquiries/{id}
    API : GET /api/admin/inquiries/{id}  (요청: path id)
    서버: InquiryAdminService.getDetail
    DB  : selectInquiryAdminDetail (tb_board_post, tb_board_cmt, tb_file)
 6) 진행·답변 이력
    화면: [이력] (btnQnaHist): ⑦-5 → API GET .../{id}/histories, .../{id}/answer-histories
    API : GET /api/admin/inquiries/{id}/histories  (요청: type(PROGRESS|ANSWER))
    서버: READ
 7) FAQ 목록
    화면: [조회] (btnSearch): 조건 검증 → page=1 조회 → API GET /api/admin/inquiries 또는 /api/admin/faqs
    API : GET /api/admin/faqs  (요청: category, status, keyword, include_deleted, page, size …)
    서버: FaqAdminService.getList
    DB  : selectFaqAdminList (tb_board_post, tb_menu)
 8) FAQ 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/faqs/{id}
    서버: FaqAdminService.getDetail
    DB  : selectInquiryAdminDetail (tb_board_post, tb_board_cmt, tb_file)
 9) FAQ 의견
    화면: [의견 보기] / [검색어 통계] (btnFeedback / btnKeywordStat): ⑦-2 / ⑦-3 → API GET /api/admin/faqs/{id}/feedbacks,
           /api/admin/faqs/search-stats
    API : GET /api/admin/faqs/{id}/feedbacks  (요청: days(기본 90), page, size)
    서버: FaqAdminService.getFeedbacks
    DB  : selectFaqFeedbacks (tb_board_post_feedback)
[오후]
 10) 검색어 통계
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/faqs/search-stats  (요청: days(기본 30), zero_only, category)
    서버: FaqAdminService.getSearchStats
    DB  : selectSearchStats (tb_faq_search_log)
 11) 담당 확인·배정·이관
    화면: [담당 확인] (btnTake): mode=TAKE, 확인창 없이 처리 후 행 갱신 → API POST /api/admin/inquiries/{id}/assign / 【이관】 / 【배정】
           (btnTransferOk): 사유/대상 검증 → 저장 → 목록 갱신, 새 담당에게 알림 → API POST /api/admin/inquiries/{id}/assign
    API : POST /api/admin/inquiries/{id}/assign  (요청: mode(TAKE|ASSIGN|TRANSFER), assignee_id, to_dept_id, reason, version)
    서버: InquiryAdminService.assign
    DB  : updateInquiryAssign (tb_board_post)
 12) 답변 등록
    화면: 【답변 등록】 (btnAnswer): 빈 답변 검사 → 저장 → 토스트 → 다음 미처리 선택 → API POST /api/admin/inquiries/{id}/answer
    API : POST /api/admin/inquiries/{id}/answer  (요청: answer_body, file_grp_id, file_ids[], notify_yn, version)
    서버: InquiryAdminService.answer
    DB  : updateInquiryAnswer (tb_board_post)
 13) 답변 수정
    화면: 【답변 수정】 (btnAnswer): 사유 검사 → ⑧ 확인 → 이력 저장/수정 알림 → API PUT /api/admin/inquiries/{id}/answer
    API : PUT /api/admin/inquiries/{id}/answer  (요청: answer_body, file_ids[], edit_reason, notify_yn, version)
    서버: InquiryAdminService.updateAnswer
    DB  : updateInquiryAnswer (tb_board_post)
 14) 답변 임시저장
    화면: [임시저장] (btnAnsDraft): 본인 답변 임시본 저장(30초 자동 포함), 상태 변화 없음 → API PUT /api/admin/inquiries/{id}/answer-draft
    API : PUT /api/admin/inquiries/{id}/answer-draft
    서버: InquiryAdminService.saveDraft
 15) 팝업: FAQ 등록·수정
    화면: CSM_FAQ_EDIT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 16) 팝업: 의견 보기
    화면: CSM_FAQ_FEEDBACK_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 17) 팝업: 검색어 통계
    화면: CSM_FAQ_KEYWORD_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 36일차 · 03/25(목)

```text
▪ 1조 │ 설문조사 (CMN_SURVEY)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [초기화], [설문 관리], 응답 변경, 【제출】, [목록으로] / 뒤로 가기
 3) 설문 목록 조회
    화면: 탭 변경: 탭에 맞는 기본 정렬로 1페이지 조회, URL 쿼리 갱신(history.replaceState) / [조회]: 검색어 검사(50자) → page=1 조회
    API : GET /api/portal/surveys  (요청: tab, anonymous_yn, owner_dept_id , keyword, page, size, sort)
    서버: Service.list
 4) 요약 조회
    화면: 화면 로드: URL 쿼리/sessionStorage에서 탭/조건 복원 → 건수와 목록 동시 조회
    API : GET /api/portal/surveys/summary  (요청: anonymous_yn, owner_dept_id, keyword)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) 설문 상세 조회
    화면: [참여하기]: #/form/{id} 전환, 문항 렌더, 첫 문항 초점
    API : GET /api/portal/surveys/{id}  (요청: path id)
    서버: Service.detail
    DB  : selectSurveyDetail
 6) draft 목록 조회
    화면: [이어 쓰기]: 설문 + 임시 저장본 로드 → ⑨ 안내 → 응답 채우기
    API : GET /api/portal/surveys/{id}/draft  (요청: path id (실명 설문만))
    서버: Service.saveDraft
    DB  : selectDraft/upsertDraft/deleteDraft
 7) 내 정보 목록 조 회
    화면: [내 응답]: ⑧ 팝업. 익명 설문은 버튼 없음 / [응답 수정하기]: 수정 모드로 ⑤ 열기, 제출 버튼 문구 【수정 제출】
    API : GET /api/portal/surveys/{id}/responses/me  (요청: path id (실명 설문만))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 8) results 목록 조 회
    화면: [결과 보기]: #/result/{id} 전환
    API : GET /api/portal/surveys/{id}/results  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 9) draft 저장
    화면: 자동 임시 저장: 변경이 있을 때만. 익명은 localStorage. 실패 시 L 안내 후 다음 주기 재시도 / [임시 저장]: 버튼 잠금 → 저장 → 토스트 임시
           저장했습니다. (14:05)
    API : PUT /api/portal/surveys/{id}/draft  (요청: answers, survey_version)
    서버: Service.saveDraft
    DB  : deleteExpiredDrafts
 10) responses 등록
    화면: 【제출하기】: 잠금 → 201 완료 화면, 임시 저장본 삭제(서버는 같은 트랜잭션, 로컬은 성공 후)
    API : POST /api/portal/surveys/{id}/responses  (요청: answers, survey_version)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 11) 내 정보 저장
    화면: 【수정 제출】: 진행 중/수정 허용 설문만. 성공 토스트 "응답을 고쳤습니다."
    API : PUT /api/portal/surveys/{id}/responses/me  (요청: answers, survey_version)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 12) extend(재사용) 등록
    화면: 【로그인 연장】: 세션 연장, 팝업 닫고 원래 초점으로
    API : POST /api/auth/session/extend
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 13) draft 삭제
    화면: 【이어 쓰기】/[처음부터]: 임시 저장본 적용 또는 삭제 후 빈 설문
    API : DELETE /api/portal/surveys/{id}/draft  (요청: path id)
    서버: Service.saveDraft
    DB  : deleteExpiredDrafts
 14) 팝업: 제출 확인
    화면: CMN_SURVEY_SUBMIT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 15) 팝업: 내 응답 보기
    화면: CMN_SURVEY_MYANS_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 16) 팝업: 이어 쓰기 안내
    화면: CMN_SURVEY_RESUME_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 게시판 관리 [FAQ·Q&A 탭] (CSM_BRD_MGT ← CSM_FAQ_QNA_MGT) 2/2
[오전]
 1) 보충 답변 댓글
    화면: 보충 답변 댓글 (btnStaffCmt): 댓글 저장(STAFF), 처리 중이면 답변 완료로 → API POST /api/admin/inquiries/{id}/comments
    API : POST /api/admin/inquiries/{id}/comments  (요청: body)
    서버: InquiryCommentService.createStaffComment
    DB  : insertStaffComment (tb_board_cmt)
 2) FAQ 등록
    화면: 【저장】 (btnFaqSave): 분류/질문/답변 필수 검사 → 저장 → 닫고 재조회 → API POST /api/admin/faqs 또는 PUT /api/admin/faqs/{id}
    API : POST /api/admin/faqs  (요청: FaqSaveReq(action DRAFT|SAVE, category_code, title, answer_body …)
    서버: FaqAdminService.create
 3) FAQ 수정
    화면: 【저장】 (btnFaqSave): 분류/질문/답변 필수 검사 → 저장 → 닫고 재조회 → API POST /api/admin/faqs 또는 PUT /api/admin/faqs/{id}
    API : PUT /api/admin/faqs/{id}
    서버: FaqAdminService.update
 4) FAQ 순서 저장
    화면: 【순서 저장】 (btnSortSave): 분류 안 전체 순서 + version 전송 → 성공 시 재조회 → API PATCH /api/admin/faqs/sort
    API : PATCH /api/admin/faqs/sort  (요청: category_code, items[{id, sort_ordr, version}])
    서버: FaqAdminService.saveSort
 5) FAQ 상태 일괄
    화면: [게시] [숨김] [삭제] [복구] (btnFaqPublish 등): ⑧ → action별 처리, 건별 결과 → API PATCH /api/admin/faqs/status
    API : PATCH /api/admin/faqs/status  (요청: items[{id, version}], action(PUBLISH|HIDE|DELETE|RESTORE ), reason)
    서버: FaqAdminService.changeStatus
    DB  : updateFaqStatus (tb_board_post)
[오후]
 6) 유사어 추가
    화면: [유사어 추가] (btnAddSynonym): 기존 키워드 선택 → 쌍방 2행 저장 → API POST /api/admin/faqs/synonyms
    API : POST /api/admin/faqs/synonyms
    서버: FaqAdminService.addSynonym
 7) 문의 엑셀
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/admin/inquiries/export  (요청: 목록 조건 + reason(10~200자))
    서버: InquiryAdminService.export
 8) 팝업: 담당자 배정·이관
    화면: CSM_QNA_ASSIGN_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 9) 팝업: 답변 수정 이력
    화면: CSM_QNA_ANSWER_HIST_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 37일차 · 03/26(금)

```text
▪ 1조 │ 알림함 (CMN_MSG_BOX)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 체크, [선택 숨기기], [미확인 모두 읽음], [읽은 알림 비우기], 체크 변경, 방해금지 변경, [내 정보에서 변경], [변경 취소], Esc / 팝업 닫기
 3) 알림 목록 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/notifications  (요청: group, from, to, read_yn(또는 unread_only), keyword, page, size, sort)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) 알림 상세 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/notifications/{id}  (요청: path id(recipient_id))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) link 목록 조회
    화면: [업무 화면 열기]: allowed면 MDI 탭 열기, 아니면 ⑩-3. 미확인이면 읽음도 함께
    API : GET /api/com/notifications/{id}/link  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) notification-set tings 목록 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/me/notification-settings
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 7) read 수정
    화면: 행 선택: 상세 표시. 미확인이면 read 호출, 응답 unread_cnt로 ②③벨 갱신 / [선택 읽음]: 잠금 → 성공 시 행 표시 변경, 토스트 "n건을 읽음
           처리했습니다."
    API : PATCH /api/com/notifications/read  (요청: {ids[]} 또는 {scope:"all", group ?, received_before?})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
    DB  : updateReadByIds
[오후]
 8) notification-set tings 저장
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/portal/me/notification-settings  (요청: {items[], quiet, settings_version})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 9) 알림 삭제
    화면: [n건 숨기기/비우기]: {ids} 또는 {scope:read, group}. 성공 시 목록 재조회
    API : DELETE /api/com/notifications  (요청: {ids[]} 또는 {scope:"read", group?})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 10) 팝업: 모두 읽음 확인
    화면: CMN_MSG_BOX_READALL_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 11) 팝업: 알림 숨기기 확인
    화면: CMN_MSG_BOX_HIDE_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 12) 팝업: 업무 화면 이동 불가
    화면: CMN_MSG_BOX_LINK_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 13) 팝업: 저장하지 않고 나가기
    화면: CMN_MSG_BOX_LEAVE_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 게시판 관리 [자료실 탭] · 사내 자료실 (CSM_BRD_MGT ← CSM_LIBRARY_MGT, DOC_FILE_LIB)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [초기화], [포털에서 보기], [+새 버전], [닫기] / [취소], [닫기](도움말), [자료 관리], 이전 버전 [받기(확인)]
 3) 자료 목록
    화면: [조회] (btnSearch): 조건 검증(기간) → page=1 조회, URL 쿼리 갱신 → API GET /api/admin/resources / 상태 칩 (rdoStatus): 상태 조건 바꿔
           1페이지 재조회 → API GET /api/admin/resources
    API : GET /api/admin/resources  (요청: category, status, owner_dept_id, scope, eff_from, eff_to, keyword, pinned …)
    서버: LibraryAdminService.getList
    DB  : selectLibraryList (tb_board_post, tb_dept)
 4) 상태별 건수
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/resources/summary  (요청: 목록과 같은 조건(status/page/size/sort 제외))
    서버: LibraryAdminService.getSummary
    DB  : selectLibrarySummary (tb_board_post)
 5) 자료 상세
    화면: [수정] (btnEdit): 최신 상세/updated_at 로드 후 ⑦-1 수정 모드 → API GET /api/admin/resources/{id} / 행 클릭 (grdLibrary): ⑤ 요약 + ⑥ 버전
           목록 → API GET /api/admin/resources/{id}
    API : GET /api/admin/resources/{id}  (요청: path id)
    서버: LibraryAdminService.getDetail
    DB  : selectLibraryDetail (tb_board_post, tb_dept, tb_user)
 6) 버전 목록
    화면: [수정](버전) (btnEditVer): ⑦-2 수정 모드(시행됨이면 요약만 활성) → API GET /api/admin/resources/{id}/versions
    API : GET /api/admin/resources/{id}/versions  (요청: include_withdrawn(Y/N))
    서버: LibraryVersionService.getVersions
    DB  : selectLibraryList (tb_board_post, tb_dept)
 7) 변경 이력
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/resources/{id}/histories  (요청: page, size)
    서버: LibraryAdminService.getHistory
    DB  : selectLibraryHistory (tb_sys_log)
 8) resources 목록 조회
    화면: 분류 탭 전환: 검색어 유지, 1페이지. MY_DL이면 GET me/downloads. URL 갱신 / [조회]: 기간 검증 → 1페이지 조회. 선택 자료가 결과에 있으면 유지
    API : GET /api/portal/resources  (요청: resource_type, category, owner_dept_id, ext_group, effective_from/to …)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 9) 요약 조회
    화면: 화면 로드: URL 쿼리 또는 지난번 분류 복원 → 2개 API 병렬 → URL id 또는 첫 행 상세
    API : GET /api/portal/resources/summary
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 10) resources 상세 조회
    화면: 행 클릭: ⑦ 상세, URL id 갱신(history.replaceState)
    API : GET /api/portal/resources/{id}  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 11) versions 목록 조 회
    화면: [전체 이력 보기]: ⑧-1 열기
    API : GET /api/portal/resources/{id}/versions  (요청: since_ver_id(선택))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 12) preview 목록 조 회
    화면: [미리보기]: ⑧-2, 1쪽 로드와 쪽 수. 서버가 PREVIEW 기록 / [미리보기](버전별): ⑧-2 위에 겹쳐 열기, 이전 버전 띠 표시
    API : GET /api/portal/resources/{id}/versions/{verId}/preview  (요청: file_id(선택, 기본 대표), page(1 ~))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 13) DOC_CAT_CD 목록 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/codes/DOC_CAT_CD
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 14) 자료 등록
    화면: [임시저장] (btnDraft): action=DRAFT, 팝업 유지, updated_at 갱신 → API POST /api/admin/resources 또는 PUT / 【게시】 / 【저장】
           (btnPublish): 전체 검증 → 저장 → 토스트(게시중/시행 예정) → 닫고 재조회 → API POST 또는 PUT/api/admin/resources
    API : POST /api/admin/resources  (요청: LibrarySaveReq + action(DRAFT|PUBLISH) + first_version{ver_label …)
    서버: LibraryAdminService.create
    DB  : insertLibrary (tb_board_post)
 15) 자료 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/admin/resources/{id}  (요청: LibrarySaveReq + action + updated_at)
    서버: LibraryAdminService.update
    DB  : updateLibrary (tb_board_post)
[오후]
 16) 상태 일괄 처리
    화면: [게시중지] / [다시 게시] (btnHide / btnRepublish): ⑧ → action=HIDE(사유 필수) / PUBLISH → API PATCH /api/admin/resources/status / [폐지]
           / [폐지 취소] (btnWithdraw / btnUnwithdraw): ⑧ → action=WITHDRAW(사유 필수) / UNWITHDRAW → API PATCH /api/admin/resources/status
    API : PATCH /api/admin/resources/status  (요청: items[{id, updated_at}], action(HIDE|PUBLISH|WITHDRAW|UNWITHDRAW|DELETE|RESTORE) …)
    서버: LibraryAdminService.changeStatus
 17) 바로가기 순서
    화면: 【순서 저장】 (btnSavePin): 전체 순서/해제 + updated_at 전송, 성공 시 목록 재조회 → API PATCH /api/admin/resources/pins
    API : PATCH /api/admin/resources/pins  (요청: items[{id, pin_ordr, top_yn, updated_at}])
    서버: LibraryAdminService.savePins
 18) 버전 등록
    화면: 【버전 등록】 (btnSaveVer): 버전 번호/시행일/파일 검증 → 저장 → ⑥ 재조회 → API POST /api/admin/resources/{id}/versions 또는 PUT
    API : POST /api/admin/resources/{id}/versions  (요청: ver_label, effective_date, change_summary, file_grp_id, file_ids[] …)
    서버: LibraryVersionService.addVersion
    DB  : insertLibrary (tb_board_post)
 19) 버전 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/admin/resources/{id}/versions/{verLabel}  (요청: 위와 같음 + updated_at(자료 updated_at))
    서버: LibraryVersionService.updateVersion
    DB  : updateLibrary (tb_board_post)
 20) 버전 회수
    화면: [버전 회수] (btnWithdrawVer): ⑧(회수 뒤 적용 버전 안내, 사유) → API PATCH /api/admin/resources/{id}/versions/{verLabel}/withdraw
    API : PATCH /api/admin/resources/{id}/versions/{verLabel}/withdraw  (요청: reason, updated_at)
    서버: LibraryVersionService.withdraw
 21) 내려받기 집계
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/resources/{id}/download-stats  (요청: group_by(VERSION|FILE))
    서버: READ
    DB  : selectDownloadStats (tb_file)
 22) 목록 엑셀
    화면: [엑셀 다운로드] (btnExcel): 버튼 잠금 → 다운로드(blob) → 해제. 10,000건 초과 시 조건 축소 안내 → API GET/api/admin/resources/export
    API : GET /api/admin/resources/export  (요청: 목록 조건)
    서버: LibraryAdminService.export
    DB  : selectLibraryList (tb_board_post, tb_dept)
 23) downloads 목록 조회
    화면: 내려받은 자료 조회: 최근 1년, outdated_only
    API : GET /api/portal/resources/me/downloads  (요청: outdated_only, page, size)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 24) 팝업: 자료 등록·수정
    화면: CSM_LIBRARY_EDIT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 25) 팝업: 새 버전 등록
    화면: CSM_LIBRARY_VER_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 26) 팝업: 버전 이력·내려받기 현황
    화면: CSM_LIBRARY_STAT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 27) 팝업: 필수 양식 바로가기 순서
    화면: CSM_LIBRARY_PIN_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 28) 팝업: 개정 이력·이전 버전
    화면: DOC_FILE_LIB_VER_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 29) 팝업: 미리보기
    화면: DOC_FILE_LIB_PREVIEW_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 38일차 · 03/29(월)

```text
▪ 1조 │ 행사·이벤트 (CDV_ORG_EVENT)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [초기화], [내 일정 보기], [신청 취소]/[대기 취소](목록), 【신청하기】/【대 기 신청】, [신청 내용 변경], [신청 취소]/[대기 취소], [목록으로]
           / 뒤로 가기
 3) 행사 목록 조회
    화면: 탭 변경: 탭에 맞는 기본 정렬로 1페이지 조회, URL 쿼리 갱신(history.replaceState) / [조회]: 검색어(50자)/행사 월 형식 검사 → page=1 조회
    API : GET /api/portal/events  (요청: tab, event_type_code, month, keyword, page, size, sort)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) 요약 조회
    화면: 화면 로드: URL 쿼리/sessionStorage에서 탭/조건 복원 → 건수/요약과 목록 동시 조회
    API : GET /api/portal/events/summary  (요청: event_type_code, month, keyword)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) 행사 상세 조회
    화면: 행 클릭 / [신청하기]: #/view/{id} 전환, 행사명에 초점. 목록 상태는 sessionStorage 보관 / 모집 현황 자동 갱신: visibilityState=visible일
           때만. 잔여/상태/버튼만 다시 그림(입력값 유지)
    API : GET /api/portal/events/{id}  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) participation 등 록
    화면: 【신청하기】: 버튼 잠금 → 201 결과로 ⑦, 409/403은 사유 안내 후 상세 재조회
    API : POST /api/portal/events/{id}/participation  (요청: option, memo, add_calendar_yn ( 본문 신규))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 7) participation 수 정
    화면: 【변경 저장】: version 포함 전송. 성공 토스트 "신청 내용을 바꿨습니다."
    API : PATCH /api/portal/events/{id}/participation  (요청: option, memo, add_calendar_yn, version)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 8) participation 삭 제
    화면: 【신청 취소】: 204 → 토스트 "신청을 취소했습니다." 상세/건수 재조회, 일정 삭제 결과 반영
    API : DELETE /api/portal/events/{id}/participation  (요청: query cancel_reason_code (선택, 신규))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 9) download(재사용) 목록 조회
    화면: [내려받기]: 검사 정상 파일만. 다운로드 이력은 공통 파일 모듈이 기록
    API : GET /api/files/{fileId}/download  (요청: path fileId)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 10) 팝업: 신청 확인
    화면: CDV_EVENT_APPLY_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 11) 팝업: 신청 결과
    화면: CDV_EVENT_DONE_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 12) 팝업: 신청 취소 확인
    화면: CDV_EVENT_CANCEL_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 13) 팝업: 신청 내용 변경
    화면: CDV_EVENT_EDIT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 업무 문서함 (DOC_SHR_MGT)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [초기화], 파일 선택
 3) documents 목록 조회
    화면: 탭 전환: 탭별 조건 초기화(검색어 유지), 폴더 트리 다시 불러오기, URL 갱신 / 폴더 클릭: 폴더와 하위 폴더 문서 조회(하위 포함 여부 [확인
           필요]), 1페이지
    API : GET /api/portal/documents  (요청: scope(MY|DEPT|SHARE), dept_id, folder_id, sharer_id, sec_grade, ext_group …)
    서버: Service.upload
 4) 요약 조회
    화면: 화면 로드: URL 쿼리 또는 지난번 탭 복원 → 3개 API 병렬 호출 → 첫 행 상세
    API : GET /api/portal/documents/summary
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) documents 상세 조회
    화면: [정보 수정]: 최신 상세/version 로드 후 ⑧-1 수정 모드 / [공유 설정]: ⑧-2 열기(현재 공유 목록 포함)
    API : GET /api/portal/documents/{id}  (요청: path id)
    서버: Service.delete
 6) preview 목록 조 회
    화면: [미리보기]: 1쪽 로드, 쪽 수 받기. 서버가 PREVIEW 기록
    API : GET /api/portal/documents/{id}/preview  (요청: page(1~), width(PC 1000 / 모바일 720))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 7) share-targets 목 록 조회
    화면: 대상 검색: 사람/부서 혼합 결과 최대 20건. 이미 추가된 대상은 [추가됨]
    API : GET /api/portal/documents/share-targets  (요청: keyword(2자 이상 또는 초성), type(USER|DEPT|ALL))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 8) folders 목록 조 회
    화면: 부서 변경: 부서 폴더 트리/목록 다시 조회. 선택값 기억
    API : GET /api/portal/documents/folders  (요청: scope, dept_id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 9) access-logs 목록 조회
    화면: [기록 보기]: ⑧-5 열기, 최근 1개월
    API : GET /api/portal/documents/{id}/access-logs  (요청: from, to, action, page, size)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 10) documents 등록
    화면: 【저장】(등록): multipart(file + meta JSON) → 진행률 → 201 → 토스트 "문서를 올렸습니다." → 새 문서 선택
    API : POST /api/portal/documents  (요청: multipart: file + meta(JSON: title, description, tags, scope, dept_id …)
    서버: Service.upload
 11) documents 수정
    화면: 【저장】(수정): 메타만 저장(version). 409면 입력값 유지 + 다시 불러오기
    API : PUT /api/portal/documents/{id}  (요청: title, description, tags, sec_grade_code, version)
    서버: Service.delete
 12) content 저장
    화면: [내용 바꾸기]: 같은 확장자 검사 → 업로드 → 버전 증가, 검사 다시 시작
    API : PUT /api/portal/documents/{id}/content  (요청: multipart: file(같은 확장자), version)
    서버: Service.replace
 13) shares 저장
    화면: 【공유 저장】: 전체 목록 교체(version). 성공 시 "3곳에 공유했습니다." 토스트, ⑦ 갱신
    API : PUT /api/portal/documents/{id}/shares  (요청: {targets[{target_type, target_id , permission, expires_on}], message, version})
    서버: Service.share
    DB  : deleteSharesByDoc/insertShares
[오후]
 14) folders 등록
    화면: [+ 새 폴더]: 이름 입력 → 생성 → 트리에 추가하고 선택
    API : POST /api/portal/documents/folders  (요청: scope, dept_id, parent_folder_id , folder_nm)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 15) folders 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/portal/documents/folders/{folderId}  (요청: folder_nm, version)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 16) move 수정
    화면: [폴더 이동]: ⑧-4 → 이동 → 목록 재조회 / 【옮기기】: items[{id, version}] + folder_id, 건별 결과
    API : PATCH /api/portal/documents/move  (요청: {items[{id, version}], folder_id})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 17) documents 삭제
    화면: [삭제]: ⑨ 확인 → 건별 삭제 요청 → 결과 n건/실패 n건 토스트 → 목록/용량 갱신 / 【삭제】: 버튼 잠금 → 결과 표시 → 목록/탭 숫자/용량 갱신
    API : DELETE /api/portal/documents/{id}  (요청: query version)
    서버: Service.delete
 18) shares 삭제
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : DELETE /api/portal/documents/{id}/shares/{shareId}  (요청: path shareId (구현은 userId))
    서버: Service.unshare
 19) folders 삭제
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : DELETE /api/portal/documents/folders/{folderId}  (요청: query version)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 20) download 목록 조 회
    화면: [내려받기]: 1건 직접, 여러 건 zip. 제외 건(열람만/검사 중)은 확인창으로 먼저 알림
    API : GET /api/portal/documents/{id}/download  (요청: path id)
    서버: Service.download
 21) download-zip 등 록
    화면: [내려받기]: 1건 직접, 여러 건 zip. 제외 건(열람만/검사 중)은 확인창으로 먼저 알림
    API : POST /api/portal/documents/download-zip  (요청: {ids[]} 최대 20건)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 22) 팝업: 문서 올리기·정보 수정
    화면: DOC_SHR_EDIT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 23) 팝업: 공유 설정
    화면: DOC_SHR_SHARE_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 24) 팝업: 미리보기
    화면: DOC_SHR_PREVIEW_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 25) 팝업: 폴더 만들기·이동
    화면: DOC_SHR_FOLDER_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 26) 팝업: 열람·내려받기 기록
    화면: DOC_SHR_HIST_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 39일차 · 03/30(화)

```text
▪ 1조 │ 갤러리 (USR_GALLERY_LIST)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [앨범 올리기]
 3) 앨범 목록
    화면: 화면 로드 (-): URL 쿼리 복원 → API(GET gallery) → ③ 그림. post_id 있으면 ⑤ / [조회] / [초기화] (btnSearch / btnReset): 기간/제목 검증 →
           API(GET gallery?조건) → ③
    API : GET /api/portal/gallery  (요청: cat_nm, from, to, keyword, page)
    서버: GalleryQueryService.list
 4) 앨범 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/gallery/{post_id}  (요청: path post_id)
    서버: GalleryQueryService.detail
    DB  : selectAlbumDetail (tb_board_post, tb_user)
 5) 앨범 등록
    화면: 【등록하기】 (btnSave): API(POST gallery 또는 PUT gallery/{post_id}, updated_at) → 토스트, ⑤ 열기
    API : POST /api/portal/gallery  (요청: AlbumReq)
    서버: GalleryAlbumService.create
    DB  : insertAlbum (tb_board_post)
 6) 앨범 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/portal/gallery/{post_id}  (요청: AlbumReq, updated_at)
    서버: GalleryAlbumService.update
    DB  : updateAlbum (tb_board_post)
[오후]
 7) 댓글 등록
    화면: [댓글 등록] (btnComment): API(POST gallery/{post_id}/comments) → 댓글 다시 그림
    API : POST /api/portal/gallery/{post_id}/comments  (요청: comment_cntnt)
    서버: GalleryCommentService.add
    DB  : insertAlbum (tb_board_post)
 8) 내리기 요청
    화면: 【요청 보내기】 (btnTakedown): API(POST gallery/{post_id}/takedown, file_id, reason) → "요청을 보냈습니다."
    API : POST /api/portal/gallery/{post_id}/takedown  (요청: file_id, reason_code)
    서버: GalleryAlbumService.takedown
    DB  : insertTakedown (tb_inquiry)
 9) 앨범 삭제
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : DELETE /api/portal/gallery/{post_id}  (요청: updated_at)
    서버: GalleryAlbumService.delete
 10) 댓글 삭제
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : DELETE /api/portal/gallery/comments/{comment_id}  (요청: path)
    서버: GalleryCommentService.remove
 11) 사진 업로드
    화면: 사진 고르기 (filePhotos): 선검사 → API(POST /api/files?policy_code=GALLERY, 3장씩) → 사진별 결과
    API : POST /api/files  (요청: multipart)
    서버: FileService.upload
 12) 원본 내려받기
    화면: [원본 내려받기] (btnOrigin): API(GET /api/files/{file_id}/download) → 내려받기, PII 로그
    API : GET /api/files/{file_id}/download  (요청: path)
    서버: FileService.download

▪ 2조 │ 공지사항 관리 [배너·팝업 탭] (CSM_NOTI_MGT ← CSM_BANNER_MGT)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [초기화], 유형, 상태 칩, [+신규], 페이지/건수, [미리보기], [취소], [도움말]
 3) 상태 요약
    화면: [조회] (btnSearch): 기간 역전/1년 검증 → GET /banners/summary, GET /banners 병렬 → ④ 첫 행 선택
    API : GET /api/admin/banners/summary  (요청: ② 조건)
    서버: BannerAdminService.getSummary
    DB  : selectBannerSummary (tb_banner)
 4) 목록
    화면: [조회] (btnSearch): 기간 역전/1년 검증 → GET /banners/summary, GET /banners 병렬 → ④ 첫 행 선택
    API : GET /api/admin/banners  (요청: ② 조건+page,size,sort)
    서버: BannerAdminService.getList
    DB  : selectBannerList (tb_banner)
 5) 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/admin/banners/{id}  (요청: path id)
    서버: BannerAdminService.getDetail
    DB  : selectBannerDetail (tb_banner, tb_file)
 6) 순서 조회
    화면: [노출순서] (btnOrder): GET /banners/order?position= → ⑦-3
    API : GET /api/admin/banners/order  (요청: position)
    서버: BannerAdminService.getOrder
    DB  : selectBannerOrderList (tb_banner)
 7) 사용자 노출
    화면: [조회] (btnSearch): 기간 역전/1년 검증 → GET /banners/summary, GET /banners 병렬 → ④ 첫 행 선택
    API : GET /api/portal/banners  (요청: position)
    서버: BannerPortalService.getActive
    DB  : selectPortalBannerList (tb_banner)
 8) 등록
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/admin/banners  (요청: BannerSaveReq)
    서버: BannerAdminService.create
    DB  : insertBanner (tb_banner)
[오후]
 9) 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/admin/banners/{id}  (요청: BannerSaveReq+updated_at)
    서버: BannerAdminService.update
    DB  : updateBanner (tb_banner)
 10) 상태 변경
    화면: [게시중지] (btnStop): ⑧ 확인창(사유) → PATCH /banners/status {action:STOP} → end_date 어제 → ⑧-2 / [삭제] (btnDelete): ⑧ 확인창(노출중
           제외) → PATCH /banners/status {action:DELETE} → ⑧-2
    API : PATCH /api/admin/banners/status  (요청: action,items[],reason)
    서버: BannerAdminService.changeStatus
 11) 순서 저장
    화면: 【순서 저장】 (btnSaveOrder): PATCH /banners/order {position, items[]} → 200 토스트 / 409 다시 조회 안내
    API : PATCH /api/admin/banners/order  (요청: position, items[])
    서버: BannerAdminService.saveOrder
    DB  : updateBannerSortOrdr (tb_banner)
 12) 오늘 숨김
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/portal/banners/{id}/dismiss  (요청: {dismiss_type:TODAY})
    서버: BannerPortalService.dismiss
    DB  : updateUserPopupHide (tb_user)
 13) 엑셀
    화면: [엑셀 다운로드] (btnExcel): 버튼 잠금 → GET /banners/export → 파일 저장 → 잠금 해제
    API : GET /api/admin/banners/export  (요청: ② 조건)
    서버: BannerExcelExporter.export
    DB  : selectBannerExcelList (tb_banner)
 14) 팝업: 배너·팝업 등록·수정
    화면: CSM_BANNER_EDIT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 15) 팝업: 미리보기
    화면: CSM_BANNER_PREVIEW_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 16) 팝업: 노출 순서
    화면: CSM_BANNER_ORDER_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 40일차 · 03/31(수)

```text
▪ 1조 │ 교육관리 (USR_EDU_LIST)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 요약 카드, [초기화]
 3) 요약 카드
    화면: 화면 로드 (-): URL 해시/쿼리 복원 → API(GET training/summary, training/courses) 동시 호출 → ② ④ 그림 / 기준연도 변경 (cboYear): API(GET
           training/summary?year, training/applies?year) → ② ⑥ 갱신
    API : GET /api/portal/training/summary  (요청: year)
    서버: TrainingQueryService.summary
    DB  : selectSummary (tb_edu_apply, tb_edu_course)
 4) 과정 목록
    화면: [조회] (btnSearch): 과정명 2자 검증 → API(GET training/courses?조건) → ④ 다시 그림, URL 쿼리 갱신
    API : GET /api/portal/training/courses  (요청: state, keyword, page, size)
    서버: TrainingQueryService.courses
    DB  : selectCourses/countCourses (tb_edu_course, tb_edu_apply)
 5) 과정 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/training/courses/{course_id}  (요청: path course_id)
    서버: TrainingQueryService.detail
    DB  : selectCourseDetail (tb_edu_course, tb_edu_apply)
[오후]
 6) 일정 겹침 확인
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/training/courses/{course_id}/conflicts  (요청: path)
    서버: EduConflictService.check
 7) 내 신청·이수 이력
    화면: 탭 전환 (tabEdu): 해시 변경 → 이력 탭이면 API(GET training/applies?year) → ⑥ 그림
    API : GET /api/portal/training/applies  (요청: year, status_code, page)
    서버: TrainingQueryService.history
 8) 신청·대기
    화면: 【신청하기】 (btnSubmitApply): API(POST training/courses/{course_id}/apply, wait_yn N) → 토스트, ② ④ 다시 조회. 409 FULL이면 ⑤-1 /
           【대기 신청하기】 (btnSubmitWait): API(POST .../apply, wait_yn Y) → "대기 3번으로 신청했습니다." ② ④ 다시 조회
    API : POST /api/portal/training/courses/{course_id}/apply  (요청: wait_yn, schedule_yn)
    서버: EduApplyService.apply
    DB  : insertApply (tb_edu_apply)
 9) 신청 취소
    화면: [취소] / [대기 취소] (btnCancel): ⑥-1 열기 → API(POST training/applies/{apply_id}/cancel, updated_at) → 토스트, ② ④ ⑥ 다시 조회
    API : POST /api/portal/training/applies/{apply_id}/cancel  (요청: updated_at)
    서버: EduApplyService.cancel
 10) 이력 엑셀
    화면: [엑셀 다운로드] (btnExcel): API(GET training/applies/export?year) → xlsx 내려받기, 처리 중 버튼 잠금
    API : GET /api/portal/training/applies/export  (요청: year)
    서버: TrainingQueryService.export
    DB  : selectMyAppliesForExport (tb_edu_apply, tb_edu_course)

▪ 2조 │ 알림 템플릿 관리 (CSM_MSG_TPL) 1/2
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 화면 로드, [즐겨찾기], 탭 전환, [초기화], [상세조건], [신규등록], 상세 탭 전환, 알림유형 변경, 긴급여부 변경, 보내는 곳 체크, 자동 입력값
           클릭, 본문 입력, [취소], [적용](미리보기 예시 값), [전후 비교](이력), 【사용중지】(확 인창), [닫기](도움말)
 3) 템플릿 목록
    화면: [조회] (btnSearch): 미저장 확인 → GET /api/com/notification-templates → 목록 렌더 → 이전 선택 복원 또는 첫 행
    API : GET /api/com/notification-templates  (요청: TplSearch)
    서버: NotifTplAdminService.getTemplates
    DB  : selectTplList (tb_ntcn_tmpl, tb_user)
 4) 템플릿 상세
    화면: 목록 행 (grdTpl): 미저장 확인 → GET /api/com/notification-templates/{tpl_id} → ④⑤ 바인딩, 자동 입력값 갱신
    API : GET /api/com/notification-templates/{tpl_id}
    서버: NotifTplAdminService.getTemplate
    DB  : selectTplDetail (tb_ntcn_tmpl, tb_user)
 5) 코드 중복확인
    화면: [중복확인] (btnCheckCode): 형식 검사 → GET .../check-code?tpl_code= → 사용 가능 또는 이미 사용 중
    API : GET /api/com/notification-templates/check-code
    서버: NotifTplAdminService.checkCode
    DB  : countByCode (tb_ntcn_tmpl)
 6) 최근 30일 현황
    화면: [사용중지] (btnUseToggle): GET .../{id}/usage(30일 발송/대기 건수) → ⑦-4 → PATCH .../use
    API : GET /api/com/notification-templates/{tpl_id}/usage
    서버: NotifTplAdminService.getUsage
    DB  : selectTplUsage (tb_ntcn_his)
 7) 허용 변수
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/notification-templates/variables
    서버: NotifTplAdminService.getVariables
 8) 테스트 수신처
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/notification-templates/test-send/targets
    서버: NotifTplAdminService.getTestTargets
    DB  : countTestSend (tb_ntcn_his)
 9) 변경 이력
    화면: [변경이력] (btnHistory): ⑦-3 오픈 → GET .../{id}/histories
    API : GET /api/com/notification-templates/{tpl_id}/histories
    서버: NotifTplAdminService.getHistories
    DB  : selectHistories (tb_master_change_his)
 10) 채널 설정 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/notification-channels/config  (요청: 없음)
    서버: NotifChannelConfigService.getConfig
    DB  : selectConfigs (tb_sys_config)
 11) 템플릿 등록
    화면: 【저장】 (btnSave): 전체 검증 → POST 또는 PUT /api/com/notification-templates[/{id}](version) → 토스트 → 재조회
    API : POST /api/com/notification-templates  (요청: TplSave)
    서버: NotifTplAdminService.saveTemplate
    DB  : insertTpl (tb_ntcn_tmpl)
[오후]
 12) 템플릿 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/com/notification-templates/{tpl_id}
    서버: NotifTplAdminService.saveTemplate
    DB  : updateTpl (tb_ntcn_tmpl)
 13) 사용 전환
    화면: [사용중지] (btnUseToggle): GET .../{id}/usage(30일 발송/대기 건수) → ⑦-4 → PATCH .../use / [다시 사용] (btnUseToggle): 간단 확인 → PATCH
           .../use → 목록과 상태 배지 갱신
    API : PATCH /api/com/notification-templates/use  (요청: UseChange)
    서버: NotifTplAdminService.changeUse
    DB  : updateTplUse (tb_ntcn_tmpl)
 14) 미리보기
    화면: [미리보기] (btnPreview): POST .../preview(편집 중 draft + 예시 값) → ⑦-1 오픈
    API : POST /api/com/notification-templates/preview
    서버: NotifTplAdminService.preview
 15) 테스트 발송
    화면: 【테스트 발송】 (⑦-2) (btnTestConfirm): 버튼 잠금 → POST .../test-send → 202 채널별 접수 결과 표시 → 이력 링크
    API : POST /api/com/notification-templates/test-send
    서버: NotifTplAdminService.testSend
 16) 채널 설정 저장
    화면: 【설정 저장】 (btnCfgSave): 검증(시간 형식, 범위) → 채널 끄기 포함 시 확인창 → PUT .../config → 토스트
    API : PUT /api/com/notification-channels/config  (요청: ConfigSave)
    서버: NotifChannelConfigService.saveConfig
    DB  : updateConfig/insertConfig (tb_sys_config)
 17) 메일 연결테스트
    화면: [연결테스트] (btnSmtpTest): POST /api/com/notification-channels/mail/ping → 성공/실패 토스트(서버 메시지 미노출)
    API : POST /api/com/notification-channels/mail/ping
    서버: 없음
 18) 목록 엑셀
    화면: [엑셀] (btnExcel): 버튼 잠금 → GET .../excel blob 다운로드 → 잠금 해제. 파일명 msg-tpl_YYYYMMDD.xlsx
    API : GET /api/com/notification-templates/excel  (요청: TplSearch)
    서버: NotifTplAdminService.exportTemplates
    DB  : selectTplList (tb_ntcn_tmpl, tb_user)
 19) 팝업: 미리보기
    화면: CSM_MSG_TPL_PREV_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 20) 팝업: 테스트 발송
    화면: CSM_MSG_TPL_TEST_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 21) 팝업: 변경 이력
    화면: CSM_MSG_TPL_HIST_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

---

## S5 기준정보·운영감사

### 41일차 · 04/01(목)

```text
▪ 1조 │ 시스템 관리·환경설정 (CIM_SYS_MGT, CIM_SYS_CFG) 1/2
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [도움말], [즐겨찾기], [초기화], [시스템 등록], [엑셀], 탭 전환, [열기], [취소], 연결 현황, [설정등록], 그리드 셀 편집, [정책등록] / [상세],
           [사용중지] / [다시 사용], 【값 보기】, 【적용】(파일 상세), 【사용중지】, [닫기](도움말)
 3) systems 등록
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/com/systems  (요청: SystemSave: sys_code, sys_nm, portal_type_code, base_url, sys_desc, sort_ordr …)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) 【저장】
    화면: 【저장】 (btnBaseSave): 검증 → POST 또는 PUT /api/com/systems/{id}(version) → 재조회 / [사용중지] / [다시 사용] (btnSysUnuse /
           btnSysReuse): 사용중지: ⑨-5 확인 → PUT /api/com/systems/{id}(use_yn=N, reason, version). 다시 사용: 확인창 → 같은 …
    API : PUT /api/com/systems/{sys_id}  (요청: SystemSave(sys_code 제외) + version, use_yn=N이면 reason)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) 【저장】(설정)
    화면: 【저장】(설정) (btnConfSave): 비밀값 키 검사 → POST .../configs 또는 PUT .../configs/{conf_id} → 팝업 닫고 재조회
    API : POST /api/com/systems/{sys_id}/configs  (요청: SysConfSave + target_sys_ids[] + reason)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) 수정 (configs)
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/com/systems/{sys_id}/configs/{conf_id}  (요청: SysConfSave(conf_key 제외, conf_val 생략=유지) + version + reason)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 7) 사용중지 / 다시 사용
    화면: [사용중지] / [다시 사용] (btnConfUnuse): 확인창(사유) → PATCH .../configs/use → 그리드 재조회
    API : PATCH /api/com/systems/{sys_id}/configs/use  (요청: items[{conf_id, version}], use_yn, reason)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 8) 값 보기
    화면: [값 보기] (btnConfUnmask): ⑨-3 → POST .../configs/{conf_id}/unmask → 셀 원문 30초 표시 후 재마스킹
    API : POST /api/com/systems/{sys_id}/configs/{conf_id}/unmask  (요청: reason)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 9) 화면에 바로 반영
    화면: [화면에 바로 반영] (btnConfCache): 확인창 → POST /api/com/cache/refresh {targets:[SYS_CONF], scope:{sys_code}} → 노드별 결과 토스트
    API : POST /api/com/cache/refresh  (요청: CacheRefreshRequest {targets:[SYS_CONF], mode, scope{sys_code}})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 10) 팝업: 설정 등록·수정
    화면: CIM_SYS_CONF_EDIT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 11) 팝업: 설정 변경이력
    화면: CIM_SYS_CONF_HIST_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 시스템 모니터링 [운영 현황 첫 화면] (OAM_ERR_LOG ← OAM_OPS_STATUS) 1/2
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [초기화], 자동 갱신, [일시정지], [바로가기], [일일 보고 내려받기], 카드 [바로가기], 지표 선택, [이동], 페이지/건수, [시스템 관리에서 변경],
           [도움말]
 3) 운영 요약
    화면: 【조회】 (btnSearch): 버튼 잠금 → GET /ops-status/summary, /trend, /events 병렬 → 영역별 표시 → 잠금 해제
    API : GET /api/oam/ops-status/summary  (요청: range, sys_id)
    서버: OpsStatusService.getSummary
    DB  : selectErrorSummary (tb_sys_log)
 4) 추이
    화면: 목록·상세 영역에 값 표시
    API : GET /api/oam/ops-status/trend  (요청: range,sys_id,metrics)
    서버: OpsStatusService.getTrend
    DB  : selectOpsTrend (tb_sys_log, tb_batch_run, tb_if_run)
 5) 이상 이벤트
    화면: 구분 필터 (cboCategory): GET /ops-status/events?category= 1페이지 재조회
    API : GET /api/oam/ops-status/events  (요청: range,category,page)
    서버: OpsEventQueryService.list
    DB  : selectOpsEventList (tb_sys_log, tb_batch_run, tb_if_run, tb_ops_check)
[오후]
 6) 임계치 기준
    화면: [임계치 기준] (btnThreshold): GET /ops-status/thresholds → ⑧ 팝업
    API : GET /api/oam/ops-status/thresholds
    서버: OpsThresholdEvaluator.getList
    DB  : selectOpsThresholds (tb_sys_config)
 7) 일일 보고
    화면: 【내려받기】 (btnReportDownload): 검증 → POST /ops-status/report → blob 저장 → 토스트 → 팝업 닫기
    API : POST /api/oam/ops-status/report  (요청: report_date,sys_id,parts[])
    서버: OpsReportExporter.export
 8) 팝업: 임계치 기준 보기
    화면: OAM_OPS_THRESHOLD_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 9) 팝업: 일일 운영 보고 내려받기
    화면: OAM_OPS_REPORT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 42일차 · 04/02(금)

```text
▪ 1조 │ 시스템 관리·환경설정 (CIM_SYS_MGT, CIM_SYS_CFG) 2/2
[오전]
 1) systems 조회
    화면: [조회] (btnSearch): 미저장 변경 확인 → GET /api/com/systems → 목록 렌더 → 이전 선택 복원 또는 첫 행
    API : GET /api/com/systems  (요청: keyword, portal_type_code, use_yn, page, size, sort)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 2) 상세 조회 (systems)
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/systems/{sys_id}  (요청: path sys_id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 3) operation-summary 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/systems/{sys_id}/operation-summary  (요청: path sys_id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) 코드 중복 확인
    화면: 시스템 코드 (txtSysCode): GET /api/com/systems/code-availability?sys_code= → 중복이면 칸 오류
    API : GET /api/com/systems/code-availability  (요청: sys_code, exclude_sys_id(수정 시))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) configs 조회
    화면: [검색] (btnConfSearch): GET /api/com/systems/{sys_id}/configs?conf_cat_code=&keyword=&use_yn=&page=
    API : GET /api/com/systems/{sys_id}/configs  (요청: conf_cat_code, keyword, use_yn, page, size)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) 상세 조회 (configs)
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/systems/{sys_id}/configs/{conf_id}  (요청: path)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 7) check-key 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/systems/{sys_id}/configs/check-key  (요청: conf_key)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 8) 이력 조회
    화면: [변경이력] (btnConfHist): ⑨-2 → GET .../configs/histories?conf_id=
    API : GET /api/com/systems/{sys_id}/configs/histories  (요청: conf_id, change_type, changed_by, from, to, page, size)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 9) security-policy 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/systems/{sys_id}/security-policy  (요청: (CIM_SEC_POL 4.1))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 10) 엑셀 내보내기
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/systems/export  (요청: 목록 조회 조건)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 11) policies 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/files/policies  (요청: biz_type (+sys_id 추가, biz_type 선택화 [확인 필요]))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 12) 【저장】
    화면: 【저장】 (btnPolicySave): 확장자/MIME 형식, 전역 차단 검사 → PUT /api/com/files/policies(version) → 재조회
    API : PUT /api/com/files/policies  (요청: FilePolicy + version (+sys_id, max_cnt, exts[{ext, mime_type}], use_yn))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 13) 팝업: 민감정보 값 보기
    화면: CIM_SYS_CONF_UNMASK_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 14) 팝업: 파일 정책 상세
    화면: CIM_FILE_POL_DTL_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 연계 시스템·I/F 이력 (OAM_IF_MGT, OAM_LOG_IF) 1/3
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 화면 안 탭, [초기화], [신규], 페이지/건수, [취소], [시스템 모니터링], [도움말(?)]
 3) 요약
    화면: 【조회】 (btnSearch): 검색어 길이 검증 → GET /integrations/summary, GET /integrations 병렬
    API : GET /api/oam/integrations/summary  (요청: ③ 조건)
    서버: InterfaceService.getSummary
    DB  : selectIfSummary (tb_if_system, tb_if_run)
 4) 목록
    화면: 요약 카드 (pnlIfSummary): ③ 조건 설정 → GET /integrations 1페이지 재조회 / 【조회】 (btnSearch): 검색어 길이 검증 → GET
           /integrations/summary, GET /integrations 병렬
    API : GET /api/oam/integrations  (요청: 조건+page,size,sort)
    서버: InterfaceService.getList
    DB  : selectIfSystemList (tb_if_system, tb_sys_config, tb_if_run)
 5) 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/oam/integrations/{id}  (요청: path id)
    서버: InterfaceService.getDetail
    DB  : selectIfSystemDetail (tb_if_system, tb_sys_config, tb_dev_if_spec)
 6) 최근 실행
    화면: 행 선택 (grdIf): GET /integrations/{id} + GET /{id}/sync-runs?size=5 → ⑥ 갱신(이전 요청 취소)
    API : GET /api/oam/integrations/{id}/sync-runs  (요청: page,size)
    서버: IfMessageService.runsOf
    DB  : selectIfRunList (tb_if_run)
[오후]
 7) 매핑 목록
    화면: [코드 매핑] (btnMapping): ⑦-1 → GET /{id}/mappings → 변경 행 POST/PUT → 결과 표시
    API : GET /api/oam/integrations/{id}/mappings  (요청: code_grp_id)
    서버: IfCodeMapService.list
    DB  : selectIfSystemList (tb_if_system, tb_sys_config, tb_if_run)
 8) 이력 목록
    화면: 【조회】 (btnLogSearch): 기간 31일 검증 → GET /integration-messages → ③ 목록
    API : GET /api/oam/integration-messages  (요청: 탭2 ② 조건)
    서버: IfMessageService.search
    DB  : selectIfSystemList (tb_if_system, tb_sys_config, tb_if_run)
 9) 이력 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/oam/integration-messages/{box}/{id}  (요청: path)
    서버: IfMessageService.detail
    DB  : selectIfSystemDetail (tb_if_system, tb_sys_config, tb_dev_if_spec)
 10) 팝업: 연계 시스템 등록·수정
    화면: OAM_IF_EDIT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 11) 팝업: 코드 매핑
    화면: OAM_IF_MAP_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 43일차 · 04/05(월)

```text
▪ 1조 │ 로그인보안 정책 (CIM_SEC_POL)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [도움말], [즐겨찾기], 정책 탭, [더보기 v], [기본값 불러오기], 입력 칸, [ADM으로 이동], [취소], [닫기], 【버리고 이동】, 페이지 이탈, 세션
           만료
 3) 이력 조회
    화면: [변경이력] (btnHistAll): ⑨-2 오픈 → GET .../security-policy/histories
    API : GET /api/com/systems/{sys_id}/security-policy/histories  (요청: from, to, conf_key, direction, actor, page, size)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) 【저장】
    화면: 【저장】 (btnSave): 사유 검증 → 완화 포함 시 ⑨-3 → PUT .../security-policy → 200 원본 갱신/⑦ 재조회 / 409 충돌 표시. 오류가 다른 탭에
           …
    API : PUT /api/com/systems/{sys_id}/security-policy  (요청: SecPolicySave: items[{conf_key, conf_val, version}], reason, weaken_ack)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 5) 영향 미리보기
    화면: [영향 미리보기] (btnImpact): POST .../security-policy/impact {items(변경분)} → ⑨-1 팝업
    API : POST /api/com/systems/{sys_id}/security-policy/impact  (요청: items[{conf_key, conf_val}])
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) 팝업: 영향 미리보기
    화면: CIM_SEC_POL_IMPACT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 7) 팝업: 정책 변경 이력
    화면: CIM_SEC_POL_HIST_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 8) 팝업: 완화 변경 저장 확인
    화면: CIM_SEC_POL_CONFIRM_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 연계 시스템·I/F 이력 (OAM_IF_MGT, OAM_LOG_IF) 2/3
[오전]
 1) 재처리 결과
    화면: 목록·상세 영역에 값 표시
    API : GET /api/oam/integration-runs/{runId}/retry-items  (요청: path)
    서버: IfRetryService.items
 2) 등록
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/oam/integrations  (요청: IfSaveReq)
    서버: InterfaceService.create
    DB  : insertIfSystem (tb_if_system)
 3) 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/oam/integrations/{id}  (요청: IfSaveReq+updated_at)
    서버: InterfaceService.update
    DB  : updateIfSystem (tb_if_system)
 4) 사용 중지·재개
    화면: [선택 중지] (btnSuspend): ⑧ 확인창 → PATCH /integrations/use {ids, enabled_yn:N, reason} → 건별 결과 → 재조회 / [선택 재개] (btnResume):
           ⑧ 확인창 → PATCH /integrations/use {ids, enabled_yn:Y, reason} → 재조회
    API : PATCH /api/oam/integrations/use  (요청: ids[],enabled_yn,reason)
    서버: InterfaceService.changeUse
 5) 비밀값 교체
    화면: [비밀값 교체] (btnSecret): ⑧-1 → 두 값 일치/사유 검증 → PUT /{id}/secret → 204 → 입력값 지움 → 상세 재조회
    API : PUT /api/oam/integrations/{id}/secret  (요청: secret_value,reason)
    서버: IfSecretService.rotate
    DB  : updateIfSecret (tb_sys_config)
 6) 연결 시험
    화면: [연결 시험] (btnConnTest): 버튼 잠금 → POST /{id}/connection-test → ⑧-2 결과 → ⑥ 최근 시험 갱신
    API : POST /api/oam/integrations/{id}/connection-test
    서버: IfConnTestService.test
[오후]
 7) 매핑 등록
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/oam/integrations/{id}/mappings  (요청: IfMapReq)
    서버: IfCodeMapService.create
    DB  : insertIfSystem (tb_if_system)
 8) 매핑 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/oam/integrations/{id}/mappings/{mapping_id}  (요청: IfMapReq)
    서버: IfCodeMapService.update
    DB  : updateIfSystem (tb_if_system)
 9) 선택 재처리
    화면: [선택 재처리] (btnRetry): 요청키(UUID) 발급 → 탭 2 ⑧ 확인창 → POST /integration-messages/retry → ⑧-2 / [재실행] (btnRunRetry): 요청키
           발급 → 확인창 → POST /integration-runs/{runId}/retry → 202
    API : POST /api/oam/integration-messages/retry  (요청: items[],reason)
    서버: IfRetryService.retry
    DB  : updateRecordRetryRequested (tb_if_record)
 10) 팝업: 비밀값 교체
    화면: OAM_IF_SECRET_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 11) 팝업: 연결 시험 결과
    화면: OAM_IF_TEST_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 44일차 · 04/06(화)

```text
▪ 1조 │ 공통코드 관리 (CIM_CODE_MGT) 1/3
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 탭 전환, [도움말], [즐겨찾기], [초기화], [상세조건], [그룹등록], [코드추가], [위로]/[아래로], [추가취소], 셀 편집, [취소], 【적용】(상세
           팝업), [조회]/[엑셀](이 력), 【사용중지】, [닫기](도움말)
 3) 그룹 목록
    화면: [조회] (btnSearch): 조건 검증 → GET /api/com/code-groups → 그룹 렌더 → 이전 선택 복원 또는 첫 행 선택
    API : GET /api/master/code-groups  (요청: keyword,useYn,sort ,page,size)
    서버: CommonCodeService.getCodeGroups
    DB  : selectCodeGroupList/countCodeGroupList (tb_cmmn_code_grp)
 4) 그룹 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/master/code-groups/{id}  (요청: id)
    서버: CommonCodeService.getCodeGroup
    DB  : selectCodeGroup/countCodeGroupByCode (tb_cmmn_code_grp)
 5) 활성 콤보
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/codes/combo  (요청: grp_code)
    서버: CodeComboController.getCombo
    DB  : selectActiveCodes (tb_cmmn_code_grp, tb_cmmn_code)
[오후]
 6) 중복 확인
    화면: 코드 셀 (colCode): GET /api/com/codes/check-code?code_grp_id=&code= 중복이면 셀 오류 표시 / [중복확인] (btnCheckCode): GET
           /api/com/codes/check-code 결과 문구 표시
    API : GET /api/com/codes/check-code  (요청: code_grp_id,code)
    서버: CodeComboController.checkCode
    DB  : selectCodeGroup/countCodeGroupByCode (tb_cmmn_code_grp)
 7) 그룹 등록
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/master/code-groups  (요청: CodeGroupCreateRequest)
    서버: CommonCodeService.createCodeGroup
    DB  : insertCodeGroup/updateCodeGroup (tb_cmmn_code_grp)
 8) 그룹 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/master/code-groups/{id}  (요청: CodeGroupUpdateRequest)
    서버: CommonCodeService.updateCodeGroup
    DB  : insertCodeGroup/updateCodeGroup (tb_cmmn_code_grp)
 9) 팝업: 코드 상세
    화면: CIM_CODE_DTL_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 연계 시스템·I/F 이력 (OAM_IF_MGT, OAM_LOG_IF) 3/3
[오전]
 1) 실행 재처리
    화면: [선택 재처리] (btnRetry): 요청키(UUID) 발급 → 탭 2 ⑧ 확인창 → POST /integration-messages/retry → ⑧-2 / [재실행] (btnRunRetry): 요청키
           발급 → 확인창 → POST /integration-runs/{runId}/retry → 202
    API : POST /api/oam/integration-runs/{runId}/retry  (요청: reason+헤더)
    서버: IfRetryService.rerun
 2) 목록 엑셀
    화면: [엑셀 다운로드] (btnExcel): 버튼 잠금 → POST /integrations/export → 파일 저장 → 잠금 해제 / [엑셀 다운로드] (btnLogExcel): POST
           /integration-messages/export(마스킹, 전문 제외) → 파일 저장
    API : POST /api/oam/integrations/export  (요청: ③ 조건)
    서버: IfExcelExporter.export
[오후]
 3) 이력 엑셀
    화면: [엑셀 다운로드] (btnExcel): 버튼 잠금 → POST /integrations/export → 파일 저장 → 잠금 해제 / [엑셀 다운로드] (btnLogExcel): POST
           /integration-messages/export(마스킹, 전문 제외) → 파일 저장
    API : POST /api/oam/integration-messages/export  (요청: 탭2 ② 조건)
    서버: IfExcelExporter.exportLog
 4) 팝업: 재처리 확인
    화면: OAM_LOG_IF_RETRY_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 45일차 · 04/07(수)

```text
▪ 1조 │ 공통코드 관리 (CIM_CODE_MGT) 2/3
[오전]
 1) 상세 등록
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/master/code-groups/{id}/codes  (요청: CodeSaveRequest)
    서버: CommonCodeService.createCode
    DB  : insertCode/updateCode (tb_cmmn_code)
 2) 상세 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/master/code-groups/{id}/codes/{codeId}  (요청: CodeSaveRequest)
    서버: CommonCodeService.updateCode
    DB  : insertCode/updateCode (tb_cmmn_code)
 3) 파일 정책 목록
    화면: 목록·상세 영역에 값 표시
    API : GET /api/content/file-policies  (요청: FilePolicySearchRequest)
    서버: FilePolicyService.getPolicies
    DB  : selectPolicyList/countPolicyList/selectPolicySummary (tb_file_policy)
[오후]
 4) 파일 정책 등록
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/content/file-policies  (요청: FilePolicySaveRequest)
    서버: FilePolicyService.createPolicy
    DB  : insertPolicy/updatePolicy/insertExtensions (tb_file_policy, tb_file_policy_ext)
 5) 파일 정책 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/content/file-policies/{id}  (요청: FilePolicySaveRequest)
    서버: FilePolicyService.updatePolicy
    DB  : insertPolicy/updatePolicy/insertExtensions (tb_file_policy, tb_file_policy_ext)
 6) 팝업: 코드 변경이력
    화면: CIM_CODE_HIST_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 사용자 접속 이력 [접근 차단 탭] (OAM_LOG_LGN ← OAM_LOG_DENY) 1/2
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 도움말, 즐겨찾기, 탭 전환, [오늘][7일][1개월], [찾기], [상세조건], [초기화], 쪽 이동, [시간순 기록 보기], [사용자 관리 열기], [사용자 변경
           이력], [접근 차단 이력], [상세 접기], [계정 관리], [차단 이력], 화면 진입, 기간 빠른 선택, 사용자 찾기, 상세조건, 초기화, 차단 이유 선택,
           추적번호 복사, 상세 접기, 메뉴 권한 확인, 프로그램 API …
 3) 로그인
    화면: 화면 진입 (-): 주소 조건(user_id, ip, from, to, tab) 반영 → 목록과 건수 동시 조회 → 첫 행 선택 (API: GET login, summary) / [조회]
           (btnSearch): 기간·IP 형식 검증 → page=1 조회 → 목록과 건수 갱신. 처리 중 버튼 잠금 (API: GET login, summary)
    API : GET /api/oam/logs/login  (요청: from, to, user_id, ip, ip_token, dept_id, event, result, fail_reason …)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) 요약 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/oam/logs/login/summary  (요청: 1번과 같은 조건(page/size/sort 제외))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) 상세 조회 (login)
    화면: 목록·상세 영역에 값 표시
    API : GET /api/oam/logs/login/{id}  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) 실패 계정 조회
    화면: [조회] (btnSearch): min_fail, include_locked, dept_id, 기간으로 조회. 잠금 먼저 정렬 (API: GET fail-accounts)
    API : GET /api/oam/logs/login/fail-accounts  (요청: from, to, min_fail, include_locked, dept_id, page, size)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 7) 실패 IP 조회
    화면: [조회] (btnSearch): min_fail, exclude_internal, 기간으로 상위 20개 조회 (API: GET fail-ips)
    API : GET /api/oam/logs/login/fail-ips  (요청: from, to, min_fail, exclude_internal, risk, limit(최대 100))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 8) deny 조회
    화면: 조회 (btnSearch): 두 요청 병렬. 이전 요청 취소. 성공 시 첫 행 자동 선택 (API: GET /deny, /deny/summary) / 발생일시/반복 정렬 (colOccurredAt,
           colRepeat): 정렬만 바꿔 현재 조건으로 조회, 선택 해제 (API: GET /deny)
    API : GET /api/oam/logs/deny  (요청: from, to, user_id, ip, ip_token, http_status, deny_type, menu_id, path …)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 9) 요약 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/oam/logs/deny/summary  (요청: 1번과 같은 조건(page/size/sort 제외))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 10) 상세 조회 (deny)
    화면: 목록·상세 영역에 값 표시
    API : GET /api/oam/logs/deny/{id}  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 11) repeats 조회
    화면: 탭 전환 (tabMain): 탭 ⑧ 처음 열 때만 조회. 이후 [조회]로 갱신 (API: GET /deny/repeats) / 등급 선택 (chipRisk): risk 변경 후 page=1 조회
           (API: GET /deny/repeats)
    API : GET /api/oam/logs/deny/repeats  (요청: from, to, group_by, risk, min_cnt, page, size)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 12) timeline 조회
    화면: 상세 (행) (btnRepeatDtl): ⑨-3 팝업. 대상(user_id 또는 ip_token)과 기간 전달 (API: GET /deny/repeats/timeline)
    API : GET /api/oam/logs/deny/repeats/timeline  (요청: from, to, user_id 또는 ip_token)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 13) 팝업: 마스킹 해제 사유
    화면: OAM_LOG_LGN_UNMASK_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 14) 팝업: 엑셀 다운로드 사유
    화면: OAM_LOG_LGN_EXPORT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 15) 팝업: 강제 로그아웃(제안)
    화면: OAM_LOG_LGN_REVOKE_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 46일차 · 04/08(목)

```text
▪ 1조 │ 공통코드 관리 (CIM_CODE_MGT) 3/3
[오전]
 1) 순서 저장
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/master/code-groups/{id}/codes/sort-order  (요청: CodeBulkRequest)
    서버: CommonCodeService.saveCodeOrder
    DB  : updateCodeSortOrder (tb_cmmn_code)

▪ 2조 │ 사용자 접속 이력 [접근 차단 탭] (OAM_LOG_LGN ← OAM_LOG_DENY) 2/2
[오전]
 1) 마스킹 해제
    화면: [마스킹 해제] (btnUnmask): ⑩-1 사유 입력 → IP 원문 30초 표시 → 시간이 지나면 다시 가리고 메모리 값 삭제 (API: POST unmask) / [마스킹
           해제] (btnUnmaskOk): 사유 검증 → 호출 → 성공 시 팝업 닫고 ⑤ 값 교체. 실패 시 팝업 유지, 오류 문구 (API: POST unmask)
    API : POST /api/oam/logs/login/{id}/unmask  (요청: {reason})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 2) 강제 로그아웃
    화면: [강제 로그아웃] (btnRevoke): ⑩-3 사유 입력 → 호출 → 성공 시 ⑥ 접속 상태를 [로그아웃됨(관리자)]로 갱신 (API: POST revoke) / [강제
           로그아웃] (btnRevokeOk): 사유 검증 → 호출(이중 클릭 방지) → 200 알림 "로그아웃했습니다." / 409 "이미 로그아웃된 접속입니다." (API: POST
           revoke)
    API : POST /api/oam/logs/login/sessions/{session_id}/revoke  (요청: {reason, login_hist_id})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 3) 마스킹 해제
    화면: 마스킹 해제 (btnUnmask): ⑨-1 사유 확인 후 호출. 원문 30초 표시 후 다시 가림 (API: POST /deny/{id}/unmask) / 마스킹 해제 (팝업)
           (btnUnmaskOk): 성공 시 팝업 닫고 ⑤ 값 교체. 실패 시 팝업 유지, 오류 문구 (API: POST /deny/{id}/unmask)
    API : POST /api/oam/logs/deny/{id}/unmask  (요청: {reason})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) 엑셀
    화면: [엑셀] (btnExcel): ⑩-2 사유 입력 → 파일 저장. 파일명 login-hist_YYYYMMDD_HHmm.xlsx (API: POST export) / [다운로드] (btnExportOk): 사유
           검증 → 호출(처리 중 잠금) → 알림 "1,284건을 내려받았습니다." (API: POST export)
    API : POST /api/oam/logs/login/export  (요청: 1번 조건 + {tab, reason})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 5) 엑셀
    화면: 엑셀 (btnExcel): ⑨-2 사유 확인 후 파일 저장. 파일명 접근차단이력_YYYYMMDD_HHmm.xlsx (API: POST /deny/export) / 다운로드 (btnExportOk): 처리
           중 잠금. 성공 토스트 "642건을 내려받았습니다." (API: POST /deny/export)
    API : POST /api/oam/logs/deny/export  (요청: 1번 또는 4번 조건 + {tab, reason})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) 팝업: 마스킹 해제 사유
    화면: OAM_LOG_DENY_UNMASK_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 7) 팝업: 엑셀 다운로드 사유
    화면: OAM_LOG_DENY_EXPORT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 8) 팝업: 반복 시도 상세
    화면: OAM_LOG_DENY_REPEAT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 47일차 · 04/09(금)

```text
▪ 1조 │ 메시지 관리 (CIM_MSG_MGT)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [도움말], [즐겨찾기], [초기화], [상세조건], 시스템 변경, [신규등록], 문구 입력, [언어 추가], 예시값 입력, [취소], [오류 행 내려받기],
           【사용중지】, [닫기](도움말)
 3) codes 조회
    화면: [조회] (btnSearch): 조건 검증 → GET /api/com/messages/codes → 목록 렌더 → 이전 선택 복원 또는 첫 행 선택
    API : GET /api/com/messages/codes  (요청: sys_id, message_type, locale, keyword, use_yn, untranslated_yn, page, size, sort)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) messages 조회
    화면: 코드 행 (grdMsgCode): 미저장 확인 → GET /api/com/messages?sys_id=&message_code= → ④⑤ 갱신
    API : GET /api/com/messages  (요청: sys_id, message_type, locale, use_yn, page, size, sort (+message_code [확인 필요]))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) 상세 조회 (messages)
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/messages/{id}  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) check-code 조회
    화면: [중복확인] (btnCheckCode): GET /api/com/messages/check-code?sys_id=&message_code= 결과 문구
    API : GET /api/com/messages/check-code  (요청: sys_id, message_code)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 7) 이력 조회
    화면: [변경이력] (btnHistory): ⑦-2 오픈 → GET /api/com/messages/histories
    API : GET /api/com/messages/{id}/histories  (요청: page, size, sort)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 8) 이력 조회
    화면: [변경이력] (btnHistory): ⑦-2 오픈 → GET /api/com/messages/histories
    API : GET /api/com/messages/histories  (요청: sys_id, message_code, locale, change_type, from, to, page, size)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 9) catalog 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/messages/catalog  (요청: sys_id(필수), locale, codes[])
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 10) messages 등록
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/com/messages  (요청: MessageSave: sys_id, message_code, message_type, locale, message_text)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 11) 수정 (messages)
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/com/messages/{id}  (요청: MessageSave + version, change_reason)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 12) 【저장】
    화면: 【저장】 (btnSave): POST /api/com/messages/batch(version) → 토스트 → 목록 행 갱신, 반영 대기 +n / 【등록】 (btnRegSave): 검증 → POST
           /api/com/messages/batch(신규) → 팝업 닫고 목록 재조회, 새 코드 선택
    API : POST /api/com/messages/batch  (요청: sys_id, message_code, message_type, message_desc, param_desc …)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 13) 사용중지
    화면: [사용중지] (btnUnuse): ⑧ 확인창 → 사유 입력 → PATCH /api/com/messages/use(use_yn=N) → 행 갱신 / [다시 사용] (btnReuse): 확인창 → PATCH
           /api/com/messages/use(use_yn=Y) → 행 갱신
    API : PATCH /api/com/messages/use  (요청: BulkUseRequest: items[{id, version}], use_yn, change_reason)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 14) 엑셀 내보내기
    화면: [엑셀] (btnExcel): 버튼 잠금 → GET /api/com/messages/excel 다운로드 → 잠금 해제
    API : GET /api/com/messages/excel  (요청: sys_id, message_type, locale, keyword, use_yn, untranslated_yn)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 15) 번역 엑셀 올리기
    화면: [번역 엑셀 올리기] (btnExcelUp): xlsx 선택 → POST /api/com/messages/excel(검증) → ⑦-3 결과 표시 / 【정상 n행 반영】 (btnUploadApply):
           POST /api/com/messages/excel?apply=Y(upload_token) → 결과 토스트 → 목록 재조회
    API : POST /api/com/messages/excel  (요청: multipart file, sys_id (검증) / upload_token + apply=Y (반영))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 16) 팝업: 메시지 등록
    화면: CIM_MSG_REG_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 17) 팝업: 메시지 변경이력
    화면: CIM_MSG_HIST_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 18) 팝업: 번역 엑셀 검사 결과
    화면: CIM_MSG_UPLOAD_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 개인정보 접근 이력 (OAM_LOG_PII)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 도움말, 즐겨찾기, 탭 전환, [오늘/7일/1개월/전월], [상세조건], [초기화], [선택 소명 요청], [배치스케줄 관리 열기], [시간순 기록 보기], [소명
           요청] [소명 보기], [상세 접기]
 3) pii 조회
    화면: 화면 진입 (-): 주소 조건(tab, actor_id, from, to) 반영 → 목록, 건수, 지난달 점검 상태 동시 조회 (API: GET pii, summary) / [조회]
           (btnSearch): 기간 검증 → 현재 탭 기준 page=1 조회. 처리 중 버튼 잠금 (API: GET pii / anomalies / explanations)
    API : GET /api/oam/logs/pii  (요청: from, to, actor_id, target_user_id, access_type, menu_id, reason_filter …)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) 요약 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/oam/logs/pii/summary  (요청: 1번과 같은 조건(page/size/sort 제외))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) 상세 조회 (pii)
    화면: 목록·상세 영역에 값 표시
    API : GET /api/oam/logs/pii/{pii_log_id}  (요청: path)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) anomalies 조회
    화면: 위험 버튼 (chipRisk): risk 바꿔 page=1 조회, 체크 초기화 (API: GET anomalies) / [탐지 보기] (btnGoAnomaly): 탐지 탭으로 전환, 같은 열람자와
           대상일로 조회 후 그 건 선택 (API: GET anomalies)
    API : GET /api/oam/logs/pii/anomalies  (요청: from, to, actor_id, rule_code, risk, explain_status, page, size)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 7) anomaly-rules 조회
    화면: [탐지 기준 설정] (btnRule): ⑨-4 열기. SEC 외 역할은 읽기 전용 (API: GET anomaly-rules)
    API : GET /api/oam/logs/pii/anomaly-rules
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 8) explanations 조회
    화면: 소명 상태 버튼 (chipExplainStatus): status 바꿔 page=1 조회, 체크 초기화 (API: GET explanations)
    API : GET /api/oam/logs/pii/explanations  (요청: from, to, actor_id, status, page, size)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 9) 상세 조회 (explanations)
    화면: 목록·상세 영역에 값 표시
    API : GET /api/oam/logs/pii/explanations/{req_id}  (요청: path)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 10) inspections 조회
    화면: [월간 점검 기록] (btnInspect): ⑨-6 열기. 대상 월 기본값은 지난달 (API: GET inspections)
    API : GET /api/oam/logs/pii/inspections  (요청: inspect_ym, page, size)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 11) 마스킹 해제
    화면: [마스킹 해제] (btnUnmask): 사유 입력 → 원문 30초 표시 → 시간이 지나면 다시 가리고 메모리 값 삭제 (API: POST pii/{id}/unmask)
    API : POST /api/oam/logs/pii/{pii_log_id}/unmask  (요청: {fields[], reason})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 12) 문제없음으로 종결
    화면: [문제없음으로 종결] (btnFalsePositive): 사유 입력 → 탐지 상태 DISMISSED, 처리자/시각 기록 (API: POST anomalies/{id}/dismiss)
    API : POST /api/oam/logs/pii/anomalies/{anomaly_id}/dismiss  (요청: {reason, version})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 13) 저장
    화면: [저장] (btnRuleSave): version 포함. 사용 기준 0개면 막음. 성공 알림 "다음 자동 탐지부터 적용됩니다." (API: PUT anomaly-rules)
    API : PUT /api/oam/logs/pii/anomaly-rules  (요청: {rules[]{code, value, value2, use_yn}, reason, version})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 14) 소명 요청
    화면: [소명 요청] (btnExplainSend): 검증 → 생성(201) → 알림 → 팝업 닫고 목록 상태 갱신. 409면 해당 행 강조 (API: POST explanations)
    API : POST /api/oam/logs/pii/explanations  (요청: {pii_log_ids[], anomaly_ids[], request_text, due_date, cc_dept_head})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 15) 제출
    화면: [제출] (btnExplainSubmit): 확인 체크/길이 검증 → SUBMITTED. 요청자에게 제출 알림 (API: POST explanations/{id}/submit)
    API : POST /api/oam/logs/pii/explanations/{req_id}/submit  (요청: {purpose_code, explain_text, evidence, file_grp_id, confirm_yn})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 16) 판정 저장
    화면: [판정 저장] (btnReviewSave): version 포함. 성공 시 결과 알림, 부적정+권한 회수 검토면 AMM_MAP_USR 열기 (API: POST explanations/{id}/review)
    API : POST /api/oam/logs/pii/explanations/{req_id}/review  (요청: {verdict, review_note, follow_ups[], due_date?, version})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 17) 선택 독촉
    화면: [선택 독촉] (btnRemind): 확인창(대상 n건) → 알림 재발송 → 오늘 이미 보낸 건은 건너뛰고 건수 안내 (API: POST explanations/{id}/remind)
    API : POST /api/oam/logs/pii/explanations/{req_id}/remind  (요청: {reason?} (cancel만))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 18) 임시 저장 확정
    화면: [임시 저장] [확정] (btnInspectSave btnInspectConfirm): status DRAFT / CONFIRMED. 확정은 확인창 "확정 후에는 고칠 수 없습니다" 후 저장 (API:
           POST inspections)
    API : POST /api/oam/logs/pii/inspections  (요청: {inspect_ym, result_code, note, file_grp_id, status, version?})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 19) 엑셀
    화면: [엑셀] (btnExcel): ⑨-5 사유 입력 → 파일 저장. 파일명 pii-access_YYYYMMDD_HHmm.xlsx (API: POST export) / [다운로드] (btnExportOk): 사유
           검증 → 호출(처리 중 잠금) → 알림 "1,284건을 내려받았습니다." (API: POST export)
    API : POST /api/oam/logs/pii/export  (요청: {tab, 조건, reason})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 20) 팝업: 소명 요청
    화면: OAM_LOG_PII_EXPL_REQ_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 21) 팝업: 소명 제출
    화면: OAM_LOG_PII_EXPL_SUBMIT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 22) 팝업: 소명 검토
    화면: OAM_LOG_PII_EXPL_REVIEW_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 23) 팝업: 과다 조회 탐지 기준
    화면: OAM_LOG_PII_RULE_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 24) 팝업: 엑셀 다운로드 사유
    화면: OAM_LOG_PII_EXPORT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 25) 팝업: 월간 점검 기록
    화면: OAM_LOG_PII_INSPECT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 48일차 · 04/12(월)

```text
▪ 1조 │ 공휴일 관리 (CIM_CAL_MGT)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 도움말, 즐겨찾기, 탭, 상세조건, 초기화, 달력 날짜, 휴일 등록, 엑셀, 수정, 삭제, 근무일 지정, 취소, 목록에 추가, 저장
 3) 일정목록
    화면: 목록·상세 영역에 값 표시
    API : GET /api/master/business-calendars  (요청: CalendarSearchRequest)
    서버: CalendarService.getCalendars
    DB  : selectCalendarList (tb_biz_calendar)
 4) 휴일목록
    화면: 화면 진입, 조회 (btnSearch): 권한 버튼 노출 결정. 대기 건 있으면 경고. 조건 검증 후 목록/달력 동시 조회 → GET holidays, holidays/calendar
           → 200 표시 … / 전년도 사내휴일 복사 (btnCopyPrev): [가져오기 v] 안. 전년도 COMPANY 유형만 같은 월일로 신규 대기 생성, 중복은 건너뜀 →
           GET holidays?year=전년&type=COMPANY
    API : GET /api/com/holidays  (요청: HolidaySearch)
    서버: HolidayService.getHolidays
    DB  : selectHolidayRange (미확정)
 5) 연간달력
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/holidays/calendar  (요청: sys_id, year)
    서버: HolidayService.getCalendar
    DB  : selectCalendarList (tb_biz_calendar)
 6) 날짜확인
    화면: 적용 (dtlPop): 필수/길이/중복/근무지정 주말 검사 → GET holidays/check-date → 대기 행 추가/갱신
    API : GET /api/com/holidays/check-date  (요청: sys_id, date)
    서버: HolidayService.checkDate
 7) 영향조회
    화면: 저장 (btnSave): 클라이언트 검증 → 영향 조회 GET holidays/impact → ⑧ 확인 → POST holidays/batch
    API : GET /api/com/holidays/impact  (요청: sys_id, dates[])
    서버: HolidayService.getImpact
 8) 공공비교
    화면: 공공데이터 불러오기 (btnSync): [가져오기 v] 안. ⑦-2 열기, 선택 연도 공공데이터 비교 → GET holidays/sync-preview
    API : GET /api/com/holidays/sync-preview  (요청: sys_id, year)
    서버: HolidayService.syncPreview
 9) 변경이력
    화면: 변경이력 (btnHist): ⑦-3 열기, 선택 연도 이력 → GET holidays/histories
    API : GET /api/com/holidays/histories  (요청: HistorySearch)
    서버: HolidayService.getHistories
 10) 마감목록
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/biz-close-days  (요청: CloseDaySearch)
    서버: BizCloseDayService.getList
    DB  : selectCloseDayList (미확정)
 11) 영업계산
    화면: 계산 (btnCalc): 입력 검증(기간 최대 3년, 일수 1~260) 후 계산 → GET business-days/calc
    API : GET /api/com/business-days/calc  (요청: CalcRequest)
    서버: BusinessDayService.calculate
[오후]
 12) 일정등록
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/master/business-calendars  (요청: CalendarSaveRequest)
    서버: CalendarService.createCalendar
    DB  : insertCalendar (tb_biz_calendar)
 13) 일정수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/master/business-calendars/{calId}  (요청: CalendarSaveRequest)
    서버: CalendarService.updateCalendar
    DB  : updateCalendar (tb_biz_calendar)
 14) 휴일저장
    화면: 저장 (btnSave): 클라이언트 검증 → 영향 조회 GET holidays/impact → ⑧ 확인 → POST holidays/batch / 확정 (btnConfirm): 선택 행 confirm_yn=Y
           대기(저장 시 반영) → POST biz-close-days/batch
    API : POST /api/com/holidays/batch  (요청: HolidayBatchRequest)
    서버: HolidayService.saveBatch
    DB  : insertHoliday (미확정)
 15) 규칙생성
    화면: 규칙으로 생성 (btnGenerate): 선택 연도/유형 규칙 계산 결과를 신규 대기 행으로 → POST biz-close-days/generate
    API : POST /api/com/biz-close-days/generate  (요청: GenerateRequest)
    서버: BizCloseDayService.generate
 16) 마감저장
    화면: 저장 (btnSave): 클라이언트 검증 → 영향 조회 GET holidays/impact → ⑧ 확인 → POST holidays/batch / 확정 (btnConfirm): 선택 행 confirm_yn=Y
           대기(저장 시 반영) → POST biz-close-days/batch
    API : POST /api/com/biz-close-days/batch  (요청: CloseDayBatchRequest)
    서버: BizCloseDayService.saveBatch
    DB  : insertCloseDay (미확정)
 17) 일정삭제
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : DELETE /api/master/business-calendars/{calId}  (요청: calId)
    서버: CalendarService.deleteCalendar
    DB  : deleteCalendar (tb_biz_calendar)
 18) 휴일엑셀
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/holidays/excel  (요청: HolidaySearch)
    서버: HolidayService.exportExcel
 19) 엑셀검증
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/com/holidays/excel  (요청: multipart file)
    서버: HolidayService.previewExcel
 20) 팝업: 휴일 등록·수정
    화면: CIM_CAL_DTL_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 21) 팝업: 공공데이터 비교
    화면: CIM_CAL_SYNC_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 22) 팝업: 변경 이력
    화면: CIM_CAL_HIST_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 데이터 변경 감사 (OAM_LOG_AUDIT)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 화면 로드, 도움말, 즐겨찾기, 기간 빠른 선택, 대상 종류 변경, 처리자 찾기, 상세조건, 추적번호 입력, 초기화, 크게 보기, 상세 접기, 함께 저장된
           이력 보기, 업무 화면 이력 열기, 추적번호 복사, 원본 데이터 보기, 접속 이력 열기, 개인정보 접근 이력 열기, 마스킹 해제 (팝업)
 3) audit 조회
    화면: 조회 (btnSearch): 화면 검증(기간, 추적번호 형식) 후 page=1 조회 + 건수 조회. 처리 중 버튼 잠금 (API: GET audit, summary) / 영역 선택
           (chipDomain): domain 바꿔 page=1 조회, 대상 종류 목록을 그 영역 것으로 재구성, 대상 번호 초기화. summary는 다시 부르지 않음 (API: GET …
    API : GET /api/oam/logs/audit  (요청: from, to, user_id, trace_id, page, size, sort + domain, resource_type …)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) 요약 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/oam/logs/audit/summary  (요청: 목록과 같은 조건(page/size/sort 제외))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) meta 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/oam/logs/audit/meta
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) 마스킹 해제
    화면: 마스킹 해제 (btnUnmask): ⑨-3 사유 입력 → 원문 30초 표시 → 시간이 끝나면 다시 가리고 메모리 값 삭제 (API: POST unmask)
    API : POST /api/oam/logs/audit/{id}/unmask  (요청: {fields[], reason})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 7) 엑셀
    화면: 엑셀 (btnExcel): ⑨-4 사유 입력 → 파일 저장. 파일명 audit-log_YYYYMMDD_HHmm.xlsx (API: POST export) / 다운로드 (btnExportOk): 사유 검증 →
           호출(처리 중 잠금) → 성공 토스트 "61건을 내려받았습니다." (API: POST export)
    API : POST /api/oam/logs/audit/export  (요청: 목록 조건 + {reason})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 8) 팝업: 변경 상세
    화면: OAM_LOG_AUDIT_DTL_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 9) 팝업: 시간순 기록
    화면: OAM_LOG_TRACE_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 10) 팝업: 마스킹 해제 사유
    화면: OAM_LOG_AUDIT_UNMASK_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 11) 팝업: 엑셀 다운로드 사유
    화면: OAM_LOG_AUDIT_EXPORT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 49일차 · 04/13(화)

```text
▪ 1조 │ 기준정보 변경 이력 (CIM_HIST_MGT)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 화면 로드, 도움말, 즐겨찾기, 기간 빠른 선택, 처리자 찾기, 상세조건, 초기화, 크게 보기, 상세 접기, 관리 화면 열기, 추적번호 복사, 원본 데이터
           보기, 보기 방식 변경, 대상 조회, 선택
 3) 이력 조회
    화면: 구분 탭 (chipRtype): rtype 바꿔 page=1 조회. 다른 구분의 대상 조건은 해제하고 변경유형 목록을 구분에 맞게 다시 채움. summary는 다시 부르지
           않음(같은 조건) … / 조회 (btnSearch): 클라이언트 검증(기간) 후 page=1 조회 + summary 조회. 처리 중 버튼 잠금 (API: GET histories)
    API : GET /api/cim/histories  (요청: from, to, sys_id, rtype, key, action, actor_id, result, trace_id, page, size …)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) 요약 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/cim/histories/summary  (요청: 목록과 같은 조건(page/size/sort 제외))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) 상세 조회 (histories)
    화면: 목록·상세 영역에 값 표시
    API : GET /api/cim/histories/{audit_id}  (요청: path audit_id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) targets 조회
    화면: 대상 찾기 (btnTargetSearch): ⑨-2 팝업. 선택 결과 {rtype, key, target_key, target_label}를 조건에 설정 (API: GET targets)
    API : GET /api/cim/histories/targets  (요청: rtype, sys_id, keyword, include_deleted)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 7) 이력 조회
    화면: 구분 탭 (chipRtype): rtype 바꿔 page=1 조회. 다른 구분의 대상 조건은 해제하고 변경유형 목록을 구분에 맞게 다시 채움. summary는 다시 부르지
           않음(같은 조건) … / 조회 (btnSearch): 클라이언트 검증(기간) 후 page=1 조회 + summary 조회. 처리 중 버튼 잠금 (API: GET histories)
    API : GET /api/com/codes/{id}/histories  (요청: change_type, changed_by, from, to, page)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 8) 엑셀
    화면: 엑셀 (btnExcel): ⑨-3 사유 입력 → blob 다운로드. 파일명 ref-hist_YYYYMMDD_HHmm.xlsx (API: POST export) / 다운로드 (btnExportRun): 사유 검증
           → 호출(처리 중 잠금) → 성공 토스트 "136건을 내려받았습니다." (API: POST export)
    API : POST /api/cim/histories/export  (요청: 목록 조건 + {reason})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 9) 팝업: 변경 상세
    화면: CIM_HIST_DTL_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 10) 팝업: 대상 찾기
    화면: CIM_HIST_TARGET_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 11) 팝업: 엑셀 다운로드 사유
    화면: CIM_HIST_EXPORT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 시스템 모니터링 (OAM_ERR_LOG) 2/2
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 자동 새로고침 변경, 도움말, 즐겨찾기, 시간대별 그래프, 기간 빠른 선택, 초기화, 상세조건, 추적번호 복사, 연계/배치 이력 보기, 상태 라디오,
           오류 위치 복사, 표 복사
 3) error 조회
    화면: 오늘 오류: 기간=오늘, status=ALL로 바꿔 page=1 조회 / 조회: 클라이언트 검증(기간, 검색어 길이) 후 page=1 조회 + summary(by_status) 조회
    API : GET /api/oam/logs/error  (요청: from, to, user_id, trace_id, page, size, sort (+status, target_sys …)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) 요약 조회
    화면: 화면 로드: URL 파라미터(status, from, to, trace_id, err_log_id) 반영 후 요약/목록 동시 조회. 첫 행 선택 / 자동 새로고침: 1페이지 + 팝업 닫힘
           + visible일 때만. 선택 행 유지, 새 접수 건은 알림 띠로 안내
    API : GET /api/oam/logs/error/summary  (요청: from, to (+목록과 같은 조건, 선택))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) 상세 조회 (error)
    화면: 목록·상세 영역에 값 표시
    API : GET /api/oam/logs/error/{id}  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) actions 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/oam/logs/error/{id}/actions  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 7) 저장(같은 오류 함께)
    화면: 저장(같은 오류 함께): 확인창 "같은 오류 n건을 포함해 모두 m건을 (상태)로 바꿉니다." [취소] [m건 저장] → 호출 → 바뀐/그대로 둔 건수 표시
    API : PATCH /api/oam/logs/error/{id}/status  (요청: ErrorLogStatusRequest{status, note, version} (+assignee_id 확장))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 8) 저장(같은 오류 함께)
    화면: 저장(같은 오류 함께): 확인창 "같은 오류 n건을 포함해 모두 m건을 (상태)로 바꿉니다." [취소] [m건 저장] → 호출 → 바뀐/그대로 둔 건수 표시
    API : PATCH /api/oam/logs/error/status  (요청: {base_id, error_hash, status, note, assignee_id})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 9) 마스킹 해제
    화면: 마스킹 해제: ⑨-3 사유 입력 → 원문 30초 표시 → 타이머 종료 시 재마스킹, 메모리 값 삭제 / 마스킹 해제: 사유 검증 → 호출 → 성공 시 팝업
           닫고 ⑦ 값 교체. 실패 시 팝업 유지
    API : POST /api/oam/logs/error/{id}/unmask  (요청: {fields[], reason})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 10) 엑셀
    화면: 엑셀: ⑨-4 사유 입력 → blob 다운로드. 파일명 err-log_YYYYMMDD_HHmm.xlsx / 엑셀 다운로드: 사유 검증 → 호출(처리 중 잠금) → 성공 토스트
           "14건을 내려받았습니다."
    API : POST /api/oam/logs/error/excel  (요청: 목록 조건 + {reason})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 11) 팝업: 오류 조치
    화면: OAM_ERR_DETAIL_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 12) 팝업: 시간순 기록
    화면: OAM_ERR_TRACE_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 13) 팝업: 마스킹 해제 사유
    화면: OAM_ERR_UNMASK_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 14) 팝업: 엑셀 다운로드 사유
    화면: OAM_ERR_EXPORT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 50일차 · 04/14(수)

```text
▪ 1조 │ 거래처 조회·검색 팝업 (MYW_BP_INQ, COM_BP_SEARCH_POP) 1/2
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 탭 전환, [초기화], 등록 요청 버튼, [복사], [변경 요청], [결재 현황 보기], 사업자번호 입력, [취소] / [X], 【선택】 / 더블클릭, [닫기] / Esc
 3) 거래처 조회
    화면: 【조회】 / Enter (btnSearch): 검색어 검사 → GET /portal/partners → 주소 갱신
    API : GET /api/portal/partners  (요청: 쿼리: keyword, bp_type_code, page, size)
    서버: PartnerPortalService.getList
[오후]
 4) 거래처 상세
    화면: 행 선택 (grdPartner): GET /portal/partners/{id} → ⑤
    API : GET /api/portal/partners/{bp_id}  (요청: 경로: bp_id)
    서버: PartnerPortalService.getDetail
 5) 중복 확인
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/partners/duplicate-check
    서버: PartnerRequestService.check
 6) 내 요청 목록
    화면: 목록·상세 영역에 값 표시
    API : GET /api/portal/partner-requests  (요청: 쿼리: status_code, page, size)
    서버: PartnerRequestService.getMine

▪ 2조 │ 배치스케줄 관리 (OAM_BATCH_MGT) 1/2
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 도움말, 즐겨찾기, 변경이력, 원본 #번호, 기본값으로, 직접 입력 / 입력칸으로, 오류 복사, 시스템 모니터링에서 보기, 주기 선택, 직접 입력(cron),
           팝업 닫기
 3) jobs 조회
    화면: 화면 로드: URL ?job=작업코드 있으면 그 행, 없으면 첫 행 선택 후 이력 조회 / 조회: 조건 검증 후 page=1 조회. 선택 작업이 결과에 있으면 유지,
           없으면 첫 행
    API : GET /api/oam/batches/jobs  (요청: biz_group, use_yn, last_status(FAILED|RUNNING), keyword, page, size)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) 상세 조회 (jobs)
    화면: 목록·상세 영역에 값 표시
    API : GET /api/oam/batches/jobs/{batch_job_id}  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) cron-preview 조회
    화면: 실행 주기 입력: 해석/다음 3회 표시. 400이면 오류 문구, 저장 비활성
    API : GET /api/oam/batches/cron-preview  (요청: cron_expr)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) registry 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/oam/batches/registry
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 7) executions 조회
    화면: 행 선택: 200ms 디바운스, 이전 요청 abort. ⑤ 요약 갱신 / 이력 조건 변경: 기간/결과/실행 방법이 바뀌면 1쪽부터 바로 재조회. 90일 넘으면 막고
           안내
    API : GET /api/oam/batches/jobs/{batch_job_id}/executions  (요청: from, to, status, trigger_type, page, size)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 8) steps 조회
    화면: 상세: ⑧-4 열기. 실행 중이면 단계별 결과만 5초 갱신
    API : GET /api/oam/batches/executions/{batch_run_id}/steps  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 9) stats 조회
    화면: 추이 그래프: 펼칠 때 최근 30일 조회. 작업을 바꾸면 펼친 상태에서만 다시 조회 [확인 필요]
    API : GET /api/oam/batches/jobs/{batch_job_id}/executions/stats  (요청: from, to(최대 90일))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 10) 팝업: 수동 실행
    화면: OAM_BATCH_RUN_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 11) 팝업: 이어서 실행
    화면: OAM_BATCH_RESTART_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 12) 팝업: 실행 중지
    화면: OAM_BATCH_STOP_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 51일차 · 04/15(목)

```text
▪ 1조 │ 거래처 조회·검색 팝업 (MYW_BP_INQ, COM_BP_SEARCH_POP) 2/2
[오전]
 1) 요청 상세
    화면: 행 선택 (grdRequest): GET /portal/partner-requests/{id}
    API : GET /api/portal/partner-requests/{req_id}  (요청: 경로: req_id)
    서버: PartnerRequestService.getDetail
 2) 검색 팝업
    화면: 【조회】/[더 보기] (popGrid): GET /com/partners/lookup
    API : GET /api/com/partners/lookup  (요청: 쿼리: keyword, bp_type_code, page, size)
    서버: PartnerLookupService.lookup
[오후]
 3) 요청 등록
    화면: 【결재 요청】 (btnSubmit): 잠금 → POST /portal/partner-requests → [내 요청]
    API : POST /api/portal/partner-requests  (요청: 본문: PartnerRequestSaveRequest)
    서버: PartnerRequestService.create
 4) 요청 회수
    화면: [회수하기] (btnCancelReq): 확인창 → POST /{id}/cancel → 재조회
    API : POST /api/portal/partner-requests/{req_id}/cancel  (요청: 경로: req_id)
    서버: PartnerRequestService.cancel

▪ 2조 │ 배치스케줄 관리 (OAM_BATCH_MGT) 2/2
[오전]
 1) 저장
    화면: 저장: 변경 칸 없으면 비활성. 200/201이면 목록 재조회 후 해당 행 선택
    API : POST /api/oam/batches/jobs  (요청: BatchJobSaveRequest + spring_job_name, job_code, reason)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 2) 수정 (jobs)
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/oam/batches/jobs/{batch_job_id}  (요청: BatchJobSaveRequest{job_nm, biz_group_code, cron_expr, use_yn, manual_run_yn …)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 3) 지금 실행
    화면: 지금 실행: param_schema를 읽어 ⑧-1 열기. 최근 상태가 실행 중이면 막고 안내(서버 재검사) / 지금 실행: 중복 클릭 방지(요청 중 비활성). 202면
           토스트 "실행을 요청했습니다(#번호)", 이력 재조회, 자동 새로고침 시작
    API : POST /api/oam/batches/jobs/{batch_job_id}/run  (요청: BatchRunRequest{job_params{}, reason})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) 이어서 실행
    화면: 이어서 실행: ⑧-2 열기(멈춘 단계는 steps API로 읽음) / 이어서 실행: 202면 새 실행 행 추가(실행 방법 이어서). 409면 사유 안내 후 이력 재조회
    API : POST /api/oam/batches/executions/{batch_run_id}/restart  (요청: BatchReasonRequest{reason})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 5) 실행 중지
    화면: 실행 중지: ⑧-3 열기 / 실행 중지: 202면 행 상태 중지 요청, 자동 새로고침 유지
    API : POST /api/oam/batches/executions/{batch_run_id}/stop  (요청: BatchReasonRequest{reason})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) 팝업: 실행 상세
    화면: OAM_BATCH_STEP_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 7) 팝업: 주기 수정·작업 등록
    화면: OAM_BATCH_JOB_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 8) 팝업: 예약 중지·다시 사용
    화면: OAM_BATCH_USE_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
```

### 52일차 · 04/16(금)

```text
▪ 1조 │ 알림 템플릿 관리 [발송 이력 탭] (CSM_MSG_TPL ← CSM_MSG_HIST) 2/2
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [즐겨찾기], [초기화], [상세조건], [찾기], [선택 재발송], [엑셀], [재발송] 단건, 체크/전체 체크, [마스킹 해제], [템플릿 보기], [시간순 기록
           보기], [상세 접기], [건너뜀 목록 복사], Esc / 팝업 닫기
 3) deliveries 조회
    화면: 화면 진입 (-): 쿼리 조건 반영(tpl_code, status, from, to) → 조회 → 첫 행 선택 (API: GET deliveries + summary) / [조회] (btnSearch): 기간
           검증 → 이전 요청 취소 → 두 API 병렬 호출 → 체크 초기화 (API: GET deliveries + summary)
    API : GET /api/oam/notifications/deliveries  (요청: from, to, status, channel_code, tpl_code, user_id, rcvr_addr, error_code …)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 4) 요약 조회
    화면: 목록·상세 영역에 값 표시
    API : GET /api/oam/notifications/deliveries/summary  (요청: 목록과 같은 조건(page/size/sort 제외))
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 5) 상세 조회 (deliveries)
    화면: 목록·상세 영역에 값 표시
    API : GET /api/oam/notifications/deliveries/{id}  (요청: path id)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 6) 재발송 n건 단건
    화면: [재발송 n건] 단건 (btnRetryRun): 멱등키 생성 → 버튼 잠금 → 202 → 행을 대기로 바꿈 → 5초 뒤 행 재조회 (API: POST deliveries/{id}/retry) /
           [재발송 n건] 일괄 (btnRetryRun): 멱등키 생성 → 잠금 → 202 → 결과 팝업 → 목록 재조회(페이지 유지) (API: POST deliveries/retry)
    API : POST /api/oam/notifications/deliveries/{id}/retry  (요청: path id(send_log_id), 헤더 X-Idempotency-Key, body {reason?})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
[오후]
 7) 재발송 n건 단건
    화면: [재발송 n건] 단건 (btnRetryRun): 멱등키 생성 → 버튼 잠금 → 202 → 행을 대기로 바꿈 → 5초 뒤 행 재조회 (API: POST deliveries/{id}/retry) /
           [재발송 n건] 일괄 (btnRetryRun): 멱등키 생성 → 잠금 → 202 → 결과 팝업 → 목록 재조회(페이지 유지) (API: POST deliveries/retry)
    API : POST /api/oam/notifications/deliveries/retry  (요청: {ids[](최대 100), reason}, 헤더 X-Idempotency-Key)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 8) 마스킹 해제 실행
    화면: [마스킹 해제] 실행 (btnUnmaskRun): 사유 검증 → 호출 → 수신처 원문 30초 표시 → 자동 재마스킹 (API: POST deliveries/{id}/unmask)
    API : POST /api/oam/notifications/deliveries/{id}/unmask  (요청: {reason})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 9) 엑셀 내보내기
    화면: [다운로드] (btnExportRun): 사유 검증 → blob 다운로드 → 토스트 "12건을 내려받았습니다." (API: POST deliveries/export)
    API : POST /api/oam/notifications/deliveries/export  (요청: 목록 조건 + {reason})
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 10) 팝업: 재발송 확인·결과
    화면: CSM_MSG_HIST_RETRY_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 11) 팝업: 마스킹 해제 사유
    화면: CSM_MSG_HIST_UNMASK_POP 팝업 열기·닫기·입력 확인·부모 화면 반영
 12) 팝업: 엑셀 다운로드 사유
    화면: CSM_MSG_HIST_EXPORT_POP 팝업 열기·닫기·입력 확인·부모 화면 반영

▪ 2조 │ 예비 (통합 탭 보완)
[오전]
 1) 권한설정 탭 보완
    화면: 저장·차단 결함 수정
    서버: 권한 API 결함 수정
[오후]
 2) 겸직·접근 차단·발송 이력 탭 보완
    화면: 탭 전환·기존 주소 이동 결함 수정
    서버: 탭별 권한 검사 보완
```

---

## S6 개발자 포털

### 53일차 · 04/19(월)

```text
▪ 1조 │ 개발 홈 [내 할 일 탭] (DVP_HOME ← DVP_MY_TASK)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 화면ID [복사], [도움말(?)] / ? 키, [즐겨찾기], 오늘 마감 / 지난 마감, PR 검토 대기, 보완요청 / [신청 내역], [CI 열기], 목록 행, 화면ID,
           [다시 보지 않기], 일정 행, [개발 일정], 바로가기, 최근 본 [복사] / [기록 지우기], [개발 로그 보기], [닫기] / Esc, / 키, [목록 복사],
           마감일, 위아래 화살표, [보완 후 재신청] …
 3) 개발 홈 집계
    화면: 화면 로드 (-): URL ?month 검증 → API(GET /api/dev/home) → 카드 6종 스켈레톤 후 결과 표시 / 조회 월 [<][>] (dtpMonth): 범위 검증 → API(GET
           /api/dev/home?widgets=DUE,MS) → ③④만 갱신, URL ?month 반영, 이전 요청 취소
    API : GET /api/dev/home  (요청: DevHomeQuery(month, widgets))
    서버: DevHomeService.load
 4) 빌드 이력
    화면: [이력 보기] (btnBuildHist): → API(GET /api/dev/builds) → ⑥-1 열기(env=전체, page=1, size=10) / [조회] / Enter (btnBuildSearch): 브랜치
           200자 검증 → API(GET /api/dev/builds) → 1쪽 표시
    API : GET /api/dev/builds  (요청: BuildQuery(env, status, branch, page, size))
    서버: DevBuildService.list
    DB  : selectBuilds (tb_dev_build_hist)
 5) 내 할 일(이동 대상)
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/tasks  (요청: tab, month, due, status)
    서버: DevTaskService.list
 6) 개발 일정(이동 대상)
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/schedule  (요청: month=YYYY-MM)
    서버: DevScheduleService.month
 7) 통합 검색(⑤)
    화면: 통합 검색 (txtQuickSearch): 2자 미만이면 "2자 이상 입력해 주세요." → API(GET /api/com/search?q=..&type=DEV_ALL) → 유형별 상세 이동
    API : GET /api/com/search
    서버: SearchService.search
[오후]
 8) 내 메뉴(사이드바)
    화면: 공통 헤더 (-): API(GET /api/amm/menus/my, /api/com/notifications/unread-count) → 사이드바 4그룹(권한 메뉴만), 알림 숫자
    API : GET /api/amm/menus/my
    서버: MenuService.myMenus
 9) 알림 건수
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/notifications/unread-count
    서버: NotificationService.unreadCount
    DB  : countDueTasks (tb_dev_task)
 10) 작업 상세
    화면: 행 / [상세] (btnDetail[n]): → API(GET /api/dev/tasks/{id}) → ⑥-1 또는 ⑥-2 열기, URL task_id 추가(replaceState)
    API : GET /api/dev/tasks/{id}  (요청: path id)
    서버: DevTaskService.detail
    DB  : selectTaskDetail (tb_dev_task, tb_user, tb_prog)
 11) 보완요청 목록
    화면: 탭 전환 (tabTask tabPr tabStd): 탭별 조건 칸 전환 → API(GET /api/dev/tasks?tab= 또는 GET /api/dev/standards/requests) → 1쪽, URL …
    API : GET /api/dev/standards/requests  (요청: mine=Y(강제), status=SUPP)
    서버: StdRequestService.list
 12) 토큰 재발급
    화면: 토큰 재발급 (-): apiFetch → API(POST /api/auth/refresh) 1회(RTR) → 원요청 재시도, 실패 시 로그인 이동
    API : POST /api/auth/refresh
    서버: AuthService.refresh
 13) 재신청(이동 대상)
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/dev/standards/requests/{id}  (요청: 재신청 본문)
    서버: StdRequestService.resubmit

▪ 2조 │ 인터페이스 명세 [이력·테스트 탭] (DVP_IF_DOC ← DVP_DEV_LOG, DVP_MOCK_TEST) 1/2
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [복사](화면ID), [이 화면 링크 복사], [초기화], 환경 라디오, 검색창 단축키, 목록 방향키, [목록 복사], [IF 코드 복사], [모의 테스트 열기],
           [연계 이력 보기], [STG로 보기], [요청 내용 복사], 탭 전환, 요청/응답 전환, 항목명 링크, [매핑] 표시, [예시 JSON], [항목 복사], [매핑 표
           복사], 코드그룹 링크, 실행 행, Trace ID [복사] …
 3) IF 목록
    화면: [조회] (btnSearch): 검증 → URL 쿼리 갱신 → GET /api/dev/catalog/interfaces → ③ 렌더 → 선택 복원
    API : GET /api/dev/catalog/interfaces  (요청: env_code, 조건, q, page)
    서버: IfCatalogService.list
 4) IF 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/catalog/interfaces/{id}  (요청: path id)
    서버: IfCatalogService.detail
    DB  : selectInterfaceDetail (tb_interface, tb_dev_if_spec, tb_user)
 5) 상태 매핑
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/catalog/interfaces/{id}/code-maps  (요청: path, grp_code)
    서버: IfCatalogService.codeMaps
    DB  : selectIfCodeMapList (tb_if_code_map, tb_code_grp, tb_code)
 6) 대기 집계
    화면: [새로고침](대기) (btnQueueReload): GET /interfaces/{id}/queue-summary 재조회, 5초 안 재클릭 무시
    API : GET /api/dev/catalog/interfaces/{id}/queue-summary  (요청: path id)
    서버: IfCatalogService.queueSummary
    DB  : selectIfQueueSummary (tb_if_inbox, tb_if_outbox)
 7) 최근 실행
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/catalog/interfaces/{id}/runs  (요청: path, size)
    서버: IfCatalogService.runs
    DB  : selectIfRunList (tb_interface_run, tb_user)
 8) 상대 시스템 콤보
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/codes/combo  (요청: grp_code=IF_SOURCE_SYS 등)
    서버: 공통 코드 서비스(기존)
 9) 내 메뉴
    화면: 목록·상세 영역에 값 표시
    API : GET /api/amm/menus/my
    서버: 메뉴 서비스(기존)
 10) IF 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/catalog/interfaces/{interfaceId}  (요청: path id)
    서버: IfCatalogService.detail
    DB  : selectInterfaceDetail (tb_interface, tb_dev_if_spec, tb_user)
[오후]
 11) 상태 매핑
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/catalog/interfaces/{interfaceId}/code-maps  (요청: path, grp_code)
    서버: IfCatalogService.codeMaps
    DB  : selectIfCodeMapList (tb_if_code_map, tb_code_grp, tb_code)
 12) 대기 집계
    화면: [새로고침](대기) (btnQueueReload): GET /interfaces/{id}/queue-summary 재조회, 5초 안 재클릭 무시
    API : GET /api/dev/catalog/interfaces/{interfaceId}/queue-summary  (요청: path id)
    서버: IfCatalogService.queueSummary
    DB  : selectIfQueueSummary (tb_if_inbox, tb_if_outbox)
 13) 최근 실행
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/catalog/interfaces/{interfaceId}/runs  (요청: path, size)
    서버: IfCatalogService.runs
    DB  : selectIfRunList (tb_interface_run, tb_user)
 14) 환경 정보
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/env
    서버: DevEnvController.env (공통 제안)
 15) 통합 목록
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/logs  (요청: env, from, to, trace_id 외)
    서버: DevLogService.list
 16) 결과 요약
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/logs/summary  (요청: 목록 조건)
    서버: DevLogService.summary
 17) Trace 타임라인
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/logs/trace/{traceId}  (요청: path, env)
    서버: DevLogService.trace
    DB  : selectTraceEvents (-)
 18) 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/logs/{kind}/{id}  (요청: path, env)
    서버: DevLogService.detail
    DB  : selectAuditDetail (tb_audit_log)
 19) 인터페이스 목록
    화면: 화면 로드 (-): GET interfaces, executions → URL 쿼리(if, scenario, mode, timeout) 반영. 인터페이스 목록 실패 시 브라우저 …
    API : GET /api/dev/mock/interfaces  (요청: keyword, env)
    서버: DevMockService.interfaces
    DB  : selectMockInterfaces (tb_interface, tb_dev_mock_rule)
```

### 54일차 · 04/20(화)

```text
▪ 1조 │ 기능·화면 명세 (DVP_FUNC_DOC)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [초기화], 검색어, 포털/업무/상태, 목록 키보드, 페이징, [엑셀(추적표)], [복사] 각종, [화면 열기(DEV)], 탭 전환, 규칙 [복사], API 행 [API
           명세], 사용중지 포함, [API 목록 복사], 테이블 [DB 명세], [테이블명 복사], [전체 경로 복사], 뒤로가기, [도움말]
 3) 명세 목록
    화면: [조회] (btnSearch): 조건 검증 → URL 쿼리 갱신(pushState) → GET /api/dev/docs → ③ 렌더 → 선택 행 복원
    API : GET /api/dev/docs  (요청: doc_type, sys_code, keyword, page)
    서버: FuncSpecService.list
 4) 명세 상세
    화면: 목록 행 (grdFuncDoc): replaceState(?screen=) → GET /api/dev/docs/{id} → ④ 갱신, 현재 탭만 지연 로딩
    API : GET /api/dev/docs/{prog_id}  (요청: path prog_id, doc_type=FUNC)
    서버: FuncSpecService.detail
    DB  : selectFuncDocDetail (tb_prog, tb_dev_func_spec, tb_user)
[오후]
 5) 연관 API
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/docs/{prog_id}/apis  (요청: include_inactive)
    서버: FuncSpecService.apis
    DB  : selectFuncApis (tb_prog_api, tb_dev_api_spec)
 6) 연관 테이블
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/docs/{prog_id}/tables
    서버: FuncSpecService.tables
    DB  : selectFuncTables (tb_dev_func_tbl_map, tb_dev_db_table)
 7) 소스 위치 전체
    화면: [소스 위치 전체] (btnSrcAll): GET /api/dev/docs/{id}/sources(제안) → ⑧-1
    API : GET /api/dev/docs/{prog_id}/sources
    서버: FuncSpecService.sources
    DB  : selectFuncSources (tb_dev_func_src(신규))
 8) 추적표 내려받기
    화면: 【내려받기】 (btnExportOk): 버튼 잠금 → GET /api/dev/docs/export → Blob 저장 → 팝업 닫기, 토스트
    API : GET /api/dev/docs/export  (요청: 목록 조건 + include_none)
    서버: FuncSpecService.export
    DB  : selectFuncDocForExport (tb_prog, tb_dev_func_spec, tb_dev_func_req_map)

▪ 2조 │ 인터페이스 명세 [이력·테스트 탭] (DVP_IF_DOC ← DVP_DEV_LOG, DVP_MOCK_TEST) 2/2
[오전]
 1) 규칙·요청 예시
    화면: 연계 선택 (cboInterface): GET interfaces/{id}/rules → 규칙/요청 예시 조회. 편집기에 사용자가 고친 내용이 있으면 "예시로 바꿀까요?" 확인
    API : GET /api/dev/mock/interfaces/{id}/rules  (요청: include_unused)
    서버: DevMockService.rules
    DB  : selectMockRules (tb_dev_mock_rule)
 2) 실행 이력 목록
    화면: 조회 (btnHistSearch): GET executions → mine, from, to, status, interface_id, page, size. 기간 31일 초과면 막음
    API : GET /api/dev/mock/executions  (요청: mine, from, to, status)
    서버: DevMockService.executions
 3) 실행 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/mock/executions/{id}  (요청: path exec_id)
    서버: DevMockService.executionOfOwner
 4) 규칙·요청 예시
    화면: 연계 선택 (cboInterface): GET interfaces/{id}/rules → 규칙/요청 예시 조회. 편집기에 사용자가 고친 내용이 있으면 "예시로 바꿀까요?" 확인
    API : GET /api/dev/mock/interfaces/{interface_id}/rules  (요청: include_unused)
    서버: DevMockService.rules
    DB  : selectMockRules (tb_dev_mock_rule)
 5) 실행 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/mock/executions/{exec_id}  (요청: path exec_id)
    서버: DevMockService.executionOfOwner
 6) 서버 방식 실행
    화면: 실행 (btnRun): -(브라우저) / POST run → JSON/범위 검사 → 비밀값 경고 → run_key(UUID) 생성 → 실행. ③④ 잠금, 경과 타이머 시작
    API : POST /api/dev/mock/rules/{id}/run  (요청: MockRunRequest)
    서버: DevMockService.run
[오후]
 7) 실행 취소
    화면: 취소 (btnCancel): POST runs/{run_key}/cancel → AbortController.abort(). 서버 방식이면 cancelAPI(응답 대기 안 함). 결과 … / 페이지 이탈
           (-): POST cancel → 실행 중이면 확인창. 이동 확정 시 취소 처리
    API : POST /api/dev/mock/runs/{runKey}/cancel  (요청: path run_key)
    서버: DevMockService.cancel
 8) 규칙 등록
    화면: 저장 (btnRuleSave): POST rules / PUT rules/{id} → 검증 → 저장 → 규칙 목록 재조회 → 토스트 "모의 규칙을 저장했습니다." 409면 새로고침
           안내
    API : POST /api/dev/mock/rules  (요청: MockRuleSave)
    서버: DevMockService.createRule
    DB  : insertMockRule/updateMockRule (tb_dev_mock_rule)
 9) 규칙 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/dev/mock/rules/{id}  (요청: MockRuleSave + version)
    서버: DevMockService.updateRule
    DB  : insertMockRule/updateMockRule (tb_dev_mock_rule)
 10) 서버 방식 실행
    화면: 실행 (btnRun): -(브라우저) / POST run → JSON/범위 검사 → 비밀값 경고 → run_key(UUID) 생성 → 실행. ③④ 잠금, 경과 타이머 시작
    API : POST /api/dev/mock/rules/{mock_rule_id}/run  (요청: MockRunRequest)
    서버: DevMockService.run
 11) 실행 취소
    화면: 취소 (btnCancel): POST runs/{run_key}/cancel → AbortController.abort(). 서버 방식이면 cancelAPI(응답 대기 안 함). 결과 … / 페이지 이탈
           (-): POST cancel → 실행 중이면 확인창. 이동 확정 시 취소 처리
    API : POST /api/dev/mock/runs/{run_key}/cancel  (요청: path run_key)
    서버: DevMockService.cancel
 12) 규칙 수정
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PUT /api/dev/mock/rules/{mock_rule_id}  (요청: MockRuleSave + version)
    서버: DevMockService.updateRule
    DB  : insertMockRule/updateMockRule (tb_dev_mock_rule)
```

### 55일차 · 04/21(수)

```text
▪ 1조 │ API 명세 (DVP_API_DOC) 1/2
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [복사](화면ID), [이 화면 링크 복사], [초기화], 검색창 단축키, 드리프트 칩, [Swagger 열기], 목록 방향키, [목록 복사], 페이징, [URL 복사],
           [호출 예시], 화면ID 링크, [JSON 복사], 필드명 링크, 오류코드 셀, [공통 오류코드 사전], 테이블 링크, [권한 설정(관리자)], [요청 내용 복사],
           【복사】(호출 예시), Path/Query 입력 …
 3) 모듈·드리프트 요약
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/catalog/apis/modules
    서버: ApiCatalogService.modules
    DB  : selectApiModuleCount (tb_prog_api)
[오후]
 4) API 목록
    화면: [조회] (btnSearch): 검증(2자 이상) → URL 쿼리 갱신 → GET /api/dev/catalog/apis → ③ 렌더 → 선택 복원
    API : GET /api/dev/catalog/apis  (요청: module_code, q, page 등)
    서버: ApiCatalogService.list
 5) API 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/catalog/apis/{apiId}  (요청: path apiId)
    서버: ApiCatalogService.detail
    DB  : selectApiDetail (tb_prog_api, tb_prog, tb_dev_api_spec, tb_user)
 6) 권한 미매핑 상세
    화면: 목록 행 (grdApi): URL api= 갱신 → api_id 있으면 GET /{apiId}, 없으면 GET /unmapped?method&path → ④⑤
    API : GET /api/dev/catalog/apis/unmapped  (요청: http_method, path)
    서버: ApiCatalogService.unmapped

▪ 2조 │ 데이터 사전 [검토 탭] (DVP_STD_INQ ← DVP_STD_REVIEW)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 탭 전환, / 키, [초기화], [링크 복사], [+ 용어 신청] 등, 영문약어 [복사], [컬럼 DDL] 등 복사, 사용처 테이블명 / 화면ID, [변경 신청], 【보완
           후 재신청】, [철회], [취소] / Esc, 【초안 내려받기】, 알림 클릭, 유사 표준 클릭, 【승인】, [보완 요청] / [반려]
 3) 실행 환경
    화면: 화면 로드 (-): GET /api/amm/menus/my, GET /api/dev/env → 권한 확인 후 URL 쿼리(tab, kind, q, id) 복원 → 해당 탭 조회 …
    API : GET /api/dev/env
    서버: DevEnvController.env
 4) 용어 목록
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/standards/terms  (요청: q, q_norm, domain_id, page)
    서버: StandardQueryService.terms
    DB  : selectTermList/countTermList (tb_std_term, tb_std_term_ver)
 5) 단어 목록
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/standards/words  (요청: q, q_norm, page)
    서버: StandardQueryService.words
    DB  : selectWordList (tb_std_term)
 6) 도메인 목록
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/standards/domains  (요청: q, use_yn, page)
    서버: StandardQueryService.domains
    DB  : selectDomainList (tb_std_domain)
 7) 코드 목록
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/standards/codes  (요청: q, page)
    서버: StandardQueryService.codes
    DB  : selectCodeGrpList/selectCodeGrp (tb_code_grp, tb_code)
 8) 용어 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/standards/terms/{id}  (요청: path id)
    서버: StandardQueryService.termDetail
    DB  : selectTermDetail/selectTermVersions (tb_std_term_ver)
 9) 용어 사용처
    화면: [사용처 전체 보기] (-): GET .../terms/{id}/usages?page= → 사용처 50건 단위 더 보기. 테이블별 묶음 보기 전환
    API : GET /api/dev/standards/terms/{id}/usages  (요청: page, size)
    서버: StandardQueryService.usages
    DB  : selectTermUsages/countTermUsages (tb_dev_db_column, tb_dev_db_table)
 10) 도메인 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/standards/domains/{id}  (요청: path id)
    서버: StandardQueryService.domainDetail
    DB  : selectDomainDetail/selectDomainVersions (tb_std_domain, tb_std_domain_ver)
 11) 코드 그룹
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/standards/codes/{grp_code}  (요청: path grp_code)
    서버: StandardQueryService.codeGroup
 12) 이름 추천
    화면: 한글명 입력 (txtKorNm): GET /api/dev/standards/suggest?kor_nm=&type= → 단어 분해/추천 영문약어/유사 표준/중복 표시. 이전 요청 취소
    API : GET /api/dev/standards/suggest  (요청: kor_nm, type)
    서버: StandardNameAdvisor.suggest
[오후]
 13) 내 신청 목록
    화면: 상태 칩 / [조회] (chipReqStatus): GET /api/dev/standards/requests → 상태/유형/기간 조건. 기간 1년 초과 시 칸 옆 오류. 보완요청 상단 고정
    API : GET /api/dev/standards/requests  (요청: status, 기간, page)
    서버: StandardRequestService.myList
    DB  : selectMyRequestList/countMyRequestList (tb_data_std_request)
 14) 신청 요약
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/standards/requests/summary
    서버: StandardRequestService.summary
    DB  : selectMyRequestSummary (tb_data_std_request)
 15) 신청 상세
    화면: 행 클릭 (grdMyReq): GET /api/dev/standards/requests/{id} → ⑧ 상세 + 이력. 남의 신청 id 는 서버 404
    API : GET /api/dev/standards/requests/{id}  (요청: path id)
    서버: StandardRequestService.detail
    DB  : selectTermDetail/selectTermVersions (tb_std_term_ver)
 16) 내 메뉴
    화면: 화면 로드 (-): GET /api/amm/menus/my, GET /api/dev/env → 권한 확인 후 URL 쿼리(tab, kind, q, id) 복원 → 해당 탭 조회 …
    API : GET /api/amm/menus/my
    서버: 메뉴 서비스(기존)
 17) 검토 목록
    화면: 요약 칩 (btnChipSummary): GET /api/dev/standards/reviews → 상태/담당/지연 조건 동기화 후 1페이지 재조회 / [조회] / Enter (btnSearch): GET
           /api/dev/standards/reviews → 검색어 50자 검사 → page=1. 이전 요청 취소
    API : GET /api/dev/standards/reviews  (요청: st, type, assignee, q, sort)
    서버: StandardReviewService.list
 18) 요약 칩
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/standards/reviews/summary
    서버: StandardReviewService.summary
    DB  : selectReviewSummary (tb_data_std_request)
 19) 상세
    화면: 행 클릭 / 방향키 (grdReview): GET /api/dev/standards/reviews/{id} → 상세/점검/이력 표시. 입력 중이면 O 확인. 늦은 응답은 id 비교 후 버림
    API : GET /api/dev/standards/reviews/{id}  (요청: path id)
    서버: StandardReviewService.detail
    DB  : selectReviewDetail (tb_data_std_request)
 20) 표준 신청
    화면: 【신청】 (btnSubmitReq): POST /api/dev/standards/requests → 화면 검증 → 버튼 잠금 → 201 이면 토스트, 팝업 닫기, 탭2 이동 + 새 행 선택,
           임시 …
    API : POST /api/dev/standards/requests  (요청: StdRequestCreate)
    서버: StandardRequestService.create
 21) 재신청
    화면: 【보완 후 재신청】 (btnSubmitReq): PUT /api/dev/standards/requests/{id} → 바뀐 칸 1개 이상 + 보완 내용 검사 → version 포함 전송. 409 면
           상세 …
    API : PUT /api/dev/standards/requests/{id}  (요청: Resubmit+version)
    서버: StandardRequestService.resubmit
    DB  : updateResubmit (tb_data_std_request)
 22) 신청 철회
    화면: 【철회】 (-): POST /api/dev/standards/requests/{id}/withdraw → version 포함. 성공 시 상태 철회 표시, 칩 건수 갱신
    API : POST /api/dev/standards/requests/{id}/withdraw  (요청: reason, version)
    서버: StandardRequestService.withdraw
    DB  : updateWithdraw (tb_data_std_request)
 23) 담당 지정
    화면: [내가 맡기] (btnAssign): POST /api/dev/standards/reviews/{id}/assign → version 포함. 성공 시 상세 재조회. 409 면 G/F 안내
    API : POST /api/dev/standards/reviews/{id}/assign  (요청: version)
    서버: StandardReviewService.assign
    DB  : updateAssign (tb_data_std_request)
 24) 승인·보완·반려
    화면: 【승인】(확인) (popApprove): POST /api/dev/standards/reviews/{id}/actions → action=APPR, confirmed{...}, version. 성공 … / 【보완 요청
           보내기】/【반려】 (popReturn): POST /api/dev/standards/reviews/{id}/actions → action=SUPP / REJECT, reason, version. 400 …
    API : POST /api/dev/standards/reviews/{id}/actions  (요청: ReviewActionReq)
    서버: Service 메서드 이름 정하기 (설계서에 없음)
```

### 56일차 · 04/22(목)

```text
▪ 1조 │ API 명세 (DVP_API_DOC) 2/2
[오전]
 1) 오류코드
    화면: 탭 전환 (tabSpec): URL tab= 갱신. 오류코드 탭 최초 진입 시 GET /api/dev/catalog/error-codes?api_id=
    API : GET /api/dev/catalog/error-codes  (요청: api_id 등)
    서버: ErrorCodeService.list
    DB  : selectErrorCodeByApi (tb_dev_api_spec, tb_message)
 2) Swagger 연결 정보
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/catalog/swagger
    서버: SwaggerLinkPolicy.current
[오후]
 3) 내 메뉴(기존)
    화면: 목록·상세 영역에 값 표시
    API : GET /api/amm/menus/my
    서버: MenuService.myMenus [확인 필요]
 4) 통합검색(기존)
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/search  (요청: q, type)
    서버: SearchService.search [확인 필요]

▪ 2조 │ 공통 UI·모듈 예제 (DVP_UI_KIT)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 카테고리 탭, 검색어, 검색 단축키, 예제 선택, 예제 이동, [응답 바꾸기], [다시 실행], [실행 취소], [복사](모듈 경로), 코드 탭, [복사](코드),
           [전체 보기], 관련 API 이동, 사용 화면 이동, 【적용 후 다시 실행】, [파일 경로 복사], 뒤로가기, 화면 이탈
 3) 예제 목록(서버 안)
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/ui-kit/examples  (요청: category_code, keyword)
    서버: UiKitService.list
 4) 예제 상세(서버 안)
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/ui-kit/examples/{example_id}  (요청: path example_id)
    서버: UiKitService.detail
    DB  : selectUiExampleDetail (tb_dev_ui_example)
 5) 공통코드 목록
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/codes
    서버: 공통 코드 서비스(기존)
 6) 코드 콤보
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/codes/combo
    서버: 공통 코드 서비스(기존)
 7) 내 정보
    화면: 목록·상세 영역에 값 표시
    API : GET /api/auth/me
    서버: 인증 서비스(기존)
[오후]
 8) 내 메뉴
    화면: 목록·상세 영역에 값 표시
    API : GET /api/amm/menus/my
    서버: 메뉴 서비스(기존)
 9) 미확인 알림 수
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/notifications/unread-count
    서버: 알림 서비스(기존)
 10) 코드그룹 저장(모의만)
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/com/code-groups
    서버: 공통 코드 서비스(기존)
 11) 읽음 처리
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PATCH /api/com/notifications/read
    서버: Service 메서드 이름 정하기 (설계서에 없음)
 12) 파일 정책
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/files/policies
    서버: 파일 서비스(기존)
 13) 파일 검증·업로드(모의만)
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : POST /api/com/files/validate
    서버: 파일 서비스(기존)
```

### 57일차 · 04/23(금)

```text
▪ 1조 │ DB 명세 (DVP_DB_DOC)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: 검색 단축키, 초기화, 목록 복사, 컬럼 목록 복사, resultMap 복사, 링크 복사, 탭 전환, 컬럼명 클릭, 표준 비교, 화면ID 클릭, 화면ID 목록 복사,
           스크립트 경로 복사, PNG 저장, DDL 옵션, 표준 신청, Esc
 3) 모듈 목록
    화면: 화면 로드 (-): [GET modules, tables] URL 쿼리 복원 → 모듈 콤보와 목록 동시 조회 → table 쿼리 행 또는 첫 행 선택
    API : GET /api/dev/catalog/modules
    서버: DbCatalogService.modules
    DB  : selectModules (tb_dev_db_table)
 4) 테이블 목록
    화면: 조회 (btnSearch): [GET tables] 검색어 2~50자 검사 → page=1 조회 → URL 쿼리 갱신(history.pushState) / 페이지 이동 (pagTable): [GET tables]
           page 변경 조회. 선택은 새 페이지 첫 행
    API : GET /api/dev/catalog/tables  (요청: env, module, q 등)
    서버: DbCatalogService.list
 5) 테이블 상세
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/catalog/tables/{tableName}  (요청: env)
    서버: DbCatalogService.detail
 6) 사용 화면 CRUD
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/catalog/tables/{tableName}/usages  (요청: write_only)
    서버: DbCatalogService.usages
    DB  : selectUsages (tb_dev_func_tbl_map, tb_dev_func_spec, tb_prog)
[오후]
 7) Flyway 이력
    화면: 전체 이력 보기 (chkAllMig): [GET migrations] all=true 로 재조회(최근 50건)
    API : GET /api/dev/catalog/tables/{tableName}/migrations  (요청: env, all)
    서버: DbCatalogService.migrations
    DB  : selectFlywayHistory (flyway_schema_history)
 8) DDL
    화면: DDL 복사 (btnCopyDdl): [GET ddl] 캐시(같은 env/테이블 5분) 없으면 호출 → 복사 → "DDL을 복사했습니다(DEV 기준)"
    API : GET /api/dev/catalog/tables/{tableName}/ddl  (요청: env)
    서버: DbCatalogService.ddl
 9) ERD
    화면: ERD 보기 (btnErd): [GET erd] ⑩-1 열기, center=선택 테이블, depth=1 / 범위/단계 변경 (rdoErdScope): [GET erd] 노드 40개 초과 시 422 안내,
           그림 대신 관계 목록만
    API : GET /api/dev/catalog/erd  (요청: env, center, depth)
    서버: DbCatalogService.erd
    DB  : selectErdEdges (카탈로그 논리 관계(제안))
 10) 내 메뉴(기존)
    화면: 목록·상세 영역에 값 표시
    API : GET /api/amm/menus/my  (요청: sys_id(DVP))
    서버: MenuService.myMenus [확인 필요]
 11) 통합검색(기존)
    화면: 목록·상세 영역에 값 표시
    API : GET /api/com/search  (요청: q, type=DB_TABLE)
    서버: SearchService.search [확인 필요]

▪ 2조 │ 개발환경·표준 가이드 (DVP_GUIDE)
[오전]
 1) 화면 틀 만들기
    화면: 설계서 와이어프레임대로 검색·목록·상세 영역 배치, 공통 레이아웃·컴포넌트 연결
    서버: Controller·DTO·Mapper 파일 준비 (기존 소스가 있으면 확인)
 2) 화면 안에서 끝나는 조작
    화면: [명령어 복사], [이 절 링크 복사] / [규칙 링크 복사], 문서코드/화면ID/로그 인ID [복사], [변경 이력], [< 이전 절] / [다음 절 >], / 키
 3) 목차
    화면: 화면 진입 (-): 목차 조회 후 URL doc(없으면 pref_json, GUIDE-START) 절 조회. q가 있으면 본문 일치 강조 → GET dev/docs …
    API : GET /api/dev/docs  (요청: type, include_draft, size)
    서버: DevDocService.list
 4) 절 본문
    화면: 목차 절 선택 (pnlToc): URL doc 갱신(pushState), 본문 맨 위로, 초점은 본문 제목(h2) → GET dev/docs/{id} / 검색 결과 선택 (grdSearchResult):
           해당 절 열고 일치 줄로 스크롤, 2초 강조(애니메이션 줄이기 설정 시 테두리만) → GET dev/docs/{id}
    API : GET /api/dev/docs/{id}  (요청: id, for)
    서버: DevDocService.detail
 5) 가이드 검색
    화면: 가이드 검색 Enter (txtGuideSearch): 앞뒤 공백 제거, 2자 미만 안내, snake/camel/대문자 변형을 서버가 함께 검색 → GET dev/docs/search
    API : GET /api/dev/docs/search  (요청: type, q, size)
    서버: DocSearchService.search
 6) 변경 이력
    화면: 목록·상세 영역에 값 표시
    API : GET /api/dev/docs/{id}/history  (요청: page, size)
    서버: DevDocService.history
[오후]
 7) 이력 버전
    화면: ⑧ [비교] (pnlDiff): 선택 버전과 바로 다음 버전 줄 단위 비교(화면 계산) → GET dev/docs/{id}/history/{ver}
    API : GET /api/dev/docs/{id}/history/{ver}  (요청: id, ver)
    서버: DevDocService.historyVersion
 8) 테스트 계정
    화면: 테스트 계정 환경 선택 (grdTestAccount): DEV/STG 전환, 0건이면 빈 상태 E → GET dev/test-accounts?env=
    API : GET /api/dev/test-accounts  (요청: env)
    서버: TestAccountService.list
 9) 절 등록
    화면: [+ 하위 절 추가] -> 【저장】 (btnAddSection): 문서코드 형식(GUIDE-[A-Z0-9-]{2,40}) 검사, 중복이면 409 → POST dev/docs → 201
    API : POST /api/dev/docs  (요청: DocCreate)
    서버: DevDocService.create
 10) 절 수정
    화면: ⑧ [이 버전으로 되돌리기] (popHist): 선택 버전 내용으로 ⑦ 열기(변경 요약 자동 채움) → 저장 시 새 버전 → PUT dev/docs/{id} / ⑦ 【저장】
           (popEdit): 필수/길이 검사 → 버튼 잠금 → 저장. 400 SECRET이면 ⑦-2, 409면 입력 유지 → PUT dev/docs/{id}
    API : PUT /api/dev/docs/{id}  (요청: DocUpdate + version)
    서버: DevDocService.update
 11) 마지막 절 저장
    화면: 해당 버튼의 입력 확인 → 호출 → 결과 안내
    API : PATCH /api/portal/me/preferences  (요청: dev_guide)
    서버: 사용자 설정 서비스(제안)
```

---

## 통합 회귀

### 58일차 · 04/26(월)

```text
▪ 전원 │ 업무 흐름 통합 회귀
[오전]
 1) 업무 흐름 회귀
    화면: 로그인→메뉴→기안→결재→근태·휴가를 실제 계정으로 실행
[오후]
 2) 결함 분류
    화면: 치명·중대·보통·경미로 나눠 담당 지정
```

### 59일차 · 04/27(화)

```text
▪ 전원 │ 역할별 회귀
[오전]
 1) 역할별 회귀
    화면: 일반사용자·관리자·개발자 시나리오 실행
[오후]
 2) 권한 우회 점검
    화면: 메뉴 직접 URL·API 호출
```

### 60일차 · 04/28(수)

```text
▪ 전원 │ 결함 조치·마감
[오전]
 1) 결함 조치
    화면: 치명·중대 결함 수정과 재확인
[오후]
 2) 마감 정리
    화면: 요구사항 현황표 갱신, 남은 결함 S7 이관
```
