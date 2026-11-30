import { useState } from 'react'
import { X, ArrowRight, BookOpen, Brain, ChartNoAxesColumnIncreasing, ChevronRight, Flame, GraduationCap, Play, Stethoscope, Target, Timer, Zap, Lock } from 'lucide-react'
import { useApp } from '../AppContext.jsx'
import { CaseIcon, ProgressRing, initial } from '../components/ui.jsx'
import { StethoArt } from '../components/art.jsx'

export default function HomePage() {
  const { user, casesData, setTab, openCase, openSheet, openGame, haptic, announcement } = useApp()
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem('ml_ann') } catch { return null } })
  const closeAnn = () => { try { localStorage.setItem('ml_ann', announcement) } catch { /* private mode */ } setHidden(announcement) }
  const total = user.stats.totalCases || 1
  const done = user.stats.done
  const pct = Math.round((done / total) * 100)
  const goal = user.settings.daily_goal

  const quick = [
    { title: 'Klinik keyslar', sub: 'Haqiqiy holatlar', icon: Stethoscope, color: 'blue', run: () => setTab('cases') },
    { title: 'Klinik tahlil', sub: 'Differensial tashxis', icon: Brain, color: 'purple', run: () => setTab('cases') },
    { title: 'Mini testlar', sub: 'Tezkor nazorat', icon: BookOpen, color: 'green', run: () => openGame('quick') },
    { title: 'Amaliy ko‘nikma', sub: 'Atamalar mashqi', icon: Target, color: 'orange', run: () => openGame('terms') },
  ]

  return (
    <main className="page home-page">
      {announcement && hidden !== announcement && (
        <div className="announce" role="status"><span>📢 {announcement}</span><button onClick={closeAnn} aria-label="Yopish"><X size={16} /></button></div>
      )}
      <section className="welcome">
        <div className="avatar">{initial(user.name)}<i /></div>
        <div><strong>{user.display_name || user.first_name || user.name}</strong><span>{user.course || 'Profilni to‘ldiring'}</span></div>
        <div className="streak"><Flame size={19} fill="#ff7a1a" /> <b>{user.streak} kun</b><span>Faol o‘quvchi</span></div>
      </section>

      <section className="hero-card blue-hero">
        <div className="hero-copy">
          <span className="eyebrow"><GraduationCap size={16} /> Yangilik</span>
          <h1>Yangi klinik keyslar!</h1>
          <p>Haqiqiy klinik holatlar asosida<br />fikrlashni rivojlantiring.</p>
          <button onClick={() => { haptic(); setTab('cases') }}>Batafsil <ArrowRight size={18} /></button>
        </div>
        <StethoArt className="hero-art" />
        <div className="dots"><i /><i /><i /><i /></div>
      </section>

      <section className="progress-card">
        <div>
          <div className="card-title"><span className="mini-icon"><ChartNoAxesColumnIncreasing size={21} /></span><b>O‘quv progressi</b></div>
          <div className="progress-numbers"><b>{done} / {user.stats.totalCases}</b><span>Keyslar bajarildi</span></div>
        </div>
        <svg className="pulse" viewBox="0 0 190 64"><path d="M2 40h38l12-20 18 38 28-53 22 45 22-24 15 14h31" /></svg>
        <ProgressRing value={pct} />
      </section>

      <button className="goal-strip" onClick={() => openSheet('plan')}>
        <Target size={18} />
        <span>Bugungi maqsad: <b>{Math.min(user.stats.todayDone, goal)} / {goal}</b> keys</span>
        <div className="goal-bar"><i style={{ width: `${Math.min(100, (user.stats.todayDone / goal) * 100)}%` }} /></div>
      </button>

      <section className="quick-grid">
        {quick.map(({ title, sub, icon: Icon, color, run }) => (
          <button className="quick-card" key={title} onClick={() => { haptic(); run() }}>
            <span className={`qi ${color}`}><Icon size={24} /></span>
            <strong>{title}</strong><span className="qs">{sub}</span><ChevronRight size={18} />
          </button>
        ))}
      </section>

      <section className="recent">
        <div className="section-head"><h2><Zap size={20} fill="#ffb11a" /> So‘nggi qo‘shilgan keyslar</h2><button onClick={() => setTab('cases')}>Barchasi <ArrowRight size={16} /></button></div>
        {casesData?.newest.map((item) => (
          <button className="case-row" key={item.id} onClick={() => openCase(item.id)}>
            <span className={`case-icon ${item.color}`}><CaseIcon type={item.icon} /></span>
            <span className="case-name"><strong>{item.title}</strong><small className="m2"><Timer size={12} /> {item.duration}<i>•</i><ChartNoAxesColumnIncreasing size={12} /> {item.level}</small></span>
            <span className="play">{item.pro && !user.pro ? <Lock size={17} /> : <Play size={18} fill="currentColor" />}</span>
          </button>
        ))}
      </section>
    </main>
  )
}
