/**
 * @fileName generate-screen-map.mjs
 * @description 메뉴 정의에서 "화면명 → HTML·화면 JS" 안내표(docs/screen-map.md)를 만든다.
 * @history 2026.12.27 신규 작성
 *
 * 사용: node tools/generate-screen-map.mjs   (메뉴를 추가·변경한 뒤 다시 실행)
 */
import fs from 'node:fs'
import { routes } from '../static/js/config/menu-routes.js'

const root = new URL('../', import.meta.url)
const exists = (file) => fs.existsSync(new URL(file, root))
const cell = (value) => String(value ?? '').replaceAll('|', '\\|')

/** 화면 JS 를 찾는다: 이름 규칙(<화면>-screen.js)이 우선이고, 없으면 메뉴의 load() 가 가리키는 파일. */
function screenFile(route) {
  const byName = `static/js${route.htmlPath?.replace(/\.html$/, '-screen.js') ?? ''}`
  if (exists(byName)) return byName
  const loaded = /import\(\s*['"]\.\.\/([^'"]+)['"]/.exec(String(route.load))?.[1]
  return loaded ? `static/js/${loaded}` : ''
}

const groups = Map.groupBy(routes.filter((route) => route.htmlPath?.startsWith('/pages/')), (route) => route.htmlPath.split('/')[2])
const sections = [...groups].sort(([a], [b]) => a.localeCompare(b)).map(([group, list]) => [
  `## ${group}`,
  '',
  '| 화면명 | 화면 코드 | HTML | 화면 JS (업무 화면 수정 위치) |',
  '|---|---|---|---|',
  ...list.map((route) => {
    const screen = screenFile(route)
    return `| ${cell(route.title)} | \`${route.code}\` | \`${route.htmlPath.slice(1)}\` | ${screen ? `\`${screen}\`` : '확인 필요'} |`
  }),
  '',
].join('\n'))

const header = `# 화면 파일 안내

> 자동 생성 문서입니다. 직접 고치지 말고 \`node tools/generate-screen-map.mjs\` 를 다시 실행하세요.

**찾는 방법**: 화면에 보이는 이름이나 주소(\`pages/...\`)를 이 문서에서 검색(Ctrl+F)합니다.

- 화면 모양·버튼 동작: 표의 **화면 JS**
- 데이터 조회·저장·업무 규칙: 화면 JS 상단의 \`features/...\` import
- 여러 화면이 쓰는 부품: [static/js/README.md](../static/js/README.md)

`
fs.writeFileSync(new URL('docs/screen-map.md', root), header + sections.join('\n'))
console.log(`docs/screen-map.md: ${[...groups.values()].flat().length} screens`)
