import { Telegraf, Markup } from 'telegraf'
import { db } from './db.js'
import { grantPro, plans } from './billing.js'
import { todayStr } from './auth.js'

export function createBot({ token, webAppUrl }) {
  const bot = new Telegraf(token)
  const open = (text = '🚀 Boshlash') => Markup.inlineKeyboard([[Markup.button.webApp(text, webAppUrl)]])

  bot.start(async (ctx) => {
    db.prepare('INSERT INTO users (id, first_name, last_name, username) VALUES (?,?,?,?) ON CONFLICT(id) DO NOTHING')
      .run(ctx.from.id, ctx.from.first_name || null, ctx.from.last_name || null, ctx.from.username || null)
    db.prepare('UPDATE users SET chat_ok=1 WHERE id=?').run(ctx.from.id)
    // Do'st havolasi /start duel_<id> orqali kelsa — to'g'ridan-to'g'ri duelga olib boradi
    const payload = ctx.startPayload || ''
    if (/^duel_[\w-]{6,}$/.test(payload)) {
      const url = `${webAppUrl}${webAppUrl.includes('?') ? '&' : '?'}duel=${payload.slice(5)}`
      return ctx.reply('🪢 Do‘stingiz sizni Arqon tortishga chaqirdi!', Markup.inlineKeyboard([[Markup.button.webApp('O‘yinga qo‘shilish', url)]]))
    }
    const name = ctx.from?.first_name || 'Talaba'
    await ctx.reply(
      `Assalomu alaykum, ${name}! 👋\nMedLearn klinik fikrlash platformasiga xush kelibsiz.\n\nKeyslarni yeching, o‘yinlarda qatnashing va 3D anatomiyani o‘rganing.`,
      open(),
    )
  })

  // Admin panelga havola (faqat ADMIN_IDS dagilarga)
  bot.command('admin', (ctx) => {
    const ids = (process.env.ADMIN_IDS || process.env.ADMIN_ID || '').split(',').map((x) => Number(x.trim()))
    if (!ids.includes(ctx.from.id)) return
    return ctx.reply('🛠 Admin panel', Markup.inlineKeyboard([[Markup.button.webApp('Admin panelni ochish', `${webAppUrl.replace(/\/$/, '')}/admin`)]]))
  })

  bot.command('app', (ctx) => ctx.reply('MedLearn WebAppni ochish:', open('WebAppni ochish')))

  bot.command('top', (ctx) => {
    const rows = db.prepare('SELECT first_name, display_name, points FROM users WHERE points>0 ORDER BY points DESC LIMIT 10').all()
    const medals = ['🥇', '🥈', '🥉']
    const text = rows.length
      ? rows.map((r, i) => `${medals[i] || `${i + 1}.`} ${r.display_name || r.first_name || 'Foydalanuvchi'} — ${r.points}`).join('\n')
      : 'Hozircha reyting bo‘sh.'
    return ctx.reply(`🏆 Top 10\n\n${text}`, open('Reytingni ochish'))
  })

  bot.command('stats', (ctx) => {
    const u = db.prepare('SELECT points, streak FROM users WHERE id=?').get(ctx.from.id)
    if (!u) return ctx.reply('Avval WebAppni oching.', open())
    const done = db.prepare(`SELECT COUNT(*) c FROM case_progress WHERE user_id=? AND status='done'`).get(ctx.from.id).c
    return ctx.reply(`📊 Natijalaringiz\n\n🪙 Ball: ${u.points}\n🔥 Ketma-ket kunlar: ${u.streak}\n✅ Bajarilgan keyslar: ${done}`, open('Davom etish'))
  })

  // Telegram Stars orqali Pro to'lovi
  bot.on('pre_checkout_query', async (ctx) => {
    const [kind, plan] = String(ctx.preCheckoutQuery.invoice_payload || '').split(':')
    await ctx.answerPreCheckoutQuery(kind === 'pro' && !!plans()[plan], 'Tarif topilmadi')
  })
  bot.on('successful_payment', async (ctx) => {
    const pay = ctx.message.successful_payment
    const [, plan] = pay.invoice_payload.split(':')
    const until = grantPro(ctx.from.id, plan, pay.telegram_payment_charge_id, pay.total_amount)
    if (until) await ctx.reply(`🎉 Pro faollashtirildi! Amal qilish muddati: ${until}`, open('Ochish'))
  })

  bot.catch((err) => console.error('Bot xatosi:', err.message))
  return bot
}

// Kunlik eslatma: Toshkent vaqti bilan 18:00 da, bugun kirmagan va bildirishnomani yoqqan foydalanuvchilarga
export function startReminders(bot, webAppUrl) {
  const tick = async () => {
    const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tashkent', hour: '2-digit', hour12: false }).format(new Date()))
    if (hour !== 18) return
    const today = todayStr()
    const users = db.prepare(`SELECT id, first_name, settings FROM users
      WHERE chat_ok=1 AND (last_active IS NULL OR last_active < ?) AND (last_reminder IS NULL OR last_reminder < ?)`).all(today, today)
    for (const u of users) {
      const s = JSON.parse(u.settings || '{}')
      if (s.notifications === false) continue
      db.prepare('UPDATE users SET last_reminder=? WHERE id=?').run(today, u.id)
      try {
        await bot.telegram.sendMessage(u.id, `📚 ${u.first_name || 'Talaba'}, bugun hali bitta ham keys yechmadingiz. Seriyangizni saqlab qoling!`,
          Markup.inlineKeyboard([[Markup.button.webApp('Keysni boshlash', webAppUrl)]]))
      } catch (e) {
        if (e.response?.error_code === 403) db.prepare('UPDATE users SET chat_ok=0 WHERE id=?').run(u.id)
      }
      await new Promise((r) => setTimeout(r, 60)) // Telegram limitlari
    }
  }
  return setInterval(() => tick().catch((e) => console.error('Eslatma xatosi:', e.message)), 10 * 60 * 1000)
}
