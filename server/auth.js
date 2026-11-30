import crypto from 'node:crypto'
import { db } from './db.js'
import { getSetting } from './settings.js'

export const adminIds = () => (process.env.ADMIN_IDS || process.env.ADMIN_ID || '').split(',').map((x) => Number(x.trim())).filter(Boolean)
export const isAdminId = (id) => adminIds().includes(Number(id))

export function verifyInitData(initData, botToken, maxAgeSec = 60 * 60 * 24) {
  if (!initData || !botToken) return null
  const params = new URLSearchParams(initData)
  const hash = params.get('hash')
  if (!hash || !/^[0-9a-f]{64}$/i.test(hash)) return null
  params.delete('hash')
  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n')
  const secret = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest()
  const calc = crypto.createHmac('sha256', secret).update(dataCheckString).digest('hex')
  const a = Buffer.from(calc, 'hex')
  const b = Buffer.from(hash, 'hex')
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null
  const authDate = Number(params.get('auth_date') || 0)
  if (!authDate || Date.now() / 1000 - authDate > maxAgeSec) return null
  try {
    const user = JSON.parse(params.get('user') || 'null')
    return user?.id ? user : null
  } catch {
    return null
  }
}

// Toshkent vaqti bo'yicha sana (YYYY-MM-DD)
export const todayStr = (d = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent' }).format(d)

function touchStreak(user) {
  const today = todayStr()
  if (user.last_active === today) return user
  const y = todayStr(new Date(Date.now() - 86400000))
  const streak = user.last_active === y ? user.streak + 1 : 1
  db.prepare('UPDATE users SET streak=?, last_active=? WHERE id=?').run(streak, today, user.id)
  return { ...user, streak, last_active: today }
}

function upsertUser(tg) {
  db.prepare(`INSERT INTO users (id, first_name, last_name, username) VALUES (?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET first_name=excluded.first_name, last_name=excluded.last_name, username=excluded.username`)
    .run(tg.id, tg.first_name || null, tg.last_name || null, tg.username || null)
  return db.prepare('SELECT * FROM users WHERE id=?').get(tg.id)
}

export function authMiddleware({ botToken, devAuth }) {
  return (req, res, next) => {
    const header = req.get('authorization') || ''
    let tg = null
    if (header.startsWith('tma ')) tg = verifyInitData(header.slice(4), botToken)
    if (!tg && devAuth && !header.startsWith('tma ')) {
      const n = Number(req.get('x-dev-user')) || 1
      tg = n === 1 ? { id: 1, first_name: 'Feruzbek', last_name: 'Omonov', username: 'dev_user' } : { id: n, first_name: `Test${n}`, username: `dev_user${n}` }
    }
    if (!tg) return res.status(401).json({ error: 'Telegram orqali kiring (initData yaroqsiz yoki eskirgan).' })
    const user = upsertUser(tg)
    if (user.banned) return res.status(403).json({ error: user.ban_reason ? `Hisobingiz bloklangan: ${user.ban_reason}` : 'Hisobingiz bloklangan.', code: 'BANNED' })
    if (getSetting('maintenance_on') === '1' && !isAdminId(user.id)) return res.status(503).json({ error: getSetting('maintenance_msg'), code: 'MAINTENANCE' })
    req.user = touchStreak(user)
    next()
  }
}
