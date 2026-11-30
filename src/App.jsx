import { lazy, Suspense, useCallback } from 'react'
import { Activity, Box, Crown, Gamepad2, Home, Layers3, Trophy, UserRound } from 'lucide-react'
import { AppProvider, useApp } from './AppContext.jsx'
import HomePage from './pages/Home.jsx'
import CasesPage, { CaseRunner } from './pages/Cases.jsx'
import GamesPage, { GameRunner } from './pages/Games.jsx'
import DuelRunner from './pages/Duel.jsx'
import ModelsPage from './pages/Models.jsx'
import ProfilePage from './pages/Profile.jsx'
import SettingsPage from './pages/Settings.jsx'
import SheetHost from './components/Sheets.jsx'
import { ErrorBox, Loading } from './components/ui.jsx'
import './App.css'
import './extra.css'
import './dark.css'
import './theme.css'

const Find3D = lazy(() => import('./pages/Find3D.jsx'))
const Model3D = lazy(() => import('./components/Model3D.jsx'))

const tabs = [
  { id: 'games', label: 'O‘yinlar', icon: Gamepad2 },
  { id: 'cases', label: 'Keyslar', icon: Layers3 },
  { id: 'home', label: 'Bosh sahifa', icon: Home },
  { id: 'models', label: '3D model', icon: Box },
  { id: 'profile', label: 'Profil', icon: UserRound },
]

function Brand() {
  const { user, openSheet, haptic } = useApp()
  return (
    <header className="brandbar">
      <div className="brand">
        <div className="brand-mark"><Activity size={24} /></div>
        <div><strong>MedLearn</strong><small>Klinik fikrlash platformasi</small></div>
      </div>
      <div className="top-actions">
        <button className="rating-chip" onClick={() => { haptic(); openSheet('leaderboard') }}><Trophy size={17} /> <span>Reyting: <b>#{user.rank}</b></span></button>
        <button className="pro-chip" onClick={() => { haptic(); openSheet('plans') }}><Crown size={17} /> <b>Pro</b></button>
      </div>
    </header>
  )
}

function BottomNav() {
  const { tab, setTab, haptic } = useApp()
  return (
    <nav className="bottom-nav">
      {tabs.map(({ id, label, icon: Icon }) => (
        <button key={id} className={tab === id ? 'active' : ''} onClick={() => { haptic(); setTab(id); window.scrollTo({ top: 0 }) }}>
          <Icon size={23} strokeWidth={2.2} /><span>{label}</span>
        </button>
      ))}
    </nav>
  )
}

function Shell() {
  const { user, error, errorCode, load, tab, settingsOpen, setSettingsOpen, caseId, openCase, modelSlug, openModel, game, openGame, duel, openDuel, toastMsg } = useApp()
  const closeSettings = useCallback(() => setSettingsOpen(false), [setSettingsOpen])
  const closeCase = useCallback(() => openCase(null), [openCase])
  const closeModel = useCallback(() => openModel(null), [openModel])
  const closeGame = useCallback(() => openGame(null), [openGame])
  const closeDuel = useCallback(() => openDuel(null), [openDuel])

  if (errorCode === 'MAINTENANCE') return <div className="app-shell"><div className="state-box big-state"><div className="empty-ico">🛠</div><h2>Texnik ishlar</h2><span>{error}</span><button className="btn-primary" onClick={load}>Qayta tekshirish</button></div></div>
  if (errorCode === 'BANNED') return <div className="app-shell"><div className="state-box big-state"><div className="empty-ico">🚫</div><h2>Kirish cheklangan</h2><span>{error}</span></div></div>
  if (error) return <div className="app-shell"><ErrorBox text={error} retry={load} /></div>
  if (!user) return <div className="app-shell"><Loading text="MedLearn yuklanmoqda…" /></div>

  const page = {
    home: <HomePage />, games: <GamesPage />, cases: <CasesPage />, models: <ModelsPage />, profile: <ProfilePage />,
  }[tab]

  return (
    <div className="app-shell">
      {settingsOpen ? <SettingsPage close={closeSettings} /> : (
        <>
          <Brand />
          {page}
          <BottomNav />
        </>
      )}
      <SheetHost />
      {caseId != null && <CaseRunner key={caseId} id={caseId} onClose={closeCase} />}
      {duel && <DuelRunner key={duel.join || duel.mode} {...duel} onClose={closeDuel} />}
      {game === 'find3d' && <Suspense fallback={<div className="f3d"><div className="f3d-loading"><div className="spinner big" /></div></div>}><Find3D key="find3d" onClose={closeGame} /></Suspense>}
      {game && game !== 'find3d' && <GameRunner key={game} game={game} onClose={closeGame} />}
      {modelSlug && <Suspense fallback={<div className="viewer"><Loading text="3D modul yuklanmoqda…" /></div>}><Model3D key={modelSlug} slug={modelSlug} onClose={closeModel} /></Suspense>}
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
    </div>
  )
}

export default function App() {
  return <AppProvider><Shell /></AppProvider>
}
