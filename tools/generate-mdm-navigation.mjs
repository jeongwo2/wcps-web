import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const [dataDir] = process.argv.slice(2)
if (!dataDir) throw new Error('Usage: node tools/generate-mdm-navigation.mjs <mdm-data-directory>')

const require = createRequire(import.meta.url)
const proposal = require(resolve(dataDir, 'wcpsCmnMenuData.js'))
const areas = proposal.AREAS.map(([code, portal, title]) => [code, portal, title])
const entries = proposal.ENTRIES.map(([area, code, , title, visibility]) => [area, code, title, visibility])
const output = fileURLToPath(new URL('../static/js/config/mdm-navigation.js', import.meta.url))
writeFileSync(output, [
  '// Generated from wcpsCmnMenuData.js. Display metadata only; menu, program and permission IDs stay in their existing contracts.',
  `export const mdmAreas = ${JSON.stringify(areas, null, 2)}`,
  `export const mdmEntries = ${JSON.stringify(entries, null, 2)}`,
  '',
].join('\n'))
console.log(`${entries.length} display entries written to ${output}`)
