import { useState } from 'react'
import { api, qs } from '../api.js'
import { Badge, Card, Empty, ErrorState, Pager, Spinner, Tabs, fmtDate, fmtMs, num, useFetch } from '../ui.jsx'

export default function Games() {
  const [tab, setTab] = useState('duels')
  return (<><Tabs value={tab} onChange={setTab} tabs={[['duels', '🪢 Duellar'], ['sessions', '🎮 Mashq o‘yinlari'], ['payments', '⭐ To‘lovlar']]} />{tab === 'duels' && <Duels />}{tab === 'sessions' && <Sessions />}{tab === 'payments' && <Payments />}</>)
}

const STATUS = { waiting: ['Kutmoqda', 'warn'], active: ['Davom etmoqda', 'ok'], finished: ['Tugagan', 'gray'], expired: ['Muddati o‘tgan', 'gray'] }
function Duels() {
  const [status, setStatus] = useState(''), [mode, setMode] = useState(''), [page, setPage] = useState(1), [per, setPer] = useState(25)
  const { data, error, loading, reload } = useFetch(() => api('/duels' + qs({ status, mode, page, per })), [status, mode, page, per])
  const s = data?.summary
  return (
    <>
      {s && <div className="grid g4" style={{ marginBottom: 14 }}>{[['Jami duellar', s.total], ['Tugagan', s.finished || 0], ['Do‘st bilan', s.friend || 0], ['Chiqib ketish/uzilish', s.forfeits || 0]].map(([l, v]) => <div className="stat" key={l}><span>{l}</span><b>{num(v)}</b></div>)}</div>}
      <div className="toolbar">
        <select className="input" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }}><option value="">Barcha holatlar</option>{Object.entries(STATUS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
        <select className="input" value={mode} onChange={(e) => { setMode(e.target.value); setPage(1) }}><option value="">Barcha rejimlar</option><option value="bot">Ustoz bilan</option><option value="friend">Do‘st bilan</option></select>
        <button className="btn" onClick={reload}>Yangilash</button>
      </div>
      {error ? <ErrorState error={error} retry={reload} /> : loading && !data ? <Spinner /> : data.rows.length === 0 ? <Empty /> : (
        <><div className="tw"><table><thead><tr><th>Vaqt</th><th>Rejim</th><th>O‘yinchi 1</th><th className="num">Hisob</th><th>O‘yinchi 2</th><th>Holat</th><th>G‘olib</th><th className="num">Ball</th></tr></thead>
          <tbody>{data.rows.map((d) => (
            <tr key={d.id}><td>{fmtMs(d.at)}</td><td>{d.mode === 'bot' ? '🧑‍🏫 Ustoz' : '👥 Do‘st'}</td><td>{d.host.name}</td><td className="num"><b>{d.host.score} : {d.guest?.score ?? 0}</b></td><td>{d.guest?.name || '—'}</td>
              <td><Badge kind={STATUS[d.status][1]}>{STATUS[d.status][0]}</Badge> {d.reason === 'forfeit' && <Badge kind="err">chiqib ketgan</Badge>}</td>
              <td>{d.winner === 'host' ? d.host.name : d.winner === 'guest' ? d.guest?.name : d.winner === 'draw' ? 'Durang' : '—'}</td><td className="num">{d.host.points || 0}{d.guest?.points ? ` / ${d.guest.points}` : ''}</td></tr>))}</tbody></table></div>
          <Pager page={data.page} per={data.per} total={data.total} onChange={setPage} onPer={(v) => { setPer(v); setPage(1) }} /></>
      )}
    </>
  )
}

const GAMES = { terms: 'Atamalar mashqi', quick: 'Tezkor o‘yin', find3d: '3D’da toping', tug: 'Eski arqon (jamoaviy)' }
function Sessions() {
  const [game, setGame] = useState(''), [page, setPage] = useState(1), [per, setPer] = useState(25)
  const { data, error, loading, reload } = useFetch(() => api('/sessions' + qs({ game, page, per })), [game, page, per])
  return (
    <>
      {data && <div className="grid g3" style={{ marginBottom: 14 }}>{data.byGame.map((g) => <div className="stat" key={g.game}><span>{GAMES[g.game] || g.game}</span><b>{num(g.n)} ta</b><small>Aniqlik: {g.tot ? Math.round((g.ok / g.tot) * 100) : 0}%</small></div>)}</div>}
      <div className="toolbar"><select className="input" value={game} onChange={(e) => { setGame(e.target.value); setPage(1) }}><option value="">Barcha o‘yinlar</option>{Object.entries(GAMES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
      {error ? <ErrorState error={error} retry={reload} /> : loading && !data ? <Spinner /> : data.rows.length === 0 ? <Empty /> : (
        <><div className="tw"><table><thead><tr><th>Vaqt</th><th>Foydalanuvchi</th><th>O‘yin</th><th className="num">To‘g‘ri</th><th className="num">Ball</th><th>Holat</th></tr></thead>
          <tbody>{data.rows.map((r) => <tr key={r.id}><td>{fmtDate(r.created_at)}</td><td>{r.user}</td><td>{GAMES[r.game] || r.game}</td><td className="num">{r.correct}/{r.answered}</td><td className="num">+{r.points}</td><td>{r.finished ? <Badge kind="ok">tugatgan</Badge> : <Badge>yarim</Badge>}</td></tr>)}</tbody></table></div>
          <Pager page={data.page} per={data.per} total={data.total} onChange={setPage} onPer={(v) => { setPer(v); setPage(1) }} /></>
      )}
    </>
  )
}

function Payments() {
  const [page, setPage] = useState(1), [per, setPer] = useState(25)
  const { data, error, loading, reload } = useFetch(() => api('/payments' + qs({ page, per })), [page, per])
  if (error) return <ErrorState error={error} retry={reload} />
  if (loading && !data) return <Spinner />
  return (
    <>
      <div className="grid g4" style={{ marginBottom: 14 }}>
        <div className="stat"><span>Jami daromad</span><b>{num(data.totalStars)} ⭐</b></div>
        {data.byPlan.map((p) => <div className="stat" key={p.plan}><span>Tarif: {data.plans.find((x) => x.id === p.plan)?.title || p.plan}</span><b>{p.n} ta</b><small>{num(p.stars)} ⭐</small></div>)}
      </div>
      <Card title="Joriy narxlar"><div className="row gap wrap">{data.plans.map((p) => <Badge key={p.id} kind="warn">{p.title}: {p.stars} ⭐</Badge>)}<span className="muted">Narxlarni “Tizim → Sozlamalar” bo‘limida o‘zgartiring.</span></div></Card>
      <div style={{ height: 14 }} />
      {data.rows.length === 0 ? <Empty text="Hali to‘lov yo‘q" /> : (
        <><div className="tw"><table><thead><tr><th>Vaqt</th><th>Foydalanuvchi</th><th>Tarif</th><th className="num">Stars</th><th>Chek ID</th></tr></thead>
          <tbody>{data.rows.map((r) => <tr key={r.charge_id}><td>{fmtDate(r.created_at)}</td><td>{r.user}</td><td>{data.plans.find((x) => x.id === r.plan)?.title || r.plan}</td><td className="num">{r.stars} ⭐</td><td className="muted">{r.charge_id}</td></tr>)}</tbody></table></div>
          <Pager page={data.page} per={data.per} total={data.total} onChange={setPage} onPer={(v) => { setPer(v); setPage(1) }} /></>
      )}
    </>
  )
}
