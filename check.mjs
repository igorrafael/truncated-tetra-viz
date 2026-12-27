import assert from "node:assert/strict";
import {
  OCTA_CENTRES,
  PIECES,
  REGULAR_CELLS,
  REGULAR_TETRAHEDRA,
  TRUNCATED_EDGES,
  coverOctahedron,
  refineOctahedron,
  regularCells,
  shellOctahedron,
  splitOctahedron,
  toUnit,
  truncatedCoverOctahedron,
} from "./geometry.js";

const length = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

function pointInTetrahedron([a, b, c, d], p, eps = 1e-9) {
  const u = b.map((value, i) => value - a[i]);
  const v = c.map((value, i) => value - a[i]);
  const w = d.map((value, i) => value - a[i]);
  const q = p.map((value, i) => value - a[i]);
  const det = dot(u, cross(v, w));
  const alpha = dot(q, cross(v, w)) / det;
  const beta = dot(u, cross(q, w)) / det;
  const gamma = dot(u, cross(v, q)) / det;
  return (
    alpha >= -eps &&
    beta >= -eps &&
    gamma >= -eps &&
    alpha + beta + gamma <= 1 + eps
  );
}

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

function polyhedronVolume(vertices, faces) {
  const interior = [0, 1, 2].map(
    (axis) => vertices.reduce((sum, vertex) => sum + vertex[axis], 0) / vertices.length,
  );
  return faces.reduce(
    (sum, [ia, ib, ic]) =>
      sum + signedVolume([interior, vertices[ia], vertices[ib], vertices[ic]]),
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

// The eight face-based regular tetrahedra cover the octahedron, overlapping.
const coverCentre = [1, 1, 1];
const coverTets = coverOctahedron(coverCentre, 1);
assert.equal(coverTets.length, 8);
for (const tet of coverTets) {
  assert.ok(pointInTetrahedron(tet, coverCentre));
  const display = tet.map(toUnit);
  for (const value of pairDistances(display)) assert.ok(Math.abs(value - 1) < 1e-12);
  for (const vertex of tet) {
    const distance =
      Math.abs(vertex[0] - coverCentre[0]) +
      Math.abs(vertex[1] - coverCentre[1]) +
      Math.abs(vertex[2] - coverCentre[2]);
    assert.ok(distance <= 1 + 1e-12);
    assert.ok(insideTruncatedTetrahedron(vertex));
  }
}
for (let ix = -8; ix <= 8; ix += 1) {
  for (let iy = -8; iy <= 8; iy += 1) {
    for (let iz = -8; iz <= 8; iz += 1) {
      const offset = [ix / 8, iy / 8, iz / 8];
      if (Math.abs(offset[0]) + Math.abs(offset[1]) + Math.abs(offset[2]) > 1 + 1e-12) {
        continue;
      }
      const point = coverCentre.map((value, i) => value + offset[i]);
      assert.ok(
        coverTets.some((tet) => pointInTetrahedron(tet, point)),
        `uncovered octahedron point ${offset}`,
      );
    }
  }
}

// The equatorial-square truncation gives eight face pyramids that partition
// the octahedron exactly.
const equatorPieces = truncatedCoverOctahedron(coverCentre, 1, "equator");
assert.equal(equatorPieces.length, 8);
for (const piece of equatorPieces) {
  assert.equal(piece.vertices.length, 4);
  const display = piece.vertices.map(toUnit);
  const distances = pairDistances(display);
  assert.equal(distances.length, 6);
  for (const value of distances.slice(0, 3)) {
    assert.ok(Math.abs(value - Math.SQRT1_2) < 1e-12);
  }
  for (const value of distances.slice(3)) assert.ok(Math.abs(value - 1) < 1e-12);
  assert.ok(Math.abs(signedVolume(display) - Math.SQRT2 / 24) < 1e-12);
  for (const vertex of piece.vertices) assert.ok(insideTruncatedTetrahedron(vertex));
}

// The face-parallel hexagon-midplane cut leaves triangular frusta: two
// equilateral triangles (edges 1 and 1/2) and three isosceles trapezoids
// (bases 1 and 1/2, legs 1/2).
const hexPieces = truncatedCoverOctahedron(coverCentre, 1, "hex");
assert.equal(hexPieces.length, 8);
for (const piece of hexPieces) {
  assert.equal(piece.vertices.length, 6);
  assert.equal(piece.faces.length, 8);
  assert.equal(piece.edges.length, 9);
  const display = piece.vertices.map(toUnit);
  const edgeLengths = piece.edges
    .map(([ia, ib]) => length(display[ia], display[ib]))
    .sort((a, b) => a - b);
  for (const value of edgeLengths.slice(0, 6)) {
    assert.ok(Math.abs(value - 0.5) < 1e-12);
  }
  for (const value of edgeLengths.slice(6)) assert.ok(Math.abs(value - 1) < 1e-12);
  assert.ok(Math.abs(polyhedronVolume(display, piece.faces) - (7 * Math.SQRT2) / 96) < 1e-12);
  for (const vertex of piece.vertices) assert.ok(insideTruncatedTetrahedron(vertex));
}

// Culling against all four hexagon midplanes leaves 8 disjoint regular
// tetrahedra of edge 1/2: the octahedron centre plus the three edge midpoints
// of each face.
const cullPieces = truncatedCoverOctahedron(coverCentre, 1, "cullHex");
assert.equal(cullPieces.length, 8);
for (const piece of cullPieces) {
  assert.equal(piece.vertices.length, 4);
  const display = piece.vertices.map(toUnit);
  const distances = pairDistances(display);
  assert.equal(distances.length, 6);
  for (const value of distances) assert.ok(Math.abs(value - 0.5) < 1e-12);
  assert.ok(Math.abs(signedVolume(display) - Math.SQRT2 / 96) < 1e-12);
  for (const vertex of piece.vertices) assert.ok(insideTruncatedTetrahedron(vertex));
}

// The 32-tetrahedron surface shell: 8 central regular tets and 24 corner tets.
// With overlaps all 32 are regular; truncated, the corners become irregular
// tetrahedra but stay disjoint.
const shellOverlapPieces = shellOctahedron(coverCentre, 1);
assert.equal(shellOverlapPieces.length, 32);
for (const piece of shellOverlapPieces) {
  assert.equal(piece.vertices.length, 4);
  assert.equal(piece.regular, true);
  const display = piece.vertices.map(toUnit);
  for (const value of pairDistances(display)) assert.ok(Math.abs(value - 0.5) < 1e-12);
  assert.ok(Math.abs(signedVolume(display) - Math.SQRT2 / 96) < 1e-12);
  for (const vertex of piece.vertices) assert.ok(insideTruncatedTetrahedron(vertex));
}

const shellTruncPieces = shellOctahedron(coverCentre, 1, { truncated: true });
assert.equal(shellTruncPieces.length, 32);
assert.equal(shellTruncPieces.filter((piece) => piece.regular).length, 8);
assert.equal(shellTruncPieces.filter((piece) => !piece.regular).length, 24);
for (const piece of shellTruncPieces) {
  assert.equal(piece.vertices.length, 4);
  const display = piece.vertices.map(toUnit);
  const distances = pairDistances(display);
  if (piece.regular) {
    for (const value of distances) assert.ok(Math.abs(value - 0.5) < 1e-12);
    assert.ok(Math.abs(signedVolume(display) - Math.SQRT2 / 96) < 1e-12);
  } else {
    assert.ok(Math.abs(distances[0] - Math.sqrt(13) / 10) < 1e-12);
    assert.ok(Math.abs(distances[1] - Math.sqrt(13) / 10) < 1e-12);
    assert.ok(Math.abs(distances[2] - (3 * Math.SQRT2) / 10) < 1e-12);
    for (const value of distances.slice(3)) assert.ok(Math.abs(value - 0.5) < 1e-12);
    assert.ok(Math.abs(signedVolume(display) - Math.SQRT2 / 160) < 1e-12);
  }
  for (const vertex of piece.vertices) assert.ok(insideTruncatedTetrahedron(vertex));
}

const shellExposed = shellOctahedron(coverCentre, 1, { exposedOnly: true });
assert.equal(shellExposed.length, 16);
const shellTruncExposed = shellOctahedron(coverCentre, 1, {
  truncated: true,
  exposedOnly: true,
});
assert.equal(shellTruncExposed.length, 16);
assert.equal(shellTruncExposed.filter((piece) => piece.regular).length, 4);
assert.equal(shellTruncExposed.filter((piece) => !piece.regular).length, 12);

const shellAdaptiveExposed = shellOctahedron(coverCentre, 1, {
  truncated: true,
  adaptive: true,
  exposedOnly: true,
});
assert.equal(shellAdaptiveExposed.length, 16);
assert.equal(shellAdaptiveExposed.filter((piece) => piece.clip === 0).length, 7);
assert.equal(shellAdaptiveExposed.filter((piece) => piece.clip === 2).length, 9);
assert.equal(shellAdaptiveExposed.filter((piece) => piece.regular).length, 7);

const depthCounts = [];
const coverDepthCounts = [];
const truncatedDepthCounts = [];
const culledDepthCounts = [];
const shellDepthCounts = [];
const MAX_TEST_DEPTH = 4;
const TETRA_VOLUME_PER_EDGE_CUBED = Math.SQRT2 / 12;
const hullVolume = (23 * Math.SQRT2) / 12;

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
        : TETRA_VOLUME_PER_EDGE_CUBED * edge ** 3;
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
  assert.ok(Math.abs(volume - hullVolume) < 1e-9);

  // Covering each residual octahedron with its 8 face-based regular
  // tetrahedra adds 32 * 6^depth regular cells and an overlap excess equal to
  // the residual octahedron volume.
  const coverCells = regularCells(depth, { coverOctas: true });
  const expectedCoverTets = 8 * expectedOctas;
  assert.equal(coverCells.filter((cell) => cell.kind === "regular").length, 7);
  assert.equal(coverCells.filter((cell) => cell.kind === "tet").length, expectedRefinedTets);
  assert.equal(coverCells.filter((cell) => cell.kind === "octa").length, 0);
  assert.equal(coverCells.filter((cell) => cell.kind === "cover-tet").length, expectedCoverTets);
  assert.equal(coverCells.length, 7 + expectedRefinedTets + expectedCoverTets);
  coverDepthCounts.push(coverCells.length);

  for (const cell of coverCells.filter((item) => item.kind === "cover-tet")) {
    assert.equal(cell.level, depth);
  }
  for (let group = 0; group < 4; group += 1) {
    assert.equal(
      coverCells.filter((cell) => cell.kind === "cover-tet" && cell.group === group).length,
      8 * 6 ** depth,
    );
  }

  let coverVolume = 0;
  for (const cell of coverCells) {
    const cellVolume = checkRegularCell(cell);
    const edge = 2 ** -cell.level;
    const expected = TETRA_VOLUME_PER_EDGE_CUBED * edge ** 3;
    assert.ok(Math.abs(cellVolume - expected) < 1e-15);
    coverVolume += cellVolume;
    for (const vertex of cell.vertices) {
      assert.ok(insideTruncatedTetrahedron(toFCC(vertex), 1e-9));
    }
  }
  const overlapVolume = 16 * (3 / 4) ** depth * TETRA_VOLUME_PER_EDGE_CUBED;
  assert.ok(Math.abs(coverVolume - (hullVolume + overlapVolume)) < 1e-9);

  // Equatorial-square truncation: 8 disjoint face pyramids per residual
  // octahedron, volume = octahedron volume, no overlap.
  const equatorCells = regularCells(depth, { truncate: "equator" });
  const expectedTruncatedPieces = 8 * expectedOctas;
  assert.equal(equatorCells.filter((cell) => cell.kind === "regular").length, 7);
  assert.equal(equatorCells.filter((cell) => cell.kind === "tet").length, expectedRefinedTets);
  assert.equal(equatorCells.filter((cell) => cell.kind === "octa").length, 0);
  assert.equal(equatorCells.filter((cell) => cell.kind === "cover-tet").length, 0);
  assert.equal(equatorCells.filter((cell) => cell.kind === "trunc-tet").length, expectedTruncatedPieces);
  assert.equal(equatorCells.length, 7 + expectedRefinedTets + expectedTruncatedPieces);
  truncatedDepthCounts.push(equatorCells.length);

  let equatorVolume = 0;
  for (const cell of equatorCells) {
    const edge = 2 ** -cell.level;
    let cellVolume;
    if (cell.kind === "trunc-tet") {
      assert.equal(cell.level, depth);
      assert.equal(cell.vertices.length, 4);
      assert.ok(Number.isInteger(cell.group) && cell.group >= 0 && cell.group < 4);
      const distances = pairDistances(cell.vertices);
      assert.equal(distances.length, 6);
      for (const value of distances.slice(0, 3)) {
        assert.ok(Math.abs(value - edge / Math.SQRT2) < 1e-12);
      }
      for (const value of distances.slice(3)) assert.ok(Math.abs(value - edge) < 1e-12);
      cellVolume = signedVolume(cell.vertices);
      assert.ok(Math.abs(cellVolume - (Math.SQRT2 / 24) * edge ** 3) < 1e-15);
    } else {
      cellVolume = checkRegularCell(cell);
      const expected = TETRA_VOLUME_PER_EDGE_CUBED * edge ** 3;
      assert.ok(Math.abs(cellVolume - expected) < 1e-15);
    }
    equatorVolume += cellVolume;
    for (const vertex of cell.vertices) {
      assert.ok(insideTruncatedTetrahedron(toFCC(vertex), 1e-9));
    }
  }
  for (let group = 0; group < 4; group += 1) {
    assert.equal(
      equatorCells.filter((cell) => cell.kind === "trunc-tet" && cell.group === group).length,
      8 * 6 ** depth,
    );
  }
  assert.ok(Math.abs(equatorVolume - hullVolume) < 1e-9);

  // Face-parallel hexagon-midplane truncation: 8 triangular frusta per
  // residual octahedron; volume 7/8 of the cover tetrahedron, so the frus-
  // ta cover the octahedron and leave overlap excess 3/4 of its volume.
  const hexCells = regularCells(depth, { truncate: "hex" });
  assert.equal(hexCells.filter((cell) => cell.kind === "regular").length, 7);
  assert.equal(hexCells.filter((cell) => cell.kind === "tet").length, expectedRefinedTets);
  assert.equal(hexCells.filter((cell) => cell.kind === "octa").length, 0);
  assert.equal(hexCells.filter((cell) => cell.kind === "cover-tet").length, 0);
  assert.equal(hexCells.filter((cell) => cell.kind === "trunc-frustum").length, expectedTruncatedPieces);
  assert.equal(hexCells.length, 7 + expectedRefinedTets + expectedTruncatedPieces);

  let hexVolume = 0;
  for (const cell of hexCells) {
    const edge = 2 ** -cell.level;
    let cellVolume;
    if (cell.kind === "trunc-frustum") {
      assert.equal(cell.level, depth);
      assert.equal(cell.vertices.length, 6);
      assert.equal(cell.faces.length, 8);
      assert.equal(cell.edges.length, 9);
      assert.ok(Number.isInteger(cell.group) && cell.group >= 0 && cell.group < 4);
      const edgeLengths = cell.edges
        .map(([ia, ib]) => length(cell.vertices[ia], cell.vertices[ib]))
        .sort((a, b) => a - b);
      for (const value of edgeLengths.slice(0, 6)) {
        assert.ok(Math.abs(value - edge / 2) < 1e-12);
      }
      for (const value of edgeLengths.slice(6)) assert.ok(Math.abs(value - edge) < 1e-12);
      cellVolume = polyhedronVolume(cell.vertices, cell.faces);
      assert.ok(
        Math.abs(cellVolume - (7 * TETRA_VOLUME_PER_EDGE_CUBED * edge ** 3) / 8) < 1e-15,
      );
    } else {
      cellVolume = checkRegularCell(cell);
      const expected = TETRA_VOLUME_PER_EDGE_CUBED * edge ** 3;
      assert.ok(Math.abs(cellVolume - expected) < 1e-15);
    }
    hexVolume += cellVolume;
    for (const vertex of cell.vertices) {
      assert.ok(insideTruncatedTetrahedron(toFCC(vertex), 1e-9));
    }
  }
  for (let group = 0; group < 4; group += 1) {
    assert.equal(
      hexCells.filter((cell) => cell.kind === "trunc-frustum" && cell.group === group).length,
      8 * 6 ** depth,
    );
  }
  const hexOverlapVolume = 12 * (3 / 4) ** depth * TETRA_VOLUME_PER_EDGE_CUBED;
  assert.ok(Math.abs(hexVolume - (hullVolume + hexOverlapVolume)) < 1e-9);

  // All four hexagon midplanes cull each cover tetrahedron to 8 disjoint
  // half-edge regular tetrahedra per residual octahedron. The remaining 3/4
  // of each octahedron is empty (six half-edge octahedral gaps).
  const cullCells = regularCells(depth, { truncate: "cullHex" });
  assert.equal(cullCells.filter((cell) => cell.kind === "regular").length, 7);
  assert.equal(cullCells.filter((cell) => cell.kind === "tet").length, expectedRefinedTets);
  assert.equal(cullCells.filter((cell) => cell.kind === "octa").length, 0);
  assert.equal(cullCells.filter((cell) => cell.kind === "cull-tet").length, expectedTruncatedPieces);
  assert.equal(cullCells.length, 7 + expectedRefinedTets + expectedTruncatedPieces);
  culledDepthCounts.push(cullCells.length);

  let cullVolume = 0;
  for (const cell of cullCells) {
    const cellVolume = checkRegularCell(cell);
    const edge = 2 ** -cell.level;
    const expected = TETRA_VOLUME_PER_EDGE_CUBED * edge ** 3;
    assert.ok(Math.abs(cellVolume - expected) < 1e-15);
    cullVolume += cellVolume;
    if (cell.kind === "cull-tet") {
      assert.equal(cell.level, depth + 1);
      assert.ok(Number.isInteger(cell.group) && cell.group >= 0 && cell.group < 4);
    }
    for (const vertex of cell.vertices) {
      assert.ok(insideTruncatedTetrahedron(toFCC(vertex), 1e-9));
    }
  }
  for (let group = 0; group < 4; group += 1) {
    assert.equal(
      cullCells.filter((cell) => cell.kind === "cull-tet" && cell.group === group).length,
      8 * 6 ** depth,
    );
  }
  const emptyVolume = 12 * (3 / 4) ** depth * TETRA_VOLUME_PER_EDGE_CUBED;
  assert.ok(Math.abs(cullVolume - (hullVolume - emptyVolume)) < 1e-9);

  // Surface-shell views: only exposed outer-hull octahedron faces generate
  // the 4 half-edge tetrahedra of the shell. There are 16 * 3^depth exposed
  // faces: 64 * 3^depth shell pieces.
  const exposedFaces = 16 * 3 ** depth;
  const expectedShell = 4 * exposedFaces;
  const shellEdge = 2 ** -(depth + 1);
  const shellCells = regularCells(depth, { shell: "overlap" });
  assert.equal(shellCells.filter((cell) => cell.kind === "regular").length, 7);
  assert.equal(shellCells.filter((cell) => cell.kind === "tet").length, expectedRefinedTets);
  assert.equal(shellCells.filter((cell) => cell.kind === "shell-tet").length, expectedShell);
  assert.equal(shellCells.slice(-expectedShell).every((cell) => cell.level === depth + 1), true);
  shellDepthCounts.push(shellCells.length);
  let shellVolume = 0;
  for (const cell of shellCells) {
    const edge = 2 ** -cell.level;
    const cellVolume = checkRegularCell(cell);
    assert.ok(Math.abs(cellVolume - TETRA_VOLUME_PER_EDGE_CUBED * edge ** 3) < 1e-15);
    shellVolume += cellVolume;
    for (const vertex of cell.vertices) {
      assert.ok(insideTruncatedTetrahedron(toFCC(vertex), 1e-9));
    }
  }
  for (let group = 0; group < 4; group += 1) {
    assert.equal(
      shellCells.filter((cell) => cell.kind === "shell-tet" && cell.group === group).length,
      16 * 3 ** depth,
    );
  }
  const baseVolume = hullVolume - 16 * (3 / 4) ** depth * TETRA_VOLUME_PER_EDGE_CUBED;
  const expectedShellVolume = expectedShell * TETRA_VOLUME_PER_EDGE_CUBED * shellEdge ** 3;
  assert.ok(Math.abs(shellVolume - (baseVolume + expectedShellVolume)) < 1e-9);

  const shellTruncCells = regularCells(depth, { shell: "truncated" });
  assert.equal(shellTruncCells.filter((cell) => cell.kind === "regular").length, 7);
  assert.equal(shellTruncCells.filter((cell) => cell.kind === "tet").length, expectedRefinedTets);
  assert.equal(shellTruncCells.filter((cell) => cell.kind === "shell-trunc-tet").length, expectedShell);
  let truncCentral = 0;
  let truncCorner = 0;
  let shellTruncVolume = 0;
  for (const cell of shellTruncCells) {
    const edge = 2 ** -cell.level;
    let cellVolume;
    if (cell.kind === "shell-trunc-tet") {
      assert.equal(cell.level, depth + 1);
      assert.ok(Number.isInteger(cell.group) && cell.group >= 0 && cell.group < 4);
      const distances = pairDistances(cell.vertices);
      if (Math.abs(distances[0] - edge) < 1e-12) {
        truncCentral += 1;
        cellVolume = signedVolume(cell.vertices);
        assert.ok(Math.abs(cellVolume - TETRA_VOLUME_PER_EDGE_CUBED * edge ** 3) < 1e-15);
      } else {
        truncCorner += 1;
        assert.ok(Math.abs(distances[0] - (Math.sqrt(13) / 5) * edge) < 1e-12);
        assert.ok(Math.abs(distances[1] - (Math.sqrt(13) / 5) * edge) < 1e-12);
        assert.ok(Math.abs(distances[2] - ((3 * Math.SQRT2) / 5) * edge) < 1e-12);
        for (const value of distances.slice(3)) assert.ok(Math.abs(value - edge) < 1e-12);
        cellVolume = signedVolume(cell.vertices);
        assert.ok(
          Math.abs(cellVolume - (3 / 5) * TETRA_VOLUME_PER_EDGE_CUBED * edge ** 3) < 1e-15,
        );
      }
    } else {
      cellVolume = checkRegularCell(cell);
      assert.ok(Math.abs(cellVolume - TETRA_VOLUME_PER_EDGE_CUBED * edge ** 3) < 1e-15);
    }
    shellTruncVolume += cellVolume;
    for (const vertex of cell.vertices) {
      assert.ok(insideTruncatedTetrahedron(toFCC(vertex), 1e-9));
    }
  }
  assert.equal(truncCentral, exposedFaces);
  assert.equal(truncCorner, 3 * exposedFaces);
  for (let group = 0; group < 4; group += 1) {
    const groupCells = shellTruncCells.filter(
      (cell) => cell.kind === "shell-trunc-tet" && cell.group === group,
    );
    assert.equal(groupCells.length, 16 * 3 ** depth);
  }
  const shellTruncShellVolume =
    (14 / 5) * exposedFaces * TETRA_VOLUME_PER_EDGE_CUBED * shellEdge ** 3;
  assert.ok(Math.abs(shellTruncVolume - (baseVolume + shellTruncShellVolume)) < 1e-9);

  // Conditional truncation: cut only for exposed-face shell geometry that
  // actually exists around the same octahedron vertex.
  const adaptiveCells = regularCells(depth, { shell: "truncatedExisting" });
  assert.equal(adaptiveCells.filter((cell) => cell.kind === "regular").length, 7);
  assert.equal(adaptiveCells.filter((cell) => cell.kind === "tet").length, expectedRefinedTets);
  const adaptiveShellCells = adaptiveCells.filter(
    (cell) => cell.kind === "shell-trunc-existing-tet",
  );
  assert.equal(adaptiveShellCells.length, expectedShell);
  const adaptiveClip1 = 48 * (2 ** depth - 1);
  const adaptiveClip2 = 36;
  const adaptiveClip0 = expectedShell - adaptiveClip1 - adaptiveClip2;
  let observedClip0 = 0;
  let observedClip1 = 0;
  let observedClip2 = 0;
  let adaptiveVolume = 0;
  for (const cell of adaptiveCells) {
    const edge = 2 ** -cell.level;
    let cellVolume;
    if (cell.kind === "shell-trunc-existing-tet") {
      assert.equal(cell.level, depth + 1);
      assert.ok(Number.isInteger(cell.group) && cell.group >= 0 && cell.group < 4);
      const distances = pairDistances(cell.vertices);
      if (cell.clip === 0) {
        observedClip0 += 1;
        cellVolume = checkRegularCell(cell);
        assert.ok(Math.abs(cellVolume - TETRA_VOLUME_PER_EDGE_CUBED * edge ** 3) < 1e-15);
      } else if (cell.clip === 1) {
        observedClip1 += 1;
        assert.ok(Math.abs(distances[0] - (3 / 4) * edge) < 1e-12);
        assert.ok(Math.abs(distances[1] - (Math.sqrt(13) / 4) * edge) < 1e-12);
        assert.ok(Math.abs(distances[2] - (Math.sqrt(13) / 4) * edge) < 1e-12);
        for (const value of distances.slice(3)) assert.ok(Math.abs(value - edge) < 1e-12);
        cellVolume = signedVolume(cell.vertices);
        assert.ok(
          Math.abs(cellVolume - (3 / 4) * TETRA_VOLUME_PER_EDGE_CUBED * edge ** 3) < 1e-15,
        );
      } else {
        assert.equal(cell.clip, 2);
        observedClip2 += 1;
        assert.ok(Math.abs(distances[0] - (Math.sqrt(13) / 5) * edge) < 1e-12);
        assert.ok(Math.abs(distances[1] - (Math.sqrt(13) / 5) * edge) < 1e-12);
        assert.ok(Math.abs(distances[2] - ((3 * Math.SQRT2) / 5) * edge) < 1e-12);
        for (const value of distances.slice(3)) assert.ok(Math.abs(value - edge) < 1e-12);
        cellVolume = signedVolume(cell.vertices);
        assert.ok(
          Math.abs(cellVolume - (3 / 5) * TETRA_VOLUME_PER_EDGE_CUBED * edge ** 3) < 1e-15,
        );
      }
    } else {
      cellVolume = checkRegularCell(cell);
      assert.ok(Math.abs(cellVolume - TETRA_VOLUME_PER_EDGE_CUBED * edge ** 3) < 1e-15);
    }
    adaptiveVolume += cellVolume;
    for (const vertex of cell.vertices) {
      assert.ok(insideTruncatedTetrahedron(toFCC(vertex), 1e-9));
    }
  }
  assert.equal(observedClip0, adaptiveClip0);
  assert.equal(observedClip1, adaptiveClip1);
  assert.equal(observedClip2, adaptiveClip2);
  for (let group = 0; group < 4; group += 1) {
    assert.equal(
      adaptiveShellCells.filter((cell) => cell.group === group).length,
      16 * 3 ** depth,
    );
  }
  const adaptiveShellVolume =
    (adaptiveClip0 + (3 / 4) * adaptiveClip1 + (3 / 5) * adaptiveClip2) *
    TETRA_VOLUME_PER_EDGE_CUBED *
    shellEdge ** 3;
  assert.ok(Math.abs(adaptiveVolume - (baseVolume + adaptiveShellVolume)) < 1e-9);
}

assert.equal(REGULAR_CELLS.length, 63);
assert.equal(depthCounts[1], 63);

console.log(
  `geometry ok: 23 split tetrahedra; regular refinement depths 0..${MAX_TEST_DEPTH}: ${depthCounts.join(", ")} cells; covered depths 0..${MAX_TEST_DEPTH}: ${coverDepthCounts.join(", ")} tetrahedra; truncated cover depths 0..${MAX_TEST_DEPTH}: ${truncatedDepthCounts.join(", ")} cells; culled cover depths 0..${MAX_TEST_DEPTH}: ${culledDepthCounts.join(", ")} regular tetrahedra; shell depths 0..${MAX_TEST_DEPTH}: ${shellDepthCounts.join(", ")} tetrahedra`,
);
