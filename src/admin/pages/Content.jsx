import { useState } from 'react'
import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Plus, Trash2, Upload } from 'lucide-react'
import { api, qs } from '../api.js'
import { Badge, Empty, ErrorState, Field, Modal, Pager, Spinner, Tabs, num, useDebounced, useFetch, useUi } from '../ui.jsx'

export default function Content() {
  const [tab, setTab] = useState('cases')
  return (
    <>
      <Tabs value={tab} onChange={setTab} tabs={[['cases', '📋 Klinik keyslar'], ['terms', '📖 Glossariy'], ['questions', '⚡ Tezkor savollar'], ['models', '🫀 3D modellar']]} />
      {tab === 'cases' && <Cases />}{tab === 'terms' && <Terms />}{tab === 'questions' && <Questions />}{tab === 'models' && <Models />}
    </>
  )
}

// Yashirish / o'chirish uchun umumiy amal
function useRemove(path, reload) {
  const { toast, confirm } = useUi()
  return async (row, label) => {
    const hide = row.seeded
    if (!(await confirm({ title: hide ? 'Yashirish' : 'O‘chirish', text: hide ? `“${label}” ilovada ko‘rinmaydi (keyin qayta yoqish mumkin).` : `“${label}” butunlay o‘chiriladi.`, danger: !hide, ok: hide ? 'Yashirish' : 'O‘chirish' }))) return
    try { await api(`${path}/${row.id}`, { method: 'DELETE' }); toast(hide ? 'Yashirildi' : 'O‘chirildi'); reload() } catch (e) { toast(e.message, 'err') }
  }
}
const Seeded = ({ r }) => r.seeded ? <Badge>standart</Badge> : <Badge kind="ok">o‘zim qo‘shgan</Badge>
const Toolbar = ({ children }) => <div className="toolbar">{children}</div>

// ================= KEYSLAR =================
const ICONS = [['lungs', 'O‘pka'], ['heart', 'Yurak'], ['stomach', 'Oshqozon'], ['brain', 'Miya'], ['kidney', 'Buyrak']]
const COLORS = [['blue', 'Ko‘k'], ['purple', 'Binafsha'], ['red', 'Qizil'], ['green', 'Yashil']]
const LEVELS = ['Oson', 'O‘rtacha', 'Murakkab']
const emptyStep = () => ({ q: '', options: ['', '', '', ''], correct: 0, explain: '' })
const emptyCase = () => ({ title: '', organ: 'Nafas tizimi', icon: 'lungs', color: 'blue', duration: '5 daqiqa', level: 'O‘rtacha', reward: 150, pro: false, active: true, intro: '', steps: [emptyStep(), emptyStep(), emptyStep()] })

