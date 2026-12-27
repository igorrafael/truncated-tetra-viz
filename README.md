# Truncated tetrahedron → regular cells & 23 tetrahedra

Live: <https://igorrafael.github.io/truncated-tetra-viz/>

A small, self-contained Three.js visualization of the unit-edge regular truncated tetrahedron,
shown two ways:

- **Regular cells** (default): 63 regular cells at refinement depth 1; the depth slider
  recursively refines the octahedra through depth 4 (up to 13,479 cells), and residual
  octahedra can be shown solid, left as ghost voids, or covered by 8 overlapping regular
  tetrahedra each;
- **23-tet split**: 23 equal-volume tetrahedra.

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

Start with a regular tetrahedron of edge 3 in the tetrahedral–octahedral honeycomb: 11 unit
tetrahedra and 4 unit octahedra. Removing the four corner unit tetrahedra leaves the unit-edge
truncated tetrahedron, consisting of:

- 7 regular unit tetrahedra;
- 4 regular unit octahedra.

**Regular cells:** refine each unit octahedron by joining edge midpoints through its centre. It
splits into 8 half-size regular tetrahedra (one on each face) and 6 half-size regular octahedra
(one at each vertex). The result at depth 1 is 63 regular cells:

- 7 regular unit tetrahedra;
- 32 small regular tetrahedra of edge 1/2;
- 24 small regular octahedra of edge 1/2.

The 7 unit tetrahedra are never refined. Each further recursion refines every remaining octahedron
the same way, halving its edge length:

| Depth | Total cells | Refined tetrahedra | Regular octahedra |
| ----: | ----------: | -----------------: | ----------------: |
|     0 |          11 |                  0 |                 4 |
|     1 |          63 |                 32 |                24 |
|     2 |         375 |                224 |               144 |
|     3 |       2,247 |              1,376 |               864 |
|     4 |      13,479 |              8,288 |             5,184 |

Every face in this view is equilateral (60° · 60° · 60°) at every depth.

**Residual octahedra (regular cells only):** the final octahedra can be shown three ways:

- **Octahedra** (default): draw them solid as part of the regular-cell refinement above.
- **Voids:** leave them empty as amber ghost outlines. Only regular tetrahedra remain filled: after
  depth *n*, `7 + 32(6ⁿ − 1)/5` tetrahedra are drawn and `4·6ⁿ` octahedral voids remain, with
  void volume fraction `(16/23)(3/4)ⁿ` (69.6% at depth 0, 22.0% at depth 4). There are no
  overlaps—kept tetrahedra and voids share only boundary faces, edges, and vertices.
- **Cover tets:** cover each residual regular octahedron with 8 regular tetrahedra, one built on
  each of its faces. Each cover tetrahedron has its fourth vertex at the centroid of the opposite
  face, so its edge equals the octahedron edge. Every cover tetrahedron lies inside its
  octahedron, contains the pyramid from its face to the octahedron centre, and the 8 together
  cover the octahedron completely; they overlap in the interior. Their extra overlapping volume
  equals the residual octahedron volume, fraction `(16/23)(3/4)ⁿ` of the hull. This is an exact
  cover by regular tetrahedra with allowed overlaps:

  | Depth | Total tetrahedra | Unit tets | Refined tets | Cover tets | Overlap (% hull) |
  | ----: | ---------------: | --------: | -----------: | ---------: | -------------: |
  |     0 |               39 |         7 |            0 |         32 |          69.6% |
  |     1 |              231 |         7 |           32 |        192 |          52.2% |
  |     2 |            1,383 |         7 |          224 |      1,152 |          39.1% |
  |     3 |            8,295 |         7 |        1,376 |      6,912 |          29.3% |
  |     4 |           49,767 |         7 |        8,288 |     41,472 |          22.0% |

  Every face is still equilateral (60° · 60° · 60°); the cover tetrahedra overlap rather than
  introducing irregular pieces.

**23-tet split:** split each unit octahedron along a long diagonal into 4 tetrahedra. The result
is 23 tetrahedra, all of volume √2 / 12:

- 7 regular unit tetrahedra;
- 16 tetrahedra with five unit edges and one edge of length √2, grouped into four colors by the
  octahedron they came from.

Their faces are equilateral and right isosceles (45° · 45° · 90°).

## Controls

- **Regular cells / 23-tet split** switches between the two decompositions.
- **Refinement depth** (regular cells only) recursively refines the octahedra from depth 0
  (11 cells) to depth 4 (13,479 cells).
- **Residual octahedra** (regular cells only) switches the final octahedra between **Octahedra**
  (solid), **Voids** (ghost outlines), and **Cover tets** (8 overlapping regular tetrahedra per
  octahedron). Stats, legend, and copy update with the selected view; Cover tets has overlapping
  pieces but no irregular tetrahedra.
- Drag to orbit, scroll to zoom, right-drag to pan.
- **Explode** slider separates the cells radially; the model pulls in slightly as it opens so
  every cell stays in view.
- **Show original hull** draws the 18 edges of the truncated tetrahedron.
- **Auto-rotate** toggles slow turntable rotation.
- The **Triangles & angles** panel shows the two triangle face shapes in the dissection:
  equilateral (60° · 60° · 60°) and right isosceles (45° · 45° · 90°), with SVG angle diagrams.
- On narrow screens the model sits between a compact top reference panel and a compact bottom
  control panel.

## Files

- `geometry.js` — exact FCC-coordinate cell data and conversion to unit-edge display coordinates.
- `main.js` — scene, lighting, cell meshes, controls, mode switch, explode animation.
- `index.html`, `style.css` — UI, SVG angle diagrams, and responsive layout.
- `check.mjs` — sanity check of counts, volumes, edge lengths, and containment.
- `vendor/` — Three.js r188 (`three.module.js`, `three.core.js`, `OrbitControls.js`, license).
