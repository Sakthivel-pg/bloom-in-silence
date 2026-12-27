import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { createPetalGeometry, createLeafGeometry, createStemGeometry, createSepalGeometry, mulberry32 } from './geometry'

const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3)
const clamp01 = (t) => Math.min(1, Math.max(0, t))

/**
 * One petal. The closed-bud state is achieved by morphing vertex positions:
 * each vertex is wrapped around the flower's vertical axis (tight cylinder
 * hugging the centre) when bloomLocal = 0, and released to its natural
 * open shape as bloomLocal → 1. This gives true deformation, not rotation.
 */
function Petal({ geometry, material, azimuth, tilt, radius, delay, duration, bloomRef, swayPhase, scale = 1 }) {
  const meshRef = useRef()
  const basePositions = useMemo(() => geometry.attributes.position.array.slice(), [geometry])
  const tmp = useMemo(() => new THREE.Vector3(), [])

  useFrame((state) => {
    const mesh = meshRef.current
    if (!mesh) return
    const t = state.clock.elapsedTime
    const bloom = bloomRef.current
    const local = clamp01((bloom - delay) / duration)
    const e = easeOutCubic(local)

    // gentle breeze sway, growing slightly as the petal opens
    const sway = Math.sin(t * 0.9 + swayPhase) * 0.03 * (0.4 + e) + Math.sin(t * 1.7 + swayPhase * 2) * 0.012

    // Bud morph: curl vertices around Y axis (radius shrinks with height -> pointed bud)
    const pos = geometry.attributes.position
    const arr = pos.array
    const budRadiusBase = radius * 0.16
    for (let i = 0; i < arr.length; i += 3) {
      const bx = basePositions[i]
      const by = basePositions[i + 1]
      const bz = basePositions[i + 2]
      // closed bud target (in petal-local space: petal points +Y, wraps around Y)
      const vFrac = THREE.MathUtils.clamp(by / (2.2 * scale), 0, 1)
      const budR = budRadiusBase * (0.35 + Math.sin(Math.min(1, vFrac * 1.15) * Math.PI) * 0.75) * (1 - vFrac * 0.55)
      // map across-width to an arc around the axis
      const arc = bx * 2.6
      const budX = Math.sin(arc) * budR
      const budZ = (1 - Math.cos(arc)) * budR * 0.6 + budR * 0.35
      const budY = by * (0.62 + vFrac * 0.18) // bud is shorter / compressed

      arr[i] = THREE.MathUtils.lerp(budX, bx, e)
      arr[i + 1] = THREE.MathUtils.lerp(budY, by, e)
      arr[i + 2] = THREE.MathUtils.lerp(budZ, bz, e)
    }
    pos.needsUpdate = true
    geometry.computeVertexNormals()

    // orient: azimuth around flower centre, tilt from vertical (bud) to open
    const openTilt = tilt
    const currentTilt = THREE.MathUtils.lerp(0.12, openTilt, e) + sway
    mesh.rotation.set(0, 0, 0)
    mesh.rotation.order = 'YXZ'
    mesh.rotation.y = azimuth
    mesh.rotation.x = currentTilt
    mesh.position.set(
      Math.sin(azimuth) * radius * (1 - e * 0.55),
      radius * 0.18 * (1 - e),
      Math.cos(azimuth) * radius * (1 - e * 0.55),
    )
    mesh.scale.setScalar(scale * (0.82 + e * 0.18))
    void tmp
  })

  return (
    <mesh ref={meshRef} geometry={geometry} material={material} castShadow receiveShadow>
    </mesh>
  )
}

function PetalLayer({ count, length, width, tilt, radius, delay, duration, material, bloomRef, seedBase, cup }) {
  const petals = useMemo(() => {
    const rand = mulberry32(seedBase)
    return Array.from({ length: count }, (_, i) => {
      const azimuth = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.22
      return {
        key: i,
        azimuth,
        tilt: tilt + (rand() - 0.5) * 0.16,
        delay: delay + rand() * 0.08,
        swayPhase: rand() * Math.PI * 2,
        scale: 0.92 + rand() * 0.16,
        geometry: createPetalGeometry({
          length: length * (0.92 + rand() * 0.16),
          width: width * (0.9 + rand() * 0.2),
          cup,
          recurve: 0.45 + rand() * 0.3,
          ruffle: 0.05 + rand() * 0.04,
          seed: seedBase + i * 13,
        }),
      }
    })
  }, [count, length, width, tilt, delay, seedBase, cup])

  return (
    <group>
      {petals.map((p) => (
        <Petal
          key={p.key}
          geometry={p.geometry}
          material={material}
          azimuth={p.azimuth}
          tilt={p.tilt}
          radius={radius}
          delay={p.delay}
          duration={duration}
          bloomRef={bloomRef}
          swayPhase={p.swayPhase}
          scale={p.scale}
        />
      ))}
    </group>
  )
}

