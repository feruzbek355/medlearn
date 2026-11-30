import { useEffect } from 'react'
import { Activity, Brain, HeartPulse, X } from 'lucide-react'
import { pushBack } from '../tg.js'

// Birinchi harf. Array.from — maxsus Unicode shriftli ismlarda (masalan 𝙵𝙴𝚁𝚄𝚉𝙱𝙴𝙺) belgi buzilmasligi uchun
export const initial = (n) => (Array.from((n || '').trim())[0] || '?').toUpperCase()

export function CaseIcon({ type, size = 31 }) {
  if (type === 'heart') return <HeartPulse size={size} />
  if (type === 'stomach') return <Activity size={size} />
  if (type === 'brain') return <Brain size={size} />
  if (type === 'kidney') {
    return (
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <path d="M24 6c-8-2-15 4-15 13s5 15 12 15c5 0 7-4 5-8-1-3 2-4 4-6 3-4 1-12-6-14Z" fill="currentColor" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <path d="M19 10c-4-5-10-2-11 3-1 6 2 15 8 18 2 1 3-1 3-4V10Z" fill="currentColor" />
      <path d="M21 10c4-5 10-2 11 3 1 6-2 15-8 18-2 1-3-1-3-4V10Z" fill="currentColor" />
    </svg>
  )
}

export function ProgressRing({ value = 0 }) {
  return (
    <div className="progress-ring" style={{ '--value': `${Math.max(0, Math.min(100, value)) * 3.6}deg` }}>
      <div>{value}%</div>
    </div>
  )
}

// Pastdan chiquvchi oyna. Telegram "Orqaga" tugmasi va fon bosilganda yopiladi.
export function Sheet({ title, onClose, children, tall }) {
  useEffect(() => pushBack(onClose), [onClose])
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className={`sheet ${tall ? 'tall' : ''}`} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="close-btn" onClick={onClose} aria-label="Yopish"><X size={20} /></button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  )
}

export const Loading = ({ text = 'Yuklanmoqda…' }) => <div className="state-box"><div className="spinner" /><span>{text}</span></div>
export const Empty = ({ icon = '📭', text }) => <div className="state-box"><div className="empty-ico">{icon}</div><span>{text}</span></div>
export const ErrorBox = ({ text, retry }) => (
  <div className="state-box"><div className="empty-ico">⚠️</div><span>{text}</span>{retry && <button className="btn-primary" onClick={retry}>Qayta urinish</button>}</div>
)
