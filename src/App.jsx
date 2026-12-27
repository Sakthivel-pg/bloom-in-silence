import { Suspense, useEffect, useRef, useState, useCallback } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import Scene from './components/Scene'

const BLOOM_DURATION = 7.5 // seconds for full bloom

function useIsMobile() {
  const [mobile, setMobile] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px), (pointer: coarse)')
    const update = () => setMobile(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])
  return mobile
}

const IconPlay = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36" /><path d="M21 3v6h-6" /></svg>
)
const IconExpand = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3" /><path d="M16 3h3a2 2 0 0 1 2 2v3" /><path d="M8 21H5a2 2 0 0 1-2-2v-3" /><path d="M16 21h3a2 2 0 0 0 2-2v-3" /></svg>
)
const IconShrink = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 3v3a2 2 0 0 1-2 2H3" /><path d="M21 8h-3a2 2 0 0 1-2-2V3" /><path d="M3 16h3a2 2 0 0 1 2 2v3" /><path d="M16 21v-3a2 2 0 0 1 2-2h3" /></svg>
)
const IconZoomIn = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /><path d="M11 8v6M8 11h6" /></svg>
)
const IconZoomOut = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /><path d="M8 11h6" /></svg>
)
const IconRotate = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a9 9 0 1 1-9-9" /><path d="M21 3v6h-6" /></svg>
)

export default function App() {
  const isMobile = useIsMobile()
  const bloomRef = useRef(0)
  const glowRef = useRef(null)
  const mouseRef = useRef({ x: 0, y: 0 })
  const controlsRef = useRef(null)
  const [bloomKey, setBloomKey] = useState(0)
  const [ready, setReady] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [autoRotate, setAutoRotate] = useState(true)
  const containerRef = useRef(null)
  const rafRef = useRef(null)

  // Bloom timeline driver — eased 0→1 over BLOOM_DURATION, restarts on replay
  const startBloom = useCallback(() => {
    const start = performance.now()
    cancelAnimationFrame(rafRef.current)
    const tick = (now) => {
      const elapsed = (now - start) / 1000
      const raw = Math.min(1, elapsed / BLOOM_DURATION)
      // easeInOut for organic pacing: slow open, settle, final unfurl
      const eased = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2
      bloomRef.current = eased
      if (raw < 1) rafRef.current = requestAnimationFrame(tick)
      else bloomRef.current = 1
    }
    rafRef.current = requestAnimationFrame(tick)
  }, [])

  useEffect(() => {
    startBloom()
    return () => cancelAnimationFrame(rafRef.current)
  }, [bloomKey, startBloom])

  // mouse tracking for lighting + CSS atmosphere glow
  useEffect(() => {
    const onMove = (e) => {
      mouseRef.current = {
        x: (e.clientX / window.innerWidth) * 2 - 1,
        y: -(e.clientY / window.innerHeight) * 2 + 1,
      }
      document.documentElement.style.setProperty('--mx', `${(e.clientX / window.innerWidth) * 100}%`)
      document.documentElement.style.setProperty('--my', `${(e.clientY / window.innerHeight) * 100}%`)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  // fullscreen sync
  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {})
    } else {
      containerRef.current?.requestFullscreen?.().catch(() => {})
    }
  }, [])

  const zoomBy = useCallback((factor) => {
    const controls = controlsRef.current
    const camera = controls?.object
    if (!camera || !controls) return
    const offset = camera.position.clone().sub(controls.target)
    const len = offset.length() * factor
    const clamped = Math.min(16, Math.max(3.2, len))
    offset.setLength(clamped)
    camera.position.copy(controls.target).add(offset)
    controls.update()
  }, [])

  const handleReplay = () => {
    bloomRef.current = 0
    window.__userInteracted = false
    setBloomKey((k) => k + 1)
  }

  const dpr = isMobile ? [1, 1.5] : [1, 2]
  const particleCount = isMobile ? 450 : 900

  return (
    <div ref={containerRef} style={{ position: 'fixed', inset: 0, background: '#07030f' }}>
      <Canvas
        shadows
        dpr={dpr}
        camera={{ position: [0, 1.15, 11.5], fov: isMobile ? 55 : 42, near: 0.1, far: 60 }}
        gl={{ antialias: true, powerPreference: 'high-performance', alpha: false }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping
          gl.toneMappingExposure = 0.92
          gl.shadowMap.type = THREE.PCFSoftShadowMap
          setReady(true)
        }}
        style={{ position: 'absolute', inset: 0 }}
      >
        <Suspense fallback={null}>
          <Scene bloomRef={bloomRef} glowRef={glowRef} mouseRef={mouseRef} particleCount={particleCount} />
        </Suspense>
        <OrbitControls
          ref={controlsRef}
          enablePan={false}
          enableDamping
          dampingFactor={0.06}
          rotateSpeed={0.55}
          minDistance={3.2}
          maxDistance={16}
          minPolarAngle={0.35}
          maxPolarAngle={Math.PI * 0.72}
          target={[0, 0.3, 0]}
          autoRotate={autoRotate}
          autoRotateSpeed={0.55}
          onStart={() => { window.__userInteracted = true }}
        />
      </Canvas>

      <div className="atmosphere" />
      <div className="grain" />

      <header className="hero">
        <div className="eyebrow">A living jewel of the night</div>
        <h1>Bloom in Silence</h1>
        <p className="subtitle">Beauty awakens in the darkness.</p>
      </header>

      <div className="controls">
        <div className="bar">
          <button className="btn primary" onClick={handleReplay} aria-label="Replay bloom">
            <IconPlay /> Replay Bloom
          </button>
          <span className="sep" />
          <button className="btn" onClick={() => zoomBy(0.78)} aria-label="Zoom in">
            <IconZoomIn /> Zoom
          </button>
          <button className="btn" onClick={() => zoomBy(1.28)} aria-label="Zoom out">
            <IconZoomOut />
          </button>
          <button
            className={`btn ${autoRotate ? 'active' : ''}`}
            onClick={() => setAutoRotate((v) => !v)}
            aria-label="Toggle slow rotation"
          >
            <IconRotate /> Rotate
          </button>
          <span className="sep" />
          <button className="btn" onClick={toggleFullscreen} aria-label="Toggle fullscreen">
            {isFullscreen ? <IconShrink /> : <IconExpand />}
            {isFullscreen ? 'Exit' : 'Fullscreen'}
          </button>
        </div>
        <p className="hint">Drag to rotate &nbsp;·&nbsp; Scroll or pinch to zoom &nbsp;·&nbsp; Move to stir the light</p>
      </div>

      <div className="credit">Procedural 3D · Three.js</div>

      <div className={`loader ${ready ? 'done' : ''}`} aria-hidden={ready}>
        <div className="ring" />
        <p>awakening…</p>
      </div>
    </div>
  )
}
