// Admin API tekshiruvi. Server: ADMIN_PASSWORD=testpass-123 DEV_AUTH=0 BOT_TOKEN=123456:TEST PORT=3011 node server/index.js
import crypto from 'node:crypto'
const BASE = process.env.BASE || 'http://localhost:3011', TOKEN = process.env.BOT_TOKEN || '123456:TEST', PASS = process.env.ADMIN_PASSWORD || 'testpass-123'
let fails = 0, cookie = ''
const ok = (c, m) => { console.log((c ? '✅' : '❌') + ' ' + m); if (!c) fails++ }
const sign = (user) => { const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify(user) }); const dcs = [...p.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('\n'); p.set('hash', crypto.createHmac('sha256', crypto.createHmac('sha256', 'WebAppData').update(TOKEN).digest()).update(dcs).digest('hex')); return p.toString() }
const adm = async (path, { method = 'GET', body, noAuth, headers } = {}) => {
  const r = await fetch(BASE + '/admin-api' + path, { method, headers: { 'Content-Type': 'application/json', ...(noAuth ? {} : { Cookie: cookie, 'X-Admin': '1' }), ...headers }, body: body ? JSON.stringify(body) : undefined })
  const sc = r.headers.get('set-cookie'); if (sc && path === '/login' && r.ok) cookie = sc.split(';')[0]
  const ct = r.headers.get('content-type') || ''
  return { status: r.status, data: ct.includes('json') ? await r.json() : await r.text(), headers: r.headers }
}
const app = async (path, init = {}, u) => { const r = await fetch(BASE + '/api' + path, { ...init, headers: { 'Content-Type': 'application/json', Authorization: 'tma ' + sign(u), ...(init.headers || {}) } }); return { status: r.status, data: await r.json().catch(() => ({})) } }
const U = { id: 880000 + Math.floor(Math.random() * 9999), first_name: 'Sinov', username: 'sinov_user' }

// --- Kirish va xavfsizlik
ok((await adm('/stats', { noAuth: true })).status === 401, 'Kirishsiz admin API yopiq (401)')
ok((await adm('/login', { method: 'POST', body: { password: 'xato' }, noAuth: true })).status === 401, 'Noto‘g‘ri parol rad etildi')
const lg = await adm('/login', { method: 'POST', body: { password: PASS }, noAuth: true })
ok(lg.status === 200 && /HttpOnly/.test(lg.headers.get('set-cookie')) && /SameSite=Strict/.test(lg.headers.get('set-cookie')), 'Parol bilan kirish; cookie HttpOnly + SameSite=Strict')
ok((await adm('/users/1', { method: 'PATCH', body: { points_delta: 5 }, headers: { 'X-Admin': '' } })).status === 403, 'X-Admin sarlavhasiz o‘zgartirish (CSRF) rad etildi')
ok((await fetch(BASE + '/admin-api/stats', { headers: { Cookie: 'adm=' + cookie.slice(4, -3) + 'abc' } })).status === 401, 'Soxtalashtirilgan cookie rad etildi')
const tgAdmin = await adm('/login', { method: 'POST', body: { initData: sign({ id: 111, first_name: 'X' }) }, noAuth: true })
ok(tgAdmin.status === 401, 'ADMIN_IDS da yo‘q Telegram foydalanuvchi admin bo‘la olmaydi')

