// Admin paneldan o'zgartiriladigan sozlamalar (app_settings jadvali). Qiymat yo'q bo'lsa .env / standart qiymat ishlatiladi.
import { db } from './db.js'

db.exec('CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)')
let cache = null
const load = () => { cache = Object.fromEntries(db.prepare('SELECT key,value FROM app_settings').all().map((r) => [r.key, r.value])) }

const defaults = () => ({
  maintenance_on: '0',
  maintenance_msg: 'Ilovada texnik ishlar olib borilmoqda. Birozdan keyin qaytib keling.',
  announcement: '',
  price_m1: process.env.PRICE_M1 || '150',
  price_m3: process.env.PRICE_M3 || '400',
  price_m12: process.env.PRICE_M12 || '1200',
  duel_secs: process.env.DUEL_SECS || '60',
  duel_lobby_secs: process.env.DUEL_LOBBY_SECS || '60',
  duel_daily_cap: process.env.DUEL_DAILY_CAP || '300',
  support_username: (process.env.SUPPORT_USERNAME || '').replace(/^@/, ''),
  weekly_goal: '5',
  weekly_reward: '300',
})

export function getSetting(key) { if (!cache) load(); return cache[key] ?? defaults()[key] }
export const getNum = (key) => Number(getSetting(key))
export const allSettings = () => { if (!cache) load(); return { ...defaults(), ...cache } }

// Qiymatlarni tekshiradigan qoidalar (admin panel faqat shu kalitlarni o'zgartira oladi)
const num = (min, max) => (v) => { const n = Number(v); return Number.isInteger(n) && n >= min && n <= max ? String(n) : null }
const text = (max) => (v) => (typeof v === 'string' && v.length <= max ? v.trim() : null)
export const RULES = {
  maintenance_on: (v) => (v === '1' || v === '0' || v === true || v === false ? (v === '1' || v === true ? '1' : '0') : null),
  maintenance_msg: text(300), announcement: text(300),
  price_m1: num(1, 100000), price_m3: num(1, 100000), price_m12: num(1, 100000),
  duel_secs: num(20, 300), duel_lobby_secs: num(20, 300), duel_daily_cap: num(0, 5000),
  weekly_goal: num(1, 50), weekly_reward: num(0, 5000),
  support_username: (v) => (typeof v === 'string' && /^@?[A-Za-z0-9_]{0,32}$/.test(v) ? v.replace(/^@/, '') : null),
}

export function setSettings(obj) {
  const clean = {}
  for (const [k, v] of Object.entries(obj || {})) {
    if (!RULES[k]) continue
    const val = RULES[k](v)
    if (val === null) throw new Error(`“${k}” qiymati noto‘g‘ri`)
    clean[k] = val
  }
  db.transaction(() => {
    for (const [k, v] of Object.entries(clean)) db.prepare('INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(k, v)
  })()
  load()
  return clean
}
