// Geometry for the tetrahedron/octahedron decompositions of the unit-edge
// truncated tetrahedron.
//
// Work first in FCC coordinates: integer points (x, y, z) with x + y + z even.
// Nearest-neighbour distance is sqrt(2). The cell data below comes from the
// regular tetrahedron with corners A=(0,0,0), B=(3,3,0), C=(3,0,3), D=(0,3,3).
// Its unit tetrahedral-octahedral subdivision has 11 tetrahedra and 4
// octahedra. Removing the four corner tetrahedra leaves 7 unit tetrahedra and
// 4 unit octahedra: the truncated tetrahedron.
//
// * The 23-tetrahedron split cuts each octahedron along its x-diagonal.
// * The regular-cell refinement replaces each octahedron by 8 regular
//   tetrahedra and 6 regular octahedra at half the edge length, and can repeat
//   that recursion to any depth.
// * The optional cover replaces each final octahedron by 8 overlapping
//   regular tetrahedra built on its faces, covering it completely.

const SQRT2 = Math.SQRT2;
const HULL_PLANES = [
  { normal: [1, 1, 1], min: 2, max: 6 },
  { normal: [1, 1, -1], min: 0, max: 4 },
  { normal: [1, -1, 1], min: 0, max: 4 },
  { normal: [-1, 1, 1], min: 0, max: 4 },
];

/** Whether a triangular face lies on the outer boundary of the truncated tetrahedron (FCC coords). */
function isExposedHullFace(vertices) {
  const eps = 1e-9;
  return HULL_PLANES.some(({ normal, min, max }) => {
    const values = vertices.map(
      (vertex) =>
        normal[0] * vertex[0] + normal[1] * vertex[1] + normal[2] * vertex[2],
    );
    return (
      values.every((value) => Math.abs(value - min) < eps) ||
      values.every((value) => Math.abs(value - max) < eps)
    );
  });
}

/** Convert an FCC point into the unit-edge, origin-centred display coordinates. */
export function toUnit([x, y, z]) {
  return [(x - 1.5) / SQRT2, (y - 1.5) / SQRT2, (z - 1.5) / SQRT2];
}

/** The seven regular unit tetrahedra left after removing the four corners. */
export const REGULAR_TETRAHEDRA = [
  [[0, 1, 1], [0, 2, 2], [1, 1, 2], [1, 2, 1]],
  [[1, 0, 1], [1, 1, 2], [2, 0, 2], [2, 1, 1]],
  [[1, 1, 0], [1, 2, 1], [2, 1, 1], [2, 2, 0]],
  [[1, 1, 2], [1, 2, 1], [2, 1, 1], [2, 2, 2]],
  [[1, 1, 2], [1, 2, 3], [2, 1, 3], [2, 2, 2]],
  [[1, 2, 1], [1, 3, 2], [2, 2, 2], [2, 3, 1]],
  [[2, 1, 1], [2, 2, 2], [3, 1, 2], [3, 2, 1]],
];

/** The centres of the four unit octahedra. */
export const OCTA_CENTRES = [
  [1, 1, 1],
  [1, 2, 2],
  [2, 1, 2],
  [2, 2, 1],
];

/**
 * Split a unit octahedron into four congruent tetrahedra along its x-diagonal.
 * Each piece has five unit edges and one sqrt(2) edge.
 */
export function splitOctahedron([cx, cy, cz]) {
  const px = [cx + 1, cy, cz];
  const nx = [cx - 1, cy, cz];
  const yp = [cx, cy + 1, cz];
  const yn = [cx, cy - 1, cz];
  const zp = [cx, cy, cz + 1];
  const zn = [cx, cy, cz - 1];

  // The equatorial square, in cyclic order: +y, +z, -y, -z.
  return [
    [px, nx, yp, zp],
    [px, nx, zp, yn],
    [px, nx, yn, zn],
    [px, nx, zn, yp],
  ];
}

/** All 23 pieces in display coordinates. */
export const PIECES = [
  ...REGULAR_TETRAHEDRA.map((vertices, index) => ({
    kind: "regular",
    group: null,
    index,
    vertices: vertices.map(toUnit),
  })),
  ...OCTA_CENTRES.flatMap((centre, octahedron) =>
    splitOctahedron(centre).map((vertices, index) => ({
      kind: "split",
      group: octahedron,
      index,
      vertices: vertices.map(toUnit),
    })),
  ),
];

/** Vertex order is [ +x, -x, +y, -y, +z, -z ], matching the octahedron faces. */
function octahedronVertices([cx, cy, cz], radius) {
  return [
    [cx + radius, cy, cz],
    [cx - radius, cy, cz],
    [cx, cy + radius, cz],
    [cx, cy - radius, cz],
    [cx, cy, cz + radius],
    [cx, cy, cz - radius],
  ];
}

