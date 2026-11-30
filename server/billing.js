import { db } from './db.js'
import { todayStr } from './auth.js'

import { getNum } from './settings.js'

// Narxlar Telegram Stars (XTR) da. Admin paneldan (Sozlamalar) o'zgartiriladi.
export const plans = () => ({
  m1: { id: 'm1', title: '1 oy', days: 30, stars: getNum('price_m1') },
  m3: { id: 'm3', title: '3 oy', days: 90, stars: getNum('price_m3') },
  m12: { id: 'm12', title: '12 oy', days: 365, stars: getNum('price_m12') },
})

export const isPro = (user) => !!user.pro_until && user.pro_until >= todayStr()

export function grantPro(userId, planId, chargeId = null, stars = 0, customDays = null) {
  const plan = customDays ? { days: customDays } : plans()[planId]
  if (!plan) throw new Error('Noma’lum tarif')
  return db.transaction(() => {
    if (chargeId) {
      const dup = db.prepare('SELECT 1 FROM payments WHERE charge_id=?').get(chargeId)
      if (dup) return null
      db.prepare('INSERT INTO payments (charge_id,user_id,plan,stars) VALUES (?,?,?,?)').run(chargeId, userId, planId, stars)
    }
    const u = db.prepare('SELECT pro_until FROM users WHERE id=?').get(userId)
    const today = todayStr()
    const base = u?.pro_until && u.pro_until > today ? new Date(u.pro_until + 'T00:00:00Z') : new Date(today + 'T00:00:00Z')
    base.setUTCDate(base.getUTCDate() + plan.days)
    const until = base.toISOString().slice(0, 10)
    db.prepare('UPDATE users SET pro_until=? WHERE id=?').run(until, userId)
    return until
  })()
}
