import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, X } from 'lucide-react'

// ---------- Toast + Confirm ----------
const Ctx = createContext(null)
export const useUi = () => useContext(Ctx)
export function UiProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const [dialog, setDialog] = useState(null)
  const toast = useCallback((msg, kind = 'ok') => {
    const id = Math.random()
    setToasts((t) => [...t, { id, msg, kind }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3600)
  }, [])
  const confirm = useCallback((opts) => new Promise((resolve) => setDialog({ ...opts, resolve })), [])
  const close = (v) => { dialog.resolve(v); setDialog(null) }
  return (
    <Ctx.Provider value={{ toast, confirm }}>
      {children}
      <div className="toasts">{toasts.map((t) => <div key={t.id} className={`toast ${t.kind}`}>{t.kind === 'err' ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />} {t.msg}</div>)}</div>
      {dialog && (
        <Modal title={dialog.title || 'Tasdiqlang'} onClose={() => close(false)} small>
          <p className="muted" style={{ whiteSpace: 'pre-line' }}>{dialog.text}</p>
          {dialog.typed && <ConfirmTyped word={dialog.typed} onOk={() => close(true)} onCancel={() => close(false)} danger={dialog.danger} />}
          {!dialog.typed && <div className="row end gap"><button className="btn" onClick={() => close(false)}>Bekor qilish</button><button className={`btn ${dialog.danger ? 'danger' : 'primary'}`} onClick={() => close(true)}>{dialog.ok || 'Ha'}</button></div>}
        </Modal>
      )}
    </Ctx.Provider>
  )
}
function ConfirmTyped({ word, onOk, onCancel, danger }) {
  const [v, setV] = useState('')
  return (<>
    <p>Davom etish uchun <b>{word}</b> deb yozing:</p>
    <input className="input" value={v} onChange={(e) => setV(e.target.value)} autoFocus />
    <div className="row end gap mt"><button className="btn" onClick={onCancel}>Bekor qilish</button><button className={`btn ${danger ? 'danger' : 'primary'}`} disabled={v !== word} onClick={onOk}>Tasdiqlash</button></div>
  </>)
}

