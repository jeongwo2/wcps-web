/**
 * 독립 HTML의 단일 템플릿. 실행 위치에 관계없이 같은 문서를 생성한다.
 * 사용: node tools/generate-pages.mjs [--check]
 * 기존 업무 JS와 pages/_layout·_partials는 수정하지 않는다.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { routes } from '../static/js/config/menu-routes.js'
import { pageHeader } from './html-header.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const escape = (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')
// 공통 CSS 외에 기존 문서가 직접 로드하던 화면 전용 스타일을 보존한다.
const pageStyles = { '/pages/cmn/help.html': ['help.css'], '/pages/oam/stat-use.html': ['stat-use.css'] }
// 생성 HTML 본문에 넣는 유지보수 안내 주석. 문구를 바꾸면 pages 전체가 재생성 대상이 된다.
const PAGE_CODE_NOTE = '    <!-- [주의] data-page-code 는 menu-routes.js·page-paths.js 의 화면 코드와 같아야 한다(메뉴·권한 매칭 키). 진입 모듈의 startPage() 인자와도 일치해야 한다. -->'
const APP_NOTE = '    <!-- 초기 로딩 안내: JS 실행 전·실패 시 보이는 최소 화면(접근성 aria-busy). 정상 시 startPage 가 #app 을 공통 레이아웃+화면으로 교체한다. -->'
const SCRIPT_NOTE = '    <!-- 진입 모듈: 공통 초기화(startPage)를 호출한다. 화면 로직은 static/js/pages/<그룹>/ 에 두고 이 HTML 에는 넣지 않는다. -->'
/** 메뉴와 오류 문서에서 생성 대상과 진입점을 구성하며 파일은 변경하지 않는다. */
export function pageArtifacts() {
  const entries = routes.map((route) => ({ ...route, html: route.htmlPath }))
  for (const status of [403, 404, 500]) entries.push({ code: `ERROR_${status}`, title: { 403: '접근 권한이 없습니다', 404: '페이지를 찾을 수 없습니다', 500: '요청을 처리하지 못했습니다' }[status], html: `/pages/error/${status}.html`, status })
  return entries.map((entry) => {
    // 개발자 문서는 data-page-code를 읽는 기존 진입점을 공유한다.
    const entryPath = entry.group === 'DVP' ? 'dvp/developer.js' : entry.html === '/' ? 'das/home.js' : entry.html.slice('/pages/'.length).replace(/\.html$/, '.js')
    const script = path.join(root, 'static/js/pages', entryPath)
    let common = path.relative(path.dirname(script), path.join(root, 'static/js/core/common.js')).replaceAll('\\', '/')
    if (!common.startsWith('.')) common = './' + common
    const scriptSource = `/** ${entry.code}: 독립 HTML 문서의 공통 초기화 진입점. */\nimport { startPage } from '${common}'\nvoid startPage('${entry.code}')\n`
    const target = path.join(root, entry.html === '/' ? 'index.html' : entry.html.slice(1))
    let assets = path.relative(path.dirname(target), path.join(root, 'static')).replaceAll('\\', '/'); if (!assets.startsWith('.')) assets = './' + assets
    const html = `<!doctype html>
${pageHeader(entry, entry)}
<html lang="ko" data-page-code="${escape(entry.code)}"${entry.status ? ` data-error-status="${entry.status}"` : ''}>
${PAGE_CODE_NOTE}
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="icon" type="image/svg+xml" href="${assets}/images/logo/favicon.svg" />
    <link rel="stylesheet" href="${assets}/css/common.css" />${(pageStyles[entry.html] || []).map((name) => `\n    <link rel="stylesheet" href="${assets}/css/pages/${name}" />`).join('')}
    <title>${escape(entry.title)} | 웹 공통 플랫폼</title>
  </head>
  <body>
${APP_NOTE}
    <div id="app"><main aria-busy="true"><h1>${escape(entry.title)}</h1><p>화면을 준비하고 있습니다.</p></main></div>
    <noscript>이 화면을 이용하려면 JavaScript를 활성화해 주세요.</noscript>
${SCRIPT_NOTE}
    <script type="module" src="${assets}/js/pages/${entryPath}"></script>
  </body>
</html>
`
    return { target, script, scriptSource, html, sharedEntry: entry.group === 'DVP' }
  })
}

/** 줄바꿈 차이는 무시하고 변경된 문서만 쓴다. check는 파일을 수정하지 않는다. */
export function generatePages({ check = false } = {}) {
  const artifacts = pageArtifacts()
  const differences = []
  // 공유 진입점 누락은 쓰기 전에 발견해 불완전한 결과를 만들지 않는다.
  for (const item of artifacts) {
    if (!check && item.sharedEntry && !fs.existsSync(item.script)) throw new Error('공유 개발자 진입점이 없습니다.')
  }
  for (const { target, script, scriptSource, html } of artifacts) {
    const current = fs.existsSync(target) ? fs.readFileSync(target, 'utf8').replaceAll('\r\n', '\n') : null
    if (current !== html) {
      differences.push(path.relative(root, target))
      if (!check) {
        fs.mkdirSync(path.dirname(target), { recursive: true })
        fs.writeFileSync(target, html)
      }
    }
    // 기존 업무 초기화 처리를 보호하고 누락된 표준 진입점만 생성한다.
    if (!fs.existsSync(script)) {
      differences.push(path.relative(root, script))
      if (!check) {
        fs.mkdirSync(path.dirname(script), { recursive: true })
        fs.writeFileSync(script, scriptSource)
      }
    }
  }
  return { count: artifacts.length, differences }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check')
  const result = generatePages({ check })
  console.log(`${check ? 'Checked' : 'Generated'} ${result.count} HTML documents; ${result.differences.length} differences.`)
  if (check && result.differences.length) {
    console.log(result.differences.join('\n'))
    process.exitCode = 1
  }
}

/*
 * 코드 리뷰: 메뉴·공통 템플릿 → HTML. 기존 JS는 보존하며 변경된 HTML만 갱신한다.
 * 핵심 개념: import.meta.url은 도구 파일 위치를, --check 종료 코드 1은 문서 불일치를 뜻한다.
 */
