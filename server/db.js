import Database from 'better-sqlite3'
import fs from 'node:fs'
import path from 'node:path'
import { cases } from './seed/cases.js'
import { terms, quick } from './seed/content.js'
import { models } from './seed/models.js'

const dir = path.resolve(process.env.DATA_DIR || 'data')
fs.mkdirSync(dir, { recursive: true })

export const db = new Database(path.join(dir, 'medlearn.db'))
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,               -- Telegram user id
  first_name TEXT, last_name TEXT, username TEXT,
  display_name TEXT, course TEXT, university TEXT, faculty TEXT, phone TEXT,
  points INTEGER NOT NULL DEFAULT 0,
  streak INTEGER NOT NULL DEFAULT 0,
  last_active TEXT,
  pro_until TEXT,
  team TEXT,
  settings TEXT NOT NULL DEFAULT '{}',
  last_reminder TEXT,
  chat_ok INTEGER NOT NULL DEFAULT 0,   -- bot bilan /start bosgan (xabar yuborish mumkin)
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS cases (
  id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT UNIQUE NOT NULL,
  title TEXT, organ TEXT, icon TEXT, color TEXT, duration TEXT, level TEXT,
  reward INTEGER, pro INTEGER DEFAULT 0, intro TEXT, steps TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS case_progress (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'in_progress',  -- in_progress | done
  step INTEGER NOT NULL DEFAULT 0,
  correct INTEGER NOT NULL DEFAULT 0,
  replaying INTEGER NOT NULL DEFAULT 0,
  best_pct INTEGER NOT NULL DEFAULT 0,
  awarded INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  completed_at TEXT,
  PRIMARY KEY (user_id, case_id)
);
CREATE TABLE IF NOT EXISTS terms (
  id INTEGER PRIMARY KEY AUTOINCREMENT, term TEXT UNIQUE NOT NULL, definition TEXT, category TEXT
);
CREATE TABLE IF NOT EXISTS quick_questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT UNIQUE NOT NULL, a TEXT, w TEXT
);
CREATE TABLE IF NOT EXISTS models (
  id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT UNIQUE NOT NULL,
  name TEXT, category TEXT, emoji TEXT, popular INTEGER DEFAULT 0, description TEXT, parts TEXT
);
CREATE TABLE IF NOT EXISTS bookmarks (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL, ref TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, kind, ref)
);
CREATE TABLE IF NOT EXISTS game_sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game TEXT NOT NULL, team TEXT,
  questions TEXT NOT NULL,          -- [{text, options, correct}]
  answered INTEGER NOT NULL DEFAULT 0,
  correct INTEGER NOT NULL DEFAULT 0,
  points INTEGER NOT NULL DEFAULT 0,
  finished INTEGER NOT NULL DEFAULT 0,
  q_started REAL, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON game_sessions(user_id);
