import assert from "node:assert/strict";
import {
  OCTA_CENTRES,
  PIECES,
  REGULAR_CELLS,
  REGULAR_TETRAHEDRA,
  TRUNCATED_EDGES,
  refineOctahedron,
  regularCells,
  splitOctahedron,
  toUnit,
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

function pairDistances(vertices) {
  const distances = [];
  for (let i = 0; i < vertices.length; i += 1) {
    for (let j = i + 1; j < vertices.length; j += 1) {
      distances.push(length(vertices[i], vertices[j]));
    }
  }
  return distances.sort((a, b) => a - b);
}

// The big tetrahedron minus its four corner tetrahedra, in FCC coordinates:
//   2 <= x+y+z <= 6, 0 <= x+y-z, x-y+z, -x+y+z <= 4.
const insideTruncatedTetrahedron = ([x, y, z], eps = 0) =>
  x + y + z >= 2 - eps &&
  x + y + z <= 6 + eps &&
  x + y - z >= -eps &&
  x + y - z <= 4 + eps &&
  x - y + z >= -eps &&
  x - y + z <= 4 + eps &&
  -x + y + z >= -eps &&
  -x + y + z <= 4 + eps;

const toFCC = ([x, y, z]) => [x * Math.SQRT2 + 1.5, y * Math.SQRT2 + 1.5, z * Math.SQRT2 + 1.5];

// ---------------------------------------------------------------------------
// 23-tetrahedron split
// ---------------------------------------------------------------------------

assert.equal(REGULAR_TETRAHEDRA.length, 7);
assert.equal(OCTA_CENTRES.length, 4);
assert.equal(TRUNCATED_EDGES.length, 18);
assert.equal(PIECES.length, 23);
assert.equal(PIECES.filter((piece) => piece.kind === "regular").length, 7);
assert.equal(PIECES.filter((piece) => piece.kind === "split").length, 16);
for (const centre of OCTA_CENTRES) assert.equal(splitOctahedron(centre).length, 4);

const expectedVolume = Math.SQRT2 / 12;
for (const piece of PIECES) {
  assert.ok(Math.abs(signedVolume(piece.vertices) - expectedVolume) < 1e-12);
  const edges = pairDistances(piece.vertices);
  if (piece.kind === "regular") {
    for (const edge of edges) assert.ok(Math.abs(edge - 1) < 1e-12);
  } else {
    for (const edge of edges.slice(0, 5)) assert.ok(Math.abs(edge - 1) < 1e-12);
    assert.ok(Math.abs(edges[5] - Math.SQRT2) < 1e-12);
  }
}

const totalVolume = PIECES.reduce((sum, piece) => sum + signedVolume(piece.vertices), 0);
assert.ok(Math.abs(totalVolume - (23 * Math.SQRT2) / 12) < 1e-12);

for (const vertices of REGULAR_TETRAHEDRA) {
  for (const vertex of vertices) assert.ok(insideTruncatedTetrahedron(vertex));
}
for (const centre of OCTA_CENTRES) {
  for (const tetrahedron of splitOctahedron(centre)) {
    for (const vertex of tetrahedron) assert.ok(insideTruncatedTetrahedron(vertex));
  }
}

// ---------------------------------------------------------------------------
// Regular-cell refinement, including recursive levels
// ---------------------------------------------------------------------------

function checkRegularCell(cell) {
  const edge = 2 ** -cell.level;
  const distances = pairDistances(cell.vertices);

  if (cell.kind === "octa") {
    assert.equal(cell.vertices.length, 6);
    assert.equal(distances.length, 15);
    for (const value of distances.slice(0, 12)) assert.ok(Math.abs(value - edge) < 1e-12);
    for (const value of distances.slice(12)) {
      assert.ok(Math.abs(value - edge * Math.SQRT2) < 1e-12);
    }
    return octahedronVolume(cell.vertices);
  }

  assert.equal(cell.vertices.length, 4);
  for (const value of distances) assert.ok(Math.abs(value - edge) < 1e-12);
  return signedVolume(cell.vertices);
}

// Every unit octahedron splits into 8 half-edge regular tetrahedra and 6
// half-edge regular octahedra.
for (const centre of OCTA_CENTRES) {
  const refined = refineOctahedron(centre);
  assert.equal(refined.filter((cell) => cell.kind === "tet").length, 8);
  assert.equal(refined.filter((cell) => cell.kind === "octa").length, 6);
  for (const cell of refined) {
    const display = { ...cell, vertices: cell.vertices.map(toUnit), level: 1 };
    const volume = checkRegularCell(display);
    const edge = 0.5;
    const expected = cell.kind === "octa" ? (Math.SQRT2 / 3) * edge ** 3 : (Math.SQRT2 / 12) * edge ** 3;
    assert.ok(Math.abs(volume - expected) < 1e-12);
    for (const vertex of cell.vertices) assert.ok(insideTruncatedTetrahedron(vertex));
  }
}

const depthCounts = [];
const MAX_TEST_DEPTH = 4;

for (let depth = 0; depth <= MAX_TEST_DEPTH; depth += 1) {
  const cells = regularCells(depth);
  const expectedOctas = 4 * 6 ** depth;
  const expectedRefinedTets = (32 * (6 ** depth - 1)) / 5;

  assert.equal(cells.filter((cell) => cell.kind === "regular").length, 7);
  assert.equal(cells.filter((cell) => cell.kind === "tet").length, expectedRefinedTets);
  assert.equal(cells.filter((cell) => cell.kind === "octa").length, expectedOctas);
  assert.equal(cells.length, 7 + expectedRefinedTets + expectedOctas);
  depthCounts.push(cells.length);

  for (let level = 1; level <= depth; level += 1) {
    assert.equal(
      cells.filter((cell) => cell.kind === "tet" && cell.level === level).length,
      32 * 6 ** (level - 1),
    );
  }
  for (const cell of cells.filter((item) => item.kind === "octa")) {
    assert.equal(cell.level, depth);
  }

  let volume = 0;
  for (const cell of cells) {
    const cellVolume = checkRegularCell(cell);
    const edge = 2 ** -cell.level;
    const expected =
      cell.kind === "octa"
        ? (Math.SQRT2 / 3) * edge ** 3
        : (Math.SQRT2 / 12) * edge ** 3;
    assert.ok(Math.abs(cellVolume - expected) < 1e-15);
    volume += cellVolume;

    if (cell.kind === "regular") {
      assert.equal(cell.level, 0);
      assert.equal(cell.group, null);
    } else {
      assert.ok(Number.isInteger(cell.group) && cell.group >= 0 && cell.group < 4);
    }
    for (const vertex of cell.vertices) {
      assert.ok(insideTruncatedTetrahedron(toFCC(vertex), 1e-9));
    }
  }
  assert.ok(Math.abs(volume - (23 * Math.SQRT2) / 12) < 1e-9);
}

assert.equal(REGULAR_CELLS.length, 63);
assert.equal(depthCounts[1], 63);

console.log(
  `geometry ok: 23 split tetrahedra; regular refinement depths 0..${MAX_TEST_DEPTH}: ${depthCounts.join(", ")} cells`,
);
