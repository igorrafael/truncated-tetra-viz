import * as THREE from "three";
import { OrbitControls } from "./vendor/OrbitControls.js";
import { PIECES, TRUNCATED_EDGES, regularCells } from "./geometry.js";

const TETRA_COLOR = "#35c9b6";
const OCTA_COLOR = "#ffb347";
const COVER_COLOR = "#ff8a5c";
const SPLIT_COLORS = ["#ffb347", "#ff6b6b", "#b18cff", "#f2d45c"];
const EDGE_COLOR = "#071018";
const SPREAD = 2.4;
const FOV = 40;
const MAX_REFINEMENT = 4;
const CAMERA_DIRECTION = new THREE.Vector3(2.85, 2.05, 3.35).normalize();
const DESKTOP_DISTANCE = 5.6;
const MOBILE_DISTANCE = 8.4;

const TETRA_FACES = [
  [0, 1, 2],
  [0, 1, 3],
  [0, 2, 3],
  [1, 2, 3],
];
const OCTA_FACES = [
  [0, 2, 4],
  [0, 2, 5],
  [0, 3, 4],
  [0, 3, 5],
  [1, 2, 4],
  [1, 2, 5],
  [1, 3, 4],
  [1, 3, 5],
];

// Regular mode colors by role: the base regular tetrahedra (7 unit ones and
// all refined ones) are teal, regular octahedra are amber, and the overlapping
// cover tetrahedra replacing octahedra are coral. The 23-tet split keeps its
// four source-octahedron colors.
const COLOR_BY_KEY = new Map([
  ["tet", new THREE.Color(TETRA_COLOR)],
  ["octa", new THREE.Color(OCTA_COLOR)],
  ["cover", new THREE.Color(COVER_COLOR)],
  ...SPLIT_COLORS.map((hex, group) => [`split-${group}`, new THREE.Color(hex)]),
]);

function visualKey(cell) {
  if (cell.kind === "octa") return "octa";
  if (
    cell.kind === "cover-tet" ||
    cell.kind === "trunc-tet" ||
    cell.kind === "trunc-frustum" ||
    cell.kind === "cull-tet" ||
    cell.kind === "shell-tet" ||
    cell.kind === "shell-trunc-tet" ||
    cell.kind === "shell-trunc-existing-tet"
  ) {
    return "cover";
  }
  if (cell.kind === "split") return `split-${cell.group % SPLIT_COLORS.length}`;
  return "tet";
}

const SPLIT_COPY = {
  title: "23 equal-volume tetrahedra",
  lede: "From a regular tetrahedron of edge 3: remove four corner tetrahedra, leave 7 tetrahedra and 4 octahedra, then split each octahedron along a long diagonal.",
  stats: [
    ["7", "regular tetrahedra"],
    ["4", "octahedra → 16 tetrahedra"],
    ["23", "equal-volume pieces"],
  ],
  note: 'Each piece has volume <span class="math">√2 / 12</span>. The 16 split-octahedron pieces have five unit edges and one edge of length <span class="math">√2</span>.',
  triangleNote:
    "Each regular tetrahedron has 4 equilateral faces. Each split-octahedron tetrahedron has 2 equilateral and 2 right-isosceles faces.",
  documentTitle: "Truncated tetrahedron · 23-tetrahedron dissection",
};

function formatCount(value) {
  return value.toLocaleString("en-US");
}