CREATE TABLE IF NOT EXISTS rope (team TEXT PRIMARY KEY, pulls INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, text TEXT, created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS payments (
  charge_id TEXT PRIMARY KEY, user_id INTEGER, plan TEXT, stars INTEGER, created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS duels (
  id TEXT PRIMARY KEY, mode TEXT NOT NULL,              -- bot | friend
  host_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  guest_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  status TEXT NOT NULL,                                -- waiting | active | finished | expired
  questions TEXT NOT NULL, bot_plan TEXT,
  created_at INTEGER NOT NULL, start_at INTEGER, end_at INTEGER, finished_at INTEGER,
  host_score INTEGER NOT NULL DEFAULT 0, host_wrong INTEGER NOT NULL DEFAULT 0, host_idx INTEGER NOT NULL DEFAULT 0, host_last INTEGER NOT NULL DEFAULT 0, host_seen INTEGER NOT NULL DEFAULT 0,
  guest_score INTEGER NOT NULL DEFAULT 0, guest_wrong INTEGER NOT NULL DEFAULT 0, guest_idx INTEGER NOT NULL DEFAULT 0, guest_last INTEGER NOT NULL DEFAULT 0, guest_seen INTEGER NOT NULL DEFAULT 0,
  winner TEXT, reason TEXT, host_points INTEGER NOT NULL DEFAULT 0, guest_points INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_duels_host ON duels(host_id);
CREATE INDEX IF NOT EXISTS idx_duels_guest ON duels(guest_id);
CREATE TABLE IF NOT EXISTS activity_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL,
  ref TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_activity_user ON activity_events(user_id);
CREATE TABLE IF NOT EXISTS model_views (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  PRIMARY KEY (user_id, slug)
);
CREATE TABLE IF NOT EXISTS model_category_views (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  PRIMARY KEY (user_id, category)
);
CREATE TABLE IF NOT EXISTS term_views (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  term_id INTEGER NOT NULL,
  PRIMARY KEY (user_id, term_id)
);
CREATE TABLE IF NOT EXISTS answer_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  correct INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_answer_user ON answer_events(user_id);
INSERT OR IGNORE INTO rope(team, pulls) VALUES ('doctor', 0), ('surgeon', 0);
`)

// Deterministik aralashtirish: to'g'ri javob o'rni (caseIdx + stepIdx) bo'yicha almashadi
export function buildOptions(correct, wrong, seed) {
  const pos = seed % 4
  const opts = [...wrong]
  opts.splice(pos, 0, correct)
  return { options: opts, correct: pos }
}

// Migratsiya: duels jadvaliga "oxirgi ko'rilgan" ustunlari (uzilib qolgan o'yinchini aniqlash uchun)
{
  const cols = db.prepare('PRAGMA table_info(duels)').all().map((c) => c.name)
  for (const c of ['host_seen', 'guest_seen']) if (!cols.includes(c)) db.exec(`ALTER TABLE duels ADD COLUMN ${c} INTEGER NOT NULL DEFAULT 0`)
}
{
  const cols = db.prepare('PRAGMA table_info(case_progress)').all().map((c) => c.name)
  for (const c of ['retry_attempted', 'retry_success']) {
    if (!cols.includes(c)) db.exec(`ALTER TABLE case_progress ADD COLUMN ${c} INTEGER NOT NULL DEFAULT 0`)
  }
}

export function recordActivity(userId, activityType, ref = null, createdAt = Date.now()) {
  const exists = ref == null ? false : !!db.prepare(
    'SELECT 1 FROM activity_events WHERE user_id=? AND activity_type=? AND ref=?'
  ).get(userId, activityType, String(ref))
  if (!exists) db.prepare(
    'INSERT INTO activity_events (user_id,activity_type,ref,created_at) VALUES (?,?,?,?)'
  ).run(userId, activityType, ref == null ? null : String(ref), createdAt)
}

export function recordAnswer(userId, correct) {
  db.prepare('INSERT INTO answer_events (user_id,correct,created_at) VALUES (?,?,?)')
    .run(userId, correct ? 1 : 0, Date.now())
}

// ---------- Admin panel uchun migratsiyalar ----------
const addCol = (table, col, ddl) => {
  if (!db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${ddl}`)
}
for (const t of ['cases', 'terms', 'quick_questions', 'models']) {
  addCol(t, 'active', 'INTEGER NOT NULL DEFAULT 1')   // 0 = yashirilgan (ilovada ko'rinmaydi)
  addCol(t, 'edited', 'INTEGER NOT NULL DEFAULT 0')   // 1 = admin tahrir qilgan, seed ustiga yozmaydi
}
addCol('terms', 'seed_key', 'TEXT'); addCol('quick_questions', 'seed_key', 'TEXT')
db.exec(`UPDATE terms SET seed_key = term WHERE seed_key IS NULL AND edited = 0;
         UPDATE quick_questions SET seed_key = text WHERE seed_key IS NULL AND edited = 0;
         CREATE UNIQUE INDEX IF NOT EXISTS idx_terms_seed ON terms(seed_key);
         CREATE UNIQUE INDEX IF NOT EXISTS idx_quick_seed ON quick_questions(seed_key);`)
addCol('users', 'banned', 'INTEGER NOT NULL DEFAULT 0'); addCol('users', 'ban_reason', 'TEXT')
addCol('feedback', 'status', "TEXT NOT NULL DEFAULT 'new'"); addCol('feedback', 'reply', 'TEXT'); addCol('feedback', 'replied_at', 'TEXT')
db.exec(`CREATE TABLE IF NOT EXISTS admin_log (id INTEGER PRIMARY KEY AUTOINCREMENT, admin TEXT, action TEXT, target TEXT, detail TEXT, created_at TEXT DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS weekly_claims (user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, week TEXT NOT NULL, claimed_at TEXT DEFAULT (datetime('now')), PRIMARY KEY (user_id, week));
  CREATE TABLE IF NOT EXISTS broadcasts (id INTEGER PRIMARY KEY AUTOINCREMENT, admin TEXT, text TEXT, audience TEXT, total INTEGER DEFAULT 0, sent INTEGER DEFAULT 0, failed INTEGER DEFAULT 0,
    status TEXT DEFAULT 'running', created_at TEXT DEFAULT (datetime('now')), finished_at TEXT);`)

// ---------- Tezlik uchun indekslar: jadvallar kattalashganda ham so'rovlar barqaror ishlashi uchun ----------
db.exec(`
  CREATE INDEX IF NOT EXISTS idx_users_points ON users(points DESC);
  CREATE INDEX IF NOT EXISTS idx_users_created ON users(created_at);
  CREATE INDEX IF NOT EXISTS idx_users_last_active ON users(last_active);
  CREATE INDEX IF NOT EXISTS idx_users_pro ON users(pro_until);
  CREATE INDEX IF NOT EXISTS idx_users_username ON users(username COLLATE NOCASE);
  CREATE INDEX IF NOT EXISTS idx_progress_case ON case_progress(case_id, status);
  CREATE INDEX IF NOT EXISTS idx_progress_user ON case_progress(user_id, status);
  CREATE INDEX IF NOT EXISTS idx_progress_completed ON case_progress(completed_at);
  CREATE INDEX IF NOT EXISTS idx_sessions_created ON game_sessions(created_at);
  CREATE INDEX IF NOT EXISTS idx_duels_created ON duels(created_at);
  CREATE INDEX IF NOT EXISTS idx_duels_status ON duels(status, created_at);
  CREATE INDEX IF NOT EXISTS idx_payments_user ON payments(user_id);
  CREATE INDEX IF NOT EXISTS idx_payments_created ON payments(created_at);
  CREATE INDEX IF NOT EXISTS idx_feedback_status ON feedback(status, id);
  CREATE INDEX IF NOT EXISTS idx_terms_term ON terms(term COLLATE NOCASE);
  CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_events(created_at);
  CREATE INDEX IF NOT EXISTS idx_audit_id ON admin_log(id DESC);
  CREATE INDEX IF NOT EXISTS idx_progress_stats ON case_progress(case_id, status, best_pct);   -- keys statistikasi indeksdan o'qiladi
  CREATE INDEX IF NOT EXISTS idx_sessions_game ON game_sessions(game, answered);
`)

export function seedContent() {
  const upCase = db.prepare(`INSERT INTO cases (slug,title,organ,icon,color,duration,level,reward,pro,intro,steps)
    VALUES (@slug,@title,@organ,@icon,@color,@duration,@level,@reward,@pro,@intro,@steps)
    ON CONFLICT(slug) DO UPDATE SET title=excluded.title, organ=excluded.organ, icon=excluded.icon, color=excluded.color,
      duration=excluded.duration, level=excluded.level, reward=excluded.reward, pro=excluded.pro, intro=excluded.intro, steps=excluded.steps
    WHERE cases.edited = 0`)
  const upTerm = db.prepare(`INSERT INTO terms (term,definition,category,seed_key) VALUES (@term,@definition,@category,@term)
    ON CONFLICT(seed_key) DO UPDATE SET term=excluded.term, definition=excluded.definition, category=excluded.category WHERE terms.edited = 0`)
  const upQuick = db.prepare(`INSERT INTO quick_questions (text,a,w,seed_key) VALUES (@text,@a,@w,@text)
    ON CONFLICT(seed_key) DO UPDATE SET text=excluded.text, a=excluded.a, w=excluded.w WHERE quick_questions.edited = 0`)
  const upModel = db.prepare(`INSERT INTO models (slug,name,category,emoji,popular,description,parts)
    VALUES (@slug,@name,@category,@emoji,@popular,@description,@parts)
    ON CONFLICT(slug) DO UPDATE SET name=excluded.name, category=excluded.category, emoji=excluded.emoji,
      popular=excluded.popular, description=excluded.description, parts=excluded.parts
    WHERE models.edited = 0`)

  db.transaction(() => {
    cases.forEach((c, ci) => {
      const steps = c.steps.map((s, si) => {
        const { options, correct } = buildOptions(s.a, s.w, ci + si)
        return { q: s.q, options, correct, explain: s.e }
      })
      upCase.run({ ...c, steps: JSON.stringify(steps) })
    })
    terms.forEach((t) => upTerm.run(t))
    quick.forEach((q) => upQuick.run({ text: q.text, a: q.a, w: JSON.stringify(q.w) }))
    models.forEach((m) => upModel.run({ ...m, parts: JSON.stringify(m.parts) }))
  })()
}