/**
 * Cover a regular octahedron with eight regular tetrahedra, one on each face.
 * The apex of each tetrahedron is the centroid of the opposite face. All edges
 * equal the octahedron edge (`radius` in display coordinates, radius in FCC
 * units). Each tetrahedron contains the pyramid from its face to the centre,
 * so the eight cover the whole octahedron, overlapping inside it.
 */
export function coverOctahedron([cx, cy, cz], radius = 1) {
  const tetrahedra = [];
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        tetrahedra.push([
          [cx + sx * radius, cy, cz],
          [cx, cy + sy * radius, cz],
          [cx, cy, cz + sz * radius],
          [cx - (sx * radius) / 3, cy - (sy * radius) / 3, cz - (sz * radius) / 3],
        ]);
      }
    }
  }
  return tetrahedra;
}

// Triangulation and true edges of the triangular frustum used by the
// face-parallel hexagon-midplane truncation. Vertices are ordered
// [base x, base y, base z, top x, top y, top z].
const FRUSTUM_FACES = [
  [0, 1, 2],
  [3, 4, 5],
  [0, 1, 4],
  [0, 4, 3],
  [1, 2, 5],
  [1, 5, 4],
  [2, 0, 3],
  [2, 3, 5],
];
const FRUSTUM_EDGES = [
  [0, 1],
  [1, 2],
  [2, 0],
  [3, 4],
  [4, 5],
  [5, 3],
  [0, 3],
  [1, 4],
  [2, 5],
];

/**
 * Truncate the eight cover tetrahedra of one regular octahedron.
 *
 * `cut = "equator"` intersects each cover tetrahedron with the orthant of its
 * base face, using the three equatorial square planes of the octahedron
 * (each containing four octahedron edges). Each result is a tetrahedron: the
 * pyramid from an octahedron face to the octahedron centre. The eight face
 * pyramids exactly partition the octahedron.
 *
 * `cut = "hex"` cuts each cover tetrahedron at the face-parallel hexagon
 * midplane through the six edge midpoints of the octahedron, removing the
 * apex half-size tetrahedron. Each result is a triangular frustum with two
 * equilateral triangular faces and three isosceles trapezoids. The eight
 * frusta still overlap inside the octahedron.
 *
 * `cut = "cullHex"` culls each cover tetrahedron against all four
 * face-parallel hexagon midplanes, keeping the side of each plane that
 * contains the base-face centroid. Each result is a regular tetrahedron of
 * half the octahedron edge: its vertices are the octahedron centre and the
 * three edge midpoints of one octahedron face. The eight pieces are disjoint,
 * fill 1/4 of the octahedron, and leave six half-edge octahedral gaps.
 *
 * Returned vertices are in FCC coordinates.
 */
export function truncatedCoverOctahedron([cx, cy, cz], radius = 1, cut = "equator") {
  const pieces = [];
  const mid = (a, b) => a.map((value, axis) => (value + b[axis]) / 2);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bx = [cx + sx * radius, cy, cz];
        const by = [cx, cy + sy * radius, cz];
        const bz = [cx, cy, cz + sz * radius];

        if (cut === "equator") {
          pieces.push({ vertices: [[cx, cy, cz], bx, by, bz] });
          continue;
        }

        if (cut === "cullHex") {
          pieces.push({
            vertices: [
              [cx, cy, cz],
              mid(bx, by),
              mid(bx, bz),
              mid(by, bz),
            ],
          });
          continue;
        }

        const apex = [
          cx - (sx * radius) / 3,
          cy - (sy * radius) / 3,
          cz - (sz * radius) / 3,
        ];
        pieces.push({
          vertices: [bx, by, bz, mid(bx, apex), mid(by, apex), mid(bz, apex)],
          faces: FRUSTUM_FACES,
          edges: FRUSTUM_EDGES,
        });
      }
    }
  }
  return pieces;
}

/**
 * Build the 32-tetrahedron shell on one regular octahedron's surface.
 *
 * Each of the 8 octahedron faces is split into 4 half-size equilateral
 * triangles by its edge midpoints. A regular tetrahedron of edge length
 * `radius / 2` (display edge) is built inward on each small triangle:
 * 8 central triangles plus 24 corner triangles.
 *
 * With `{ truncated: false }` all 32 are regular and overlap across
 * octahedron edges. With `{ truncated: true }` each corner tetrahedron is cut
 * back to the octant of its face by the octahedron's equatorial square planes
 * (the central 8 are unchanged). The corner pieces remain tetrahedra but
 * become irregular, and the 32 pieces have disjoint interiors. In both cases
 * the bases tile the whole octahedron surface.
 *
 * Returned vertices are in FCC coordinates. Each piece is `{ vertices,
 * regular }`. With `{ exposedOnly: true }`, only faces lying on the outer
 * hull of the truncated tetrahedron generate shell pieces.
 */
