import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, Bookmark, ChevronRight, Gamepad2, Search, Zap } from 'lucide-react'
import { useApp } from '../AppContext.jsx'
import { api } from '../api.js'
import { Empty, Loading, Sheet } from '../components/ui.jsx'
import { MiniCrown, TugArt } from '../components/art.jsx'

export default function GamesPage() {
  const { openGame, openDuel, openSheet, haptic, user } = useApp()
  const [ov, setOv] = useState(null)
  const reloadOv = () => api.gamesOverview().then(setOv).catch(() => setOv({ duel: { played: 0, won: 0 }, top: [], points: user.points }))
  useEffect(() => { reloadOv() }, [user.points]) // eslint-disable-line react-hooks/exhaustive-deps

  const duelGo = (mode) => () => { haptic(); openDuel({ mode }) }
  const medals = ['🥇', '🥈', '🥉']
  const go = (g) => () => { haptic(); openGame(g) }

  return (
    <main className="page">
      <section className="page-heading">
        <div className="heading-icon"><Gamepad2 size={29} /></div>
        <div><h1>O‘yinlar</h1><p>Bilimni o‘yin orqali mustahkamlang</p></div>
        <div className="coin"><span>🪙</span><b>{user.points}</b><button onClick={() => openSheet('results')} aria-label="Natijalarim">+</button></div>
      </section>

      <section className="game-banner">
        <div>
          <span className="eyebrow"><Zap size={15} /> Arqon tortish <em className="new-tag">YANGI</em></span>
          <h2>Bilimlar bellashuvi!</h2>
          <p>Glossariydagi atamalarni tez toping,<br />arqonni o‘z tomoningizga torting!</p>
          <div className="duel-btns">
            <button className="btn3d green" onClick={duelGo('bot')}>Ustoz bilan</button>
            <button className="btn3d blue" onClick={duelGo('friend')}>Do‘st bilan</button>
          </div>
        </div>
        <TugArt className="tug-art" />
      </section>

      <section className="game-menu">
        {[
          ['📖', 'Glossary', 'Tibbiy atamalar lug‘ati', () => openSheet('glossary')],
          ['🩺', 'Atamalar', 'Atamalar bilan tezkor mashq', go('terms')],
          ['⏱', 'Tezkor o‘yin', 'Qisqa savollar, tez javob', go('quick')],
        ].map(([emoji, title, sub, run], i) => (
          <button key={title} className={['blue', 'purple', 'orange'][i]} onClick={run}><span className="gm-ico">{emoji}</span><strong>{title}</strong><small>{sub}</small><ChevronRight /></button>
        ))}
      </section>

      <button className="find3d-card" onClick={go('find3d')}>
        <span className="f3d-ico">🫀</span>
        <div><b>3D’da toping <em className="new-tag">YANGI</em></b><small>Modelda so‘ralgan qismni bosing — anatomiyani o‘ynab o‘rganing</small></div>
        <ChevronRight />
      </button>

      <section className="contest">
        <div className="contest-main">
          <span className="trophy-icon">🏆</span>
          <div><h3>Arqon tortish</h3><p>Glossariy bo‘yicha 1v1 bellashuv</p>
            <div className="duel-stats"><span>🪢 <b>{ov?.duel.played ?? 0}</b> o‘yin</span><span>🏅 <b>{ov?.duel.won ?? 0}</b> g‘alaba</span></div></div>
          <button onClick={duelGo('bot')} aria-label="O‘ynash"><ChevronRight /></button>
        </div>
        <div className="contest-ranking">
          <div className="cr-head"><h4><span className="bars-ico">▮▮▮</span> O‘yinlar reytingi</h4><button onClick={() => openSheet('leaderboard')}>Barchasi →</button></div>
          {!ov ? <small>Yuklanmoqda…</small> : ov.top.length === 0 ? <small>Hali natijalar yo‘q — birinchi bo‘ling!</small> : (
            <div className="podium">{ov.top.map((t) => <span key={t.rank} className={`r${t.rank}`}><MiniCrown rank={t.rank} /><small>{t.name}</small><b>{t.score.toLocaleString('ru-RU')}</b></span>)}</div>
          )}
        </div>
      </section>

      {ov?.weekly && <WeeklyCard w={ov.weekly} onClaimed={reloadOv} />}
    </main>
  )
}

