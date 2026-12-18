import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { buildWorldMapPreviewData } from "./world-map-preview-data.js";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";
import { WORLD_RIVER_POINTS } from "./world-layout.js";

const status = document.querySelector("#status");
const data = buildWorldMapPreviewData({ spacing: 16 });
status.textContent = "Building 4 km surface · " + data.vertexCount.toLocaleString() +
  " samples · " + data.triangleCount.toLocaleString() + " triangles";

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x17211d);
const worldFog = new THREE.Fog(0x17211d, 5200, 10500);
scene.fog = worldFog;
const camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, 1, 14000);
camera.position.set(0, 2500, 3900);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
document.querySelector("#viewport").append(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xdce8df, 0x39433a, 2.1));
const sun = new THREE.DirectionalLight(0xffe3bb, 2.2);
sun.position.set(-1800, 3200, 1200);
scene.add(sun);

const geometry = new THREE.BufferGeometry();
geometry.setAttribute("position", new THREE.BufferAttribute(data.positions, 3));
geometry.setAttribute("color", new THREE.BufferAttribute(data.colors, 3));
geometry.setIndex(new THREE.BufferAttribute(data.indices, 1));
geometry.computeVertexNormals();
geometry.computeBoundingSphere();
const terrain = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.98,
  metalness: 0
}));
terrain.name = "ECLIPSE complete authored surface overview";
scene.add(terrain);

// The main river is shown as a restrained map-scale route, sampled directly
// against the same terrain surface so it cannot float above the landform.
const riverCurvePoints = WORLD_RIVER_POINTS.map(([x, z]) => {
  const sample = sampleFixedTerrainAt(x, z);
  return sample ? new THREE.Vector3(x, sample.terrainHeight + 1.5, z) : null;
}).filter(Boolean);
if (riverCurvePoints.length >= 2) {
  const riverCurve = new THREE.CatmullRomCurve3(riverCurvePoints);
  const riverGeometry = new THREE.TubeGeometry(riverCurve, 180, 5.5, 6, false);
  const river = new THREE.Mesh(riverGeometry, new THREE.MeshStandardMaterial({
    color: 0x5f9fa5,
    roughness: 0.34,
    metalness: 0
  }));
  river.name = "Map-scale main river";
  scene.add(river);
}

const grid = new THREE.GridHelper(4000, 20, 0x667367, 0x465449);
grid.position.y = -2;
grid.material.transparent = true;
grid.material.opacity = 0.14;
scene.add(grid);

function makeLabel(text, color = "#f4edda") {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 96;
  const context = canvas.getContext("2d");
  context.font = "700 34px system-ui";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineWidth = 7;
  context.strokeStyle = "rgba(15,22,18,.88)";
  context.strokeText(text, 256, 48);
  context.fillStyle = color;
  context.fillText(text, 256, 48);
  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texture, transparent: true, depthTest: false
  }));
  sprite.scale.set(310, 58, 1);
  return sprite;
}

const regionLabelPoints = {
  "ancient-forest": [-1050, 0, 420],
  "highlands": [1000, 0, -1300],
  "forgotten-kingdom": [1120, 0, 1100],
  "eclipse-sanctuary": [-950, 0, -1130]
};
for (const region of data.regionOutlines) {
  const point = regionLabelPoints[region.id];
  if (!point) continue;
  const label = makeLabel(region.name.toUpperCase(), "#eee6c9");
  const anchor = sampleFixedTerrainAt(point[0], point[2]);
  label.position.set(point[0], (anchor?.terrainHeight ?? 0) + 75, point[2]);
  scene.add(label);
}

for (const landmark of data.landmarks) {
  const marker = new THREE.Mesh(
    new THREE.SphereGeometry(17, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xf0d18a, roughness: 0.62 })
  );
  marker.position.set(landmark.x, landmark.terrainHeight + 24, landmark.z);
  marker.name = "Landmark · " + landmark.name;
  scene.add(marker);
  const label = makeLabel(landmark.name, "#fff2d0");
  label.scale.set(190, 36, 1);
  label.position.set(landmark.x, landmark.terrainHeight + 65, landmark.z);
  scene.add(label);
}

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 600;
controls.maxDistance = 8500;
controls.maxPolarAngle = Math.PI * 0.49;
controls.update();

