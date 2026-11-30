import express from 'express'
import crypto from 'node:crypto'
import { db, recordActivity, recordAnswer } from './db.js'
import { isAdminId, todayStr } from './auth.js'
import { plans, isPro, grantPro } from './billing.js'
import { getSetting, getNum } from './settings.js'
import { MODEL_CATEGORIES } from './seed/model-categories.js'
import { duelStats } from './duels.js'
import { achievementCategories } from './seed/achievements.js'

const router = express.Router()
const bad = (res, code, error, extra = {}) => res.status(code).json({ error, ...extra })
const shuffle = (arr) => {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

const shortName = (u) => {
  const full = u.display_name || [u.first_name, u.last_name].filter(Boolean).join(' ') || u.username || 'Foydalanuvchi'
  const [first, ...rest] = full.trim().split(/\s+/)
  return rest.length ? `${first} ${rest[rest.length - 1][0]}.` : first
}
const fullName = (u) => u.display_name || [u.first_name, u.last_name].filter(Boolean).join(' ') || u.username || 'Foydalanuvchi'
const parseSettings = (u) => ({ notifications: true, haptic: true, theme: 'auto', daily_goal: 1, ...JSON.parse(u.settings || '{}') })

const GAMES = {
  terms: { n: 10, per: 8, secs: 20 },
  quick: { n: 10, per: 10, secs: 15 },
  find3d: { n: 8, per: 0, secs: 25 },   // "3D'da toping": ball raund natijasiga qarab (FIND3D)
}
// 3D'da toping: birinchi urinishda 12 (+5 tez bo'lsa), ikkinchisida 6; har raundda 2 ta urinish
const FIND3D = { first: 12, second: 6, bonus: 5, fastSecs: 6, attempts: 2, grace: 5 }

function stats(userId) {
  const total = db.prepare('SELECT COUNT(*) c FROM cases WHERE active=1').get().c
  const row = db.prepare(`SELECT
      SUM(status='done') done, SUM(status='in_progress') prog
      FROM case_progress WHERE user_id=?`).get(userId)
  const today = db.prepare(`SELECT COUNT(*) c FROM case_progress WHERE user_id=? AND date(completed_at,'+5 hours')=?`).get(userId, todayStr()).c
  const g = db.prepare(`SELECT COALESCE(SUM(points),0) pts, COALESCE(SUM(correct),0) ok, COALESCE(SUM(answered),0) tot, COUNT(*) n
      FROM game_sessions WHERE user_id=?`).get(userId)
  return { totalCases: total, done: row.done || 0, inProgress: row.prog || 0, todayDone: today, gamePoints: g.pts, gameCorrect: g.ok, gameAnswered: g.tot, gameSessions: g.n }
}
const rankOf = (points) => db.prepare('SELECT COUNT(*)+1 r FROM users WHERE points > ?').get(points).r

function profile(u) {
  const s = stats(u.id)
  return {
    id: u.id, username: u.username, name: fullName(u), first_name: u.first_name,
    display_name: u.display_name || '', course: u.course || '', university: u.university || '',
    faculty: u.faculty || '', phone: u.phone || '',
    points: u.points, streak: u.streak, rank: rankOf(u.points),
    pro: isPro(u), pro_until: u.pro_until, team: u.team,
    settings: parseSettings(u), stats: s,
  }
}
const fresh = (id) => db.prepare('SELECT * FROM users WHERE id=?').get(id)
const addPoints = (id, n) => n && db.prepare('UPDATE users SET points = points + ? WHERE id=?').run(n, id)

// ---------- Bootstrap / profil ----------
router.get('/bootstrap', (req, res) => {
  const u = fresh(req.user.id)
  res.json({
    user: profile(u),
    plans: Object.values(plans()),
    support: getSetting('support_username') || null,
    announcement: getSetting('announcement') || '',
    isAdmin: isAdminId(req.user.id),
    devAuth: process.env.DEV_AUTH === '1',
  })
})

router.patch('/me', (req, res) => {
  const clean = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : undefined)
  const f = {
    display_name: clean(req.body.display_name, 60),
    course: clean(req.body.course, 40),
    university: clean(req.body.university, 100),
    faculty: clean(req.body.faculty, 100),
    phone: clean(req.body.phone, 20),
  }
  if (f.phone && !/^\+?[0-9 ()-]{7,20}$/.test(f.phone)) return bad(res, 400, 'Telefon raqam noto‘g‘ri formatda.')
  const sets = Object.entries(f).filter(([, v]) => v !== undefined)
  if (sets.length) {
    db.prepare(`UPDATE users SET ${sets.map(([k]) => `${k}=@${k}`).join(',')} WHERE id=@id`)
      .run({ ...Object.fromEntries(sets), id: req.user.id })
  }
  res.json({ user: profile(fresh(req.user.id)) })
})