function Cases() {
  const [q, setQ] = useState(''), [organ, setOrgan] = useState(''), [state, setState] = useState(''), [page, setPage] = useState(1), [per, setPer] = useState(25)
  const dq = useDebounced(q)
  const { data, error, loading, reload } = useFetch(() => api('/cases' + qs({ q: dq, organ, state, page, per })), [dq, organ, state, page, per])
  const [edit, setEdit] = useState(null)
  const { toast } = useUi()
  const remove = useRemove('/cases', reload)
  const open = async (id) => { try { setEdit(id === 'new' ? emptyCase() : { ...(await api(`/cases/${id}`)), id }) } catch (e) { toast(e.message, 'err') } }
  const toggle = async (r) => { try { const full = await api(`/cases/${r.id}`); await api(`/cases/${r.id}`, { method: 'PUT', body: { ...full, active: !r.active } }); toast(r.active ? 'Yashirildi' : 'Yoqildi'); reload() } catch (e) { toast(e.message, 'err') } }
  const f = (set) => (e) => { set(e.target.value); setPage(1) }
  return (
    <>
      <Toolbar>
        <input className="input search" placeholder="Sarlavha yoki tizim bo‘yicha qidirish…" value={q} onChange={f(setQ)} />
        <select className="input" value={organ} onChange={f(setOrgan)}><option value="">Barcha tizimlar</option>{data?.organs.map((o) => <option key={o}>{o}</option>)}</select>
        <select className="input" value={state} onChange={f(setState)}><option value="">Hammasi</option><option value="visible">Ko‘rinadigan</option><option value="hidden">Yashirin</option><option value="pro">Pro</option></select>
        <button className="btn primary" onClick={() => open('new')}><Plus size={16} /> Yangi keys</button>
      </Toolbar>
      {error ? <ErrorState error={error} retry={reload} /> : loading && !data ? <Spinner /> : data.rows.length === 0 ? <Empty text="Keys topilmadi" /> : (
        <>
        <div className="tw" style={loading ? { opacity: 0.6 } : undefined}><table>
          <thead><tr><th>Keys</th><th>Qiyinlik</th><th className="num">Ball</th><th className="num">Savol</th><th className="num">Boshlagan</th><th className="num">Yakunlagan</th><th className="num">O‘rtacha</th><th>Holat</th><th /></tr></thead>
          <tbody>{data.rows.map((r) => (
            <tr key={r.id} style={r.active ? undefined : { opacity: 0.55 }}>
              <td><b>{r.title}</b><div className="muted" style={{ fontSize: 12 }}>{r.organ}</div></td><td>{r.level}</td><td className="num">{r.reward}</td><td className="num">{r.stepCount}</td>
              <td className="num">{r.started}</td><td className="num">{r.done}</td><td className="num">{r.avg ? `${r.avg}%` : '—'}</td>
              <td>{r.pro && <Badge kind="warn">Pro</Badge>} {!r.active && <Badge kind="err">yashirin</Badge>} <Seeded r={r} /></td>
              <td className="row"><button className="icon-btn" title="Tahrirlash" onClick={() => open(r.id)}><Pencil size={16} /></button><button className="icon-btn" title={r.active ? 'Yashirish' : 'Yoqish'} onClick={() => toggle(r)}>{r.active ? <EyeOff size={16} /> : <Eye size={16} />}</button><button className="icon-btn" title="O‘chirish" onClick={() => remove(r, r.title)}><Trash2 size={16} /></button></td>
            </tr>))}</tbody></table></div>
        <Pager page={data.page} per={data.per} total={data.total} onChange={setPage} onPer={(v) => { setPer(v); setPage(1) }} />
        </>
      )}
      {edit && <CaseEditor initial={edit} organs={data?.organs || []} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload() }} />}
    </>
  )
}

