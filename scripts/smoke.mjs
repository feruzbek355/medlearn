// To'liq API tekshiruvi: `node scripts/smoke.mjs` (server alohida terminalda ishlab turishi kerak)
// Telegram initData imzosini BOT_TOKEN bilan yasaydi, shuning uchun DEV_AUTH=0 rejimida ham ishlaydi.
import crypto from 'node:crypto'
const BASE = process.env.BASE || 'http://localhost:3011'
const TOKEN = process.env.BOT_TOKEN || '123456:TEST'
const sign = (user, age = 0) => {
  const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000) - age), user: JSON.stringify(user), query_id: 'x' })
  const dcs = [...p.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('\n')
  const secret = crypto.createHmac('sha256', 'WebAppData').update(TOKEN).digest()
  p.set('hash', crypto.createHmac('sha256', secret).update(dcs).digest('hex'))
  return p.toString()
}
let fails = 0
const ok = (c, m) => { console.log((c ? '✅' : '❌') + ' ' + m); if (!c) fails++ }
const call = async (path, { method = 'GET', body, auth } = {}) => {
  const r = await fetch(BASE + path, { method, headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: 'tma ' + auth } : {}) }, body: body ? JSON.stringify(body) : undefined })
  return { status: r.status, data: await r.json().catch(() => ({})) }
}
const me = { id: 777000 + Math.floor(Math.random() * 9999), first_name: 'Test', last_name: 'User', username: 'tester' }
const A = sign(me)

ok((await call('/api/bootstrap')).status === 401, 'Imzosiz so‘rov rad etildi (401)')
ok((await call('/api/bootstrap', { auth: A + 'x' })).status === 401, 'Buzilgan initData rad etildi')
ok((await call('/api/bootstrap', { auth: sign(me, 999999) })).status === 401, 'Eskirgan initData rad etildi')
const boot = await call('/api/bootstrap', { auth: A })
ok(boot.status === 200 && boot.data.user.id === me.id, 'To‘g‘ri initData bilan kirish')

const list = await call('/api/cases', { auth: A })
ok(list.data.cases.length >= 12, `Keyslar ro‘yxati: ${list.data.cases.length} ta`)
const free = list.data.cases.find((c) => !c.pro), pro = list.data.cases.find((c) => c.pro)
ok((await call(`/api/cases/${pro.id}/start`, { method: 'POST', auth: A })).status === 402, 'Pro keys oddiy foydalanuvchiga yopiq (402)')

let st = await call(`/api/cases/${free.id}/start`, { method: 'POST', auth: A })
ok(st.data.steps.every((x) => Object.keys(x).sort().join() === 'options,q'), 'Start javobida to‘g‘ri javob va izoh oshkor etilmagan')
let result
for (let step = 0; step < st.data.steps.length; step++) {
  const r = await call(`/api/cases/${free.id}/answer`, { method: 'POST', auth: A, body: { step, choice: 0 } })
  if (step === 0) {
    const dup = await call(`/api/cases/${free.id}/answer`, { method: 'POST', auth: A, body: { step, choice: 0 } })
    ok(dup.status === 409, 'Bir savolga qayta javob berish bloklandi')
  }
  result = r.data
}
ok(result.finished && result.result.total === 3, 'Keys yakunlandi')
const after = (await call('/api/bootstrap', { auth: A })).data.user
ok(after.points === result.result.points && after.stats.done === 1, `Ball hisoblandi (+${result.result.points})`)
st = await call(`/api/cases/${free.id}/start`, { method: 'POST', auth: A })
ok(st.data.replay === true, 'Qayta o‘ynash rejimi')
for (let s = 0; s < 3; s++) result = (await call(`/api/cases/${free.id}/answer`, { method: 'POST', auth: A, body: { step: s, choice: 1 } })).data
ok(result.result.points === 0, 'Qayta o‘ynaganda ball berilmaydi (farming yo‘q)')

