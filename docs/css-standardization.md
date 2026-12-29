# CSS 표준화·감축 설계 (WCPS `static/css`)

작성일 2026-12-24 · 대상: 104개 화면, 무빌드 Vanilla JS(정적 서빙), `common.css` 단일 `<link>` (`stat-use.html` 만 추가 link).
브라우저: `:has()` 사용 중이므로 IE 미지원(전제), 폐쇄망 반입 `[확인 필요]`. 외부 CSS 는 `static/vendor/` 번들(jquery-ui, datatables, sweetalert2).

## 1. 목표 트리와 책임 매핑

### 현재(2026-12-24 적용 완료) → 목표
| 현재 파일 | 현재 줄 수 | 처리 | 목표 위치 |
|---|---|---|---|
| `common.css` | import 만 | **유지(규칙 0 유지)** | 진입점 |
| `base/variables.css` | 52 | 유지 | 이식 시 1순위 수정(토큰) |
| `base/reset.css`, `typography.css` | 40 / 74 | 유지 | 동일 |
| `base/layout.css` | 1,414 | 유지, **로그인·대시보드 규칙은 `pages/` 로 이전 예정** | `base/layout.css`(프레임만) |
| `components/common.css` | 5,342 | **분해 대상 1순위**(범용 버튼·폼·패널·모달 + WCPS 업무 규칙이 얽힘) | `controls`·`form`·`data-grid`·`feedback` 로 분해 |
| `components/application.css` | 306 | `components/form.css` 로 통합 예정 | 〃 |
| `components/form.css`(구 form+table) | ~20 | 유지 | `components/form.css` |
| `components/data-grid.css`(구 list-toolbar+pagination) | 90 | **적용 완료** | `components/data-grid.css` |
| `components/vendor-override.css` | 95 | 유지·격리 | 외부 라이브러리 보정 전용 |
| `pages/_legacy-bridge.css`(구 `portal-1~6`) | ~12,000 | **적용 완료(과도기, 완료 시 삭제)** | 삭제 대상 |
| `pages/admin-screens.css`, `concurrent`, `noti-mgt`, `brd-mgt`, `batch-mgt`, `msg-tpl`, `stat-use` | 4,600 | 화면 전환 후 `_legacy-bridge` 로 합치고 삭제 | 삭제 대상 |
| (신규 예정) `pages/overrides.css` | 0 | 화면 코드 예외 전용 | `[data-page="…"]` 5줄 이하 |

### 어디를 고칠까? (초보자 가이드)
| 바꾸려는 것 | 수정 위치 |
|---|---|
| 색·글꼴·간격·높이·너비·탭 두께 | `base/variables.css` 토큰 **만** |
| 버튼·입력·툴바 모양 | `components/common.css` 의 `.button*`, `input/select` (분해 후 `controls.css`) |
| 조회폼 한 줄 배치, 레이블 폭 | `.search-box` 표준 (분해 후 `form.css`) |
| 표·목록·페이지네이션 | `components/data-grid.css` |
| 모달·알림·상태 | `components/common.css` `.modal*`, `.feedback*` (분해 후 `feedback.css`) |
| DataTables·jQuery UI·SweetAlert 모양 | `components/vendor-override.css` **만** |
| 특정 화면 미세조정 | `pages/overrides.css` 에 `[data-page="코드"]` 블록(5줄 이하). 넘으면 `components/` 승격 |
| 조회·초기화 버튼 동작(type·busy) | `static/js/components/form/search-actions.js`(CSS 아님) |

## 2. 중복 제거·통합 기준
1. **같은 선택자·같은 속성 재선언** → 뒤 선언만 남긴다(자동 도구로 1,300개 제거 완료).
2. **같은 선택자 반복(stylelint `no-duplicate-selectors`)** → 하나로 합친다. 사이 규칙이 같은 **특이도·같은 속성**을 건드리면 순서가 의미를 가지므로 자동 병합 금지(65건 남음, 수작업).
3. **`application` vs `common`**: `common` = 모든 화면이 쓰는 컴포넌트, `application` = 시스템관리 한 화면 전용 → 화면 전용은 `pages/overrides.css` 또는 `components/form.css` 로 흡수.
4. **`pages/` → `components/` 승격 기준(2개 이상 충족)**: ①서로 다른 3개 화면 이상 사용 ②업무 용어 없는 클래스(`.xxx-page`, `.library-*` 제외) ③값이 토큰으로 표현 가능. 불충족은 `overrides.css` 로 두고 5줄 초과 시 재검토.
5. **하지 않는 것**: 업무 규칙(상태 색 의미 등)을 억지로 공통화, 클래스명 일괄 개명, `!important` 일괄 제거(417개가 덧씌우기를 떠받치고 있어 화면 전체가 깨짐을 실험으로 확인).