export function shellOctahedron(
  [cx, cy, cz],
  radius = 1,
  { truncated = false, exposedOnly = false } = {},
) {
  const pieces = [];
  const mid = (a, b) => a.map((value, axis) => (value + b[axis]) / 2);

  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bx = [cx + sx * radius, cy, cz];
        const by = [cx, cy + sy * radius, cz];
        const bz = [cx, cy, cz + sz * radius];
        if (exposedOnly && !isExposedHullFace([bx, by, bz])) continue;

        const mxy = mid(bx, by);
        const mxz = mid(bx, bz);
        const myz = mid(by, bz);

        pieces.push({
          vertices: [[cx, cy, cz], mxy, mxz, myz],
          regular: true,
        });

        const corners = [
          {
            base: [bx, mxy, mxz],
            apex: [
              cx + (sx * radius) / 3,
              cy - (sy * radius) / 6,
              cz - (sz * radius) / 6,
            ],
            trunc: [cx + (sx * 2 * radius) / 5, cy, cz],
          },
          {
            base: [by, mxy, myz],
            apex: [
              cx - (sx * radius) / 6,
              cy + (sy * radius) / 3,
              cz - (sz * radius) / 6,
            ],
            trunc: [cx, cy + (sy * 2 * radius) / 5, cz],
          },
          {
            base: [bz, mxz, myz],
            apex: [
              cx - (sx * radius) / 6,
              cy - (sy * radius) / 6,
              cz + (sz * radius) / 3,
            ],
            trunc: [cx, cy, cz + (sz * 2 * radius) / 5],
          },
        ];

        for (const corner of corners) {
          pieces.push({
            vertices: [
              ...corner.base,
              truncated ? corner.trunc : corner.apex,
            ],
            regular: !truncated,
          });
        }
      }
    }
  }

  return pieces;
}

/**
 * Refine one regular octahedron into regular cells of half the edge length.
 *
 * `centre` is in FCC coordinates and `radius` is its half-diagonal in FCC
 * units (1 for a unit-edge octahedron; its display edge length is also
 * `radius`). It becomes 8 regular tetrahedra (one on each face, apex at the
 * centre) and 6 regular octahedra (one at each original vertex). Returned
 * vertices are in FCC coordinates.
 */
export function refineOctahedron([cx, cy, cz], radius = 1) {
  const centre = [cx, cy, cz];
  const half = radius / 2;
  const cells = [];

  // Eight small regular tetrahedra, one for each combination of face signs.
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const vx = [cx + sx * radius, cy, cz];
        const vy = [cx, cy + sy * radius, cz];
        const vz = [cx, cy, cz + sz * radius];
        const mid = (a, b) => a.map((value, axis) => (value + b[axis]) / 2);
        cells.push({
          kind: "tet",
          vertices: [centre, mid(vx, vy), mid(vx, vz), mid(vy, vz)],
        });
      }
    }
  }

  // Six small regular octahedra, one at each original vertex.
  const directions = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  for (const direction of directions) {
    const smallCentre = [
      cx + direction[0] * half,
      cy + direction[1] * half,
      cz + direction[2] * half,
    ];
    const axis = direction.findIndex((value) => value !== 0);
    const others = [0, 1, 2].filter((index) => index !== axis);
    const axes = [direction, [0, 0, 0], [0, 0, 0]];
    axes[1][others[0]] = 1;
    axes[2][others[1]] = 1;
    const vertices = axes.flatMap((vector) => [
      smallCentre.map((value, index) => value + vector[index] * half),
      smallCentre.map((value, index) => value - vector[index] * half),
    ]);
    cells.push({ kind: "octa", centre: smallCentre, vertices });
  }

  return cells;
}

/**
 * Regular cells after `depth` refinement recursions, in display coordinates.
 *
 * The 7 unit tetrahedra stay untouched. At each recursion every remaining
 * octahedron becomes 8 regular tetrahedra and 6 regular octahedra at half the
 * edge length. Cells have kind "regular" (the 7 unit tetrahedra), "tet"
 * (refined tetrahedra) or "octa"; `level` is the recursion that created (or,
 * for the final octahedra, last refined) the cell, and its edge is 2^-level.
 *
 * With `{ coverOctas: true }`, each final octahedron is instead replaced by
 * eight regular tetrahedra (kind "cover-tet", level = depth, edge 2^-depth)
 * built on its faces. They stay inside the octahedron, overlap each other, and
 * cover it completely.
 *
 * With `{ truncate: "equator" | "hex" | "cullHex" }`, those cover tetrahedra
 * are truncated instead: "equator" yields eight disjoint face-pyramid
 * tetrahedra per octahedron (kind "trunc-tet"); "hex" yields eight overlapping
 * triangular frusta (kind "trunc-frustum") cut at the face-parallel hexagon
 * midplane; and "cullHex" culls all cover tetrahedra against all four hexagon
 * midplanes, yielding eight disjoint regular tetrahedra of half the octahedron
 * edge (kind "cull-tet", level = depth + 1).
 *
 * With `{ shell: "overlap" | "truncated" }`, only faces of the final octahedra
 * that lie on the outer hull generate the 4-tetrahedron surface shell (see
 * `shellOctahedron` with `exposedOnly: true`): kind "shell-tet" for the
 * overlapping regular shell, or kind "shell-trunc-tet" for the disjoint
 * truncated shell (1 regular central + 3 irregular corner tetrahedra per
 * exposed octahedron face).
 */