function regularCopy(depth, cells, residualMode = "octa") {
  const unitTets = 7;
  let octas = 0;
  let refinedTets = 0;
  let coverTets = 0;
  let truncTets = 0;
  let truncFrusta = 0;
  let cullTets = 0;
  let shellTets = 0;
  let shellTruncTets = 0;
  let shellTruncExistingTets = 0;
  for (const cell of cells) {
    if (cell.kind === "octa") octas += 1;
    else if (cell.kind === "tet") refinedTets += 1;
    else if (cell.kind === "cover-tet") coverTets += 1;
    else if (cell.kind === "trunc-tet") truncTets += 1;
    else if (cell.kind === "trunc-frustum") truncFrusta += 1;
    else if (cell.kind === "cull-tet") cullTets += 1;
    else if (cell.kind === "shell-tet") shellTets += 1;
    else if (cell.kind === "shell-trunc-tet") shellTruncTets += 1;
    else if (cell.kind === "shell-trunc-existing-tet") shellTruncExistingTets += 1;
  }
  const baseTets = unitTets + refinedTets;
  const sourceOctas = octas || (coverTets || truncTets || truncFrusta || cullTets) / 8;
  const denominator = 2 ** depth;

  if (residualMode === "shellOverlap") {
    const total = cells.length;
    const shellEdge = `1 / ${2 * denominator}`;
    const exposedFaces = shellTets / 4;
    return {
      title: `${formatCount(total)} regular tetrahedra`,
      lede: "Erect a regular tetrahedron on each of the 4 half-size triangles of every exposed residual-octahedron face. Internal faces get no geometry; the shell overlaps across exposed octahedron edges.",
      stats: [
        [String(unitTets), "regular unit tetrahedra"],
        [formatCount(refinedTets), "refined regular tetrahedra"],
        [formatCount(shellTets), "equilateral shell tetrahedra"],
      ],
      note:
        depth === 0
          ? `No refinement yet: ${formatCount(shellTets)} shell tets (4 on each of ${formatCount(exposedFaces)} exposed hull faces) cover the outer surface; internal faces are omitted. They overlap across edges and stay hollow inside; every piece is regular (60°).`
          : `At depth ${depth}, the ${formatCount(exposedFaces)} exposed residual-octahedron faces get 4 half-edge shell tets each (edge <span class="math">${shellEdge}</span>): ${formatCount(shellTets)} pieces. Internal faces get no geometry; pieces overlap across edges and stay hollow inside; every piece is regular (60°).`,
      triangleNote:
        "All displayed pieces are regular tetrahedra, so every face is equilateral (60° · 60° · 60°). The right-isosceles faces appear only in the 23-tet split and equatorial-truncated cover, where octahedra are cut by planes.",
      documentTitle: `Truncated tetrahedron · ${formatCount(total)} regular tetrahedra with overlapping shell on exposed faces (depth ${depth})`,
    };
  }

  if (residualMode === "shellTruncExisting") {
    const total = cells.length;
    const exposedFaces = shellTruncExistingTets / 4;
    const regularByLevel = new Map();
    let onePlane = 0;
    let twoPlane = 0;
    for (const cell of cells) {
      if (cell.kind === "shell-trunc-existing-tet") {
        if (cell.clip === 0) {
          regularByLevel.set(cell.level, (regularByLevel.get(cell.level) ?? 0) + 1);
        } else if (cell.clip === 1) {
          onePlane += 1;
        } else {
          twoPlane += 1;
        }
      } else if (cell.kind === "regular" || cell.kind === "tet") {
        regularByLevel.set(cell.level, (regularByLevel.get(cell.level) ?? 0) + 1);
      }
    }
    const regularParts = [...regularByLevel.entries()]
      .sort(([a], [b]) => a - b)
      .map(([level, count]) => {
        const edge =
          level === 0 ? "1" : `<span class="math">1 / ${2 ** level}</span>`;
        return `${edge}×${formatCount(count)}`;
      });
    const shellBase = `<span class="math">1 / ${2 * denominator}</span>`;
    return {
      title: `${formatCount(total)} tetrahedra`,
      lede: "Cut shell tets only where another exposed face shares their octahedron vertex. Isolated corners stay regular; no overlaps; internal faces are omitted.",
      stats: [
        [String(unitTets), "regular unit tetrahedra"],
        [formatCount(refinedTets), "refined regular tetrahedra"],
        [formatCount(shellTruncExistingTets), "conditionally cut shell tets"],
      ],
      note:
        depth === 0
          ? `No refinement yet: ${formatCount(shellTruncExistingTets)} shell tets on ${formatCount(exposedFaces)} exposed faces. Regular tets (edge×count): ${regularParts.join(", ")}. 1-plane cut: ${onePlane}; 2-plane cut: ${twoPlane} (base ${shellBase}).`
          : `At depth ${depth}: ${formatCount(shellTruncExistingTets)} shell tets on ${formatCount(exposedFaces)} exposed faces. Regular tets (edge×count): ${regularParts.join(", ")}. 1-plane cut: ${onePlane}; 2-plane cut: ${twoPlane} (base ${shellBase}). No overlaps.`,
      triangleNote:
        "Central shell tets and isolated corners are regular (equilateral 60° faces). Cut corner tets become irregular only where existing exposed-face shell geometry overlaps them; right-isosceles faces appear only in the 23-tet split and equatorial-truncated cover.",
      documentTitle: `Truncated tetrahedron · ${formatCount(total)} tetrahedra with conditional shell truncation on exposed faces (depth ${depth})`,
    };
  }

  if (residualMode === "shellTrunc") {
    const total = cells.length;
    const exposedFaces = shellTruncTets / 4;
    return {
      title: `${formatCount(total)} tetrahedra`,
      lede: "Truncate exposed-face shell tets with the equatorial square planes. Internal faces have no geometry; the surface stays covered with no overlaps, but corner pieces become irregular.",
      stats: [
        [String(unitTets), "regular unit tetrahedra"],
        [formatCount(refinedTets), "refined regular tetrahedra"],
        [formatCount(shellTruncTets), "truncated shell tetrahedra"],
      ],
      note:
        depth === 0
          ? `No refinement yet: ${formatCount(shellTruncTets)} truncated shell tets cover the ${formatCount(exposedFaces)} exposed hull faces with no overlaps; internal faces get no geometry. Each exposed face has 1 regular centre piece + 3 irregular corner pieces; the interior is hollow.`
          : `At depth ${depth}, only the ${formatCount(exposedFaces)} exposed residual-octahedron faces get shell geometry: 4 pieces per face (1 regular centre + 3 irregular corner), no overlaps. Internal faces are omitted; the surface stays covered and hollow inside.`,
      triangleNote:
        "On each exposed face, the central shell tet is regular (all faces equilateral, 60°), while the 3 corner shell tets have equilateral bases (60°) but irregular side faces. The truncated shell is therefore not perfectly equilateral; right-isosceles faces appear only in the 23-tet split and equatorial-truncated cover.",
      documentTitle: `Truncated tetrahedron · ${formatCount(total)} tetrahedra with truncated shell on exposed faces (depth ${depth})`,
    };
  }

  if (residualMode === "cullHex") {
    const total = cells.length;
    const emptyPercent = ((12 / 23) * (3 / 4) ** depth * 100).toFixed(1);
    const filledPercent = (
      (1 - (12 / 23) * (3 / 4) ** depth) *
      100
    ).toFixed(1);
    const smallEdge = `1 / ${2 * denominator}`;
    return {
      title: `${formatCount(total)} regular tetrahedra`,
      lede: "Cull each cover tet against all four hexagon midplanes. Each octahedron leaves 8 disjoint half-edge regular tetrahedra.",
      stats: [
        [String(unitTets), "regular unit tetrahedra"],
        [formatCount(refinedTets), "refined regular tetrahedra"],
        [formatCount(cullTets), "culled regular cover tetrahedra"],
      ],
      note:
        depth === 0
          ? `No refinement yet: the 7 unit tetrahedra plus ${formatCount(cullTets)} culled regular cover tetrahedra (edge <span class="math">${smallEdge}</span>) fill ${filledPercent}% of the hull; the other ${emptyPercent}% is empty as 6 half-edge octahedral gaps per octahedron.`
          : `All four hexagon midplanes cull each cover tet to 8 disjoint regular tetrahedra of edge <span class="math">${smallEdge}</span> (${formatCount(cullTets)} pieces). They fill ${filledPercent}% of the hull; the other ${emptyPercent}% is empty as 6 half-edge octahedral gaps per residual octahedron.`,
      triangleNote:
        "All displayed pieces are regular tetrahedra, so every face is equilateral (60° · 60° · 60°). The right-isosceles faces appear only in the 23-tet split and equatorial-truncated cover, where octahedra are cut by planes.",
      documentTitle: `Truncated tetrahedron · ${formatCount(total)} regular tetrahedra with all-midplane culled cover (depth ${depth})`,
    };
  }

  if (residualMode === "truncEquator") {
    const total = cells.length;
    const degree = denominator === 1 ? "1" : `1 / ${denominator}`;
    return {
      title: `${formatCount(total)} tetrahedra`,
      lede: "Truncate the cover tetrahedra with the octahedron's three equatorial square planes. Each residual octahedron becomes 8 face pyramids that meet at its centre and partition it without overlaps.",
      stats: [
        [String(unitTets), "regular unit tetrahedra"],
        [formatCount(refinedTets), "refined regular tetrahedra"],
        [formatCount(truncTets), "truncated cover tetrahedra"],
      ],
      note:
        depth === 0
          ? `No refinement yet: the 7 unit tetrahedra plus ${formatCount(truncTets)} truncated cover tetrahedra fill the hull exactly. Each truncated cover tet has an equilateral base of edge 1 and three right-isosceles faces (45° · 45° · 90°) meeting at the octahedron centre.`
          : `At depth ${depth}, the ${formatCount(sourceOctas)} residual octahedra each split into 8 truncated cover tetrahedra with no overlap. Each has an equilateral base of edge <span class="math">${degree}</span> and three right-isosceles faces (45° · 45° · 90°) meeting at the octahedron centre.`,
      triangleNote:
        "Equatorial-truncated cover tetrahedra have one equilateral face (60° · 60° · 60°) and three right-isosceles faces (45° · 45° · 90°). The base regular tetrahedra are all equilateral.",
      documentTitle: `Truncated tetrahedron · ${formatCount(total)} tetrahedra with equatorial-truncated cover (depth ${depth})`,
    };
  }

  if (residualMode === "truncHex") {
    const total = cells.length;
    const overlapPercent = ((12 / 23) * (3 / 4) ** depth * 100).toFixed(1);
    const degree = denominator === 1 ? "1" : `1 / ${denominator}`;
    const halfDegree = 2 * denominator === 2 ? "1 / 2" : `1 / ${2 * denominator}`;
    return {
      title: `${formatCount(total)} cells`,
      lede: "Truncate each cover tetrahedron at the face-parallel hexagon midplane of its octahedron. Each residual octahedron becomes 8 triangular frusta; they overlap inside it and still cover it completely.",
      stats: [
        [String(unitTets), "regular unit tetrahedra"],
        [formatCount(refinedTets), "refined regular tetrahedra"],
        [formatCount(truncFrusta), "truncated cover frusta"],
      ],
      note:
        depth === 0
          ? `No refinement yet: the 7 unit tetrahedra plus ${formatCount(truncFrusta)} truncated cover frusta cover the hull with ${overlapPercent}% extra overlapping volume. Each frustum has 2 equilateral triangles (edges 1 and 1 / 2) and 3 isosceles trapezoids (60° and 120°).`
          : `At depth ${depth}, each of the ${formatCount(sourceOctas)} residual octahedra gives 8 truncated cover frusta; their extra overlap is ${overlapPercent}% of the hull. Each has 2 equilateral triangles (edges <span class="math">${degree}</span> and <span class="math">${halfDegree}</span>) and 3 isosceles trapezoids (60° and 120°).`,
      triangleNote:
        "Both triangular faces of each truncated cover frustum are equilateral (60° · 60° · 60°). Its three trapezoidal faces have angles 60° and 120°.",
      documentTitle: `Truncated tetrahedron · ${formatCount(total)} cells with hex-midplane-truncated cover (depth ${depth})`,
    };
  }

  if (residualMode === "cover") {
    const total = baseTets + coverTets;
    // Cover tetrahedra have twice the residual octahedra's combined volume;
    // the extra overlapping volume as a fraction of the hull is the same as
    // the residual octahedra's share, (16/23)(3/4)^depth.
    const overlapPercent = ((16 / 23) * (3 / 4) ** depth * 100).toFixed(1);
    return {
      title: `${formatCount(total)} regular tetrahedra`,
      lede: "Cover the octahedral gaps with regular tetrahedra. Each residual octahedron is replaced by 8 regular tetrahedra built on its faces; they overlap inside it and cover it completely.",
      stats: [
        [String(unitTets), "regular unit tetrahedra"],
        [formatCount(refinedTets), "refined regular tetrahedra"],
        [formatCount(coverTets), "overlapping cover tetrahedra"],
      ],
      note:
        depth === 0
          ? `No refinement yet: the 7 unit tetrahedra and ${formatCount(coverTets)} regular cover tetrahedra (8 per octahedron) cover the hull completely; their extra overlapping volume is ${overlapPercent}% of the hull. Every piece is regular, with equilateral faces (60°).`
          : `At depth ${depth}, 8 regular cover tetrahedra of edge <span class="math">1 / ${denominator}</span> replace each of the ${formatCount(sourceOctas)} residual octahedra; their extra overlapping volume is ${overlapPercent}% of the hull. Every piece is regular, with equilateral faces (60°).`,
      triangleNote:
        "All pieces are regular tetrahedra, so every face is equilateral (60°). The right-isosceles faces appear only in the 23-tet split and equatorial-truncated cover, where octahedra are cut by planes.",
      documentTitle: `Truncated tetrahedron · ${formatCount(total)} regular tetrahedra with overlapping cover (depth ${depth})`,
    };
  }

  if (residualMode === "voids") {
    // Each octahedron has four times the volume of a tetrahedron of equal edge.
    // Residual octahedra at depth n have edge 2^-n, so their total volume is
    // 16 * (3/4)^n in unit-tetrahedron volumes; the hull has volume 23.
    const voidUnits = 16 * (3 / 4) ** depth;
    const filledPercent = (((23 - voidUnits) / 23) * 100).toFixed(1);
    const voidPercent = ((voidUnits / 23) * 100).toFixed(1);
    return {
      title: `${formatCount(baseTets)} tetrahedra`,
      lede: "Leave the remaining octahedra empty. Only regular tetrahedra are drawn; the gaps appear as ghost outlines.",
      stats: [
        [String(unitTets), "regular unit tetrahedra"],
        [formatCount(refinedTets), "refined regular tetrahedra"],
        [formatCount(octas), "empty octahedral voids"],
      ],
      note:
        depth === 0
          ? `No refinement yet: the 7 unit tetrahedra fill ${filledPercent}% of the hull, and the 4 octahedra are left empty as ghost outlines (${voidPercent}% void). Every face is equilateral (60°).`
          : `The ${formatCount(baseTets)} tetrahedra fill ${filledPercent}% of the hull; the ${formatCount(octas)} empty octahedra are shown as ghost outlines (${voidPercent}% void). At depth ${depth} edges are${depth > 1 ? ` <span class="math">1 / 2</span> through` : ""} <span class="math">1 / ${denominator}</span>; every face is equilateral (60°) with no <span class="math">√2</span> edges.`,
      triangleNote:
        "Every face of the remaining tetrahedra is equilateral (60°) at every refinement depth. The right-isosceles faces appear only in the 23-tet split and equatorial-truncated cover, where octahedra are cut by planes.",
      documentTitle: `Truncated tetrahedron · ${formatCount(baseTets)} tetrahedra + ${formatCount(octas)} voids (depth ${depth})`,
    };
  }

  return {
    title: `${formatCount(cells.length)} regular cells`,
    lede: "Start with 7 unit tetrahedra and 4 unit octahedra. Every refinement splits each octahedron into 8 regular tetrahedra and 6 regular octahedra at half the edge length.",
    stats: [
      [String(unitTets), "regular unit tetrahedra"],
      [formatCount(refinedTets), "refined regular tetrahedra"],
      [formatCount(octas), "regular octahedra"],
    ],
    note:
      depth === 0
        ? 'No refinement yet: just the 7 unit tetrahedra and 4 unit octahedra. Every face is an equilateral triangle with 60° angles.'
        : `Every face is an equilateral triangle with 60° angles. At depth ${depth} the octahedra have edge <span class="math">1 / ${denominator}</span>${depth > 1 ? `, and refined tetrahedra have edges <span class="math">1 / 2</span> through <span class="math">1 / ${denominator}</span>` : ""}. No irregular tetrahedra and no <span class="math">√2</span> edges.`,
    triangleNote:
      "Every face is equilateral (60°) at every refinement depth. The right-isosceles faces appear only in the 23-tet split and equatorial-truncated cover, where octahedra are cut by planes.",
    documentTitle: `Truncated tetrahedron · ${formatCount(cells.length)} regular cells (depth ${depth})`,
  };
}

