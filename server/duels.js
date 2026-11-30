// Arqon tortish (duel): glossariy asosida 1v1. Rejimlar: "bot" (Ustoz) va "friend" (havola orqali do'st).
import express from 'express'
import crypto from 'node:crypto'
import { db, recordActivity, recordAnswer } from './db.js'
import { todayStr } from './auth.js'
import { getNum } from './settings.js'
const secs = () => getNum('duel_secs')            // o'yin davomiyligi (soniya)
const lobby = () => getNum('duel_lobby_secs')     // do'stni kutish
const dailyCap = () => getNum('duel_daily_cap')   // kuniga duelda olinadigan maksimal ball

const router = express.Router()
const COUNTDOWN = 3000                                    // 3-2-1
const WIN_DIFF = 5                                        // arqon shuncha farqda uziladi
const AWAY_MS = Number(process.env.DUEL_AWAY_MS || 25000)  // shuncha vaqt "ko'rinmasa" o'yinchi mag'lub hisoblanadi
const MIN_GAP = 250                                       // ikki javob orasidagi minimal ms (bot/skriptdan himoya)
const PER_CORRECT = 3, WIN_BONUS = 20, DRAW_BONUS = 8

const bad = (res, code, error, extra = {}) => res.status(code).json({ error, ...extra })
const shuffle = (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [r[i], r[j]] = [r[j], r[i]] } return r }
const get = (id) => db.prepare('SELECT * FROM duels WHERE id=?').get(id)
const nameOf = (id) => {
  const u = db.prepare('SELECT first_name,last_name,display_name,username FROM users WHERE id=?').get(id)
  if (!u) return 'Do‘st'
  const full = u.display_name || u.first_name || u.username || 'Do‘st'
  return full.trim().split(/\s+/)[0]
}

// ---------- Savollar: faqat tibbiy glossariydan ----------
const LABELS = { def: 'Ta’rif — atamani toping', term: 'Atama — ta’rifini toping', cat: 'Atama — bo‘limini toping' }
function makeQuestions(n = 40) {
  const terms = db.prepare('SELECT term, definition, category FROM terms WHERE active=1').all()
  const cats = [...new Set(terms.map((t) => t.category))]
  const qs = []
  let pool = []
  while (qs.length < n) {
    if (!pool.length) pool = shuffle(terms)
    const t = pool.pop()
    const r = Math.random()
    const type = r < 0.45 ? 'def' : r < 0.75 ? 'cat' : 'term'
    const others = shuffle(terms.filter((x) => x.term !== t.term))
    let word, correct, wrongs
    if (type === 'def') { word = t.definition; correct = t.term; wrongs = others.slice(0, 3).map((o) => o.term) }
    else if (type === 'term') { word = t.term; correct = t.definition; wrongs = others.filter((o) => o.category === t.category).concat(others).slice(0, 3).map((o) => o.definition) }
    else { word = t.term; correct = t.category; wrongs = shuffle(cats.filter((c) => c !== t.category)).slice(0, 3) }
    const options = shuffle([correct, ...wrongs])
    qs.push({ type, label: LABELS[type], word, options, correct: options.indexOf(correct) })
  }
  return qs
}

// ---------- Bot ("Ustoz") ----------
// Bot o'yinchi yutgan sari kuchayadi (0.55 → 0.80 aniqlik), shunda yangi boshlovchi ham, kuchli o'yinchi ham zerikmaydi
function botPlan(uid) {
  const wins = db.prepare(`SELECT COUNT(*) c FROM duels WHERE host_id=? AND mode='bot' AND status='finished' AND winner='host' AND reason!='forfeit'`).get(uid).c
  const acc = 0.55 + Math.min(0.25, wins * 0.025) + (Math.random() - 0.5) * 0.06
  let t = 0
  return Array.from({ length: 40 }, () => { t += 2600 + Math.random() * 3600; return { t: Math.round(t), ok: Math.random() < acc } })
}
function botCounts(d, now) {
  const plan = JSON.parse(d.bot_plan || '[]')
  const e = Math.max(0, Math.min(now, d.end_at) - d.start_at)
  let s = 0, w = 0
  for (const ev of plan) if (ev.t <= e) ev.ok ? s++ : w++
  return { s, w }
}

