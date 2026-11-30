import { useEffect, useState } from 'react'
import { ArrowRight, Bookmark, CheckCircle2, ChartNoAxesColumnIncreasing, CircleCheck, ClipboardCheck, Clock3, ListChecks, Lock, Play, Target, Timer } from 'lucide-react'
import { useApp } from '../AppContext.jsx'
import { api, ApiError } from '../api.js'
import { CaseIcon, Loading, ProgressRing, Sheet } from '../components/ui.jsx'
import { HeartArt, LungsArt } from '../components/art.jsx'

// Tizim nomiga mos ikonka (public/category-icons dagi SVG'lar)
const organFile = (name) => {
  const n = name.toLowerCase()
  if (n.includes('nafas')) return 'nafas'
  if (n.includes('yurak')) return 'yurak-qon'
  if (n.includes('ovqat')) return 'ovqat-hazm'
  if (n.includes('asab') || n.includes('nerv')) return 'nerv'
  if (n.includes('siydik') || n.includes('ayirish')) return 'ayirish'
  if (n.includes('endokrin')) return 'endokrin'
  if (n.includes('suyak') || n.includes('osteo')) return 'osteologiya'
  if (n.includes('mushak') || n.includes('miyo')) return 'miyalogiya'
  if (n.includes('reproduk') || n.includes('jinsiy')) return 'reproduktiv'
  return null
}
const OrganIcon = ({ name }) => { const f = organFile(name); return f ? <span className="category-svg" style={{ '--category-icon': `url('/category-icons/${f}.svg')` }} aria-hidden="true" /> : <span className="organ-dot">▦</span> }

const short = (o) => o
  .replace(/\s+(tizimi|ishi)$/u, '')
  .replace(/^Ovqat\s+hazm$/u, 'Ovqat hazmi')