router.patch('/me/settings', (req, res) => {
  const cur = parseSettings(req.user)
  const b = req.body || {}
  if (typeof b.notifications === 'boolean') cur.notifications = b.notifications
  if (typeof b.haptic === 'boolean') cur.haptic = b.haptic
  if (['light', 'dark', 'auto'].includes(b.theme)) cur.theme = b.theme
  if (Number.isInteger(b.daily_goal) && b.daily_goal >= 1 && b.daily_goal <= 10) cur.daily_goal = b.daily_goal
  db.prepare('UPDATE users SET settings=? WHERE id=?').run(JSON.stringify(cur), req.user.id)
  res.json({ settings: cur })
})

router.delete('/me', (req, res) => {
  db.prepare('DELETE FROM users WHERE id=?').run(req.user.id)
  res.json({ ok: true })
})

// ---------- Keyslar ----------
// Keyslar ro'yxati: filtr (tizim, holat) va sahifalash serverda. Javob hajmi keyslar soniga bog'liq emas.
const CASE_COLS = `c.id,c.title,c.organ,c.icon,c.color,c.duration,c.level,c.reward,c.pro,json_array_length(c.steps) total,
  COALESCE(p.status,'new') status, COALESCE(p.step,0) step, COALESCE(p.best_pct,0) best_pct,
  EXISTS(SELECT 1 FROM bookmarks b WHERE b.user_id=@u AND b.kind='case' AND b.ref=CAST(c.id AS TEXT)) AS bookmarked`
const CASE_FROM = 'FROM cases c LEFT JOIN case_progress p ON p.case_id=c.id AND p.user_id=@u WHERE c.active=1'
const caseOut = (r) => ({ id: r.id, title: r.title, organ: r.organ, icon: r.icon, color: r.color, duration: r.duration, level: r.level, reward: r.reward,
  pro: !!r.pro, total: r.total, status: r.status, step: r.step, best_pct: r.best_pct, bookmarked: !!r.bookmarked })
router.get('/cases', (req, res) => {
  const per = Math.min(50, Math.max(1, Number(req.query.per) || 20)), page = Math.max(1, Number(req.query.page) || 1)
  const organ = String(req.query.organ || ''), status = ['new', 'in_progress', 'done'].includes(req.query.status) ? req.query.status : ''
  const p = { u: req.user.id, organ }, byOrgan = organ ? ' AND c.organ=@organ' : ''
  const rows = db.prepare(`SELECT ${CASE_COLS} ${CASE_FROM}${byOrgan}${status ? " AND COALESCE(p.status,'new')=@status" : ''} ORDER BY c.id LIMIT ${per} OFFSET ${(page - 1) * per}`).all({ ...p, ...(status ? { status } : {}) })
  const counts = { all: 0, new: 0, in_progress: 0, done: 0 }
  for (const r of db.prepare(`SELECT COALESCE(p.status,'new') s, COUNT(*) n ${CASE_FROM}${byOrgan} GROUP BY s`).all(p)) { counts[r.s] = r.n; counts.all += r.n }
  const organs = db.prepare(`SELECT c.organ name, COUNT(*) count ${CASE_FROM} GROUP BY c.organ ORDER BY MIN(c.id)`).all({ u: req.user.id })
  const total = status ? counts[status] : counts.all
  const pick = (extra, order = 'c.id') => db.prepare(`SELECT ${CASE_COLS} ${CASE_FROM}${extra} ORDER BY ${order} LIMIT 1`).get({ u: req.user.id })
  const rec = pick(" AND p.status='in_progress'") || pick(` AND p.status IS NULL${isPro(req.user) ? '' : ' AND c.pro=0'}`) || pick('')
  const newest = db.prepare(`SELECT ${CASE_COLS} ${CASE_FROM} ORDER BY c.id DESC LIMIT 3`).all({ u: req.user.id }).map(caseOut)
  res.json({ cases: rows.map(caseOut), total, page, per, hasMore: page * per < total, counts, organs, recommended: rec ? caseOut(rec) : null, newest })
})

function loadCase(id) {
  const c = db.prepare('SELECT * FROM cases WHERE id=? AND active=1').get(id)
  return c ? { ...c, steps: JSON.parse(c.steps) } : null
}

router.post('/cases/:id/start', (req, res) => {
  const c = loadCase(Number(req.params.id))
  if (!c) return bad(res, 404, 'Keys topilmadi.')
  if (c.pro && !isPro(req.user)) return bad(res, 402, 'Bu keys faqat Pro tarif uchun.', { code: 'PRO_REQUIRED' })
  let p = db.prepare('SELECT * FROM case_progress WHERE user_id=? AND case_id=?').get(req.user.id, c.id)
  if (!p) {
    db.prepare('INSERT INTO case_progress (user_id,case_id) VALUES (?,?)').run(req.user.id, c.id)
    p = { step: 0, correct: 0, status: 'in_progress', replaying: 0 }
  } else if (p.status === 'done' && !p.replaying) {
    db.prepare(`UPDATE case_progress SET replaying=1, retry_attempted=1, step=0, correct=0, updated_at=datetime('now') WHERE user_id=? AND case_id=?`).run(req.user.id, c.id)
    p = { ...p, step: 0, correct: 0, replaying: 1 }
  }
  res.json({
    id: c.id, title: c.title, organ: c.organ, icon: c.icon, color: c.color, reward: c.reward, intro: c.intro,
    step: p.step, correct: p.correct, replay: !!p.replaying,
    steps: c.steps.map((s) => ({ q: s.q, options: s.options })),
  })
})

