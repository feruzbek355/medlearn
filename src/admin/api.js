export class ApiError extends Error { constructor(m, status) { super(m); this.status = status } }

export async function api(path, { method = 'GET', body } = {}) {
  let res
  try {
    res = await fetch(`/admin-api${path}`, { method, headers: { 'Content-Type': 'application/json', 'X-Admin': '1' }, body: body === undefined ? undefined : JSON.stringify(body) })
  } catch { throw new ApiError('Serverga ulanib bo‘lmadi.', 0) }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    if (res.status === 401 && path !== '/login') window.dispatchEvent(new Event('admin-unauth'))
    throw new ApiError(data.error || 'Xatolik yuz berdi', res.status)
  }
  return data
}
export const qs = (o) => { const p = new URLSearchParams(); Object.entries(o).forEach(([k, v]) => v !== '' && v != null && p.set(k, v)); const s = p.toString(); return s ? `?${s}` : '' }
