import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Box, ChevronDown, Flame, HeartPulse, Palette, Play, Search } from 'lucide-react'
import { useApp } from '../AppContext.jsx'
import { api } from '../api.js'
import { ErrorBox, Loading } from '../components/ui.jsx'
import { HeartArt } from '../components/art.jsx'

function CategoryIcon({ type }) {
  const files = {
    osteology: 'osteologiya', myology: 'miyalogiya', cardiovascular: 'yurak-qon',
    respiratory: 'nafas', urinary: 'ayirish', digestive: 'ovqat-hazm',
    endocrine: 'endokrin', reproductive: 'reproduktiv', nervous: 'nerv',
  }
  return <span className="category-svg" style={{ '--category-icon': `url('/category-icons/${files[type] || 'nerv'}.svg')` }} aria-hidden="true" />
}

export default function ModelsPage() {
  const { openModel, haptic } = useApp()
  const [data, setData] = useState(null)
  const [err, setErr] = useState(null)
  const [category, setCategory] = useState('Osteologiya')
  const [categoryOpen, setCategoryOpen] = useState(false)
  const [q, setQ] = useState('')
  const [all, setAll] = useState(false)

  const load = () => { setErr(null); api.models().then(setData).catch((e) => setErr(e.message)) }
  useEffect(() => {
    load()
    api.viewModelCategory('Osteologiya').catch(() => {})
  }, [])

  const inCat = useMemo(() => data?.models.filter((m) => m.category === category) || [], [data, category])
  const [featuredSlug, setFeaturedSlug] = useState(null)
  const featured = inCat.find((m) => m.slug === featuredSlug) || inCat[0]
  const found = useMemo(() => {
    const s = q.trim().toLowerCase()
    return s ? data?.models.filter((m) => `${m.name} ${m.category} ${m.description}`.toLowerCase().includes(s)) || [] : null
  }, [q, data])

  if (err) return <main className="page"><ErrorBox text={err} retry={load} /></main>
  if (!data) return <main className="page"><Loading /></main>

  const grid = found || (all ? data.models : data.models.filter((m) => m.popular))
  const open = (slug) => { haptic(); openModel(slug) }
  const selectCategory = (selected) => {
    setCategory(selected.name)
    setFeaturedSlug(null)
    setQ('')
    setCategoryOpen(false)
    haptic()
    api.viewModelCategory(selected.name).catch(() => {})
  }

  return (
    <main className="page models-page">
      <section className="page-heading models-heading">
        <div className="heading-icon"><Box size={29} /></div>
        <div><h1>3D model</h1><p>Inson anatomiyasini interaktiv 3D modellar orqali o‘rganing</p></div>
        <label className="search"><Search /><input placeholder="Organ, tizim yoki tuzilmani qidiring..." value={q} onChange={(e) => setQ(e.target.value)} /></label>
      </section>
      <section className="model-layout">
        <aside className={`category-picker${categoryOpen ? ' expanded' : ''}`}>
          <h3><Palette size={18} /> Kategoriyalar</h3>
          {data.categories.slice(0, 3).map((c) => {
            const Icon = () => <CategoryIcon type={c.icon} />
            const label = c.name === 'Yurak-qon tomirlar sistemasi' ? 'Yurak-qon' : c.name
            return (
              <button key={c.name} type="button" title={c.name} aria-pressed={category === c.name} className={`category-shortcut ${category === c.name ? 'active' : ''}`} onClick={() => selectCategory(c)}>
                <Icon /><span className="category-name">{label}</span>
              </button>
            )
          })}
          <button
            type="button"
            className={`category-toggle ${categoryOpen ? 'active' : ''}`}
            aria-label={categoryOpen ? 'Kategoriyalarni yopish' : 'Barcha kategoriyalarni ochish'}
            aria-expanded={categoryOpen}
            aria-controls="model-category-options"
            onClick={() => { setCategoryOpen((value) => !value); haptic() }}
          >
            <ChevronDown size={19} />
          </button>
          {categoryOpen && (
            <div className="category-options" id="model-category-options" role="listbox" aria-label="Barcha kategoriyalar">
              {data.categories.map((c) => {
                const Icon = () => <CategoryIcon type={c.icon} />
                return (
                  <button key={c.name} type="button" role="option" aria-selected={category === c.name} className={`category-option ${category === c.name ? 'active' : ''}`} onClick={() => selectCategory(c)}>
                    <Icon /><span className="category-name">{c.name}</span><small>{c.count}</small>
                  </button>
                )
              })}
            </div>
          )}
        </aside>
        <div className="model-main">
          {featured ? (
            <section className="organ-view">
              <div>
                <span className="organ-badge"><HeartPulse /> {category}</span>
                <h2>{featured.name}</h2>
                <p>{featured.description}</p>
                <button onClick={() => open(featured.slug)}><Play fill="currentColor" /> 3D modelni ochish</button>
              </div>
              <div className="heart-visual">{featured.slug === 'yurak' ? <HeartArt className="model-art" /> : <span className="emoji-big">{featured.emoji}</span>}<span className="deg">360°</span></div>
            </section>
          ) : <section className="organ-view"><div><h2>Tez orada</h2><p>Bu bo‘limda modellar qo‘shilmoqda.</p></div></section>}
          {inCat.length > 1 && (
            <div className="chip-row">{inCat.map((m) => <button key={m.slug} className={m.slug === featured?.slug ? 'on' : ''} onClick={() => setFeaturedSlug(m.slug)}>{m.emoji} {m.name}</button>)}</div>
          )}
          <h3 className="popular">
            <Flame fill="#ff7a1a" /> {found ? `Qidiruv natijalari (${found.length})` : all ? 'Barcha modellar' : 'Mashhur modellar'}
            {!found && <button onClick={() => setAll(!all)}>{all ? 'Mashhurlari' : 'Barchasi'} <ArrowRight /></button>}
          </h3>
          {grid.length === 0 ? <p className="muted-p">Hech narsa topilmadi.</p> : (
            <div className="popular-grid">{grid.map((m) => <button key={m.slug} onClick={() => open(m.slug)}><span>{m.emoji}</span><b>{m.name}</b></button>)}</div>
          )}
          {featured && (
            <button className="model-promo" onClick={() => open(featured.slug)}>
              <span className="mp-ico"><Box /></span>
              <div><b>Interaktiv 3D o‘rganish</b><small>Organlarni 360° ko‘ring, qismlarni bosib tuzilmalarni o‘rganing</small></div>
              <span className="mp-play"><Play fill="currentColor" /></span>
            </button>
          )}
        </div>
      </section>
    </main>
  )
}
