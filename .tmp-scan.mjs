import { chromium } from '@playwright/test'
import fs from 'node:fs'
const files = fs.readdirSync('pages', { recursive: true }).map(String).filter((f) => f.endsWith('.html') && !/_template|_partials/.test(f)).map((f) => f.replaceAll('\\', '/'))
const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1440, height: 900 } })
for (const file of files) {
  await page.goto(`http://127.0.0.1:5183/wcps/pages/${file}`); await page.waitForTimeout(700)
  const bad = await page.evaluate(() => {
    const areas = [...document.querySelectorAll('main .search-box, main [class*="-search-panel"], main [class*="-search-box"], main form[class*="search"], main [class*="search-grid"], main [class*="-filter-form"], main [class*="filters"]')]
    const controls = new Set(areas.flatMap((a) => [...a.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=hidden]), select')]))
    return [...controls].filter((c) => c.offsetParent && !c.closest('table, dialog, [class*=pagination]')).flatMap((c) => {
      const label = c.labels?.[0]
      if (!label) return []
      const text = label.querySelector('.form-field-label') || (label.contains(c) ? null : label)
      if (!text || !text.offsetParent || text.getBoundingClientRect().width < 2) return []
      const a = text.getBoundingClientRect(); const r = c.getBoundingClientRect()
      const same = a.top < r.bottom && r.top < a.bottom
      const gap = Math.round(r.left - a.right)
      const area = c.closest('form, section, div[class]')?.className
      if (!same) return [`위아래:${text.textContent.trim()} (${area})`]
      return gap === 8 && Math.round(a.width) === 80 ? [] : [`폭${Math.round(a.width)}/간격${gap}:${text.textContent.trim()} (${area})`]
    })
  })
  if (bad.length) console.log(file, '|', bad.join(' ; '))
}
await b.close()
