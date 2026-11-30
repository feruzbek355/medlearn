import { ArrowLeft, Bell, ChevronRight, CircleHelp, Dna, Info, Languages, Link, Moon, Shield, ShieldCheck, Star, Trash2, Volume2 } from 'lucide-react'
import { useApp } from '../AppContext.jsx'
import { openLink } from '../tg.js'
import { pushBack } from '../tg.js'
import { useEffect } from 'react'

const Switch = ({ on }) => <span className={`switch ${on ? 'on' : ''}`}><i /></span>

export default function SettingsPage({ close }) {
  const { user, saveSettings, resolvedTheme, openSheet, support, toast, haptic } = useApp()
  const s = user.settings
  useEffect(() => pushBack(close), [close])
  const info = (key) => () => openSheet('info', { topic: key })

  const help = () => {
    if (support) openLink(`https://t.me/${support.replace(/^@/, '')}`)
    else openSheet('info', { topic: 'help' })
  }
  const symbols = [
    [Info, 'Ilova haqida', 'Versiya 1.0.0', info('about')],
    [CircleHelp, 'Yordam va qo‘llab-quvvatlash', '', help],
    [Star, 'Taklif va fikr-mulohaza', '', () => openSheet('feedback')],
    [Dna, 'Foydalanish shartlari', '', info('terms')],
    [Shield, 'Maxfiylik siyosati', '', info('privacy')],
  ]

  return (
    <main className="settings-page">
      <header><button onClick={close} aria-label="Orqaga"><ArrowLeft /></button><h1>Sozlamalar</h1></header>
      <section>
        <h3>Asosiy</h3>
        <button onClick={() => toast('Hozircha faqat o‘zbek tili mavjud. Boshqa tillar tez orada!')}><Languages /><span>Til</span><ChevronRight /></button>
        <button onClick={() => { haptic(); saveSettings({ theme: resolvedTheme === 'dark' ? 'light' : 'dark' }) }}><Moon /><span>Mavzu</span><Switch on={resolvedTheme === 'dark'} /></button>
        <button onClick={() => saveSettings({ notifications: !s.notifications })}><Bell /><span>Bildirishnomalar</span><Switch on={s.notifications} /></button>
        <button onClick={() => { saveSettings({ haptic: !s.haptic }); if (!s.haptic) setTimeout(() => haptic('medium'), 50) }}><Volume2 /><span>Tebranish (haptik)</span><Switch on={s.haptic} /></button>
      </section>
      <section>
        <h3>Hisob va xavfsizlik</h3>
        <button onClick={info('security')}><ShieldCheck /><div><b>Xavfsizlik</b><small>Kirish Telegram orqali himoyalangan</small></div><ChevronRight /></button>
        <button onClick={() => toast(user.username ? `Ulangan: @${user.username}` : 'Telegram hisobi ulangan')}><Link /><div><b>Ulangan hisoblar</b><small>{user.username ? `@${user.username}` : 'Telegram'}</small></div><b>Telegram</b><ChevronRight /></button>
        <button className="danger" onClick={() => openSheet('delete')}><Trash2 /><div><b>Hisobni o‘chirish</b><small>Barcha ma’lumotlar butunlay o‘chiriladi</small></div><ChevronRight /></button>
      </section>
      <section>
        <h3>Ilova haqida</h3>
        {symbols.map(([Icon, title, sub, run]) => (
          <button key={title} onClick={run}><span className="setting-symbol"><Icon /></span><div><b>{title}</b>{sub && <small>{sub}</small>}</div><ChevronRight /></button>
        ))}
      </section>
    </main>
  )
}
