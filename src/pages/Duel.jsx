import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, Copy, X } from 'lucide-react'
import { useApp } from '../AppContext.jsx'
import { api } from '../api.js'
import { openLink, pushBack, tg } from '../tg.js'
import { initial } from '../components/ui.jsx'

const fmt = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }

// Arqon sahnasi: marker ochkolar farqiga qarab siljiydi
function Scene({ diff = 0, winDiff = 5, left, right, waiting }) {
  const pos = 50 + (Math.max(-winDiff, Math.min(winDiff, diff)) / winDiff) * 30 // 20..80 %
  return (
    <div className="rope-scene">
      <i className="mid" />
      <div className="rope-line" />
      {!waiting && <span className="marker" style={{ left: `${pos}%` }} />}
      <span className="fig fig-l" style={{ left: `${waiting ? 22 : pos - 24}%` }}>{left}</span>
      {waiting ? <span className="fig-q">?</span> : <span className="fig fig-r" style={{ left: `${pos + 8}%` }}>{right}</span>}
      <div className="grass" />
    </div>
  )
}

export default function DuelRunner({ mode, join, onClose }) {
  const { refreshUser, openSheet, haptic, toast } = useApp()
  const [d, setD] = useState(null)
  const [err, setErr] = useState(null)               // { message, code }
  const [now, setNow] = useState(() => Date.now())
  const [pick, setPick] = useState(null)             // { q, choice, correctIndex }
  const [confirmExit, setConfirmExit] = useState(false)
  const [copied, setCopied] = useState(false)
  const [round, setRound] = useState(0)              // "Yana o'ynash" uchun
  const offset = useRef(0)
  const busy = useRef(false)
  const fails = useRef(0)
  const idRef = useRef(null)
  const curMode = useRef(mode)

  const sync = useCallback((v) => { offset.current = v.now - Date.now(); setD(v); idRef.current = v.id }, [])

  // Boshlash: yaratish yoki havola orqali qo'shilish
  useEffect(() => {
    let alive = true
    setD(null); setErr(null); setPick(null)
    ;(async () => {
      try {
        const v = join && round === 0 ? await api.duelJoin(join) : await api.duelCreate(curMode.current || 'bot')
        if (alive) sync(v)
      } catch (e) { if (alive) setErr({ message: e.message, code: e.code }) }
    })()
    return () => { alive = false }
  }, [join, round, sync])

  // Serverdan holatni so'rab turish (do'st kelishi, raqib balli, o'yin tugashi)
  useEffect(() => {
    if (!d || !['waiting', 'active'].includes(d.status)) return
    const t = setInterval(async () => {
      try { const v = await api.duel(d.id); fails.current = 0; sync(v) }
      catch (e) {
        // Vaqtinchalik tarmoq uzilishida o'yinni buzmaymiz: 5 ta ketma-ket xatodan keyingina xabar beramiz
        if (e.status && e.status < 500 && e.status !== 429) setErr({ message: e.message })
        else if (++fails.current >= 5) setErr({ message: 'Aloqa uzildi. Internetni tekshiring.' })
      }
    }, 800)
    return () => clearInterval(t)
  }, [d?.id, d?.status, sync])

  useEffect(() => { const t = setInterval(() => setNow(Date.now() + offset.current), 100); return () => clearInterval(t) }, [])

  // O'yin tugaganda ballni yangilash
  useEffect(() => { if (d?.status === 'finished') { refreshUser().catch(() => {}); haptic(d.result.winner === 'me' ? 'success' : 'warning') } }, [d?.status]) // eslint-disable-line react-hooks/exhaustive-deps

  const leave = useCallback(async () => {
    if (idRef.current && d && ['waiting', 'active'].includes(d.status)) { try { await api.duelLeave(idRef.current) } catch { /* e'tiborsiz */ } }
    onClose()
  }, [d, onClose])
  const requestClose = useCallback(() => {
    if (d?.status === 'active') setConfirmExit(true)
    else leave()
  }, [d?.status, leave])
  useEffect(() => pushBack(requestClose), [requestClose])

  const answer = async (i) => {
    if (busy.current || pick || !d?.question) return
    busy.current = true
    const q = d.question
    try {
      const r = await api.duelAnswer(d.id, q.n, i)
      sync(r)
      if (!r.late) {
        haptic(r.correct ? 'success' : 'error')
        setPick({ q, choice: i, correctIndex: r.correctIndex })
        setTimeout(() => setPick(null), r.correct ? 350 : 850)
      }
    } catch (e) { if (e.status !== 429 && e.status !== 409) toast(e.message) }
    busy.current = false
  }

  const share = () => {
    haptic()
    const text = 'Arqon tortishda bellashamizmi? 🪢 Tibbiy atamalar bo‘yicha duel!'
    if (tg) openLink(`https://t.me/share/url?url=${encodeURIComponent(d.link)}&text=${encodeURIComponent(text)}`)
    else navigator.share ? navigator.share({ url: d.link, text }).catch(() => {}) : copy()
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(d.link); setCopied(true); setTimeout(() => setCopied(false), 1800) } catch { toast(d.link) }
  }
  const again = () => { curMode.current = d?.mode || mode || 'bot'; setRound((r) => r + 1) }

  // ---------- Ekranlar ----------
  const header = (title) => <header className="duel-head"><button onClick={requestClose} aria-label="Yopish"><X size={26} /></button><h2>{title}</h2>{d?.status === 'active' && now >= d.startAt && <span className="d-timer">{fmt(d.endAt - now)}</span>}</header>
  let body
  if (err) {
    body = (
      <div className="duel-center">
        <div className="big-emoji">😕</div><h3>{err.message}</h3>
        {err.code === 'OWN' ? null : <button className="btn3d green" onClick={() => { curMode.current = 'bot'; setErr(null); setRound((r) => r + 1) }}>USTOZ BILAN O‘YNASH</button>}
        <button className="link-btn" onClick={onClose}>YOPISH</button>
      </div>
    )
  } else if (!d) body = <div className="duel-center"><div className="spinner big" /></div>
  else if (d.status === 'expired') {
    body = (
      <div className="duel-center"><div className="big-emoji">⏳</div><h3>Do‘st kelmadi</h3><p>Havola muddati tugadi.</p>
        <button className="btn3d blue" onClick={again}>YANGI HAVOLA</button>
        <button className="link-btn" onClick={() => { curMode.current = 'bot'; setRound((r) => r + 1) }}>USTOZ BILAN O‘YNASH</button></div>
    )
  } else if (d.status === 'waiting') {
    body = (
      <div className="duel-body">
        <Scene waiting left="🧑‍⚕️" />
        <div className="pill"><i /> Shaxsiy xona · faqat do‘stingiz</div>
        <h3 className="d-title">Do‘stingizni chaqiring</h3>
        <p className="d-sub">Faqat havola orqali kelgan do‘stingiz qo‘shiladi. Boshqa odam yoki bot qo‘shilmaydi.</p>
        <div className="player-row me"><span className="av">{initial(d.me.name)}</span><b>Siz</b><em>Tayyor ✓</em></div>
        <div className="player-row wait"><span className="av q">?</span><b>Do‘st kutilmoqda…</b><em className="orange">{fmt(d.lobbyEndsAt - now)}</em></div>
        <div className="grow" />
        <button className="btn3d blue full" onClick={share}>DO‘STGA HAVOLA YUBORISH</button>
        <button className="link-btn" onClick={copy}>{copied ? <><Check size={16} /> NUSXALANDI</> : <><Copy size={16} /> HAVOLANI NUSXALASH</>}</button>
      </div>
    )
  } else if (d.status === 'active' && now < d.startAt) {
    body = <div className="duel-center"><div className="count">{Math.max(1, Math.ceil((d.startAt - now) / 1000))}</div><p>{d.opponent.name} bilan bellashuv boshlanadi…</p></div>
  } else if (d.status === 'active') {
    const diff = d.me.score - d.opponent.score
    const pct = 50 + (Math.max(-d.winDiff, Math.min(d.winDiff, diff)) / (2 * d.winDiff)) * 100
    const q = pick ? pick.q : d.question
    body = (
      <div className="duel-body">
        <div className="scoreboard">
          <span className="av">{initial(d.me.name)}</span><b>Siz</b><strong className="s-me">{d.me.score}</strong>
          <span className="sp" />
          <strong className="s-op">{d.opponent.score}</strong><b>{d.opponent.name}</b><span className="av op">{d.opponent.bot ? '🧑‍🏫' : initial(d.opponent.name)}</span>
        </div>
        {d.opponent.away && <div className="away-note">⏳ {d.opponent.name} aloqadan uzilgan ko‘rinadi… agar qaytmasa, g‘alaba sizniki bo‘ladi</div>}
        <Scene diff={diff} winDiff={d.winDiff} left="🧑‍⚕️" right={d.opponent.bot ? '🧑‍🏫' : '🧑‍🎓'} />
        <div className="rope-progress"><i style={{ width: `${pct}%` }} /><em /></div>
        {q ? (
          <>
            <div className="word-card"><small>{q.label}</small><strong className={q.word.length > 40 ? 'long' : ''}>{q.word}</strong></div>
            <div className="grow" />
            <div className={`d-opts ${q.options.some((o) => o.length > 22) ? 'list' : ''}`}>
              {q.options.map((o, i) => {
                let cls = 'd-opt'
                if (pick) cls += i === pick.correctIndex ? ' right' : i === pick.choice ? ' wrong' : ' dim'
                return <button key={o + i} className={cls} disabled={!!pick} onClick={() => answer(i)}>{o}</button>
              })}
            </div>
          </>
        ) : <div className="duel-center"><div className="spinner big" /></div>}
      </div>
    )
  } else {
    const r = d.result
    const title = r.winner === 'me' ? 'Siz yutdingiz!' : r.winner === 'draw' ? 'Durang!' : 'Bu safar yutqazdingiz'
    const msg = r.reason === 'forfeit' ? (r.winner === 'me' ? 'Raqib o‘yindan chiqib ketdi yoki aloqasi uzildi — g‘alaba sizniki.' : 'O‘yindan chiqib ketdingiz yoki aloqa uzildi.')
      : r.winner === 'me' ? 'Ajoyib! Atamalarni yaxshi bilasiz. Keyingi bellashuvda ham shunday davom eting.'
      : r.winner === 'draw' ? 'Kuchlar teng bo‘ldi. Yana bir bor urinib ko‘ring!'
      : 'Hechqisi yo‘q — glossariyni takrorlab, qaytadan bellashing.'
    body = (
      <div className="duel-body result">
        <h3 className={`d-title big ${r.winner}`}>{title}</h3>
        <div className="res-cards"><div><b className="ok">{r.correct}</b><span>to‘g‘ri</span></div><div><b className="no">{r.wrong}</b><span>xato</span></div></div>
        <div className="mascot"><span>{r.winner === 'me' ? '🎉' : '🧑‍🏫'}</span><p>{msg}</p></div>
        <p className="pts">{r.points > 0 ? <>+{r.points} ball 🪙</> : r.reason === 'forfeit' ? '' : 'Bugungi duel ball chegarasiga yetdingiz'}</p>
        <button className="chip-hint" onClick={() => openSheet('glossary')}>📖 Yangi atamalar o‘rgansangiz — o‘yin qiziqroq</button>
        <div className="grow" />
        <button className="btn3d green full" onClick={again}>YANA O‘YNASH</button>
        <button className="link-btn" onClick={onClose}>ORTGA QAYTISH</button>
      </div>
    )
  }

  return (
    <div className="duel">
      {header(d?.mode === 'friend' || (!d && (mode === 'friend' || join)) ? 'Do‘st bilan arqon' : 'Arqon tortish')}
      {body}
      {confirmExit && (
        <div className="sheet-backdrop" onClick={() => setConfirmExit(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-body"><h3>O‘yindan chiqasizmi?</h3><p className="prose">Chiqsangiz, mag‘lub hisoblanasiz va ball olmaysiz.</p>
              <div className="btn-row"><button className="btn-ghost" onClick={() => setConfirmExit(false)}>Davom etish</button><button className="btn-danger" onClick={leave}>Chiqish</button></div></div>
          </div>
        </div>
      )}
    </div>
  )
}