// ---------- Hisob-kitob ----------
function dailyPoints(uid) {
  return db.prepare(`SELECT COALESCE(SUM(CASE WHEN host_id=@u THEN host_points ELSE 0 END),0)
    + COALESCE(SUM(CASE WHEN guest_id=@u THEN guest_points ELSE 0 END),0) AS p FROM duels
    WHERE (host_id=@u OR guest_id=@u) AND status='finished' AND date(finished_at/1000,'unixepoch','+5 hours')=@d`).get({ u: uid, d: todayStr() }).p
}
function award(uid, raw) {
  if (!uid || raw <= 0) return 0
  const pts = Math.max(0, Math.min(raw, dailyCap() - dailyPoints(uid)))
  if (pts) db.prepare('UPDATE users SET points = points + ? WHERE id=?').run(pts, uid)
  return pts
}
function finalize(d, hs, gs, hw, gw, forfeit = null) {
  const winner = forfeit ? (forfeit === 'host' ? 'guest' : 'host') : hs > gs ? 'host' : gs > hs ? 'guest' : 'draw'
  const raw = (side, score) => (forfeit === side ? 0 : score * PER_CORRECT + (winner === side ? WIN_BONUS : winner === 'draw' ? DRAW_BONUS : 0))
  db.transaction(() => {
    const hp = award(d.host_id, raw('host', hs))
    const gp = d.mode === 'friend' ? award(d.guest_id, raw('guest', gs)) : 0
    db.prepare(`UPDATE duels SET status='finished', winner=?, reason=?, finished_at=?, host_score=?, guest_score=?, host_wrong=?, guest_wrong=?, host_points=?, guest_points=? WHERE id=?`)
      .run(winner, forfeit ? 'forfeit' : hs - gs >= WIN_DIFF || gs - hs >= WIN_DIFF ? 'rope' : 'time', Date.now(), hs, gs, hw, gw, hp, gp, d.id)
  })()
  recordActivity(d.host_id, 'duel', d.id)
  if (d.guest_id) recordActivity(d.guest_id, 'duel', d.id)
}

// Har so'rovda holatni yangilaydi (kutish muddati, vaqt tugashi, arqon uzilishi)
function tick(id, now = Date.now()) {
  let d = get(id)
  if (!d) return null
  if (d.status === 'waiting' && now > d.created_at + lobby() * 1000) {
    db.prepare(`UPDATE duels SET status='expired' WHERE id=?`).run(id)
    return get(id)
  }
  if (d.status === 'active' && now >= d.start_at) {
    const bot = d.mode === 'bot' ? botCounts(d, now) : null
    const gs = bot ? bot.s : d.guest_score, gw = bot ? bot.w : d.guest_wrong
    if (now >= d.end_at || Math.abs(d.host_score - gs) >= WIN_DIFF) {
      finalize(d, d.host_score, gs, d.host_wrong, gw)
      d = get(id)
    } else if (d.mode === 'friend' && now - d.start_at > 4000) {
      // Do'st ilovani yopib ketgan bo'lsa, uni mag'lub deb hisoblaymiz
      const away = (seen) => now - Math.max(seen, d.start_at) > AWAY_MS
      const forfeit = away(d.host_seen) ? 'host' : away(d.guest_seen) ? 'guest' : null
      if (forfeit) { finalize(d, d.host_score, gs, d.host_wrong, gw, forfeit); d = get(id) }
    }
  }
  return d
}

