// Haftalik vazifa testi. Server: DEV_AUTH=0 BOT_TOKEN=123456:TEST PORT=3011 node server/index.js
import crypto from 'node:crypto'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const Database = require('better-sqlite3')
const BASE = process.env.BASE || 'http://localhost:3011', TOKEN = process.env.BOT_TOKEN || '123456:TEST', DB = process.env.DB_FILE || 'data/medlearn.db'
const sign = (u) => { const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify(u) }); const dcs = [...p.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('\n'); p.set('hash', crypto.createHmac('sha256', crypto.createHmac('sha256', 'WebAppData').update(TOKEN).digest()).update(dcs).digest('hex')); return p.toString() }
let fails = 0
const ok = (c, m) => { console.log((c ? '✅' : '❌') + ' ' + m); if (!c) fails++ }
const call = async (path, auth, method = 'GET') => { const r = await fetch(BASE + '/api' + path, { method, headers: { 'Content-Type': 'application/json', Authorization: 'tma ' + auth } }); return { status: r.status, data: await r.json().catch(() => ({})) } }
const U = { id: 660000 + Math.floor(Math.random() * 9999), first_name: 'Haftalik' }, A = sign(U)
await call('/bootstrap', A)
let w = (await call('/games/overview', A)).data.weekly
ok(w.wins === 0 && w.goal === 5 && w.reward === 300 && !w.claimed, 'Boshida: 0/5 g‘alaba, mukofot +300')
ok((await call('/games/weekly/claim', A, 'POST')).status === 400, 'Vazifa bajarilmasdan mukofot olib bo‘lmaydi (400)')

const d = new Database(DB)
const ins = d.prepare(`INSERT INTO duels (id,mode,host_id,status,questions,created_at,finished_at,winner,reason,host_score,guest_score) VALUES (?,?,?, 'finished','[]',?,?,?,?,5,2)`)
const now = Date.now(), mk = (id, winner, reason) => ins.run(id, 'bot', U.id, now, now, winner, reason)
for (let i = 0; i < 4; i++) mk(`w${U.id}-${i}`, 'host', 'time')
mk(`w${U.id}-f`, 'host', 'forfeit')        // chiqib ketish g'alabasi hisobga kirmaydi
mk(`w${U.id}-l`, 'guest', 'time')          // mag'lubiyat hisobga kirmaydi
w = (await call('/games/overview', A)).data.weekly
ok(w.wins === 4, `4 ta haqiqiy g‘alaba sanaldi (chiqib ketish va mag‘lubiyat hisobga kirmadi): ${w.wins}/5`)
ok((await call('/games/weekly/claim', A, 'POST')).status === 400, '4/5 da mukofot olib bo‘lmaydi')
mk(`w${U.id}-4`, 'host', 'rope')
w = (await call('/games/overview', A)).data.weekly
ok(w.wins === 5 && !w.claimed, '5/5 — mukofot olish mumkin')
const before = (await call('/bootstrap', A)).data.user.points
const c1 = await call('/games/weekly/claim', A, 'POST')
ok(c1.status === 200 && c1.data.reward === 300 && c1.data.weekly.claimed, 'Mukofot olindi (+300)')
ok((await call('/bootstrap', A)).data.user.points - before === 300, 'Ball hisobga +300 qo‘shildi')
ok((await call('/games/weekly/claim', A, 'POST')).status === 409, 'Ikkinchi marta olib bo‘lmaydi (409)')
const rs = await Promise.all([1, 2, 3].map(() => call('/games/weekly/claim', A, 'POST')))
ok(rs.every((r) => r.status === 409) && (await call('/bootstrap', A)).data.user.points - before === 300, 'Parallel so‘rovlar ham ikki marta bermaydi')
// eski hafta g'alabalari hisobga kirmaydi
const U2 = { id: U.id + 1, first_name: 'Eski' }, B = sign(U2); await call('/bootstrap', B)
const old = Date.now() - 20 * 864e5
for (let i = 0; i < 5; i++) d.prepare(`INSERT INTO duels (id,mode,host_id,status,questions,created_at,finished_at,winner,reason,host_score,guest_score) VALUES (?,?,?, 'finished','[]',?,?,'host','time',5,2)`).run(`o${U2.id}-${i}`, 'bot', U2.id, old, old)
ok((await call('/games/overview', B)).data.weekly.wins === 0, 'O‘tgan haftalardagi g‘alabalar bu haftaga qo‘shilmaydi')
d.close()
console.log(fails ? `\n${fails} ta xato` : '\nHaftalik vazifa: hammasi ishlaydi ✔'); process.exit(fails ? 1 : 0)
