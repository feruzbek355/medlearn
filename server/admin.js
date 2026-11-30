// Admin panel API (/admin-api). Kirish: parol (ADMIN_PASSWORD) yoki Telegram (ADMIN_IDS ro'yxatidagi ID).
// Sessiya: HttpOnly + SameSite=Strict cookie, 12 soat. O'zgartiruvchi so'rovlarda X-Admin: 1 sarlavhasi shart (CSRF himoyasi).
import express from 'express'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Markup } from 'telegraf'
import { db } from './db.js'
import { verifyInitData, todayStr, adminIds, isAdminId } from './auth.js'
import { allSettings, setSettings } from './settings.js'
import { grantPro, plans } from './billing.js'
import { cases as seedCases } from './seed/cases.js'
import { models as seedModels } from './seed/models.js'
import { MODEL_CATEGORY_NAMES } from './seed/model-categories.js'

const router = express.Router()
const bad = (res, code, error) => res.status(code).json({ error })

// ---------- Sessiya ----------
const secret = crypto.createHash('sha256').update(process.env.ADMIN_SECRET || `${process.env.BOT_TOKEN || ''}|${process.env.ADMIN_PASSWORD || ''}|` + (process.env.BOT_TOKEN || process.env.ADMIN_PASSWORD ? 'v1' : crypto.randomBytes(16).toString('hex'))).digest()
const mac = (body) => crypto.createHmac('sha256', secret).update(body).digest('base64url')
const TTL = 12 * 3600 * 1000
const sign = (sub) => { const body = Buffer.from(JSON.stringify({ sub, exp: Date.now() + TTL })).toString('base64url'); return `${body}.${mac(body)}` }
function verify(tok) {
  if (!tok || !tok.includes('.')) return null
  const [body, m] = tok.split('.')
  const good = Buffer.from(mac(body)), got = Buffer.from(m)
  if (good.length !== got.length || !crypto.timingSafeEqual(good, got)) return null
  try { const p = JSON.parse(Buffer.from(body, 'base64url').toString()); return p.exp > Date.now() ? p : null } catch { return null }
}
const parseCookies = (h = '') => Object.fromEntries(h.split(';').map((c) => c.trim().split('=')).filter((x) => x[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]))
const adminPassword = () => process.env.ADMIN_PASSWORD || (process.env.DEV_AUTH === '1' ? 'admin' : '')
const hash = (x) => crypto.createHash('sha256').update(String(x)).digest()
const attempts = new Map()

router.post('/login', (req, res) => {
  const ip = req.ip || 'x', now = Date.now()
  const a = attempts.get(ip)
  if (a && now < a.reset && a.n >= 8) return bad(res, 429, 'Juda ko‘p urinish. 10 daqiqadan keyin qayta urinib ko‘ring.')
  let sub = null
  const { password, initData } = req.body || {}
  if (initData && process.env.BOT_TOKEN) {
    const u = verifyInitData(initData, process.env.BOT_TOKEN)
    if (u && isAdminId(u.id)) sub = `tg:${u.id}`
  } else if (typeof password === 'string' && adminPassword() && crypto.timingSafeEqual(hash(password), hash(adminPassword()))) sub = 'password'
  if (!sub) {
    attempts.set(ip, !a || now > a.reset ? { n: 1, reset: now + 600000 } : { n: a.n + 1, reset: a.reset })
    if (!adminPassword() && !adminIds().length) return bad(res, 503, 'Admin panel sozlanmagan: .env da ADMIN_PASSWORD yoki ADMIN_IDS ni kiriting.')
    return bad(res, 401, 'Parol noto‘g‘ri yoki sizda admin huquqi yo‘q.')
  }
  attempts.delete(ip)
  const secure = req.secure || req.get('x-forwarded-proto') === 'https'
  res.setHeader('Set-Cookie', `adm=${sign(sub)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${TTL / 1000}${secure ? '; Secure' : ''}`)
  db.prepare('INSERT INTO admin_log (admin,action,target,detail) VALUES (?,?,?,?)').run(sub, 'login', '', req.ip || '')
  res.json({ ok: true, admin: sub })
})
router.post('/logout', (_req, res) => { res.setHeader('Set-Cookie', 'adm=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'); res.json({ ok: true }) })

router.use((req, res, next) => {
  const s = verify(parseCookies(req.get('cookie')).adm)
  if (!s) return bad(res, 401, 'Kirish talab qilinadi.')
  if (req.method !== 'GET' && req.get('x-admin') !== '1') return bad(res, 403, 'Noto‘g‘ri so‘rov.')
  req.admin = { sub: s.sub }
  next()
})
router.get('/me', (req, res) => res.json({ admin: req.admin.sub }))

// ---------- Yordamchilar ----------
// Og'ir (butun jadvalni sanaydigan) so'rovlar natijasini qisqa muddat saqlaydi — panel har safar bazani qiynamaydi
const memoStore = new Map()
const memo = (key, ttlMs, fn) => { const h = memoStore.get(key), now = Date.now(); if (h && now - h.t < ttlMs) return h.v; const v = fn(); memoStore.set(key, { t: now, v }); return v }
const invalidate = () => memoStore.clear()
const audit = (req, action, target = '', detail = '') => (invalidate(),
  db.prepare('INSERT INTO admin_log (admin,action,target,detail) VALUES (?,?,?,?)').run(req.admin.sub, action, String(target), typeof detail === 'string' ? detail : JSON.stringify(detail).slice(0, 500)))