for (const game of ['quick', 'terms']) {
  const g = await call('/api/games/start', { method: 'POST', auth: A, body: { game } })
  ok(g.data.questions?.length === 10 && !('correct' in g.data.questions[0]), `${game}: 10 savol, javob oshkor emas`)
  const a = await call(`/api/games/${g.data.sessionId}/answer`, { method: 'POST', auth: A, body: { index: 0, choice: -1 } })
  ok(a.data.correct === false && Number.isInteger(a.data.correctIndex), `${game}: vaqt tugashi qabul qilindi`)
  const a2 = await call(`/api/games/${g.data.sessionId}/answer`, { method: 'POST', auth: A, body: { index: 0, choice: 0 } })
  ok(a2.status === 409, `${game}: tartibni buzish bloklandi`)
  const f = await call(`/api/games/${g.data.sessionId}/finish`, { method: 'POST', auth: A })
  ok(f.data.total === 10, `${game}: tugatildi`)
}
ok(Object.keys((await call('/api/games/overview', { auth: A })).data.duel).length === 2, 'O‘yinlar sarhisobi')

// ---- Arqon tortish (duel) ----
const B = sign({ id: me.id + 100000, first_name: 'Do‘st', username: 'friend' })
const C = sign({ id: me.id + 200000, first_name: 'Begona' })
const bd = await call('/api/duels', { method: 'POST', auth: A, body: { mode: 'bot' } })
ok(bd.data.status === 'active' && bd.data.opponent.bot, 'Ustoz bilan duel boshlandi')
ok(!JSON.stringify(bd.data).includes('"correct"'), 'Duel savolida to‘g‘ri javob oshkor emas')
await new Promise((r) => setTimeout(r, 3300)) // 3-2-1 tugasin
let st1 = await call(`/api/duels/${bd.data.id}`, { auth: A })
ok(st1.data.question?.options?.length === 4, 'Glossariy savoli keldi: ' + st1.data.question?.label)
const ans = await call(`/api/duels/${bd.data.id}/answer`, { method: 'POST', auth: A, body: { index: 0, choice: 0 } })
ok(Number.isInteger(ans.data.correctIndex) && ans.data.question?.n === 1, 'Javob qabul qilindi, keyingi savol berildi')
ok((await call(`/api/duels/${bd.data.id}/answer`, { method: 'POST', auth: A, body: { index: 0, choice: 0 } })).status >= 409, 'Eski savolga qayta javob/ juda tez javob bloklandi')
ok((await call(`/api/duels/${bd.data.id}`, { auth: B })).status === 404, 'Begona o‘yinchi duelni ko‘ra olmaydi')
const lv = await call(`/api/duels/${bd.data.id}/leave`, { method: 'POST', auth: A })
ok(lv.data.status === 'finished' && lv.data.result.winner === 'opponent', 'Chiqib ketish = mag‘lubiyat')

const fd = await call('/api/duels', { method: 'POST', auth: A, body: { mode: 'friend' } })
ok(fd.data.status === 'waiting' && /duel[=_]/.test(fd.data.link), 'Do‘st uchun havola: ' + fd.data.link)
ok((await call(`/api/duels/${fd.data.id}/join`, { method: 'POST', auth: A })).data.code === 'OWN', 'O‘z havolasiga qo‘shilib bo‘lmaydi')
const jn = await call(`/api/duels/${fd.data.id}/join`, { method: 'POST', auth: B })
ok(jn.data.status === 'active' && jn.data.opponent.name, 'Do‘st qo‘shildi')
ok((await call(`/api/duels/${fd.data.id}/join`, { method: 'POST', auth: C })).data.code === 'TAKEN', 'Uchinchi odam qo‘shila olmaydi')
ok((await call(`/api/duels/${fd.data.id}`, { auth: A })).data.opponent.joined, 'Host do‘st kelganini ko‘radi')
await new Promise((r) => setTimeout(r, 3300))
const fa = await call(`/api/duels/${fd.data.id}/answer`, { method: 'POST', auth: B, body: { index: 0, choice: 1 } })
ok(Number.isInteger(fa.data.correctIndex), 'Do‘st javob berdi')
ok((await call(`/api/duels/${fd.data.id}/leave`, { method: 'POST', auth: B })).data.result.winner === 'opponent', 'Do‘st chiqdi — host yutdi')
const fin = await call(`/api/duels/${fd.data.id}`, { auth: A })
ok(fin.data.result.winner === 'me' && fin.data.result.points >= 20, `Host g‘alaba balli oldi (+${fin.data.result.points})`)
ok((await call('/api/games/overview', { auth: A })).data.duel.won >= 1, 'G‘alabalar hisobi')

