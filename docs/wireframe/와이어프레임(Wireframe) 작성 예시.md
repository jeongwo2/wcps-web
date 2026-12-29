skills/wireframe-design 에 업데이트 하세요 

---
skills/wireframe-design.md  

1. 화면정의서(SB) / 스토리보드(Wireframe)

화면정의서(SB) / 스토리보드(Wireframe) 요청시 아래 형식으로 작성
• 요구사항 분석 후 초기 설계 시 화면 구조·흐름·배치 검토
• 선화·박스·텍스트 기반으로 표현하고 영역, 버튼, 메뉴, 이동 흐름을 포함하여 작성
• 한국 사용자들이 사용하기 편하고, 선호하는 스타일인 깔끔하고 명확한 라벨, 낮은 정보 밀도
  오류 안내 중심으로 작성 합니다. 
• 업무 화면은 “어디에 무엇이 있는지”, “지금 무엇을 해야 하는지”, “저장·승인이 되었는지”를 
  한눈에 알 수 있도록 작성 합니다. 
• 가독성과 복사 편의성을 위해 한 줄의 길이가 180자를 넘지 않도록 자동으로 줄 바꿈 합니다. 
• 작성 폰트는 D2Coding 또는 JetBrains Mono 을 사용 함 
  ★ 와이어프레임/ASCII 박스은 반드시 코드 블록 또는 고정폭 폰트(Monospace Font)로 표시

## 1. 화면 개요 — 내 결재·처리함 (`PM_DSH_0102`)
- 화면 ID / 프로그램 ID / 경로: `PM_DSH_0102` / `CM_DSH_0102` 
- 화면 파일명: `/pages/dashboard/my-approvals.html` 
- 화면명: 내 결재·처리함 (My Approvals and Tasks)
- 메뉴경로: 홈·업무현황 > 업무 홈 > 내 결재·처리함
- 주 사용자: 결재권자(팀장·부서장·임원), 재무·회계·자금 담당자(검토·전기·이체 처리자), 일반 기안자(내 요청 진행 추적)
- 연계화면: 회계·자금 현황(`PM_DSH_0101`), 회계전표 관리(`PM_JNL_0202`), 경비·법인카드 정산(`PM_JNL_0103`), 지급요청 관리(`PM_PAY_0201`), 재무제표 확정(`PM_CLS_0106`), 
  원천문서 상세 모달

[❓ 도움말]:
  - 화면 목적: 전표 승인, 지급요청 결재, 법인카드 정산, 결산 확정 등 본인에게 배정된 모든 결재·업무처리 대상을 한곳에서 조회하고 승인·반려·보완 요청을 처리합니다.
  - 업무 용어: 
  - 사용방법:
    1. 상단 역할 탭(`①`)에서 결재대기 / 업무처리 / 내 요청현황 중 처리할 업무 구분을 선택합니다.
    2. 조회 조건(`②`)에서 업무 유형·요청기간·처리 상태를 지정하고 【조회】를 클릭합니다.
    3. 목록(`③`)에서 문서를 클릭하면 우측 상세 미리보기(`④`)에 전표 분개 요약·증빙·결재선 진행 이력이 표시됩니다.
    4. 단건 승인·반려·보완 요청(`⑤`)을 실행하거나, 여러 건을 체크하여 상단 【선택 일괄승인】(`⑥`)으로 한 번에 결재합니다.

### 1.1 화면 작동 흐름도 (사용자 액션 ↔ 화면 흐름 )

```text
[화면 진입: 내 결재·처리함 (/pages/dashboard/my-approvals.html)]
  │
  ├─(초기 진입 / 상단 【↻ 새로고침 ⑦】 클릭)
  │    └──▶ 상단 역할 탭(①) 미처리 건수 배지 갱신 ──▶ 기본 탭(결재대기) 목록(③) 및 첫 번째 행 상세(④) 자동 표시
  │
  ├─(상단 역할 탭(①) 전환: [결재대기] ↔ [업무처리·전기대기] ↔ [내 요청현황])
  │    ├──▶ [결재대기] 선택     ──▶ 목록(③) 체크박스 및 우측 하단 결재 실행 패널(⑤: 승인·반려·보완) 활성화
  │    ├──▶ [업무처리] 선택     ──▶ 결재 완료 후 전표 전기·이체 대기 목록(③) 표시 (우측 버튼: 【업무처리 실행】 전환)
  │    └──▶ [내 요청현황] 선택  ──▶ 내가 상신한 문서 진행 상태 표시 (우측 결재 버튼 숨김, 보완요청 건 【수정·재상신】 표시)
  │
  ├─(조회 조건(②) 변경 후 【🔍 조회 ⑨】 또는 Enter 입력)
  │    ├──▶ (기간 오류: 시작일 > 종료일) ──▶ 조회창 하단 오류 안내 문구 표시 ("시작일은 종료일보다 클 수 없습니다")
  │    └──▶ (정상 입력) ──▶ 목록(③) 1페이지 갱신 (결과 0건 시 "조회된 결재·처리 내역이 없습니다" 빈 화면 안내)
  │
  ├─(좌측 목록(③) 행 클릭)
  │    ├──▶ 우측 상세 미리보기(④)에 전표 차·대변 요약, 증빙 상태, 결재선 진행 단계(완료➔대기➔예정) 및 과거 의견 표시
  │    └──▶ 우측 상단 【원문열기↗】 클릭 ──▶ 해당 업무 원천 상세 화면(전표관리·지급요청 등) MDI 새 탭으로 이동
  │
  ├─(단건 결재 실행(⑤): 의견 입력 후 【승인】 / 【반려】 / 【보완요청】 클릭)
  │    ├──▶ (반려·보완 시 사유 미입력) ──▶ 의견 입력란 붉은 테두리 강조 및 오류 안내 ("반려·보완 사유를 입력해 주세요")
  │    ├──▶ (유효성 통과) ──▶ 처리 확인 팝업 노출 ──▶ [확인] 클릭 시 처리 실행
  │    │      ├──▶ (성공) ──▶ 상단 완료 토스트 알림("승인/반려 처리되었습니다") ──▶ 탭 배지(①) 차감 ──▶ 다음 대기 행 자동 선택
  │    │      └──▶ (충돌·마감) ──▶ 사유 안내 알림창(이미 처리된 문서 / 회계기간 마감) 출력 후 목록(③) 자동 새로고침
  │    └──▶ (확인 팝업 [취소]) ──▶ 현재 입력 상태 유지 및 팝업 닫기
  │
  ├─(다건 일괄 결재: 목록(③) 체크박스 선택 ──▶ 【✔ 선택 일괄승인 ⑥】 클릭)
  │    ├──▶ 일괄승인 확인 모달 오픈 (선택 건수 및 일괄 의견 입력)
  │    └──▶ [일괄승인 실행] 클릭 ──▶ 처리 완료 후 [일괄승인 결과 요약 모달] 표시 (성공 건수 / 제외·실패 사유 목록 안내)
  │
  └─(상단 【❓ 도움말 ⑧】 클릭)
       └──▶ 우측 슬라이드 가이드 드로어 오픈 (화면 목적, 탭별 용어 정의, 단건·일괄 결재 사용방법 안내)
```

---

## 2. 프런트 화면 레이아웃 (와이어프레임)

### 2.1 화면 설계 목표
▪ 최대화 창의 기준 뷰포트
  1) 노트북 기준    : 1440 × 640 CSS px - 메인 영역: 1220 × 562 CSS px
	2) FHD 모니터 기준: 1920 × 960 CSS px - 메인 영역: 1700 × 882 CSS px
- 공통 레이아웃: GNB 높이 `44px`, MDI 탭 바 높이 `34px`, LNB 너비 `220px`, 메인 영역은 잔여 뷰포트에 유동 맞춤합니다.
- 시각적 인지성: 긴급·지급기일 임박 건은 붉은색 배지로 강조하고, 승인·반려 후에는 다음 대기 문서로 자동 포커스하여 연속 결재 효율을 극대화합니다.

### 2.2 화면 구성 흐름
`① 역할별 탭 및 미처리 건수 요약` ➝ `② 업무 유형·요청기간·상태 조회 필터` ➝ `③ 좌측 결재·처리 목록 및 일괄승인` ➝ `④ 우측 원천문서·결재선 상세 미리보기` 
➝ `⑤ 하단 의견 입력 및 승인·반려·보완 실행`

### 2.3 와이어프레임

```text
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│ 내 결재·처리함 (PM_DSH_0102)                                             [↻ 새로고침] [❓ 도움말] │
├──────────────────────────────────────────────────────────────────────────────────────────────────┤
│ ① 역할 탭:  [ ● 결재대기 (12) ]   [ ○ 업무처리·전기대기 (5) ]   [ ○ 내 요청현황 (3) ]            │
├──────────────────────────────────────────────────────────────────────────────────────────────────┤
│ ② 조회 조건                                                                                      │
│  * 법인 [1000 (주)한국물산 ▾]  업무유형 [전체 ▾]  * 요청기간 [2026-11-01 📅]~[2026-11-30 📅]     │
│  처리상태 [대기중 ▾]           검색어 [문서번호·제목·기안자 입력               ]   [ 🔍 조회 ]   │
├──────────────────────────────────────────────────────┬───────────────────────────────────────────┤
│ ③ 결재·처리 대상 목록 (총 12건)  [✔ 선택 일괄승인] ◀⑥│ ④ 선택 문서 상세 미리보기                 │
│ ┌──┬────────┬────────────────────┬──────────┬──────┐ │  문서번호: PAY-20261130-014  [원문열기↗]│
│ │선택│업무유형│ 제목 / 거래처      │   금액   │기안자│ │  제목: (주)대한정밀 11월 정기 외상매입 지급│
│ ├──┼────────┼────────────────────┼──────────┼──────┤ │  요청일시: 2026-11-30 09:42 (자금팀 이수진)│
│ │[✓]│지급요청│▶(주)대한정밀 지급건│ 6,000,000│이수진│ │  ┌─────────────────────────────────────┐ │
│ │[✓]│법인카드│ 11월 4주 출장경비  │   420,000│김민수│ │  │ ■ 전표·지급 요약 (적격증빙: 세금계산서)│ │
│ │[ ]│일반전표│ 11월 감가상각 대체 │18,500,000│박지영│ │  │  • 차변: 외상매입금      6,000,000 원 │ │
│ │[ ]│매입매출│ (주)세진테크 원재료│ 3,300,000│최현우│ │  │  • 대변: 보통예금(기업)  6,000,000 원 │ │
│ │[ ]│결산확정│ 2026-11 월차결산   │         -│박지영│ │  │  • 지급예정일: 2026-11-30 (첨부 2건)  │ │
│ └──┴────────┴────────────────────┴──────────┴──────┘ │  └─────────────────────────────────────┘ │
│  [ ◀  1  2  ▶ ]                     페이지당 [20건 ▾]│  ■ 결재선 진행현황                        │
│                                                      │   [1.기안:이수진(완료)] ➔ [2.팀장:나(대기)] │
│                                                      │   ➔ [3.재무임원:정○○(예정)]               │
│                                                      ├───────────────────────────────────────────┤
│                                                      │ ⑤ 결재 의견 및 처리 실행                  │
│                                                      │  의견 [반려·보완 시 사유를 반드시 입력      ]│
│                                                      │  [ ↩ 보완요청 ]  [ ✕ 반려 ]  [ ✔ 승인 ]  │
└──────────────────────────────────────────────────────┴───────────────────────────────────────────┘
```