const canvas = document.querySelector("#scene");
const panel = document.querySelector(".panel");
const trianglePanel = document.querySelector(".triangle-panel");
const panelTitle = document.querySelector("#panelTitle");
const panelLede = document.querySelector("#panelLede");
const panelNote = document.querySelector("#panelNote");
const triangleNote = document.querySelector("#triangleNote");
const statValues = [0, 1, 2].map((index) => document.querySelector(`#statValue${index}`));
const statLabels = [0, 1, 2].map((index) => document.querySelector(`#statLabel${index}`));
const modeRegularButton = document.querySelector("#modeRegular");
const modeSplitButton = document.querySelector("#modeSplit");
const refinementInput = document.querySelector("#refinement");
const refinementValue = document.querySelector("#refinementValue");
const explodeInput = document.querySelector("#explode");
const explodeValue = document.querySelector("#explodeValue");
const assembleButton = document.querySelector("#assemble");
const explodeButton = document.querySelector("#explodeAll");
const resetViewButton = document.querySelector("#resetView");
const outlineToggle = document.querySelector("#outline");
const autoRotateToggle = document.querySelector("#autoRotate");
const RESIDUAL_MODES = new Set([
  "octa",
  "voids",
  "cover",
  "truncEquator",
  "truncHex",
  "cullHex",
  "shellOverlap",
  "shellTrunc",
  "shellTruncExisting",
]);
const COVER_RESIDUAL_MODES = new Set([
  "cover",
  "truncEquator",
  "truncHex",
  "cullHex",
  "shellOverlap",
  "shellTrunc",
  "shellTruncExisting",
]);
const residualSelect = document.querySelector("#residualMode");
const coverShaderSelect = document.querySelector("#coverShader");
function isCoverResidual(mode = residualMode) {
  return COVER_RESIDUAL_MODES.has(mode);
}

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  FOV,
  window.innerWidth / window.innerHeight,
  0.05,
  120,
);
const homePosition = CAMERA_DIRECTION.clone().multiplyScalar(DESKTOP_DISTANCE);
camera.position.copy(homePosition);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.minDistance = 1.8;
controls.maxDistance = 24;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.85;
controls.target.set(0, 0, 0);
controls.update();

