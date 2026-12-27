import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import Flower from './Flower'
import Particles from './Particles'
import Butterflies from './Butterflies'

/**
 * Cinematic camera: slow dolly-in during the bloom, then gentle idle drift.
 * User orbit (via OrbitControls in App) takes over when interacting —
 * OrbitControls autoRotate is disabled while dragging, and this rig only
 * nudges the camera when the user is idle.
 */
function CameraRig({ bloomRef }) {
  const { camera } = useThree()
  const introDone = useRef(false)
  useFrame((state) => {
    const t = state.clock.elapsedTime
    const bloom = bloomRef.current
    // intro dolly: from far/low to hero position over first ~8s, synced to bloom
    if (!introDone.current) {
      const k = Math.min(1, t / 8)
      const e = 1 - Math.pow(1 - k, 3)
      const targetPos = new THREE.Vector3(
        Math.sin(t * 0.08) * 0.6,
        1.15 - e * 0.45 + Math.sin(t * 0.3) * 0.08,
        11.5 - e * 2.6,
      )
      // only drive camera until user interacts (OrbitControls sets enabled flag via event in App)
      if (!window.__userInteracted) {
        camera.position.lerp(targetPos, 0.04)
        camera.lookAt(0, 0.4, 0)
      }
      if (k >= 1) introDone.current = true
    }
    void bloom
  })
  return null
}

function MouseLight({ mouseRef }) {
  const light = useRef()
  const target = useRef(new THREE.Vector3())
  useFrame((state) => {
    if (!light.current) return
    const m = mouseRef.current
    if (m) {
      const vec = new THREE.Vector3(m.x, m.y, 0.5).unproject(state.camera)
      const dir = vec.sub(state.camera.position).normalize()
      const dist = -state.camera.position.z / dir.z
      target.current.copy(state.camera.position).addScaledVector(dir, dist)
      // light sits slightly toward camera from cursor point, following smoothly
      const desired = target.current.clone()
      desired.z += 2.5
      light.current.position.lerp(desired, 0.08)
    }
  })
  return <pointLight ref={light} color="#c4b5fd" intensity={10} distance={14} decay={2} />
}

export default function Scene({ bloomRef, glowRef, mouseRef, particleCount }) {
  return (
    <>
      <color attach="background" args={['#07030f']} />
      <fog attach="fog" args={['#0a0418', 9, 22]} />

      {/* base ambient — low, moody */}
      <ambientLight intensity={0.22} color="#8b7bb8" />

      {/* key light: warm moonlight from upper right, casts shadows */}
      <directionalLight
        position={[5, 7, 4]}
        intensity={1.7}
        color="#e9d5ff"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={7}
        shadow-camera-bottom={-6}
        shadow-bias={-0.0004}
      />
      {/* rim / back light: deep violet halo behind flower */}
      <pointLight position={[0, 2.2, -3.5]} intensity={16} distance={16} decay={2} color="#7c3aed" />
      {/* fill from front-left, cool lavender */}
      {/* golden glow from the blooming heart (intensity driven by bloom in Flower) */}
      <pointLight ref={glowRef} position={[0, 1.0, 0.8]} intensity={1} distance={9} decay={2} color="#fbbf24" />
      {/* mouse-following light */}
      <MouseLight mouseRef={mouseRef} />

      <Flower bloomRef={bloomRef} glowRef={glowRef} />

      {/* soft ground shadow catcher */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -4.35, 0]} receiveShadow>
        <planeGeometry args={[30, 30]} />
        <shadowMaterial opacity={0.32} color="#000000" />
      </mesh>
      {/* faint reflective disc under flower for grounding */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -4.34, 0]}>
        <circleGeometry args={[3.2, 48]} />
        <meshBasicMaterial color="#1e1038" transparent opacity={0.55} />
      </mesh>

      <Particles count={particleCount} mouseRef={mouseRef} />
      <Butterflies />

      <CameraRig bloomRef={bloomRef} />
    </>
  )
}
