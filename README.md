# Proce-Tree

Procedurally generated 3D tree using L-system-inspired growth with Three.js. The tree grows in real time from a single root branch, splitting and branching according to configurable growth parameters.

## Features

- **Procedural growth** — branches grow each frame using a feed-based resource model
- **Recursive splitting** — branches split into children when they exceed a depth-decaying length threshold
- **Area-conserving branching** — optional cross-sectional area conservation at splits
- **Leaf density-directed growth** — new branches grow away from crowded regions using local leaf density estimation
- **Billboard leaves** — instanced leaf geometry that always faces the camera
- **Tapered cylinders** — branches rendered as tapered cylinders for a natural look
- **Orbit controls** — rotate, zoom, and pan the camera
- **Pause/resume** — press `P` to toggle growth
- Responsive — adapts to window resize

## Growth Parameters

Key parameters in `tree.js`:

| Parameter | Default | Description |
|---|---|---|
| `ratio` | 0.4 | Feed distribution ratio between child branches |
| `spread` | 0.2 | Angular spread when branches split |
| `splitsize` | 2.2 | Critical length before a branch splits |
| `globalSplitDecay` | 0.1 | How quickly split threshold decays with depth |
| `globalDirectedness` | 0.7 | Weight for growing away from dense leaf areas |
| `globalLeafMinDepth` | 3 | Minimum branch depth to produce leaves |
| `globalLeafCount` | 30 | Leaves per terminal branch |

## Tech Stack

- [Three.js](https://threejs.org/) (r166) — 3D rendering
- [Vite](https://vitejs.dev/) — dev server and bundling
- Vanilla JavaScript ES modules

## Getting Started

```bash
# Install dependencies
npm install

# Run the dev server
npm run dev

# Build for production (outputs to dist/)
npm run build
```

## Project Structure

```
src/
  index.html       — HTML canvas element
  main.js          — scene setup, animation loop, mesh construction
  tree.js          — Branch class, growth algorithm, segment/leaf helpers
  tree_tester.js   — console-based test script for tree growth
  style.css        — fullscreen canvas styling
static/
  data/            — texture assets (leaf PNG)
vite.config.js     — Vite configuration
```

## Licence

CC BY-NC-SA 4.0 — see [LICENSE](LICENSE) for details.
