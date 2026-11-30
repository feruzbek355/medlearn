import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Bookmark, Eye, EyeOff, Pause, Play, RotateCcw } from 'lucide-react'
import { api } from '../api.js'
import { useApp } from '../AppContext.jsx'
import { pushBack } from '../tg.js'

// Parametrik modelni (server/seed/models.js) three.js yordamida chizadi. Three kodi faqat shu oynada yuklanadi (lazy).
export default function Model3D({ slug, onClose }) {
  const { toast, haptic, resolvedTheme } = useApp()
  const mount = useRef(null)
  const api3d = useRef(null)
  const [model, setModel] = useState(null)
  const [sel, setSel] = useState(null)        // tanlangan qism indeksi
  const [hidden, setHidden] = useState(() => new Set())
  const [spin, setSpin] = useState(true)
  const [marked, setMarked] = useState(false)

  useEffect(() => pushBack(onClose), [onClose])
  useEffect(() => {
    api.model(slug).then(setModel).catch((e) => { toast(e.message); onClose() })
    api.models().then((d) => setMarked(!!d.models.find((m) => m.slug === slug)?.bookmarked)).catch(() => {})
  }, [slug, onClose, toast])

  // three.js sahnasi
  useEffect(() => {
    if (!model || !mount.current) return
    let disposed = false
    let cleanup = () => {}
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

      const group = new THREE.Group()
      const meshes = model.parts.map((p, i) => {
        const g = p.g
        let geo
        if (g.t === 'cyl') geo = new THREE.CylinderGeometry(g.rt, g.rb, g.h, 28)
        else if (g.t === 'tube') geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(g.pts.map((v) => new THREE.Vector3(...v))), 48, g.rad, 14, false)
        else geo = new THREE.SphereGeometry(g.r || 1, 36, 28)
        const mat = new THREE.MeshStandardMaterial({ color: p.c, roughness: 0.55, metalness: 0.05, transparent: true })
        const m = new THREE.Mesh(geo, mat)
        m.position.set(...p.p)
        m.rotation.set(...p.r.map((d) => (d * Math.PI) / 180))
        m.scale.set(...p.s)
        m.userData.i = i
        group.add(m)
        return m
      })
      // markazlash va kamerani moslashtirish
      const box = new THREE.Box3().setFromObject(group)
      const center = box.getCenter(new THREE.Vector3())
      group.position.sub(center)
      scene.add(group)
      const size = box.getSize(new THREE.Vector3())
      const radius = Math.max(size.x, size.y, size.z) * 0.5
      const dist = (radius / Math.sin((camera.fov * Math.PI) / 360)) * 1.05
      const home = new THREE.Vector3(0, radius * 0.15, dist)
      camera.position.copy(home)

      const controls = new OrbitControls(camera, renderer.domElement)
      controls.enableDamping = true
      controls.enablePan = false
      controls.minDistance = dist * 0.4
      controls.maxDistance = dist * 2
      controls.autoRotate = true
      controls.autoRotateSpeed = 1.6

      const resize = () => {
        const w = el.clientWidth, h = el.clientHeight
        renderer.setSize(w, h)
        camera.aspect = w / h
        camera.updateProjectionMatrix()
      }
      const ro = new ResizeObserver(resize); ro.observe(el); resize()

      // Qismni tanlash (bosish, sudralmagan bo'lsa)
      const ray = new THREE.Raycaster(); const ptr = new THREE.Vector2()
      let down = null
      const onDown = (e) => { down = [e.clientX, e.clientY] }
      const onUp = (e) => {
        if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return
        const r = renderer.domElement.getBoundingClientRect()
        ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
        ray.setFromCamera(ptr, camera)
        const hit = ray.intersectObjects(meshes.filter((m) => m.visible), false)[0]
        api3d.current.select(hit ? hit.object.userData.i : null)
      }
      renderer.domElement.addEventListener('pointerdown', onDown)
      renderer.domElement.addEventListener('pointerup', onUp)

      let raf
      const loop = () => { raf = requestAnimationFrame(loop); controls.update(); renderer.render(scene, camera) }
      loop()

      api3d.current = {
        select: (i) => setSel((cur) => (i === cur ? null : i)),
        apply: (selected, hiddenSet) => meshes.forEach((m, i) => {
          m.visible = !hiddenSet.has(i)
          const on = selected === i
          m.material.opacity = selected == null || on ? 1 : 0.28
          m.material.emissive.set(on ? 0x335599 : 0x000000)
        }),
        spin: (v) => { controls.autoRotate = v },
        reset: () => { camera.position.copy(home); controls.target.set(0, 0, 0); controls.update() },
      }
      api3d.current.apply(null, new Set())

      cleanup = () => {
        cancelAnimationFrame(raf); ro.disconnect(); controls.dispose()
        renderer.domElement.removeEventListener('pointerdown', onDown)
        renderer.domElement.removeEventListener('pointerup', onUp)
        meshes.forEach((m) => { m.geometry.dispose(); m.material.dispose() })
        renderer.dispose(); renderer.domElement.remove()
        api3d.current = null
      }
    })().catch(() => toast('3D ko‘rsatish uchun brauzeringiz WebGL ni qo‘llab-quvvatlashi kerak.'))
    return () => { disposed = true; cleanup() }
  }, [model, toast])

  useEffect(() => { api3d.current?.apply(sel, hidden) }, [sel, hidden, model])
  useEffect(() => { api3d.current?.spin(spin) }, [spin, model])

  const part = sel != null ? model?.parts[sel] : null
  const toggleHide = (i) => setHidden((h) => { const n = new Set(h); n.has(i) ? n.delete(i) : n.add(i); return n })
  const mark = async () => {
    haptic()
    try { setMarked((await api.toggleBookmark('model', slug)).bookmarked) } catch (e) { toast(e.message) }
  }

  return (
    <div className={`viewer ${resolvedTheme}`}>
      <header className="viewer-bar">
        <button onClick={onClose} aria-label="Orqaga"><ArrowLeft /></button>
        <div><h2>{model?.name || '…'}</h2><small>{model?.category}</small></div>
        <button onClick={mark} aria-label="Saqlash"><Bookmark fill={marked ? 'currentColor' : 'none'} /></button>
      </header>
      <div className="viewer-canvas" ref={mount}>{!model && <div className="spinner big" />}</div>
      <div className="viewer-tools">
        <button onClick={() => setSpin(!spin)}>{spin ? <Pause size={17} /> : <Play size={17} />} {spin ? 'To‘xtatish' : 'Aylantirish'}</button>
        <button onClick={() => api3d.current?.reset()}><RotateCcw size={17} /> Boshlang‘ich</button>
        {hidden.size > 0 && <button onClick={() => setHidden(new Set())}><Eye size={17} /> Hammasini ko‘rsatish</button>}
      </div>
      <div className="viewer-info">
        {part ? (
          <div className="part-card">
            <div><b>{part.n}</b><p>{part.i}</p></div>
            <button onClick={() => toggleHide(sel)}>{hidden.has(sel) ? <Eye size={18} /> : <EyeOff size={18} />}</button>
          </div>
        ) : <p className="hint">{model?.description} <br /><span>Qismni bosib, tuzilma haqida ma’lumot oling. Sudrab aylantiring, chimchilab yaqinlashtiring.</span></p>}
        <div className="part-chips">
          {model?.parts.length <= 14 && model.parts.map((p, i) => (
            <button key={i} className={`${sel === i ? 'on' : ''} ${hidden.has(i) ? 'off' : ''}`} onClick={() => setSel(sel === i ? null : i)}>{p.n}</button>
          ))}
        </div>
      </div>
    </div>
  )
}