router.post('/cases/:id/answer', (req, res) => {
  const c = loadCase(Number(req.params.id))
  if (!c) return bad(res, 404, 'Keys topilmadi.')
  if (c.pro && !isPro(req.user)) return bad(res, 402, 'Bu keys faqat Pro tarif uchun.', { code: 'PRO_REQUIRED' })
  const p = db.prepare('SELECT * FROM case_progress WHERE user_id=? AND case_id=?').get(req.user.id, c.id)
  if (!p) return bad(res, 409, 'Avval keysni boshlang.')
  if (p.status === 'done' && !p.replaying) return bad(res, 409, 'Keys allaqachon yakunlangan.')
  const { step, choice } = req.body || {}
  if (step !== p.step) return bad(res, 409, 'Savol tartibi mos kelmadi.', { step: p.step })
  if (!Number.isInteger(choice) || choice < 0 || choice > 3) return bad(res, 400, 'Variant noto‘g‘ri.')

  const s = c.steps[p.step]
  if (!s) return bad(res, 409, 'Keys yangilangan. Uni qaytadan boshlang.')
  const ok = choice === s.correct
  recordAnswer(req.user.id, ok)
  const nextStep = p.step + 1
  const correct = p.correct + (ok ? 1 : 0)
  const total = c.steps.length
  const out = { correct: ok, correctIndex: s.correct, explain: s.explain, finished: false }

  if (nextStep < total) {
    db.prepare(`UPDATE case_progress SET step=?, correct=?, updated_at=datetime('now') WHERE user_id=? AND case_id=?`)
      .run(nextStep, correct, req.user.id, c.id)
  } else {
    const pct = Math.round((correct / total) * 100)
    let points = 0
    db.transaction(() => {
      if (!p.replaying && !p.awarded) {
        points = Math.round((c.reward * correct) / total)
        addPoints(req.user.id, points)
      }
      if (pct >= 67 && p.retry_attempted) {
        db.prepare(`UPDATE case_progress SET retry_success=1 WHERE user_id=? AND case_id=?`).run(req.user.id, c.id)
      }
      db.prepare(`UPDATE case_progress SET status='done', step=?, correct=?, replaying=0, awarded=1,
        best_pct=MAX(best_pct,?), completed_at=datetime('now'), updated_at=datetime('now') WHERE user_id=? AND case_id=?`)
        .run(total, correct, pct, req.user.id, c.id)
    })()
    recordActivity(req.user.id, 'case', c.id)
    out.finished = true
    out.result = { correct, total, pct, points, replay: !!p.replaying }
  }
  res.json(out)
})

// ---------- Saqlanganlar ----------
const KINDS = { case: 'cases', term: 'terms', model: 'models' }
router.post('/bookmarks', (req, res) => {
  const { kind, ref } = req.body || {}
  if (!KINDS[kind] || (typeof ref !== 'string' && typeof ref !== 'number')) return bad(res, 400, 'Noto‘g‘ri so‘rov.')
  const r = String(ref)
  const exists = kind === 'case' ? db.prepare('SELECT 1 FROM cases WHERE id=? AND active=1').get(r)
    : kind === 'term' ? db.prepare('SELECT 1 FROM terms WHERE id=? AND active=1').get(r)
    : db.prepare('SELECT 1 FROM models WHERE slug=? AND active=1').get(r)
  if (!exists) return bad(res, 404, 'Topilmadi.')
  const has = db.prepare('SELECT 1 FROM bookmarks WHERE user_id=? AND kind=? AND ref=?').get(req.user.id, kind, r)
  if (has) db.prepare('DELETE FROM bookmarks WHERE user_id=? AND kind=? AND ref=?').run(req.user.id, kind, r)
  else db.prepare('INSERT INTO bookmarks (user_id,kind,ref) VALUES (?,?,?)').run(req.user.id, kind, r)
  res.json({ bookmarked: !has })
})

router.get('/bookmarks', (req, res) => {
  const rows = db.prepare('SELECT kind, ref FROM bookmarks WHERE user_id=? ORDER BY created_at DESC LIMIT 300').all(req.user.id)
  const out = { cases: [], terms: [], models: [] }
  for (const { kind, ref } of rows) {
    if (kind === 'case') { const c = db.prepare('SELECT id,title,organ,level FROM cases WHERE id=? AND active=1').get(ref); c && out.cases.push(c) }
    if (kind === 'term') { const t = db.prepare('SELECT id,term,definition FROM terms WHERE id=? AND active=1').get(ref); t && out.terms.push(t) }
    if (kind === 'model') { const m = db.prepare('SELECT slug,name,emoji,category FROM models WHERE slug=? AND active=1').get(ref); m && out.models.push(m) }
  }
  res.json(out)
})