// --- Foydalanuvchi ilovaga kiradi, admin uni boshqaradi
await app('/bootstrap', {}, U)
const st = await adm('/stats')
ok(st.data.users.total >= 1 && st.data.days.length === 30 && st.data.series.registrations.length === 30, 'Statistika: 30 kunlik qatorlar')
const ul = await adm(`/users?q=${U.id}`)
ok(ul.data.total === 1 && ul.data.rows[0].id === U.id, 'Foydalanuvchini ID bo‘yicha qidirish')
let pr = await adm(`/users/${U.id}`, { method: 'PATCH', body: { points_delta: 500, pro_days: 30, course: 'IV-kurs' } })
ok(pr.data.user.points === 500 && pr.data.user.pro && pr.data.user.course === 'IV-kurs', 'Ball berildi, Pro yoqildi, profil tahrirlandi')
ok((await app('/bootstrap', {}, U)).data.user.pro === true, 'Ilovada Pro darhol ko‘rinadi')
ok((await adm(`/users/${U.id}`, { method: 'PATCH', body: { points_delta: -9999 } })).data.user.points === 0, 'Ball manfiyga tushmaydi')
ok((await adm(`/users/${U.id}`, { method: 'PATCH', body: { pro_revoke: true } })).data.user.pro === false, 'Pro bekor qilindi')
ok((await adm(`/users/${U.id}`, { method: 'PATCH', body: { banned: true, ban_reason: 'sinov' } })).data.user.banned, 'Foydalanuvchi bloklandi')
const bn = await app('/bootstrap', {}, U)
ok(bn.status === 403 && bn.data.code === 'BANNED', 'Bloklangan foydalanuvchi ilovaga kira olmaydi (403 BANNED)')
await adm(`/users/${U.id}`, { method: 'PATCH', body: { banned: false } })
ok((await app('/bootstrap', {}, U)).status === 200, 'Blokdan chiqarildi')
ok((await adm(`/users/${U.id}`)).data.user.id === U.id, 'Foydalanuvchi tafsilotlari')
const csv = await adm('/export/users.csv'); ok(typeof csv.data === 'string' && csv.data.includes('id,ism') && csv.data.includes(String(U.id)), 'CSV eksport')

// --- Keyslar
const caseBody = { title: 'Sinov keysi ' + Date.now(), organ: 'Nafas tizimi', icon: 'lungs', color: 'blue', duration: '3 daqiqa', level: 'Oson', reward: 80, pro: false, intro: 'Bu admin paneldan yaratilgan sinov keysi matni.',
  steps: [{ q: '2+2 nechchi?', options: ['3', '4', '5', '6'], correct: 1, explain: 'Oddiy arifmetika.' }, { q: 'Yurak nechta kameradan iborat?', options: ['2', '3', '4', '5'], correct: 2, explain: '4 ta.' }] }
ok((await adm('/cases', { method: 'POST', body: { ...caseBody, steps: [{ ...caseBody.steps[0], options: ['a', 'a', 'b', 'c'] }] } })).status === 400, 'Takroriy variantli keys rad etildi')
ok((await adm('/cases', { method: 'POST', body: { ...caseBody, level: 'Juda qiyin' } })).status === 400, 'Noto‘g‘ri qiyinlik rad etildi')
const cc = await adm('/cases', { method: 'POST', body: caseBody }); ok(cc.status === 200 && cc.data.id, 'Yangi keys yaratildi')
const list = (await app('/cases?per=50', {}, U)).data.cases
ok(list.some((c) => c.id === cc.data.id), 'Yangi keys ilovada ko‘rinadi')
const started = (await app(`/cases/${cc.data.id}/start`, { method: 'POST' }, U)).data
ok(started.steps.length === 2 && !('correct' in started.steps[0]), 'Admin yaratgan keys ishlaydi, javob oshkor emas')
const ans = (await app(`/cases/${cc.data.id}/answer`, { method: 'POST', body: JSON.stringify({ step: 0, choice: 1 }) }, U)).data
ok(ans.correct === true, 'Admin belgilagan to‘g‘ri javob qabul qilindi')
// savollar o'zgarsa, yarim qolgan urinish boshidan boshlanadi
await adm(`/cases/${cc.data.id}`, { method: 'PUT', body: { ...caseBody, steps: [caseBody.steps[1]] } })
const rs = (await app(`/cases/${cc.data.id}/start`, { method: 'POST' }, U)).data
ok(rs.step === 0 && rs.steps.length === 1, 'Savollar o‘zgarganda urinish boshidan boshlandi (indeks xatosi yo‘q)')
const seededCase = (await adm('/cases?per=100')).data.rows.find((c) => c.seeded)
const hide = await adm(`/cases/${seededCase.id}`, { method: 'DELETE' }); ok(hide.data.hidden === true, 'Seed keys yashirildi (o‘chmadi)')
ok(!(await app('/cases?per=50', {}, U)).data.cases.some((c) => c.id === seededCase.id), 'Yashirilgan keys ilovada ko‘rinmaydi')
await adm(`/cases/${seededCase.id}`, { method: 'PUT', body: { ...(await adm(`/cases/${seededCase.id}`)).data, active: true } })
ok((await app('/cases?per=50', {}, U)).data.cases.some((c) => c.id === seededCase.id), 'Yashirilgan keys qayta yoqildi')
ok((await adm(`/cases/${cc.data.id}`, { method: 'DELETE' })).data.deleted, 'Admin yaratgan keys butunlay o‘chirildi')