function view(d, uid, now = Date.now(), req) {
  const side = d.host_id === uid ? 'host' : 'guest'
  const opp = side === 'host' ? 'guest' : 'host'
  const bot = d.mode === 'bot'
  let oppScore = d[`${opp}_score`], oppWrong = d[`${opp}_wrong`]
  if (bot && d.status === 'active') { const c = botCounts(d, now); oppScore = c.s; oppWrong = c.w }
  const qs = JSON.parse(d.questions)
  const idx = d[`${side}_idx`]
  let question = null
  if (d.status === 'active' && now >= d.start_at && now < d.end_at && idx < qs.length) {
    const q = qs[idx]
    question = { n: idx, label: q.label, word: q.word, options: q.options }
  }
  let result = null
  if (d.status === 'finished') {
    result = {
      winner: d.winner === 'draw' ? 'draw' : d.winner === side ? 'me' : 'opponent',
      points: d[`${side}_points`], reason: d.reason,
      correct: d[`${side}_score`], wrong: d[`${side}_wrong`],
    }
  }
  const oppId = side === 'host' ? d.guest_id : d.host_id
  const oppSeen = d[`${opp}_seen`]
  const out = {
    id: d.id, mode: d.mode, status: d.status, now,
    startAt: d.start_at, endAt: d.end_at, lobbyEndsAt: d.created_at + lobby() * 1000,
    secs: secs(), winDiff: WIN_DIFF, awayMs: AWAY_MS,
    me: { name: nameOf(uid), score: d[`${side}_score`], wrong: d[`${side}_wrong`] },
    opponent: {
      name: bot ? 'Ustoz' : oppId ? nameOf(oppId) : null, score: oppScore, wrong: oppWrong, bot, joined: bot || !!oppId,
      away: !bot && d.status === 'active' && now - Math.max(oppSeen, d.start_at || 0) > 8000,
    },
    question, result,
  }
  if (d.mode === 'friend' && d.status === 'waiting' && side === 'host' && req) out.link = inviteLink(req, d.id)
  return out
}

function inviteLink(req, id) {
  const bot = req.app.locals.botUsername
  if (bot) {
    const short = process.env.APP_SHORT_NAME
    return short ? `https://t.me/${bot}/${short}?startapp=duel_${id}` : `https://t.me/${bot}?startapp=duel_${id}`
  }
  return `${req.protocol}://${req.get('host')}/?duel=${id}` // dev (Telegramsiz) sinov havolasi
}

// Foydalanuvchining boshqa ochiq duellarini yopadi (bir vaqtda bittadan ortiq bo'lmasin)
function closeOpen(uid) {
  const rows = db.prepare(`SELECT id FROM duels WHERE status IN ('waiting','active') AND (host_id=? OR guest_id=?)`).all(uid, uid)
  for (const { id } of rows) leave(id, uid)
}
function leave(id, uid) {
  const d = tick(id)
  if (!d) return null
  if (d.status === 'waiting') { if (d.host_id === uid) db.prepare(`UPDATE duels SET status='expired' WHERE id=?`).run(id) }
  else if (d.status === 'active') {
    const side = d.host_id === uid ? 'host' : d.guest_id === uid ? 'guest' : null
    if (side) {
      const now = Date.now()
      const bot = d.mode === 'bot' ? botCounts(d, now) : null
      finalize(d, d.host_score, bot ? bot.s : d.guest_score, d.host_wrong, bot ? bot.w : d.guest_wrong, side)
    }
  }
  return get(id)
}

// ---------- Marshrutlar ----------
router.post('/', (req, res) => {
  const mode = req.body?.mode
  if (!['bot', 'friend'].includes(mode)) return bad(res, 400, 'Rejim noto‘g‘ri.')
  closeOpen(req.user.id)
  const id = crypto.randomBytes(9).toString('base64url')
  const now = Date.now()
  const active = mode === 'bot'
  db.prepare(`INSERT INTO duels (id,mode,host_id,status,questions,bot_plan,created_at,start_at,end_at,host_seen) VALUES (?,?,?,?,?,?,?,?,?,?)`)
    .run(id, mode, req.user.id, active ? 'active' : 'waiting', JSON.stringify(makeQuestions()), active ? JSON.stringify(botPlan(req.user.id)) : null,
      now, active ? now + COUNTDOWN : null, active ? now + COUNTDOWN + secs() * 1000 : null, now)
  res.json(view(get(id), req.user.id, now, req))
})

router.post('/:id/join', (req, res) => {
  const d = tick(req.params.id)
  if (!d || d.mode !== 'friend') return bad(res, 404, 'Havola yaroqsiz yoki o‘yin topilmadi.', { code: 'NOT_FOUND' })
  if (d.host_id === req.user.id) return bad(res, 400, 'Bu sizning o‘z havolangiz. Uni do‘stingizga yuboring.', { code: 'OWN' })
  if (d.guest_id === req.user.id && d.status === 'active') return res.json(view(d, req.user.id))
  if (d.status === 'expired') return bad(res, 410, 'Havola muddati tugagan.', { code: 'EXPIRED' })
  if (d.status !== 'waiting') return bad(res, 409, 'Bu o‘yinga boshqa o‘yinchi qo‘shilgan yoki u tugagan.', { code: 'TAKEN' })
  closeOpen(req.user.id)
  const now = Date.now()
  const r = db.prepare(`UPDATE duels SET guest_id=?, status='active', start_at=?, end_at=?, guest_seen=?, host_seen=? WHERE id=? AND status='waiting' AND guest_id IS NULL`)
    .run(req.user.id, now + COUNTDOWN, now + COUNTDOWN + secs() * 1000, now, now + COUNTDOWN, d.id)
  if (!r.changes) return bad(res, 409, 'Bu o‘yinga boshqa o‘yinchi qo‘shilgan.', { code: 'TAKEN' })
  res.json(view(get(d.id), req.user.id, now))
})