// ---------- Modal ----------
export function Modal({ title, onClose, children, wide, small, footer }) {
  useEffect(() => { const h = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h) }, [onClose])
  return (
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''} ${small ? 'small' : ''}`} role="dialog" aria-label={title}>
        <div className="modal-head"><h3>{title}</h3><button className="icon-btn" onClick={onClose} aria-label="Yopish"><X size={18} /></button></div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  )
}

// ---------- Ma'lumot yuklash ----------
export function useFetch(fn, deps) {
  const [state, setState] = useState({ data: null, error: null, loading: true })
  const fnRef = useRef(fn); fnRef.current = fn
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let alive = true
    setState((s) => ({ ...s, loading: true }))
    fnRef.current().then((data) => alive && setState({ data, error: null, loading: false })).catch((error) => alive && setState({ data: null, error: error.message, loading: false }))
    return () => { alive = false }
  }, [...deps, tick]) // eslint-disable-line react-hooks/exhaustive-deps
  return { ...state, reload: useCallback(() => setTick((t) => t + 1), []) }
}
export function useDebounced(v, ms = 350) { const [d, setD] = useState(v); useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t) }, [v, ms]); return d }

// ---------- Kichik komponentlar ----------
export const Spinner = () => <div className="center pad"><div className="spin" /></div>
export const ErrorState = ({ error, retry }) => <div className="center pad col gap"><AlertTriangle /> <span>{error}</span>{retry && <button className="btn" onClick={retry}>Qayta urinish</button>}</div>
export const Empty = ({ text = 'Ma’lumot yo‘q' }) => <div className="center pad muted">{text}</div>
export const Badge = ({ kind = 'gray', children }) => <span className={`badge ${kind}`}>{children}</span>
export const Field = ({ label, hint, children, grow }) => <label className={`field ${grow ? 'grow' : ''}`}><span>{label}</span>{children}{hint && <small className="muted">{hint}</small>}</label>
export const Card = ({ title, actions, children, pad = true }) => (
  <section className="card">{(title || actions) && <header className="card-head"><h3>{title}</h3><div className="row gap">{actions}</div></header>}<div className={pad ? 'card-body' : ''}>{children}</div></section>
)
export function Tabs({ tabs, value, onChange }) {
  return <div className="tabs" role="tablist">{tabs.map(([id, label, count]) => <button key={id} role="tab" aria-selected={value === id} className={value === id ? 'on' : ''} onClick={() => onChange(id)}>{label}{count != null && <em>{count}</em>}</button>)}</div>
}
export function Pager({ page, per, total, onChange, onPer }) {
  const pages = Math.max(1, Math.ceil(total / per))
  const from = total === 0 ? 0 : (page - 1) * per + 1, to = Math.min(total, page * per)
  return (
    <div className="pager">
      <span className="muted">{total === 0 ? 'Hech narsa yo‘q' : `${num(from)}–${num(to)} / ${num(total)}`}</span>
      <div className="row gap center-y">
        {onPer && <select className="input" style={{ width: 'auto', padding: '4px 8px' }} value={per} onChange={(e) => onPer(Number(e.target.value))} aria-label="Sahifadagi qatorlar">{[25, 50, 100].map((n) => <option key={n} value={n}>{n} / sahifa</option>)}</select>}
        {pages > 1 && <>
          <button className="icon-btn" disabled={page <= 1} onClick={() => onChange(1)} title="Birinchi"><ChevronsLeft size={18} /></button>
          <button className="icon-btn" disabled={page <= 1} onClick={() => onChange(page - 1)} title="Oldingi"><ChevronLeft size={18} /></button>
          <span>{page} / {num(pages)}</span>
          <button className="icon-btn" disabled={page >= pages} onClick={() => onChange(page + 1)} title="Keyingi"><ChevronRight size={18} /></button>
          <button className="icon-btn" disabled={page >= pages} onClick={() => onChange(pages)} title="Oxirgi"><ChevronsRight size={18} /></button>
        </>}
      </div>
    </div>
  )
}
const parse = (s) => new Date(s.includes('T') ? s : s.length > 10 ? s.replace(' ', 'T') + 'Z' : s + 'T00:00:00')
export const fmtDate = (s) => { if (!s) return '—'; const d = parse(s); if (isNaN(d)) return s; const t = s.length > 10; return d.toLocaleString('ru-RU', { timeZone: t ? 'Asia/Tashkent' : undefined, day: '2-digit', month: '2-digit', year: 'numeric', hour: t ? '2-digit' : undefined, minute: t ? '2-digit' : undefined }) }
export const fmtMs = (ms) => (ms ? new Date(ms).toLocaleString('ru-RU', { timeZone: 'Asia/Tashkent', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—')
export const num = (n) => Number(n || 0).toLocaleString('ru-RU')

// ---------- Grafiklar (SVG, kutubxonasiz) ----------
export function LineChart({ days, series, height = 190 }) {
  const W = 640, H = height, P = { l: 34, r: 10, t: 12, b: 24 }
  const max = Math.max(1, ...series.flatMap((s) => s.data))
  const nice = Math.max(1, Math.ceil(max / 4) * 4)
  const x = (i) => P.l + (i / Math.max(1, days.length - 1)) * (W - P.l - P.r)
  const y = (v) => P.t + (1 - v / nice) * (H - P.t - P.b)
  const [hover, setHover] = useState(null)
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} onMouseLeave={() => setHover(null)} onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.round(((e.clientX - r.left) / r.width * W - P.l) / (W - P.l - P.r) * (days.length - 1)); setHover(Math.max(0, Math.min(days.length - 1, i))) }}>
        {[0, 1, 2, 3, 4].map((k) => <g key={k}><line x1={P.l} x2={W - P.r} y1={y((nice / 4) * k)} y2={y((nice / 4) * k)} className="grid" /><text x={P.l - 6} y={y((nice / 4) * k) + 4} textAnchor="end" className="axis">{Math.round((nice / 4) * k)}</text></g>)}
        {days.map((d, i) => (i % 5 === 0 || i === days.length - 1) && <text key={d} x={x(i)} y={H - 6} textAnchor="middle" className="axis">{d.slice(5)}</text>)}
        {series.map((s) => <g key={s.name}><polyline fill="none" stroke={s.color} strokeWidth="2.2" strokeLinejoin="round" points={s.data.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />{s.area && <polygon fill={s.color} opacity=".12" points={`${x(0)},${y(0)} ${s.data.map((v, i) => `${x(i)},${y(v)}`).join(' ')} ${x(days.length - 1)},${y(0)}`} />}</g>)}
        {hover != null && <g><line x1={x(hover)} x2={x(hover)} y1={P.t} y2={H - P.b} className="grid strong" />{series.map((s) => <circle key={s.name} cx={x(hover)} cy={y(s.data[hover])} r="4" fill={s.color} />)}</g>}
      </svg>
      <div className="legend">{series.map((s) => <span key={s.name}><i style={{ background: s.color }} /> {s.name}{hover != null && <b> {s.data[hover]}</b>}</span>)}{hover != null && <em>{days[hover]}</em>}</div>
    </div>
  )
}
export function Bars({ days, data, color = 'var(--accent)', height = 150, label }) {
  const max = Math.max(1, ...data)
  return (
    <div className="bars" style={{ height }}>
      {data.map((v, i) => <div key={i} className="bar" title={`${days[i]}: ${v} ${label || ''}`}><i style={{ height: `${(v / max) * 100}%`, background: color }} /></div>)}
    </div>
  )
}
