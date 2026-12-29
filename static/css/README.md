# WCPS 정적 CSS 구조

진입점은 `common.css` 하나이며, 모든 HTML 은 이 파일만 `<link>` 한다(예외: `pages/stat-use.html` 이 `pages/stat-use.css` 를 추가 로드).
`common.css` 의 `@import` 순서가 곧 **캐스케이드(적용) 순서**이므로 순서를 바꾸지 않는다.

| 위치 | 역할 | 비고 |
|---|---|---|
| `base/variables.css` | 디자인 토큰(색·간격·모서리 등) | 새 색은 여기에 토큰으로 추가, 직접 `#hex` 지양 |
| `base/reset.css`, `typography.css` | 초기화·기본 글꼴 | |
| `base/layout.css` | 앱 셸(헤더·사이드바) + 로그인·대시보드 | 업무 전용 규칙 포함 |
| `components/common.css` | 버튼·폼·패널·표·모달·트리 + 조직·사용자그룹 등 업무 변형 | 범용/업무가 한 파일에서 얽혀 있음 |
| `components/form.css`, `data-grid.css`, `application.css`, `vendor-override.css` | 보조 컴포넌트, 외부 라이브러리 덧씌움 | `data-grid.css` = 목록 툴바 + 페이지네이션 |
| `pages/portal-1 ~ 6-*.css` | 업무 화면 CSS(구 `portal.css` 를 순서 유지한 채 6개로 통합) | 각 파일 안 `[섹션]` 순서도 적용 순서 |
| `pages/admin-screens.css`, `noti-mgt` 등 | 관리 화면 전용 | |

## 규칙
- 같은 선택자를 뒤에서 다시 선언해 덮어쓰지 말고 **원래 규칙을 고친다**(중복 선언은 이미 정리됨).
- 색은 `var(--color-*)` 토큰 사용. 새 화면 규칙을 `portal-*.css` 에 계속 쌓지 말고 화면 전용 파일 또는 `components/` 에 둔다.
- 변경 후 확인: `npm run lint`, `npm run test`, `npm run test:e2e`.

## 알려진 한계
- `components/common.css`·`base/layout.css` 의 범용/업무 분리는 선언 순서 의존 때문에 자동 분리가 불가능했다(분리 시 화면 변동). 다른 프로젝트 재사용용 표준 컴포넌트는 새로 작성해야 한다.
- `!important` 약 417개가 덧씌우기 구조를 떠받치고 있어 일괄 제거 불가.

## CSS 코딩 지침 (2026-12-24 확정)
- 복사 후 바로 테스트 가능한 완전한 문법으로 작성한다. 구형 브라우저 대안이 필요하면 주석 또는 별도 블록으로 병기한다.
- 확정할 수 없는 기존 클래스명·수치는 지어내지 않고 `[확인 필요]` 로 표시한다.

| 항목 | 기준 | 현재 구현 위치 |
|---|---|---|
| 조회조건 행 | 필드 그룹 가로 1행, 세로 중앙 정렬, 한 행 최대 4필드(넘치면 다음 행) | `components/common.css` `.search-box`, `[class*="-search-form"]` (grid 4열) |
| 간격 | 레이블↔컨트롤 8px, 필드 간 20px(column-gap), 행 간 10px(row-gap) | 같은 규칙 / 토큰 `--label-control-gap`, `--field-gap` |
| 레이블 | `white-space: nowrap`, 폭 72~80px 고정(시작 X 좌표 일치), `<label for>` 연결 | `--search-label-width` (기본 80px) |
| 컨트롤 | 높이 32px(`--control-height`), 너비 셀렉트·달력 160 / 코드·명 200 / 검색어 250px | `--select-width`, `--code-input-width`, `--search-input-width` |
| 탭 | `role="tablist"` > `<button type="button" role="tab" aria-selected>`, 연결 패널 `role="tabpanel"`, `white-space: nowrap; flex-shrink: 0` | `[role="tablist"]` 표준 / `static/js/components/ui/tabs.js` |
| 탭 활성 표시 | 하단 인디케이터는 선택된 탭만, 비활성은 글자색만 낮춤 | `[role="tab"][aria-selected="true"]` (두께 토큰 `--tab-indicator-width: 2px`) |
| 조회·초기화 버튼 | 조회 패널 마지막 행 우측 끝, 버튼 간 10px, 초기화=보조(type=button), 조회=주요(submit), 로딩 중 disabled 또는 `aria-busy` | `.search-actions` (`aria-busy` 는 `tabs.js` 외 조회 버튼에는 `[확인 필요]`) |