### 2.4 영역별 사용 UI 컴포넌트 명세

| 번호 | 와이어프레임 표기 요소 | 사용 UI 컴포넌트 | 상세 스펙 및 인터랙션 |
| :---: | :--- | :--- | :--- |
| ① | 역할별 탭 및 건수 배지 | `SegmentedTabs`, `CountBadge` | `APPROVAL`(결재대기), `TASK`(업무처리), `REQUEST`(내 요청현황) 전환 및 실시간 미처리 건수 표시 |
| ② | 조회 조건 영역 | `SearchFilterBar`, `Select`, `DateRangePicker`, `Input` | 법인·업무유형(전표/카드/지급/결산)·요청기간(기본 최근 1개월)·상태 필터링 및 엔터키 조회 |
| ③ | 결재·처리 대상 목록 그리드 | `DataGrid` (좌측 55%) | 다중 선택 체크박스, 긴급/지급기일 임박 행 아이콘 강조, 클릭 시 우측 상세 패널(`④`) 비동기 로드 |
| ④ | 원천문서 상세 미리보기 | `DetailDrawerCard`, `JournalSummaryBox`, `ApprovalStepper` | 차·대변 핵심 분개 요약, 증빙 적격 여부·첨부파일 미리보기, 결재 단계별 승인자·일시·이전 의견 표시 |
| ⑤ | 결재 의견 및 처리 버튼 | `TextArea`, `ActionButtonGroup` | `【승인】`(의견 선택), `【반려】`·`【보완요청】`(공백 제외 1~500자 필수 검증). 처리 시 `Idempotency-Key` 전송 |
| ⑥ | 선택 일괄승인 버튼 | `PrimaryButton`, `BatchResultModal` | 체크된 건 중 일괄승인 허용 업무만 일괄 처리(`batch-approve`) 후 건별 성공·제외 사유 결과 리포트 표시 |

- 화면 팁 (Screen Tips):
  - ① FE 소스 파일 경로 (Relative path): `src/views/dashboard/MyApprovalsView.vue`
  - ② BE 소스 패키지명: `com.ifms.workflow.workitem` (`controller`, `service`, `mapper`, `dto`)
  - ③ 연동 DB 테이블: `TB_WF_WORK_ITEM` (통합 작업함), `TB_WF_APPR_LINE` (결재선 단계), `TB_WF_APPR_HIST` (승인·반려·보완 이력), `TB_SYS_IDEMPOTENCY`, `TB_AUDIT_LOG`
  
---
## 3. 백엔드 개발 설계 
백엔드 개발자가 설계서만 보고도 모호함 없이 즉시 코드를 구현하고 테스트할 수 있도록 다음 5개 섹션 구조로 작성합니다.

3.0 공통 아키텍처 및 업무 기준: camelCase ↔ SNAKE_CASE 매핑, URI 버전 제외, 날짜/금액 정밀도, 단일 진실 공급원(SSOT) 테이블, 권한 및 내부통제(K-SOX) 기준을 명시합니다.
3.1 API 엔드포인트 계약: 와이어프레임 영역 번호(①~⑥)와 HTTP 메서드·URI·Controller 메서드·성공 상태코드를 매핑하고, 조회·실행 API의 필수/선택 파라미터와 입력 검증 규칙을 표로 정의합니다.
3.2 데이터베이스 테이블 및 Mapper 설계: 통합 ERD, 테이블별 저장 단위 및 PK/UQ/FK 제약조건, MyBatis Mapper ID별 쿼리·잠금(FOR UPDATE) 기준을 작성합니다.
3.3 서비스·트랜잭션 처리 기준: 업무 유형별 처리 분기, 데드락 방지를 위한 오름차순 잠금 순서, Idempotency-Key 기반 멱등성 제어, 단일 DB 트랜잭션 원자성 및 감사로그 기록 시퀀스를 정의합니다.
3.4 표준 오류 계약 및 인수 테스트(UAT): IFMS 공통 오류 응답(code, message, fieldErrors[], affectedItemIds[], traceId)에 매핑되는 업무 오류코드와 필수 인수 테스트 시나리오를 기술합니다.


■ 백엔드 개발 설계 — 내 결재·처리함 (`PM_DSH_0102` / `CM_DSH_0102`)

- 화면 ID / 프로그램 ID: `PM_DSH_0102` / `CM_DSH_0102`
- Controller / Service / Mapper: `WorkItemController` / `WorkItemService` / `WorkItemMapper`
- API 공통 경로: `/api/workflow/work-items`

---

### 3.0 공통 아키텍처 및 한국 회계·내부통제(K-SOX) 기준

1. 식별자 및 명명 규칙
   - API 요청·응답 JSON 필드는 `camelCase`, DB 컬럼은 `SNAKE_CASE`를 사용합니다.
   - URI에는 버전 접두어(`/v1` 등)를 두지 않으며, 업무 식별자(`workItemId`, `srcDocId`, `slipNo` 등)는 문자열로 전달합니다.
2. 날짜 및 금액 정밀도
   - 날짜는 `YYYY-MM-DD`, 일시는 ISO-8601(`YYYY-MM-DDTHH:mm:ss+09:00`) 형식으로 검증합니다.
   - 문서 금액(`amount`)은 천 단위 콤마와 지수표기가 없는 십진 문자열로 송수신하며, 통화별 소수 자릿수(`KRW`·`JPY`: `0`자리, `USD`·`EUR`: `2`자리)를 준수합니다.
3. 결재·처리 원천 정합성 (SSOT) 및 원천업무 콜백
   - 모든 결재·업무처리함의 단일 원천은 `TB_WF_WORK_ITEM`과 `TB_WF_APPR_LINE`입니다.
   - 최종 단계 승인 또는 반려·보완 완료 시 동일 트랜잭션 내에서 원천 도메인(`SLIP`: 전표, `CARD`: 법인카드, `PAY_REQ`: 지급요청, `FS_CLOSE`: 결산확정)의 상태 갱신 
     콜백(또는 이벤트 처리기)을 호출하여 결재 상태와 원천 전표·지급 상태를 100% 동기화합니다.
4. 보안 및 권한 통제 (K-SOX)
   - 본인이 현재 결재선(`APPROVER_ID`) 또는 처리 담당자로 배정된 건, 또는 본인이 기안한 건만 조회·처리할 수 있으며, 기안자 본인의 셀프 승인(Self-Approval)은 서버에서 원천 차단합니다.

---

### 3.1 API 엔드포인트 계약 (`WorkItemController`)

#### 1) 엔드포인트 일람

| 화면 영역 | HTTP | URI (공통 경로 이후) | Controller 메서드 | 성공 응답 | 기능 설명 |
| :--- | :---: | :--- | :--- | :---: | :--- |
| ① 요약 배지 | `GET` | `/summary` | `getWorkItemSummary` | `200` | 역할 탭별(`APPROVAL` / `TASK` / `REQUEST`) 미처리 건수 집계 |
| ②, ③ 목록 | `GET` | *(공통 경로)* | `getWorkItems` | `200` | 역할 탭·업무유형·요청기간·상태·검색어 조건별 페이징 목록 조회 |
| ④ 상세 | `GET` | `/{workItemId}` | `getWorkItemDetail` | `200` | 원천문서 분개·증빙 요약, 결재선 단계 및 승인·반려 의견 이력 조회 |
| ⑤ 단건 승인 | `POST` | `/{workItemId}/approve` | `approveWorkItem` | `200` | 현재 결재 단계 승인 처리 및 다음 단계 이관 또는 최종 완료 콜백 |
| ⑤ 단건 반려 | `POST` | `/{workItemId}/reject` | `rejectWorkItem` | `200` | 결재 반려 처리, 반려 사유 기록 및 원천문서 반려 상태 복귀 |
| ⑤ 보완 요청 | `POST` | `/{workItemId}/supplement` | `requestSupplement` | `200` | 증빙·적요 보완 요청 처리 및 기안자 재상신 대기 전환 |
| ⑥ 일괄 승인 | `POST` | `/batch-approve` | `batchApproveWorkItems` | `200` | 다중 선택된 결재 대기 건 일괄 승인 및 건별 성공·실패 결과 반환 |

#### 2) 조회 API 요청·응답 명세

| API | 요청 필드 (필수 / 선택) | 응답 필드 구조 |
| :--- | :--- | :--- |
| 요약 (`/summary`) | [필수] `companyCode` | `approvalPendingCount`, `taskPendingCount`, `myRequestInProgressCount` |
| 목록 (`/work-items`) | [필수] `companyCode`, `roleType` (`APPROVAL` \| `TASK` \| `REQUEST`), `fromDate`, `toDate`<br>[선택] `bizType` (`ALL` \| `SLIP` \| `CARD` \| `PAY_REQ` \| `FS_CLOSE`), `status` (`PENDING` \| `APPROVED` \| `REJECTED` \| `SUPPLEMENT`), `keyword`, `page`(1), `size`(20) | `items`: `[{ workItemId, bizType, bizTypeName, srcDocNo, title, currencyCode, amount, requesterName, requestedAt, dueDate, urgentYn, status, batchApprovableYn }]`<br>`page`, `size`, `totalCount` |
| 상세 (`/{workItemId}`) | [경로] `workItemId` | `workItemId`, `bizType`, `srcDocNo`, `title`, `requesterName`, `requestedAt`, `status`, `docSummary` (차·대변 요약·증빙·첨부건수), `approvalLines`: `[{ stepNo, stepName, approverName, status, processedAt }]`, `histories`: `[{ histId, stepNo, actionType, actorName, comment, createdAt }]` |

