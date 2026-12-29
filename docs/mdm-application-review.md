# MDM 메뉴 구성안 적용 대조 (2026-12-20)

## 범위와 근거

- 입력: `D:\ProjectMgmt\00_Common\01_Templates\08_PMO\Requirements\mdm\data`의 `wcpsSourceData.js`, `wcpsCmnMenuData.js`, `mdmSrsData.js`.
- 프런트 정적 정의: `wcps-web/static/js/config/menu-routes.js`.
- 서버·DB: 소스와 로컬 SQL만 확인했다. 실행 중인 서버 권한과 실제 DB 행은 조회하지 않았다.
- 서버 구현의 메뉴 조회는 `AuthMapper.xml`에서 `tb_menu`와 `tb_author_menu`를 연결하며, 메뉴 관리의 프로그램 연결은 `tb_menu_prog`를 사용한다. 실제 행 확인용 [읽기 전용 SQL](mdm-menu-db-readonly.sql)을 준비했다.
- 전체 97개 화면의 비교값: [mdm-menu-audit.csv](mdm-menu-audit.csv). 생성 명령은 `cd wcps-web; node tools/audit-mdm-menu.mjs <문서 data 경로>`.
- 135개 요구사항의 추적 시작점: [mdm-requirements-status.csv](mdm-requirements-status.csv). 상태는 모두 `미검증`으로 두었다.

## 확인 결과

- 메뉴 구성안은 24개 영역과 97개 화면을 담고 있다. 원본 100개 화면 중 `CSM_APPR_CFG`, `SERVICE_APPROVAL`, `SUPPORT_DATA_DICTIONARY` 3개가 제외 제안이다.
- 적용 전 프런트에는 구성안의 화면 코드 97개가 모두 존재했다. 대조표는 적용 전 기준으로 46개 일치, 51개 차이를 기록한다. 차이는 주로 표시 영역과 이름이며, 
`LOGIN`, `HOME`처럼 공개·공통 경로의 권한코드 차이도 포함된다. 이 수치는 실제 메뉴 노출이나 서버 인가 검증 결과가 아니다.
- 문서의 `USR_MEET_RSV`와 `MYW_SVC_REQ`는 모두 메뉴 ID `108010000`이다. 현재 프런트도 두 ID가 같다. 로컬 H2 변경 스크립트의 일부 구간에는 
`USR_MEET_RSV=211009000`이 있어 정적 자료 사이에도 기준이 다르다. 실제 DB의 `sys_id`, `menu_code`, `menu_id` 및 관련 권한·프로그램 참조를 확인해야 한다.
- 문서 SRS는 기능 116건, 비기능 11건, 인터페이스 8건이다. 인터페이스 명세 18건에는 `[확인 필요]`가 남아 있으므로 URL·인증·응답 형식을 구현 계약으로 확정하지 않았다.
- 공통 검색 단축키와 즐겨찾기·최근 메뉴는 `core/layout.js`에 이미 있고, 공통 401 처리는 `core/api-client.js`와 `core/application.js`에 있다. 
나머지 공통 요구사항은 기존 컴포넌트가 있다는 사실만으로 충족 처리하지 않았다.
- `CSM_APPR_CFG` 제외는 기존 `CSM_APPR_POP`의 상위 메뉴와 영향 관계가 있다. 레거시 2개 화면도 실제 접근·참조를 확인하기 전에는 삭제하지 않는다.

## 적용 순서

1. 대상 환경을 식별하고 DB를 읽기 전용으로 조회해 메뉴 코드·ID·URL·표시값과 `tb_author_menu`, `tb_menu_prog`의 참조를 대조한다. 검증·운영 환경은 별도로 식별한다.
2. 중복 ID의 유지 대상과 신규 ID, 제외 3건의 처리, 준비 중 화면의 노출 정책을 결정한다. 문서의 `[확인 필요]` 항목은 API 컨트롤러와 실제 계약을 기준으로 확정한다.
3. 확정된 화면만 표시 전용 `nav`와 제목에 반영한다. 화면 코드·URL·권한 코드는 서버 계약 검증 없이 바꾸지 않는다.
4. 공통 레이아웃·검색·그리드·파일·오류 요구사항을 기존 `core`, `components`, `common`, `features` 구현에 대응시키고 부족한 동작만 수정한다. 
   서버 인가·API 권한은 서버 검증 지점에서 확인한다.
5. 메뉴·권한 DB 변경이 필요하면 신규 SQL과 되돌림 SQL을 작성하고 대상 환경 승인 후 트랜잭션으로 적용한다. 적용 후 실제 행과 참조를 재조회한다.
6. 역할별 메뉴, 직접 URL, API 인가, 화면 회귀를 검사하고 135개 요구사항의 상태를 근거와 함께 기록한다.

## 현재 상태

프런트 표시 구성은 구성안의 24개 영역(공통 포함)과 97개 화면을 `mdm-navigation.js`에 반영했다. 사이드바는 공통 영역을 제외한 포털별 영역으로 구성하고, `Y` 화면의 영역·순서·표시명을 적용했다. 화면 코드·메뉴 ID·URL·권한 코드는 변경하지 않았다. 생성 명령은 `cd wcps-web; node tools/generate-mdm-navigation.mjs <문서 data 경로>`이다.

기존에 숨김 처리된 `AMM_MENU_AUTH`, `AMM_PROG_AUTH`, `OAM_BAK_MGT`, `OAM_STAT_USE`, `CDV_CODE_DIR`은 구성안에서 `Y`여도 현재 준비·통합 상태를 유지한다. `APR_LINE_MGT`, `MYW_PROF_AUTH`, `MYP_PWD` 등 화면 내 기능이나 준비 중 화면도 기존 노출 제한을 유지한다. 제외 제안 3건은 새 표시 영역에 포함하지 않았으며 기존 경로는 삭제하지 않았다.

프로그램 ID는 문서의 화면 메뉴 ID와 다르며 `tb_prog.prog_id`와 `tb_menu_prog`의 실제 연결로 확인해야 한다. 읽기 전용 SQL에 메뉴별 프로그램 ID·코드·API 매핑 조회를 추가했다. 실제 DB 접속, 프로그램 ID 확정, 서버·DB 수정, 배포는 하지 않았다. `USR_MEET_RSV`와 `MYW_SVC_REQ`의 중복 메뉴 ID도 실제 DB와 권한 참조를 확인하기 전까지 유지한다.
