import { useEffect, useState } from 'react'
import { Bookmark, Check, ChevronRight, Crown, Lock, Minus, Plus, Search, X } from 'lucide-react'
import { useApp } from '../AppContext.jsx'
import { api } from '../api.js'
import { tg, haptic as hapticRaw } from '../tg.js'
import { CaseIcon, Empty, Loading, ProgressRing, Sheet } from './ui.jsx'
import { GlossarySheet } from '../pages/Games.jsx'
import { OTMLAR, TIBBIY_YONALISHLAR } from '../data/otmlar.js'

function useFetch(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: null })
  useEffect(() => {
    let alive = true
    fn().then((data) => alive && setState({ data, error: null })).catch((error) => alive && setState({ data: null, error: error.message }))
    return () => { alive = false }
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps
  return state
}

function Leaderboard({ onClose }) {
  const [type, setType] = useState('total')
  const { data, error } = useFetch(() => api.leaderboard(type), [type])
  const medals = ['🥇', '🥈', '🥉']
  return (
    <Sheet title="Reyting jadvali" onClose={onClose} tall>
      <div className="seg">
        <button className={type === 'total' ? 'on' : ''} onClick={() => setType('total')}>Umumiy ball</button>
        <button className={type === 'games' ? 'on' : ''} onClick={() => setType('games')}>O‘yinlar</button>
        <button className={type === 'duels' ? 'on' : ''} onClick={() => setType('duels')}>Duel</button>
      </div>
      {error ? <Empty icon="⚠️" text={error} /> : !data ? <Loading /> : (
        <>
          <div className="me-rank">Sizning o‘rningiz: <b>#{data.me.rank}</b> • {data.me.score.toLocaleString('ru-RU')} {type === 'duels' ? 'g‘alaba' : 'ball'}</div>
          {data.top.length === 0 ? <Empty text="Hali hech kim ball to‘plamagan" /> : (
            <ol className="lb">
              {data.top.map((r) => (
                <li key={r.rank} className={r.me ? 'me' : ''}>
                  <span className="pos">{medals[r.rank - 1] || r.rank}</span>
                  <span className="nm">{r.name} {r.pro && <Crown size={13} />}</span>
                  <b>{r.score.toLocaleString('ru-RU')}</b>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </Sheet>
  )
}

function Plans({ onClose, reason }) {
  const { user, plans, refreshUser, toast, devAuth } = useApp()
  const [busy, setBusy] = useState(null)
  const fmt = (d) => new Date(d + 'T00:00:00').toLocaleDateString('uz-UZ', { day: 'numeric', month: 'long', year: 'numeric' })

  const buy = async (plan) => {
    setBusy(plan.id)
    try {
      if (!tg?.openInvoice) { toast('To‘lov faqat Telegram ichida ishlaydi.'); return }
      const { link } = await api.invoice(plan.id)
      tg.openInvoice(link, async (status) => {
        if (status === 'paid') {
          // To'lov serverga bot orqali yetib borishi uchun biroz kutamiz
          for (let i = 0; i < 6; i++) { const u = await refreshUser(); if (u.pro) break; await new Promise((r) => setTimeout(r, 1200)) }
          hapticRaw('success'); toast('🎉 Pro faollashtirildi!'); onClose()
        } else if (status === 'failed') toast('To‘lov amalga oshmadi.')
      })
    } catch (e) { toast(e.message) } finally { setBusy(null) }
  }
  const grantDev = async () => { await api.devGrantPro('m1'); await refreshUser(); toast('Test: Pro yoqildi') }

  return (
    <Sheet title="Tariflar" onClose={onClose} tall>
      {reason && <div className="notice"><Lock size={16} /> {reason}</div>}
      <div className={`plan-now ${user.pro ? 'pro' : ''}`}>
        <Crown /> <div><b>{user.pro ? 'Pro tarif faol' : 'Oddiy tarif'}</b><small>{user.pro ? `${fmt(user.pro_until)} gacha` : 'Ba’zi keyslar yopiq'}</small></div>
      </div>
      <ul className="perks">
        {['Barcha klinik keyslar (Pro keyslar ham)', 'Yangi keyslar va modellarga birinchi kirish', 'Reklamasiz foydalanish', 'Reytingda Pro belgisi'].map((t) => <li key={t}><Check size={16} /> {t}</li>)}
      </ul>
      <div className="plan-list">
        {plans.map((p) => (
          <button key={p.id} className="plan-card" disabled={!!busy} onClick={() => buy(p)}>
            <div><b>{p.title}</b><small>{Math.round(p.stars / (p.days / 30))} ⭐ / oy</small></div>
            <span>{busy === p.id ? '…' : `${p.stars} ⭐`}</span>
          </button>
        ))}
      </div>
      <p className="fine">To‘lov Telegram Stars (⭐) orqali amalga oshiriladi. Muddat tugagach avtomatik yechilmaydi.</p>
      {devAuth && <button className="btn-ghost" onClick={grantDev}>🧪 Test: Pro’ni yoqish (faqat dev)</button>}
    </Sheet>
  )
}

function Results({ onClose }) {
  const { user } = useApp()
  const { data, error } = useFetch(() => api.results())
  const names = { terms: 'Atamalar', quick: 'Tezkor o‘yin', tug: 'Arqon tortish' }
  return (
    <Sheet title="Mening natijalarim" onClose={onClose} tall>
      {error ? <Empty icon="⚠️" text={error} /> : !data ? <Loading /> : (
        <>
          <div className="stat-grid">
            <div><b>{data.stats.done}/{data.stats.totalCases}</b><span>Keyslar</span></div>
            <div><b>{data.avgCasePct}%</b><span>O‘rtacha natija</span></div>
            <div><b>{user.points}</b><span>Jami ball</span></div>
            <div><b>{data.stats.gameAnswered ? Math.round((data.stats.gameCorrect / data.stats.gameAnswered) * 100) : 0}%</b><span>O‘yin aniqligi</span></div>
          </div>
          <h4>So‘nggi keyslar</h4>
          {data.recent.length === 0 ? <Empty icon="🩺" text="Hali keys yakunlanmagan" /> : (
            <ul className="rows">{data.recent.map((r, i) => <li key={i}><div><b>{r.title}</b><small>{r.organ}</small></div><span className={r.best_pct >= 67 ? 'good' : ''}>{r.best_pct}%</span></li>)}</ul>
          )}
          <h4>O‘yinlar</h4>
          {data.games.length === 0 ? <Empty icon="🎮" text="Hali o‘yin o‘ynalmagan" /> : (
            <ul className="rows">{data.games.map((g) => <li key={g.game}><div><b>{names[g.game] || g.game}</b><small>{g.n} ta o‘yin • {g.ok}/{g.tot} to‘g‘ri</small></div><span>+{g.pts}</span></li>)}</ul>
          )}
        </>
      )}
    </Sheet>
  )
}

function Saved({ onClose }) {
  const { openCase, openModel, openSheet } = useApp()
  const { data, error } = useFetch(() => api.bookmarks())
  const empty = data && !data.cases.length && !data.terms.length && !data.models.length
  return (
    <Sheet title="Saqlanganlar" onClose={onClose} tall>
      {error ? <Empty icon="⚠️" text={error} /> : !data ? <Loading /> : empty ? <Empty icon="🔖" text="Hali hech narsa saqlanmagan. Keys, atama yoki modelda 🔖 ni bosing." /> : (
        <>
          {data.cases.length > 0 && <><h4>Keyslar</h4><ul className="rows">{data.cases.map((c) => <li key={c.id} className="tap" onClick={() => { onClose(); openCase(c.id) }}><div><b>{c.title}</b><small>{c.organ}</small></div><Bookmark size={16} fill="currentColor" /></li>)}</ul></>}
          {data.models.length > 0 && <><h4>3D modellar</h4><ul className="rows">{data.models.map((m) => <li key={m.slug} className="tap" onClick={() => { onClose(); openModel(m.slug) }}><div><b>{m.emoji} {m.name}</b><small>{m.category}</small></div><Bookmark size={16} fill="currentColor" /></li>)}</ul></>}
          {data.terms.length > 0 && <><h4>Atamalar</h4><ul className="rows">{data.terms.map((t) => <li key={t.id} className="tap" onClick={() => openSheet('glossary')}><div><b>{t.term}</b><small>{t.definition}</small></div><Bookmark size={16} fill="currentColor" /></li>)}</ul></>}
        </>
      )}
    </Sheet>
  )
}

function EditProfile({ onClose }) {
  const { user, refreshUser, toast } = useApp()
  const [f, setF] = useState({ display_name: user.display_name || user.name, course: user.course, university: user.university, faculty: user.faculty, phone: user.phone })
  const [busy, setBusy] = useState(false)
  const [picker, setPicker] = useState(null)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const save = async () => {
    setBusy(true)
    try { await api.updateMe(f); await refreshUser(); toast('Saqlandi ✓'); onClose() } catch (e) { toast(e.message) } finally { setBusy(false) }
  }
  const selectedOtm = OTMLAR.find((otm) => otm.nomi === f.university)
  const facultyOptions = selectedOtm?.fakultetlar?.length ? selectedOtm.fakultetlar : TIBBIY_YONALISHLAR
  if (picker) {
    return (
      <SelectionModal
        title={picker === 'university' ? 'Oliygohni tanlang' : 'Fakultet / yo‘nalishni tanlang'}
        searchPlaceholder={picker === 'university' ? 'OTM nomi yoki hudud...' : 'Yo‘nalishni izlang...'}
        items={picker === 'university'
          ? OTMLAR.map((otm) => ({ title: otm.nomi, subtitle: `${otm.hudud} • ${otm.mulk}`, value: otm.nomi }))
          : facultyOptions.map((name) => ({ title: name, subtitle: selectedOtm?.nomi || 'Tibbiy yo‘nalishlar', value: name }))}
        value={picker === 'university' ? f.university : f.faculty}
        onSelect={(value) => {
          setF((old) => picker === 'university'
            ? { ...old, university: value, faculty: old.university === value ? old.faculty : '' }
            : { ...old, faculty: value })
          setPicker(null)
        }}
        onClose={() => setPicker(null)}
      />
    )
  }
  return (
    <Sheet title="Profilni tahrirlash" onClose={onClose}>
      <div className="form">
        <label><span>Ism familiya</span><input value={f.display_name || ''} onChange={set('display_name')} placeholder="Feruzbek Omonov" maxLength={100} /></label>
        <label><span>Kurs</span><input value={f.course || ''} onChange={set('course')} placeholder="III-kurs, Tibbiyot" maxLength={100} /></label>
        <label>
          <span>Oliygoh</span>
          <button type="button" className={`profile-select ${f.university ? 'selected' : ''}`} onClick={() => setPicker('university')}>
            <b>{f.university || 'Ro‘yxatdan oliygohni tanlang'}</b><ChevronRight />
          </button>
        </label>
        <label>
          <span>Fakultet / Yo‘nalish</span>
          <button type="button" className={`profile-select ${f.faculty ? 'selected' : ''}`} onClick={() => setPicker('faculty')}>
            <b>{f.faculty || 'Fakultet yoki yo‘nalishni tanlang'}</b><ChevronRight />
          </button>
        </label>
        <label><span>Telefon</span><input value={f.phone || ''} onChange={set('phone')} placeholder="+998 90 123 45 67" inputMode="tel" maxLength={20} /></label>
        <button className="btn-primary full" disabled={busy} onClick={save}>{busy ? 'Saqlanmoqda…' : 'Saqlash'}</button>
      </div>
    </Sheet>
  )
}

function SelectionModal({ title, searchPlaceholder, items, value, onSelect, onClose }) {
  const [query, setQuery] = useState('')
  const normalize = (text) => (text || '')
    .normalize('NFKC')
    .toLocaleLowerCase('uz')
    .replace(/[‘’ʼ`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
  const needle = normalize(query)
  const filtered = items.filter((item) => normalize(`${item.title} ${item.subtitle}`).includes(needle))
  return (
    <div className="selection-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="selection-modal" role="dialog" aria-label={title}>
        <div className="selection-modal-head">
          <h2>{title}</h2>
          <button type="button" onClick={onClose} aria-label="Yopish"><X size={20} /></button>
        </div>
        <div className="selection-search"><Search size={18} /><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder={searchPlaceholder} /></div>
        <div className="selection-list">
          {filtered.map((item) => (
            <button type="button" key={item.value} className={value === item.value ? 'active' : ''} onClick={() => onSelect(item.value)}>
              <span><b>{item.title}</b><small>{item.subtitle}</small></span>
              {value === item.value ? <Check size={19} /> : <ChevronRight size={19} />}
            </button>
          ))}
          {filtered.length === 0 && <div className="selection-empty">Mos natija topilmadi</div>}
        </div>
      </div>
    </div>
  )
}

function Achievements({ onClose }) {
  const { data, error } = useFetch(() => api.achievements())
  return (
    <Sheet title="Yutuqlarim" onClose={onClose} tall>
      {error ? <Empty icon="⚠️" text={error} /> : !data ? <Loading /> : (
        <>
          <div className="ach-summary">
            <b>{data.achievements.filter((a) => a.unlocked).length}</b>
            <span>40 ta yutuqdan ochilgan</span>
          </div>
          {(data.categories || []).map((category) => {
            const items = data.achievements.filter((a) => a.category === category.id)
            return (
              <section className="ach-category" key={category.id}>
                <h4>{category.name}</h4>
                <div className="ach-grid">
                  {items.map((a) => (
                    <div key={a.id} className={`ach tier-${a.tier} ${a.unlocked ? 'on' : ''}`}>
                      <span>{a.unlocked ? a.icon : '🔒'}</span>
                      <b>{a.title}</b>
                      <small>{a.description}</small>
                      <div className="ach-tier">{a.tier}</div>
                      <div className="bar"><i style={{ width: `${(a.value / a.target) * 100}%` }} /></div>
                      <em>{a.value} / {a.target}</em>
                    </div>
                  ))}
                </div>
              </section>
            )
          })}
        </>
      )}
    </Sheet>
  )
}

function StudyPlan({ onClose }) {
  const { user, saveSettings, openCase, casesData } = useApp()
  const goal = user.settings.daily_goal
  const today = user.stats.todayDone
  const next = casesData?.recommended
  return (
    <Sheet title="Mening o‘quv rejam" onClose={onClose}>
      <div className="plan-ring"><ProgressRing value={Math.min(100, Math.round((today / goal) * 100))} /><div><b>Bugun: {Math.min(today, goal)} / {goal} keys</b><small>{today >= goal ? '🎉 Kunlik maqsad bajarildi!' : 'Maqsadga yetishga oz qoldi'}</small></div></div>
      <h4>Kunlik maqsad</h4>
      <div className="stepper">
        <button disabled={goal <= 1} onClick={() => saveSettings({ daily_goal: goal - 1 })}><Minus /></button>
        <b>{goal} ta keys / kun</b>
        <button disabled={goal >= 10} onClick={() => saveSettings({ daily_goal: goal + 1 })}><Plus /></button>
      </div>
      <div className="plan-meta"><span>🔥 Ketma-ket: <b>{user.streak} kun</b></span><span>📚 Umumiy: <b>{user.stats.done}/{user.stats.totalCases}</b></span></div>
      {next && (
        <button className="next-case" onClick={() => { onClose(); openCase(next.id) }}>
          <span className={`case-icon ${next.color}`}><CaseIcon type={next.icon} /></span>
          <div><small>Navbatdagi keys</small><b>{next.title}</b></div>
        </button>
      )}
    </Sheet>
  )
}

const INFO = {
  about: ['Ilova haqida', 'MedLearn — tibbiyot talabalari uchun klinik fikrlash platformasi: klinik keyslar, bilim o‘yinlari, reyting va interaktiv 3D anatomiya.\n\nVersiya 1.0.0\n\nDiqqat: ilovadagi materiallar o‘quv maqsadida tayyorlangan va haqiqiy bemorlarni davolashda qo‘llanma bo‘la olmaydi.'],
  security: ['Xavfsizlik', 'Siz Telegram orqali kirasiz — alohida parol saqlanmaydi. Har bir so‘rov Telegram imzosi bilan serverda tekshiriladi, shuning uchun boshqa kishi sizning nomingizdan kira olmaydi.\n\nSessiyalarni boshqarish uchun Telegram sozlamalaridagi “Qurilmalar” bo‘limidan foydalaning.'],
  help: ['Yordam', 'Savollar bo‘lsa, “Taklif va fikr-mulohaza” orqali yozing — biz albatta ko‘rib chiqamiz.'],
  terms: ['Foydalanish shartlari', 'Ilovadan foydalanib, siz materiallarni faqat shaxsiy o‘quv maqsadida ishlatishga rozilik bildirasiz. Kontentni ruxsatsiz nusxalash va tarqatish taqiqlanadi. Ballar va reyting faqat ilova ichidagi o‘yin elementi bo‘lib, pulga almashtirilmaydi.\n\n(Bu matn namunaviy — ishga tushirishdan oldin o‘z shartlaringizni kiriting.)'],
  privacy: ['Maxfiylik siyosati', 'Biz Telegram profilingizdan faqat ID, ism va foydalanuvchi nomini olamiz. Qo‘shimcha ma’lumotlar (kurs, oliygoh, telefon) ixtiyoriy va faqat siz kiritsangiz saqlanadi. Reytingda ismingiz va familiyangizning bosh harfi ko‘rinadi. Hisobni o‘chirsangiz, barcha ma’lumotlaringiz serverdan butunlay o‘chiriladi.\n\n(Bu matn namunaviy — ishga tushirishdan oldin yurist bilan kelishing.)'],
}
function Info({ onClose, topic }) {
  const [title, body] = INFO[topic] || INFO.about
  return <Sheet title={title} onClose={onClose}><p className="prose">{body}</p></Sheet>
}

function Feedback({ onClose }) {
  const { toast } = useApp()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const send = async () => {
    setBusy(true)
    try { await api.feedback(text); toast('Rahmat! Fikringiz yuborildi 💙'); onClose() } catch (e) { toast(e.message) } finally { setBusy(false) }
  }
  return (
    <Sheet title="Taklif va fikr-mulohaza" onClose={onClose}>
      <div className="form">
        <textarea rows={6} maxLength={2000} placeholder="Nimani yaxshilashimiz mumkin?" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn-primary full" disabled={busy || text.trim().length < 3} onClick={send}>{busy ? 'Yuborilmoqda…' : 'Yuborish'}</button>
      </div>
    </Sheet>
  )
}

function DeleteAccount({ onClose }) {
  const { toast, setSettingsOpen } = useApp()
  const [busy, setBusy] = useState(false)
  const del = async () => {
    setBusy(true)
    try {
      await api.deleteMe()
      toast('Hisob o‘chirildi')
      setTimeout(() => (tg?.close ? tg.close() : window.location.reload()), 900)
    } catch (e) { toast(e.message); setBusy(false) }
  }
  return (
    <Sheet title="Hisobni o‘chirish" onClose={() => { onClose(); setSettingsOpen(true) }}>
      <p className="prose">Barcha ballaringiz, keys natijalaringiz va saqlanganlaringiz <b>butunlay o‘chiriladi</b>. Bu amalni ortga qaytarib bo‘lmaydi.</p>
      <div className="btn-row"><button className="btn-ghost" onClick={onClose}>Bekor qilish</button><button className="btn-danger" disabled={busy} onClick={del}>{busy ? '…' : 'Ha, o‘chirish'}</button></div>
    </Sheet>
  )
}

export default function SheetHost() {
  const { sheet, closeSheet } = useApp()
  if (!sheet) return null
  const p = { onClose: closeSheet, ...sheet.props }
  switch (sheet.type) {
    case 'leaderboard': return <Leaderboard {...p} />
    case 'plans': return <Plans {...p} />
    case 'results': return <Results {...p} />
    case 'saved': return <Saved {...p} />
    case 'edit': return <EditProfile {...p} />
    case 'achievements': return <Achievements {...p} />
    case 'plan': return <StudyPlan {...p} />
    case 'info': return <Info {...p} />
    case 'feedback': return <Feedback {...p} />
    case 'delete': return <DeleteAccount {...p} />
    case 'glossary': return <GlossarySheet {...p} />
    default: return null
  }
}