- 정렬 및 조회 일관성 기준:
  - 목록은 `긴급여부(URGENT_YN) DESC, 요청일시(REQUESTED_AT) DESC, WORK_ITEM_ID DESC`로 정렬합니다.
  - `fromDate > toDate`인 경우 `400 INVALID_QUERY`를 반환하며, 조회 결과가 없으면 `items`는 `[]`, `totalCount`는 `0`을 반환합니다.

#### 3) 결재 처리·일괄 승인 입력 검증 및 응답 계약

| 필드 | 적용 API | 검증 기준 |
| :--- | :--- | :--- |
| `Idempotency-Key` | 승인·반려·보완·일괄승인 | 필수 헤더, UUID v4 형식 |
| `workItemId` | 단건 승인·반려·보완 | 필수 경로 변수. 작업함 식별자 |
| `comment` | 단건 승인 | 선택 문자열, 최대 500자 |
| `reason` | 단건 반려·보완 | 필수 문자열, 앞뒤 공백 제거 후 `1~500`자 |
| `workItemIds` | 일괄 승인 | 필수 배열, `1~50`건, 중복 식별자 불가 |
| `batchComment` | 일괄 승인 | 선택 문자열, 최대 500자 |

- 단건 처리 성공 응답 (`200 OK`): `workItemId`, `status` (`IN_PROGRESS` | `APPROVED` | `REJECTED` | `SUPPLEMENT`), `currentStepNo`, `nextApproverName` (최종 완료·반려 시 `null`), `processedAt`
- 일괄 승인 성공 응답 (`200 OK`): `totalRequested`, `successCount`, `failureCount`, `results`: `[{ workItemId, srcDocNo, success, status, errorCode, message }]`

---

### 3.2 데이터베이스 테이블 및 Mapper 설계 (`WorkItemMapper`)

#### 1) 통합 워크플로우 엔진 ERD

```text
[TB_WF_WORK_ITEM (내 결재·처리함 마스터: WORK_ITEM_ID, ROLE_TYPE_CD, BIZ_TYPE_CD, SRC_DOC_ID, STAT_CD)]
       │ 1
       ├──< N [TB_WF_APPR_LINE (결재선 단계: APPR_LINE_ID, WORK_ITEM_ID, STEP_NO, APPROVER_ID, STEP_STAT_CD)]
       │
       ├──< N [TB_WF_APPR_HIST (결재·보완 의견 이력: APPR_HIST_ID, WORK_ITEM_ID, STEP_NO, ACT_CD, COMMENT_TXT)]
       │
       └── 1..N ──> [TB_SYS_IDEMPOTENCY / TB_AUDIT_LOG (멱등성 선점 및 감사 스냅샷)]
```

#### 2) 핵심 테이블 구조

| 테이블명 | 저장 단위 | 주요 키·컬럼 및 제약조건 |
| :--- | :--- | :--- |
| `TB_WF_WORK_ITEM` | 결재·업무 문서 1건 | `WORK_ITEM_ID`(PK), `COMP_CD`, `ROLE_TYPE_CD`(`APPROVAL`/`TASK`/`REQUEST`), `BIZ_TYPE_CD`, `SRC_DOC_ID`, `SRC_DOC_NO`, `TITLE`, `CURR_CD`, `DOC_AMT`, `REQ_USER_ID`, `CURR_STEP_NO`, `STAT_CD`, `URGENT_YN` |
| `TB_WF_APPR_LINE` | 결재 단계 1행 | `APPR_LINE_ID`(PK), `WORK_ITEM_ID`(FK), `STEP_NO`, `APPROVER_ID`, `STEP_STAT_CD`(`WAITING`/`PENDING`/`APPROVED`/`REJECTED`), `PROC_DT` (`UQ(WORK_ITEM_ID, STEP_NO)`) |
| `TB_WF_APPR_HIST` | 결재·보완 액션 1건 | `APPR_HIST_ID`(PK), `WORK_ITEM_ID`(FK), `STEP_NO`, `ACT_CD`(`SUBMIT`/`APPROVE`/`REJECT`/`SUPPLEMENT`), `ACTOR_ID`, `COMMENT_TXT`, `CREATED_DT` |
| `TB_SYS_IDEMPOTENCY` | 결재 실행 요청 1건 | `IDEMP_ID`(PK), `UQ(COMP_CD, USER_ID, OP_TYPE, IDEMP_KEY)`, 요청 해시, HTTP 상태, 응답 JSON, 만료일시 |
| `TB_AUDIT_LOG` | 감사 이벤트 1건 | `AUDIT_ID`(PK), `COMP_CD`, `REF_ID`(`WORK_ITEM_ID`), `ACTION_CD`, `ACTOR_ID`, `EVENT_DT`, `BEFORE_JSON`, `AFTER_JSON` |

#### 3) MyBatis Mapper ID 목록 (`WorkItemMapper`)

| 영역 | Mapper ID | 처리 기준 |
| :--- | :--- | :--- |
| ① 요약 | `selectWorkItemSummary` | 로그인 사용자(`USER_ID`) 기준 `APPROVAL` 대기, `TASK` 대기, `REQUEST` 진행중 건수 집계 |
| ②, ③ 목록 | `selectWorkItems` / `countWorkItems` | 역할 탭별(`APPROVER_ID = #{userId}` 또는 `REQ_USER_ID = #{userId}`) 필터링 및 페이징 조회 |
| ④ 상세 | `selectWorkItemDetail` / `selectApprovalLines` / `selectApprovalHistories` | 작업함 헤더, 결재선 전체 단계, 의견 이력 시간순 조회 |
| 공통 잠금 | `selectWorkItemsForUpdate` | 단건·일괄 처리 대상 `WORK_ITEM_ID` 목록을 `ORDER BY WORK_ITEM_ID ASC` 고정 순서로 `FOR UPDATE` 잠금 |
| ⑤, ⑥ 갱신 | `updateApprovalLineStatus` / `updateWorkItemStatus` | 현재 단계 상태(`APPROVED`/`REJECTED`) 및 작업함 `CURR_STEP_NO`, `STAT_CD` 조건부 갱신 |
| ⑤, ⑥ 이력 | `insertApprovalHistory` | 승인·반려·보완 의견 이력 Append-Only 기록 |
| 공통 멱등성 | `reserveIdempotencyKey` / `selectIdempotencyResult` / `saveIdempotencyResult` | 요청 선점, 기존 성공 응답 재반환 및 최종 결과 기록 |

---

### 3.3 서비스·트랜잭션 처리 기준 (`WorkItemService`)

#### 1) 결재 액션별 상태 전이 및 원천업무 연계 기준

| 액션 | 처리 조건 | 상태 전이 및 원천업무 처리 기준 |
| :--- | :--- | :--- |
| 승인 (`APPROVE`) | `STAT_CD = 'PENDING'` 이고 현재 단계(`CURR_STEP_NO`) 결재자가 요청 사용자와 일치 | 현재 단계를 `APPROVED`로 변경. 잔여 다음 단계가 있으면 `CURR_STEP_NO + 1` 및 
  다음 결재자 `PENDING` 활성화. 마지막 단계 승인 시 `STAT_CD = 'APPROVED'` 확정 후 원천업무 콜백 실행(예: 전표 자동 전기 또는 지급요청 펌뱅킹 대기 전환) |
| 반려 (`REJECT`) | 현재 단계 결재자 일치 및 반려 사유(`reason`) 입력 | 현재 단계 `REJECTED`, 작업함 `STAT_CD = 'REJECTED'` 종료 처리 후 원천문서를 반려 상태로 복귀 |
| 보완 요청 (`SUPPLEMENT`) | 현재 단계 결재자 일치 및 보완 사유(`reason`) 입력 | 작업함 `STAT_CD = 'SUPPLEMENT'` 전환 후 기안자에게 알림 발송(기안자 수정·재상신 시 1단계부터 재진행) |
| 일괄 승인 (`BATCH_APPROVE`) | `BATCH_APPR_YN = 'Y'` 허용 업무만 대상 (결산확정·고액 전결 건 제외) | 건별 독립 트랜잭션(`REQUIRES_NEW`)으로 처리하여 일부 건이 회계기간 마감 등으로 
  실패하더라도 나머지 정상 건은 승인 완료하고 건별 결과 배열 반환 |

#### 2) 트랜잭션·동시성·마감·멱등성 통제 시퀀스

- 단건 결재 처리 (`approveWorkItem` / `rejectWorkItem` / `requestSupplement`):
  `권한·셀프결재 차단 검증` ➔ `멱등성 선점` ➔ `WORK_ITEM_ID FOR UPDATE 잠금` ➔ `현재 단계·상태 검증` ➔ `원천문서 회계기간(GL/AP/AR) 개방 검증` ➔ `결재선·작업함 갱신` 
  ➔ `의견 이력 저장` ➔ `(최종 승인·반려 시) 원천업무 상태 콜백` ➔ `감사로그·멱등성 응답 저장(단일 커밋)`
- 원자성 및 경합 통제:
  - 최종 승인 시 실행되는 원천업무 콜백(예: 회계전표 전기)에서 회계기간 마감(`PERIOD_CLOSED`)이나 대차 불일치가 발생하면 결재 승인 및 멱등성 선점까지 전체 롤백합니다.
  - 동일 결재 건에 대해 대결자와 원결재자가 동시에 승인 요청을 보내면 `FOR UPDATE` 잠금에 의해 선행 요청만 성공하고 후행 요청은 `409 ALREADY_PROCESSED`를 반환합니다.

---

### 3.4 표준 오류 계약 및 인수 테스트 기준

#### 1) IFMS 공통 오류 응답 매핑 (`code`, `message`, `fieldErrors[]`, `affectedItemIds[]`, `traceId`)