const mine = (d, uid) => d && (d.host_id === uid || d.guest_id === uid)
// O'yinchining "tirikligini" belgilaydi (har bir so'rovda)
const touch = (id, uid, now) => {
  const d = get(id)
  if (!mine(d, uid)) return
  db.prepare(`UPDATE duels SET ${d.host_id === uid ? 'host' : 'guest'}_seen=? WHERE id=?`).run(now, id)
}

router.get('/:id', (req, res) => {
  const now = Date.now()
  touch(req.params.id, req.user.id, now)
  const d = tick(req.params.id, now)
  if (!mine(d, req.user.id)) return bad(res, 404, 'O‘yin topilmadi.')
  res.json(view(d, req.user.id, now, req))
})

router.post('/:id/answer', (req, res) => {
  const now = Date.now()
  touch(req.params.id, req.user.id, now)
  let d = tick(req.params.id, now)
  if (!mine(d, req.user.id)) return bad(res, 404, 'O‘yin topilmadi.')
  if (d.status !== 'active' || now < d.start_at || now > d.end_at + 400) return res.json({ correct: false, correctIndex: -1, late: true, ...view(d, req.user.id, now) })
  const side = d.host_id === req.user.id ? 'host' : 'guest'
  const { index, choice } = req.body || {}
  const idx = d[`${side}_idx`]
  if (index !== idx) return bad(res, 409, 'Savol tartibi mos kelmadi.')
  if (!Number.isInteger(choice) || choice < -1 || choice > 3) return bad(res, 400, 'Variant noto‘g‘ri.')
  if (now - d[`${side}_last`] < MIN_GAP) return bad(res, 429, 'Juda tez.')
  const q = JSON.parse(d.questions)[idx]
  if (!q) return bad(res, 409, 'Savollar tugadi.')
  const ok = choice === q.correct
  db.prepare(`UPDATE duels SET ${side}_idx=${side}_idx+1, ${side}_score=${side}_score+?, ${side}_wrong=${side}_wrong+?, ${side}_last=? WHERE id=?`)
    .run(ok ? 1 : 0, ok ? 0 : 1, now, d.id)
  recordAnswer(req.user.id, ok)
  d = tick(d.id, now)
  res.json({ correct: ok, correctIndex: q.correct, ...view(d, req.user.id, now) })
})

router.post('/:id/leave', (req, res) => {
  const d = get(req.params.id)
  if (!mine(d, req.user.id)) return bad(res, 404, 'O‘yin topilmadi.')
  res.json(view(leave(d.id, req.user.id), req.user.id))
})

export function duelStats(uid) {
  const r = db.prepare(`SELECT COUNT(*) played,
    COALESCE(SUM(CASE WHEN (host_id=@u AND winner='host') OR (guest_id=@u AND winner='guest') THEN 1 ELSE 0 END), 0) won
    FROM duels WHERE (host_id=@u OR guest_id=@u) AND status='finished'`).get({ u: uid })
  return { played: r.played, won: r.won }
}

// Eski, tugallanmagan duellarni tozalash (soatiga bir marta)
export function cleanupDuels() {
  const now = Date.now()
  db.prepare(`UPDATE duels SET status='expired' WHERE status='waiting' AND created_at < ?`).run(now - lobby() * 1000 * 2)
  db.prepare(`DELETE FROM duels WHERE status IN ('expired','waiting') AND created_at < ?`).run(now - 24 * 3600 * 1000)
  for (const { id } of db.prepare(`SELECT id FROM duels WHERE status='active' AND end_at < ?`).all(now - 60000)) tick(id, now)
}
export default router