const REGION_FOCI = {
  "ancient-forest": { x: -1050, z: 420, distance: 1750 },
  "highlands": { x: 1080, z: -1280, distance: 2050 },
  "forgotten-kingdom": { x: 1120, z: 1120, distance: 1750 },
  "eclipse-sanctuary": { x: -930, z: -1120, distance: 1550 }
};

function setRegionView(regionId) {
  const focus = REGION_FOCI[regionId];
  if (!focus) return;
  scene.fog = worldFog;
  const sample = sampleFixedTerrainAt(focus.x, focus.z);
  const targetY = sample?.terrainHeight ?? 0;
  camera.up.set(0, 1, 0);
  controls.target.set(focus.x, targetY + 15, focus.z);
  camera.position.set(
    focus.x + focus.distance * 0.18,
    targetY + focus.distance * 0.72,
    focus.z + focus.distance
  );
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.update();
  const topDownButton = document.querySelector("#top-down");
  topDownButton.dataset.active = "false";
  topDownButton.textContent = "TOP-DOWN";
}

function setOrbitView() {
  scene.fog = worldFog;
  camera.up.set(0, 1, 0);
  camera.position.set(0, 2500, 3900);
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.target.set(0, 0, 0);
  controls.update();
}

function setTopDownView() {
  scene.fog = null;
  camera.up.set(0, 0, -1);
  camera.position.set(0, 6200, 0.01);
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.target.set(0, 0, 0);
  controls.update();
}

document.querySelector("#reset").addEventListener("click", setOrbitView);
document.querySelectorAll("[data-region]").forEach(button => {
  button.addEventListener("click", () => setRegionView(button.dataset.region));
});
document.querySelector("#top-down").addEventListener("click", event => {
  const isTopDown = event.currentTarget.dataset.active === "true";
  if (isTopDown) {
    setOrbitView();
    event.currentTarget.dataset.active = "false";
    event.currentTarget.textContent = "TOP-DOWN";
  } else {
    setTopDownView();
    event.currentTarget.dataset.active = "true";
    event.currentTarget.textContent = "3D ORBIT";
  }
});
document.querySelector("#toggle-landmarks").addEventListener("click", event => {
  const visible = event.currentTarget.dataset.visible !== "false";
  scene.children.filter(child => child.name.startsWith("Landmark ·") ||
    child.isSprite).forEach(child => { child.visible = !visible; });
  event.currentTarget.dataset.visible = String(!visible);
  event.currentTarget.textContent = !visible ? "HIDE LABELS" : "SHOW LABELS";
});

const regionSummary = Object.entries(data.regionCounts)
  .map(([id, count]) => id + ": " + count.toLocaleString())
  .join("  ·  ");
status.textContent = "4,000 × 4,000 m  ·  " + data.vertexCount.toLocaleString() +
  " terrain samples  ·  " + data.triangleCount.toLocaleString() + " triangles  ·  " +
  (data.coverageRatio * 100).toFixed(1) + "% sampled-cell coverage  ·  " +
  data.minElevation.toFixed(1) + " to " + data.maxElevation.toFixed(1) + " m elevation";
document.querySelector("#regions").textContent = regionSummary +
  "  ·  max adjacent grade: " + data.maxAdjacentGrade.toFixed(2) +
  " m/m  ·  region seam edges: " + data.regionBoundaryEdgeCount.toLocaleString() +
  "  ·  max seam height delta: " +
  data.maxRegionBoundaryHeightDelta.toFixed(1) + " m" +
  "  ·  river net drop: " + data.riverProfile.netDrop.toFixed(1) +
  " m  ·  uphill along river: " + data.riverProfile.cumulativeUphill.toFixed(1) + " m";

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();

addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