function CaseEditor({ initial, organs, onClose, onSaved }) {
  const { toast } = useUi()
  const [c, setC] = useState(initial), [busy, setBusy] = useState(false)
  const set = (k, v) => setC((x) => ({ ...x, [k]: v }))
  const setStep = (i, patch) => setC((x) => ({ ...x, steps: x.steps.map((s, j) => (j === i ? { ...s, ...patch } : s)) }))
  const move = (i, d) => setC((x) => { const s = [...x.steps], j = i + d; if (j < 0 || j >= s.length) return x; [s[i], s[j]] = [s[j], s[i]]; return { ...x, steps: s } })
  const save = async () => {
    setBusy(true)
    try { await api(c.id ? `/cases/${c.id}` : '/cases', { method: c.id ? 'PUT' : 'POST', body: { ...c, reward: Number(c.reward) } }); toast('Saqlandi'); onSaved() }
    catch (e) { toast(e.message, 'err') } finally { setBusy(false) }
  }
  return (
    <Modal title={c.id ? 'Keysni tahrirlash' : 'Yangi keys'} onClose={onClose} wide footer={<><button className="btn" onClick={onClose}>Bekor qilish</button><button className="btn primary" disabled={busy} onClick={save}>{busy ? 'Saqlanmoqda…' : 'Saqlash'}</button></>}>
      <div className="form">
        <div className="form two">
          <Field label="Sarlavha"><input className="input" value={c.title} onChange={(e) => set('title', e.target.value)} placeholder="Masalan: O‘tkir pankreatit" /></Field>
          <Field label="Tizim (filtrda ko‘rinadi)"><input className="input" list="organs" value={c.organ} onChange={(e) => set('organ', e.target.value)} /><datalist id="organs">{organs.map((o) => <option key={o} value={o} />)}</datalist></Field>
          <Field label="Ikonka"><select className="input" value={c.icon} onChange={(e) => set('icon', e.target.value)}>{ICONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
          <Field label="Rang"><select className="input" value={c.color} onChange={(e) => set('color', e.target.value)}>{COLORS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
          <Field label="Qiyinlik"><select className="input" value={c.level} onChange={(e) => set('level', e.target.value)}>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select></Field>
          <Field label="Davomiylik"><input className="input" value={c.duration} onChange={(e) => set('duration', e.target.value)} placeholder="5–7 daqiqa" /></Field>
          <Field label="Mukofot (ball)" hint="Faqat birinchi muvaffaqiyatli urinish uchun, to‘g‘ri javoblar ulushiga qarab"><input className="input" type="number" min="10" max="1000" value={c.reward} onChange={(e) => set('reward', e.target.value)} /></Field>
          <div className="col gap" style={{ justifyContent: 'center' }}><label className="check"><input type="checkbox" checked={c.pro} onChange={(e) => set('pro', e.target.checked)} /> Faqat Pro uchun</label><label className="check"><input type="checkbox" checked={c.active} onChange={(e) => set('active', e.target.checked)} /> Ilovada ko‘rinsin</label></div>
        </div>
        <Field label="Klinik holat bayoni (bemor, shikoyatlar, ko‘rik)"><textarea className="input" rows={4} value={c.intro} onChange={(e) => set('intro', e.target.value)} /></Field>
        <div className="row between center-y"><b>Savollar ({c.steps.length}/15)</b><button className="btn sm" disabled={c.steps.length >= 15} onClick={() => set('steps', [...c.steps, emptyStep()])}><Plus size={14} /> Savol qo‘shish</button></div>
        {c.steps.map((s, i) => (
          <div className="step" key={i}>
            <div className="row between center-y"><b>{i + 1}-savol</b><div className="row"><button className="icon-btn" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={16} /></button><button className="icon-btn" disabled={i === c.steps.length - 1} onClick={() => move(i, 1)}><ArrowDown size={16} /></button><button className="icon-btn" disabled={c.steps.length <= 1} onClick={() => set('steps', c.steps.filter((_, j) => j !== i))}><Trash2 size={16} /></button></div></div>
            <input className="input" placeholder="Savol matni" value={s.q} onChange={(e) => setStep(i, { q: e.target.value })} />
            {s.options.map((o, k) => (
              <div className="opt-row" key={k}><input type="radio" name={`c${i}`} checked={s.correct === k} onChange={() => setStep(i, { correct: k })} title="To‘g‘ri javob" /><input className={`input ${s.correct === k ? 'right' : ''}`} placeholder={`${String.fromCharCode(65 + k)} varianti${s.correct === k ? ' (to‘g‘ri)' : ''}`} value={o} onChange={(e) => setStep(i, { options: s.options.map((x, j) => (j === k ? e.target.value : x)) })} /></div>
            ))}
            <input className="input" placeholder="Izoh: nega bu javob to‘g‘ri? (javobdan keyin ko‘rsatiladi)" value={s.explain} onChange={(e) => setStep(i, { explain: e.target.value })} />
          </div>
        ))}
        <div className="msg warn">Savollar soni yoki mazmuni o‘zgarsa, yarim qolgan urinishlar boshidan boshlanadi. Ball va natijalar saqlanib qoladi.</div>
      </div>
    </Modal>
  )
}

// ================= GLOSSARIY =================
function Terms() {
  const [q, setQ] = useState(''), [cat, setCat] = useState(''), [page, setPage] = useState(1), [per, setPer] = useState(25), [edit, setEdit] = useState(null), [imp, setImp] = useState(false)
  const dq = useDebounced(q)
  const { data, error, loading, reload } = useFetch(() => api('/terms' + qs({ q: dq, category: cat, page, per })), [dq, cat, page, per])
  const remove = useRemove('/terms', reload)
  return (
    <>
      <Toolbar>
        <input className="input search" placeholder="Atama yoki ta’rif bo‘yicha qidirish…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} />
        <select className="input" value={cat} onChange={(e) => { setCat(e.target.value); setPage(1) }}><option value="">Barcha bo‘limlar</option>{data?.categories.map((c) => <option key={c}>{c}</option>)}</select>
        <button className="btn" onClick={() => setImp(true)}><Upload size={16} /> Import</button><button className="btn primary" onClick={() => setEdit({ term: '', definition: '', category: 'Umumiy', active: true })}><Plus size={16} /> Yangi atama</button>
      </Toolbar>
      <div className="msg" style={{ marginBottom: 12 }}>Glossariy ilovadagi lug‘at, “Atamalar” o‘yini va <b>Arqon tortish</b> duelining asosi. Atamalar qancha ko‘p bo‘lsa, o‘yinlar shuncha xilma-xil bo‘ladi.</div>
      {error ? <ErrorState error={error} retry={reload} /> : loading && !data ? <Spinner /> : data.rows.length === 0 ? <Empty /> : (
        <><div className="tw" style={loading ? { opacity: 0.6 } : undefined}><table><thead><tr><th>Atama</th><th>Ta’rif</th><th>Bo‘lim</th><th /><th /></tr></thead>
          <tbody>{data.rows.map((r) => (
            <tr key={r.id} style={r.active ? undefined : { opacity: 0.55 }}><td><b>{r.term}</b></td><td className="wrapc">{r.definition}</td><td><Badge>{r.category}</Badge></td><td>{!r.active && <Badge kind="err">yashirin</Badge>} <Seeded r={r} /></td>
              <td className="row"><button className="icon-btn" onClick={() => setEdit(r)}><Pencil size={16} /></button><button className="icon-btn" onClick={() => remove(r, r.term)}><Trash2 size={16} /></button></td></tr>))}</tbody></table></div>
          <Pager page={data.page} per={data.per} total={data.total} onChange={setPage} onPer={(v) => { setPer(v); setPage(1) }} /></>
      )}
      {edit && <TermEditor initial={edit} categories={data?.categories || []} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload() }} />}
      {imp && <TermImport onClose={() => setImp(false)} onDone={() => { setImp(false); reload() }} />}
    </>
  )
}
function TermEditor({ initial, categories, onClose, onSaved }) {
  const { toast } = useUi(); const [t, setT] = useState(initial)
  const save = async () => { try { await api(t.id ? `/terms/${t.id}` : '/terms', { method: t.id ? 'PUT' : 'POST', body: t }); toast('Saqlandi'); onSaved() } catch (e) { toast(e.message, 'err') } }
  return (
    <Modal title={t.id ? 'Atamani tahrirlash' : 'Yangi atama'} onClose={onClose} small footer={<><button className="btn" onClick={onClose}>Bekor</button><button className="btn primary" onClick={save}>Saqlash</button></>}>
      <div className="form">
        <Field label="Atama"><input className="input" value={t.term} onChange={(e) => setT({ ...t, term: e.target.value })} autoFocus /></Field>
        <Field label="Ta’rif"><textarea className="input" rows={4} value={t.definition} onChange={(e) => setT({ ...t, definition: e.target.value })} /></Field>
        <Field label="Bo‘lim"><input className="input" list="cats" value={t.category} onChange={(e) => setT({ ...t, category: e.target.value })} /><datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist></Field>
        <label className="check"><input type="checkbox" checked={t.active !== false} onChange={(e) => setT({ ...t, active: e.target.checked })} /> Ilovada ko‘rinsin</label>
      </div>
    </Modal>
  )
}
function TermImport({ onClose, onDone }) {
  const { toast } = useUi(); const [text, setText] = useState(''), [res, setRes] = useState(null)
  const run = async () => { try { const r = await api('/terms/import', { method: 'POST', body: { text } }); setRes(r); toast(`${r.added} ta qo‘shildi`); if (!r.errors.length) setTimeout(onDone, 900) } catch (e) { toast(e.message, 'err') } }
  return (
    <Modal title="Atamalarni ommaviy import qilish" onClose={onClose} footer={<><button className="btn" onClick={res ? onDone : onClose}>{res ? 'Yopish' : 'Bekor'}</button><button className="btn primary" disabled={!text.trim()} onClick={run}>Import</button></>}>
      <div className="form">
        <p className="muted" style={{ margin: 0 }}>Har qatorga bitta atama, <b>atama | ta’rif | bo‘lim</b> ko‘rinishida (Excel’dan tab bilan nusxalash ham mumkin). Mavjud atamalar o‘tkazib yuboriladi.</p>
        <textarea className="input mono" style={{ minHeight: 220 }} placeholder={'Tonzillit | Bodomsimon bezlar yallig‘lanishi | Patologiya\nGastroskopiya | Oshqozonni endoskop bilan ko‘rish | Tekshiruv'} value={text} onChange={(e) => setText(e.target.value)} />
        {res && <div className={`msg ${res.errors.length ? 'warn' : ''}`}>Qo‘shildi: <b>{res.added}</b> · Mavjud: <b>{res.skipped}</b>{res.errors.map((e, i) => <div key={i}>⚠️ {e}</div>)}</div>}
      </div>
    </Modal>
  )
}