export default function CasesPage() {
  const { user, casesData, casesVersion, openCase, haptic, toast } = useApp()
  const [filter, setFilter] = useState('Barcha')
  const [status, setStatus] = useState('all')
  const [data, setData] = useState(null)          // { cases, total, counts, organs, hasMore, page }
  const [busyMore, setBusyMore] = useState(false)

  // Filtr yoki holat o'zgarsa (yoki keys yakunlansa) birinchi sahifa serverdan qayta olinadi
  useEffect(() => {
    let alive = true
    api.cases({ organ: filter === 'Barcha' ? '' : filter, status: status === 'all' ? '' : status, page: 1, per: 20 })
      .then((d) => { if (alive) setData(d) }).catch((e) => toast(e.message))
    return () => { alive = false }
  }, [filter, status, casesVersion, toast])

  if (!casesData || !data) return <main className="page"><Loading /></main>

  const { recommended } = casesData
  const organs = data.organs.map((o) => o.name)
  const counts = data.counts
  const list = data.cases
  const totalAll = data.organs.reduce((n, o) => n + o.count, 0)
  const pct = Math.round((user.stats.done / (user.stats.totalCases || 1)) * 100)

  const loadMore = async () => {
    setBusyMore(true)
    try {
      const d = await api.cases({ organ: filter === 'Barcha' ? '' : filter, status: status === 'all' ? '' : status, page: data.page + 1, per: 20 })
      setData((old) => ({ ...d, cases: [...old.cases, ...d.cases] }))
    } catch (e) { toast(e.message) } finally { setBusyMore(false) }
  }

  const mark = async (e, c) => {
    e.stopPropagation()
    haptic()
    try {
      const { bookmarked } = await api.toggleBookmark('case', c.id)
      setData((old) => ({ ...old, cases: old.cases.map((x) => (x.id === c.id ? { ...x, bookmarked } : x)) })) // ro'yxatni qayta yuklamasdan
    } catch (err) { toast(err.message) }
  }

  return (
    <main className="page cases-page">
      <section className="page-heading">
        <div className="heading-icon"><ClipboardCheck size={29} /></div>
        <div><h1>Klinik keyslar</h1><p>Real klinik vaziyatlar asosida fikrlashni rivojlantiring</p></div>
        <div className="ring-compact"><ProgressRing value={pct} /><div><b>{user.stats.done} / {user.stats.totalCases}</b><span>Keyslar bajarildi</span></div></div>
      </section>

      {recommended && (
        <section className="cases-hero">
          <div>
            <span className="eyebrow"><Target size={15} /> {recommended.status === 'in_progress' ? 'Davom ettiring' : 'Bugungi tavsiya'}</span>
            <h2>{recommended.title}</h2>
            <p>{recommended.organ} • {recommended.level} • +{recommended.reward} ball</p>
            <button onClick={() => openCase(recommended.id)}>{recommended.status === 'in_progress' ? 'Davom etish' : 'Keysni boshlash'} <ArrowRight size={18} /></button>
          </div>
          {recommended.icon === 'heart' ? <HeartArt className="hero-art" /> : <LungsArt className="hero-art" />}
        </section>
      )}

      <section className="category-strip">
        {['Barcha', ...organs].map((name) => (
          <button key={name} className={filter === name ? 'active' : ''} onClick={() => setFilter(name)} title={name}>
            {name === 'Barcha' ? <span className="organ-dot">▦</span> : <OrganIcon name={name} />}
            <strong>{name === 'Barcha' ? name : short(name)}</strong>
            <span>{name === 'Barcha' ? totalAll : data.organs.find((o) => o.name === name)?.count}</span>
          </button>
        ))}
      </section>

      <div className="case-tabs">
        {[['all', 'Barcha keyslar', ListChecks], ['new', 'Bajarilmagan', Play], ['in_progress', 'Jarayonda', Clock3], ['done', 'Bajarilgan', CircleCheck]].map(([id, label, Icon]) => (
          <button key={id} className={status === id ? 'active' : ''} onClick={() => setStatus(id)}><Icon size={15} /> {label} <em>({counts[id]})</em></button>
        ))}
      </div>

      <section className="case-list">
        {list.length === 0 && <div className="state-box"><div className="empty-ico">🗂️</div><span>Bu bo‘limda keys yo‘q</span></div>}
        {list.map((item) => {
          const locked = item.pro && !user.pro
          return (
            <button className="case-row" key={item.id} onClick={() => openCase(item.id)}>
              <span className={`case-icon ${item.color}`}><CaseIcon type={item.icon} /></span>
              <span className="case-name">
                <strong>{item.title} {item.pro && <em className="pro-tag">PRO</em>}</strong>
                <small className="m1"><OrganIcon name={item.organ} /> {item.organ}{item.status === 'in_progress' && <><i>•</i>{item.step}/{item.total} qadam</>}{item.status === 'done' && <><i>•</i>{item.best_pct}%</>}</small>
                <small className="m2"><ChartNoAxesColumnIncreasing size={12} /> {item.level}<i>•</i><Timer size={12} /> {item.duration}</small>
              </span>
              <span className="reward"><b>🪙</b> +{item.reward} <small>ball</small></span>
              <span className="bm" role="button" aria-label="Saqlash" onClick={(e) => mark(e, item)}><Bookmark size={17} fill={item.bookmarked ? 'currentColor' : 'none'} /></span>
              <span className={`play ${item.status === 'done' ? 'done' : ''}`}>
                {locked ? <Lock size={17} /> : item.status === 'done' ? <CheckCircle2 size={20} /> : <Play size={18} fill="currentColor" />}
              </span>
            </button>
          )
        })}
        {data.hasMore && (
          <button className="load-more" disabled={busyMore} onClick={loadMore}>{busyMore ? 'Yuklanmoqda…' : `Yana ko‘rsatish (${data.total - list.length} ta qoldi)`}</button>
        )}
      </section>
    </main>
  )
}

