import { useEffect, useState } from 'react'
import { DatabaseBackup, Megaphone, Send } from 'lucide-react'
import { api } from '../api.js'
import { Badge, Card, Empty, ErrorState, Field, Pager, Spinner, Tabs, fmtDate, num, useFetch, useUi } from '../ui.jsx'

export default function System() {
  const [tab, setTab] = useState('broadcast')
  return (<><Tabs value={tab} onChange={setTab} tabs={[['broadcast', '📣 Xabar yuborish'], ['settings', '⚙️ Sozlamalar'], ['audit', '📜 Audit jurnali'], ['safety', '🛡 Zaxira va xavfsizlik']]} />
    {tab === 'broadcast' && <Broadcast />}{tab === 'settings' && <SettingsTab />}{tab === 'audit' && <Audit />}{tab === 'safety' && <Safety />}</>)
}

// ================= Ommaviy xabar =================
const AUD = { all: 'Barcha foydalanuvchilar', pro: 'Pro obunachilar', free: 'Oddiy tarifdagilar', active7: 'Faol (oxirgi 7 kun)', inactive: 'Faol emas (7+ kun)', test: 'Faqat adminlarga (sinov)' }
function Broadcast() {
  const { toast, confirm } = useUi()
  const [text, setText] = useState(''), [aud, setAud] = useState('test'), [openApp, setOpenApp] = useState(true), [busy, setBusy] = useState(false)
  const counts = useFetch(() => api('/broadcast/audiences'), [])
  const [hp, setHp] = useState(1)
  const hist = useFetch(() => api(`/broadcasts?page=${hp}&per=10`), [hp])
  // Yuborish davomida jadvalni yangilab turamiz
  useEffect(() => { if (!hist.data?.running) return; const t = setInterval(hist.reload, 2000); return () => clearInterval(t) }, [hist.data?.running]) // eslint-disable-line react-hooks/exhaustive-deps
  const n = aud === 'test' ? 'adminlarga' : `${counts.data?.[aud] ?? '…'} ta foydalanuvchiga`
  const send = async () => {
    if (aud !== 'test' && !(await confirm({ title: 'Xabarni yuborish', text: `“${AUD[aud]}” — ${n} yuboriladi.\n\n${text.slice(0, 200)}${text.length > 200 ? '…' : ''}`, ok: 'Yuborish' }))) return
    setBusy(true)
    try { const r = await api('/broadcast', { method: 'POST', body: { text, audience: aud, open_app: openApp } }); toast(`Yuborish boshlandi (${r.total} ta)`); if (aud !== 'test') setText(''); hist.reload() } catch (e) { toast(e.message, 'err') } finally { setBusy(false) }
  }
  return (
    <div className="grid g2" style={{ alignItems: 'start' }}>
      <Card title="Yangi xabar">
        <div className="form">
          <Field label="Kimga"><select className="input" value={aud} onChange={(e) => setAud(e.target.value)}>{Object.entries(AUD).map(([k, l]) => <option key={k} value={k}>{l}{k !== 'test' && counts.data ? ` (${counts.data[k]})` : ''}</option>)}</select></Field>
          <Field label="Xabar matni" hint={`${text.length}/3500 belgi. Faqat botga /start bosgan foydalanuvchilarga yetkaziladi.`}><textarea className="input" rows={7} maxLength={3500} value={text} onChange={(e) => setText(e.target.value)} placeholder="Masalan: 📚 Yangi keyslar qo‘shildi! Ilovaga kirib sinab ko‘ring." /></Field>
          <label className="check"><input type="checkbox" checked={openApp} onChange={(e) => setOpenApp(e.target.checked)} /> “Ilovani ochish” tugmasini qo‘shish</label>
          {aud !== 'test' && <div className="msg warn">Avval “Faqat adminlarga” bilan sinab ko‘ring. Yuborilgan xabarni qaytarib bo‘lmaydi.</div>}
          <button className="btn primary" disabled={busy || !text.trim() || !!hist.data?.running} onClick={send}><Send size={15} /> {hist.data?.running ? 'Boshqa xabar yuborilmoqda…' : `Yuborish (${n})`}</button>
        </div>
      </Card>
      <Card title="Yuborilganlar" pad={false}>
        {hist.loading && !hist.data ? <Spinner /> : hist.error ? <ErrorState error={hist.error} /> : hist.data.rows.length === 0 ? <Empty text="Hali xabar yuborilmagan" /> : (
          <div className="col">{hist.data.rows.map((b) => (
            <div key={b.id} style={{ padding: '12px 16px', borderBottom: '1px solid var(--bd)' }}>
              <div className="row between center-y"><b><Megaphone size={14} /> {AUD[b.audience] || b.audience}</b><Badge kind={b.status === 'done' ? 'ok' : b.status === 'running' ? 'warn' : 'err'}>{b.status === 'done' ? 'tugadi' : b.status === 'running' ? 'yuborilmoqda' : 'xato'}</Badge></div>
              <div className="muted" style={{ margin: '4px 0', whiteSpace: 'pre-wrap' }}>{b.text.slice(0, 140)}{b.text.length > 140 ? '…' : ''}</div>
              <progress value={b.sent + b.failed} max={Math.max(1, b.total)} />
              <small className="muted">{fmtDate(b.created_at)} · yetkazildi {b.sent} · xato {b.failed} · jami {b.total}</small>
            </div>))}<div style={{ padding: '0 16px' }}><Pager page={hist.data.page} per={hist.data.per} total={hist.data.total} onChange={setHp} /></div></div>)}
      </Card>
    </div>
  )
}