// ================= TEZKOR SAVOLLAR =================
function Questions() {
  const [q, setQ] = useState(''), [page, setPage] = useState(1), [per, setPer] = useState(25), [edit, setEdit] = useState(null)
  const dq = useDebounced(q)
  const { data, error, loading, reload } = useFetch(() => api('/questions' + qs({ q: dq, page, per })), [dq, page, per])
  const remove = useRemove('/questions', reload)
  return (
    <>
      <Toolbar><input className="input search" placeholder="Savol bo‘yicha qidirish…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} /><button className="btn primary" onClick={() => setEdit({ text: '', a: '', w: ['', '', ''], active: true })}><Plus size={16} /> Yangi savol</button></Toolbar>
      {error ? <ErrorState error={error} retry={reload} /> : loading && !data ? <Spinner /> : data.rows.length === 0 ? <Empty /> : (
        <><div className="tw" style={loading ? { opacity: 0.6 } : undefined}><table><thead><tr><th>Savol</th><th>To‘g‘ri javob</th><th>Noto‘g‘ri variantlar</th><th /><th /></tr></thead>
          <tbody>{data.rows.map((r) => (
            <tr key={r.id} style={r.active ? undefined : { opacity: 0.55 }}><td className="wrapc">{r.text}</td><td><Badge kind="ok">{r.a}</Badge></td><td className="wrapc muted">{r.w.join(' · ')}</td><td>{!r.active && <Badge kind="err">yashirin</Badge>} <Seeded r={r} /></td>
              <td className="row"><button className="icon-btn" onClick={() => setEdit(r)}><Pencil size={16} /></button><button className="icon-btn" onClick={() => remove(r, r.text)}><Trash2 size={16} /></button></td></tr>))}</tbody></table></div>
          <Pager page={data.page} per={data.per} total={data.total} onChange={setPage} onPer={(v) => { setPer(v); setPage(1) }} /></>
      )}
      {edit && <QuestionEditor initial={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload() }} />}
    </>
  )
}
function QuestionEditor({ initial, onClose, onSaved }) {
  const { toast } = useUi(); const [t, setT] = useState(initial)
  const save = async () => { try { await api(t.id ? `/questions/${t.id}` : '/questions', { method: t.id ? 'PUT' : 'POST', body: t }); toast('Saqlandi'); onSaved() } catch (e) { toast(e.message, 'err') } }
  return (
    <Modal title={t.id ? 'Savolni tahrirlash' : 'Yangi savol'} onClose={onClose} small footer={<><button className="btn" onClick={onClose}>Bekor</button><button className="btn primary" onClick={save}>Saqlash</button></>}>
      <div className="form">
        <Field label="Savol"><textarea className="input" rows={3} value={t.text} onChange={(e) => setT({ ...t, text: e.target.value })} autoFocus /></Field>
        <Field label="To‘g‘ri javob"><input className="input right" style={{ borderColor: 'var(--ok)' }} value={t.a} onChange={(e) => setT({ ...t, a: e.target.value })} /></Field>
        {t.w.map((w, i) => <Field key={i} label={`Noto‘g‘ri variant ${i + 1}`}><input className="input" value={w} onChange={(e) => setT({ ...t, w: t.w.map((x, j) => (j === i ? e.target.value : x)) })} /></Field>)}
        <label className="check"><input type="checkbox" checked={t.active !== false} onChange={(e) => setT({ ...t, active: e.target.checked })} /> Ilovada ko‘rinsin</label>
      </div>
    </Modal>
  )
}

