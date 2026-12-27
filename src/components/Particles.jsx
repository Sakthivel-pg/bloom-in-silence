import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mulberry32 } from './geometry'

function makeSpriteTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(167,139,250,0)') {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  grad.addColorStop(0, inner)
  grad.addColorStop(0.35, inner.replace('1)', '0.55)'))
  grad.addColorStop(1, outer)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(canvas)
  return tex
}

/**
 * Magical dust: ~900 points drifting upward, twinkling, and gently
 * repelled by a cursor-projected point on the z=0 plane.
 */
export default function Particles({ count = 900, mouseRef }) {
  const pointsRef = useRef()
  const data = useMemo(() => {
    const rand = mulberry32(777)
    const positions = new Float32Array(count * 3)
    const speeds = new Float32Array(count)
    const phases = new Float32Array(count)
    const sizes = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rand() - 0.5) * 16
      positions[i * 3 + 1] = (rand() - 0.5) * 11
      positions[i * 3 + 2] = (rand() - 0.5) * 10 - 1
      speeds[i] = 0.08 + rand() * 0.35
      phases[i] = rand() * Math.PI * 2
      sizes[i] = 0.5 + rand() * 1.1
    }
    return { positions, speeds, phases, sizes }
  }, [count])

  const texture = useMemo(() => makeSpriteTexture(), [])
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(data.positions.slice(), 3))
    return geo
  }, [data])

  const material = useMemo(
    () =>
      new THREE.PointsMaterial({
        size: 0.09,
        map: texture,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        color: new THREE.Color('#c4b5fd'),
        sizeAttenuation: true,
      }),
    [texture],
  )

  const cursorWorld = useMemo(() => new THREE.Vector3(999, 999, 0), [])

  useFrame((state, delta) => {
    const pts = pointsRef.current
    if (!pts) return
    const t = state.clock.elapsedTime
    const pos = pts.geometry.attributes.position
    const arr = pos.array

    // project pointer to z=0 plane in world space
    const m = mouseRef?.current
    if (m) {
      const vec = new THREE.Vector3(m.x, m.y, 0.5).unproject(state.camera)
      const dir = vec.sub(state.camera.position).normalize()
      const dist = -state.camera.position.z / dir.z
      cursorWorld.copy(state.camera.position).addScaledVector(dir, dist)
    }

    const dt = Math.min(delta, 0.05)
    for (let i = 0; i < count; i++) {
      const ix = i * 3
      let x = arr[ix]
      let y = arr[ix + 1]
      let z = arr[ix + 2]
      const speed = data.speeds[i]
      const phase = data.phases[i]

      y += speed * dt
      x += Math.sin(t * 0.4 + phase) * 0.12 * dt
      z += Math.cos(t * 0.3 + phase) * 0.08 * dt

      // gentle cursor repulsion
      if (m) {
        const dx = x - cursorWorld.x
        const dy = y - cursorWorld.y
        const dz = z - cursorWorld.z
        const d2 = dx * dx + dy * dy + dz * dz
        const radius = 2.2
        if (d2 < radius * radius && d2 > 0.0001) {
          const d = Math.sqrt(d2)
          const force = (1 - d / radius) * 1.4 * dt
          x += (dx / d) * force
          y += (dy / d) * force
          z += (dz / d) * force * 0.5
        }
      }

      if (y > 6) y = -5.5
      if (x > 8.5) x = -8.5
      if (x < -8.5) x = 8.5

      arr[ix] = x
      arr[ix + 1] = y
      arr[ix + 2] = z
    }
    pos.needsUpdate = true

    // twinkle via opacity breathing
    material.opacity = 0.65 + Math.sin(t * 0.8) * 0.15
  })

  return <points ref={pointsRef} geometry={geometry} material={material} frustumCulled={false} />
}