// --- Glossariy
const imp = await adm('/terms/import', { method: 'POST', body: { text: 'Tonzillit | Bodomsimon bezlar yallig‘lanishi | Patologiya\nGastroskopiya | Oshqozonni endoskop bilan ko‘rish | Tekshiruv\nXato qator' } })
ok(imp.data.added === 2 && imp.data.errors.length === 1, 'Glossariy importi: 2 ta qo‘shildi, 1 ta xato qator topildi')
ok((await adm('/terms/import', { method: 'POST', body: { text: 'Tonzillit | Boshqa ta’rif | Patologiya' } })).data.skipped === 1, 'Takroriy atama o‘tkazib yuborildi')
ok((await app('/terms?q=Tonzillit', {}, U)).data.terms.length === 1, 'Yangi atama ilovada ko‘rinadi')
const tl = (await adm('/terms?q=Tonzillit')).data.rows[0]
await adm(`/terms/${tl.id}`, { method: 'PUT', body: { term: 'Tonzillit', definition: 'Yangilangan ta’rif matni', category: 'Patologiya' } })
ok((await app('/terms?q=Yangilangan', {}, U)).data.terms.length === 1, 'Atama tahrirlandi')
const seedTerm = (await adm('/terms?q=Anamnez')).data.rows[0]
await adm(`/terms/${seedTerm.id}`, { method: 'DELETE' }); ok((await app('/terms?q=Anamnez', {}, U)).data.terms.length === 0, 'Seed atama yashirildi')
ok((await adm(`/terms/${tl.id}`, { method: 'DELETE' })).data.deleted, 'Admin atamasi o‘chirildi')

// --- Savollar, modellar
const qq = await adm('/questions', { method: 'POST', body: { text: 'Sinov savoli: eng katta organ?', a: 'Teri', w: ['Jigar', 'Yurak', 'O‘pka'] } }); ok(qq.data.id, 'Tezkor savol qo‘shildi')
ok((await adm('/questions', { method: 'POST', body: { text: 'Xato savol bo‘ladi', a: 'A', w: ['A', 'B', 'C'] } })).status === 400, 'Takroriy variantli savol rad etildi')
await adm(`/questions/${qq.data.id}`, { method: 'DELETE' })
const mdl = (await adm('/models?per=100')).data; ok(mdl.rows.length >= 9 && mdl.total >= 9, '3D modellar ro‘yxati: ' + mdl.rows.length)
const heart = await adm(`/models/${mdl.rows.find((m) => m.slug === 'yurak').id}`)
ok((await adm(`/models/${heart.data.id}`, { method: 'PUT', body: { ...heart.data, parts: [{ n: 'X', c: 'qizil', p: [0, 0, 0], g: { t: 'sph', r: 1 } }] } })).status === 400, 'Noto‘g‘ri rangli 3D qism rad etildi')
const nm = await adm('/models', { method: 'POST', body: { name: 'Sinov organi', category: 'Nafas olish sistemasi', emoji: '🧪', description: 'Sinov uchun yaratilgan model', popular: true, parts: [{ n: 'Shar', i: 'Sinov', c: '#ff0000', p: [0, 0, 0], g: { t: 'sph', r: 1 } }] } })
ok(nm.data.id && (await app('/models', {}, U)).data.models.some((m) => m.name === 'Sinov organi'), 'Yangi 3D model ilovada paydo bo‘ldi')
await adm(`/models/${nm.data.id}`, { method: 'DELETE' })