// Aloqasi uzilgan do'st mag'lub hisoblanadi (serverni DUEL_AWAY_MS=2000 bilan ishga tushiring; bo'lmasa bu test o'tkazib yuboriladi)
if (process.env.TEST_AWAY) {
  const ad = await call('/api/duels', { method: 'POST', auth: A, body: { mode: 'friend' } })
  await call(`/api/duels/${ad.data.id}/join`, { method: 'POST', auth: B })
  let last
  for (let i = 0; i < 9; i++) { await new Promise((r) => setTimeout(r, 1000)); last = await call(`/api/duels/${ad.data.id}`, { auth: A }); if (last.data.status === 'finished') break }
  ok(last.data.status === 'finished' && last.data.result.winner === 'me' && last.data.result.reason === 'forfeit', 'Uzilib qolgan do‘st mag‘lub hisoblandi')
}
const dl = await call('/api/leaderboard?type=duels', { auth: A })
ok(dl.status === 200 && dl.data.me.score >= 1 && dl.data.top.some((t) => t.me), 'Duel reytingi')
const rawBad = await fetch(BASE + '/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'tma ' + A }, body: '{bad json' })
ok(rawBad.status === 400, 'Buzuq JSON 500 emas, 400 qaytaradi')

const mk = await call('/api/bookmarks', { method: 'POST', auth: A, body: { kind: 'case', ref: free.id } })
ok(mk.data.bookmarked === true && (await call('/api/bookmarks', { auth: A })).data.cases.length === 1, 'Saqlanganlar')
ok((await call('/api/bookmarks', { method: 'POST', auth: A, body: { kind: 'case', ref: free.id } })).data.bookmarked === false, 'Saqlanganlardan olib tashlash')
const mdl = await call('/api/models', { auth: A })
ok(mdl.data.models.length >= 9 && mdl.data.categories.length === 9 && mdl.data.categories.some((c) => c.count > 0), `3D modellar: ${mdl.data.models.length} ta, ${mdl.data.categories.length} kategoriya`)
ok((await call('/api/models/yurak', { auth: A })).data.parts?.length > 3, '3D model qismlari')
ok((await call('/api/me', { method: 'PATCH', auth: A, body: { phone: 'abc' } })).status === 400, 'Noto‘g‘ri telefon rad etildi')
const pr = await call('/api/me', { method: 'PATCH', auth: A, body: { display_name: 'Feruzbek Omonov', course: 'III-kurs, Tibbiyot', phone: '+998 90 123 45 67' } })
ok(pr.data.user.course === 'III-kurs, Tibbiyot', 'Profil yangilandi')
const se = await call('/api/me/settings', { method: 'PATCH', auth: A, body: { theme: 'dark', daily_goal: 3, haptic: false, hack: 1 } })
ok(se.data.settings.theme === 'dark' && se.data.settings.daily_goal === 3 && !('hack' in se.data.settings), 'Sozlamalar saqlandi (ortiqcha kalitlar o‘tmaydi)')
const lb = await call('/api/leaderboard', { auth: A })
ok(lb.data.me.rank >= 1 && lb.data.top.some((t) => t.me), 'Reyting jadvali')
ok((await call('/api/achievements', { auth: A })).data.achievements.find((a) => a.id === 'first_step').unlocked, 'Yutuqlar (Birinchi qadam ochildi)')
ok((await call('/api/results', { auth: A })).data.recent.length === 1, 'Natijalar')
ok([502, 503].includes((await call('/api/billing/invoice', { method: 'POST', auth: A, body: { plan: 'm1' } })).status), 'Telegram bilan aloqa bo‘lmasa to‘lov aniq xato beradi (sandboxda internet yo‘q)')
ok((await call('/api/feedback', { method: 'POST', auth: A, body: { text: 'Zo‘r ilova' } })).data.ok, 'Fikr-mulohaza')
ok((await call('/api/me', { method: 'DELETE', auth: A })).data.ok, 'Hisob o‘chirildi')
console.log(fails ? `\n${fails} ta xato` : '\nHammasi ishlaydi ✔')
process.exit(fails ? 1 : 0)