| HTTP | 업무 오류 코드 | 화면 처리 및 안내 기준 |
| :---: | :--- | :--- |
| `400` | `INVALID_QUERY` / `REASON_REQUIRED` / `BATCH_LIMIT_EXCEEDED` | 조회기간 역전, 반려·보완 사유 미입력, 일괄승인 50건 초과 안내 |
| `400` | `IDEMPOTENCY_KEY_REQUIRED` / `INVALID_IDEMPOTENCY_KEY` | 요청 키 누락 또는 UUID 형식 오류 안내 |
| `403` | `WORKFLOW_ACCESS_DENIED` / `SELF_APPROVAL_NOT_ALLOWED` | 결재 권한 없음 또는 기안자 본인 셀프 승인 차단 안내 |
| `404` | `WORK_ITEM_NOT_FOUND` | 존재하지 않거나 타 법인 소속 문서 안내 |
| `409` | `ALREADY_PROCESSED` / `INVALID_WORKFLOW_STATE` | 이미 승인·반려·회수된 문서임을 안내하고 목록 자동 갱신 |
| `409` | `BATCH_APPROVAL_NOT_ALLOWED` | 일괄 승인이 제한된 업무(결산확정 등) 포함 안내 |
| `409` | `PERIOD_CLOSED` | 최종 승인 시 원천 전표 전기일의 회계기간 마감 안내 |
| `409` | `IDEMPOTENCY_KEY_CONFLICT` / `REQUEST_IN_PROGRESS` | 요청키 충돌 안내 또는 동일 키로 처리 결과 재확인 유도 |

#### 2) 필수 인수 테스트 (UAT) — 6대 시나리오

| 번호 | 시나리오 | 검증 조건 및 기대 결과 |
| :--- | :--- | :--- |
| UAT-01 | 다단계 순차 승인 및 최종 전기 | 2단계 결재선 문서에서 1단계(팀장) 승인 시 `IN_PROGRESS` 및 2단계(임원) 대기 전환, 2단계 승인 시 `APPROVED` 확정 및 원천 전표 자동 전기(`POSTED`) 확인 |
| UAT-02 | 반려·보완 사유 필수 검증 | 사유 공백 입력 시 `400 REASON_REQUIRED` 차단. 정상 사유로 반려 시 `REJECTED` 전이 및 기안자 원천문서 반려 상태 반영 확인 |
| UAT-03 | 셀프 승인 차단 (K-SOX) | 기안자 본인이 결재선에 포함된 건 승인 요청 시 `403 SELF_APPROVAL_NOT_ALLOWED` 차단 확인 |
| UAT-04 | 동시 승인 경합 제어 | 동일 문서에 서로 다른 키로 동시 승인 요청 시 1건만 `200` 성공, 1건은 `409 ALREADY_PROCESSED` 반환 확인 |
| UAT-05 | 부분 실패 허용 일괄 승인 | 3건 일괄 승인 중 1건이 마감 기간 전표일 때, 정상 2건은 `success: true`, 마감 1건은 `success: false, errorCode: PERIOD_CLOSED`로 분리 반환 확인 |
| UAT-06 | 최종 승인 콜백 실패 롤백 | 최종 승인 시 원천 전표 전기 단계에서 오류 발생 시 결재선·작업함·의견 이력·멱등성 선점까지 전체 롤백 확인 |

---

2. 화면설계서(SDS) / 화면개발서
   화면정의서 승인 후 개발용 화면설계서(SDS) / 화면개발서(개발자 구현 중심) 작성 합니다. 

실무 SI/SM 프로젝트에서 개발자와 기획자 간 해석 차이를 없애려면 화면정의서(기획·UI 중심)와 화면설계서(API·DB·예외처리 중심)를 단일 문서 체계로 결합해야 합니다.
• 가독성과 복사 편의성을 위해 한 줄의 길이가 180자를 넘지 않도록 자동으로 줄 바꿈 합니다. 
• 작성 폰트는 D2Coding 또는 JetBrains Mono 을 사용 함 
  ★ 와이어프레임/ASCII 박스은 반드시 코드 블록 또는 고정폭 폰트(Monospace Font)로 표시

1.개발 아키텍처 및 파일 경로 선언: FE 컴포넌트·스토어 경로, BE 패키지·클래스명, 연관 DB 테이블을 문서 최상단에 고정해 개발 착수 시간을 단축합니다.
2.화면 요소(①~⑦) ↔ 데이터 사전(Data Dictionary) 1:1 매핑: 화면 입력 라벨, 프런트 camelCase 변수, 백엔드 DTO 필드, DB SNAKE_CASE 컬럼·타입·검증규칙을 단일 표로 연결합니다.
3.프런트 1차 검증 + 백엔드 트랜잭션·동시성 설계: 화면단 UX 제어(필수값, 차변·대변 일치)와 서버단 2차 무결성 통제(Idempotency-Key, 오름차순 FOR UPDATE 잠금, 회계기간 마감 검증, 
  단일 트랜잭션 롤백)를 명확히 분리합니다.
4.표준 오류 계약 및 인수 테스트(UAT) 명세: HTTP 상태코드(400/403/404/409)별 업무 오류코드와 프런트 오류 표시 방식, QA 검증용 테스트 시나리오를 포함합니다.

# 내 결재·처리함 (`PM_DSH_0102`)

## 1. 화면 및 개발 개요
- 문서 ID / 버전: `SDS-CM-DSH-0102` / `v2.0 (개발 확정본)`
- 화면 ID / 프로그램 ID / 메뉴 ID: `PM_DSH_0102` / `CM_DSH_0102` / `MU_DSH_0102`
- 화면 파일명: `/pages/dashboard/my-approvals.html`
- 화면명: 내 결재·처리함 (My Approvals and Tasks)
- 메뉴경로: 홈·업무현황 > 업무 홈 > 내 결재·처리함
- 주 사용자: 결재권자(팀장·부서장·임원), 재무·회계·자금 담당자(검토·전기·이체 처리자), 일반 기안자(내 요청 진행 추적)
- 연계화면: 회계·자금 현황(`PM_DSH_0101`), 회계전표 관리(`PM_JNL_0202`), 경비·법인카드 정산(`PM_JNL_0103`),
  지급요청 관리(`PM_PAY_0201`), 재무제표 확정(`PM_CLS_0106`), 원천문서 상세 모달
- 개발 소스 매핑:
  - FE 경로: `src/views/dashboard/MyApprovalsView.vue`
  - BE 패키지: `com.ifms.workflow.workitem` (`WorkItemController`, `WorkItemService`, `WorkItemMapper`)
  - 연관 테이블: `TB_WF_WORK_ITEM`, `TB_WF_APPR_LINE`, `TB_WF_APPR_HIST`, `TB_FI_SLIP_HDR`,
    `TB_FI_PAY_REQ_HDR`, `TB_FI_FS_APPROVAL`, `TB_SYS_IDEMPOTENCY`, `TB_AUDIT_LOG`

[❓ 도움말]:
- 화면 목적: 전표 승인, 지급요청 결재, 법인카드 정산, 결산 확정 등 본인에게 배정된 모든 결재·업무처리 대상을
  한곳에서 조회하고 승인·반려·보완 요청을 처리합니다.
- 업무 용어:
  - `결재대기(APPROVAL)`: 결재선(`TB_WF_APPR_LINE`)상 현재 로그인 사용자가 승인·반려할 차례인 문서
  - `업무처리(TASK)`: 결재 완료 후 재무·자금 담당자가 후속 실행(전표 전기·펌뱅킹 이체 등)해야 할 대기 건
  - `내 요청현황(REQUEST)`: 로그인 사용자가 기안·상신하여 결재 진행 중이거나 보완 요청된 문서
- 사용방법:
  1. 상단 역할 탭(`①`)에서 결재대기 / 업무처리 / 내 요청현황 중 처리할 업무 구분을 선택합니다.
  2. 조회 조건(`②`)에서 업무 유형·요청기간·처리 상태를 지정하고 【조회】를 클릭합니다.
  3. 목록(`③`)에서 문서를 클릭하면 우측 상세 미리보기(`④`)에 전표 분개 요약·증빙·결재선 진행 이력이 표시됩니다.
  4. 단건 승인·반려·보완 요청(`⑤`)을 실행하거나, 여러 건을 체크하여 상단 【선택 일괄승인】(`⑥`)으로 일괄 결재합니다.

### 1.1 화면 액션도 (사용자 액션 ↔ API 매핑)

```text
[진입: /pages/dashboard/my-approvals.html]
  │
  ├─(초기 로드 및 탭·조회조건 변경 ──▶ 【조회】)
  │    ├─ 병렬 호출 1: GET /api/workflow/work-items/summary ──▶ 탭별 미처리 건수 배지(①) 갱신
  │    └─ 병렬 호출 2: GET /api/workflow/work-items         ──▶ 좌측 결재·처리 목록(③) 페이징 조회
  │
  ├─(목록 행 클릭)
  │    └─ GET /api/workflow/work-items/{workItemId} ──▶ 우측 원천문서 요약·증빙·결재선·의견 이력(④) 표시
  │
  ├─(단건 처리: 【승인】 / 【반려】 / 【보완요청】 클릭 ──▶ Idempotency-Key(UUID) 생성)
  │    ├─ POST /api/workflow/work-items/{workItemId}/approve    (의견 선택)
  │    ├─ POST /api/workflow/work-items/{workItemId}/reject     (반려 사유 필수 검증)
  │    ├─ POST /api/workflow/work-items/{workItemId}/supplement (보완 사유 필수 검증)
  │    ├─(200 성공) ──▶ 완료 토스트 표시 + 배지 건수·목록·상세 자동 갱신 (원천업무 상태 콜백 반영)
  │    └─(409 실패) ──▶ ALREADY_PROCESSED / PERIOD_CLOSED / WORKFLOW_CONFLICT 안내 후 목록 재조회
  │
  └─(다건 체크 ──▶ 【선택 일괄승인】 클릭 ──▶ 확인 팝업)
       └─ POST /api/workflow/work-items/batch-approve ──▶ 건별 성공·실패 결과 요약 모달 표시
```
---

### 2. 화면설계서 (기준 뷰포트: 1440 × 640 / 메인 1220 × 562 CSS px)
▪ 최대화 창의 기준 뷰포트
  1) 노트북 기준    : 1440 × 640 CSS px - 메인 영역: 1220 × 562 CSS px
	2) FHD 모니터 기준: 1920 × 960 CSS px - 메인 영역: 1700 × 882 CSS px
