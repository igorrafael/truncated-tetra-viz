# Truncated tetrahedron → 23 tetrahedra

A small, self-contained Three.js visualization of the unit-edge regular truncated tetrahedron
dissected into 23 equal-volume tetrahedra.

## Run

```sh
npm start
# open http://localhost:5173
```

Or serve the directory with any static HTTP server. There is no build step and Three.js is
vendored in `vendor/`.

Quick geometry check:

```sh
npm run check
```

## What is shown

Start with a regular tetrahedron of edge 3 and subdivide it into unit-edge regular tetrahedra
and octahedra. Removing the four corner unit tetrahedra leaves the unit-edge truncated
tetrahedron, consisting of:

- 7 regular unit tetrahedra;
- 4 regular unit octahedra.

Each octahedron is split into 4 tetrahedra along one of its three long diagonals. The result is
23 tetrahedra, all of volume √2 / 12:

- 7 regular unit tetrahedra;
- 16 tetrahedra with five unit edges and one edge of length √2, grouped into four colors by the
  octahedron they came from.

## Controls

- Drag to orbit, scroll to zoom, right-drag to pan.
- **Explode** slider separates the 23 pieces radially; the model pulls in slightly as it opens so
  every piece stays in view.
- **Show original hull** draws the 18 edges of the truncated tetrahedron.
- **Auto-rotate** toggles slow turntable rotation.
- The **Triangles & angles** panel shows the two triangle face shapes in the dissection:
  equilateral (60°·60°·60°) and right isosceles (45°·45°·90°), with SVG angle diagrams.
- On narrow screens the model sits between a compact top reference panel and a compact bottom
  control panel.

## Files

- `geometry.js` — exact FCC-coordinate cell data and conversion to unit-edge display coordinates.
- `main.js` — scene, lighting, piece meshes, controls, explode animation.
- `index.html`, `style.css` — UI, SVG angle diagrams, and responsive layout.
- `check.mjs` — sanity check of counts, volumes, edge lengths, and containment.
- `vendor/` — Three.js r188 (`three.module.js`, `three.core.js`, `OrbitControls.js`, license).
