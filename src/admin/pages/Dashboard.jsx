import { api } from '../api.js'
import { Bars, Card, ErrorState, LineChart, Spinner, num, useFetch } from '../ui.jsx'

export default function Dashboard() {
  const { data: d, error, loading, reload } = useFetch(() => api('/stats'), [])
  if (loading && !d) return <Spinner />
  if (error) return <ErrorState error={error} retry={reload} />
  const u = d.users
  const stat = (label, value, sub, href) => <div className={`stat ${href ? 'link' : ''}`} onClick={href ? () => { location.hash = href } : undefined}><span>{label}</span><b>{value}</b>{sub && <small>{sub}</small>}</div>
  return (
    <div className="col gap">
      <div className="grid g4">
        {stat('Foydalanuvchilar', num(u.total), `Bugun +${u.today} · 7 kunda +${u.week}`, '/users')}
        {stat('Faol (bugun)', num(u.activeToday), `7 kunda: ${num(u.activeWeek)}`)}
        {stat('Pro obunachilar', num(u.pro), u.total ? `${Math.round((u.pro / u.total) * 100)}% foydalanuvchilar` : '')}
        {stat('Daromad (⭐)', num(d.revenue.stars), `30 kunda: ${num(d.revenue.stars30)} · ${d.revenue.count} ta to‘lov`, '/games')}
      </div>
      <div className="grid g4">
        {stat('Yakunlangan keyslar', num(d.activity.casesDone))}
        {stat('O‘yin sessiyalari', num(d.activity.sessions))}
        {stat('Tugagan duellar', num(d.activity.duels))}
        {stat('Yangi fikrlar', num(d.activity.feedbackNew), u.banned ? `Bloklangan: ${u.banned}` : '', '/feedback')}
      </div>
      <div className="grid g2">
        <Card title="Yangi foydalanuvchilar (30 kun)"><Bars days={d.days} data={d.series.registrations} label="ta" /><div className="muted" style={{ marginTop: 6, fontSize: 12 }}>Jami: {d.series.registrations.reduce((a, b) => a + b, 0)}</div></Card>
        <Card title="Daromad (⭐, 30 kun)"><Bars days={d.days} data={d.series.revenue} color="var(--warn)" label="⭐" /><div className="muted" style={{ marginTop: 6, fontSize: 12 }}>Jami: {d.series.revenue.reduce((a, b) => a + b, 0)} ⭐</div></Card>
      </div>
      <Card title="Faollik (30 kun)">
        <LineChart days={d.days} series={[{ name: 'Keyslar', color: '#1f7ae0', data: d.series.cases, area: true }, { name: 'O‘yinlar', color: '#16a06a', data: d.series.games }, { name: 'Duellar', color: '#e8497a', data: d.series.duels }]} />
      </Card>
      <div className="grid g2">
        <Card title="Eng ko‘p yechilgan keyslar" pad={false}>
          <div className="tw" style={{ border: 0 }}><table><thead><tr><th>Keys</th><th className="num">Yechildi</th><th className="num">O‘rtacha</th></tr></thead>
            <tbody>{d.topCases.map((c) => <tr key={c.id}><td>{c.title}</td><td className="num">{c.done}</td><td className="num">{c.avg}%</td></tr>)}</tbody></table></div>
        </Card>
        <Card title="Reyting yetakchilari" pad={false}>
          <div className="tw" style={{ border: 0 }}><table><thead><tr><th>Foydalanuvchi</th><th className="num">Ball</th></tr></thead>
            <tbody>{d.topUsers.map((x) => <tr key={x.id} className="click" onClick={() => { location.hash = '/users' }}><td>{x.name}</td><td className="num">{num(x.points)}</td></tr>)}</tbody></table></div>
        </Card>
      </div>
      <Card title="Kontent">
        <div className="row gap wrap muted"><span>📋 Keyslar: <b>{d.content.cases}</b></span><span>📖 Atamalar: <b>{d.content.terms}</b></span><span>⚡ Tezkor savollar: <b>{d.content.questions}</b></span><span>🫀 3D modellar: <b>{d.content.models}</b></span><span>🪙 Aylanmadagi ball: <b>{num(u.points)}</b></span></div>
      </Card>
    </div>
  )
}