function Stamen() {
  const { filaments, anthers } = useMemo(() => {
    const filaments = []
    const anthers = []
    const rand = mulberry32(4242)
    const count = 26
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.3
      const r = 0.08 + rand() * 0.22
      const h = 0.42 + rand() * 0.3
      const tipX = Math.cos(angle) * r * 1.5
      const tipZ = Math.sin(angle) * r * 1.5
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(angle) * r * 0.4, 0, Math.sin(angle) * r * 0.4),
        new THREE.Vector3(Math.cos(angle) * r, h * 0.55, Math.sin(angle) * r),
        new THREE.Vector3(tipX, h, tipZ),
      ])
      filaments.push(new THREE.TubeGeometry(curve, 10, 0.016, 6, false))
      anthers.push({ pos: [tipX, h + 0.045, tipZ], rot: [rand() * 3, rand() * 3, rand() * 3], s: 0.75 + rand() * 0.5 })
    }
    return { filaments, anthers }
  }, [])

  const filamentMat = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: '#f5d0a9', roughness: 0.55, clearcoat: 0.3 }),
    [],
  )
  const antherMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#f59e0b',
        emissive: '#92400e',
        emissiveIntensity: 0.35,
        roughness: 0.4,
      }),
    [],
  )

  return (
    <group position={[0, 0.1, 0]}>
      {filaments.map((g, i) => (
        <mesh key={i} geometry={g} material={filamentMat} />
      ))}
      {anthers.map((a, i) => (
        <mesh key={i} position={a.pos} rotation={a.rot} scale={a.s} material={antherMat}>
          <sphereGeometry args={[0.055, 12, 10]} />
          <meshStandardMaterial color="#fbbf24" emissive="#b45309" emissiveIntensity={0.5} roughness={0.35} />
        </mesh>
      ))}
      {/* glowing centre disc */}
      <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.3, 32]} />
        <meshStandardMaterial color="#7c2d12" emissive="#ea580c" emissiveIntensity={0.25} roughness={0.8} />
      </mesh>
    </group>
  )
}

function Leaf({ position, rotation, scale = 1, seed }) {
  const geo = useMemo(() => createLeafGeometry({ length: 1.9, width: 0.62, seed }), [seed])
  const mat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#2a6b40',
        roughness: 0.62,
        metalness: 0,
        clearcoat: 0.35,
        clearcoatRoughness: 0.5,
        sheen: 0.8,
        sheenColor: new THREE.Color('#4ade80'),
        side: THREE.DoubleSide,
      }),
    [],
  )
  const ref = useRef()
  useFrame((state) => {
    if (!ref.current) return
    const t = state.clock.elapsedTime
    ref.current.rotation.z = rotation[2] + Math.sin(t * 0.8 + seed) * 0.04
    ref.current.rotation.x = rotation[0] + Math.sin(t * 0.6 + seed * 2) * 0.03
  })
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh ref={ref} geometry={geo} material={mat} castShadow receiveShadow />
    </group>
  )
}