// --- O'yin, to'lov, fikr
const duel = await app('/duels', { method: 'POST', body: JSON.stringify({ mode: 'bot' }) }, U)
const dl = (await adm('/duels')).data; ok(dl.total >= 1 && dl.rows[0].host.name, 'Duellar ro‘yxati')
ok(Array.isArray((await adm('/sessions')).data.rows), 'O‘yin sessiyalari ro‘yxati')
ok((await adm('/payments')).data.plans.length === 3, 'To‘lovlar sahifasi tarif narxlarini qaytaradi')
await app('/feedback', { method: 'POST', body: JSON.stringify({ text: 'Admin panel sinovi uchun fikr' }) }, U)
const fb = (await adm('/feedback?status=new')).data; ok(fb.rows.some((f) => f.text.includes('sinovi')), 'Fikr-mulohaza admin panelga tushdi')
ok((await adm(`/feedback/${fb.rows[0].id}`, { method: 'PATCH', body: { status: 'resolved' } })).status === 200, 'Fikr "hal qilindi" deb belgilandi')
ok([502, 503].includes((await adm(`/feedback/${fb.rows[0].id}/reply`, { method: 'POST', body: { text: 'Rahmat!' } })).status), 'Javob yuborish (sandboxda Telegram yo‘q — aniq xato qaytdi)')

// --- Sozlamalar
ok((await adm('/settings', { method: 'PUT', body: { price_m1: -5 } })).status === 400, 'Noto‘g‘ri narx rad etildi')
await adm('/settings', { method: 'PUT', body: { price_m1: 175, announcement: 'Yangi keyslar qo‘shildi! 🎉', duel_secs: 45 } })
const bs = (await app('/bootstrap', {}, U)).data
ok(bs.plans.find((p) => p.id === 'm1').stars === 175 && bs.announcement.includes('Yangi keyslar'), 'Narx va e’lon ilovada yangilandi')
const dd = (await app('/duels', { method: 'POST', body: JSON.stringify({ mode: 'bot' }) }, U)).data
ok(dd.secs === 45, 'Duel davomiyligi sozlamadan olindi (45 s)')
await adm('/settings', { method: 'PUT', body: { price_m1: 150, announcement: '', duel_secs: 60 } })
await adm('/settings', { method: 'PUT', body: { maintenance_on: '1', maintenance_msg: 'Texnik ishlar' } })
const mt = await app('/bootstrap', {}, U); ok(mt.status === 503 && mt.data.code === 'MAINTENANCE', 'Texnik ishlar rejimi: foydalanuvchiga 503')
ok((await adm('/stats')).status === 200, 'Texnik ishlar paytida admin panel ishlaydi')
await adm('/settings', { method: 'PUT', body: { maintenance_on: '0' } }); ok((await app('/bootstrap', {}, U)).status === 200, 'Texnik ishlar o‘chirildi')