const paging = (req) => { const per = Math.min(100, Math.max(1, Number(req.query.per) || 25)); const page = Math.max(1, Number(req.query.page) || 1); return { per, page, off: (page - 1) * per } }
const str = (v, min, max, label) => { const t = typeof v === 'string' ? v.trim() : ''; if (t.length < min || t.length > max) throw new Error(`${label}: ${min}–${max} belgi bo‘lishi kerak`); return t }
const intIn = (v, min, max, label) => { const n = Number(v); if (!Number.isInteger(n) || n < min || n > max) throw new Error(`${label}: ${min}–${max} orasida butun son bo‘lishi kerak`); return n }
const fullName = (u) => u.display_name || [u.first_name, u.last_name].filter(Boolean).join(' ') || u.username || `ID ${u.id}`
const wrap = (fn) => (req, res) => { try { fn(req, res) } catch (e) { if (e.message?.includes('UNIQUE')) return bad(res, 409, 'Bunday yozuv allaqachon mavjud.'); bad(res, e.status || 400, e.message) } }
const slugify = (t) => t.toLowerCase().replace(/[‘’ʻʼ']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'item'
const uniqueSlug = (table, base) => { let s = base, i = 2; while (db.prepare(`SELECT 1 FROM ${table} WHERE slug=?`).get(s)) s = `${base}-${i++}`; return s }
const days = (n) => Array.from({ length: n }, (_, i) => todayStr(new Date(Date.now() - (n - 1 - i) * 864e5)))
const series = (rows, ds) => { const m = Object.fromEntries(rows.map((r) => [r.d, r.c])); return ds.map((d) => m[d] || 0) }

// ---------- Boshqaruv paneli ----------
router.get('/stats', (_req, res) => res.json(memo('stats', 30000, buildStats)))
function buildStats() {
  const t = todayStr(), d7 = todayStr(new Date(Date.now() - 6 * 864e5))
  const one = (sql, ...a) => db.prepare(sql).get(...a).c
  const ds = days(30)
  const byDay = (sql) => db.prepare(sql).all()
  const from = `datetime('${ds[0]}','-5 hours')`, fromMs = new Date(ds[0] + 'T00:00:00+05:00').getTime()
  return {
    users: {
      total: one('SELECT COUNT(*) c FROM users'),
      today: one(`SELECT COUNT(*) c FROM users WHERE created_at >= datetime(?,'-5 hours')`, t),
      week: one(`SELECT COUNT(*) c FROM users WHERE created_at >= datetime(?,'-5 hours')`, d7),
      activeToday: one('SELECT COUNT(*) c FROM users WHERE last_active=?', t),
      activeWeek: one('SELECT COUNT(*) c FROM users WHERE last_active>=?', d7),
      pro: one('SELECT COUNT(*) c FROM users WHERE pro_until>=?', t),
      banned: one('SELECT COUNT(*) c FROM users WHERE banned=1'),
      points: one('SELECT COALESCE(SUM(points),0) c FROM users'),
    },
    content: {
      cases: one('SELECT COUNT(*) c FROM cases WHERE active=1'), terms: one('SELECT COUNT(*) c FROM terms WHERE active=1'),
      questions: one('SELECT COUNT(*) c FROM quick_questions WHERE active=1'), models: one('SELECT COUNT(*) c FROM models WHERE active=1'),
    },
    activity: {
      casesDone: one(`SELECT COUNT(*) c FROM case_progress WHERE status='done'`),
      sessions: one('SELECT COUNT(*) c FROM game_sessions WHERE answered>0'),
      duels: one(`SELECT COUNT(*) c FROM duels WHERE status='finished'`),
      feedbackNew: one(`SELECT COUNT(*) c FROM feedback WHERE status='new'`),
    },
    revenue: {
      stars: one('SELECT COALESCE(SUM(stars),0) c FROM payments'), count: one('SELECT COUNT(*) c FROM payments'),
      stars30: one(`SELECT COALESCE(SUM(stars),0) c FROM payments WHERE created_at >= datetime(?,'-5 hours')`, ds[0]),
    },
    days: ds,
    series: {
      registrations: series(byDay(`SELECT date(created_at,'+5 hours') d, COUNT(*) c FROM users WHERE created_at >= ${from} GROUP BY d`), ds),
      cases: series(byDay(`SELECT date(completed_at,'+5 hours') d, COUNT(*) c FROM case_progress WHERE completed_at >= ${from} GROUP BY d`), ds),
      games: series(byDay(`SELECT date(created_at,'+5 hours') d, COUNT(*) c FROM game_sessions WHERE answered>0 AND created_at >= ${from} GROUP BY d`), ds),
      duels: series(byDay(`SELECT date(finished_at/1000,'unixepoch','+5 hours') d, COUNT(*) c FROM duels WHERE status='finished' AND finished_at >= ${fromMs} GROUP BY d`), ds),
      revenue: series(byDay(`SELECT date(created_at,'+5 hours') d, SUM(stars) c FROM payments WHERE created_at >= ${from} GROUP BY d`), ds),
    },
    topCases: db.prepare(`SELECT c.id, c.title, COUNT(p.user_id) done, COALESCE(ROUND(AVG(p.best_pct)),0) avg FROM cases c
      LEFT JOIN case_progress p ON p.case_id=c.id AND p.status='done' WHERE c.active=1 GROUP BY c.id ORDER BY done DESC, c.id LIMIT 5`).all(),
    topUsers: db.prepare('SELECT id, first_name, last_name, display_name, username, points FROM users ORDER BY points DESC LIMIT 5').all().map((u) => ({ id: u.id, name: fullName(u), points: u.points })),
  }
}

// ---------- Foydalanuvchilar ----------
const SORTS = { points: 'points DESC', created: 'created_at DESC', active: 'last_active DESC', streak: 'streak DESC', name: 'first_name COLLATE NOCASE' }
const userRow = (u, t = todayStr()) => ({
  id: u.id, name: fullName(u), username: u.username, points: u.points, streak: u.streak, last_active: u.last_active, created_at: u.created_at,
  pro: !!u.pro_until && u.pro_until >= t, pro_until: u.pro_until, banned: !!u.banned, ban_reason: u.ban_reason,
  course: u.course, university: u.university, faculty: u.faculty, phone: u.phone, chat_ok: !!u.chat_ok, casesDone: u.casesDone ?? undefined,
})
function userQuery(req) {
  const q = String(req.query.q || '').trim(), where = [], p = { t: todayStr(), d7: todayStr(new Date(Date.now() - 6 * 864e5)) }
  if (q) {
    const uname = q.replace(/^@/, '')
    // Tez yo'l: aniq ID yoki username (indeks orqali). Topilmasa — barcha ustunlar bo'yicha to'liq qidiruv.
    if (/^\d{3,15}$/.test(q) && db.prepare('SELECT 1 FROM users WHERE id=?').get(Number(q))) { where.push('u.id=@id'); p.id = Number(q) }
    else if (/^[A-Za-z0-9_]{3,32}$/.test(uname) && db.prepare('SELECT 1 FROM users WHERE username LIKE ? LIMIT 1').get(uname + '%')) { where.push('u.username LIKE @pfx'); p.pfx = uname + '%' }
    else { where.push('(CAST(u.id AS TEXT)=@q OR u.username LIKE @l OR u.first_name LIKE @l OR u.last_name LIKE @l OR u.display_name LIKE @l OR u.university LIKE @l OR u.phone LIKE @l)'); p.q = q; p.l = `%${q}%` }
  }
  const f = req.query.filter
  if (f === 'pro') where.push('u.pro_until >= @t'); else if (f === 'free') where.push('(u.pro_until IS NULL OR u.pro_until < @t)')
  else if (f === 'banned') where.push('u.banned=1'); else if (f === 'active7') where.push('u.last_active >= @d7'); else if (f === 'new7') where.push(`u.created_at >= datetime(@d7,'-5 hours')`)
  return { w: where.length ? 'WHERE ' + where.join(' AND ') : '', p, order: SORTS[req.query.sort] || SORTS.created }
}
router.get('/users', (req, res) => {
  const { per, page, off } = paging(req), { w, p, order } = userQuery(req)
  const total = db.prepare(`SELECT COUNT(*) c FROM users u ${w}`).get(p).c
  const rows = db.prepare(`SELECT u.*, (SELECT COUNT(*) FROM case_progress cp WHERE cp.user_id=u.id AND cp.status='done') casesDone FROM users u ${w} ORDER BY ${order} LIMIT ${per} OFFSET ${off}`).all(p)
  res.json({ total, page, per, rows: rows.map((u) => userRow(u, p.t)) })
})
// CSV: qatorlar oqim (stream) bilan yoziladi — foydalanuvchilar soni qancha bo'lmasin, server xotirasi to'lmaydi
router.get('/export/users.csv', (req, res) => {
  const { w, p, order } = userQuery(req)
  const esc = (v) => { let s = v == null ? '' : String(v); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"` } // CSV-injection himoyasi
  const head = ['id', 'ism', 'username', 'ball', 'streak', 'keyslar', 'pro_gacha', 'bloklangan', 'kurs', 'oliygoh', 'fakultet', 'telefon', 'oxirgi_faollik', 'royxatdan_otgan']
  res.setHeader('Content-Type', 'text/csv; charset=utf-8'); res.setHeader('Content-Disposition', 'attachment; filename="users.csv"')
  res.write('\ufeff' + head.join(',') + '\r\n')
  let n = 0
  for (const u of db.prepare(`SELECT u.*, (SELECT COUNT(*) FROM case_progress cp WHERE cp.user_id=u.id AND cp.status='done') casesDone FROM users u ${w} ORDER BY ${order}`).iterate(p)) {
    res.write([u.id, fullName(u), u.username, u.points, u.streak, u.casesDone, u.pro_until, u.banned ? 'ha' : '', u.course, u.university, u.faculty, u.phone, u.last_active, u.created_at].map(esc).join(',') + '\r\n')
    n++
  }
  audit(req, 'export_users', '', `${n} ta`)
  res.end()
})
router.get('/users/:id', (req, res) => {
  const u = db.prepare('SELECT * FROM users WHERE id=?').get(req.params.id)
  if (!u) return bad(res, 404, 'Foydalanuvchi topilmadi.')
  const progressTotal = db.prepare('SELECT COUNT(*) c FROM case_progress WHERE user_id=?').get(u.id).c
  const games = db.prepare('SELECT game, COUNT(*) n, SUM(correct) ok, SUM(answered) tot, SUM(points) pts FROM game_sessions WHERE user_id=? AND answered>0 GROUP BY game').all(u.id)
  const duelsTotal = db.prepare(`SELECT COUNT(*) c FROM duels WHERE (host_id=? OR guest_id=?) AND status='finished'`).get(u.id, u.id).c
  const duels = db.prepare(`SELECT d.id, d.mode, d.status, d.winner, d.host_id, d.host_score, d.guest_score, d.created_at FROM duels d WHERE (d.host_id=? OR d.guest_id=?) AND d.status='finished' ORDER BY d.created_at DESC LIMIT 8`).all(u.id, u.id)
    .map((d) => ({ ...d, won: (d.host_id === u.id && d.winner === 'host') || (d.host_id !== u.id && d.winner === 'guest'), me: d.host_id === u.id ? d.host_score : d.guest_score, opp: d.host_id === u.id ? d.guest_score : d.host_score }))
  const payments = db.prepare('SELECT charge_id, plan, stars, created_at FROM payments WHERE user_id=? ORDER BY created_at DESC LIMIT 20').all(u.id)
  const bookmarks = db.prepare('SELECT kind, COUNT(*) n FROM bookmarks WHERE user_id=? GROUP BY kind').all(u.id)
  res.json({ user: userRow(u), progress: userProgress(u.id, 0, 10), progressTotal, games, duels, duelsTotal, payments, bookmarks, settings: JSON.parse(u.settings || '{}') })
})
const userProgress = (id, off, per) => db.prepare(`SELECT c.title, p.status, p.step, p.best_pct, p.awarded, p.completed_at FROM case_progress p JOIN cases c ON c.id=p.case_id WHERE p.user_id=? ORDER BY p.updated_at DESC LIMIT ${per} OFFSET ${off}`).all(id)
// "Yana ko'rsatish" uchun: keyslar progressi sahifalab
router.get('/users/:id/progress', (req, res) => {
  const { per, page, off } = paging(req)
  res.json({ page, per, total: db.prepare('SELECT COUNT(*) c FROM case_progress WHERE user_id=?').get(req.params.id).c, rows: userProgress(req.params.id, off, per) })
})
router.patch('/users/:id', wrap((req, res) => {
  const id = Number(req.params.id), u = db.prepare('SELECT * FROM users WHERE id=?').get(id)
  if (!u) return bad(res, 404, 'Foydalanuvchi topilmadi.')
  const b = req.body || {}, sets = {}, log = []
  for (const [k, max] of [['display_name', 60], ['course', 40], ['university', 100], ['faculty', 100]]) if (typeof b[k] === 'string') { sets[k] = b[k].trim().slice(0, max); log.push(k) }
  if (typeof b.phone === 'string') { if (b.phone && !/^\+?[0-9 ()-]{7,20}$/.test(b.phone)) throw new Error('Telefon formati noto‘g‘ri'); sets.phone = b.phone.trim() }
  if (b.points_set !== undefined) { sets.points = intIn(b.points_set, 0, 10_000_000, 'Ball'); log.push(`ball=${sets.points}`) }
  if (b.points_delta !== undefined) { const dlt = intIn(b.points_delta, -1_000_000, 1_000_000, 'Ball o‘zgarishi'); sets.points = Math.max(0, u.points + dlt); log.push(`ball ${dlt > 0 ? '+' : ''}${dlt}`) }
  if (b.streak_set !== undefined) sets.streak = intIn(b.streak_set, 0, 10000, 'Streak')
  if (typeof b.banned === 'boolean') {
    if (b.banned && isAdminId(id)) throw new Error('Adminni bloklab bo‘lmaydi')
    sets.banned = b.banned ? 1 : 0; sets.ban_reason = b.banned ? String(b.ban_reason || '').slice(0, 200) : null; log.push(b.banned ? 'bloklandi' : 'blokdan chiqarildi')
  }
  db.transaction(() => {
    const keys = Object.keys(sets)
    if (keys.length) db.prepare(`UPDATE users SET ${keys.map((k) => `${k}=@${k}`).join(',')} WHERE id=@id`).run({ ...sets, id })
    if (b.pro_revoke) { db.prepare('UPDATE users SET pro_until=NULL WHERE id=?').run(id); log.push('Pro bekor') }
    else if (b.pro_days !== undefined) { const n = intIn(b.pro_days, 1, 3650, 'Pro kunlari'); const until = grantPro(id, null, null, 0, n); log.push(`Pro +${n} kun (${until} gacha)`) }
    else if (b.pro_until !== undefined) { if (!/^\d{4}-\d{2}-\d{2}$/.test(b.pro_until)) throw new Error('Sana YYYY-MM-DD formatida bo‘lishi kerak'); db.prepare('UPDATE users SET pro_until=? WHERE id=?').run(b.pro_until, id); log.push(`Pro=${b.pro_until}`) }
  })()
  audit(req, 'user_update', id, log.join(', '))
  res.json({ user: userRow(db.prepare('SELECT * FROM users WHERE id=?').get(id)) })
}))
router.post('/users/:id/reset', wrap((req, res) => {
  const id = Number(req.params.id), what = Array.isArray(req.body?.what) ? req.body.what : []
  if (!db.prepare('SELECT 1 FROM users WHERE id=?').get(id)) return bad(res, 404, 'Foydalanuvchi topilmadi.')
  db.transaction(() => {
    if (what.includes('progress')) { db.prepare('DELETE FROM case_progress WHERE user_id=?').run(id); db.prepare('DELETE FROM game_sessions WHERE user_id=?').run(id) }
    if (what.includes('points')) db.prepare('UPDATE users SET points=0 WHERE id=?').run(id)
    if (what.includes('streak')) db.prepare('UPDATE users SET streak=0, last_active=NULL WHERE id=?').run(id)
    if (what.includes('bookmarks')) db.prepare('DELETE FROM bookmarks WHERE user_id=?').run(id)
  })()
  audit(req, 'user_reset', id, what.join(','))
  res.json({ ok: true })
}))
router.delete('/users/:id', (req, res) => {
  const id = Number(req.params.id)
  if (isAdminId(id)) return bad(res, 400, 'Adminni o‘chirib bo‘lmaydi.')
  const r = db.prepare('DELETE FROM users WHERE id=?').run(id)
  if (!r.changes) return bad(res, 404, 'Foydalanuvchi topilmadi.')
  audit(req, 'user_delete', id); res.json({ ok: true })
})
router.post('/users/:id/message', wrap(async (req, res) => {
  const text = str(req.body?.text, 1, 3500, 'Xabar'), bot = req.app.locals.bot
  if (!bot) return bad(res, 503, 'Bot ishga tushirilmagan (BOT_TOKEN kerak).')
  bot.telegram.sendMessage(req.params.id, text).then(() => { audit(req, 'user_message', req.params.id, text.slice(0, 100)); res.json({ ok: true }) })
    .catch((e) => bad(res, 502, `Yuborib bo‘lmadi: ${e.description || e.message}`))
}))

// ---------- Keyslar ----------
const ICONS = ['lungs', 'heart', 'stomach', 'brain', 'kidney'], COLORS = ['blue', 'purple', 'red', 'green'], LEVELS = ['Oson', 'O‘rtacha', 'Murakkab']
const seededCaseSlugs = new Set(seedCases.map((c) => c.slug)), seededModelSlugs = new Set(seedModels.map((m) => m.slug))
function cleanCase(b) {
  const level = String(b.level || '').replace(/['’ʻ]/g, '‘')
  if (!LEVELS.includes(level)) throw new Error('Qiyinlik: Oson, O‘rtacha yoki Murakkab')
  if (!ICONS.includes(b.icon)) throw new Error('Ikonka noto‘g‘ri')
  if (!COLORS.includes(b.color)) throw new Error('Rang noto‘g‘ri')
  if (!Array.isArray(b.steps) || b.steps.length < 1 || b.steps.length > 15) throw new Error('Savollar soni 1 dan 15 gacha bo‘lishi kerak')
  const steps = b.steps.map((s, i) => {
    const options = Array.isArray(s.options) ? s.options.map((o) => String(o ?? '').trim()) : []
    if (options.length !== 4 || options.some((o) => !o || o.length > 200)) throw new Error(`${i + 1}-savol: 4 ta to‘ldirilgan variant kerak (har biri ≤200 belgi)`)
    if (new Set(options.map((o) => o.toLowerCase())).size !== 4) throw new Error(`${i + 1}-savol: variantlar takrorlanmasligi kerak`)
    return { q: str(s.q, 3, 300, `${i + 1}-savol matni`), options, correct: intIn(s.correct, 0, 3, `${i + 1}-savol to‘g‘ri javobi`), explain: str(s.explain ?? '', 0, 600, `${i + 1}-savol izohi`) }
  })
  return { title: str(b.title, 2, 120, 'Sarlavha'), organ: str(b.organ, 2, 60, 'Tizim'), icon: b.icon, color: b.color, duration: str(b.duration || '5 daqiqa', 1, 30, 'Davomiylik'), level,
    reward: intIn(b.reward, 10, 1000, 'Ball'), pro: b.pro ? 1 : 0, intro: str(b.intro, 10, 1500, 'Keys matni'), steps: JSON.stringify(steps), active: b.active === false ? 0 : 1 }
}
const caseOut = (r) => ({ ...r, steps: JSON.parse(r.steps), pro: !!r.pro, active: !!r.active, seeded: seededCaseSlugs.has(r.slug) })
router.get('/cases', (req, res) => {
  const { per, page, off } = paging(req), q = `%${String(req.query.q || '').trim()}%`, where = ['(c.title LIKE @q OR c.organ LIKE @q)'], p = { q }
  if (req.query.organ) { where.push('c.organ=@organ'); p.organ = req.query.organ }
  if (req.query.state === 'hidden') where.push('c.active=0'); else if (req.query.state === 'pro') where.push('c.pro=1'); else if (req.query.state === 'visible') where.push('c.active=1')
  const w = 'WHERE ' + where.join(' AND ')
  const total = db.prepare(`SELECT COUNT(*) c FROM cases c ${w}`).get(p).c
  const rows = db.prepare(`SELECT c.id,c.slug,c.title,c.organ,c.icon,c.color,c.duration,c.level,c.reward,c.pro,c.active,json_array_length(c.steps) stepCount,
      (SELECT COUNT(*) FROM case_progress WHERE case_id=c.id) started,
      (SELECT COUNT(*) FROM case_progress WHERE case_id=c.id AND status='done') done,
      COALESCE((SELECT ROUND(AVG(best_pct)) FROM case_progress WHERE case_id=c.id AND status='done'),0) avg
    FROM cases c ${w} ORDER BY c.id DESC LIMIT ${per} OFFSET ${off}`).all(p)
  res.json({ total, page, per, rows: rows.map((r) => ({ ...r, pro: !!r.pro, active: !!r.active, seeded: seededCaseSlugs.has(r.slug) })),
    organs: db.prepare('SELECT DISTINCT organ FROM cases ORDER BY organ').all().map((r) => r.organ) })
})
router.get('/cases/:id', (req, res) => { const r = db.prepare('SELECT * FROM cases WHERE id=?').get(req.params.id); r ? res.json(caseOut(r)) : bad(res, 404, 'Topilmadi.') })
router.post('/cases', wrap((req, res) => {
  const c = cleanCase(req.body || {}), slug = uniqueSlug('cases', slugify(c.title))
  const id = db.prepare('INSERT INTO cases (slug,title,organ,icon,color,duration,level,reward,pro,intro,steps,active,edited) VALUES (@slug,@title,@organ,@icon,@color,@duration,@level,@reward,@pro,@intro,@steps,@active,1)').run({ ...c, slug }).lastInsertRowid
  audit(req, 'case_create', id, c.title); res.json({ id })
}))
router.put('/cases/:id', wrap((req, res) => {
  const old = db.prepare('SELECT * FROM cases WHERE id=?').get(req.params.id); if (!old) return bad(res, 404, 'Topilmadi.')
  const c = cleanCase(req.body || {})
  db.transaction(() => {
    db.prepare('UPDATE cases SET title=@title,organ=@organ,icon=@icon,color=@color,duration=@duration,level=@level,reward=@reward,pro=@pro,intro=@intro,steps=@steps,active=@active,edited=1 WHERE id=@id').run({ ...c, id: old.id })
    // Savollar o'zgargan bo'lsa, yarim qolgan urinishlarni boshidan boshlatamiz (indeks chegarasidan chiqib ketmasligi uchun)
    if (old.steps !== c.steps) db.prepare(`UPDATE case_progress SET step=0, correct=0 WHERE case_id=? AND (status='in_progress' OR replaying=1)`).run(old.id)
  })()
  audit(req, 'case_update', old.id, c.title); res.json({ ok: true })
}))
router.delete('/cases/:id', (req, res) => {
  const r = db.prepare('SELECT * FROM cases WHERE id=?').get(req.params.id); if (!r) return bad(res, 404, 'Topilmadi.')
  if (seededCaseSlugs.has(r.slug)) { db.prepare('UPDATE cases SET active=0, edited=1 WHERE id=?').run(r.id); audit(req, 'case_hide', r.id, r.title); return res.json({ hidden: true }) }
  db.prepare('DELETE FROM cases WHERE id=?').run(r.id); audit(req, 'case_delete', r.id, r.title); res.json({ deleted: true })
})

// ---------- Glossariy (terms) ----------
const cleanTerm = (b) => ({ term: str(b.term, 1, 80, 'Atama'), definition: str(b.definition, 3, 500, 'Ta’rif'), category: str(b.category || 'Umumiy', 1, 40, 'Bo‘lim') })
router.get('/terms', (req, res) => {
  const { per, page, off } = paging(req), q = `%${String(req.query.q || '').trim()}%`, cat = req.query.category || null
  const where = `WHERE (t.term LIKE @q OR t.definition LIKE @q) ${cat ? 'AND t.category=@cat' : ''}`
  const p = { q, ...(cat ? { cat } : {}) }
  const total = db.prepare(`SELECT COUNT(*) c FROM terms t ${where}`).get(p).c
  const rows = db.prepare(`SELECT t.*, (t.seed_key IS NOT NULL) seeded FROM terms t ${where} ORDER BY t.term COLLATE NOCASE LIMIT ${per} OFFSET ${off}`).all(p)
  res.json({ total, page, per, rows: rows.map((r) => ({ ...r, active: !!r.active, seeded: !!r.seeded })), categories: db.prepare('SELECT DISTINCT category FROM terms ORDER BY category').all().map((r) => r.category) })
})
router.post('/terms', wrap((req, res) => {
  const t = cleanTerm(req.body || {})
  const id = db.prepare('INSERT INTO terms (term,definition,category,edited) VALUES (?,?,?,1)').run(t.term, t.definition, t.category).lastInsertRowid
  audit(req, 'term_create', id, t.term); res.json({ id })
}))
router.put('/terms/:id', wrap((req, res) => {
  const t = cleanTerm(req.body || {}), r = db.prepare('UPDATE terms SET term=?, definition=?, category=?, active=?, edited=1 WHERE id=?').run(t.term, t.definition, t.category, req.body.active === false ? 0 : 1, req.params.id)
  if (!r.changes) return bad(res, 404, 'Topilmadi.'); audit(req, 'term_update', req.params.id, t.term); res.json({ ok: true })
}))
router.delete('/terms/:id', (req, res) => {
  const r = db.prepare('SELECT * FROM terms WHERE id=?').get(req.params.id); if (!r) return bad(res, 404, 'Topilmadi.')
  if (r.seed_key) { db.prepare('UPDATE terms SET active=0, edited=1 WHERE id=?').run(r.id); audit(req, 'term_hide', r.id, r.term); return res.json({ hidden: true }) }
  db.prepare('DELETE FROM terms WHERE id=?').run(r.id); db.prepare(`DELETE FROM bookmarks WHERE kind='term' AND ref=?`).run(String(r.id)); audit(req, 'term_delete', r.id, r.term); res.json({ deleted: true })
})
// Ommaviy import: har qator "atama | ta'rif | bo'lim" (yoki tab bilan ajratilgan)
router.post('/terms/import', wrap((req, res) => {
  const lines = String(req.body?.text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  if (!lines.length) throw new Error('Matn bo‘sh')
  if (lines.length > 1000) throw new Error('Bir martada 1000 tadan ko‘p qator mumkin emas')
  const ins = db.prepare('INSERT OR IGNORE INTO terms (term,definition,category,edited) VALUES (?,?,?,1)')
  let added = 0, skipped = 0; const errors = []
  db.transaction(() => lines.forEach((l, i) => {
    const parts = l.split(/\s*\|\s*|\t/)
    try { const t = cleanTerm({ term: parts[0], definition: parts[1], category: parts[2] }); ins.run(t.term, t.definition, t.category).changes ? added++ : skipped++ }
    catch (e) { errors.push(`${i + 1}-qator: ${e.message}`) }
  }))()
  audit(req, 'term_import', '', `${added} qo‘shildi, ${skipped} mavjud, ${errors.length} xato`)
  res.json({ added, skipped, errors: errors.slice(0, 20) })
}))

// ---------- Tezkor savollar ----------
const cleanQuick = (b) => {
  const w = Array.isArray(b.w) ? b.w.map((x) => String(x ?? '').trim()) : []
  const a = str(b.a, 1, 200, 'To‘g‘ri javob')
  if (w.length !== 3 || w.some((x) => !x || x.length > 200)) throw new Error('3 ta noto‘g‘ri variant kerak')
  if (new Set([a, ...w].map((x) => x.toLowerCase())).size !== 4) throw new Error('Variantlar takrorlanmasligi kerak')
  return { text: str(b.text, 5, 300, 'Savol'), a, w: JSON.stringify(w) }
}
router.get('/questions', (req, res) => {
  const { per, page, off } = paging(req), q = `%${String(req.query.q || '').trim()}%`
  const total = db.prepare('SELECT COUNT(*) c FROM quick_questions WHERE text LIKE ?').get(q).c
  const rows = db.prepare(`SELECT *, (seed_key IS NOT NULL) seeded FROM quick_questions WHERE text LIKE ? ORDER BY id DESC LIMIT ${per} OFFSET ${off}`).all(q)
  res.json({ total, page, per, rows: rows.map((r) => ({ ...r, w: JSON.parse(r.w), active: !!r.active, seeded: !!r.seeded })) })
})
router.post('/questions', wrap((req, res) => { const c = cleanQuick(req.body || {}); const id = db.prepare('INSERT INTO quick_questions (text,a,w,edited) VALUES (@text,@a,@w,1)').run(c).lastInsertRowid; audit(req, 'question_create', id, c.text); res.json({ id }) }))
router.put('/questions/:id', wrap((req, res) => {
  const c = cleanQuick(req.body || {}), r = db.prepare('UPDATE quick_questions SET text=@text, a=@a, w=@w, active=@active, edited=1 WHERE id=@id').run({ ...c, active: req.body.active === false ? 0 : 1, id: req.params.id })
  if (!r.changes) return bad(res, 404, 'Topilmadi.'); audit(req, 'question_update', req.params.id, c.text); res.json({ ok: true })
}))
router.delete('/questions/:id', (req, res) => {
  const r = db.prepare('SELECT * FROM quick_questions WHERE id=?').get(req.params.id); if (!r) return bad(res, 404, 'Topilmadi.')
  if (r.seed_key) { db.prepare('UPDATE quick_questions SET active=0, edited=1 WHERE id=?').run(r.id); audit(req, 'question_hide', r.id, r.text); return res.json({ hidden: true }) }
  db.prepare('DELETE FROM quick_questions WHERE id=?').run(r.id); audit(req, 'question_delete', r.id, r.text); res.json({ deleted: true })
})

// ---------- 3D modellar ----------
const MODEL_CATEGORIES = MODEL_CATEGORY_NAMES
const num3 = (v, label, def) => { if (v === undefined && def) return def; if (!Array.isArray(v) || v.length !== 3 || v.some((x) => !Number.isFinite(x))) throw new Error(`${label}: 3 ta son kerak [x,y,z]`); return v }
function cleanParts(parts) {
  if (!Array.isArray(parts) || parts.length < 1 || parts.length > 300) throw new Error('Qismlar soni 1 dan 300 gacha bo‘lishi kerak')
  return parts.map((p, i) => {
    const at = `${i + 1}-qism`, g = p.g || {}
    if (!/^#[0-9a-fA-F]{6}$/.test(p.c || '')) throw new Error(`${at}: rang #RRGGBB formatida bo‘lishi kerak`)
    let shape
    if (g.t === 'sph') { if (!(g.r > 0 && g.r <= 20)) throw new Error(`${at}: sfera radiusi (g.r) 0–20`); shape = { t: 'sph', r: g.r } }
    else if (g.t === 'cyl') { for (const k of ['rt', 'rb', 'h']) if (!(g[k] >= 0 && g[k] <= 20)) throw new Error(`${at}: silindr ${k} 0–20`); shape = { t: 'cyl', rt: g.rt, rb: g.rb, h: g.h } }
    else if (g.t === 'tube') {
      if (!Array.isArray(g.pts) || g.pts.length < 2 || g.pts.length > 60) throw new Error(`${at}: tube.pts 2–60 nuqta`)
      if (!(g.rad > 0 && g.rad <= 5)) throw new Error(`${at}: tube.rad 0–5`)
      shape = { t: 'tube', pts: g.pts.map((x) => num3(x, `${at} nuqta`)), rad: g.rad }
    } else throw new Error(`${at}: shakl turi sph, cyl yoki tube bo‘lishi kerak`)
    return { n: str(p.n, 1, 80, `${at} nomi`), i: str(p.i ?? '', 0, 400, `${at} izohi`), c: p.c, p: num3(p.p, `${at} joylashuvi`), s: num3(p.s, `${at} masshtabi`, [1, 1, 1]), r: num3(p.r, `${at} burilishi`, [0, 0, 0]), g: shape }
  })
}
const cleanModel = (b, requireParts) => {
  if (!MODEL_CATEGORIES.includes(b.category)) throw new Error('Kategoriya ro‘yxatdagilardan biri bo‘lishi kerak')
  return { name: str(b.name, 2, 60, 'Nomi'), category: b.category, emoji: str(b.emoji || '🫀', 1, 8, 'Emoji'), popular: b.popular ? 1 : 0, description: str(b.description, 5, 400, 'Tavsif'), active: b.active === false ? 0 : 1,
    parts: requireParts || b.parts !== undefined ? JSON.stringify(cleanParts(b.parts)) : undefined }
}
router.get('/models', (req, res) => {
  const { per, page, off } = paging(req), q = `%${String(req.query.q || '').trim()}%`, where = ['(name LIKE @q OR slug LIKE @q)'], p = { q }
  if (req.query.category) { where.push('category=@cat'); p.cat = req.query.category }
  const w = 'WHERE ' + where.join(' AND ')
  const total = db.prepare(`SELECT COUNT(*) c FROM models ${w}`).get(p).c
  const rows = db.prepare(`SELECT id,slug,name,category,emoji,popular,description,active,json_array_length(parts) partCount FROM models ${w} ORDER BY id DESC LIMIT ${per} OFFSET ${off}`).all(p)
  res.json({ total, page, per, rows: rows.map((r) => ({ ...r, popular: !!r.popular, active: !!r.active, seeded: seededModelSlugs.has(r.slug) })), categories: MODEL_CATEGORIES })
})
router.get('/models/:id', (req, res) => { const r = db.prepare('SELECT * FROM models WHERE id=?').get(req.params.id); r ? res.json({ ...r, parts: JSON.parse(r.parts), popular: !!r.popular, active: !!r.active }) : bad(res, 404, 'Topilmadi.') })
router.post('/models', wrap((req, res) => {
  const m = cleanModel(req.body || {}, true), slug = uniqueSlug('models', slugify(m.name))
  const id = db.prepare('INSERT INTO models (slug,name,category,emoji,popular,description,parts,active,edited) VALUES (@slug,@name,@category,@emoji,@popular,@description,@parts,@active,1)').run({ ...m, slug }).lastInsertRowid
  audit(req, 'model_create', id, m.name); res.json({ id })
}))
router.put('/models/:id', wrap((req, res) => {
  const old = db.prepare('SELECT * FROM models WHERE id=?').get(req.params.id); if (!old) return bad(res, 404, 'Topilmadi.')
  const m = cleanModel(req.body || {}, false)
  db.prepare(`UPDATE models SET name=@name, category=@category, emoji=@emoji, popular=@popular, description=@description, active=@active, parts=COALESCE(@parts, parts), edited=1 WHERE id=@id`).run({ ...m, parts: m.parts ?? null, id: old.id })
  audit(req, 'model_update', old.id, m.name); res.json({ ok: true })
}))
router.delete('/models/:id', (req, res) => {
  const r = db.prepare('SELECT * FROM models WHERE id=?').get(req.params.id); if (!r) return bad(res, 404, 'Topilmadi.')
  if (seededModelSlugs.has(r.slug)) { db.prepare('UPDATE models SET active=0, edited=1 WHERE id=?').run(r.id); audit(req, 'model_hide', r.id, r.name); return res.json({ hidden: true }) }
  db.prepare('DELETE FROM models WHERE id=?').run(r.id); audit(req, 'model_delete', r.id, r.name); res.json({ deleted: true })
})

// ---------- O'yinlar: duellar va sessiyalar ----------
router.get('/duels', (req, res) => {
  const { per, page, off } = paging(req), where = [], p = {}
  if (['waiting', 'active', 'finished', 'expired'].includes(req.query.status)) { where.push('d.status=@s'); p.s = req.query.status }
  if (['bot', 'friend'].includes(req.query.mode)) { where.push('d.mode=@m'); p.m = req.query.mode }
  const w = where.length ? 'WHERE ' + where.join(' AND ') : ''
  const total = db.prepare(`SELECT COUNT(*) c FROM duels d ${w}`).get(p).c
  const rows = db.prepare(`SELECT d.id,d.mode,d.status,d.winner,d.reason,d.created_at,d.host_id,d.guest_id,d.host_score,d.guest_score,d.host_wrong,d.guest_wrong,d.host_points,d.guest_points,
    h.first_name hf, h.display_name hd, h.username hu, g.first_name gf, g.display_name gd, g.username gu FROM duels d JOIN users h ON h.id=d.host_id LEFT JOIN users g ON g.id=d.guest_id ${w} ORDER BY d.created_at DESC LIMIT ${per} OFFSET ${off}`).all(p)
  const sum = memo('duelSum', 30000, () => db.prepare(`SELECT COUNT(*) total, SUM(status='finished') finished, SUM(mode='friend') friend, SUM(mode='bot') bot, SUM(reason='forfeit') forfeits FROM duels`).get())
  res.json({ total, page, per, summary: sum, rows: rows.map((d) => ({ id: d.id, mode: d.mode, status: d.status, winner: d.winner, reason: d.reason, at: d.created_at,
    host: { id: d.host_id, name: d.hd || d.hf || d.hu || d.host_id, score: d.host_score, wrong: d.host_wrong, points: d.host_points },
    guest: d.mode === 'bot' ? { name: 'Ustoz (bot)', score: d.guest_score, wrong: d.guest_wrong } : d.guest_id ? { id: d.guest_id, name: d.gd || d.gf || d.gu || d.guest_id, score: d.guest_score, wrong: d.guest_wrong, points: d.guest_points } : null })) })
})
router.get('/sessions', (req, res) => {
  const { per, page, off } = paging(req), g = ['terms', 'quick', 'tug', 'find3d'].includes(req.query.game) ? req.query.game : null
  const w = g ? 'WHERE s.game=@g AND s.answered>0' : 'WHERE s.answered>0', p = g ? { g } : {}
  const total = memo(`sessions:${g || 'all'}`, 30000, () => db.prepare(`SELECT COUNT(*) c FROM game_sessions s ${w}`).get(p).c)
  const rows = db.prepare(`SELECT s.id, s.game, s.answered, s.correct, s.points, s.finished, s.created_at, u.id uid, u.first_name, u.display_name, u.username FROM game_sessions s JOIN users u ON u.id=s.user_id ${w} ORDER BY s.created_at DESC LIMIT ${per} OFFSET ${off}`).all(p)
  const byGame = db.prepare('SELECT game, COUNT(*) n, SUM(correct) ok, SUM(answered) tot FROM game_sessions WHERE answered>0 GROUP BY game').all()
  res.json({ total, page, per, byGame, rows: rows.map((r) => ({ ...r, user: r.display_name || r.first_name || r.username || r.uid })) })
})

// ---------- To'lovlar ----------
router.get('/payments', (req, res) => {
  const { per, page, off } = paging(req)
  const total = db.prepare('SELECT COUNT(*) c FROM payments').get().c
  const rows = db.prepare(`SELECT p.charge_id, p.plan, p.stars, p.created_at, p.user_id, u.first_name, u.display_name, u.username FROM payments p LEFT JOIN users u ON u.id=p.user_id ORDER BY p.created_at DESC LIMIT ${per} OFFSET ${off}`).all()
  const byPlan = db.prepare('SELECT plan, COUNT(*) n, SUM(stars) stars FROM payments GROUP BY plan').all()
  res.json({ total, page, per, byPlan, totalStars: db.prepare('SELECT COALESCE(SUM(stars),0) s FROM payments').get().s, plans: Object.values(plans()),
    rows: rows.map((r) => ({ ...r, user: r.display_name || r.first_name || r.username || r.user_id })) })
})

// ---------- Fikr-mulohazalar ----------
router.get('/feedback', (req, res) => {
  const { per, page, off } = paging(req), st = ['new', 'resolved'].includes(req.query.status) ? req.query.status : null
  const w = st ? 'WHERE f.status=@st' : '', p = st ? { st } : {}
  const total = db.prepare(`SELECT COUNT(*) c FROM feedback f ${w}`).get(p).c
  const rows = db.prepare(`SELECT f.*, u.first_name, u.display_name, u.username FROM feedback f LEFT JOIN users u ON u.id=f.user_id ${w} ORDER BY f.id DESC LIMIT ${per} OFFSET ${off}`).all(p)
  res.json({ total, page, per, rows: rows.map((r) => ({ id: r.id, user_id: r.user_id, user: r.display_name || r.first_name || r.username || r.user_id, username: r.username, text: r.text, status: r.status, reply: r.reply, replied_at: r.replied_at, created_at: r.created_at })) })
})
router.patch('/feedback/:id', wrap((req, res) => {
  if (!['new', 'resolved'].includes(req.body?.status)) throw new Error('Holat noto‘g‘ri')
  const r = db.prepare('UPDATE feedback SET status=? WHERE id=?').run(req.body.status, req.params.id); if (!r.changes) return bad(res, 404, 'Topilmadi.')
  audit(req, 'feedback_status', req.params.id, req.body.status); res.json({ ok: true })
}))
router.post('/feedback/:id/reply', wrap((req, res) => {
  const text = str(req.body?.text, 1, 3500, 'Javob'), f = db.prepare('SELECT * FROM feedback WHERE id=?').get(req.params.id), bot = req.app.locals.bot
  if (!f) return bad(res, 404, 'Topilmadi.'); if (!bot) return bad(res, 503, 'Bot ishga tushirilmagan (BOT_TOKEN kerak).')
  bot.telegram.sendMessage(f.user_id, `💬 Fikringizga javob:\n\n${text}`).then(() => {
    db.prepare(`UPDATE feedback SET reply=?, replied_at=datetime('now'), status='resolved' WHERE id=?`).run(text, f.id)
    audit(req, 'feedback_reply', f.id, text.slice(0, 100)); res.json({ ok: true })
  }).catch((e) => bad(res, 502, `Yuborib bo‘lmadi: ${e.description || e.message}`))
}))
router.delete('/feedback/:id', (req, res) => { db.prepare('DELETE FROM feedback WHERE id=?').run(req.params.id); audit(req, 'feedback_delete', req.params.id); res.json({ ok: true }) })

// ---------- Ommaviy xabar (broadcast) ----------
function audienceSql(a) {
  const t = todayStr(), d7 = todayStr(new Date(Date.now() - 6 * 864e5)), base = 'chat_ok=1 AND banned=0'
  return { all: base, pro: `${base} AND pro_until >= '${t}'`, free: `${base} AND (pro_until IS NULL OR pro_until < '${t}')`, active7: `${base} AND last_active >= '${d7}'`, inactive: `${base} AND (last_active IS NULL OR last_active < '${d7}')` }[a]
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let running = null
router.get('/broadcast/audiences', (_req, res) => res.json(memo('audiences', 30000, () => Object.fromEntries(['all', 'pro', 'free', 'active7', 'inactive'].map((a) => [a, db.prepare(`SELECT COUNT(*) c FROM users WHERE ${audienceSql(a)}`).get().c])))))
router.get('/broadcasts', (req, res) => {
  const { per, page, off } = paging(req)
  res.json({ total: db.prepare('SELECT COUNT(*) c FROM broadcasts').get().c, page, per, rows: db.prepare(`SELECT * FROM broadcasts ORDER BY id DESC LIMIT ${per} OFFSET ${off}`).all(), running: !!running })
})
router.post('/broadcast', wrap((req, res) => {
  const text = str(req.body?.text, 1, 3500, 'Xabar'), audience = req.body?.audience, bot = req.app.locals.bot, openApp = !!req.body?.open_app
  if (!bot) return bad(res, 503, 'Bot ishga tushirilmagan (BOT_TOKEN kerak).')
  if (running) return bad(res, 409, 'Boshqa xabar yuborilmoqda. Tugashini kuting.')
  let ids
  if (audience === 'test') ids = adminIds().map((id) => ({ id }))
  else { const w = audienceSql(audience); if (!w) throw new Error('Auditoriya noto‘g‘ri'); ids = db.prepare(`SELECT id FROM users WHERE ${w}`).pluck().all().map((id) => ({ id })) }
  if (!ids.length) throw new Error('Bu auditoriyada qabul qiluvchi yo‘q')
  const url = (process.env.WEBAPP_URL || '').replace(/\/$/, '')
  const extra = openApp && /^https:\/\//.test(url) ? Markup.inlineKeyboard([[Markup.button.webApp('Ilovani ochish', url)]]) : undefined
  const bid = db.prepare('INSERT INTO broadcasts (admin,text,audience,total) VALUES (?,?,?,?)').run(req.admin.sub, text, audience, ids.length).lastInsertRowid
  audit(req, 'broadcast', bid, `${audience}: ${ids.length} ta`)
  running = bid
  ;(async () => {
    let sent = 0, failed = 0
    for (const { id } of ids) {
      try { await bot.telegram.sendMessage(id, text, extra); sent++ }
      catch (e) { failed++; if (e.response?.error_code === 403) db.prepare('UPDATE users SET chat_ok=0 WHERE id=?').run(id); else if (e.response?.error_code === 429) await sleep((e.response.parameters?.retry_after || 5) * 1000) }
      if ((sent + failed) % 10 === 0) db.prepare('UPDATE broadcasts SET sent=?, failed=? WHERE id=?').run(sent, failed, bid)
      await sleep(50) // ~20 xabar/soniya — Telegram chegarasidan past
    }
    db.prepare(`UPDATE broadcasts SET sent=?, failed=?, status='done', finished_at=datetime('now') WHERE id=?`).run(sent, failed, bid)
  })().catch((e) => { console.error('Broadcast xatosi:', e.message); db.prepare(`UPDATE broadcasts SET status='failed', finished_at=datetime('now') WHERE id=?`).run(bid) }).finally(() => { running = null })
  res.json({ id: bid, total: ids.length })
}))

// ---------- Sozlamalar, audit, xavfli amallar, zaxira ----------
router.get('/settings', (req, res) => res.json({ settings: allSettings(), info: { adminIds: adminIds().length, botConfigured: !!req.app.locals.bot, webappUrl: process.env.WEBAPP_URL || '', botUsername: req.app.locals.botUsername || null, dev: process.env.DEV_AUTH === '1', node: process.version, uptime: Math.round(process.uptime()) } }))
router.put('/settings', wrap((req, res) => { const done = setSettings(req.body); audit(req, 'settings', '', done); res.json({ settings: allSettings() }) }))
router.get('/audit', (req, res) => {
  const { per, page, off } = paging(req)
  res.json({ total: db.prepare('SELECT COUNT(*) c FROM admin_log').get().c, page, per, rows: db.prepare(`SELECT * FROM admin_log ORDER BY id DESC LIMIT ${per} OFFSET ${off}`).all() })
})
router.post('/danger/reset-points', wrap((req, res) => {
  if (req.body?.confirm !== 'NOLLASH') throw new Error('Tasdiqlash so‘zi noto‘g‘ri')
  const n = db.prepare('UPDATE users SET points=0').run().changes; audit(req, 'reset_all_points', '', `${n} ta`); res.json({ affected: n })
}))
router.get('/backup', async (req, res) => {
  const f = path.join(os.tmpdir(), `medlearn-backup-${Date.now()}.db`)
  try { await db.backup(f) } catch (e) { return bad(res, 500, `Zaxira yaratilmadi: ${e.message}`) }
  audit(req, 'backup')
  res.download(f, `medlearn-${todayStr()}.db`, () => fs.unlink(f, () => {}))
})
router.use((_req, res) => bad(res, 404, 'Topilmadi.'))
export default router