export function regularCells(
  depth = 1,
  { coverOctas = false, truncate = null, shell = null } = {},
) {
  const cells = REGULAR_TETRAHEDRA.map((vertices, index) => ({
    kind: "regular",
    group: null,
    level: 0,
    index,
    vertices: vertices.map(toUnit),
  }));

  let octas = OCTA_CENTRES.map((centre, group) => ({
    centre,
    radius: 1,
    group,
    level: 0,
  }));

  for (let level = 1; level <= depth; level += 1) {
    const nextOctas = [];
    for (const octa of octas) {
      for (const cell of refineOctahedron(octa.centre, octa.radius)) {
        if (cell.kind === "tet") {
          cells.push({
            kind: "tet",
            group: octa.group,
            level,
            vertices: cell.vertices.map(toUnit),
          });
        } else {
          nextOctas.push({
            centre: cell.centre,
            radius: octa.radius / 2,
            group: octa.group,
            level,
          });
        }
      }
    }
    octas = nextOctas;
  }

  for (const octa of octas) {
    if (shell) {
      for (const piece of shellOctahedron(octa.centre, octa.radius, {
        truncated: shell === "truncated",
        exposedOnly: true,
      })) {
        cells.push({
          kind: shell === "truncated" ? "shell-trunc-tet" : "shell-tet",
          group: octa.group,
          level: octa.level + 1,
          vertices: piece.vertices.map(toUnit),
        });
      }
    } else if (truncate) {
      for (const piece of truncatedCoverOctahedron(octa.centre, octa.radius, truncate)) {
        const cell = {
          kind:
            truncate === "equator"
              ? "trunc-tet"
              : truncate === "cullHex"
                ? "cull-tet"
                : "trunc-frustum",
          group: octa.group,
          level: truncate === "cullHex" ? octa.level + 1 : octa.level,
          vertices: piece.vertices.map(toUnit),
        };
        if (piece.faces) cell.faces = piece.faces;
        if (piece.edges) cell.edges = piece.edges;
        cells.push(cell);
      }
    } else if (coverOctas) {
      for (const vertices of coverOctahedron(octa.centre, octa.radius)) {
        cells.push({
          kind: "cover-tet",
          group: octa.group,
          level: octa.level,
          vertices: vertices.map(toUnit),
        });
      }
    } else {
      cells.push({
        kind: "octa",
        group: octa.group,
        level: octa.level,
        vertices: octahedronVertices(octa.centre, octa.radius).map(toUnit),
      });
    }
  }

  return cells;
}

/** The first regular refinement (depth 1): 7 unit tets, 32 small tets, 24 small octas. */
export const REGULAR_CELLS = regularCells(1);

/** The 18 boundary edges of the truncated tetrahedron, in display coordinates. */
export const TRUNCATED_EDGES = (() => {
  const corners = [
    [0, 0, 0],
    [3, 3, 0],
    [3, 0, 3],
    [0, 3, 3],
  ];

  // near[x][y] is the truncated vertex one unit from corner x along edge xy.
  const near = corners.map((from) =>
    corners.map((to) => from.map((value, axis) => value + (to[axis] - value) / 3)),
  );

  const edges = [];

  // The six remaining edge segments of the original regular tetrahedron.
  for (let x = 0; x < 4; x += 1) {
    for (let y = x + 1; y < 4; y += 1) {
      edges.push([near[x][y], near[y][x]]);
    }
  }

  // The twelve edges of the four new triangular cut faces.
  for (let x = 0; x < 4; x += 1) {
    const others = [0, 1, 2, 3].filter((y) => y !== x);
    for (let a = 0; a < 3; a += 1) {
      for (let b = a + 1; b < 3; b += 1) {
        edges.push([near[x][others[a]], near[x][others[b]]]);
      }
    }
  }

  return edges.map(([a, b]) => [toUnit(a), toUnit(b)]);
})();
