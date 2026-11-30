// "3D'da toping" o'yinini tekshiradi. Server: DEV_AUTH=0 BOT_TOKEN=123456:TEST PORT=3011 node server/index.js
// To'g'ri javoblarni test uchun bazadan o'qiydi (haqiqiy o'yinchi ularni bila olmaydi).
import crypto from 'node:crypto'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const Database = require('better-sqlite3')
const BASE = process.env.BASE || 'http://localhost:3011', TOKEN = process.env.BOT_TOKEN || '123456:TEST'
const DB = process.env.DB_FILE || 'data/medlearn.db'
const sign = (u) => { const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify(u) }); const dcs = [...p.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('\n'); p.set('hash', crypto.createHmac('sha256', crypto.createHmac('sha256', 'WebAppData').update(TOKEN).digest()).update(dcs).digest('hex')); return p.toString() }
let fails = 0
const ok = (c, m) => { console.log((c ? '✅' : '❌') + ' ' + m); if (!c) fails++ }
const call = async (path, auth, body, method) => { const r = await fetch(BASE + '/api' + path, { method: method || (body ? 'POST' : 'GET'), headers: { 'Content-Type': 'application/json', Authorization: 'tma ' + auth }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, data: await r.json().catch(() => ({})) } }
const U = { id: 770000 + Math.floor(Math.random() * 9999), first_name: 'Topuvchi' }, A = sign(U), O = sign({ id: U.id + 1, first_name: 'Begona' })
const truth = (sid) => { const d = new Database(DB, { readonly: true }); const r = d.prepare('SELECT questions FROM game_sessions WHERE id=?').get(sid); d.close(); return JSON.parse(r.questions) }
const pts = async () => (await call('/bootstrap', A)).data.user.points

await call('/bootstrap', A)
const st = await call('/games/start', A, { game: 'find3d' })
ok(st.status === 200 && st.data.total === 8 && st.data.questions.length === 8, '3D’da toping boshlandi: 8 raund')
ok(st.data.questions.every((q) => q.slug && q.modelName && q.name && !('part' in q)), 'Javobda to‘g‘ri qism indeksi oshkor etilmagan')
const sid = st.data.sessionId, truthQ = truth(sid)
ok(truthQ.length === 8 && truthQ.every((q, i) => q.name === st.data.questions[i].name), 'Savollar serverda saqlangan')
ok(truthQ.every((q, i) => i === 0 || q.slug !== truthQ[i - 1].slug), 'Ketma-ket bir xil model chiqmaydi')

const m = await call(`/games/${sid}/model/${st.data.questions[0].slug}`, A)
ok(m.status === 200 && m.data.parts.length >= 3 && m.data.parts.every((p) => !('n' in p) && !('i' in p) && p.g && p.c), 'Model geometriyasi qism nomlarisiz keladi')
ok((await call(`/games/${sid}/model/${st.data.questions[0].slug}`, O)).status === 404, 'Begona foydalanuvchi sessiya modelini ola olmaydi')
ok((await call(`/games/${sid}/model/yo-q-model`, A)).status === 404, 'Sessiyada yo‘q model so‘ralsa 404')
ok((await call(`/games/${sid}/answer`, A, { index: 0, choice: 0 })).status === 400, 'Oddiy /answer find3d sessiyasini rad etadi')
const before = await pts()
const wrongOf = (i) => (truthQ[i].part + 1) % m.data.parts.length   // m: 0-raund modeli; boshqa raundlarda faqat 0-qism-farq kerak

// 0-raund: xato, keyin to'g'ri => 6 ball
let r = await call(`/games/${sid}/tap`, A, { index: 0, part: truthQ[0].part + 1 })
ok(r.data.over === false && r.data.attemptsLeft === 1 && r.data.correct === false, 'Birinchi xato: yana 1 urinish bor')
ok((await call(`/games/${sid}/tap`, A, { index: 1, part: 0 })).status === 409, 'Tartibni buzib bo‘lmaydi (409)')
r = await call(`/games/${sid}/tap`, A, { index: 0, part: truthQ[0].part })
ok(r.data.over && r.data.correct && r.data.points === 6 && r.data.name === truthQ[0].name && typeof r.data.info === 'string', `2-urinishda topdi: +${r.data.points} ball, tavsif keldi`)
// 1-raund: darrov to'g'ri => 12 (+5 tez bo'lsa)
r = await call(`/games/${sid}/tap`, A, { index: 1, part: truthQ[1].part })
ok(r.data.over && r.data.correct && [12, 17].includes(r.data.points), `1-urinishda topdi: +${r.data.points} ball`)
// 2-raund: ikki xato => to'g'ri javob ochiladi
await call(`/games/${sid}/tap`, A, { index: 2, part: truthQ[2].part + 1 }); r = await call(`/games/${sid}/tap`, A, { index: 2, part: truthQ[2].part + 2 })
ok(r.data.over && !r.data.correct && r.data.correctPart === truthQ[2].part && r.data.points === 0, 'Ikki xato: raund tugadi, to‘g‘ri qism ko‘rsatildi')
// 3-raund: vaqt tugadi
r = await call(`/games/${sid}/tap`, A, { index: 3, part: -1 })
ok(r.data.over && !r.data.correct && r.data.timedOut && r.data.correctPart === truthQ[3].part, 'Vaqt tugadi (-1): raund tugadi')
for (let i = 4; i < 8; i++) r = await call(`/games/${sid}/tap`, A, { index: i, part: truthQ[i].part })
const fin = await call(`/games/${sid}/finish`, A, null, 'POST')
ok(fin.data.answered === 8 && fin.data.correct === 6 && fin.data.bonus === 0, `Yakun: 8 raunddan 6 tasi to‘g‘ri, bonus yo‘q`)
ok((await pts()) - before === fin.data.points && fin.data.points >= 6 + 12 + 4 * 12, `Ball hisoblandi: +${fin.data.points}`)

// Xatosiz o'yin => +20 bonus
const st2 = await call('/games/start', A, { game: 'find3d' }), t2 = truth(st2.data.sessionId)
for (let i = 0; i < 8; i++) await call(`/games/${st2.data.sessionId}/tap`, A, { index: i, part: t2[i].part })
const fin2 = await call(`/games/${st2.data.sessionId}/finish`, A, null, 'POST')
ok(fin2.data.correct === 8 && fin2.data.bonus === 20, `Xatosiz o‘yin: +${fin2.data.bonus} bonus (jami +${fin2.data.points})`)

// "Model ko'rildi" yutuqlari sun'iy to'lmagan bo'lishi kerak
const d = new Database(DB, { readonly: true })
ok(d.prepare('SELECT COUNT(*) c FROM model_views WHERE user_id=?').get(U.id).c === 0, 'O‘yin "3D model ko‘rildi" hisobini sun’iy oshirmadi')
ok(d.prepare("SELECT COUNT(*) c FROM activity_events WHERE user_id=? AND activity_type='game' AND ref='find3d'").get(U.id).c === 1, 'Faollik: "find3d" o‘yini yozildi (yutuqlar uchun)')
d.close()
console.log(fails ? `\n${fails} ta xato` : '\n3D’da toping: hammasi ishlaydi ✔'); process.exit(fails ? 1 : 0)
