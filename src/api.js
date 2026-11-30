import { tg } from './tg.js'

const BASE = import.meta.env.VITE_API_URL || ''
{ const q = new URLSearchParams(location.search).get('devuser'); if (q) sessionStorage.setItem('devuser', q) }

const qs = (o) => { const p = new URLSearchParams(); Object.entries(o).forEach(([k, v]) => v !== '' && v != null && p.set(k, v)); const t = p.toString(); return t ? `?${t}` : '' }

export class ApiError extends Error {
  constructor(message, status, code) { super(message); this.status = status; this.code = code }
}

async function request(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (tg?.initData) headers.Authorization = `tma ${tg.initData}`
  else { const dev = sessionStorage.getItem('devuser'); if (dev) headers['X-Dev-User'] = dev } // faqat DEV_AUTH=1 serverda ishlaydi
  let res
  try {
    res = await fetch(`${BASE}/api${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined })
  } catch {
    throw new ApiError('Serverga ulanib bo‘lmadi. Internetni tekshiring.', 0)
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(data.error || 'Xatolik yuz berdi', res.status, data.code)
  return data
}

const post = (path, body) => request(path, { method: 'POST', body })
const patch = (path, body) => request(path, { method: 'PATCH', body })

export const api = {
  bootstrap: () => request('/bootstrap'),
  updateMe: (b) => patch('/me', b),
  updateSettings: (b) => patch('/me/settings', b),
  deleteMe: () => request('/me', { method: 'DELETE' }),
  cases: (p = {}) => request(`/cases${qs(p)}`),
  startCase: (id) => post(`/cases/${id}/start`),
  answerCase: (id, step, choice) => post(`/cases/${id}/answer`, { step, choice }),
  toggleBookmark: (kind, ref) => post('/bookmarks', { kind, ref }),
  bookmarks: () => request('/bookmarks'),
  leaderboard: (type = 'total') => request(`/leaderboard?type=${type}`),
  results: () => request('/results'),
  achievements: () => request('/achievements'),
  terms: (q = '', page = 1) => request(`/terms${qs({ q, page, per: 30 })}`),
  gamesOverview: () => request('/games/overview'),
  startGame: (game) => post('/games/start', { game }),
  duelCreate: (mode) => post('/duels', { mode }),
  duelJoin: (id) => post(`/duels/${id}/join`),
  duel: (id) => request(`/duels/${id}`),
  duelAnswer: (id, index, choice) => post(`/duels/${id}/answer`, { index, choice }),
  duelLeave: (id) => post(`/duels/${id}/leave`),
  answerGame: (sid, index, choice) => post(`/games/${sid}/answer`, { index, choice }),
  claimWeekly: () => post('/games/weekly/claim'),
  gameModel: (sid, slug) => request(`/games/${sid}/model/${slug}`),
  tapPart: (sid, index, part) => post(`/games/${sid}/tap`, { index, part }),
  finishGame: (sid) => post(`/games/${sid}/finish`),
  models: () => request('/models'),
  model: (slug) => request(`/models/${slug}`),
  viewModelCategory: (category) => post('/models/categories/view', { category }),
  invoice: (plan) => post('/billing/invoice', { plan }),
  devGrantPro: (plan) => post('/dev/grant-pro', { plan }),
  feedback: (text) => post('/feedback', { text }),
}