## 3. 초보 개발자용 코딩 규칙
```css
/* 왜: 조회폼 레이블 폭을 토큰으로 두면 다른 프로젝트 이식 시 이 한 줄만 바꾼다. */
.search-box { --search-label-width: 80px; }

/* 화면 예외(5줄 이하) - 새 .css 파일 만들지 말고 pages/overrides.css 에만 */
[data-page="CIM_CODE"] .search-box { --search-label-width: 96px; } /* 왜: 코드그룹명이 길어 한 줄 유지 */
```
- 색·간격·높이는 `var(--…)` 토큰만. 직접 `#hex`/`px` 신규 추가 금지(기존 토큰: `--color-*`, `--space-*`, `--control-height:32px`, `--field-gap:20px`, `--label-control-gap:8px`, `--tab-indicator-width:2px`).
- **조회폼**: 필드 간 가로 20px·행 간 10px·레이블↔컨트롤 8px·한 행 최대 4필드, 레이블 `white-space: nowrap`.
- **탭**: `role="tablist"` > `<button type="button" role="tab" aria-selected>`, 인디케이터는 선택된 탭만 2px 브랜드색.
- **조회·초기화 버튼**: `.search-actions` 안에 두면 `search-actions.js` 가 type·위계·aria-busy 를 자동 적용.
- 새 `!important` 금지. 화면별 새 `.css` 파일 금지. 주석은 "무엇"이 아니라 **왜**.

## 4. 단계별 마이그레이션
| 단계 | 내용 | 상태 |
|---|---|---|
| 0 | 백업(`_local_backups`)·전체 화면 계산 스타일 비교 도구 확보 | 완료 |
| 1 | 인벤토리·중복 추출, 죽은 선언 1,300개·빈 규칙 제거, `portal.css` 분할→통합 | 완료 |
| 2 | 공통 병합: 소형 파일 통합, `_legacy-bridge` 격리, `data-grid` 개명, 토큰(탭 2px·색) 도입, 조회 버튼 공통 모듈 | 완료 |
| 3 | `components/common.css` 분해(`controls/form/data-grid/feedback`) — **수작업**. 범용·업무 규칙이 같은 속성을 덮어쓰는 구조라 자동 분리 시 화면 변동(실험 확인) | 미착수 |
| 4 | 화면별 전환: HTML 클래스를 표준 클래스(별칭 허용)로, 해당 `_legacy-bridge` 구간 삭제, 화면 1개씩 비교 | 미착수 |
| 5 | `pages/*.css` 잔여·`_legacy-bridge` 삭제, `@layer` 도입 검토 | 미착수 |

화면 1개 전환마다: ①`npm run lint` ②`npm run test:e2e` ③전체 화면 계산 스타일 비교 ④백업 폴더 보관.
무중단 원칙: 구 클래스명은 별칭(`.old, .new { … }`)으로 병행 후 마지막에 삭제.

## 5. 확인 필요 항목
- **`@layer` 도입**: Chromium 99+/Safari 15.4+/Firefox 97+ 필요. 사내 브라우저 정책 `[확인 필요]`. 불가 시 현행처럼 import 순서 + 특이도로 유지(대안).
- **`stat-use.css` 이중 로드**: `pages/oam/stat-use.html` 이 직접 `<link>` 도 걸어 캐스케이드 위치가 달라짐 → 의도 확인 후 한쪽 제거 `[확인 필요]`.
- **캐시 무효화**: CSS 파일명·구조 변경 시 CDN/브라우저 캐시, `common.css` 쿼리스트링 버전 관리 여부 `[확인 필요]`. 폐쇄망 Nginx `expires` 설정 점검.
- **Shadow DOM·전역 충돌**: `[class*="-search-form"]` 같은 속성 선택자가 외부 위젯 클래스와 충돌할 수 있음(DataTables·SunEditor). 현재 증상 없음, 확인 필요.
- **미사용 CSS**: 클래스가 JS 로 동적 생성(`element()`)되어 HTML grep 만으로 미사용 판정 불가 → 런타임 커버리지(Playwright `page.coverage`) 측정 후 삭제 `[확인 필요]`.
- **`tools/migration/source-map.json`**: 옛 `portal.css`·`cal-mgt.css` 등 경로 참조, 도구 사용 시 갱신 필요.
- **지원 브라우저의 `:has()`**: 현재 다수 규칙이 `body:has(...)` 의존(IE 미지원 전제).

## 영역 배경색 표준 (UI 표준 v1.4, 2026-12-28)

| 영역 | 색 | 토큰 (`static/css/base/variables.css`) | 새 화면에서 쓰는 방법 |
|---|---|---|---|
| 조회영역 | `#EEF4FC` | `--color-search-bg` | 감싸는 `section`/`form`에 `.search-box` |
| 입력 폼 영역 | `#F1F5F9` | `--color-form-bg` | 감싸는 요소에 `.form-area` |
| 페이지 배경 | `#F4F6F9` | `--color-background` | 자동 적용 |

- 색 값을 화면 CSS에 직접 쓰지 않고 토큰을 사용합니다.
- 목록 패널 안의 검색칸(도구줄)은 조회영역으로 보지 않습니다.


## 조회영역 배치 표준 (UI 표준 v1.4, 2026-12-28)

| 항목 (1440px 기준) | 표준 |
|---|---|
| 레이블과 입력/콤보 | **반드시 같은 행** (모든 화면 너비) |
| 레이블 폭 | 80px (긴 레이블은 80px 안에서 줄바꿈) |
| 레이블 칸 → 입력/콤보 | 8px |
| 열 사이 간격 | 20px (4열) |

- 새 화면은 `.search-box` 안에 `*-search-grid` 폼과 `wrappedFormField`를 쓰면 자동으로 적용됩니다.
- 화면 전용 CSS에서 레이블 폭·열 구성을 덮어쓰지 않습니다.
- 자동 검사: `tests/e2e/search-form-standard.spec.js` (새 조회 화면은 `PAGES`에 추가).
