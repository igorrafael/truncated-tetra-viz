// Geometry for the 23-tetrahedron dissection of the unit-edge truncated tetrahedron.
//
// Work first in FCC coordinates: integer points (x, y, z) with x + y + z even.
// Nearest-neighbour distance is sqrt(2). The cell data below comes from the
// regular tetrahedron with corners A=(0,0,0), B=(3,3,0), C=(3,0,3), D=(0,3,3).
// Its unit tetrahedral-octahedral subdivision has 11 tetrahedra and 4 octahedra.
// Removing the four corner tetrahedra leaves 7 tetrahedra and 4 octahedra:
// the truncated tetrahedron. Each octahedron is then split along its x-diagonal.

const SQRT2 = Math.SQRT2;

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
      kind: "octa",
      group: octahedron,
      index,
      vertices: vertices.map(toUnit),
    })),
  ),
];

/**
 * Refine a unit octahedron into regular cells of half the edge length.
 *
 * It becomes 8 regular tetrahedra (one on each face, apex at the centre) and
 * 6 regular octahedra (one at each original vertex). In FCC coordinates the
 * new vertices are edge midpoints, so they have half-integer coordinates.
 */
export function refineOctahedron([cx, cy, cz]) {
  const centre = [cx, cy, cz];
  const cells = [];

  // Eight small regular tetrahedra, one for each combination of face signs.
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const vx = [cx + sx, cy, cz];
        const vy = [cx, cy + sy, cz];
        const vz = [cx, cy, cz + sz];
        const mid = (a, b) => a.map((value, axis) => (value + b[axis]) / 2);
        cells.push({
          kind: "small-tet",
          vertices: [centre, mid(vx, vy), mid(vx, vz), mid(vy, vz)],
        });
      }
    }
  }

  // Six small regular octahedra, one at each original vertex. Vertex order is
  // [ +axis, -axis, +second, -second, +third, -third ] around the small centre.
  const directions = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  for (const direction of directions) {
    const smallCentre = [cx + direction[0] / 2, cy + direction[1] / 2, cz + direction[2] / 2];
    const axis = direction.findIndex((value) => value !== 0);
    const others = [0, 1, 2].filter((index) => index !== axis);
    const axes = [direction, [0, 0, 0], [0, 0, 0]];
    axes[1][others[0]] = 1;
    axes[2][others[1]] = 1;
    const vertices = axes.flatMap((vector) => [
      smallCentre.map((value, index) => value + vector[index] / 2),
      smallCentre.map((value, index) => value - vector[index] / 2),
    ]);
    cells.push({ kind: "small-octa", vertices });
  }

  return cells;
}

/** The regular-cell refinement: 7 unit tetrahedra plus 4 refined octahedra. */
export const REGULAR_CELLS = [
  ...REGULAR_TETRAHEDRA.map((vertices, index) => ({
    kind: "regular",
    group: null,
    index,
    vertices: vertices.map(toUnit),
  })),
  ...OCTA_CENTRES.flatMap((centre, octahedron) =>
    refineOctahedron(centre).map((cell, index) => ({
      kind: cell.kind,
      group: octahedron,
      index,
      vertices: cell.vertices.map(toUnit),
    })),
  ),
];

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