// ================= Sozlamalar =================
function SettingsTab() {
  const { toast } = useUi()
  const { data, error, loading, reload } = useFetch(() => api('/settings'), [])
  const [s, setS] = useState(null), [busy, setBusy] = useState(false)
  useEffect(() => { if (data) setS(data.settings) }, [data])
  if (error) return <ErrorState error={error} retry={reload} />
  if (loading || !s) return <Spinner />
  const set = (k, v) => setS((x) => ({ ...x, [k]: v }))
  const save = async () => { setBusy(true); try { await api('/settings', { method: 'PUT', body: s }); toast('Sozlamalar saqlandi'); reload() } catch (e) { toast(e.message, 'err') } finally { setBusy(false) } }
  const i = data.info
  return (
    <div className="col gap">
      <Card title="Ilova holati">
        <div className="form">
          <label className="check"><input type="checkbox" checked={s.maintenance_on === '1'} onChange={(e) => set('maintenance_on', e.target.checked ? '1' : '0')} /> <b>Texnik ishlar rejimi</b> — foydalanuvchilar ilovaga kira olmaydi (adminlar kira oladi)</label>
          {s.maintenance_on === '1' && <div className="msg warn">⚠️ Rejim yoqilgan. Saqlagandan keyin ilova hamma uchun yopiladi.</div>}
          <Field label="Texnik ishlar xabari"><input className="input" maxLength={300} value={s.maintenance_msg} onChange={(e) => set('maintenance_msg', e.target.value)} /></Field>
          <Field label="Bosh sahifadagi e’lon" hint="Bo‘sh qoldirsangiz, e’lon ko‘rinmaydi. Foydalanuvchi yopib qo‘yishi mumkin; matn o‘zgarsa, qayta ko‘rinadi."><input className="input" maxLength={300} value={s.announcement} onChange={(e) => set('announcement', e.target.value)} placeholder="Masalan: 🎉 Yangi keyslar qo‘shildi!" /></Field>
        </div>
      </Card>
      <div className="grid g2">
        <Card title="Pro narxlari (Telegram Stars ⭐)"><div className="form">{[['price_m1', '1 oy'], ['price_m3', '3 oy'], ['price_m12', '12 oy']].map(([k, l]) => <Field key={k} label={l}><input className="input" type="number" min="1" value={s[k]} onChange={(e) => set(k, e.target.value)} /></Field>)}</div></Card>
        <Card title="Arqon tortish (duel)"><div className="form">
          <Field label="O‘yin davomiyligi (soniya)" hint="20–300"><input className="input" type="number" value={s.duel_secs} onChange={(e) => set('duel_secs', e.target.value)} /></Field>
          <Field label="Do‘stni kutish (soniya)" hint="20–300"><input className="input" type="number" value={s.duel_lobby_secs} onChange={(e) => set('duel_lobby_secs', e.target.value)} /></Field>
          <Field label="Kunlik ball chegarasi" hint="Bir foydalanuvchi duelda kuniga olishi mumkin bo‘lgan maksimal ball (0 = ball berilmaydi)"><input className="input" type="number" value={s.duel_daily_cap} onChange={(e) => set('duel_daily_cap', e.target.value)} /></Field></div></Card>
      </div>
      <Card title="Haftalik vazifa (O‘yinlar sahifasi)">
        <div className="form two">
          <Field label="G‘alabalar soni" hint="Duelda shuncha g‘alaba (1–50). Hafta dushanbadan boshlanadi (Toshkent vaqti)"><input className="input" type="number" min="1" max="50" value={s.weekly_goal} onChange={(e) => set('weekly_goal', e.target.value)} /></Field>
          <Field label="Mukofot (ball)" hint="0–5000. Haftasiga bir marta beriladi"><input className="input" type="number" min="0" max="5000" value={s.weekly_reward} onChange={(e) => set('weekly_reward', e.target.value)} /></Field>
        </div>
      </Card>
      <Card title="Yordam"><Field label="Qo‘llab-quvvatlash Telegram username" hint="Foydalanuvchi “Yordam” ni bosganda shu yerga o‘tadi"><input className="input" value={s.support_username} onChange={(e) => set('support_username', e.target.value)} placeholder="@support_username" /></Field></Card>
      <div className="row end"><button className="btn primary" disabled={busy} onClick={save}>{busy ? 'Saqlanmoqda…' : 'Sozlamalarni saqlash'}</button></div>
      <Card title="Tizim ma’lumoti">
        <dl className="kv"><dt>Bot</dt><dd>{i.botConfigured ? <Badge kind="ok">ulangan {i.botUsername ? `@${i.botUsername}` : ''}</Badge> : <Badge kind="err">BOT_TOKEN yo‘q</Badge>}</dd><dt>WEBAPP_URL</dt><dd>{i.webappUrl || <Badge kind="warn">sozlanmagan</Badge>}</dd><dt>Adminlar (Telegram)</dt><dd>{i.adminIds} ta</dd><dt>DEV_AUTH</dt><dd>{i.dev ? <Badge kind="err">YOQILGAN — productionda o‘chiring!</Badge> : <Badge kind="ok">o‘chiq</Badge>}</dd><dt>Node.js</dt><dd>{i.node}</dd><dt>Ish vaqti</dt><dd>{Math.floor(i.uptime / 3600)} soat {Math.floor((i.uptime % 3600) / 60)} daqiqa</dd></dl>
      </Card>
    </div>
  )
}

