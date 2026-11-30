import { useState } from 'react'
import { Download, Search, Send, Trash2 } from 'lucide-react'
import { api, qs } from '../api.js'
import { Badge, Card, Empty, ErrorState, Field, Modal, Pager, Spinner, fmtDate, num, useDebounced, useFetch, useUi } from '../ui.jsx'

const FILTERS = [['', 'Hammasi'], ['pro', 'Pro'], ['free', 'Oddiy'], ['banned', 'Bloklangan'], ['active7', 'Faol (7 kun)'], ['new7', 'Yangi (7 kun)']]
const SORTS = [['created', 'Yangi ro‘yxatdan o‘tgan'], ['points', 'Ball bo‘yicha'], ['active', 'Oxirgi faollik'], ['streak', 'Streak'], ['name', 'Ism bo‘yicha']]

export default function UsersPage() {
  const [q, setQ] = useState(''), [filter, setFilter] = useState(''), [sort, setSort] = useState('created'), [page, setPage] = useState(1), [per, setPer] = useState(25), [sel, setSel] = useState(null)
  const dq = useDebounced(q)
  const { data, error, loading, reload } = useFetch(() => api('/users' + qs({ q: dq, filter, sort, page, per })), [dq, filter, sort, page, per])
  return (
    <>
      <div className="toolbar">
        <div className="search row center-y" style={{ position: 'relative' }}><Search size={16} style={{ position: 'absolute', left: 12, color: 'var(--mute)' }} /><input className="input" style={{ paddingLeft: 34 }} placeholder="ID, ism, @username, oliygoh yoki telefon…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} /></div>
        <select className="input" value={filter} onChange={(e) => { setFilter(e.target.value); setPage(1) }}>{FILTERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select className="input" value={sort} onChange={(e) => setSort(e.target.value)}>{SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <a className="btn" href={`/admin-api/export/users.csv${qs({ q: dq, filter, sort })}`}><Download size={16} /> CSV</a>
      </div>
      {error ? <ErrorState error={error} retry={reload} /> : loading && !data ? <Spinner /> : data.rows.length === 0 ? <Empty text="Hech kim topilmadi" /> : (
        <>
          <div className="tw"><table>
            <thead><tr><th>Foydalanuvchi</th><th className="num">Ball</th><th className="num">Streak</th><th className="num">Keys</th><th>Holat</th><th>Oxirgi faollik</th><th>Ro‘yxatdan o‘tgan</th></tr></thead>
            <tbody>{data.rows.map((u) => (
              <tr key={u.id} className="click" onClick={() => setSel(u.id)}>
                <td><b>{u.name}</b><div className="muted" style={{ fontSize: 12 }}>{u.username ? `@${u.username} · ` : ''}{u.id}</div></td>
                <td className="num">{num(u.points)}</td><td className="num">{u.streak}</td><td className="num">{u.casesDone}</td>
                <td>{u.banned && <Badge kind="err">Bloklangan</Badge>} {u.pro && <Badge kind="warn">Pro</Badge>} {!u.chat_ok && <Badge>Botga yozmagan</Badge>}</td>
                <td>{fmtDate(u.last_active)}</td><td>{fmtDate(u.created_at)}</td>
              </tr>))}</tbody></table></div>
          <Pager page={data.page} per={data.per} total={data.total} onChange={setPage} onPer={(v) => { setPer(v); setPage(1) }} />
        </>
      )}
      {sel && <UserModal id={sel} onClose={() => setSel(null)} onChanged={reload} />}
    </>
  )
}

function UserModal({ id, onClose, onChanged }) {
  const { toast, confirm } = useUi()
  const { data, error, loading, reload } = useFetch(() => api(`/users/${id}`), [id])
  const [delta, setDelta] = useState(''), [days, setDays] = useState(30), [reason, setReason] = useState(''), [msg, setMsg] = useState(''), [edit, setEdit] = useState(null)
  const [extra, setExtra] = useState({ rows: [], page: 1, busy: false })
  const act = async (fn, ok) => { try { await fn(); if (ok) toast(ok); reload(); onChanged() } catch (e) { toast(e.message, 'err') } }
  const patch = (body, ok) => act(() => api(`/users/${id}`, { method: 'PATCH', body }), ok)
  if (loading && !data) return <Modal title="Foydalanuvchi" onClose={onClose}><Spinner /></Modal>
  if (error) return <Modal title="Foydalanuvchi" onClose={onClose}><ErrorState error={error} retry={reload} /></Modal>
  const u = data.user
  const names = { terms: 'Atamalar', quick: 'Tezkor', find3d: '3D’da toping', tug: 'Eski arqon' }
  return (
    <Modal title={`${u.name} ${u.username ? '· @' + u.username : ''}`} onClose={onClose} wide>
      <div className="col gap">
        <div className="row gap wrap">{u.banned && <Badge kind="err">Bloklangan{u.ban_reason ? `: ${u.ban_reason}` : ''}</Badge>}{u.pro ? <Badge kind="warn">Pro · {u.pro_until} gacha</Badge> : <Badge>Oddiy tarif</Badge>}<Badge kind="ok">{num(u.points)} ball</Badge><Badge>🔥 {u.streak} kun</Badge>{u.chat_ok ? <Badge kind="ok">Botga yozgan</Badge> : <Badge>Botga yozmagan</Badge>}</div>
        <dl className="kv"><dt>Telegram ID</dt><dd>{u.id}</dd><dt>Kurs / Oliygoh</dt><dd>{[u.course, u.university, u.faculty].filter(Boolean).join(' · ') || '—'}</dd><dt>Telefon</dt><dd>{u.phone || '—'}</dd><dt>Ro‘yxatdan o‘tgan</dt><dd>{fmtDate(u.created_at)}</dd><dt>Oxirgi faollik</dt><dd>{fmtDate(u.last_active)}</dd></dl>

        <div className="grid g2">
          <Card title="Ball">
            <div className="row gap"><input className="input" type="number" placeholder="+100 yoki -50" value={delta} onChange={(e) => setDelta(e.target.value)} /><button className="btn primary" disabled={!delta} onClick={() => patch({ points_delta: Number(delta) }, 'Ball o‘zgartirildi').then(() => setDelta(''))}>Qo‘llash</button></div>
          </Card>
          <Card title="Pro tarif">
            <div className="row gap wrap"><input className="input" type="number" min="1" style={{ width: 90 }} value={days} onChange={(e) => setDays(e.target.value)} /><button className="btn primary" onClick={() => patch({ pro_days: Number(days) }, `Pro +${days} kun`)}>Kun qo‘shish</button>{u.pro && <button className="btn ghost-danger" onClick={() => patch({ pro_revoke: true }, 'Pro bekor qilindi')}>Bekor qilish</button>}</div>
          </Card>
        </div>

        <Card title="Bloklash">
          {u.banned ? <button className="btn primary" onClick={() => patch({ banned: false }, 'Blokdan chiqarildi')}>Blokdan chiqarish</button> : (
            <div className="row gap"><input className="input" placeholder="Sabab (ixtiyoriy)" value={reason} onChange={(e) => setReason(e.target.value)} /><button className="btn danger" onClick={async () => { if (await confirm({ title: 'Bloklash', text: `${u.name} ilovaga kira olmaydi.`, danger: true, ok: 'Bloklash' })) patch({ banned: true, ban_reason: reason }, 'Bloklandi') }}>Bloklash</button></div>
          )}
        </Card>

        <Card title="Profilni tahrirlash" actions={!edit && <button className="btn sm" onClick={() => setEdit({ display_name: u.name, course: u.course || '', university: u.university || '', faculty: u.faculty || '', phone: u.phone || '' })}>Tahrirlash</button>}>
          {edit ? (
            <div className="form two">
              {[['display_name', 'Ism'], ['course', 'Kurs'], ['university', 'Oliygoh'], ['faculty', 'Fakultet'], ['phone', 'Telefon']].map(([k, l]) => <Field key={k} label={l}><input className="input" value={edit[k]} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} /></Field>)}
              <div className="row gap end" style={{ gridColumn: '1/-1' }}><button className="btn" onClick={() => setEdit(null)}>Bekor</button><button className="btn primary" onClick={() => patch(edit, 'Saqlandi').then(() => setEdit(null))}>Saqlash</button></div>
            </div>) : <span className="muted">Ism, kurs, oliygoh, fakultet va telefonni o‘zgartirish mumkin.</span>}
        </Card>

        <Card title="Faollik">
          <div className="grid g2">
            <div><b>Keyslar ({data.progressTotal})</b>{data.progress.length === 0 ? <div className="muted">Hali boshlanmagan</div> : [...data.progress, ...extra.rows].map((p, i) => <div key={i} className="row between" style={{ padding: '4px 0' }}><span>{p.title}</span><span>{p.status === 'done' ? <Badge kind="ok">{p.best_pct}%</Badge> : <Badge>jarayonda</Badge>}</span></div>)}
              {data.progress.length + extra.rows.length < data.progressTotal && <button className="btn sm" style={{ marginTop: 6 }} disabled={extra.busy} onClick={async () => { setExtra((x) => ({ ...x, busy: true })); try { const r = await api(`/users/${id}/progress?page=${extra.page + 1}&per=10`); setExtra((x) => ({ rows: [...x.rows, ...r.rows], page: x.page + 1, busy: false })) } catch (e) { toast(e.message, 'err'); setExtra((x) => ({ ...x, busy: false })) } }}>Yana ko‘rsatish ({data.progressTotal - data.progress.length - extra.rows.length})</button>}</div>
            <div><b>O‘yinlar</b>{data.games.length === 0 ? <div className="muted">Hali o‘ynamagan</div> : data.games.map((g) => <div key={g.game} className="row between" style={{ padding: '4px 0' }}><span>{names[g.game] || g.game} · {g.n} ta</span><span>{g.ok}/{g.tot} · +{g.pts}</span></div>)}
              <b style={{ display: 'block', marginTop: 10 }}>Duellar</b>{data.duels.length === 0 ? <div className="muted">Yo‘q</div> : data.duels.slice(0, 5).map((d) => <div key={d.id} className="row between" style={{ padding: '3px 0' }}><span>{d.mode === 'bot' ? 'Ustoz' : 'Do‘st'} · {d.me}:{d.opp}</span>{d.winner === 'draw' ? <Badge>durang</Badge> : d.won ? <Badge kind="ok">g‘alaba</Badge> : <Badge kind="err">mag‘lub</Badge>}</div>)}</div>
          </div>
          {data.payments.length > 0 && <div style={{ marginTop: 10 }}><b>To‘lovlar</b>{data.payments.map((p) => <div key={p.charge_id} className="row between" style={{ padding: '3px 0' }}><span>{p.plan} · {fmtDate(p.created_at)}</span><span>{p.stars} ⭐</span></div>)}</div>}
        </Card>

        <Card title="Telegram orqali xabar">
          <div className="row gap"><input className="input" placeholder="Foydalanuvchiga shaxsiy xabar…" value={msg} onChange={(e) => setMsg(e.target.value)} /><button className="btn primary" disabled={!msg} onClick={() => act(() => api(`/users/${id}/message`, { method: 'POST', body: { text: msg } }), 'Yuborildi').then(() => setMsg(''))}><Send size={15} /> Yuborish</button></div>
        </Card>

        <div className="danger-zone card"><header className="card-head"><h3>Xavfli amallar</h3></header>
          <div className="card-body row gap wrap">
            {[['progress', 'Progressni tozalash'], ['points', 'Ballni nollash'], ['streak', 'Streakni nollash'], ['bookmarks', 'Saqlanganlarni tozalash']].map(([k, l]) => (
              <button key={k} className="btn sm ghost-danger" onClick={async () => { if (await confirm({ title: l, text: `${u.name} uchun “${l.toLowerCase()}” bajariladi.`, danger: true, ok: 'Bajarish' })) act(() => api(`/users/${id}/reset`, { method: 'POST', body: { what: [k] } }), 'Bajarildi') }}>{l}</button>))}
            <button className="btn sm danger" onClick={async () => { if (await confirm({ title: 'Hisobni o‘chirish', text: `${u.name} va uning barcha ma’lumotlari butunlay o‘chiriladi. Qaytarib bo‘lmaydi.`, danger: true, typed: String(u.id) })) { try { await api(`/users/${id}`, { method: 'DELETE' }); toast('O‘chirildi'); onChanged(); onClose() } catch (e) { toast(e.message, 'err') } } }}><Trash2 size={14} /> Hisobni o‘chirish</button>
          </div></div>
      </div>
    </Modal>
  )
}