- 공통 레이아웃: GNB 높이 `44px`, MDI 탭 바 높이 `34px`, LNB 너비 `220px`, 메인 영역은 잔여 뷰포트에 유동 맞춤합니다.

```text
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│ 내 결재·처리함 (PM_DSH_0102)                                        [↻ 새로고침 ⑦] [❓ 도움말 ⑧] │
├──────────────────────────────────────────────────────────────────────────────────────────────────┤
│ ① 역할 탭:  [ ● 결재대기 (12) ]   [ ○ 업무처리·전기대기 (5) ]   [ ○ 내 요청현황 (3) ]            │
├──────────────────────────────────────────────────────────────────────────────────────────────────┤
│ ② 조회 조건                                                                                      │
│  * 법인 [1000 (주)한국물산 ▾]  업무유형 [전체 ▾]  * 요청기간 [2026-11-01 📅]~[2026-11-30 📅]     │
│  처리상태 [대기중 ▾]           검색어 [문서번호·제목·기안자 입력               ]   [ 🔍 조회 ⑨ ] │
├──────────────────────────────────────────────────────┬───────────────────────────────────────────┤
│ ③ 결재·처리 대상 목록 (총 12건)  [✔ 선택 일괄승인] ◀⑥│ ④ 선택 문서 상세 미리보기                 │
│ ┌──┬────────┬────────────────────┬──────────┬──────┐ │  문서번호: PAY-20261130-014  [원문열기↗]│
│ │선택│업무유형│ 제목 / 거래처      │   금액   │기안자│ │  제목: (주)대한정밀 11월 정기 외상매입 지급│
│ ├──┼────────┼────────────────────┼──────────┼──────┤ │  요청일시: 2026-11-30 09:42 (자금팀 이수진)│
│ │[✓]│지급요청│▶(주)대한정밀 지급건│ 6,000,000│이수진│ │  ┌─────────────────────────────────────┐ │
│ │[✓]│법인카드│ 11월 4주 출장경비  │   420,000│김민수│ │  │ ■ 전표·지급 요약 (적격증빙: 세금계산서)│ │
│ │[ ]│일반전표│ 11월 감가상각 대체 │18,500,000│박지영│ │  │  • 차변: 외상매입금      6,000,000 원 │ │
│ │[ ]│매입매출│ (주)세진테크 원재료│ 3,300,000│최현우│ │  │  • 대변: 보통예금(기업)  6,000,000 원 │ │
│ │[ ]│결산확정│ 2026-11 월차결산   │         -│박지영│ │  │  • 지급예정일: 2026-11-30 (첨부 2건)  │ │
│ └──┴────────┴────────────────────┴──────────┴──────┘ │  └─────────────────────────────────────┘ │
│  [ ◀  1  2  ▶ ]                     페이지당 [20건 ▾]│  ■ 결재선 진행현황                        │
│                                                      │   [1.기안:이수진(완료)] ➔ [2.팀장:나(대기)] │
│                                                      │   ➔ [3.재무임원:정○○(예정)]               │
│                                                      ├───────────────────────────────────────────┤
│                                                      │ ⑤ 결재 의견 및 처리 실행                  │
│                                                      │  의견 [반려·보완 시 사유를 반드시 입력      ]│
│                                                      │  [ ↩ 보완요청 ]  [ ✕ 반려 ]  [ ✔ 승인 ]  │
└──────────────────────────────────────────────────────┴───────────────────────────────────────────┘
```

## 2.1 역할별 접근 권한 정의 (Role & Permission)

| 역할 코드 | 역할명 | 탭 접근 (`①`) | 허용 기능 및 데이터 범위 (K-SOX 내부통제) | 제한 사항 |
| :--- | :--- | :--- | :--- | :--- |
| `ROLE_EMP_USER` | 일반 임직원 (기안자) | `내 요청현황` | 본인이 기안·상신한 경비·전표 진행 조회, 보완요청 건 원문 이동 | 결재대기·업무처리 탭 비활성 및 타인 문서 조회 불가 |
| `ROLE_DEPT_MGR` | 부서 결재권자 (팀장·임원) | `결재대기`, `내 요청현황` | 본인 결재선 배정 건 단건 승인·반려·보완, 허용 업무 일괄 승인 | 기안자 본인 문서 셀프 승인 차단, 결산확정 전결 제한 |
| `ROLE_FIN_STAFF` | 재무·회계·자금 담당자 | `결재대기`, `업무처리`, `내 요청현황` | 전표 검토·승인, 결재 완료 건 후속 업무처리(전표 전기·이체 대기 전환) | 타 법인 미인가 사업장 데이터 접근 차단 |
| `ROLE_SYS_ADMIN` | 시스템 관리자 | 전체 탭 (조회 전용) | 전사 워크플로우 정체 현황 모니터링 및 결재선 오류 감사 추적 | 대리 승인·반려·보완 실행 권한 원천 배제 (직무분리) |

### 2.2 영역별 사용 UI 컴포넌트 명세

| 영역번호 | 항목명 | 컴포넌트 ID | UI 유형 | 필수 | 기본값 | 상세 스펙 및 인터랙션 |
| :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| ① | 역할별 탭 및 미처리 건수 배지 | `tabRoleType` | `SegmentedTabs` + `CountBadge` | Y | `APPROVAL` (결재대기) | 권한별 허용 탭(`APPROVAL`·`TASK`·`REQUEST`) 노출 및 각 탭 우측에 실시간 미처리(`PENDING`) 건수 배지 표시 |
| ② | 법인 선택 | `selCompanyCode` | `Select` | Y | 로그인 세션 기본 법인 | 사용자에게 접근 권한이 부여된 법인 목록 바인딩, 변경 시 하위 조회 조건 초기화 및 목록 재조회 |
| ② | 업무유형 선택 | `selBizType` | `Select` | N | `ALL` (전체) | `전체` / `일반전표(SLIP)` / `매입매출전표` / `법인카드(CARD)` / `지급요청(PAY_REQ)` / `결산확정(FS_CLOSE)` 필터링 |
| ② | 요청기간 | `rngRequestDate` | `DateRangePicker` | Y | 당일 기준 최근 30일 | `YYYY-MM-DD` 형식, 양끝 포함 조회. 시작일이 종료일보다 크면 즉시 오류 안내 및 조회 차단 |
| ② | 처리상태 선택 | `selStatus` | `Select` | N | `PENDING` (대기중) | `전체` / `대기중(PENDING)` / `승인완료(APPROVED)` / `반려(REJECTED)` / `보완요청(SUPPLEMENT)` 필터링 |
| ② | 통합 검색어 | `inpKeyword` | `Input` | N | `""` (빈 문자열) | 문서번호, 제목, 기안자명 부분 일치 검색. 입력창 내 `Enter` 키 입력 시 `btnSearch`와 동일하게 조회 실행 |
| ② | 【🔍 조회】 버튼 | `btnSearch` | `SearchButton` | - | 활성 | 필수 필터(`법인`, `요청기간`) 검증 후 페이지를 `1`로 초기화하여 `/summary` 및 `/work-items` 병렬 호출 |
| ③ | 결재·처리 대상 목록 그리드 | `grdWorkItems` | `DataGrid` (좌측 55%) | - | 1페이지 (20건/페이지) | 다중 체크박스(일괄승인 가능 건만 활성), 긴급·지급기일 임박 아이콘 강조, 행 클릭 시 상세(`④`) 비동기 로드 |
| ④ | 원천문서 상세 미리보기 | `pnlDocDetail` | `DetailDrawerCard` | - | 목록 첫 번째 행 자동 선택 | 차·대변 분개 요약, 증빙 적격 여부·첨부건수, `ApprovalStepper` 결재선 진행 단계 및 의견 이력 표시 |
| ④ | 【원문열기↗】 버튼 | `btnOpenSourceDoc` | `LinkButton` | - | 문서 선택 시 활성 | `bizType`에 매핑된 원천 상세 화면(`PM_JNL_0202`, `PM_PAY_0201` 등)을 MDI 새 탭 또는 모달로 오픈 |
| ⑤ | 결재·반려 의견 입력창 | `txtComment` | `TextArea` | C | `""` (빈 문자열) | 최대 `500`자 입력. `【승인】` 시 선택 입력, `【반려】`·`【보완요청】` 클릭 시 공백 제외 `1~500`자 필수 검증 |
| ⑤ | 【보완요청】/【반려】/【승인】 | `btnSupplement` / `btnReject` / `btnApprove` | `ActionButtonGroup` | - | `결재대기` & `PENDING` 시 활성 | 클릭 시 UUID v4 `Idempotency-Key` 헤더 생성 후 단건 처리 API 호출, 완료 후 다음 대기 행 자동 포커스 |
| ⑥ | 【✔ 선택 일괄승인】 버튼 | `btnBatchApprove` | `PrimaryButton` | - | 비활성 (1건 이상 체크 시 활성) | 체크된 `1~50`건 일괄 승인 요청(`POST /batch-approve`) 후 건별 성공·실패 사유 결과 모달 출력 |
| ⑦ | 【↻ 새로고침】 버튼 | `btnRefresh` | `IconButton` | - | 상시 활성 | 현재 선택된 역할 탭과 조회 조건을 유지한 채 `/summary`와 `/work-items`를 병렬 재호출 |
| ⑧ | 【❓ 도움말】 버튼 | `btnHelp` | `IconButton` | - | 상시 활성 | 화면 목적, 업무 용어(`결재대기`/`업무처리`/`내 요청현황`), 결재 및 일괄승인 사용방법 가이드 드로어 오픈 |


- 화면 팁 (Screen Tips):
  - ① FE 소스 파일 경로 (Relative path): `src/views/dashboard/MyApprovalsView.vue`
  - ② BE 소스 패키지명: `com.ifms.workflow.workitem` (`controller`, `service`, `mapper`, `dto`)
  - ③ 연동 DB 테이블: `TB_WF_WORK_ITEM` (통합 작업함), `TB_WF_APPR_LINE` (결재선 단계), `TB_WF_APPR_HIST` (승인·반려·보완 이력), `TB_SYS_IDEMPOTENCY`, `TB_AUDIT_LOG`

### 2.3 영역별 상세 설명 (Callout Description)
- ① 역할 탭 및 미처리 건수 배지: 로그인 사용자의 권한(`ROLE`)에 따라 노출 탭을 제어하며, 각 탭 우측 괄호에
  `PENDING` 상태의 실시간 미처리 건수를 배지로 표기합니다.