// ================= 3D MODELLAR =================
const TEMPLATE = [{ n: 'Asosiy qism', i: 'Bu qism haqida qisqa ma’lumot', c: '#d9534f', p: [0, 0, 0], s: [1, 1, 1], r: [0, 0, 0], g: { t: 'sph', r: 1 } }]
function Models() {
  const [q, setQ] = useState(''), [cat, setCat] = useState(''), [page, setPage] = useState(1), [per, setPer] = useState(25)
  const dq = useDebounced(q)
  const { data, error, loading, reload } = useFetch(() => api('/models' + qs({ q: dq, category: cat, page, per })), [dq, cat, page, per])
  const [edit, setEdit] = useState(null), { toast } = useUi()
  const remove = useRemove('/models', reload)
  const open = async (id) => { try { setEdit(id === 'new' ? { name: '', category: data?.categories[0] || '', emoji: '🫀', popular: false, active: true, description: '', partsText: JSON.stringify(TEMPLATE, null, 2) } : await api(`/models/${id}`).then((m) => ({ ...m, partsText: JSON.stringify(m.parts, null, 2) }))) } catch (e) { toast(e.message, 'err') } }
  return (
    <>
      <Toolbar>
        <input className="input search" placeholder="Model nomi bo‘yicha qidirish…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} />
        <select className="input" value={cat} onChange={(e) => { setCat(e.target.value); setPage(1) }}><option value="">Barcha kategoriyalar</option>{data?.categories.map((c) => <option key={c}>{c}</option>)}</select>
        <button className="btn primary" onClick={() => open('new')}><Plus size={16} /> Yangi model</button>
      </Toolbar>
      {error ? <ErrorState error={error} retry={reload} /> : loading && !data ? <Spinner /> : data.rows.length === 0 ? <Empty text="Model topilmadi" /> : (
        <>
        <div className="tw" style={loading ? { opacity: 0.6 } : undefined}><table><thead><tr><th>Model</th><th>Kategoriya</th><th className="num">Qismlar</th><th /><th /></tr></thead>
          <tbody>{data.rows.map((r) => (
            <tr key={r.id} style={r.active ? undefined : { opacity: 0.55 }}><td><b>{r.emoji} {r.name}</b><div className="muted" style={{ fontSize: 12 }}>{r.slug}</div></td><td>{r.category}</td><td className="num">{num(r.partCount)}</td>
              <td>{r.popular && <Badge kind="warn">mashhur</Badge>} {!r.active && <Badge kind="err">yashirin</Badge>} <Seeded r={r} /></td>
              <td className="row"><button className="icon-btn" onClick={() => open(r.id)}><Pencil size={16} /></button><button className="icon-btn" onClick={() => remove(r, r.name)}><Trash2 size={16} /></button></td></tr>))}</tbody></table></div>
        <Pager page={data.page} per={data.per} total={data.total} onChange={setPage} onPer={(v) => { setPer(v); setPage(1) }} />
        </>
      )}
      {edit && <ModelEditor initial={edit} categories={data?.categories || []} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload() }} />}
    </>
  )
}
function ModelEditor({ initial, categories, onClose, onSaved }) {
  const { toast } = useUi(); const [m, setM] = useState(initial)
  const save = async () => {
    let parts; try { parts = JSON.parse(m.partsText) } catch (e) { return toast(`JSON xatosi: ${e.message}`, 'err') }
    try { const { partsText, ...rest } = m; await api(m.id ? `/models/${m.id}` : '/models', { method: m.id ? 'PUT' : 'POST', body: { ...rest, parts } }); toast('Saqlandi'); onSaved() } catch (e) { toast(e.message, 'err') }
  }
  return (
    <Modal title={m.id ? 'Modelni tahrirlash' : 'Yangi model'} onClose={onClose} wide footer={<><button className="btn" onClick={onClose}>Bekor</button><button className="btn primary" onClick={save}>Saqlash</button></>}>
      <div className="form">
        <div className="form two">
          <Field label="Nomi"><input className="input" value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} /></Field>
          <Field label="Kategoriya"><select className="input" value={m.category} onChange={(e) => setM({ ...m, category: e.target.value })}>{categories.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Emoji"><input className="input" value={m.emoji} onChange={(e) => setM({ ...m, emoji: e.target.value })} /></Field>
          <div className="col gap" style={{ justifyContent: 'center' }}><label className="check"><input type="checkbox" checked={m.popular} onChange={(e) => setM({ ...m, popular: e.target.checked })} /> Mashhur modellarda ko‘rsatilsin</label><label className="check"><input type="checkbox" checked={m.active} onChange={(e) => setM({ ...m, active: e.target.checked })} /> Ilovada ko‘rinsin</label></div>
        </div>
        <Field label="Tavsif"><textarea className="input" rows={2} value={m.description} onChange={(e) => setM({ ...m, description: e.target.value })} /></Field>
        <Field label="Qismlar (JSON)" hint={'Har bir qism: n (nomi), i (izoh), c (rang #RRGGBB), p (joylashuv [x,y,z]), s (masshtab), r (burilish, gradus), g (shakl: {"t":"sph","r":1} | {"t":"cyl","rt":.3,"rb":.3,"h":1} | {"t":"tube","pts":[[x,y,z],…],"rad":.1})'}>
          <textarea className="input mono" spellCheck={false} value={m.partsText} onChange={(e) => setM({ ...m, partsText: e.target.value })} />
        </Field>
      </div>
    </Modal>
  )
}
