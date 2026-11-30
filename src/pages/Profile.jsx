import { ArrowRight, Award, Building2, GraduationCap as Cap, Phone, Bell, Bookmark, ChartNoAxesColumnIncreasing, ChevronRight, Crown, Flame, Gamepad2, GraduationCap, Pencil, Settings, Stethoscope, Target, Trophy, UserRound, WalletCards } from 'lucide-react'
import { useApp } from '../AppContext.jsx'
import { initial } from '../components/ui.jsx'
import { BooksArt, CrownArt } from '../components/art.jsx'

export default function ProfilePage() {
  const { user, setSettingsOpen, openSheet, haptic, isAdmin } = useApp()
  const sheet = (type) => () => { haptic(); openSheet(type) }
  const tiles = [
    [WalletCards, 'Hisobni to‘ldirish', 'plans', 'blue'], [Crown, 'Tariflar', 'plans', 'gold'], [ChartNoAxesColumnIncreasing, 'Mening natijalarim', 'results', 'green'],
    [Award, 'Yutuqlarim', 'achievements', 'orange'], [Bookmark, 'Saqlanganlar', 'saved', 'red'], [UserRound, 'Reyting jadvali', 'leaderboard', 'purple'],
    [GraduationCap, 'Mening o‘quv rejam', 'plan', 'teal'], [Pencil, 'Profilni tahrirlash', 'edit', 'blue'], [Settings, 'Sozlamalar', 'settings', 'gray'],
  ]
  const stats = [
    [`${user.stats.done} / ${user.stats.totalCases}`, 'Bajarilgan keyslar', Target],
    [user.points.toLocaleString('ru-RU'), 'Jami ball', Gamepad2],
    [`#${user.rank}`, 'Reytingda o‘rin', Trophy],
    [`${user.streak} kun`, 'Faol o‘quvchi', Flame],
  ]
  const fmtDate = (d) => new Date(d + 'T00:00:00').toLocaleDateString('uz-UZ', { day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <main className="page profile-page">
      <section className="profile-hero">
        <div className="big-avatar">{initial(user.name)}<i />{user.pro && <em className="pro-badge"><Crown size={15} /></em>}</div>
        <div className="profile-name">
          <div><h1>{user.name}</h1></div>
          <p>{user.course || 'Kursni kiriting'}</p>
          <button className="plan" onClick={sheet('plans')}>
            <Crown /> <span><b>{user.pro ? 'Pro tarif' : 'Oddiy tarif'}</b><small>{user.pro ? `${fmtDate(user.pro_until)} gacha` : 'Pro’ga o‘tish mumkin'}</small></span><ChevronRight />
          </button>
        </div>
        <BooksArt className="profile-art" />
        <div className="profile-actions">
          <button onClick={sheet('edit')} aria-label="Profilni tahrirlash"><Pencil size={18} /></button>
          <button className="profile-settings" onClick={() => setSettingsOpen(true)} aria-label="Sozlamalar"><Bell size={18} /><span /><Settings size={18} /></button>
        </div>
      </section>

      <section className="profile-stats">
        {stats.map(([value, label, Icon]) => <div key={label}><Icon /><b>{value}</b><span>{label}</span></div>)}
      </section>

      <section className="profile-info">
        {[[Phone, 'Telefon raqam', user.phone], [Cap, 'Oliygoh', user.university], [Building2, 'Fakultet / Yo‘nalish', user.faculty]].map(([Icon, label, val]) => (
          <button key={label} onClick={sheet('edit')}><span className="pi-ico"><Icon size={20} /></span><div><small>{label}</small><b>{val || 'Kiritilmagan'}</b></div><ChevronRight size={18} /></button>
        ))}
      </section>

      <section className="profile-tiles">
        {tiles.map(([Icon, title, type, tone]) => (
          <button key={title} onClick={type === 'settings' ? () => { haptic(); setSettingsOpen(true) } : sheet(type)}>
            <span className={`tile-ico ${tone}`}><Icon size={22} /></span><b>{title}</b>
          </button>
        ))}
      </section>

      {isAdmin && (
        <button className="admin-link" onClick={() => { haptic(); window.location.assign('/admin') }}>🛠 Admin panelni ochish <ChevronRight /></button>
      )}

      {!user.pro && (
        <section className="pro-banner">
          <CrownArt className="crown-art" />
          <div><h2>Pro tarif bilan ko‘proq imkoniyatlar!</h2><p>✓ Barcha keyslar &nbsp; ✓ Qo‘shimcha imkoniyatlar &nbsp; ✓ Reklamasiz foydalanish</p></div>
          <button onClick={sheet('plans')}>Pro’ga o‘tish <ArrowRight /></button>
        </section>
      )}
    </main>
  )
}
