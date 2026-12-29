# pages — 독립 HTML 진입 문서

> **이 폴더의 화면 HTML(과 `index.html`)은 생성물이다.** 직접 수정하지 말고 `tools/generate-pages.mjs`(템플릿)·`html-header.mjs`(상단 주석)를 고친 뒤 `node tools/generate-pages.mjs` 로 재생성한다. `--check` 는 불일치만 검사한다(vitest `page-generation` 이 검증). `_layout/`·`_partials/` 는 수기 파일이다.

화면 1개 = HTML 1개. HTML 은 **얇은 진입 껍데기**이고 화면 로직은 `static/js/pages/<그룹>/` 에 둔다.

## 구조 규칙
| 항목 | 규칙 |
|---|---|
| 파일 위치 | `pages/<그룹>/<화면>.html` ↔ `static/js/pages/<그룹>/<화면>.js` (파일명 동일) |
| 화면 코드 | `<html data-page-code="XXX_YYY">` — `menu-routes.js`·`page-paths.js`·진입 JS 의 `startPage('XXX_YYY')` 와 동일 |
| 본문 | `#app` 로딩 안내 + `<noscript>` + `<script type="module">` 만 둔다(업무 로직·인라인 스크립트 금지) |
| 제목 | `<title>`·`<h1>`·상단 주석 `주사용 화면` 을 같은 화면명으로 맞춘다 |
| 추가 CSS | 화면 전용 CSS 가 필요할 때만 `common.css` 아래에 link 추가 (`cmn/help`, `oam/stat-use`) |

## 예외
- `dvp/*.html` — 모든 화면이 `static/js/pages/dvp/developer.js` 를 공유하며 경로는 `menu-routes.js` 가 slug 로 생성한다(`page-paths.js` 미등록이 정상).
- `error/*.html` — `data-error-status` 속성 사용. 라우터가 경로로 직접 이동한다.
- `_layout/` — 헤더·사이드바·푸터 공통 조각(`include.js` 가 로드). 독립 화면이 아니다.
- `amm/_partials/` — 화면 모듈이 prepare 단계에서 로드하는 정적 양식 조각.

## 새 화면 추가 순서
1. `menu-routes.js` 에 화면 코드·`htmlPath`·`load` 를 등록한다(메뉴·권한 원본).
2. `node tools/generate-pages.mjs` — 없는 HTML 과 진입 JS(`startPage('코드')`)를 생성한다.
3. 화면 로직은 `static/js/pages/<그룹>/<화면>-screen.js` 에 작성한다.
4. `page-paths.js` 에 같은 코드·경로를 등록한다.
