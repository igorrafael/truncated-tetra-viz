# Truncated tetrahedron → regular cells & 23 tetrahedra

Live: <https://igorrafael.github.io/truncated-tetra-viz/>

A small, self-contained Three.js visualization of the unit-edge regular truncated tetrahedron,
shown two ways:

- **Regular cells** (default): 63 regular cells at refinement depth 1; the depth slider
  recursively refines the octahedra through depth 4 (up to 13,479 cells), and residual
  octahedra can be shown solid, left as ghost voids, covered by 8 overlapping regular
  tetrahedra each, replaced by two kinds of truncated cover pieces (equatorial face pyramids
  or hex-midplane triangular frusta), culled by all four hex midplanes to 8 disjoint half-edge
  regular tetrahedra each, or replaced by a surface shell of tetrahedra on the exposed outer-hull
  octahedron faces (overlapping regular shell, fully truncated shell, or conditional truncation
  where pieces are cut only against shell geometry that exists at that depth; internal faces
  generate no geometry);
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
- **Truncated cover — equatorial squares:** use the octahedron's three equatorial square planes,
  each containing four of its edges, to cut each cover tetrahedron back to the octant of its
  base face. Each piece is a **face pyramid** (a tetrahedron, but not regular):
  - 4 triangular faces: 1 equilateral base (60° · 60° · 60°) and 3 right-isosceles faces
    (45° · 45° · 90°);
  - 6 edges: 3 base edges of length `ℓ` and 3 lateral edges of length `ℓ/√2`, where `ℓ = 2⁻ⁿ`;
  - volume `1/8` of the octahedron (half a cover tetrahedron).

  The 8 face pyramids per octahedron meet at its centre and partition it with **no overlap**.
  There are `32·6ⁿ` truncated cover tets, and total volume stays exactly the hull volume.
- **Truncated cover — face-parallel hexagon midplanes:** cut each cover tetrahedron at the
  midplane parallel to its base. Each octahedron has 4 such midplanes, each a regular hexagon
  through 6 octahedron edge midpoints. The cut removes the small regular tetrahedron at the apex
  (edge `ℓ/2`, volume 1/8 of the cover tetrahedron), leaving a **triangular frustum**:
  - 5 faces: 2 equilateral triangular faces (base edge `ℓ`, cut face edge `ℓ/2`) and
    3 congruent isosceles trapezoids (bases `ℓ` and `ℓ/2`, legs `ℓ/2`, angles 60° and 120° —
    each half of a regular hexagon of side `ℓ/2`);
  - 6 vertices and 9 edges: 3 base edges `ℓ`, 3 top edges `ℓ/2`, 3 lateral edges `ℓ/2`;
  - volume `7/8` of a cover tetrahedron (`7/32` of the octahedron).

  The 8 frusta per octahedron still contain the face pyramids and cover it completely, but they
  overlap. Their extra overlapping volume is `3/4` of the full cover excess, fraction
  `(12/23)(3/4)ⁿ` of the hull: 52.2% at depth 0, 39.1% at depth 1, 29.3% at depth 2,
  22.0% at depth 3, and 16.5% at depth 4. There are `32·6ⁿ` frusta, and every face is either an
  equilateral triangle (60°) or an isosceles trapezoid with angles 60° and 120°.

  Both truncation views show the same `7 + 32(6ⁿ − 1)/5` base regular tetrahedra plus
  `32·6ⁿ` truncated cover pieces.
- **Culled — all hex midplanes:** cull each cover tetrahedron against **all four** face-parallel
  hexagon midplanes, keeping the half-space containing its base face. The retained part is
  exactly a **regular tetrahedron of edge `ℓ/2`**, with vertices at the octahedron centre and
  the three edge midpoints of one face. The 8 retained tetrahedra per octahedron are disjoint:
  - 8 regular tetrahedra of edge `ℓ/2` (equilateral faces, 60°);
  - volume `1/4` of the octahedron (`1/32` each);
  - the other `3/4` of each residual octahedron is left empty as six half-edge octahedral gaps.

  This is exactly the tetrahedral half of one further regular-refinement step: at depth `n`
  the view shows the `8` small half-edge regular tetrahedra per residual octahedron without
  the `6` half-edge octahedra. There are `32·6ⁿ` culled tetrahedra—so total displayed pieces are
  `7 + 32(6ⁿ − 1)/5 + 32·6ⁿ`: 39, 231, 1,383, 8,295, 49,767 at depths 0–4—and all displayed
  pieces are regular tetrahedra. The empty fraction of the hull is `(12/23)(3/4)ⁿ`: 52.2%,
  39.1%, 29.3%, 22.0%, 16.5% at depths 0–4.
- **Shell — with overlaps:** only faces of residual octahedra that lie on the outer hull are
  used. Each exposed octahedron face is split into 4 equilateral half-size triangles
  (edge `s = ℓ/2`) using its edge midpoints, and an inward regular tetrahedron of edge `s` is
  erected on each: 4 shell tetrahedra per exposed face. Internal (non-exposed) faces get **no
  geometry**. The shell bases tile the exposed outer surface continuously; pieces overlap
  across exposed octahedron edges and leave the interior hollow. There are `16·3ⁿ` exposed
  octahedron faces at depth `n`, hence `64·3ⁿ` shell pieces: 64, 192, 576, 1,728, 5,184 at
  depths 0–4. Total displayed pieces (`7 + 32(6ⁿ − 1)/5 + 64·3ⁿ`) are 71, 231, 807, 3,111,
  13,479; every piece is regular with equilateral faces (60°).