// Haftalik vazifa: N ta duel g'alabasi → mukofot ball (haftasiga bir marta)
function WeeklyCard({ w, onClaimed }) {
  const { refreshUser, toast, haptic } = useApp()
  const [busy, setBusy] = useState(false)
  const done = w.wins >= w.goal
  const claim = async () => {
    setBusy(true)
    try { const r = await api.claimWeekly(); haptic('success'); toast(`🎉 +${r.reward} ball oldingiz!`); await refreshUser(); onClaimed() } catch (e) { toast(e.message) } finally { setBusy(false) }
  }
  return (
    <section className="weekly">
      <span className="wk-ico">🗓</span>
      <div className="wk-body">
        <b>Haftalik vazifa</b>
        <small>Arqon tortish o‘yinida {w.goal} ta g‘alaba qozoning</small>
        <div className="wk-bar"><i style={{ width: `${Math.min(100, (w.wins / w.goal) * 100)}%` }} /><em>{Math.min(w.wins, w.goal)} / {w.goal}</em></div>
      </div>
      {w.claimed ? <span className="wk-reward got">✓ Olindi</span>
        : done ? <button className="wk-reward claim" disabled={busy} onClick={claim}>🪙 +{w.reward} olish</button>
        : <span className="wk-reward"><i>🪙</i> +{w.reward}<small>ball</small></span>}
    </section>
  )
}

// ---- O'yin oynasi (terms | quick) ----
const TITLES = { terms: 'Atamalar mashqi', quick: 'Tezkor o‘yin' }