// ---- Keysni yechish oynasi ----
export function CaseRunner({ id, onClose }) {
  const { reloadCases, refreshUser, openSheet, haptic, toast } = useApp()
  const [data, setData] = useState(null)
  const [step, setStep] = useState(0)
  const [feedback, setFeedback] = useState(null) // { choice, correct, correctIndex, explain, finished, result }
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)

  useEffect(() => {
    let alive = true
    api.startCase(id).then((d) => { if (alive) { setData(d); setStep(d.step) } }).catch((e) => {
      if (!alive) return
      onClose()
      if (e instanceof ApiError && e.code === 'PRO_REQUIRED') openSheet('plans', { reason: 'Bu keys faqat Pro tarif uchun.' })
      else toast(e.message)
    })
    return () => { alive = false }
  }, [id, onClose, openSheet, toast])

  const close = async () => { onClose(); await Promise.all([reloadCases(), refreshUser()]).catch(() => {}) }

  const answer = async (choice) => {
    if (busy || feedback) return
    setBusy(true)
    try {
      const r = await api.answerCase(id, step, choice)
      haptic(r.correct ? 'success' : 'error')
      setFeedback({ choice, ...r })
    } catch (e) { toast(e.message) }
    setBusy(false)
  }

  const next = () => {
    if (feedback.finished) { setResult(feedback.result); setFeedback(null); return }
    setStep((s) => s + 1)
    setFeedback(null)
  }

  const total = data?.steps.length || 0
  const q = data?.steps[step]
  return (
    <Sheet title={data?.title || 'Keys'} onClose={close} tall>
      {!data && <Loading />}
      {data && result && (
        <div className="result-box">
          <div className="result-emoji">{result.pct >= 67 ? '🎉' : result.pct >= 34 ? '👍' : '📚'}</div>
          <h3>{result.pct >= 67 ? 'Ajoyib natija!' : result.pct >= 34 ? 'Yaxshi urinish!' : 'Yana mashq qiling'}</h3>
          <p className="big-num">{result.correct} / {result.total} <span>to‘g‘ri</span></p>
          <p>{result.replay ? 'Qayta o‘ynaganda ball berilmaydi.' : <>Siz <b>+{result.points}</b> ball oldingiz 🪙</>}</p>
          <div className="btn-row">
            <button className="btn-ghost" onClick={async () => { setResult(null); setStep(0); setFeedback(null); try { setData(await api.startCase(id)) } catch (e) { toast(e.message) } }}>Qayta yechish</button>
            <button className="btn-primary" onClick={close}>Tugatish</button>
          </div>
        </div>
      )}
      {data && !result && q && (
        <>
          <div className="case-intro">
            <span className={`modal-icon ${data.color}`}><CaseIcon type={data.icon} /></span>
            <div><small>{data.organ} • +{data.reward} ball{data.replay ? ' • qayta' : ''}</small><p>{data.intro}</p></div>
          </div>
          <div className="steps-bar">{data.steps.map((_, i) => <i key={i} className={i < step ? 'done' : i === step ? 'cur' : ''} />)}</div>
          <div className="question">
            <strong>{step + 1}-savol / {total}</strong>
            <p>{q.q}</p>
            {q.options.map((opt, i) => {
              let cls = 'opt'
              if (feedback) {
                if (i === feedback.correctIndex) cls += ' right'
                else if (i === feedback.choice) cls += ' wrong'
                else cls += ' dim'
              }
              return <button key={opt} className={cls} disabled={!!feedback || busy} onClick={() => answer(i)}>{String.fromCharCode(65 + i)}. {opt}</button>
            })}
          </div>
          {feedback && (
            <div className={`feedback ${feedback.correct ? 'ok' : 'no'}`}>
              <b>{feedback.correct ? '✅ To‘g‘ri!' : '❌ Noto‘g‘ri'}</b>
              <p>{feedback.explain}</p>
              <button className="btn-primary" onClick={next}>{feedback.finished ? 'Natijani ko‘rish' : 'Keyingi savol'} <ArrowRight size={17} /></button>
            </div>
          )}
        </>
      )}
    </Sheet>
  )
}
