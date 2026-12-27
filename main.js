import * as THREE from "three";
import { OrbitControls } from "./vendor/OrbitControls.js";
import { PIECES, TRUNCATED_EDGES } from "./geometry.js";

const REGULAR_COLOR = "#35c9b6";
const OCTA_COLORS = ["#ffb347", "#ff6b6b", "#b18cff", "#f2d45c"];
const EDGE_COLOR = "#071018";
const SPREAD = 2.4;
const FOV = 40;
const CAMERA_DIRECTION = new THREE.Vector3(2.85, 2.05, 3.35).normalize();
const DESKTOP_DISTANCE = 5.6;
const MOBILE_DISTANCE = 8.4;

const canvas = document.querySelector("#scene");
const panel = document.querySelector(".panel");
const trianglePanel = document.querySelector(".triangle-panel");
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
  return centre.multiplyScalar(0.25);
}

function makeTetrahedronGeometry(vertices) {
  const centre = centroidOf(vertices);
  const positions = [];
  const faces = [
    [0, 1, 2],
    [0, 1, 3],
    [0, 2, 3],
    [1, 2, 3],
  ];

  for (const [ia, ib, ic] of faces) {
    const a = vertices[ia];
    let b = vertices[ib];
    let c = vertices[ic];
    const normal = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    const faceCentre = new THREE.Vector3().add(a).add(b).add(c).multiplyScalar(1 / 3);
    if (normal.dot(faceCentre.sub(centre)) < 0) [b, c] = [c, b];
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function makeEdgeGeometry(vertices) {
  const positions = [];
  for (let i = 0; i < vertices.length; i += 1) {
    for (let j = i + 1; j < vertices.length; j += 1) {
      positions.push(
        vertices[i].x,
        vertices[i].y,
        vertices[i].z,
        vertices[j].x,
        vertices[j].y,
        vertices[j].z,
      );
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  return geometry;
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

// For a vertex v of a piece with centroid c, its position after exploding by
// amount a is v + (a * SPREAD) * c. Store coefficients of its squared radius
// so we can keep the exploded model inside the free area without per-frame
// vector allocations.
const radiusTerms = [];
const pieces = PIECES.map((piece) => {
  const vertices = piece.vertices.map((vertex) => new THREE.Vector3(...vertex));
  const centroid = centroidOf(vertices);
  for (const vertex of vertices) {
    radiusTerms.push([vertex.lengthSq(), vertex.dot(centroid), centroid.lengthSq()]);
  }

  const color =
    piece.kind === "regular" ? REGULAR_COLOR : OCTA_COLORS[piece.group % OCTA_COLORS.length];
  const group = new THREE.Group();

  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.56,
    metalness: 0.04,
    flatShading: true,
  });
  group.add(new THREE.Mesh(makeTetrahedronGeometry(vertices), material));
  group.add(
    new THREE.LineSegments(
      makeEdgeGeometry(vertices),
      new THREE.LineBasicMaterial(edgeMaterialBase),
    ),
  );

  assembly.add(group);
  return { group, centroid };
});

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

const explodeInput = document.querySelector("#explode");
const explodeValue = document.querySelector("#explodeValue");
const assembleButton = document.querySelector("#assemble");
const explodeButton = document.querySelector("#explodeAll");
const resetViewButton = document.querySelector("#resetView");
const outlineToggle = document.querySelector("#outline");
const autoRotateToggle = document.querySelector("#autoRotate");

let explodeTarget = Number(explodeInput.value) / 100;
let explodeCurrent = explodeTarget;
let lastAppliedExplode = -1;
let fitRadius = 2;
let compactLayout = window.innerWidth <= 1020;

function maxRadius(amount) {
  const factor = amount * SPREAD;
  const factor2 = factor * factor;
  let maxSquared = 0;
  for (const [vv, vc, cc] of radiusTerms) {
    const radiusSquared = vv + 2 * factor * vc + factor2 * cc;
    if (radiusSquared > maxSquared) maxSquared = radiusSquared;
  }
  return Math.sqrt(maxSquared);
}

function applyExplode(amount) {
  if (Math.abs(amount - lastAppliedExplode) < 1e-5) return;
  lastAppliedExplode = amount;
  const spread = amount * SPREAD;
  for (const piece of pieces) {
    piece.group.position.copy(piece.centroid).multiplyScalar(spread);
  }
  // Pull the assembly in slightly at large explode values so all 23 pieces
  // remain visible in the space beside (or above) the panel.
  assembly.scale.setScalar(Math.min(1, fitRadius / maxRadius(amount)));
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

function setExplodeTarget(value, syncSlider = true) {
  explodeTarget = THREE.MathUtils.clamp(value, 0, 1);
  if (syncSlider) explodeInput.value = Math.round(explodeTarget * 100);
  explodeValue.textContent = `${Math.round(explodeTarget * 100)}%`;
}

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

updateLayout(true);
applyExplode(explodeCurrent);
renderer.setAnimationLoop(animate);