- **Shell — truncated (no overlaps):** cut the same exposed-face shell tetrahedra back to the
  octant of their face using the octahedron's three equatorial square planes. The bases still
  tile only the exposed surface continuously, with disjoint interiors:
  - **1 central shell tetrahedron per exposed face** remains a regular tetrahedron of edge
    `s = ℓ/2` (volume `1/32` of an octahedron);
  - **3 corner shell tetrahedra per exposed face** become irregular tetrahedra. Each keeps the
    equilateral base of edge `s` and has 3 lateral edges: one of length `3√2/5 · s` and two of
    length `√13/5 · s`. Its side faces are non-equilateral: two faces have sides
    `(s, 3√2/5·s, √13/5·s)` with angles approximately `78.69°, 45°, 56.31°`, and one has sides
    `(s, √13/5·s, √13/5·s)` with angles approximately `87.80°, 46.10°, 46.10°`. Its volume is
    `3/5` of a regular shell tetrahedron (`3/160` of an octahedron).

  Internal faces get no geometry, so the truncated view has the same shell piece counts
  `64·3ⁿ` and total counts as the overlapping shell view. Of the shell pieces, `16·3ⁿ` are
  regular central pieces and `48·3ⁿ` are irregular corner pieces; only the central pieces are
  fully equilateral.
- **Shell — truncate existing (conditional):** the same exposed-face shell, but a corner shell
  tetrahedron is cut by an equatorial plane **only when another exposed face around the same
  octahedron vertex actually has shell geometry on the other side of that plane**. Corner tets
  with no existing neighbor stay regular; there are still no overlaps and internal faces still
  generate no geometry. Shell piece counts and total displayed counts are the same as the other
  shell views (`64·3ⁿ` shell pieces; totals 71, 231, 807, 3,111, 13,479).
  The per-depth breakdown of shell pieces by cut count is:

  | Depth | Uncut (regular) | Cut by 1 plane | Cut by 2 planes |
  | ----: | --------------: | -------------: | --------------: |
  |     0 |              28 |              0 |              36 |
  |     1 |             108 |             48 |              36 |
  |     2 |             396 |            144 |              36 |
  |     3 |           1,356 |            336 |              36 |
  |     4 |           4,428 |            720 |              36 |

  In general: `36` pieces are cut by two planes, `48(2ⁿ − 1)` by one plane, and the rest are
  uncut regular tetrahedra (central pieces plus isolated corners). A one-plane cut piece has
  the equilateral base of edge `s` and lateral edges `3/4·s`, `√13/4·s`, `√13/4·s`, with volume
  `3/4` of a regular shell tetrahedron; a two-plane cut piece is the `3/5`-volume corner piece
  described above.

  Counts grouped by matching shape and size (`edge × count` for regular tetrahedra;
  `base edge × count` for the two cut shapes):

  | Depth | Regular tetrahedra | 1-plane cut | 2-plane cut | Total |
  | ----: | ------------------ | ----------- | ----------- | ----: |
  |    0 | `1×7, 1/2×28` | 0 | `1/2×36` | 71 |
  |    1 | `1×7, 1/2×32, 1/4×108` | `1/4×48` | `1/4×36` | 231 |
  |    2 | `1×7, 1/2×32, 1/4×192, 1/8×396` | `1/8×144` | `1/8×36` | 807 |
  |    3 | `1×7, 1/2×32, 1/4×192, 1/8×1,152, 1/16×1,356` | `1/16×336` | `1/16×36` | 3,111 |
  |    4 | `1×7, 1/2×32, 1/4×192, 1/8×1,152, 1/16×6,912, 1/32×4,428` | `1/32×720` | `1/32×36` | 13,479 |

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
- **Residual** (regular cells only) selects the view of the final octahedra: **Solid octahedra**,
  **Empty voids**, **Cover tets** (8 overlapping regular tetrahedra per octahedron),
  **Truncated: equator squares** (8 disjoint face pyramids per octahedron),
  **Truncated: hex midplanes** (8 overlapping triangular frusta per octahedron),
  **Culled: all hex midplanes** (8 disjoint half-edge regular tetrahedra per octahedron; the
  other 3/4 is left empty), **Shell: with overlaps** (4 regular half-edge shell tetrahedra on
  each exposed outer-hull octahedron face; non-exposed faces generate no geometry; pieces
  overlap across exposed edges), **Shell: truncated** (the same exposed-face shell pieces
  clipped to face octants: 1 regular central + 3 irregular corner tetrahedra per exposed face,
  disjoint and hollow inside), or **Shell: truncate existing** (cut corner shell tets only
  when another exposed face actually supplies overlapping geometry around the same octahedron
  vertex; isolated corners stay regular). Stats, legend, and copy update with the selected view.
- **Cover shader** (when a cover or truncated-cover view is active) switches the cover pieces
  between **Solid**, **Glass**, **Fresnel rim**, **X-ray**, and **Hologram** transparent shaders.
  The selected shader is also appended to the document title.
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
