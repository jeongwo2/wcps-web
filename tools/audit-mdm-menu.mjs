import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { navGroups, routes } from '../static/js/config/menu-routes.js'

const [dataDir, output = fileURLToPath(new URL('../docs/mdm-menu-audit.csv', import.meta.url))] = process.argv.slice(2)
if (!dataDir) throw new Error('Usage: node tools/audit-mdm-menu.mjs <mdm-data-directory> [output.csv]')

const require = createRequire(import.meta.url)
const source = require(resolve(dataDir, 'wcpsSourceData.js'))
const proposal = require(resolve(dataDir, 'wcpsCmnMenuData.js'))
const srs = require(resolve(dataDir, 'mdmSrsData.js'))
const screens = new Map(source.SCREENS.map((screen) => [screen[0], screen]))
const areas = new Map(proposal.AREAS.map((area) => [area[0], area]))
const current = new Map(routes.map((route) => [route.code, route]))
const navTitles = new Map(navGroups.map((group) => [group.code, group.title]))
const duplicates = new Map()
for (const screen of source.SCREENS) {
  if (screen[2] === '-') continue
  duplicates.set(screen[2], [...(duplicates.get(screen[2]) || []), screen[0]])
}
const cells = ['화면코드', '문서포털', '문서영역', '문서표시명', '문서노출', '문서메뉴ID', '문서URL', '현재제목', '현재그룹', '현재표시영역', '현재메뉴ID', '현재URL', '현재권한코드', '현재화면파일', '비교결과', '서버메뉴권한', '실제DB행']
const csv = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`
const rows = proposal.ENTRIES.map((entry) => {
  const [areaCode, code, , label, visibility] = entry
  const area = areas.get(areaCode)
  const screen = screens.get(code)
  const route = current.get(code)
  const issues = []
  if (!screen) issues.push('원본화면 없음')
  if (!route) issues.push('프런트 경로 없음')
  if (route && screen && String(route.id) !== String(screen[2]) && screen[2] !== '-') issues.push('메뉴ID 차이')
  if (screen && duplicates.get(screen[2])?.length > 1) issues.push('문서 메뉴ID 중복')
  if (route && route.permission !== code) issues.push('권한코드 차이')
  if (route && label && route.title !== label) issues.push('표시명 차이')
  if (route && area && route.nav?.group && area[2] !== navTitles.get(route.nav.group)) issues.push('표시영역 차이')
  return [code, area?.[1], area?.[2], label || screen?.[1], visibility, screen?.[2], screen?.[3], route?.title,
    route?.group, route?.nav?.group, route?.id, route?.path, route?.permission, screen?.[10], issues.join('; ') || '정적 정의 일치',
    '실서버 권한 미조회', '실제 DB 미조회']
})
writeFileSync(output, `\uFEFF${[cells, ...rows].map((row) => row.map(csv).join(',')).join('\r\n')}\r\n`)
console.log(`${rows.length} entries written to ${output}`)

const requirementOutput = fileURLToPath(new URL('../docs/mdm-requirements-status.csv', import.meta.url))
const sequence = { F: 0, NF: 0, IF: 0 }
const requirementRows = srs.REQS.map((requirement) => {
  const type = requirement[1]
  const id = `REQ-${type}-${String(++sequence[type]).padStart(3, '0')}`
  return [id, type, requirement[2], requirement[4], requirement[6], requirement[7], '미검증', '', '']
})
writeFileSync(requirementOutput, `\uFEFF${[
  ['요구사항ID', '구분', '업무구분', '화면ID', '요구사항명', '기능명', '상태', '구현근거', '검증근거'],
  ...requirementRows,
].map((row) => row.map(csv).join(',')).join('\r\n')}\r\n`)
console.log(`${requirementRows.length} requirements written to ${requirementOutput}`)