- ② 조회 조건 영역: 법인(세션 기본값), 업무유형(`전체`/`일반전표`/`매입매출`/`법인카드`/`지급요청`/`결산확정`),
  요청기간(기본 최근 30일), 처리상태(`대기중`/`승인완료`/`반려`/`보완요청`), 통합 검색어(문서번호·제목·기안자)를 제공합니다.
- ③ 결재·처리 대상 목록 그리드: 좌측 55% 영역에 배치하며, 긴급(`URGENT_YN='Y'`) 또는 지급기일 임박 건은 붉은색
  아이콘으로 강조합니다. 행 클릭 시 우측 상세 패널(`④`)을 비동기 갱신합니다.
- ④ 선택 문서 상세 미리보기: 원천문서의 차·대변 핵심 분개 요약, 적격증빙 여부, 첨부파일 건수 및 결재선 단계별
  진행 현황(`완료` ➔ `대기` ➔ `예정`)과 과거 반려·보완 의견 이력을 한눈에 표시합니다.
- ⑤ 결재 의견 및 처리 실행 패널: `결재대기` 탭의 `PENDING` 문서 선택 시에만 활성화되며, 반려·보완 요청 시
  사유 입력창에 즉시 포커스를 이동하여 누락을 방지합니다.
- ⑥ 선택 일괄승인 영역: 목록(`③`)에서 `BATCH_APPR_YN='Y'`인 항목을 1건 이상 체크했을 때 활성화됩니다.


---

## 3. 데이터베이스 설계 명세 (Table & Transaction)

### 1) 설계서 물리 ERD

```text
====================================================================================================
 [CM_DSH_0102 / PM_DSH_0102] 내 결재·처리함 (My Approvals and Tasks) 물리 ERD
====================================================================================================

 [영역 A: 통합 결재·업무처리함 코어 (① 역할 탭 요약 & ②, ③ 목록 조회)]
+---------------------------------------+       +---------------------------------------+
| #01 TB_WF_WORK_ITEM (통합 작업함)     |1     N| #02 TB_WF_APPR_LINE (결재선 단계)     |
| (결재대기·업무처리·요청현황 핵심원장) |------>| (단계별 결재권자·승인상태·처리일시)   |
+---------------------------------------+       +---------------------------------------+
| PK    WORK_ITEM_ID   BIGINT           |       | PK    APPR_LINE_ID   BIGINT           |
|       COMP_CD        VARCHAR(10)      |       | FK    WORK_ITEM_ID   BIGINT           |
|       ROLE_TYPE_CD   ('APPROVAL'      |       |       COMP_CD        VARCHAR(10)      |
|                       /'TASK'         |       |       STEP_NO        INT (UQ)         |
|                       /'REQUEST')     |       |       STEP_NM        VARCHAR(50)      |
|       BIZ_TYPE_CD    ('SLIP'/'CARD'   |       | FK    APPROVER_ID    VARCHAR(50)      |
|                       /'PAY_REQ'      |       |       STEP_STAT_CD   ('WAITING'       |
|                       /'FS_CLOSE')    |       |                       /'PENDING'      |
|       SRC_DOC_ID     VARCHAR(50)      |       |                       /'APPROVED'     |
|       SRC_DOC_NO     VARCHAR(30)      |       |                       /'REJECTED')    |
|       TITLE          VARCHAR(200)     |       |       PROC_DT        TIMESTAMP        |
|       CURR_CD        VARCHAR(3)       |       |       DEL_YN         CHAR(1) ('N')    |
|       DOC_AMT        NUMERIC(18,2)    |       +---------------------------------------+
| FK    REQ_USER_ID    VARCHAR(50)      |
|       CURR_STEP_NO   INT              |       +---------------------------------------+
|       STAT_CD        ('PENDING'       |1     N| #03 TB_WF_APPR_HIST (결재·보완 이력)  |
|                       /'APPROVED'     |------>| (④ 상세 의견이력 & ⑤ 처리 로그)     |
|                       /'REJECTED'     |       +---------------------------------------+
|                       /'SUPPLEMENT')  |       | PK    APPR_HIST_ID   BIGINT           |
|       BATCH_APPR_YN  CHAR(1) ('Y'/'N')|       | FK    WORK_ITEM_ID   BIGINT           |
|       URGENT_YN      CHAR(1) ('Y'/'N')|       |       COMP_CD        VARCHAR(10)      |
|       DUE_DT         DATE             |       |       STEP_NO        INT              |
|       DEL_YN         CHAR(1) ('N')    |       |       ACT_CD         ('SUBMIT'        |
|       CREATED_DT     TIMESTAMP        |       |                       /'APPROVE'      |
+---------------------------------------+       |                       /'REJECT'       |
                                                |                       /'SUPPLEMENT')  |
                                                | FK    ACTOR_ID       VARCHAR(50)      |
                                                |       COMMENT_TXT    VARCHAR(500)     |
                                                |       CREATED_DT     TIMESTAMP        |
                                                +---------------------------------------+

 [영역 B: 원천 업무 콜백 연계 (④ 상세 분개·증빙 요약 & ⑤ 최종 승인 상태 동기화)]
+---------------------------------------+       +---------------------------------------+
| #04 TB_FI_SLIP_HDR (회계전표 헤더)    |       | #05 TB_FI_PAY_REQ_HDR (지급요청 헤더) |
| (BIZ_TYPE_CD = 'SLIP' / 'CARD')       |       | (BIZ_TYPE_CD = 'PAY_REQ')             |
+---------------------------------------+       +---------------------------------------+
| PK    COMP_CD        VARCHAR(10)      |       | PK    PAY_REQ_ID     BIGINT           |
| PK    SLIP_NO        VARCHAR(30)      |       |       COMP_CD        VARCHAR(10)      |
|       POSTING_DT     DATE             |       |       PAY_REQ_NO     VARCHAR(30)      |
|       SLIP_DESC      VARCHAR(200)     |       |       PAY_PLAN_DT    DATE             |
|       TOT_AMT        NUMERIC(18,2)    |       |       TOT_REQ_AMT    NUMERIC(18,2)    |
|       STAT_CD        ('PENDING_APPR'  |       |       APPR_STAT_CD   ('PENDING'       |
|                       /'POSTED'       |       |                       /'APPROVED'     |
|                       /'REJECTED')    |       |                       /'REJECTED')    |
+---------------------------------------+       +---------------------------------------+
                                                +---------------------------------------+
                                                | #06 TB_FI_FS_APPROVAL (결산 확정)     |
                                                | (BIZ_TYPE_CD = 'FS_CLOSE')            |
                                                +---------------------------------------+
                                                | PK    FS_APPR_ID     BIGINT           |
                                                |       COMP_CD        VARCHAR(10)      |
                                                |       FISCAL_PRD     VARCHAR(10)      |
                                                |       APPR_STAT_CD   ('PENDING'       |
                                                |                       /'CONFIRMED'    |
                                                |                       /'REJECTED')    |
                                                +---------------------------------------+

 [영역 C: 사용자 마스터 · 멱등성 선점 · K-SOX 불변 감사 통제 (⑤, ⑥ 실행 통제)]
+---------------------------------------+       +---------------------------------------+
| #07 TB_SYS_USER (사용자 기준정보)     |       | #08 TB_SYS_IDEMPOTENCY (멱등성 제어)  |
| (기안자·결재자 성명 및 부서 조회)     |       | (승인·반려·일괄승인 중복 실행 차단)   |
+---------------------------------------+       +---------------------------------------+
| PK    COMP_CD        VARCHAR(10)      |       | PK    IDEMP_ID       BIGINT           |
| PK    USER_ID        VARCHAR(50)      |       | UQ    COMP_CD        VARCHAR(10)      |
|       USER_NM        VARCHAR(50)      |       | UQ    USER_ID        VARCHAR(50)      |
|       DEPT_CD        VARCHAR(20)      |       | UQ    OP_TYPE        VARCHAR(30)      |
|       POS_NM         VARCHAR(30)      |       | UQ    IDEMP_KEY      VARCHAR(36)      |
+---------------------------------------+       |       REQUEST_HASH   VARCHAR(64)      |
                                                |       HTTP_STATUS    INT              |
+---------------------------------------+       |       RESPONSE_JSON  TEXT             |
| #09 TB_AUDIT_LOG (전사 불변 감사로그) |       |       EXPIRES_AT     TIMESTAMP        |
| (K-SOX 결재 상태 변경 전·후 스냅샷)   |       +---------------------------------------+
+---------------------------------------+
| PK    AUDIT_ID       BIGINT           |
|       COMP_CD        VARCHAR(10)      |
|       REF_DOC_NO     (WORK_ITEM_ID)   |
|       ACTION_CD      VARCHAR(30)      |
|       ACTOR_ID       VARCHAR(50)      |
|       BEFORE_JSON    TEXT             |
|       AFTER_JSON     TEXT             |
|       CREATED_DT     TIMESTAMP        |
+---------------------------------------+
```


### 2) 데이터 사전 (화면 ↔ FE ↔ BE ↔ DB 1:1 매핑)