// --- Paginatsiya (katta ma'lumot uchun)
const bulk = Array.from({ length: 120 }, (_, i) => `Sinovatama${String(i).padStart(3, '0')} | Sinov ta’rifi raqami ${i} uchun matn | Sinov`).join('\n')
ok((await adm('/terms/import', { method: 'POST', body: { text: bulk } })).data.added === 120, '120 ta atama import qilindi')
const t1 = (await adm('/terms?q=Sinovatama&per=25&page=1')).data, t5 = (await adm('/terms?q=Sinovatama&per=25&page=5')).data, t6 = (await adm('/terms?q=Sinovatama&per=25&page=6')).data
ok(t1.total === 120 && t1.rows.length === 25 && t5.rows.length === 20 && t6.rows.length === 0, 'Admin: atamalar sahifalanadi (25/25/…/20, 6-sahifa bo‘sh)')
ok(t1.rows[0].id !== (await adm('/terms?q=Sinovatama&per=25&page=2')).data.rows[0].id, 'Sahifalar bir-biridan farq qiladi')
ok((await adm('/terms?per=100000')).data.rows.length <= 100, 'Sahifa hajmi 100 dan oshmaydi (himoya)')
const ap = (await app('/terms?q=Sinovatama&per=30&page=1', {}, U)).data, ap4 = (await app('/terms?q=Sinovatama&per=30&page=4', {}, U)).data
ok(ap.terms.length === 30 && ap.total === 120 && ap.hasMore === true && ap4.terms.length === 30 && ap4.hasMore === false, 'Ilova: glossariy 30 tadan sahifalanadi, hasMore to‘g‘ri')
const apc = (await app('/cases?per=5&page=1', {}, U)).data, apc2 = (await app('/cases?per=5&page=2', {}, U)).data
ok(apc.cases.length === 5 && apc.hasMore && apc2.cases[0].id !== apc.cases[0].id && apc.counts.all === apc.total && apc.organs.length > 0, 'Ilova: keyslar sahifalanadi, filtr hisoblagichlari bor')
const ucs = (await adm('/users?per=2&page=1')).data
ok(ucs.rows.length <= 2 && ucs.per === 2, 'Admin: foydalanuvchilar sahifalanadi')
const cs = (await adm('/cases?per=3&page=1')).data, cs2 = (await adm('/cases?per=3&page=2')).data
ok(cs.rows.length === 3 && cs2.rows.length > 0 && cs.total > 3 && cs.rows[0].id !== cs2.rows[0].id, 'Admin: keyslar sahifalanadi')
ok((await adm('/cases?state=pro')).data.rows.every((r) => r.pro), 'Admin: keyslar filtri (Pro)')
ok((await adm('/models?per=3')).data.rows.length === 3, 'Admin: modellar sahifalanadi')
const t0 = Date.now(); await adm('/stats'); const t1ms = Date.now() - t0; const t2 = Date.now(); await adm('/stats'); ok(Date.now() - t2 <= Math.max(15, t1ms), 'Statistika keshlanadi (2-so‘rov tezroq/teng)')
const pg = (await adm(`/users/${U.id}/progress?page=1&per=1`)).data; ok(Array.isArray(pg.rows) && 'total' in pg, 'Foydalanuvchi progressi sahifalanadi')

// --- Haftalik vazifa sozlamasi
await adm('/settings', { method: 'PUT', body: { weekly_goal: 3, weekly_reward: 111 } })
const wk = (await app('/games/overview', {}, U)).data.weekly
ok(wk.goal === 3 && wk.reward === 111, 'Haftalik vazifa maqsadi va mukofoti admin paneldan o‘zgardi (3 ta g‘alaba / 111 ball)')
ok((await adm('/settings', { method: 'PUT', body: { weekly_goal: 0 } })).status === 400, 'Noto‘g‘ri maqsad (0) rad etildi')
await adm('/settings', { method: 'PUT', body: { weekly_goal: 5, weekly_reward: 300 } })

// --- Xabar yuborish, audit, zaxira, xavfli amallar
ok((await adm('/broadcast', { method: 'POST', body: { text: 'Salom', audience: 'hammasi' } })).status >= 400, 'Noto‘g‘ri auditoriya rad etildi')
ok((await adm('/broadcast/audiences')).data.all >= 0, 'Auditoriya hajmlari')
ok((await adm('/danger/reset-points', { method: 'POST', body: { confirm: 'xa' } })).status === 400, 'Xavfli amal tasdiqlashsiz bajarilmadi')
const bk = await fetch(BASE + '/admin-api/backup', { headers: { Cookie: cookie } }); const buf = Buffer.from(await bk.arrayBuffer())
ok(bk.status === 200 && buf.subarray(0, 15).toString() === 'SQLite format 3', 'Baza zaxira nusxasi (haqiqiy SQLite fayl)')
const au = (await adm('/audit')).data; ok(au.total > 10 && au.rows.some((r) => r.action === 'user_update'), 'Audit jurnali: ' + au.total + ' ta yozuv')
ok((await adm(`/users/${U.id}`, { method: 'DELETE' })).data.ok, 'Foydalanuvchi o‘chirildi')
ok((await adm('/logout', { method: 'POST' })).status === 200, 'Chiqish')
console.log(fails ? `\n${fails} ta xato` : '\nAdmin API: hammasi ishlaydi ✔'); process.exit(fails ? 1 : 0)