export default function Flower({ bloomRef, glowRef }) {
  const groupRef = useRef()
  const sepals = useMemo(() => createSepalGeometry(), [])
  const stemGeo = useMemo(() => createStemGeometry(4.4, 0.085), [])
  const leafData = useMemo(
    () => [
      { position: [0.05, -2.1, 0], rotation: [0.5, 0.4, -2.15], scale: 1.05, seed: 11 },
      { position: [-0.02, -1.25, 0], rotation: [0.65, 2.4, 2.05], scale: 0.9, seed: 23 },
      { position: [0.02, -3.1, 0], rotation: [0.45, -0.8, -1.95], scale: 0.8, seed: 37 },
    ],
    [],
  )

  const outerMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#5b21b6',
        roughness: 0.46,
        metalness: 0,
        clearcoat: 0.45,
        clearcoatRoughness: 0.5,
        sheen: 0.55,
        sheenRoughness: 0.55,
        sheenColor: new THREE.Color('#a78bfa'),
        iridescence: 0.18,
        iridescenceIOR: 1.3,
        side: THREE.DoubleSide,
        emissive: '#2e1065',
        emissiveIntensity: 0.1,
      }),
    [],
  )
  const midMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#7c3aed',
        roughness: 0.42,
        clearcoat: 0.5,
        clearcoatRoughness: 0.45,
        sheen: 0.65,
        sheenColor: new THREE.Color('#c4b5fd'),
        iridescence: 0.25,
        iridescenceIOR: 1.3,
        side: THREE.DoubleSide,
        emissive: '#4c1d95',
        emissiveIntensity: 0.12,
      }),
    [],
  )
  const innerMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#7c3aed',
        roughness: 0.42,
        clearcoat: 0.55,
        clearcoatRoughness: 0.4,
        sheen: 0.45,
        sheenColor: new THREE.Color('#ddd6fe'),
        iridescence: 0.3,
        iridescenceIOR: 1.3,
        side: THREE.DoubleSide,
        emissive: '#6d28d9',
        emissiveIntensity: 0.16,
      }),
    [],
  )
  const sepalMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#14532d',
        roughness: 0.6,
        clearcoat: 0.3,
        sheen: 0.5,
        sheenColor: new THREE.Color('#86efac'),
        side: THREE.DoubleSide,
      }),
    [],
  )
  const stemMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#166534',
        roughness: 0.55,
        clearcoat: 0.4,
        sheen: 0.4,
        sheenColor: new THREE.Color('#4ade80'),
      }),
    [],
  )

  const sepalAngles = useMemo(() => Array.from({ length: 6 }, (_, i) => (i / 6) * Math.PI * 2 + 0.3), [])

  useFrame((state) => {
    const g = groupRef.current
    if (!g) return
    const t = state.clock.elapsedTime
    // whole-flower breeze sway, pivoting at stem base
    g.rotation.z = Math.sin(t * 0.55) * 0.035 + Math.sin(t * 1.1 + 1) * 0.012
    g.rotation.x = Math.cos(t * 0.45) * 0.025
    g.position.y = Math.sin(t * 0.8) * 0.03
    if (glowRef?.current) {
      // soft glow intensifies as bloom completes
      const b = bloomRef.current
      glowRef.current.intensity = 0.4 + easeOutCubic(clamp01(b)) * 2.2 + Math.sin(t * 1.4) * 0.15
    }
  })

  return (
    <group ref={groupRef} position={[0, 0.2, 0]}>
      {/* stem */}
      <mesh geometry={stemGeo} material={stemMat} castShadow receiveShadow />

      {/* leaves */}
      {leafData.map((l, i) => (
        <Leaf key={i} {...l} />
      ))}

      {/* receptacle / calyx bulb */}
      <mesh position={[0, 0.02, 0]} scale={[1, 0.75, 1]} castShadow>
        <sphereGeometry args={[0.34, 24, 18]} />
        <meshPhysicalMaterial color="#14532d" roughness={0.55} clearcoat={0.4} />
      </mesh>

      {/* sepals under bloom */}
      <group position={[0, -0.22, 0]}>
        {sepalAngles.map((a, i) => (
          <group key={i} rotation={[0, a, 0]}>
            <mesh geometry={sepals} material={sepalMat} position={[0, -0.08, 0.22]} rotation={[2.05, 0, 0]} castShadow />
          </group>
        ))}
      </group>

      {/* flower head */}
      <group position={[0, 0.12, 0]} rotation={[0.32, 0, 0]}>
        {/* outer layer — opens first, widest */}
        <PetalLayer
          count={8} length={2.35} width={1.15} tilt={1.85} radius={0.3}
          delay={0.0} duration={0.55} material={outerMat} bloomRef={bloomRef} seedBase={101} cup={0.3}
        />
        {/* middle layer */}
        <PetalLayer
          count={8} length={2.0} width={1.02} tilt={1.35} radius={0.2}
          delay={0.18} duration={0.55} material={midMat} bloomRef={bloomRef} seedBase={202} cup={0.38}
        />
        {/* inner layer — most upright, opens last */}
        <PetalLayer
          count={6} length={1.55} width={0.85} tilt={0.95} radius={0.11}
          delay={0.38} duration={0.5} material={innerMat} bloomRef={bloomRef} seedBase={303} cup={0.46}
        />

        <Stamen />
      </group>
    </group>
  )
}
