import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

function Butterfly({ offset, radius, height, speed, phase, hue }) {
  const group = useRef()
  const leftWing = useRef()
  const rightWing = useRef()
  const wingGeo = useMemo(() => {
    // simple rounded wing shape via scaled circle geometry, bent slightly
    const geo = new THREE.CircleGeometry(0.16, 20)
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      pos.setZ(i, Math.sin(x * 6) * 0.02 + Math.abs(y) * 0.06)
    }
    geo.computeVertexNormals()
    return geo
  }, [])
  const mat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: hue,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    [hue],
  )

  useFrame((state) => {
    const t = state.clock.elapsedTime
    const a = t * speed + phase
    const x = Math.cos(a) * radius + Math.sin(t * 0.7 + phase) * 0.4
    const z = Math.sin(a) * radius * 0.7 - 0.5
    const y = height + Math.sin(t * 1.3 + phase * 2) * 0.35 + Math.sin(a * 2) * 0.15
    if (group.current) {
      group.current.position.set(x, y, z)
      // face travel direction (tangent)
      group.current.rotation.y = -a + Math.PI / 2
      group.current.rotation.z = Math.sin(t * 2 + phase) * 0.15
    }
    const flap = Math.sin(t * 14 + phase) * 0.95
    if (leftWing.current) leftWing.current.rotation.y = flap
    if (rightWing.current) rightWing.current.rotation.y = -flap
  })

  return (
    <group ref={group}>
      {/* body */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <capsuleGeometry args={[0.018, 0.12, 4, 8]} />
        <meshBasicMaterial color="#2e1065" />
      </mesh>
      {/* wings: pivot at body edge */}
      <group ref={leftWing} position={[-0.02, 0.02, 0]}>
        <mesh geometry={wingGeo} material={mat} position={[-0.15, 0.05, 0]} rotation={[-0.4, 0, 0.3]} scale={[1.15, 0.85, 1]} />
        <mesh geometry={wingGeo} material={mat} position={[-0.11, -0.1, 0]} rotation={[-0.4, 0, -0.5]} scale={[0.8, 0.65, 1]} />
      </group>
      <group ref={rightWing} position={[0.02, 0.02, 0]}>
        <mesh geometry={wingGeo} material={mat} position={[0.15, 0.05, 0]} rotation={[-0.4, 0, -0.3]} scale={[1.15, 0.85, 1]} />
        <mesh geometry={wingGeo} material={mat} position={[0.11, -0.1, 0]} rotation={[-0.4, 0, 0.5]} scale={[0.8, 0.65, 1]} />
      </group>
    </group>
  )
}

export default function Butterflies() {
  const configs = useMemo(
    () => [
      { offset: 0, radius: 3.4, height: 1.6, speed: 0.22, phase: 0, hue: '#c084fc' },
      { offset: 0, radius: 4.2, height: 0.4, speed: -0.16, phase: 2.4, hue: '#a78bfa' },
      { offset: 0, radius: 2.8, height: 2.4, speed: 0.3, phase: 4.1, hue: '#f0abfc' },
    ],
    [],
  )
  return (
    <group>
      {configs.map((c, i) => (
        <Butterfly key={i} {...c} />
      ))}
    </group>
  )
}
