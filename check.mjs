import assert from "node:assert/strict";
import {
  OCTA_CENTRES,
  PIECES,
  REGULAR_TETRAHEDRA,
  TRUNCATED_EDGES,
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

console.log("geometry ok: 23 equal-volume tetrahedra; 7 regular + 16 split-octahedron pieces");
