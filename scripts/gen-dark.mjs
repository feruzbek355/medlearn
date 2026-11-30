// App.css dagi och ranglarni tungi rejim uchun avtomatik qayta yozib, src/dark.css ni yaratadi.
// Ishlatish: node scripts/gen-dark.mjs   (App.css o'zgarganda qayta ishga tushiring)
import fs from 'node:fs'
const css = fs.readFileSync('src/App.css', 'utf8').replace(/\r/g, '')
const hex = (s) => { const m = s.match(/#([0-9a-f]{3,8})\b/i); if (!m) return null; let h = m[1]; if (h.length === 3) h = [...h].map((c) => c + c).join(''); const n = parseInt(h.slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] }
const lum = ([r, g, b]) => (0.299 * r + 0.587 * g + 0.114 * b) / 255
const sat = ([r, g, b]) => Math.max(r, g, b) - Math.min(r, g, b)
const out = ['/* AVTO-GENERATSIYA: scripts/gen-dark.mjs. Qo‘lda tahrir qilmang. */',
  'html[data-theme=dark] .app-shell{background:#0f1a2e;box-shadow:none}', 'html[data-theme=dark] body{background:#0a1322}',
  'html[data-theme=dark] .settings-page{background:#0f1a2e}', 'html[data-theme=dark]{color:#e8eef8}']
const blocks = css.split('}').map((b) => b.trim()).filter(Boolean)
for (const blk of blocks) {
  if (blk.startsWith('@media') || blk.includes('@media')) continue
  const [sel, body] = blk.split(/\{(.*)/s)
  if (!body || sel.startsWith('@') || sel.startsWith(':root') || sel === '*' || sel === '.app-shell' || /\.(hero-card button|cases-hero button|game-banner button|clipboard)/.test(sel)) continue
  const decl = []
  for (const d of body.split(';')) {
    const i = d.indexOf(':'); if (i < 0) continue
    const prop = d.slice(0, i).trim(); const val = d.slice(i + 1).trim()
    if (/gradient/.test(val)) continue
    const isWhite = /^(white|#fff|#ffffff)(!important)?$/i.test(val) || /rgba\(255,255,255,\.(9|97)\)/.test(val)
    const c = isWhite ? [255, 255, 255] : hex(val)
    if (!c) continue
    const L = lum(c)
    if ((prop === 'background' || prop === 'background-color')) {
      if (isWhite) decl.push(`${prop}:#16233a!important`)
      else if (L > 0.86 && sat(c) < 60) decl.push(`${prop}:#1d2d48!important`)
      else if (L > 0.78) decl.push(`${prop}:#1f3150!important`)
    } else if (prop === 'color') {
      if (L < 0.42 && sat(c) < 70) decl.push('color:#e8eef8!important')
      else if (L < 0.72 && sat(c) < 55) decl.push('color:#9fb0c7!important')
    } else if (/^border/.test(prop) && L > 0.8 && sat(c) < 40) decl.push(`${prop}:${val.replace(/#[0-9a-f]{3,8}/i, '#2a3a55')}`)
    else if (prop === 'stroke' && L > 0.6) decl.push('stroke:#4a7fc0')
  }
  if (decl.length) out.push(sel.split(',').map((s) => `html[data-theme=dark] ${s.trim()}`).join(',') + `{${decl.join(';')}}`)
}
out.push('html[data-theme=dark] .pro-chip{background:#167eea!important;color:#fff!important}','html[data-theme=dark] .plan,html[data-theme=dark] .profile-settings{color:#fff}')
fs.writeFileSync('src/dark.css', out.join('\n') + '\n')
console.log('src/dark.css:', out.length - 4, 'qoida')
