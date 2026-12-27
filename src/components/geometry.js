import * as THREE from 'three'

/**
 * Procedural petal geometry.
 * Built on a parametric grid (u = across width 0..1, v = along length 0..1).
 * Shape: teardrop width profile, cupped cross-section, recurved tip,
 * ruffled edge. When closed (bloom=0) the same geometry morphs into a
 * tight bud by curling around the centre axis — see Petal morph in Flower.jsx.
 */
export function createPetalGeometry({
  length = 2.2,
  width = 1.05,
  segmentsU = 14,
  segmentsV = 26,
  cup = 0.34,
  recurve = 0.55,
  ruffle = 0.06,
  seed = 0,
} = {}) {
  const rand = mulberry32(seed * 9973 + 17)
  const phase = rand() * Math.PI * 2
  const positions = []
  const uvs = []
  const indices = []

  for (let j = 0; j <= segmentsV; j++) {
    const v = j / segmentsV
    // teardrop width profile: narrow at base, widest ~62%, pointed tip
    const widthProfile =
      Math.sin(Math.pow(v, 0.72) * Math.PI * 0.92) * (1 - Math.pow(Math.max(0, v - 0.82) / 0.18, 2) * 0.55)
    const w = (width / 2) * Math.max(0.02, widthProfile)

    for (let i = 0; i <= segmentsU; i++) {
      const u = i / segmentsU
      const across = (u - 0.5) * 2 // -1..1
      const x = across * w

      // centreline: rises then recurves backwards at the tip
      const along = v * length
      let y = along
      let z = -Math.pow(v, 2.4) * recurve * length * 0.42
      // gentle S-curve
      z += Math.sin(v * Math.PI) * 0.06 * length

      // cupping across width (edges curl toward viewer +z) + midrib groove
      z += (1 - Math.abs(across)) * -cup * 0.22 + Math.pow(Math.abs(across), 2.2) * cup * 0.55
      z -= Math.exp(-Math.pow(across * 4.2, 2)) * 0.05 // centre crease

      // ruffled / wavy margin, stronger near tip & edges
      const edge = Math.pow(Math.abs(across), 3) * (0.35 + v)
      z += Math.sin(u * Math.PI * 7 + phase + v * 5) * ruffle * edge
      z += Math.sin(v * 14 + phase) * 0.012 * Math.abs(across)

      // slight asymmetric droop for organic feel
      y += Math.sin(across * 1.4 + phase) * 0.03 * v

      positions.push(x, y, z)
      uvs.push(u, v)
    }
  }

  const cols = segmentsU + 1
  for (let j = 0; j < segmentsV; j++) {
    for (let i = 0; i < segmentsU; i++) {
      const a = j * cols + i
      const b = a + 1
      const c = a + cols
      const d = c + 1
      indices.push(a, c, b, b, c, d)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/** Elegant pointed leaf with midrib fold and serrated-ish edge ripple. */
export function createLeafGeometry({ length = 1.9, width = 0.62, seed = 3 } = {}) {
  const rand = mulberry32(seed * 331 + 7)
  const phase = rand() * Math.PI * 2
  const segmentsU = 10
  const segmentsV = 22
  const positions = []
  const uvs = []
  const indices = []

  for (let j = 0; j <= segmentsV; j++) {
    const v = j / segmentsV
    const widthProfile = Math.sin(Math.pow(v, 0.85) * Math.PI) * (1 - v * 0.12)
    const w = (width / 2) * Math.max(0.015, widthProfile)
    for (let i = 0; i <= segmentsU; i++) {
      const u = i / segmentsU
      const across = (u - 0.5) * 2
      const x = across * w
      const y = v * length
      let z = -Math.pow(v, 2) * length * 0.22 // droop
      z += Math.abs(across) * 0.1 // V-fold along midrib
      z += Math.sin(v * 18 + phase) * 0.012 * Math.abs(across) // edge ripple
      positions.push(x, y, z)
      uvs.push(u, v)
    }
  }
  const cols = segmentsU + 1
  for (let j = 0; j < segmentsV; j++) {
    for (let i = 0; i < segmentsU; i++) {
      const a = j * cols + i, b = a + 1, c = a + cols, d = c + 1
      indices.push(a, c, b, b, c, d)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/** Curved stem following a gentle S-curve (Catmull-Rom). */
export function createStemGeometry(height = 4.4, radius = 0.085) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -height, 0),
    new THREE.Vector3(0.12, -height * 0.62, 0.05),
    new THREE.Vector3(-0.1, -height * 0.3, -0.04),
    new THREE.Vector3(0.04, -0.12, 0.02),
    new THREE.Vector3(0, 0, 0),
  ])
  return new THREE.TubeGeometry(curve, 48, radius, 10, false)
}

/** Sepal: narrow pointed petal used under the bloom. */
export function createSepalGeometry() {
  return createPetalGeometry({
    length: 1.5, width: 0.34, segmentsU: 8, segmentsV: 18,
    cup: 0.5, recurve: 0.9, ruffle: 0.02, seed: 91,
  })
}

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
