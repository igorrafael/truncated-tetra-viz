import assert from "node:assert/strict";
import {
  OCTA_CENTRES,
  PIECES,
  REGULAR_CELLS,
  REGULAR_TETRAHEDRA,
  TRUNCATED_EDGES,
  refineOctahedron,
  splitOctahedron,
} from "./geometry.js";

const length = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function signedVolume([a, b, c, d]) {
  const ab = b.map((value, i) => value - a[i]);
  const ac = c.map((value, i) => value - a[i]);
  const ad = d.map((value, i) => value - a[i]);
  const cross = [
    ac[1] * ad[2] - ac[2] * ad[1],
    ac[2] * ad[0] - ac[0] * ad[2],
    ac[0] * ad[1] - ac[1] * ad[0],
  ];
  return Math.abs(ab[0] * cross[0] + ab[1] * cross[1] + ab[2] * cross[2]) / 6;
}

assert.equal(REGULAR_TETRAHEDRA.length, 7);
assert.equal(OCTA_CENTRES.length, 4);
assert.equal(TRUNCATED_EDGES.length, 18);
assert.equal(PIECES.length, 23);
assert.equal(PIECES.filter((piece) => piece.kind === "octa").length, 16);
for (const centre of OCTA_CENTRES) assert.equal(splitOctahedron(centre).length, 4);

const expectedVolume = Math.SQRT2 / 12;
for (const piece of PIECES) {
  assert.ok(Math.abs(signedVolume(piece.vertices) - expectedVolume) < 1e-12);
  const edges = [];
  for (let i = 0; i < 4; i += 1) {
    for (let j = i + 1; j < 4; j += 1) edges.push(length(piece.vertices[i], piece.vertices[j]));
  }
  edges.sort((a, b) => a - b);
  if (piece.kind === "regular") {
    for (const edge of edges) assert.ok(Math.abs(edge - 1) < 1e-12);
  } else {
    for (const edge of edges.slice(0, 5)) assert.ok(Math.abs(edge - 1) < 1e-12);
    assert.ok(Math.abs(edges[5] - Math.SQRT2) < 1e-12);
  }
}

const totalVolume = PIECES.reduce((sum, piece) => sum + signedVolume(piece.vertices), 0);
assert.ok(Math.abs(totalVolume - (23 * Math.SQRT2) / 12) < 1e-12);

// Every piece must lie inside the truncated tetrahedron. In FCC coordinates
// that is the big tetrahedron minus its four corner tetrahedra:
//   2 <= x+y+z <= 6,
//   0 <= x+y-z, x-y+z, -x+y+z <= 4.
const insideTruncatedTetrahedron = ([x, y, z]) =>
  x + y + z >= 2 &&
  x + y + z <= 6 &&
  x + y - z >= 0 &&
  x + y - z <= 4 &&
  x - y + z >= 0 &&
  x - y + z <= 4 &&
  -x + y + z >= 0 &&
  -x + y + z <= 4;

for (const vertices of REGULAR_TETRAHEDRA) {
  for (const vertex of vertices) assert.ok(insideTruncatedTetrahedron(vertex));
}
for (const centre of OCTA_CENTRES) {
  for (const tetrahedron of splitOctahedron(centre)) {
    for (const vertex of tetrahedron) assert.ok(insideTruncatedTetrahedron(vertex));
  }
}

// Regular-cell refinement: every octahedron splits into 8 regular small
// tetrahedra and 6 regular small octahedra, all of edge 1/2.
assert.equal(REGULAR_CELLS.length, 63);
assert.equal(REGULAR_CELLS.filter((cell) => cell.kind === "regular").length, 7);
assert.equal(REGULAR_CELLS.filter((cell) => cell.kind === "small-tet").length, 32);
assert.equal(REGULAR_CELLS.filter((cell) => cell.kind === "small-octa").length, 24);

const octaFaces = [
  [0, 2, 4],
  [0, 2, 5],
  [0, 3, 4],
  [0, 3, 5],
  [1, 2, 4],
  [1, 2, 5],
  [1, 3, 4],
  [1, 3, 5],
];

function octahedronVolume(vertices) {
  const centre = [0, 1, 2].map((axis) => vertices.reduce((sum, v) => sum + v[axis], 0) / 6);
  return octaFaces.reduce(
    (sum, [ia, ib, ic]) => sum + signedVolume([centre, vertices[ia], vertices[ib], vertices[ic]]),
    0,
  );
}

const smallTetVolume = Math.SQRT2 / 96;
const smallOctaVolume = Math.SQRT2 / 24;
let regularCellVolume = 0;

for (const cell of REGULAR_CELLS) {
  const pairDistances = [];
  for (let i = 0; i < cell.vertices.length; i += 1) {
    for (let j = i + 1; j < cell.vertices.length; j += 1) {
      pairDistances.push(length(cell.vertices[i], cell.vertices[j]));
    }
  }
  pairDistances.sort((a, b) => a - b);

  if (cell.kind === "regular") {
    for (const edge of pairDistances) assert.ok(Math.abs(edge - 1) < 1e-12);
    regularCellVolume += signedVolume(cell.vertices);
  } else if (cell.kind === "small-tet") {
    for (const edge of pairDistances) assert.ok(Math.abs(edge - 0.5) < 1e-12);
    regularCellVolume += signedVolume(cell.vertices);
  } else {
    assert.equal(pairDistances.length, 15);
    for (const edge of pairDistances.slice(0, 12)) assert.ok(Math.abs(edge - 0.5) < 1e-12);
    for (const diagonal of pairDistances.slice(12)) {
      assert.ok(Math.abs(diagonal - Math.SQRT1_2) < 1e-12);
    }
    regularCellVolume += octahedronVolume(cell.vertices);
  }
}

assert.ok(Math.abs(regularCellVolume - (23 * Math.SQRT2) / 12) < 1e-12);

for (const centre of OCTA_CENTRES) {
  const refined = refineOctahedron(centre);
  assert.equal(refined.filter((cell) => cell.kind === "small-tet").length, 8);
  assert.equal(refined.filter((cell) => cell.kind === "small-octa").length, 6);
  for (const cell of refined) {
    for (const vertex of cell.vertices) assert.ok(insideTruncatedTetrahedron(vertex));
  }
}

console.log(
  "geometry ok: 23 split tetrahedra; regular refinement has 7 unit tets + 32 small tets + 24 small octas",
);
