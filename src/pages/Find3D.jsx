import { useEffect, useRef, useState } from 'react'
import { ArrowRight, X } from 'lucide-react'
import { api } from '../api.js'
import { useApp } from '../AppContext.jsx'
import { pushBack } from '../tg.js'

// ---- 3D sahna: modelni chizadi, bosilgan qismni qaytaradi, qismlarni rangga bo'yaydi ----
function PartScene({ onPick, onReady }) {
  const mount = useRef(null)
  const pickRef = useRef(onPick)
  pickRef.current = onPick
  const readyRef = useRef(onReady)

  useEffect(() => {
    let disposed = false, cleanup = () => {}
    ;(async () => {
      const THREE = await import('three')
      const { OrbitControls } = await import('three/examples/jsm/controls/OrbitControls.js')
      if (disposed || !mount.current) return
      const el = mount.current
      const scene = new THREE.Scene()
      const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100)
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
      el.appendChild(renderer.domElement)
      scene.add(new THREE.HemisphereLight(0xffffff, 0x445577, 1.0))
      const d1 = new THREE.DirectionalLight(0xffffff, 1.6); d1.position.set(3, 5, 6); scene.add(d1)
      const d2 = new THREE.DirectionalLight(0x88aaff, 0.6); d2.position.set(-4, -2, -5); scene.add(d2)
      const controls = new OrbitControls(camera, renderer.domElement)
      controls.enableDamping = true; controls.enablePan = false

      let group = null, meshes = [], home = null, enabled = false, timers = []
      const resize = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix() }
      const ro = new ResizeObserver(resize); ro.observe(el); resize()

      const dispose = () => {
        if (!group) return
        scene.remove(group); meshes.forEach((m) => { m.geometry.dispose(); m.material.dispose() }); group = null; meshes = []
      }
      const paint = (map) => meshes.forEach((m, i) => {
        const k = map ? map[i] : null
        m.material.opacity = !map || k ? 1 : 0.2
        m.material.emissive.set(k === 'right' ? 0x1f9d63 : k === 'wrong' ? 0xd63a4a : 0x000000)
      })

      // Qismni bosish (sudralmagan bo'lsa)
      const ray = new THREE.Raycaster(), ptr = new THREE.Vector2()
      let down = null
      const onDown = (e) => { down = [e.clientX, e.clientY] }
      const onUp = (e) => {
        if (!down || !enabled || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return
        const r = renderer.domElement.getBoundingClientRect()
        ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
        ray.setFromCamera(ptr, camera)
        const hit = ray.intersectObjects(meshes, false)[0]
        if (hit) pickRef.current(hit.object.userData.i)
      }
      renderer.domElement.addEventListener('pointerdown', onDown)
      renderer.domElement.addEventListener('pointerup', onUp)

      let raf
      const loop = () => { raf = requestAnimationFrame(loop); controls.update(); renderer.render(scene, camera) }
      loop()

      readyRef.current({
        load(parts) {
          timers.forEach(clearTimeout); timers = []
          dispose()
          group = new THREE.Group()
          meshes = parts.map((p, i) => {
            const g = p.g
            const geo = g.t === 'cyl' ? new THREE.CylinderGeometry(g.rt, g.rb, g.h, 28)
              : g.t === 'tube' ? new THREE.TubeGeometry(new THREE.CatmullRomCurve3(g.pts.map((v) => new THREE.Vector3(...v))), 48, g.rad, 14, false)
              : new THREE.SphereGeometry(g.r || 1, 36, 28)
            const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: p.c, roughness: 0.55, metalness: 0.05, transparent: true }))
            m.position.set(...p.p); m.rotation.set(...p.r.map((d) => (d * Math.PI) / 180)); m.scale.set(...p.s); m.userData.i = i
            group.add(m)
            return m
          })
          const box = new THREE.Box3().setFromObject(group)
          group.position.sub(box.getCenter(new THREE.Vector3()))
          scene.add(group)
          const size = box.getSize(new THREE.Vector3()), radius = Math.max(size.x, size.y, size.z) * 0.5
          const dist = (radius / Math.sin((camera.fov * Math.PI) / 360)) * 1.1
          home = new THREE.Vector3(0, radius * 0.15, dist)
          camera.position.copy(home); controls.target.set(0, 0, 0)
          controls.minDistance = dist * 0.45; controls.maxDistance = dist * 2; controls.update()
          paint(null)
        },
        paint,
        flash(i, kind, ms) { paint({ [i]: kind }); timers.push(setTimeout(() => paint(null), ms)) },
        setEnabled(v) { enabled = v },
      })

      cleanup = () => {
        timers.forEach(clearTimeout); cancelAnimationFrame(raf); ro.disconnect(); controls.dispose()
        renderer.domElement.removeEventListener('pointerdown', onDown); renderer.domElement.removeEventListener('pointerup', onUp)
        dispose(); renderer.dispose(); renderer.domElement.remove()
      }
    })().catch(() => {})
    return () => { disposed = true; cleanup() }
  }, [])

  return <div className="f3d-canvas" ref={mount} />
}