| 영역 | 화면 라벨 | FE/BE 필드 (`camelCase`) | DB 테이블.컬럼 (`SNAKE_CASE`) | 타입 | 필수 | 검증 및 업무 규칙 |
| :---: | :--- | :--- | :--- | :--- | :---: | :--- |
| ① | 역할구분 | `roleType` | `TB_WF_WORK_ITEM.ROLE_TYPE_CD` | `VARCHAR(20)` | Y | `APPROVAL` / `TASK` / `REQUEST` |
| ② | 법인코드 | `companyCode` | `TB_WF_WORK_ITEM.COMP_CD` | `VARCHAR(10)` | Y | 로그인 세션 법인 접근 범위 검증 |
| ② | 업무유형 | `bizType` | `TB_WF_WORK_ITEM.BIZ_TYPE_CD` | `VARCHAR(20)` | N | `ALL` / `SLIP` / `CARD` / `PAY_REQ` / `FS_CLOSE` |
| ② | 요청기간 | `fromDate` / `toDate` | `TB_WF_WORK_ITEM.CREATED_DT` | `DATE` | Y | `YYYY-MM-DD`, 양끝 포함, `fromDate <= toDate` |
| ② | 처리상태 | `status` | `TB_WF_WORK_ITEM.STAT_CD` | `VARCHAR(20)` | N | `PENDING` / `APPROVED` / `REJECTED` / `SUPPLEMENT` |
| ③ | 작업함ID | `items[].workItemId` | `TB_WF_WORK_ITEM.WORK_ITEM_ID` | `BIGINT` | Y | 작업함 단건 식별자 (문자열 전달) |
| ③ | 원천문서번호 | `items[].srcDocNo` | `TB_WF_WORK_ITEM.SRC_DOC_NO` | `VARCHAR(30)` | Y | 전표번호(`SLIP_NO`) 또는 지급요청번호 |
| ③ | 문서금액 | `items[].amount` | `TB_WF_WORK_ITEM.DOC_AMT` | `NUMERIC(18,2)` | N | 십진 문자열 전달, 결산확정 등 비금액 문서는 `null` |
| ④ | 결재단계순번 | `approvalLines[].stepNo` | `TB_WF_APPR_LINE.STEP_NO` | `INTEGER` | Y | `1`부터 순차 증가 (`UQ(WORK_ITEM_ID, STEP_NO)`) |
| ⑤ | 처리의견/사유 | `comment` / `reason` | `TB_WF_APPR_HIST.COMMENT_TXT` | `VARCHAR(500)` | C | 승인은 선택(최대 500자), 반려·보완은 필수(`1~500`자) |

### 3) 핵심 테이블 구조

| 테이블명 | 저장 단위 | 주요 키·컬럼 및 제약조건 |
| :--- | :--- | :--- |
| `TB_WF_WORK_ITEM` | 결재·업무 문서 1건 | `WORK_ITEM_ID`(PK), `COMP_CD`, `ROLE_TYPE_CD`(`APPROVAL`/`TASK`/`REQUEST`), `BIZ_TYPE_CD`, `SRC_DOC_ID`, `SRC_DOC_NO`, `TITLE`, `CURR_CD`, `DOC_AMT`, `REQ_USER_ID`, `CURR_STEP_NO`, `STAT_CD`, `BATCH_APPR_YN`, `URGENT_YN` |
| `TB_WF_APPR_LINE` | 결재 단계 1행 | `APPR_LINE_ID`(PK), `WORK_ITEM_ID`(FK), `STEP_NO`, `APPROVER_ID`, `STEP_STAT_CD`(`WAITING`/`PENDING`/`APPROVED`/`REJECTED`), `PROC_DT` (`UQ(WORK_ITEM_ID, STEP_NO)`) |
| `TB_WF_APPR_HIST` | 결재·보완 액션 1건 | `APPR_HIST_ID`(PK), `WORK_ITEM_ID`(FK), `STEP_NO`, `ACT_CD`(`SUBMIT`/`APPROVE`/`REJECT`/`SUPPLEMENT`), `ACTOR_ID`, `COMMENT_TXT`, `CREATED_DT` |
| `TB_SYS_IDEMPOTENCY` | 결재 실행 요청 1건 | `IDEMP_ID`(PK), `UQ(COMP_CD, USER_ID, OP_TYPE, IDEMP_KEY)`, 요청 해시, HTTP 상태, 응답 JSON, 만료일시 |
| `TB_AUDIT_LOG` | 감사 이벤트 1건 | `AUDIT_ID`(PK), `COMP_CD`, `REF_ID`(`WORK_ITEM_ID`), `ACTION_CD`, `ACTOR_ID`, `EVENT_DT`, `BEFORE_JSON`, `AFTER_JSON` |

### 4) MyBatis Mapper ID 목록 (`WorkItemMapper`)

| 처리 기능 | Mapper ID | 사용 테이블 | 조회·저장 단위 |
| :--- | :--- | :--- | :--- |
| ① 역할 탭별 건수 요약 | `selectWorkItemSummary` | `TB_WF_WORK_ITEM`, `TB_WF_APPR_LINE` | 법인·로그인 사용자 기준 역할별(`APPROVAL`·`TASK`·`REQUEST`) 미처리 건수 1행 집계 |
| ②, ③ 목록 건수 조회 | `countWorkItems` | `TB_WF_WORK_ITEM`, `TB_WF_APPR_LINE` | 법인·역할 탭·업무유형·요청기간·상태·검색어 조건 일치 전체 건수(`Long`) |
| ②, ③ 목록 페이징 조회 | `selectWorkItems` | `TB_WF_WORK_ITEM`, `TB_WF_APPR_LINE`, `TB_SYS_USER` | 작업함 1건당 1행 (`URGENT_YN DESC, CREATED_DT DESC, WORK_ITEM_ID DESC`, `LIMIT/OFFSET` 페이징) |
| ④ 상세 헤더 조회 | `selectWorkItemDetail` | `TB_WF_WORK_ITEM`, `TB_SYS_USER`, `TB_SYS_CODE` | 선택된 `WORK_ITEM_ID` 단건 마스터 및 기안자·업무유형 메타 정보 1행 |
| ④ 결재선 단계 조회 | `selectApprovalLines` | `TB_WF_APPR_LINE`, `TB_SYS_USER` | `WORK_ITEM_ID` 기준 결재 단계(`STEP_NO ASC`)별 결재자·상태 목록 N행 |
| ④ 결재·보완 이력 조회 | `selectApprovalHistories` | `TB_WF_APPR_HIST`, `TB_SYS_USER` | `WORK_ITEM_ID` 기준 승인·반려·보완 의견 이력(`APPR_HIST_ID ASC`) 목록 N행 |
| 공통 동시성 행 잠금 | `selectWorkItemsForUpdate` | `TB_WF_WORK_ITEM` | 단건·일괄 처리 대상 고유 `WORK_ITEM_ID` 목록을 `ORDER BY WORK_ITEM_ID ASC` 고정 순서로 `FOR UPDATE` 잠금 |
| ⑤, ⑥ 결재단계 상태 갱신 | `updateApprovalLineStatus` | `TB_WF_APPR_LINE` | 단건 결재 단계 1행 (`APPROVED` / `REJECTED` 갱신 및 다음 단계 `WAITING` ➔ `PENDING` 활성화) |
| ⑤, ⑥ 작업함 상태 갱신 | `updateWorkItemStatus` | `TB_WF_WORK_ITEM` | 작업함 마스터 1건 (`CURR_STEP_NO` 및 `STAT_CD` 조건부 갱신, `WHERE STAT_CD = 'PENDING'`) |
| ⑤, ⑥ 의견 이력 저장 | `insertApprovalHistory` | `TB_WF_APPR_HIST` | 승인·반려·보완 의견 이벤트 1건 불변(Append-Only) 삽입 |
| 공통 멱등성 선점 | `reserveIdempotencyKey` | `TB_SYS_IDEMPOTENCY` | 요청 키(`COMP_CD`+`USER_ID`+`OP_TYPE`+`IDEMP_KEY`) 1건 선점 (`INSERT ... ON CONFLICT DO NOTHING`) |
| 공통 멱등성 결과 조회 | `selectIdempotencyResult` | `TB_SYS_IDEMPOTENCY` | 기존 선점 요청의 해시(`REQUEST_HASH`), HTTP 상태 및 응답 JSON 1건 조회 |
| 공통 멱등성 응답 저장 | `saveIdempotencyResult` | `TB_SYS_IDEMPOTENCY` | 처리 완료된 최종 HTTP 상태코드와 직렬화 응답 JSON 1건 갱신 |
| 공통 감사로그 기록 | `insertAuditLog` *(공통 Mapper 연계)* | `TB_AUDIT_LOG` | 결재 상태 변경 전·후 스냅샷(`BEFORE_JSON`, `AFTER_JSON`) 및 처리자 감사 이벤트 1건 기록 |

---

## 4. 버튼 및 이벤트 정의 (Button & Action Specification)

| 번호 | 화면항목 | 컴포넌트ID | 이벤트 | 활성 조건 | 클릭 시 처리 프로세스 |
| :---: | :--- | :--- | :--- | :--- | :--- |
| ① | 역할별 탭 (`결재대기`/`업무처리`/`내 요청현황`) | `tabRoleType` | `onChange` | 로그인 사용자 권한별 허용 탭 상시 활성 | 선택된 `roleType`을 상태에 반영하고 페이지를 `1`로 초기화한 뒤 `GET /work-items` 재호출 |
| ③ | 결재·처리 대상 목록 행 | `grdWorkItems` | `onRowClick` | 목록 데이터 1건 이상 존재 시 활성 | 선택된 `workItemId`로 `GET /work-items/{workItemId}` 호출 후 우측 상세 미리보기(`④`) 갱신 |
| ④ | 【원문열기↗】 | `btnOpenSourceDoc` | `onClick` | 우측 상세 패널(`④`)에 문서 선택 시 활성 | `bizType`에 매핑된 원천 상세 화면(`PM_JNL_0202`, `PM_PAY_0201` 등)을 MDI 새 탭 또는 팝업으로 오픈 |
| ⑤ | 【보완요청】 | `btnSupplement` | `onClick` | `결재대기` 탭 & `status == 'PENDING'` | 의견란(`1~500`자) 필수 검증 ➔ 확인 모달 ➔ UUID `Idempotency-Key` 생성 후 `POST /{workItemId}/supplement` 호출 ➔ 목록·배지 갱신 |
| ⑤ | 【반려】 | `btnReject` | `onClick` | `결재대기` 탭 & `status == 'PENDING'` | 의견란(`1~500`자) 필수 검증 ➔ 반려 확인 모달 ➔ UUID `Idempotency-Key` 생성 후 `POST /{workItemId}/reject` 호출 ➔ 다음 대기 건 자동 포커스 |
| ⑤ | 【승인】 | `btnApprove` | `onClick` | `결재대기` 탭 & `status == 'PENDING'` | 의견 길이(최대 `500`자) 검증 ➔ UUID `Idempotency-Key` 생성 후 `POST /{workItemId}/approve` 호출 ➔ 완료 토스트 및 다음 대기 건 자동 포커스 |
| ⑥ | 【선택 일괄승인】 | `btnBatchApprove` | `onClick` | `결재대기` 탭 & 체크된 항목 `1~50`건 | 일괄승인 가능 건수 요약 확인 팝업 ➔ UUID `Idempotency-Key` 생성 후 `POST /batch-approve` 호출 ➔ 건별 성공·실패 결과 모달 출력 |
| ⑦ | 【↻ 새로고침】 | `btnRefresh` | `onClick` | 상시 활성 | 현재 선택된 역할 탭과 조회 조건을 유지한 채 `/summary`와 `/work-items`를 병렬 재호출 |
| ⑧ | 【❓ 도움말】 | `btnHelp` | `onClick` | 상시 활성 | 화면 목적, 업무 용어 정의, 결재 및 일괄승인 사용방법 가이드 드로어 오픈 |
| ⑨ | 【🔍 조회】 | `btnSearch` | `onClick` / `onEnter` | 필수 필터(법인·요청기간) 유효 시 활성 | `fromDate <= toDate` 검증 후 페이지를 `1`로 초기화하여 `/summary` 및 `/work-items` 병렬 조회 |

