import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { api } from './api.js'
import { tg, colorScheme, haptic as hapticRaw, setHapticEnabled } from './tg.js'

const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)

const resolveTheme = (pref) => (pref === 'dark' || pref === 'light' ? pref : colorScheme())

export function AppProvider({ children }) {
  const [boot, setBoot] = useState(null)       // { user, plans, support, devAuth }
  const [casesData, setCasesData] = useState(null)
  const [casesVersion, setCasesVersion] = useState(0)   // Keyslar sahifasi ro'yxatni qayta yuklashi uchun
  const [error, setError] = useState(null)
  const [errorCode, setErrorCode] = useState(null)
  const [tab, setTab] = useState('home')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [caseId, setCaseId] = useState(null)
  const [modelSlug, setModelSlug] = useState(null)
  const [game, setGame] = useState(null)
  const [duel, setDuel] = useState(null)       // { mode: 'bot'|'friend' } yoki { join: id }
  const deepLinked = useRef(false)
  const [sheet, setSheet] = useState(null)     // { type, props }
  const [toastMsg, setToastMsg] = useState(null)
  const toastTimer = useRef()

  const toast = useCallback((msg) => {
    setToastMsg(msg)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToastMsg(null), 2600)
  }, [])

  const reloadCases = useCallback(async () => { setCasesData(await api.cases()); setCasesVersion((v) => v + 1) }, [])
  const refreshUser = useCallback(async () => {
    const b = await api.bootstrap()
    setBoot(b)
    return b.user
  }, [])

  const load = useCallback(async () => {
    setError(null); setErrorCode(null)
    try {
      const [b, c] = await Promise.all([api.bootstrap(), api.cases()])
      setBoot(b)
      setCasesData(c)
    } catch (e) {
      setError(e.message); setErrorCode(e.code || null)
    }
  }, [])

  useEffect(() => {
    if (tg) { tg.ready(); tg.expand(); try { tg.disableVerticalSwipes?.() } catch { /* ixtiyoriy */ } }
    load()
  }, [load])

  // Mavzu: foydalanuvchi sozlamasi → aks holda Telegram/tizim mavzusi
  const user = boot?.user
  const themePref = user?.settings?.theme || localStorage.getItem('ml_theme') || 'auto'
  useEffect(() => {
    const apply = () => {
      const t = resolveTheme(themePref)
      document.documentElement.dataset.theme = t
      try { localStorage.setItem('ml_theme', themePref) } catch { /* private mode */ }
      const c = t === 'dark' ? '#0f1a2e' : '#eef5ff'
      try { tg?.setHeaderColor?.(c); tg?.setBackgroundColor?.(c) } catch { /* eski versiya */ }
    }
    apply()
    tg?.onEvent?.('themeChanged', apply)
    return () => tg?.offEvent?.('themeChanged', apply)
  }, [themePref])
  useEffect(() => { setHapticEnabled(user?.settings?.haptic !== false) }, [user?.settings?.haptic])

  const saveSettings = useCallback(async (patch) => {
    // Optimistik yangilash
    setBoot((b) => b && { ...b, user: { ...b.user, settings: { ...b.user.settings, ...patch } } })
    try {
      const { settings } = await api.updateSettings(patch)
      setBoot((b) => b && { ...b, user: { ...b.user, settings } })
    } catch (e) { toast(e.message); load() }
  }, [load, toast])

  // Do'st havolasi: t.me/bot?startapp=duel_<id> yoki ?duel=<id>
  useEffect(() => {
    if (!boot || deepLinked.current) return
    deepLinked.current = true
    const sp = tg?.initDataUnsafe?.start_param || ''
    const id = /^duel_([\w-]{6,})$/.exec(sp)?.[1] || new URLSearchParams(location.search).get('duel')
    if (id) { setTab('games'); setDuel({ join: id }) }
  }, [boot])

  const value = useMemo(() => ({
    user, plans: boot?.plans || [], support: boot?.support, devAuth: boot?.devAuth,
    casesData, casesVersion, reloadCases, refreshUser, load, error, errorCode,
    announcement: boot?.announcement || '', isAdmin: !!boot?.isAdmin,
    tab, setTab, settingsOpen, setSettingsOpen,
    caseId, openCase: setCaseId, duel, openDuel: setDuel, modelSlug, openModel: setModelSlug, game, openGame: setGame,
    sheet, openSheet: (type, props = {}) => setSheet({ type, props }), closeSheet: () => setSheet(null),
    toast, toastMsg, saveSettings, haptic: hapticRaw,
    resolvedTheme: resolveTheme(themePref),
  }), [user, boot, casesData, casesVersion, reloadCases, refreshUser, load, error, errorCode, tab, settingsOpen, caseId, duel, modelSlug, game, sheet, toast, toastMsg, saveSettings, themePref])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