// ---------- Reyting / natijalar / yutuqlar ----------
router.get('/leaderboard', (req, res) => {
  const type = ['games', 'duels'].includes(req.query.type) ? req.query.type : 'total'
  const limit = Math.min(Number(req.query.limit) || 50, 100)
  let rows
  const winners = `(SELECT CASE winner WHEN 'host' THEN host_id WHEN 'guest' THEN guest_id END AS uid FROM duels WHERE status='finished' AND winner IN ('host','guest'))`
  if (type === 'duels') {
    rows = db.prepare(`SELECT u.*, COUNT(*) score FROM ${winners} w JOIN users u ON u.id=w.uid GROUP BY u.id ORDER BY score DESC, u.id LIMIT ?`).all(limit)
  } else if (type === 'games') {
    rows = db.prepare(`SELECT u.*, SUM(g.points) score FROM game_sessions g JOIN users u ON u.id=g.user_id
      GROUP BY u.id HAVING score > 0 ORDER BY score DESC, u.id LIMIT ?`).all(limit)
  } else {
    rows = db.prepare('SELECT u.*, u.points score FROM users u WHERE points > 0 ORDER BY points DESC, id LIMIT ?').all(limit)
  }
  const top = rows.map((u, i) => ({ rank: i + 1, name: shortName(u), score: u.score, me: u.id === req.user.id, pro: isPro(u) }))
  const u = fresh(req.user.id)
  const myScore = type === 'duels' ? duelStats(u.id).won : type === 'games' ? stats(u.id).gamePoints : u.points
  const myRank = type === 'duels'
    ? db.prepare(`SELECT COUNT(*)+1 r FROM (SELECT COUNT(*) s FROM ${winners} GROUP BY uid HAVING s > ?)`).get(myScore).r
    : type === 'games'
    ? db.prepare(`SELECT COUNT(*)+1 r FROM (SELECT SUM(points) s FROM game_sessions GROUP BY user_id HAVING s > ?)`).get(myScore).r
    : rankOf(u.points)
  res.json({ type, top, me: { rank: myRank, score: myScore } })
})

router.get('/results', (req, res) => {
  const s = stats(req.user.id)
  const recent = db.prepare(`SELECT c.title, c.organ, p.best_pct, p.completed_at FROM case_progress p JOIN cases c ON c.id=p.case_id
    WHERE p.user_id=? AND p.status='done' ORDER BY p.completed_at DESC LIMIT 10`).all(req.user.id)
  const games = db.prepare(`SELECT game, COUNT(*) n, SUM(correct) ok, SUM(answered) tot, SUM(points) pts
    FROM game_sessions WHERE user_id=? AND answered>0 GROUP BY game`).all(req.user.id)
  const avg = db.prepare(`SELECT AVG(best_pct) a FROM case_progress WHERE user_id=? AND status='done'`).get(req.user.id).a
  res.json({ stats: s, avgCasePct: Math.round(avg || 0), recent, games })
})