scene.add(new THREE.HemisphereLight(0xc9e7ff, 0x141824, 1.45));

const keyLight = new THREE.DirectionalLight(0xffffff, 2.5);
keyLight.position.set(4, 6, 5);
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0x7fa8ff, 1.15);
fillLight.position.set(-4, 0.5, 2);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xffb27a, 1.15);
rimLight.position.set(-2, 2.5, -4);
scene.add(rimLight);

const assembly = new THREE.Group();
scene.add(assembly);

function centroidOf(vertices) {
  const centre = new THREE.Vector3();
  for (const vertex of vertices) centre.add(vertex);
  return centre.multiplyScalar(1 / vertices.length);
}

function makeOutlineGeometry(edges) {
  const positions = [];
  for (const [a, b] of edges) {
    for (const point of [a, b]) {
      const vector = new THREE.Vector3(...point).multiplyScalar(1.003);
      positions.push(vector.x, vector.y, vector.z);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  return geometry;
}

const edgeMaterialBase = {
  color: EDGE_COLOR,
  transparent: true,
  opacity: 0.72,
  depthWrite: false,
};
const edgeLineMaterial = new THREE.LineBasicMaterial(edgeMaterialBase);
const ghostEdgeMaterial = new THREE.LineBasicMaterial({
  color: OCTA_COLOR,
  transparent: true,
  opacity: 0.65,
  depthWrite: false,
});
const ghostFaceMaterial = new THREE.MeshBasicMaterial({
  color: OCTA_COLOR,
  transparent: true,
  opacity: 0.09,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const materialCache = new Map();

function materialFor(key) {
  let material = materialCache.get(key);
  if (!material) {
    material = new THREE.MeshStandardMaterial({
      color: COLOR_BY_KEY.get(key),
      roughness: 0.56,
      metalness: 0.04,
      flatShading: true,
    });
    materialCache.set(key, material);
  }
  return material;
}

const COVER_SHADERS = {
  solid: { label: "Solid" },
  glass: {
    label: "Glass",
    color: "#ff8a5c",
    rimColor: "#ffe2d2",
    baseOpacity: 0.12,
    rimOpacity: 0.68,
    rimPower: 2.4,
    blending: THREE.NormalBlending,
    edgeColor: "#ffd0b8",
    edgeOpacity: 0.32,
  },
  fresnel: {
    label: "Fresnel rim",
    color: "#ff8a5c",
    rimColor: "#ffd7c1",
    baseOpacity: 0.03,
    rimOpacity: 0.92,
    rimPower: 1.8,
    blending: THREE.NormalBlending,
    edgeColor: "#ffb08c",
    edgeOpacity: 0.28,
  },
  xray: {
    label: "X-ray",
    color: "#ff9470",
    rimColor: "#fff2e8",
    baseOpacity: 0.012,
    rimOpacity: 0.085,
    rimPower: 2.8,
    blending: THREE.AdditiveBlending,
    edgeColor: "#ffb58f",
    edgeOpacity: 0.09,
    edgeBlending: THREE.AdditiveBlending,
  },
  hologram: {
    label: "Hologram",
    color: "#ff8a5c",
    rimColor: "#ffdc9c",
    baseOpacity: 0.16,
    rimOpacity: 0.9,
    rimPower: 2.0,
    scanAmount: 1,
    scanScale: 110,
    scanSpeed: 4.5,
    blending: THREE.NormalBlending,
    edgeColor: "#ffb36f",
    edgeOpacity: 0.34,
  },
};

const COVER_VERTEX_SHADER = `
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying vec3 vWorldPosition;

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;
    vec4 viewPosition = viewMatrix * worldPosition;
    vViewPosition = -viewPosition.xyz;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * viewPosition;
  }
`;

const COVER_FRAGMENT_SHADER = `
  uniform vec3 uColor;
  uniform vec3 uRimColor;
  uniform float uBaseOpacity;
  uniform float uRimOpacity;
  uniform float uRimPower;
  uniform float uScanAmount;
  uniform float uScanScale;
  uniform float uScanSpeed;
  uniform float uTime;

  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying vec3 vWorldPosition;

  void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDirection = normalize(vViewPosition);
    float facing = clamp(abs(dot(normal, viewDirection)), 0.0, 1.0);
    float rim = pow(1.0 - facing, uRimPower);
    float alpha = mix(uBaseOpacity, uRimOpacity, rim);
    vec3 color = mix(uColor, uRimColor, rim);

    if (uScanAmount > 0.0) {
      float scan = 0.5 + 0.5 * sin(vWorldPosition.y * uScanScale - uTime * uScanSpeed);
      float band = smoothstep(0.25, 0.8, scan);
      alpha *= mix(1.0, 0.25 + 0.75 * band, uScanAmount);
      color *= mix(1.0, 0.75 + 0.35 * band, uScanAmount);
    }

    gl_FragColor = vec4(color, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

let coverShaderPreset = "solid";
const coverShaderMaterials = new Map();
const coverEdgeMaterials = new Map();

for (const [preset, config] of Object.entries(COVER_SHADERS)) {
  if (preset === "solid") continue;
  coverShaderMaterials.set(
    preset,
    new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(config.color) },
        uRimColor: { value: new THREE.Color(config.rimColor) },
        uBaseOpacity: { value: config.baseOpacity },
        uRimOpacity: { value: config.rimOpacity },
        uRimPower: { value: config.rimPower },
        uScanAmount: { value: config.scanAmount ?? 0 },
        uScanScale: { value: config.scanScale ?? 1 },
        uScanSpeed: { value: config.scanSpeed ?? 0 },
        uTime: { value: 0 },
      },
      vertexShader: COVER_VERTEX_SHADER,
      fragmentShader: COVER_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: config.blending,
    }),
  );
  coverEdgeMaterials.set(
    preset,
    new THREE.LineBasicMaterial({
      color: new THREE.Color(config.edgeColor),
      transparent: true,
      opacity: config.edgeOpacity,
      depthWrite: false,
      blending: config.edgeBlending ?? config.blending,
    }),
  );
}

function coverMaterialFor(preset = coverShaderPreset) {
  if (preset === "solid") return materialFor("cover");
  return coverShaderMaterials.get(preset) ?? materialFor("cover");
}

function coverEdgeMaterialFor(preset = coverShaderPreset) {
  if (preset === "solid") return edgeLineMaterial;
  return coverEdgeMaterials.get(preset) ?? edgeLineMaterial;
}

// One buffer per color class for all faces, plus one buffer for solid edges
// and (when present) one for octahedron or cover-tetrahedron edges.
// Octahedra reuse those buffers with ghost materials when they are left as
// empty voids. Exploding translates every cell rigidly, so only vertex
// positions change.
function buildCellSet(cells) {
  const wrapper = new THREE.Group();
  const radiusTerms = [];
  const centroids = new Float32Array(cells.length * 3);
  const faceParts = new Map();
  const edgeParts = new Map();

  cells.forEach((cell, cellIndex) => {
    const vertices = cell.vertices.map((vertex) => new THREE.Vector3(...vertex));
    const centroid = centroidOf(vertices);
    centroids[cellIndex * 3] = centroid.x;
    centroids[cellIndex * 3 + 1] = centroid.y;
    centroids[cellIndex * 3 + 2] = centroid.z;
    for (const vertex of vertices) {
      radiusTerms.push([vertex.lengthSq(), vertex.dot(centroid), centroid.lengthSq()]);
    }

    const faces = cell.faces ?? (cell.kind === "octa" ? OCTA_FACES : TETRA_FACES);
    const key = visualKey(cell);
    let part = faceParts.get(key);
    if (!part) {
      part = { positions: [], cells: [] };
      faceParts.set(key, part);
    }

    for (const [ia, ib, ic] of faces) {
      const a = vertices[ia];
      let b = vertices[ib];
      let c = vertices[ic];
      const normal = new THREE.Vector3()
        .subVectors(b, a)
        .cross(new THREE.Vector3().subVectors(c, a));
      const faceCentre = new THREE.Vector3().add(a).add(b).add(c).multiplyScalar(1 / 3);
      if (normal.dot(faceCentre.sub(centroid)) < 0) [b, c] = [c, b];
      part.positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      part.cells.push(cellIndex, cellIndex, cellIndex);
    }

    const edgeKey = key === "octa" ? "octa" : key === "cover" ? "cover" : "solid";
    let edgePart = edgeParts.get(edgeKey);
    if (!edgePart) {
      edgePart = { positions: [], cells: [] };
      edgeParts.set(edgeKey, edgePart);
    }
    if (cell.edges) {
      for (const [ia, ib] of cell.edges) {
        edgePart.positions.push(
          vertices[ia].x,
          vertices[ia].y,
          vertices[ia].z,
          vertices[ib].x,
          vertices[ib].y,
          vertices[ib].z,
        );
        edgePart.cells.push(cellIndex, cellIndex);
      }
    } else {
      const seen = new Set();
      for (const face of faces) {
        for (let i = 0; i < 3; i += 1) {
          const ia = face[i];
          const ib = face[(i + 1) % 3];
          const edgeId = ia < ib ? `${ia}-${ib}` : `${ib}-${ia}`;
          if (seen.has(edgeId)) continue;
          seen.add(edgeId);
          edgePart.positions.push(
            vertices[ia].x,
            vertices[ia].y,
            vertices[ia].z,
            vertices[ib].x,
            vertices[ib].y,
            vertices[ib].z,
          );
          edgePart.cells.push(cellIndex, cellIndex);
        }
      }
    }
  });

  const parts = [];
  const solidOctaObjects = [];
  const ghostOctaObjects = [];
  const coverMeshes = [];
  const coverEdgeObjects = [];

  for (const [key, part] of faceParts) {
    const geometry = new THREE.BufferGeometry();
    const base = new Float32Array(part.positions);
    const attribute = new THREE.BufferAttribute(new Float32Array(base), 3);
    geometry.setAttribute("position", attribute);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(
      geometry,
      key === "cover" ? coverMaterialFor() : materialFor(key),
    );
    if (key === "cover") {
      coverMeshes.push(mesh);
      mesh.renderOrder = coverShaderPreset === "solid" ? 0 : 1;
    }
    wrapper.add(mesh);
    parts.push({ attribute, base, cells: new Int32Array(part.cells) });

    if (key === "octa") {
      solidOctaObjects.push(mesh);
      const ghostMesh = new THREE.Mesh(geometry, ghostFaceMaterial);
      ghostMesh.visible = false;
      ghostMesh.renderOrder = 1;
      wrapper.add(ghostMesh);
      ghostOctaObjects.push(ghostMesh);
    }
  }

  for (const [key, part] of edgeParts) {
    const geometry = new THREE.BufferGeometry();
    const base = new Float32Array(part.positions);
    const attribute = new THREE.BufferAttribute(new Float32Array(base), 3);
    geometry.setAttribute("position", attribute);
    parts.push({ attribute, base, cells: new Int32Array(part.cells) });

    if (key === "octa") {
      const solidLines = new THREE.LineSegments(geometry, edgeLineMaterial);
      wrapper.add(solidLines);
      solidOctaObjects.push(solidLines);

      const ghostLines = new THREE.LineSegments(geometry, ghostEdgeMaterial);
      ghostLines.visible = false;
      ghostLines.renderOrder = 2;
      wrapper.add(ghostLines);
      ghostOctaObjects.push(ghostLines);
    } else if (key === "cover") {
      const coverLines = new THREE.LineSegments(geometry, coverEdgeMaterialFor());
      coverLines.renderOrder = coverShaderPreset === "solid" ? 0 : 2;
      wrapper.add(coverLines);
      coverEdgeObjects.push(coverLines);
    } else {
      wrapper.add(new THREE.LineSegments(geometry, edgeLineMaterial));
    }
  }

  const offsets = new Float32Array(centroids.length);

  // Every vertex moves by (amount * SPREAD) * its cell's centroid.
  function setExplode(amount) {
    const spread = amount * SPREAD;
    for (let i = 0; i < centroids.length; i += 1) offsets[i] = spread * centroids[i];
    for (const part of parts) {
      const { attribute, base, cells: partCells } = part;
      const array = attribute.array;
      for (let i = 0; i < partCells.length; i += 1) {
        const cell = partCells[i] * 3;
        const p = i * 3;
        array[p] = base[p] + offsets[cell];
        array[p + 1] = base[p + 1] + offsets[cell + 1];
        array[p + 2] = base[p + 2] + offsets[cell + 2];
      }
      attribute.needsUpdate = true;
    }
  }

  // Hide solid octahedra and show their ghost outlines, or vice versa.
  function setVoids(enabled) {
    for (const object of solidOctaObjects) object.visible = !enabled;
    for (const object of ghostOctaObjects) object.visible = enabled;
  }

  function setCoverShader(preset) {
    if (!Object.hasOwn(COVER_SHADERS, preset)) return;
    const material = coverMaterialFor(preset);
    const edgeMaterial = coverEdgeMaterialFor(preset);
    const transparent = preset !== "solid";
    for (const mesh of coverMeshes) {
      mesh.material = material;
      mesh.renderOrder = transparent ? 1 : 0;
    }
    for (const lines of coverEdgeObjects) {
      lines.material = edgeMaterial;
      lines.renderOrder = transparent ? 2 : 0;
    }
  }

  return { wrapper, radiusTerms, setExplode, setVoids, setCoverShader };
}

const splitSet = buildCellSet(PIECES);
splitSet.wrapper.visible = false;
assembly.add(splitSet.wrapper);

const regularSets = new Map();

function getRegularSet(depth, residual = "octa") {
  const setKind = residual === "voids" ? "octa" : residual;
  const cacheKey = `${depth}:${setKind}`;
  let set = regularSets.get(cacheKey);
  if (!set) {
    const cells = regularCells(depth, {
      coverOctas: residual === "cover",
      truncate:
        residual === "truncEquator"
          ? "equator"
          : residual === "truncHex"
            ? "hex"
            : residual === "cullHex"
              ? "cullHex"
              : null,
      shell:
        residual === "shellOverlap"
          ? "overlap"
          : residual === "shellTruncExisting"
            ? "truncatedExisting"
            : residual === "shellTrunc"
              ? "truncated"
              : null,
    });
    set = buildCellSet(cells);
    if (isCoverResidual(residual)) {
      set.copies = { [residual]: regularCopy(depth, cells, residual) };
    } else {
      set.copies = {
        octa: regularCopy(depth, cells, "octa"),
        voids: regularCopy(depth, cells, "voids"),
      };
    }
    set.wrapper.visible = false;
    assembly.add(set.wrapper);
    regularSets.set(cacheKey, set);
  }
  return set;
}

const outline = new THREE.LineSegments(
  makeOutlineGeometry(TRUNCATED_EDGES),
  new THREE.LineBasicMaterial({
    color: "#fff0d6",
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
  }),
);
assembly.add(outline);

let activeMode = "regular";
let refinement = 1;
let residualMode = "octa";
let activeSet = null;
let explodeTarget = Number(explodeInput.value) / 100;
let explodeCurrent = explodeTarget;
let lastAppliedExplode = -1;
let fitRadius = 2;
let compactLayout = window.innerWidth <= 1020;

refinementInput.max = String(MAX_REFINEMENT);

function maxRadius(amount, terms) {
  const factor = amount * SPREAD;
  const factor2 = factor * factor;
  let maxSquared = 0;
  for (const [vv, vc, cc] of terms) {
    const radiusSquared = vv + 2 * factor * vc + factor2 * cc;
    if (radiusSquared > maxSquared) maxSquared = radiusSquared;
  }
  return Math.sqrt(maxSquared);
}

function applyExplode(amount) {
  if (Math.abs(amount - lastAppliedExplode) < 1e-5) return;
  lastAppliedExplode = amount;
  activeSet.setExplode(amount);
  // Pull the assembly in slightly at large explode values so all cells remain
  // visible in the space between (or outside) the panels.
  assembly.scale.setScalar(Math.min(1, fitRadius / maxRadius(amount, activeSet.radiusTerms)));
}

function updateLayout(resetOrientation = false) {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const compact = width <= 1020;
  const controlRect = panel.getBoundingClientRect();
  const trianglesRect = trianglePanel.getBoundingClientRect();

  let freeLeft = 0;
  let freeRight = width;
  let freeTop = 0;
  let freeBottom = height;

  if (compact) {
    freeTop = Math.min(height, trianglesRect.bottom + 10);
    freeBottom = Math.min(height, Math.max(freeTop + 120, controlRect.top - 10));
  } else {
    freeLeft = Math.min(width, controlRect.right + 14);
    freeRight = Math.max(freeLeft + 160, trianglesRect.left - 14);
  }

  const freeWidth = Math.max(100, freeRight - freeLeft);
  const freeHeight = Math.max(100, freeBottom - freeTop);
  const shiftX = (freeLeft + freeRight) / 2 - width / 2;
  const shiftY = height / 2 - (freeTop + freeBottom) / 2;

  const distance = compact ? MOBILE_DISTANCE : DESKTOP_DISTANCE;
  homePosition.copy(CAMERA_DIRECTION).multiplyScalar(distance);

  camera.aspect = width / height;
  // Negative x shifts the rendered model to the right; positive y shifts it up.
  camera.setViewOffset(width, height, -shiftX, shiftY, width, height);

  const pixelsPerUnit =
    height / (2 * distance * Math.tan(THREE.MathUtils.degToRad(FOV) / 2));
  const padding = compact ? 14 : 32;
  const allowedPixels = Math.max(70, Math.min(freeWidth, freeHeight) / 2 - padding);
  fitRadius = allowedPixels / pixelsPerUnit;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);

  if (resetOrientation || compact !== compactLayout) {
    camera.position.copy(homePosition);
    controls.target.set(0, 0, 0);
  } else {
    const offset = camera.position.clone().sub(controls.target);
    if (offset.lengthSq() > 0) {
      offset.setLength(distance);
      camera.position.copy(controls.target).add(offset);
    }
  }
  compactLayout = compact;
  controls.update();
  lastAppliedExplode = -1;
}

function formatDocumentTitle(baseTitle) {
  if (
    activeMode === "regular" &&
    isCoverResidual() &&
    coverShaderPreset !== "solid"
  ) {
    return `${baseTitle} · ${COVER_SHADERS[coverShaderPreset].label} cover shader`;
  }
  return baseTitle;
}

function applyCopy(copy) {
  panelTitle.textContent = copy.title;
  panelLede.textContent = copy.lede;
  panelNote.innerHTML = copy.note;
  triangleNote.textContent = copy.triangleNote;
  document.title = formatDocumentTitle(copy.documentTitle);
  copy.stats.forEach(([value, label], index) => {
    statValues[index].textContent = value;
    statLabels[index].textContent = label;
  });
}

function setVisibleSet(set, residual = residualMode) {
  activeSet = set;
  set.setVoids(residual === "voids");
  splitSet.wrapper.visible = set === splitSet;
  for (const cached of regularSets.values()) cached.wrapper.visible = cached === set;
  lastAppliedExplode = -1;
}

function setMode(mode) {
  if (mode !== "regular" && mode !== "split") return;
  activeMode = mode;
  document.body.dataset.mode = mode;

  modeRegularButton.classList.toggle("active", mode === "regular");
  modeRegularButton.setAttribute("aria-pressed", String(mode === "regular"));
  modeSplitButton.classList.toggle("active", mode === "split");
  modeSplitButton.setAttribute("aria-pressed", String(mode === "split"));

  if (mode === "split") {
    setVisibleSet(splitSet);
    applyCopy(SPLIT_COPY);
  } else {
    const set = getRegularSet(refinement, residualMode);
    setVisibleSet(set, residualMode);
    applyCopy(set.copies[residualMode]);
  }

  updateLayout();
  applyExplode(explodeCurrent);
}

function setRefinement(depth) {
  const next = THREE.MathUtils.clamp(Math.round(depth), 0, MAX_REFINEMENT);
  refinement = next;
  refinementInput.value = String(next);
  refinementValue.textContent = String(next);
  if (activeMode !== "regular") return;

  const set = getRegularSet(next, residualMode);
  setVisibleSet(set, residualMode);
  applyCopy(set.copies[residualMode]);
  updateLayout();
  applyExplode(explodeCurrent);
}

function setResidualMode(mode) {
  if (!RESIDUAL_MODES.has(mode)) return;
  residualMode = mode;
  document.body.dataset.residual = mode;
  residualSelect.value = mode;
  if (activeMode !== "regular") return;

  const set = getRegularSet(refinement, mode);
  setVisibleSet(set, mode);
  applyCopy(set.copies[mode]);
  updateLayout();
  applyExplode(explodeCurrent);
}

function setCoverShader(preset) {
  if (!Object.hasOwn(COVER_SHADERS, preset)) return;
  coverShaderPreset = preset;
  coverShaderSelect.value = preset;
  document.body.dataset.coverShader = preset;
  for (const set of regularSets.values()) set.setCoverShader(preset);
  if (activeMode === "regular" && isCoverResidual() && activeSet?.copies[residualMode]) {
    document.title = formatDocumentTitle(activeSet.copies[residualMode].documentTitle);
  }
}

function setExplodeTarget(value, syncSlider = true) {
  explodeTarget = THREE.MathUtils.clamp(value, 0, 1);
  if (syncSlider) explodeInput.value = Math.round(explodeTarget * 100);
  explodeValue.textContent = `${Math.round(explodeTarget * 100)}%`;
}

modeRegularButton.addEventListener("click", () => setMode("regular"));
modeSplitButton.addEventListener("click", () => setMode("split"));

refinementInput.addEventListener("input", () => {
  setRefinement(Number(refinementInput.value));
});

explodeInput.addEventListener("input", () => {
  setExplodeTarget(Number(explodeInput.value) / 100, false);
});

assembleButton.addEventListener("click", () => setExplodeTarget(0));
explodeButton.addEventListener("click", () => setExplodeTarget(1));

resetViewButton.addEventListener("click", () => {
  camera.position.copy(homePosition);
  controls.target.set(0, 0, 0);
  controls.update();
});

outlineToggle.addEventListener("change", () => {
  outline.visible = outlineToggle.checked;
});

residualSelect.addEventListener("change", () => {
  setResidualMode(residualSelect.value);
});

coverShaderSelect.addEventListener("change", () => {
  setCoverShader(coverShaderSelect.value);
});

autoRotateToggle.addEventListener("change", () => {
  controls.autoRotate = autoRotateToggle.checked;
});

window.addEventListener("resize", () => updateLayout());

const clock = new THREE.Clock();

function animate() {
  const difference = explodeTarget - explodeCurrent;
  if (Math.abs(difference) > 0.0005) {
    explodeCurrent += difference * 0.13;
  } else {
    explodeCurrent = explodeTarget;
  }
  applyExplode(explodeCurrent);
  const elapsed = clock.getElapsedTime();
  for (const material of coverShaderMaterials.values()) {
    material.uniforms.uTime.value = elapsed;
  }
  controls.update();
  renderer.render(scene, camera);
}

residualMode = "octa";
document.body.dataset.residual = residualMode;
residualSelect.value = residualMode;
coverShaderPreset = "solid";
coverShaderSelect.value = coverShaderPreset;
document.body.dataset.coverShader = coverShaderPreset;
refinementValue.textContent = String(refinement);
setMode("regular");
updateLayout(true);
applyExplode(explodeCurrent);
renderer.setAnimationLoop(animate);