// ================= Audit =================
const ACTIONS = { login: 'Kirish', user_update: 'Foydalanuvchi o‘zgartirildi', user_reset: 'Foydalanuvchi ma’lumoti tozalandi', user_delete: 'Foydalanuvchi o‘chirildi', user_message: 'Shaxsiy xabar', export_users: 'CSV eksport', case_create: 'Keys yaratildi', case_update: 'Keys tahrirlandi', case_hide: 'Keys yashirildi', case_delete: 'Keys o‘chirildi', term_create: 'Atama qo‘shildi', term_update: 'Atama tahrirlandi', term_hide: 'Atama yashirildi', term_delete: 'Atama o‘chirildi', term_import: 'Atamalar import', question_create: 'Savol qo‘shildi', question_update: 'Savol tahrirlandi', question_hide: 'Savol yashirildi', question_delete: 'Savol o‘chirildi', model_create: 'Model yaratildi', model_update: 'Model tahrirlandi', model_hide: 'Model yashirildi', model_delete: 'Model o‘chirildi', feedback_reply: 'Fikrga javob', feedback_status: 'Fikr holati', feedback_delete: 'Fikr o‘chirildi', broadcast: 'Ommaviy xabar', settings: 'Sozlamalar', reset_all_points: 'Barcha ballar nollandi', backup: 'Zaxira nusxa' }
function Audit() {
  const [page, setPage] = useState(1), [per, setPer] = useState(25)
  const { data, error, loading, reload } = useFetch(() => api(`/audit?page=${page}&per=${per}`), [page, per])
  if (error) return <ErrorState error={error} retry={reload} />
  if (loading && !data) return <Spinner />
  return (
    <><div className="tw"><table><thead><tr><th>Vaqt</th><th>Admin</th><th>Amal</th><th>Obyekt</th><th>Tafsilot</th></tr></thead>
      <tbody>{data.rows.map((r) => <tr key={r.id}><td>{fmtDate(r.created_at)}</td><td>{r.admin}</td><td><b>{ACTIONS[r.action] || r.action}</b></td><td>{r.target}</td><td className="wrapc muted">{r.detail}</td></tr>)}</tbody></table></div>
      <Pager page={data.page} per={data.per} total={data.total} onChange={setPage} onPer={(v) => { setPer(v); setPage(1) }} /></>
  )
}

// ================= Zaxira va xavfsizlik =================
function Safety() {
  const { toast, confirm } = useUi()
  const reset = async () => {
    if (!(await confirm({ title: 'Barcha ballarni nollash', text: 'Barcha foydalanuvchilarning balli 0 bo‘ladi (yangi mavsum uchun). Reyting ham nollanadi. Qaytarib bo‘lmaydi — avval zaxira nusxa oling.', danger: true, typed: 'NOLLASH' }))) return
    try { const r = await api('/danger/reset-points', { method: 'POST', body: { confirm: 'NOLLASH' } }); toast(`${num(r.affected)} ta foydalanuvchi nollandi`) } catch (e) { toast(e.message, 'err') }
  }
  return (
    <div className="col gap">
      <Card title="Bazani zaxiralash">
        <p className="muted" style={{ marginTop: 0 }}>Butun ma’lumotlar bazasining (foydalanuvchilar, natijalar, to‘lovlar, kontent) SQLite nusxasini yuklab oling. Muntazam, masalan haftasiga bir marta saqlab boring.</p>
        <a className="btn primary" href="/admin-api/backup"><DatabaseBackup size={16} /> Zaxira nusxani yuklab olish</a>
      </Card>
      <div className="danger-zone card"><header className="card-head"><h3>Xavfli zona</h3></header><div className="card-body row between center-y wrap gap"><div><b>Barcha ballarni nollash</b><div className="muted">Yangi mavsum boshlash uchun. Keys natijalari va saqlanganlar o‘zgarmaydi.</div></div><button className="btn danger" onClick={reset}>Nollash</button></div></div>
    </div>
  )
}