export function GameRunner({ game, onClose }) {
  const { refreshUser, haptic, toast } = useApp()
  const [phase, setPhase] = useState('loading')
  const [s, setS] = useState(null)         // sessiya
  const [idx, setIdx] = useState(0)
  const [left, setLeft] = useState(0)
  const [fb, setFb] = useState(null)       // { choice, correct, correctIndex, points }
  const [sum, setSum] = useState(null)
  const [score, setScore] = useState(0)
  const busy = useRef(false)

  const begin = useCallback(async () => {
    setPhase('loading')
    try {
      const d = await api.startGame(game)
      setS(d); setIdx(0); setFb(null); setSum(null); setScore(0); setLeft(d.secs); setPhase('play')
    } catch (e) { toast(e.message); onClose() }
  }, [game, onClose, toast])

  useEffect(() => { if (phase === 'loading' && !s) begin() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const finish = useCallback(async (sid) => {
    try { setSum(await api.finishGame(sid)) } catch (e) { toast(e.message) }
    setPhase('end')
    refreshUser().catch(() => {})
  }, [refreshUser, toast])

  const answer = useCallback(async (choice) => {
    if (busy.current || !s || fb) return
    busy.current = true
    try {
      const r = await api.answerGame(s.sessionId, idx, choice)
      haptic(r.correct ? 'success' : choice === -1 ? 'warning' : 'error')
      setFb({ choice, ...r })
      setScore((x) => x + r.points)
    } catch (e) { toast(e.message) }
    busy.current = false
  }, [s, idx, fb, haptic, toast])

  // Taymer
  useEffect(() => {
    if (phase !== 'play' || fb) return
    if (left <= 0) { answer(-1); return }
    const t = setTimeout(() => setLeft((x) => x - 1), 1000)
    return () => clearTimeout(t)
  }, [phase, left, fb, answer])

  const next = () => {
    if (idx + 1 >= s.total) { finish(s.sessionId); return }
    setIdx(idx + 1); setFb(null); setLeft(s.secs)
  }

  const exit = () => { if (s && phase === 'play') api.finishGame(s.sessionId).catch(() => {}); onClose(); refreshUser().catch(() => {}) }

  const q = s?.questions[idx]
  return (
    <Sheet title={TITLES[game]} onClose={exit} tall>
      {phase === 'loading' && <Loading text="Savollar tayyorlanmoqda…" />}
      {phase === 'play' && q && (
        <>
          <div className="game-top">
            <span>{idx + 1} / {s.total}</span>
            <div className={`timer ${left <= 5 ? 'low' : ''}`}><i style={{ width: `${(left / s.secs) * 100}%` }} /><b>{left}s</b></div>
            <span>🪙 {score}</span>
          </div>
          <div className="question">
            <p className="q-text">{q.text}</p>
            {q.options.map((opt, i) => {
              let cls = 'opt'
              if (fb) cls += i === fb.correctIndex ? ' right' : i === fb.choice ? ' wrong' : ' dim'
              return <button key={opt} className={cls} disabled={!!fb} onClick={() => answer(i)}>{String.fromCharCode(65 + i)}. {opt}</button>
            })}
          </div>
          {fb && (
            <div className={`feedback ${fb.correct ? 'ok' : 'no'}`}>
              <b>{fb.correct ? `✅ To‘g‘ri! +${fb.points}` : fb.choice === -1 ? '⏰ Vaqt tugadi' : '❌ Noto‘g‘ri'}</b>
              <button className="btn-primary" onClick={next}>{idx + 1 >= s.total ? 'Natijani ko‘rish' : 'Keyingi'} <ArrowRight size={17} /></button>
            </div>
          )}
        </>
      )}
      {phase === 'end' && (
        <div className="result-box">
          <div className="result-emoji">{sum && sum.correct >= 8 ? '🏆' : sum && sum.correct >= 5 ? '👏' : '💪'}</div>
          <h3>O‘yin tugadi</h3>
          <p className="big-num">{sum?.correct ?? 0} / {sum?.total ?? 10} <span>to‘g‘ri</span></p>
          <p>Jami <b>+{sum?.points ?? 0}</b> ball 🪙{sum?.bonus ? ` (shundan ${sum.bonus} bonus — xatosiz!)` : ''}</p>
          <div className="btn-row">
            <button className="btn-ghost" onClick={() => begin()}>Yana o‘ynash</button>
            <button className="btn-primary" onClick={exit}>Yopish</button>
          </div>
        </div>
      )}
    </Sheet>
  )
}

// ---- Glossariy ----
export function GlossarySheet({ onClose }) {
  const { toast, haptic } = useApp()
  const [q, setQ] = useState('')
  const [data, setData] = useState(null)          // { terms, total, page, hasMore }
  const [more, setMore] = useState(false)
  useEffect(() => {
    let alive = true
    const t = setTimeout(() => api.terms(q, 1).then((d) => { if (alive) setData(d) }).catch((e) => toast(e.message)), 250)
    return () => { alive = false; clearTimeout(t) }
  }, [q, toast])
  const loadMore = async () => {
    setMore(true)
    try { const d = await api.terms(q, data.page + 1); setData((old) => ({ ...d, terms: [...old.terms, ...d.terms] })) } catch (e) { toast(e.message) } finally { setMore(false) }
  }
  const mark = async (t) => {
    haptic()
    try {
      const { bookmarked } = await api.toggleBookmark('term', t.id)
      setData((old) => ({ ...old, terms: old.terms.map((x) => (x.id === t.id ? { ...x, bookmarked } : x)) }))
    } catch (e) { toast(e.message) }
  }
  return (
    <Sheet title="Tibbiy atamalar lug‘ati" onClose={onClose} tall>
      <label className="search wide"><Search /><input placeholder="Atama qidirish…" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      {!data ? <Loading /> : data.terms.length === 0 ? <Empty text="Hech narsa topilmadi" /> : (
        <div className="term-list">
          {data.terms.map((t) => (
            <div className="term" key={t.id}>
              <div><b>{t.term}</b><em>{t.category}</em><p>{t.definition}</p></div>
              <button onClick={() => mark(t)} aria-label="Saqlash"><Bookmark size={19} fill={t.bookmarked ? 'currentColor' : 'none'} /></button>
            </div>
          ))}
          {data.hasMore && <button className="load-more" disabled={more} onClick={loadMore}>{more ? 'Yuklanmoqda…' : `Yana ko‘rsatish (${data.total - data.terms.length} ta qoldi)`}</button>}
        </div>
      )}
    </Sheet>
  )
}