router.get('/achievements', (req, res) => {
  const u = fresh(req.user.id)
  const s = stats(u.id)
  const uniqueGames = db.prepare(`SELECT COUNT(DISTINCT game) c FROM game_sessions WHERE user_id=? AND answered>0`).get(u.id).c
  const perfectCases = db.prepare(`SELECT COUNT(*) c FROM case_progress WHERE user_id=? AND status='done' AND best_pct=100`).get(u.id).c
  const casesAbove = db.prepare(`SELECT COUNT(*) c FROM case_progress WHERE user_id=? AND status='done' AND best_pct>=90`).get(u.id).c
  const retrySuccess = db.prepare(`SELECT COUNT(*) c FROM case_progress WHERE user_id=? AND retry_success=1`).get(u.id).c
  const duels = duelStats(u.id)
  const modelsViewed = db.prepare(`SELECT COUNT(*) c FROM model_views WHERE user_id=?`).get(u.id).c
  const modelCategories = db.prepare(`SELECT COUNT(*) c FROM model_category_views WHERE user_id=?`).get(u.id).c
  const termsLearned = db.prepare(`SELECT COUNT(*) c FROM term_views WHERE user_id=?`).get(u.id).c
  const activityTypes = db.prepare(`SELECT COUNT(DISTINCT activity_type) c FROM activity_events WHERE user_id=?`).get(u.id).c
  const earlyDays = db.prepare(`SELECT COUNT(DISTINCT substr(datetime(created_at/1000,'unixepoch','+5 hours'),1,10)) c
    FROM activity_events WHERE user_id=? AND cast(strftime('%H',datetime(created_at/1000,'unixepoch','+5 hours')) as integer)>=6
    AND cast(strftime('%H',datetime(created_at/1000,'unixepoch','+5 hours')) as integer)<8`).get(u.id).c
  const nightDays = db.prepare(`SELECT COUNT(DISTINCT substr(datetime(created_at/1000,'unixepoch','+5 hours'),1,10)) c
    FROM activity_events WHERE user_id=? AND (cast(strftime('%H',datetime(created_at/1000,'unixepoch','+5 hours')) as integer)>=22
    OR cast(strftime('%H',datetime(created_at/1000,'unixepoch','+5 hours')) as integer)=0)`).get(u.id).c
  const learningEvents = db.prepare(`SELECT COUNT(*) c FROM activity_events WHERE user_id=?`).get(u.id).c
  const uniqueLearning = Math.max(learningEvents, s.done + uniqueGames + duels.played + modelsViewed + termsLearned)
  const dailyUnique = db.prepare(`SELECT COUNT(*) c FROM (
    SELECT activity_type,ref FROM activity_events WHERE user_id=? AND date(datetime(created_at/1000,'unixepoch','+5 hours'))=date('now','+5 hours')
    GROUP BY activity_type,ref)`).get(u.id).c
  const answerEventCount = db.prepare(`SELECT COUNT(*) c, COALESCE(SUM(correct),0) ok FROM answer_events WHERE user_id=?`).get(u.id)
  const caseCorrect = db.prepare(`SELECT COALESCE(SUM(correct),0) c FROM case_progress WHERE user_id=?`).get(u.id).c
  const duelCorrect = db.prepare(`SELECT COALESCE(SUM(host_score+guest_score),0) c FROM duels WHERE host_id=? OR guest_id=?`).get(u.id,u.id).c
  const totalCorrect = answerEventCount.c ? answerEventCount.ok : caseCorrect + s.gameCorrect + duelCorrect
  let correctStreak = 0
  for (const row of db.prepare(`SELECT correct FROM answer_events WHERE user_id=? ORDER BY id DESC`).all(u.id)) {
    if (!row.correct) break
    correctStreak++
  }
  const leaderboardPosition = rankOf(u.points)

  const metrics = {
    unique_cases_completed: s.done,
    unique_games_completed: uniqueGames,
    unique_learning_sessions: uniqueLearning,
    current_streak: u.streak,
    early_active_days: earlyDays,
    night_active_days: nightDays,
    total_correct_answers: totalCorrect,
    perfect_cases: perfectCases,
    cases_above_score: casesAbove,
    correct_answer_streak: correctStreak,
    unique_models_viewed: modelsViewed,
    unique_model_categories_viewed: modelCategories,
    unique_terms_learned: termsLearned,
    activity_types_completed: activityTypes,
    combined_medical_scholar: modelCategories >= 9 && s.done >= 10 ? 1 : 0,
    successful_retried_cases: retrySuccess,
    duels_completed: duels.played,
    duels_won: duels.won,
    daily_unique_sessions: dailyUnique,
    leaderboard_position: leaderboardPosition,
  }

  const list = []
  for (const category of achievementCategories) {
    for (const [id,title,description,metric,target,tier,icon] of category.achievements) {
      if (id === 'medlearn_legend') continue
      const value = metrics[metric] || 0
      list.push({
        id, title, description, icon, tier, category: category.id, categoryName: category.name,
        value: Math.min(value, target), target, unlocked: value >= target,
      })
    }
  }
  const unlockedOthers = list.filter((a) => a.unlocked).length
  list.push({
    id: 'medlearn_legend',
    title: 'MedLearn afsonasi',
    description: 'Qolgan 39 ta yutuqni oching.',
    icon: '🌌',
    tier: 'diamond',
    category: 'mastery',
    categoryName: 'Ustalik va maxsus yutuqlar',
    value: Math.min(unlockedOthers, 39),
    target: 39,
    unlocked: unlockedOthers >= 39,
  })
  res.json({ achievements: list, categories: achievementCategories.map((c) => ({ id: c.id, name: c.name })) })
})

// ---------- Terminlar / O'yinlar ----------
// Glossariy: sahifalab beriladi. Faqat javobga kirgan atamalar "ko'rilgan" deb hisoblanadi.
router.get('/terms', (req, res) => {
  const q = `%${String(req.query.q || '').trim()}%`
  const per = Math.min(100, Math.max(1, Number(req.query.per) || 30)), page = Math.max(1, Number(req.query.page) || 1)
  const total = db.prepare('SELECT COUNT(*) c FROM terms t WHERE t.active=1 AND (t.term LIKE ? OR t.definition LIKE ?)').get(q, q).c
  const rows = db.prepare(`SELECT t.id, t.term, t.definition, t.category,
      EXISTS(SELECT 1 FROM bookmarks b WHERE b.user_id=? AND b.kind='term' AND b.ref=CAST(t.id AS TEXT)) AS bookmarked
      FROM terms t WHERE t.active=1 AND (t.term LIKE ? OR t.definition LIKE ?) ORDER BY t.term COLLATE NOCASE LIMIT ? OFFSET ?`).all(req.user.id, q, q, per, (page - 1) * per)
  const view = db.prepare('INSERT OR IGNORE INTO term_views (user_id,term_id) VALUES (?,?)')
  db.transaction(() => rows.forEach((r) => {
    view.run(req.user.id, r.id)
    recordActivity(req.user.id, 'term', r.id)
  }))()
  res.json({ terms: rows.map((r) => ({ ...r, bookmarked: !!r.bookmarked })), total, page, per, hasMore: page * per < total })
})

