# static/js — 프런트엔드 모듈 구조

의존 방향은 **위 → 아래 한 방향**이다. 아래 계층이 위 계층을 import 하지 않는다.

```
pages        화면 진입점·DOM 제어 (화면 1개 = <화면>.js + <화면>-screen.js)
  ↓
features     업무 규칙·API 호출 (도메인별, DOM 조작 금지)
components   재사용 UI 부품·벤더 래퍼
  ↓
core         부팅·라우터·세션·API 클라이언트·레이아웃
common       순수 유틸(날짜·포맷·검증·DOM 생성)
config       상수·환경·메뉴/경로 정의
```

## 파일 찾기 (처음 보는 사람용)

1. 화면을 고치려면 [docs/screen-map.md](../../docs/screen-map.md)에서 화면명을 검색한다.
2. 부품이 필요하면 아래 `components/` 표에서 폴더를 고른다.

| 폴더 | 언제 보는가 | 주요 파일 |
|---|---|---|
| `components/kit/` | 화면 전체 틀(검색+목록+팝업) | `screen-kit`, `admin-kit`, `log-screen-kit`, `matrix-kit` |
| `components/form/` | 입력칸·버튼·날짜·선택 | `button`, `form-field`, `select-box`, `date-picker`, `search-actions` |
| `components/list/` | 표·목록 도구 | `data-table`, `simple-table`, `list-toolbar` |
| `components/ui/` | 팝업·알림·탭·패널 | `modal`, `alert-dialog`, `tabs`, `panel` |
| `components/widgets/` | 달력·차트·PDF·다운로드 | `download`, `chart-viewer`, `calendar-board` |
| `components/lib/` | 외부 라이브러리 연결(보통 수정하지 않음) | `jquery`, `vendor-loader` |

## 반복 코드 대신 쓰는 함수

| 하려는 일 | 함수 | 위치 |
|---|---|---|
| 요청 → 성공 확인 → 데이터 받기 | `createApiCall(request, '실패 문구', { signal })` | `common/api-response.js` |
| 화면 버튼 만들기 | `const btn = createButtonFactory(signal)` | `components/form/button.js` |
| 목록 CSV 내려받기 | `downloadCsv(머리글, 행, 파일명)` | `components/widgets/download.js` |

## 폴더별 역할
| 폴더 | 넣는 것 | 넣지 않는 것 |
|---|---|---|
| `pages/<그룹>/` | `<화면>.js`(생성된 진입점, `startPage`), `<화면>-screen.js`(DOM·이벤트), 화면 전용 팝업·폼 | API 호출·업무 규칙(→ features) |
| `features/<도메인>/` | `*-service.js`(업무 규칙), `*-api.js`(HTTP 호출), `*-store.js`(상태) | `document`·`window` 직접 조작 |
| `components/` | 표·모달·탭·달력 등 화면 공통 부품 | 특정 업무 지식 |
| `core/` | `page-start`·`router`·`auth`·`store`·`api-client`·`layout` | 화면별 로직 |
| `common/` | 업무와 무관한 순수 함수 | 네트워크·전역 상태 |
| `config/` | `menu-routes.js`(메뉴·권한 원본), `page-paths.js`, `constants.js`, `env.js` | 매직 값 중복 정의 |

## features 도메인 (2026-11-23 정리: pages 의 service/api 17개 이동)
| 도메인 | 내용 |
|---|---|
| `permissions` | 권한그룹·사용자그룹·역할·메뉴 트리·권한 매핑 (`auth-grp-*`, `usr-grp-api`, `map-usr-service`, `menu-tree-api`) |
| `organization` | 조직·겸직 (`concurrent-service` 포함) |
| `community` | 게시판·FAQ·문의 (`faq-service`, `help-service`) |
| `content` | 배너·FAQ/Q&A 관리 (`banner-mgt-service`, `faq-qna-service`) |
| `portal` | 포털·대시보드 API (`dashboard-api`) |
| `operations` | 운영 현황·사용 통계 (`ops-status-service`, `stat-use-service`) |
| `auth` | 로그인 API (`login-api`) |
| `my-page` | 내 이력 (`history-service`) |
| `systems` | 시스템·서비스 신청 (`svc-req-service`) |
| `developer` | 개발자 포털 카탈로그·명세 (`developer-service`) |
| 그 외 | `admin`·`attendance`·`calendar`·`common-codes`·`employees`·`integration`·`leave`·`participation`·`positions`·`users` |

## 새 화면 추가

**목록·등록·수정·삭제 화면은 [표준 템플릿 가이드](../../docs/new-screen-guide.md)를 따라 `_template/` 을 복사한다.** 그 밖의 화면은 아래 순서를 따른다.
1. `config/menu-routes.js` 에 코드·경로·`load` 등록 → `node tools/generate-pages.mjs` 로 HTML·진입 JS 생성.
2. 업무 규칙·API 는 `features/<도메인>/` 에, DOM 은 `pages/<그룹>/<화면>-screen.js` 에 작성.
3. 단위 테스트는 소스와 같은 경로를 따른다(`tests/unit/features/<도메인>/`).

## 알려진 정리 후보 (미처리 — 삭제·분할은 승인 후)
- 2천 줄 안팎 거대 파일: `pages/uom/usr-grp-screen.js`, `config/menu-routes.js`, `pages/amm/menu-tree-screen.js`, `features/portal/portal-service.js`
- import 참조가 없는 모듈(테스트·문서 참조 여부 확인 후 판단): `components/{form/auto-complete,list/drag-sorter,widgets/slider,widgets/text-highlighter}.js`, `pages/apr/approval-navigation.js` 등
- 호환용 재수출 파일: `pages/oam/if-mgt-service.js` (실구현은 `features/integration/interface-service.js`)
