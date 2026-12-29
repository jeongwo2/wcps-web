# 새 화면 만들기 (표준 템플릿)

검색·목록·등록·수정·삭제·CSV 화면은 템플릿을 복사해 만듭니다.

## 이 템플릿이 맞는 화면

| 맞음 | 맞지 않음 (기존 유사 화면을 참고) |
|---|---|
| 기준정보처럼 한 표를 관리하는 화면 | 100건을 넘어 서버 페이징이 필요한 화면 |
| 입력 항목이 글자·숫자·날짜·선택인 화면 | 트리, 2단(좌우) 화면, 파일 업로드, 승인 흐름 |

## 예시 이름

`csm` 그룹에 `용어 관리` 화면(`CSM_TERM_MGT`)을 만든다고 가정합니다.

## 1. 파일 복사 (PowerShell, `wcps-web` 폴더에서)

```powershell
Copy-Item static/js/pages/_template/sample-screen.js  static/js/pages/csm/term-mgt-screen.js
New-Item -ItemType Directory -Force static/js/features/content, tests/unit/features/content
Copy-Item static/js/features/_template/sample-service.js  static/js/features/content/term-mgt-service.js
Copy-Item tests/unit/features/_template/sample-service.test.js  tests/unit/features/content/term-mgt-service.test.js
Copy-Item pages/csm/banner-mgt.html  pages/csm/term-mgt.html
Copy-Item static/js/pages/csm/banner-mgt.js  static/js/pages/csm/term-mgt.js
```

대상 파일이 이미 있으면 덮어쓰므로, 먼저 같은 이름이 없는지 확인합니다.

## 2. 복사한 파일 고치기

| 파일 | 고칠 것 |
|---|---|
| `term-mgt-screen.js` | `[교체]` 표시한 곳 전부, `createSampleService` 의 이름과 import 경로, 상단 주석 |
| `term-mgt-service.js` | 함수 이름, `path`, `queryOf`·`rowOf`·`bodyOf`, 상단 주석 |
| `term-mgt-service.test.js` | import 경로, 함수 이름, API 경로, 필드명 |
| `term-mgt.js` | `startPage('CSM_TERM_MGT')` |
| `term-mgt.html` | `data-page-code`, `<title>`, `<h1>`, 상단 주석, `<script src>` 의 `term-mgt.js` |

## 3. 메뉴 등록

`static/js/config/menu-routes.js` 의 `routes` 에서 같은 그룹 화면 옆에 추가합니다.
`id` 는 다른 화면과 겹치지 않아야 합니다.

```js
Object.freeze({
  code: 'CSM_TERM_MGT', id: 105099000, title: '용어 관리', group: 'CSM',
  path: '/admin/csm/term-mgt', permission: 'CSM_TERM_MGT', requiresAuth: true,
  section: 'CSM_SCREENS', load: () => import('../pages/csm/term-mgt-screen.js'),
}),
```

`static/js/config/page-paths.js` 에 추가합니다.

```js
"CSM_TERM_MGT": "/pages/csm/term-mgt.html",
```

**서버 쪽 작업이 따로 필요합니다.** 화면 메뉴·권한 데이터 등록과 API(`wcps-api`)를 만들어야 실제 환경에서 동작합니다.
권한 검사는 서버에서 해야 합니다.

## 4. 확인

```powershell
node tools/generate-screen-map.mjs   # 화면 파일 안내 갱신
npm test
npx eslint .
```

화면은 `pages/csm/term-mgt.html` 을 열어 검색 → 등록 → 수정 → 삭제 → CSV 순서로 확인합니다.

> **주의:** `node tools/generate-pages.mjs` 는 지금 실행하지 마세요. 손으로 고친 기존 HTML 40여 개까지 다시 씁니다.
> 그래서 위 1번에서 HTML 과 진입 JS 를 직접 복사합니다.