---

## 5. 예외 처리 및 보안 정책 기준 (Exception & Security Rules)

| 구분 | 발생 조건 | 화면 및 서버 처리 기준 | 설명 |
| :--- | :--- | :--- | :--- |
| 입력 검증 | `fromDate > toDate` 또는 반려·보완 사유 공백 | 프런트 즉시 차단 및 서버 `400 INVALID_QUERY` / `REASON_REQUIRED` 반환 | 조회기간 역전 및 사유 없는 반려·보완 원천 차단 |
| 셀프 승인 | 기안자(`REQ_USER_ID`)와 현재 결재자(`APPROVER_ID`) 동일 | 서버에서 `403 SELF_APPROVAL_NOT_ALLOWED` 반환 및 버튼 비활성 | K-SOX 내부회계관리제도 직무분리 및 자기결재 금지 준수 |
| 동시 경합 | 동일 문서를 대결자와 원결재자가 동시 승인 요청 | `FOR UPDATE` 행 잠금으로 선행 1건만 `200`, 후행은 `409 ALREADY_PROCESSED` | 중복 승인 및 결재선 단계 꼬임 방지 |
| 기간 마감 | 최종 승인 시 원천 전표 전기일의 회계기간 마감 | 서버 `409 PERIOD_CLOSED` 반환 후 결재·전표 트랜잭션 전체 롤백 | 마감된 월의 원장 수치가 사후 변경되는 회계 사고 차단 |
| 중복 전송 | 네트워크 지연 또는 더블클릭으로 동일 요청 재전송 | `Idempotency-Key` 선점 조회 후 동일 요청이면 기존 `200` 응답 재반환 | 중복 승인 이력 생성 및 원천 콜백 이중 실행 방지 |
| 접근 통제 | 타 법인 문서 또는 비인가 `workItemId` 직접 API 호출 | 서버에서 소유·결재선 권한 검증 실패 시 `404 WORK_ITEM_NOT_FOUND` 반환 | URL 파라미터 변조를 통한 타 부서·타 법인 문서 열람 차단 |

---

## 6. 연계 API 및 데이터베이스 매핑 요약

| 화면항목 | 메서드 | HTTP / API URI | 주요 처리(기능) 내용 | 주요 파라미터    |
| :--- | :---: | :--- | :--- | :--- |
| ① 역할 탭 | `GET` | `/api/workflow/work-items/summary` | 사용자별 결재대기·업무처리·내 요청 진행 건수 집계 | Req: `companyCode`<br>Res: `approvalPendingCount`, `taskPendingCount`, `myRequestInProgressCount` |
| ②, ③ 목록 | `GET` | `/api/workflow/work-items` | 역할 탭·유형·기간·상태·검색어 기준 페이징 목록 조회 | Req: `companyCode`, `roleType`, `fromDate`, `toDate`, `bizType`, `status`, `keyword`, `page`, `size`<br>Res: `items[]`, `page`, `size`, `totalCount` |
| ④ 상세 | `GET` | `/api/workflow/work-items/{workItemId}` | 원천문서 분개·증빙 요약, 결재선 단계 및 의견 이력 조회 | Req: `workItemId` (Path)<br>Res: `docSummary`, `approvalLines[]`, `histories[]` |
| ⑤ 승인 | `POST` | `/api/workflow/work-items/{workItemId}/approve` | 현재 단계 승인, 다음 단계 활성화 또는 최종 완료 콜백 | Header: `Idempotency-Key` / Body: `{ comment }`<br>Res: `workItemId`, `status`, `currentStepNo`, `nextApproverName` |
| ⑤ 반려 | `POST` | `/api/workflow/work-items/{workItemId}/reject` | 결재 반려 확정, 사유 이력 저장 및 원천문서 반려 복귀 | Header: `Idempotency-Key` / Body: `{ reason }`<br>Res: `workItemId`, `status: "REJECTED"`, `processedAt` |
| ⑤ 보완 | `POST` | `/api/workflow/work-items/{workItemId}/supplement` | 보완 요청 상태 전환 및 기안자 재상신 대기 알림 | Header: `Idempotency-Key` / Body: `{ reason }`<br>Res: `workItemId`, `status: "SUPPLEMENT"`, `processedAt` |
| ⑥ 일괄승인 | `POST` | `/api/workflow/work-items/batch-approve` | 다중 선택 건 독립 트랜잭션 일괄 승인 및 결과 집계 | Header: `Idempotency-Key` / Body: `{ workItemIds[], batchComment }`<br>Res: `totalRequested`, `successCount`, `failureCount`, `results[]` |

---

## 7. 서비스 계층 · 트랜잭션 · 보안 구현 규칙

### 7.1 서비스 계산 및 예외 방어 로직 (`WorkItemService`)
1. 단계 전이 계산 로직:
   - 승인 요청 시 `TB_WF_APPR_LINE`의 전체 단계 수(`MAX(STEP_NO)`)와 현재 단계(`CURR_STEP_NO`)를 비교합니다.
   - `CURR_STEP_NO < MAX(STEP_NO)`이면 `CURR_STEP_NO + 1` 행의 `STEP_STAT_CD`를 `WAITING` ➔ `PENDING`으로 갱신하고 작업함 상태는 `PENDING`을 유지합니다.
   - `CURR_STEP_NO == MAX(STEP_NO)`이면 작업함 상태를 `APPROVED`로 확정하고, `BIZ_TYPE_CD`별 도메인 콜백 인터페이스(`WorkflowCallbackHandler`)를 호출하여 원천 전표 전기(`POSTED`) 또는 지급 대기 전환을 실행합니다.
2. 일괄 승인 부분 실패 방어 로직:
   - `batchApproveWorkItems`는 입력받은 `workItemIds`의 중복을 제거하고 최대 `50`건 제한을 검증합니다.
   - 각 건은 `TransactionTemplate`(`PROPAGATION_REQUIRES_NEW`)으로 격리 실행하여, 특정 건이 회계기간 마감(`PERIOD_CLOSED`)이나 일괄승인 불가 유형(`BATCH_APPROVAL_NOT_ALLOWED`)으로 실패해도 나머지 정상 건의 커밋에 영향을 주지 않습니다.

### 7.2 트랜잭션 및 보안 통제
- 단일 트랜잭션 원자성: 단건 승인·반려·보완은 `Idempotency-Key 선점` ➔ `WORK_ITEM_ID 오름차순 FOR UPDATE 잠금` ➔ `결재선·작업함·이력 갱신` ➔ `원천업무 콜백` ➔ `감사로그(TB_AUDIT_LOG) 및 멱등성 응답 저장`을 단일 DB 트랜잭션으로 묶어 중간 실패 시 선점 키까지 전부 롤백합니다.
- K-SOX 보안 및 데이터 격리: 모든 조회·실행 쿼리에 `COMP_CD = #{sessionCompCd}` 조건을 강제 주입하며, 기안자 ID와 승인자 ID가 일치하는 경우 예외(`SELF_APPROVAL_NOT_ALLOWED`)를 발생시킵니다.

---

## 8. 개발 순서

### 1) 프런트 개발 순서 (`Vue 3`)
1. API 클라이언트 및 타입 정의 (`src/api/workflow/workItemApi.js`): 요약·목록·상세 조회 및 승인·반려·보완·일괄승인 Axios 호출 함수와 요청마다 UUID v4 `Idempotency-Key` 헤더 자동 주입 인터셉터를 구현합니다.
2. 레이아웃 및 역할 탭·필터 구현 (`MyApprovalsView.vue`): 상단 역할 탭(`①`) 미처리 건수 배지와 조회 필터 바(`②`), URL 쿼리스트링 상태 동기화를 구현합니다.
3. 좌·우 분할 그리드 및 상세 미리보기 연동 (`③, ④`): 좌측 목록 행 선택 시 우측 상세 패널에 차·대변 분개 요약, 증빙 배지, `ApprovalStepper` 결재선 컴포넌트와 의견 이력을 바인딩합니다.
4. 결재 액션·일괄승인 및 오류 피드백 처리 (`⑤, ⑥`): 반려·보완 사유 필수 유효성 검증, 단건 처리 완료 후 다음 대기 행 자동 포커스 이동, 일괄승인 결과 리포트 모달 및 `409` 충돌 시 자동 목록 갱신 UX를 연결합니다.

### 2) 백엔드 개발 순서 (`Spring Boot + MyBatis`)
1. DTO 및 공통 오류코드 정의 (`com.ifms.workflow.workitem.dto`): 요청·응답 DTO(`camelCase`), Bean Validation 어노테이션, IFMS 공통 오류코드(`ALREADY_PROCESSED`, `SELF_APPROVAL_NOT_ALLOWED` 등)를 등록합니다.
2. MyBatis Mapper XML 구현 (`WorkItemMapper.xml`): 요약 집계, 역할 탭별 동적 페이징 조회, `ORDER BY WORK_ITEM_ID ASC FOR UPDATE` 잠금 쿼리, 결재선·작업함 조건부 상태 갱신 쿼리를 작성합니다.
3. 서비스 및 원천업무 콜백 연동 (`WorkItemServiceImpl`): `Idempotency-Key` 선점·재사용 로직, 다단계 결재 상태 전이, `BIZ_TYPE_CD`별 원천 도메인 콜백(`SLIP`, `PAY_REQ`, `FS_CLOSE`) 및 감사로그 기록을 구현합니다.
4. 컨트롤러 및 통합 UAT 검증 (`WorkItemController`): REST 엔드포인트 매핑 및 권한 검증 어노테이션을 적용하고, 동시 승인 경합·기간 마감 롤백·부분 실패 일괄승인 통합 테스트를 수행합니다.