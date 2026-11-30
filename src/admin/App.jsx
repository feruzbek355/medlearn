import { useCallback, useEffect, useState } from 'react'
import { Activity, Bell, Box, ClipboardList, Gamepad2, LayoutDashboard, LogOut, Menu, MessageSquare, Moon, Settings, Sun, Users } from 'lucide-react'
import { api } from './api.js'
import { Spinner, useUi } from './ui.jsx'
import Dashboard from './pages/Dashboard.jsx'
import UsersPage from './pages/Users.jsx'
import Content from './pages/Content.jsx'
import Games from './pages/Games.jsx'
import Feedback from './pages/Feedback.jsx'
import System from './pages/System.jsx'

const NAV = [
  ['dashboard', 'Boshqaruv paneli', LayoutDashboard, Dashboard],
  ['users', 'Foydalanuvchilar', Users, UsersPage],
  ['content', 'Kontent', ClipboardList, Content],
  ['games', 'O‘yinlar va to‘lovlar', Gamepad2, Games],
  ['feedback', 'Fikr-mulohazalar', MessageSquare, Feedback],
  ['system', 'Tizim', Settings, System],
]
const route = () => { const h = location.hash.replace(/^#\/?/, '').split('/')[0]; return NAV.some((n) => n[0] === h) ? h : 'dashboard' }

function Login({ onDone }) {
  const [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('')
    try { await api('/login', { method: 'POST', body: { password: pw } }); onDone() } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <div className="login">
      <form className="card" onSubmit={submit}>
        <div className="card-body form">
          <div className="brand" style={{ color: 'var(--tx)', padding: 0 }}><i><Activity size={20} color="#fff" /></i> MedLearn Admin</div>
          <p className="muted" style={{ margin: 0 }}>Admin parolini kiriting yoki Telegram’dagi bot orqali (/admin) kiring.</p>
          <input className="input" type="password" placeholder="Parol" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus autoComplete="current-password" />
          {err && <div className="msg err">{err}</div>}
          <button className="btn primary" disabled={busy || !pw} style={{ justifyContent: 'center' }}>{busy ? 'Tekshirilmoqda…' : 'Kirish'}</button>
        </div>
      </form>
    </div>
  )
}

export default function App() {
  const { toast } = useUi()
  const [auth, setAuth] = useState('checking')   // checking | in | out
  const [page, setPage] = useState(route())
  const [open, setOpen] = useState(false)
  const [theme, setTheme] = useState(() => localStorage.getItem('adm_theme') || 'auto')
  const [badge, setBadge] = useState(0)

  const check = useCallback(async () => {
    try { await api('/me'); setAuth('in'); return }
    catch { /* kirmagan */ }
    // Telegram ichida ochilgan bo'lsa, ADMIN_IDS bo'yicha avtomatik kirish
    const initData = window.Telegram?.WebApp?.initData
    if (initData) { try { await api('/login', { method: 'POST', body: { initData } }); setAuth('in'); return } catch { /* admin emas */ } }
    setAuth('out')
  }, [])
  useEffect(() => { check() }, [check])
  useEffect(() => { const h = () => setAuth('out'); window.addEventListener('admin-unauth', h); return () => window.removeEventListener('admin-unauth', h) }, [])
  useEffect(() => { const h = () => { setPage(route()); setOpen(false) }; window.addEventListener('hashchange', h); return () => window.removeEventListener('hashchange', h) }, [])
  useEffect(() => { if (theme === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.dataset.theme = theme; localStorage.setItem('adm_theme', theme) }, [theme])
  useEffect(() => { if (auth === 'in') api('/stats').then((s) => setBadge(s.activity.feedbackNew)).catch(() => {}) }, [auth, page])

  if (auth === 'checking') return <Spinner />
  if (auth === 'out') return <Login onDone={() => setAuth('in')} />
  const Page = NAV.find((n) => n[0] === page)[3]
  const logout = async () => { await api('/logout', { method: 'POST' }).catch(() => {}); setAuth('out'); toast('Chiqildi') }
  const go = (id) => { location.hash = `/${id}` }

  return (
    <div className="shell">
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <aside className={`side ${open ? 'open' : ''}`}>
        <div className="brand"><i><Activity size={20} color="#fff" /></i> MedLearn</div>
        {NAV.map(([id, label, Icon]) => (
          <button key={id} className={`nav ${page === id ? 'on' : ''}`} onClick={() => go(id)}><Icon size={18} /> {label}{id === 'feedback' && badge > 0 && <em>{badge}</em>}</button>
        ))}
        <div className="sp" />
        <button className="nav" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />} {theme === 'dark' ? 'Kunduzgi' : 'Tungi'} rejim</button>
        <a className="nav" href="/" style={{ textDecoration: 'none' }}><Box size={18} /> Ilovaga qaytish</a>
        <button className="nav" onClick={logout}><LogOut size={18} /> Chiqish</button>
      </aside>
      <main className="main">
        <div className="top">
          <div className="row center-y gap"><button className="icon-btn burger" onClick={() => setOpen(true)} aria-label="Menyu"><Menu /></button><h1>{NAV.find((n) => n[0] === page)[1]}</h1></div>
          <div className="row center-y gap muted"><Bell size={16} /> {badge > 0 ? <a href="#/feedback">{badge} ta yangi fikr</a> : 'Yangi fikr yo‘q'}</div>
        </div>
        <Page />
      </main>
    </div>
  )
}
