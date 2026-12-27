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
  if (cell.kind === "cover-tet") return "cover";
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
  const octas = cells.reduce((count, cell) => count + (cell.kind === "octa" ? 1 : 0), 0);
  const coverTets = cells.reduce(
    (count, cell) => count + (cell.kind === "cover-tet" ? 1 : 0),
    0,
  );
  const sourceOctas = octas || coverTets / 8;
  const tetrahedra = cells.length - octas - coverTets;
  const refinedTets = tetrahedra - unitTets;
  const denominator = 2 ** depth;

  if (residualMode === "cover") {
    const total = tetrahedra + coverTets;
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
        "All pieces are regular tetrahedra, so every face is equilateral (60°). The right-isosceles faces appear only in the 23-tet split, when octahedra are cut along a long diagonal.",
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
      title: `${formatCount(tetrahedra)} tetrahedra`,
      lede: "Leave the remaining octahedra empty. Only regular tetrahedra are drawn; the gaps appear as ghost outlines.",
      stats: [
        [String(unitTets), "regular unit tetrahedra"],
        [formatCount(refinedTets), "refined regular tetrahedra"],
        [formatCount(octas), "empty octahedral voids"],
      ],
      note:
        depth === 0
          ? `No refinement yet: the 7 unit tetrahedra fill ${filledPercent}% of the hull, and the 4 octahedra are left empty as ghost outlines (${voidPercent}% void). Every face is equilateral (60°).`
          : `The ${formatCount(tetrahedra)} tetrahedra fill ${filledPercent}% of the hull; the ${formatCount(octas)} empty octahedra are shown as ghost outlines (${voidPercent}% void). At depth ${depth} edges are${depth > 1 ? ` <span class="math">1 / 2</span> through` : ""} <span class="math">1 / ${denominator}</span>; every face is equilateral (60°) with no <span class="math">√2</span> edges.`,
      triangleNote:
        "Every face of the remaining tetrahedra is equilateral (60°) at every refinement depth. The right-isosceles faces appear only in the 23-tet split, when octahedra are cut along a long diagonal.",
      documentTitle: `Truncated tetrahedron · ${formatCount(tetrahedra)} tetrahedra + ${formatCount(octas)} voids (depth ${depth})`,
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
      "Every face is equilateral (60°) at every refinement depth. The right-isosceles faces appear only in the 23-tet split, when octahedra are cut along a long diagonal.",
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
const residualButtons = {
  octa: document.querySelector("#residualOcta"),
  voids: document.querySelector("#residualVoids"),
  cover: document.querySelector("#residualCover"),
};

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

// One buffer per color class for all faces, plus one buffer for solid edges
// and (when present) one for octahedron edges. Octahedra reuse those buffers
// with ghost materials when they are left as empty voids. Exploding translates
// every cell rigidly, so only vertex positions change.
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

    const faces = cell.kind === "octa" ? OCTA_FACES : TETRA_FACES;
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

    const edgeKey = key === "octa" ? "octa" : "solid";
    let edgePart = edgeParts.get(edgeKey);
    if (!edgePart) {
      edgePart = { positions: [], cells: [] };
      edgeParts.set(edgeKey, edgePart);
    }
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
  });

  const parts = [];
  const solidOctaObjects = [];
  const ghostOctaObjects = [];

  for (const [key, part] of faceParts) {
    const geometry = new THREE.BufferGeometry();
    const base = new Float32Array(part.positions);
    const attribute = new THREE.BufferAttribute(new Float32Array(base), 3);
    geometry.setAttribute("position", attribute);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, materialFor(key));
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

  return { wrapper, radiusTerms, setExplode, setVoids };
}

const splitSet = buildCellSet(PIECES);
splitSet.wrapper.visible = false;
assembly.add(splitSet.wrapper);

const regularSets = new Map();

function getRegularSet(depth, coverOctas = false) {
  const cacheKey = `${depth}:${coverOctas ? "cover" : "base"}`;
  let set = regularSets.get(cacheKey);
  if (!set) {
    const cells = regularCells(depth, { coverOctas });
    set = buildCellSet(cells);
    set.copies = coverOctas
      ? { cover: regularCopy(depth, cells, "cover") }
      : {
          octa: regularCopy(depth, cells, "octa"),
          voids: regularCopy(depth, cells, "voids"),
        };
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

function applyCopy(copy) {
  panelTitle.textContent = copy.title;
  panelLede.textContent = copy.lede;
  panelNote.innerHTML = copy.note;
  triangleNote.textContent = copy.triangleNote;
  document.title = copy.documentTitle;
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
    const set = getRegularSet(refinement, residualMode === "cover");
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

  const set = getRegularSet(next, residualMode === "cover");
  setVisibleSet(set, residualMode);
  applyCopy(set.copies[residualMode]);
  updateLayout();
  applyExplode(explodeCurrent);
}

function setResidualMode(mode) {
  if (!Object.hasOwn(residualButtons, mode)) return;
  residualMode = mode;
  document.body.dataset.residual = mode;
  for (const [key, button] of Object.entries(residualButtons)) {
    const active = key === mode;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  }
  if (activeMode !== "regular") return;

  const set = getRegularSet(refinement, mode === "cover");
  setVisibleSet(set, mode);
  applyCopy(set.copies[mode]);
  updateLayout();
  applyExplode(explodeCurrent);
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

for (const [mode, button] of Object.entries(residualButtons)) {
  button.addEventListener("click", () => setResidualMode(mode));
}

autoRotateToggle.addEventListener("change", () => {
  controls.autoRotate = autoRotateToggle.checked;
});

window.addEventListener("resize", () => updateLayout());

function animate() {
  const difference = explodeTarget - explodeCurrent;
  if (Math.abs(difference) > 0.0005) {
    explodeCurrent += difference * 0.13;
  } else {
    explodeCurrent = explodeTarget;
  }
  applyExplode(explodeCurrent);
  controls.update();
  renderer.render(scene, camera);
}

residualMode = "octa";
document.body.dataset.residual = residualMode;
refinementValue.textContent = String(refinement);
setMode("regular");
updateLayout(true);
applyExplode(explodeCurrent);
renderer.setAnimationLoop(animate);
