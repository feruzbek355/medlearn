import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import path from 'node:path'
import fs from 'node:fs'
import { db, seedContent } from './db.js'
import { authMiddleware } from './auth.js'
import routes from './routes.js'
import duels, { cleanupDuels } from './duels.js'
import admin from './admin.js'
import { createBot, startReminders } from './bot.js'

const token = process.env.BOT_TOKEN
const devAuth = process.env.DEV_AUTH === '1'
const webAppUrl = process.env.WEBAPP_URL || ''
const port = Number(process.env.PORT || 3000)

if (!token && !devAuth) {
  console.error('BOT_TOKEN topilmadi. .env.example asosida .env yarating (yoki lokal sinov uchun DEV_AUTH=1 qo‘ying).')
  process.exit(1)
}
if (devAuth) console.warn('⚠️  DEV_AUTH=1 — autentifikatsiya o‘chirilgan. Productionda UNI O‘CHIRING!')

seedContent()

const app = express()
app.disable('x-powered-by')
if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1) // Nginx/Cloudflare orqasida bo'lsa
app.use(cors({ origin: webAppUrl || true }))
app.use(express.json({ limit: '50kb' }))

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'MedLearn Telegram WebApp' }))
app.use('/admin-api', admin)
app.use('/api', authMiddleware({ botToken: token, devAuth }))
// Oddiy chegara: bir foydalanuvchidan daqiqasiga 400 ta so'rov (duel so'rovi ~75/daq)
const hits = new Map()
app.use('/api', (req, res, next) => {
  const k = req.user.id, now = Date.now()
  const h = hits.get(k)
  if (!h || now > h.reset) hits.set(k, { n: 1, reset: now + 60000 })
  else if (++h.n > 400) return res.status(429).json({ error: 'Juda ko‘p so‘rov. Biroz kuting.' })
  next()
})
setInterval(() => { const now = Date.now(); for (const [k, h] of hits) if (now > h.reset) hits.delete(k) }, 5 * 60000).unref()
app.use('/api/duels', duels)
app.use('/api', routes)
app.use('/api', (_req, res) => res.status(404).json({ error: 'Topilmadi' }))

const dist = path.resolve('dist')
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { maxAge: '1h', setHeaders: (res, f) => f.endsWith('index.html') && res.setHeader('Cache-Control', 'no-cache') }))
  // Admin panel alohida sahifa (admin.html), qolgan hamma narsa — ilova (index.html)
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next()
    const adminPage = path.join(dist, 'admin.html')
    if ((req.path === '/admin' || req.path.startsWith('/admin/')) && fs.existsSync(adminPage)) return res.sendFile(adminPage)
    res.sendFile(path.join(dist, 'index.html'))
  })
} else {
  console.warn('dist/ topilmadi — avval `npm run build` qiling (yoki dev rejimda Vite ishlating).')
}

app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'So‘rov formati noto‘g‘ri.' })
  console.error(err)
  res.status(500).json({ error: 'Server xatosi. Keyinroq urinib ko‘ring.' })
})

let bot = null
if (token) {
  const isHttps = /^https:\/\//.test(webAppUrl)
  if (!isHttps) console.warn('⚠️  WEBAPP_URL HTTPS bo‘lishi shart (Telegram faqat HTTPS ni ochadi). Bot tugmalari ishlamaydi.')
  bot = createBot({ token, webAppUrl: webAppUrl || 'https://example.com' })
  app.locals.bot = bot
  app.locals.botUsername = (process.env.BOT_USERNAME || '').replace(/^@/, '') || null
  if (!app.locals.botUsername) bot.telegram.getMe().then((me) => { app.locals.botUsername = me.username }).catch(() => {})
  if (isHttps) {
    bot.telegram.setChatMenuButton({ menuButton: { type: 'web_app', text: 'MedLearn', web_app: { url: webAppUrl } } }).catch(() => {})
    startReminders(bot, webAppUrl)
  }
  bot.launch({ dropPendingUpdates: true }, () => console.log('🤖 Telegram bot ishga tushdi'))
    .catch((e) => console.error('Bot ishga tushmadi:', e.message))
}

// Katta bazada so'rov rejalashtiruvchisi (query planner) statistikasini yangilab turadi
setInterval(() => { try { db.pragma('optimize') } catch { /* e'tiborsiz */ } }, 6 * 3600 * 1000).unref()
try { db.pragma('optimize') } catch { /* e'tiborsiz */ }
setInterval(() => { try { cleanupDuels() } catch (e) { console.error('Tozalash xatosi:', e.message) } }, 3600 * 1000).unref()
cleanupDuels()

const server = app.listen(port, () => console.log(`🚀 MedLearn server http://localhost:${port} da ishlamoqda`))

const stop = (sig) => { bot?.stop(sig); server.close(() => process.exit(0)) }
process.once('SIGINT', () => stop('SIGINT'))
process.once('SIGTERM', () => stop('SIGTERM'))
