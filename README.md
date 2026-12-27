# Bloom in Silence

A stunning, cinematic, interactive **3D purple flower blooming** experience — built with React, Vite, Three.js and React Three Fiber. Fully procedural geometry (no external models, no paid APIs), optimized for 60 FPS, and deployable on Vercel in one click.

## Live experience

- A single majestic purple flower with **22 layered petals** (outer / middle / inner), golden stamen with glowing anthers, green sepals, curved stem and elegant leaves
- Starts as a **closed bud** and blooms over ~7.5 seconds with true **vertex deformation** — petals morph out of a wrapped bud shape, unfurl in an organic staggered sequence, with ruffled edges, cupping and recurved tips
- Physically based materials: clearcoat, sheen, iridescence, soft shadows, ACES tone mapping
- Cinematic lighting: moonlight key light, violet rim halo, golden heart-glow that intensifies as the flower opens, and a **mouse-following light**
- ~900 magical dust particles that drift, twinkle and **react to your cursor**, plus three glowing butterflies
- Gentle breeze sway and a slow cinematic dolly-in camera move

## Interactivity

| Action | How |
|---|---|
| Rotate | Drag anywhere |
| Zoom | Scroll / pinch, or the Zoom buttons |
| Replay bloom | **Replay Bloom** button |
| Slow turntable | **Rotate** toggle |
| Fullscreen | **Fullscreen** button |

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173
```

## Production build

```bash
npm run build      # outputs dist/
npm run preview    # preview the production build
```

## Deploy to Vercel

### Option A — Git import (recommended)

1. Push this folder to a GitHub repository.
2. In [vercel.com](https://vercel.com) → **Add New → Project** → import the repo.
3. Vercel auto-detects Vite. Settings are already in `vercel.json`:
   - Build command: `npm run build`
   - Output directory: `dist`
   - Install command: `npm install`
4. Click **Deploy**. Done.

### Option B — Vercel CLI

```bash
npm install -g vercel
vercel --prod
```

## Project structure

```
bloom-in-silence/
├── index.html              # fonts, meta, title
├── vite.config.js          # Vite + code-split three.js chunk
├── vercel.json             # Vercel deployment config
├── package.json
└── src/
    ├── main.jsx
    ├── App.jsx             # Canvas, OrbitControls, UI, bloom timeline
    ├── index.css           # typography, glass controls, vignette/grain
    └── components/
        ├── geometry.js     # procedural petal / leaf / stem / sepal geometry
        ├── Flower.jsx      # layered petals with bud-morph deformation, stamen
        ├── Particles.jsx   # cursor-reactive magical dust
        ├── Butterflies.jsx # glowing flapping butterflies
        └── Scene.jsx       # cinematic lighting, camera rig, mouse light
```

## Performance notes

- Adaptive quality: mobile gets lower pixel ratio (max 1.5) and half the particles; desktop caps at 2× DPR
- Petal deformation runs on modest segment counts (14×26) and only re-computes normals per frame while animating
- No external assets to load — everything is generated in code, so first paint is fast and the bundle is just JS/CSS

## Tech

React 18 · Vite 5 · Three.js · @react-three/fiber · @react-three/drei — no backend, no paid dependencies.