// Haftalik vazifa: dushanbadan (Toshkent vaqti) boshlab N ta duel g'alabasi (chiqib ketish hisobiga kirmaydi). Mukofot haftasiga bir marta.
function weekInfo(uid) {
  const d = new Date(todayStr() + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  const week = d.toISOString().slice(0, 10), from = new Date(week + 'T00:00:00+05:00').getTime()
  const wins = db.prepare(`SELECT COUNT(*) c FROM duels WHERE status='finished' AND finished_at >= ? AND reason != 'forfeit'
    AND ((host_id=@u AND winner='host') OR (guest_id=@u AND winner='guest'))`).get(from, { u: uid }).c
  const claimed = !!db.prepare('SELECT 1 FROM weekly_claims WHERE user_id=? AND week=?').get(uid, week)
  return { week, wins, goal: getNum('weekly_goal'), reward: getNum('weekly_reward'), claimed }
}
router.post('/games/weekly/claim', (req, res) => {
  const w = weekInfo(req.user.id)
  if (w.claimed) return bad(res, 409, 'Mukofot allaqachon olingan.')
  if (w.wins < w.goal) return bad(res, 400, `Hali ${w.goal - w.wins} ta g‘alaba kerak.`)
  const done = db.transaction(() => {
    const r = db.prepare('INSERT OR IGNORE INTO weekly_claims (user_id, week) VALUES (?,?)').run(req.user.id, w.week)
    if (r.changes) addPoints(req.user.id, w.reward)
    return r.changes
  })()
  if (!done) return bad(res, 409, 'Mukofot allaqachon olingan.')
  res.json({ ok: true, reward: w.reward, weekly: weekInfo(req.user.id) })
})

router.get('/games/overview', (req, res) => {
  const top = db.prepare(`SELECT u.*, SUM(g.points) score FROM game_sessions g JOIN users u ON u.id=g.user_id
    GROUP BY u.id HAVING score > 0 ORDER BY score DESC LIMIT 3`).all().map((u, i) => ({ rank: i + 1, name: shortName(u), score: u.score }))
  res.json({ duel: duelStats(req.user.id), weekly: weekInfo(req.user.id), top, points: fresh(req.user.id).points })
})

router.post('/games/start', (req, res) => {
  const { game } = req.body || {}
  const cfg = GAMES[game]
  if (!cfg) return bad(res, 400, 'Noma’lum o‘yin.')
  if (game === 'find3d') {
    const questions = buildFind3dQuestions(cfg.n)
    if (questions.length < 3) return bad(res, 503, 'Hozircha o‘yin uchun yetarli 3D model yo‘q.')
    const id = crypto.randomUUID()
    db.prepare('INSERT INTO game_sessions (id,user_id,game,questions,q_started) VALUES (?,?,?,?,?)').run(id, req.user.id, game, JSON.stringify(questions), Date.now())
    return res.json({ sessionId: id, game, secs: cfg.secs, total: questions.length, attempts: FIND3D.attempts,
      questions: questions.map((q) => ({ slug: q.slug, modelName: q.modelName, name: q.name })) })   // qism indeksi (part) yuborilmaydi
  }
  let questions
  if (game === 'quick') {
    const rows = shuffle(db.prepare('SELECT * FROM quick_questions WHERE active=1').all()).slice(0, cfg.n)
    questions = rows.map((r) => {
      const opts = shuffle([r.a, ...JSON.parse(r.w)])
      return { text: r.text, options: opts, correct: opts.indexOf(r.a) }
    })
  } else {
    const all = db.prepare('SELECT term, definition FROM terms WHERE active=1').all()
    questions = shuffle(all).slice(0, cfg.n).map((t) => {
      const others = shuffle(all.filter((x) => x.term !== t.term)).slice(0, 3).map((x) => x.term)
      const opts = shuffle([t.term, ...others])
      return { text: `Quyidagi ta’rif qaysi atamaga tegishli?\n«${t.definition}»`, options: opts, correct: opts.indexOf(t.term) }
    })
  }
  const id = crypto.randomUUID()
  db.prepare('INSERT INTO game_sessions (id,user_id,game,questions,q_started) VALUES (?,?,?,?,?)')
    .run(id, req.user.id, game, JSON.stringify(questions), Date.now())
  res.json({ sessionId: id, game, secs: cfg.secs, total: questions.length,
    questions: questions.map((q) => ({ text: q.text, options: q.options })) })
})

function loadSession(req) {
  const s = db.prepare('SELECT * FROM game_sessions WHERE id=? AND user_id=?').get(req.params.sid, req.user.id)
  return s ? { ...s, questions: JSON.parse(s.questions) } : null
}

router.post('/games/:sid/answer', (req, res) => {
  const s = loadSession(req)
  if (!s) return bad(res, 404, 'Sessiya topilmadi.')
  if (s.finished) return bad(res, 409, 'O‘yin tugagan.')
  if (s.game === 'find3d') return bad(res, 400, 'Bu o‘yin uchun /tap ishlatiladi.')
  const { index, choice } = req.body || {}
  if (index !== s.answered) return bad(res, 409, 'Savol tartibi mos kelmadi.', { index: s.answered })
  if (!Number.isInteger(choice) || choice < -1 || choice > 3) return bad(res, 400, 'Variant noto‘g‘ri.')
  const cfg = GAMES[s.game]
  const q = s.questions[s.answered]
  const ok = choice === q.correct // -1 = vaqt tugadi
  const elapsed = (Date.now() - s.q_started) / 1000
  const gained = ok ? cfg.per + (elapsed < 5 ? 5 : 0) : 0
  db.transaction(() => {
    db.prepare('UPDATE game_sessions SET answered=answered+1, correct=correct+?, points=points+?, q_started=? WHERE id=?')
      .run(ok ? 1 : 0, gained, Date.now(), s.id)
    addPoints(req.user.id, gained)
  })()
  recordAnswer(req.user.id, ok)
  res.json({ correct: ok, correctIndex: q.correct, points: gained })
})

// ---------- 3D'da toping ----------
// Savol uchun mos qismlar: nomi model ichida noyob, ekranda bosish mumkin bo'lgan kattalikda.
function tappable(p, names) {
  if (!p?.n || p.n.length > 40 || names[p.n] !== 1) return false
  const g = p.g || {}, min = Math.min(...(p.s || [1, 1, 1]))
  if (g.t === 'sph') return (g.r || 1) * min >= 0.15
  if (g.t === 'cyl') return Math.max(g.rt || 0, g.rb || 0) * min >= 0.12
  if (g.t === 'tube') return (g.rad || 0) >= 0.08
  return false
}
function buildFind3dQuestions(n) {
  const pool = []
  for (const m of db.prepare('SELECT slug,name,parts FROM models WHERE active=1').all()) {
    let parts; try { parts = JSON.parse(m.parts) } catch { continue }
    if (!Array.isArray(parts) || parts.length < 3 || parts.length > 24) continue   // umurtqa kabi ko'p qismli modellar chiqarib tashlanadi
    const names = {}; parts.forEach((p) => { names[p.n] = (names[p.n] || 0) + 1 })
    const ok = parts.map((p, i) => (tappable(p, names) ? i : -1)).filter((i) => i >= 0)
    if (ok.length >= 2) pool.push({ slug: m.slug, name: m.name, parts, ok: shuffle(ok) })
  }
  const qs = []
  let order = shuffle(pool), last = null
  while (qs.length < n && pool.some((m) => m.ok.length)) {
    if (!order.length) order = shuffle(pool)
    let m = order.shift()
    if (!m.ok.length) continue
    if (m.slug === last && pool.length > 1) { order.push(m); m = order.shift(); if (!m.ok.length) continue }   // ketma-ket bir xil model bo'lmasin
    const idx = m.ok.pop()
    qs.push({ slug: m.slug, modelName: m.name, name: m.parts[idx].n, part: idx, attempts: 0 })
    last = m.slug
  }
  return qs
}

// Raund uchun model geometriyasi — qism NOMLARISIZ (nomni indeksga moslab aldab bo'lmasin). "Ko'rilgan model" hisobiga yozilmaydi.
router.get('/games/:sid/model/:slug', (req, res) => {
  const s = loadSession(req)
  if (!s || s.game !== 'find3d' || !s.questions.some((q) => q.slug === req.params.slug)) return bad(res, 404, 'Topilmadi.')
  const m = db.prepare('SELECT name,parts FROM models WHERE slug=? AND active=1').get(req.params.slug)
  if (!m) return bad(res, 404, 'Model topilmadi.')
  res.json({ name: m.name, parts: JSON.parse(m.parts).map(({ c, p, s, r, g }) => ({ c, p, s, r, g })) })
})

router.post('/games/:sid/tap', (req, res) => {
  const s = loadSession(req)
  if (!s || s.game !== 'find3d') return bad(res, 404, 'Sessiya topilmadi.')
  if (s.finished) return bad(res, 409, 'O‘yin tugagan.')
  const { index, part } = req.body || {}
  if (index !== s.answered) return bad(res, 409, 'Savol tartibi mos kelmadi.', { index: s.answered })
  if (!Number.isInteger(part) || part < -1 || part > 500) return bad(res, 400, 'Qism noto‘g‘ri.')
  const q = s.questions[index], now = Date.now(), elapsed = (now - s.q_started) / 1000
  const timedOut = part === -1 || elapsed > GAMES.find3d.secs + FIND3D.grace    // vaqt serverda ham tekshiriladi
  let ok = false, over = timedOut, gained = 0, tapped = null
  if (!timedOut) {
    q.attempts = (q.attempts || 0) + 1
    ok = part === q.part
    if (ok) { over = true; gained = q.attempts === 1 ? FIND3D.first + (elapsed < FIND3D.fastSecs ? FIND3D.bonus : 0) : FIND3D.second }
    else {
      over = q.attempts >= FIND3D.attempts
      const m = db.prepare('SELECT parts FROM models WHERE slug=?').get(q.slug)
      tapped = (m && JSON.parse(m.parts)[part]?.n) || null
    }
  }
  if (!over) {   // xato, lekin yana urinish bor
    s.questions[index] = q
    db.prepare('UPDATE game_sessions SET questions=? WHERE id=?').run(JSON.stringify(s.questions), s.id)
    return res.json({ correct: false, over: false, attemptsLeft: FIND3D.attempts - q.attempts, tapped })
  }
  s.questions[index] = q
  db.transaction(() => {
    db.prepare('UPDATE game_sessions SET answered=answered+1, correct=correct+?, points=points+?, q_started=?, questions=? WHERE id=?')
      .run(ok ? 1 : 0, gained, now, JSON.stringify(s.questions), s.id)
    addPoints(req.user.id, gained)
  })()
  recordAnswer(req.user.id, ok)
  const m = db.prepare('SELECT parts FROM models WHERE slug=?').get(q.slug)
  const info = (m && JSON.parse(m.parts)[q.part]?.i) || ''
  res.json({ correct: ok, over: true, timedOut, correctPart: q.part, name: q.name, info, points: gained, attemptsLeft: 0, tapped })
})

router.post('/games/:sid/finish', (req, res) => {
  const s = loadSession(req)
  if (!s) return bad(res, 404, 'Sessiya topilmadi.')
  let bonus = 0
  if (!s.finished) {
    if (s.answered === s.questions.length && s.correct === s.questions.length) bonus = 20
    db.transaction(() => {
      db.prepare('UPDATE game_sessions SET finished=1, points=points+? WHERE id=?').run(bonus, s.id)
      addPoints(req.user.id, bonus)
    })()
  }
  recordActivity(req.user.id, 'game', s.game)
  res.json({ correct: s.correct, answered: s.answered, total: s.questions.length, points: s.points + bonus, bonus })
})

// ---------- 3D modellar ----------
router.get('/models', (req, res) => {
  const rows = db.prepare('SELECT slug,name,category,emoji,popular,description FROM models WHERE active=1 ORDER BY id').all()
  const cats = MODEL_CATEGORIES.map(([name, icon]) => ({ name, icon, count: rows.filter((m) => m.category === name).length }))
  const marks = new Set(db.prepare(`SELECT ref FROM bookmarks WHERE user_id=? AND kind='model'`).all(req.user.id).map((b) => b.ref))
  res.json({ categories: cats, models: rows.map((m) => ({ ...m, popular: !!m.popular, bookmarked: marks.has(m.slug) })) })
})

router.post('/models/categories/view', (req, res) => {
  const category = String(req.body?.category || '').trim().slice(0, 100)
  if (!category) return bad(res, 400, 'Kategoriya topilmadi.')
  db.prepare('INSERT OR IGNORE INTO model_category_views (user_id,category) VALUES (?,?)').run(req.user.id, category)
  recordActivity(req.user.id, 'model_category', category)
  res.json({ ok: true })
})

router.get('/models/:slug', (req, res) => {
  const m = db.prepare('SELECT * FROM models WHERE slug=? AND active=1').get(req.params.slug)
  if (!m) return bad(res, 404, 'Model topilmadi.')
  db.prepare('INSERT OR IGNORE INTO model_views (user_id,slug) VALUES (?,?)').run(req.user.id, m.slug)
  recordActivity(req.user.id, 'model', m.slug)
  res.json({ ...m, popular: !!m.popular, parts: JSON.parse(m.parts) })
})

// ---------- Tarif / to'lov ----------
router.post('/billing/invoice', async (req, res) => {
  const plan = plans()[req.body?.plan]
  if (!plan) return bad(res, 400, 'Tarif topilmadi.')
  const bot = req.app.locals.bot
  if (!bot) return bad(res, 503, 'To‘lov uchun bot ishga tushirilmagan (BOT_TOKEN kerak).')
  let link
  try {
    link = await bot.telegram.createInvoiceLink({
    title: `MedLearn Pro — ${plan.title}`,
    description: 'Barcha keyslar, qo‘shimcha imkoniyatlar va reklamasiz foydalanish',
    payload: `pro:${plan.id}:${req.user.id}`,
    provider_token: '',
    currency: 'XTR',
    prices: [{ label: `Pro ${plan.title}`, amount: plan.stars }],
    })
  } catch (e) {
    console.error('Invoice xatosi:', e.message)
    return bad(res, 502, 'To‘lov havolasini yaratib bo‘lmadi. Birozdan keyin urinib ko‘ring.')
  }
  res.json({ link })
})

router.post('/dev/grant-pro', (req, res) => {
  if (process.env.DEV_AUTH !== '1') return bad(res, 404, 'Topilmadi.')
  grantPro(req.user.id, req.body?.plan || 'm1')
  res.json({ user: profile(fresh(req.user.id)) })
})

router.post('/feedback', async (req, res) => {
  const text = String(req.body?.text || '').trim().slice(0, 2000)
  if (text.length < 3) return bad(res, 400, 'Fikringizni yozing.')
  db.prepare('INSERT INTO feedback (user_id,text) VALUES (?,?)').run(req.user.id, text)
  const admin = process.env.ADMIN_ID
  const bot = req.app.locals.bot
  if (admin && bot) bot.telegram.sendMessage(admin, `📝 Fikr (id ${req.user.id}, @${req.user.username || '-'}):\n${text}`).catch(() => {})
  res.json({ ok: true })
})

export default router