// ---- O'yin ----
export default function Find3DRunner({ onClose }) {
  const { refreshUser, haptic, toast } = useApp()
  const [s, setS] = useState(null)                  // sessiya
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState('start')       // start | loading | ask | reveal | end
  const [left, setLeft] = useState(0)
  const [tries, setTries] = useState(2)
  const [res, setRes] = useState(null)              // raund natijasi
  const [msg, setMsg] = useState('')
  const [score, setScore] = useState(0)
  const [sum, setSum] = useState(null)
  const [sceneReady, setSceneReady] = useState(false)
  const scene = useRef(null), cache = useRef({}), busy = useRef(false), sidRef = useRef(null)

  const begin = async () => {
    setPhase('start'); setRes(null); setMsg(''); setScore(0); setSum(null); setIdx(0); cache.current = {}
    try {
      const d = await api.startGame('find3d')
      sidRef.current = d.sessionId; setS(d); setTries(d.attempts); setPhase('loading')
    } catch (e) { toast(e.message); onClose() }
  }
  useEffect(() => { begin() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const exit = () => { if (sidRef.current && phase !== 'end') api.finishGame(sidRef.current).catch(() => {}); onClose(); refreshUser().catch(() => {}) }
  useEffect(() => pushBack(exit)) // eslint-disable-line react-hooks/exhaustive-deps

  const fetchModel = async (slug) => {
    if (!cache.current[slug]) cache.current[slug] = api.gameModel(sidRef.current, slug).then((m) => m.parts)
    return cache.current[slug]
  }

  // Raund boshlanishi: modelni yuklab, sahnaga qo'yish
  useEffect(() => {
    if (phase !== 'loading' || !s || !sceneReady) return
    let alive = true
    ;(async () => {
      try {
        const parts = await fetchModel(s.questions[idx].slug)
        if (!alive) return
        scene.current.load(parts); scene.current.setEnabled(true)
        setLeft(s.secs); setTries(s.attempts); setMsg(''); setRes(null); setPhase('ask')
        const nxt = s.questions[idx + 1]; if (nxt) fetchModel(nxt.slug).catch(() => {})   // keyingisini oldindan yuklash
      } catch (e) { toast(e.message); onClose() }
    })()
    return () => { alive = false }
  }, [phase, s, idx, sceneReady]) // eslint-disable-line react-hooks/exhaustive-deps

  const endRound = (r, picked) => {
    scene.current.setEnabled(false)
    const map = { [r.correctPart]: 'right' }
    if (!r.correct && picked != null) map[picked] = 'wrong'
    scene.current.paint(map)
    haptic(r.correct ? 'success' : 'error')
    setScore((x) => x + r.points); setRes(r); setPhase('reveal')
  }

  const pick = async (i) => {
    if (phase !== 'ask' || busy.current) return
    busy.current = true
    try {
      const r = await api.tapPart(sidRef.current, idx, i)
      if (!r.over) {
        haptic('error'); setTries(r.attemptsLeft)
        setMsg(`❌ ${r.tapped ? `«${r.tapped}»` : 'Bu'} emas. Yana ${r.attemptsLeft} urinish bor`)
        scene.current.flash(i, 'wrong', 700)
      } else endRound(r, i)
    } catch (e) { toast(e.message) } finally { busy.current = false }
  }

  // Taymer
  useEffect(() => {
    if (phase !== 'ask') return
    if (left <= 0) {
      if (busy.current) return
      busy.current = true
      api.tapPart(sidRef.current, idx, -1).then((r) => endRound(r, null)).catch((e) => toast(e.message)).finally(() => { busy.current = false })
      return
    }
    const t = setTimeout(() => setLeft((x) => x - 1), 1000)
    return () => clearTimeout(t)
  }, [phase, left]) // eslint-disable-line react-hooks/exhaustive-deps

  const next = async () => {
    if (idx + 1 >= s.total) {
      try { setSum(await api.finishGame(sidRef.current)) } catch (e) { toast(e.message) }
      setPhase('end'); refreshUser().catch(() => {})
      return
    }
    setIdx(idx + 1); setPhase('loading')
  }

  const q = s?.questions[idx]
  return (
    <div className="f3d">
      <header className="f3d-head">
        <button onClick={exit} aria-label="Yopish"><X size={24} /></button>
        <h2>3D’da toping</h2>
        {s && phase !== 'end' && <span className="f3d-round">{idx + 1}/{s.total}</span>}
        <b className="f3d-score">🪙 {score}</b>
      </header>

      {s && phase !== 'end' && q && (
        <>
          <div className="f3d-prompt"><small>{q.modelName} modelida toping:</small><strong>{q.name}</strong></div>
          <div className="f3d-bar">
            <div className={`timer ${left <= 5 ? 'low' : ''}`}><i style={{ width: `${phase === 'ask' ? (left / s.secs) * 100 : phase === 'reveal' ? 0 : 100}%` }} /><b>{phase === 'ask' ? `${left}s` : ''}</b></div>
            <span className="f3d-tries" aria-label="Urinishlar">{Array.from({ length: s.attempts }, (_, k) => <i key={k} className={k < tries ? 'on' : ''} />)}</span>
          </div>
        </>
      )}

      <div className="f3d-stage" hidden={phase === 'end'}>
        <PartScene onPick={pick} onReady={(api3d) => { scene.current = api3d; setSceneReady(true) }} />
        {(phase === 'loading' || phase === 'start') && <div className="f3d-loading"><div className="spinner big" /></div>}
      </div>

      {phase === 'ask' && <p className="f3d-hint">{msg || 'Modelni aylantiring (sudrang) va kerakli qismni bosing'}</p>}
      {phase === 'reveal' && res && (
        <div className={`feedback f3d-fb ${res.correct ? 'ok' : 'no'}`}>
          <b>{res.correct ? `✅ To‘g‘ri! +${res.points}` : res.timedOut ? '⏰ Vaqt tugadi' : '❌ Topolmadingiz'}</b>
          <p><strong>{res.name}</strong>{res.info ? ` — ${res.info}` : ''}</p>
          <button className="btn-primary" onClick={next}>{idx + 1 >= s.total ? 'Natijani ko‘rish' : 'Keyingi raund'} <ArrowRight size={17} /></button>
        </div>
      )}

      {phase === 'end' && (
        <div className="result-box f3d-end">
          <div className="result-emoji">{sum && sum.correct >= 7 ? '🏆' : sum && sum.correct >= 4 ? '👏' : '💪'}</div>
          <h3>O‘yin tugadi</h3>
          <p className="big-num">{sum?.correct ?? 0} / {sum?.total ?? 8} <span>topildi</span></p>
          <p>Jami <b>+{sum?.points ?? 0}</b> ball 🪙{sum?.bonus ? ` (shundan ${sum.bonus} bonus — xatosiz!)` : ''}</p>
          <div className="btn-row">
            <button className="btn-ghost" onClick={begin}>Yana o‘ynash</button>
            <button className="btn-primary" onClick={exit}>Yopish</button>
          </div>
        </div>
      )}
    </div>
  )
}
