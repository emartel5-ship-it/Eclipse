import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { rockFootprintDistance } from "./world/collisions/rock-footprint.js";
import { createPrototypeEnvironment } from "./world/environment/prototype-environment.js";
import { createGatheringNode } from "./systems/interactions/gathering-node.js";
import { isTraversalTestEnvironmentEnabled } from "./systems/traversal-test-environment.js";
import { createAnimationLookup } from "./player/animations/action-lookup.js";
import { sampleFixedWorldSurfaceAt } from "./world/terrain/fixed-world-surface-sampler.js";
import { WORLD_SIZE } from "./world/terrain/world-layout.js";
import { sceneToWorldCoordinates, worldToSceneCoordinates, worldHeightToSceneHeight, PROTOTYPE_WORLD_ORIGIN } from "./world/terrain/prototype-world-transform.js";
import { createAncientForestVegetationRuntime } from "./world/environment/ancient-forest-vegetation-runtime.js";
import { createCloseRangeGroundDetail } from "./world/environment/close-range-ground-detail.js";
import { createWorldPoiAndLakeRuntime } from "./world/environment/world-poi-and-lakes.js";
import { createWorldAmbientRuntime } from "./world/environment/world-ambient-runtime.js";
import { createWorldTerrainRuntime } from "./world/terrain/world-terrain-runtime.js";
import {
  buildForestKingdomRoadSurfaceData
} from "./world/terrain/forest-kingdom-road-surface.js";
import { buildAncientForestRiverSurfaceData } from "./world/water/ancient-forest-river-surface.js";
import { buildHighlandsForestRiverSurfaceData } from "./world/water/highlands-forest-river-surface.js";
import { buildMossfallWaterfallData } from "./world/water/mossfall-waterfall.js";
import { patchFlowingWaterShader } from "./world/water/flowing-water-shader.js";
import { buildHighlandsBridgeSceneObject, createHighlandsBridgeSurfaceSampler } from "./world/terrain/highlands-bridge-scene.js";
import { buildHighlandsApproachSceneObject, createHighlandsApproachSurfaceSampler } from "./world/terrain/highlands-approach-scene.js";
import { syncCameraCollisionObjects, shouldRefreshCameraCollision } from "./world/collisions/camera-collision-objects.js";
import { attachWorldProgressPreview } from "./world/terrain/world-progress-preview.js";
import { createWorldMapView } from "./world/terrain/world-map-view.js";
import { createVeilstagTestRuntime } from "./world/creatures/veilstag-test-runtime.js";
import { createVeilstagWorldRuntime } from "./world/creatures/veilstag-world-runtime.js";

const MODEL_URL = "./Meshy_AI_Emerald_Ranger_20261215_animate.glb";
const loading = document.querySelector("#loading");
const loadingMessage = document.querySelector("#loading-message");
const progressBar = document.querySelector("#progress-bar");
const hud = document.querySelector("#hud");
const errorBox = document.querySelector("#error");
const errorMessage = document.querySelector("#error-message");
const status = document.querySelector("#status");
const testMapMode = new URLSearchParams(window.location.search).get("mode") === "test";
const terrainQaMode = new URLSearchParams(window.location.search).get("qa") === "terrain";
const worldMap = testMapMode ? null : createWorldMapView(document.querySelector("#game"));
const animatedWaterMaterials = [];
const riverCurrentSamplers = [];

function createFlowingWaterMaterial({
  color,
  opacity,
  flowSpeed,
  rippleAmplitude,
  verticalFlow = false,
  turbulence = 0.5
}) {
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.2,
    metalness: 0.025,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  material.onBeforeCompile = shader => {
    patchFlowingWaterShader(shader, { flowSpeed, rippleAmplitude, verticalFlow, turbulence });
    material.userData.eclipseWaterShader = shader;
  };
  material.customProgramCacheKey = () =>
    "eclipse-flowing-water-" + (verticalFlow ? "vertical" : "surface") +
    "-" + flowSpeed + "-" + rippleAmplitude + "-" + turbulence;
  animatedWaterMaterials.push(material);
  return material;
}

function createRapidsRockMeshes(rocks) {
  if (!rocks?.length) return;
  const geometry = new THREE.IcosahedronGeometry(1, 1);
  const material = new THREE.MeshStandardMaterial({
    color: 0x686b63,
    roughness: 0.94,
    metalness: 0
  });
  for (const rock of rocks) {
    const scenePoint = worldToSceneCoordinates(rock.x, rock.z);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = "ECLIPSE submerged rapids boulder";
    mesh.position.set(
      scenePoint.x,
      worldHeightToSceneHeight(rock.y),
      scenePoint.z
    );
    mesh.scale.set(rock.radius * 1.2, rock.radius * 0.82, rock.radius);
    mesh.rotation.set(rock.rotation * 0.17, rock.rotation, rock.rotation * 0.31);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
}

function createRiverBankMesh(data, name) {
  if (!data?.bankPositions?.length || !data.bankIndices?.length) return null;
  const geometry = new THREE.BufferGeometry();
  const positions = [];
  for (let i = 0; i < data.bankPositions.length; i += 3) {
    const worldX = data.bankPositions[i];
    const worldY = data.bankPositions[i + 1];
    const worldZ = data.bankPositions[i + 2];
    const scenePoint = worldToSceneCoordinates(worldX, worldZ);
    positions.push(scenePoint.x, worldHeightToSceneHeight(worldY), scenePoint.z);
  }
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(data.bankColors, 3));
  geometry.setIndex(data.bankIndices);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    metalness: 0,
    side: THREE.DoubleSide
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.renderOrder = 1;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  scene.add(mesh);
  return mesh;
}

function createRiverbedMesh(data, name, color) {
  if (!data?.channelBedPositions?.length || !data.channelBedIndices?.length) return null;
  const geometry = new THREE.BufferGeometry();
  const positions = [];
  for (let i = 0; i < data.channelBedPositions.length; i += 3) {
    const worldX = data.channelBedPositions[i];
    const worldY = data.channelBedPositions[i + 1];
    const worldZ = data.channelBedPositions[i + 2];
    const scenePoint = worldToSceneCoordinates(worldX, worldZ);
    positions.push(scenePoint.x, worldHeightToSceneHeight(worldY), scenePoint.z);
  }
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(data.channelBedUvs, 2));
  geometry.setIndex(data.channelBedIndices);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.96,
    metalness: 0,
    side: THREE.DoubleSide
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.renderOrder = 1;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  scene.add(mesh);
  return mesh;
}

const scene = new THREE.Scene();
// ECLIPSE's hybrid fantasy look uses a clear blue-green atmosphere, warm
// sunlight and cooler fill light. Keep the test arena's short fog unchanged.
scene.background = new THREE.Color(testMapMode ? 0x9bb8a4 : 0xa8cbd8);
scene.fog = testMapMode
  ? new THREE.Fog(0x9bb8a4, 120, 360)
  : new THREE.FogExp2(0xa8cbd8, 0.00019);

// Match the main-world far plane to the fog cutoff; the test map keeps its
// shorter independent depth range.
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, testMapMode ? 500 : 4700);
camera.position.set(0, 4.5, 8);

const renderer = new THREE.WebGLRenderer({
  // Avoid the extra multisample buffer on integrated GPUs. The capped pixel
  // ratio keeps the native render target manageable without changing geometry.
  antialias: false,
  powerPreference: "high-performance",
  // Preserve the drawing buffer only in the terrain QA capture mode.
  preserveDrawingBuffer: terrainQaMode
});
renderer.setPixelRatio(terrainQaMode ? 1 : Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = !terrainQaMode;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
document.querySelector("#game").prepend(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xe8f3f5, 0x536b43, 1.65));
const sun = new THREE.DirectionalLight(0xffe2b8, 2.85);
sun.position.set(-24, 38, 16);
sun.castShadow = true;
sun.shadow.mapSize.set(1536, 1536);
sun.shadow.camera.left = -35;
sun.shadow.camera.right = 35;
sun.shadow.camera.top = 35;
sun.shadow.camera.bottom = -35;
scene.add(sun);

// A soft cool fill keeps forest shade and mountain faces readable without
// flattening the warm key light or turning the scene into a grey desert.
const skyFill = new THREE.DirectionalLight(0xa9c8e7, 0.38);
skyFill.position.set(28, 22, -30);
scene.add(skyFill);

// Read-only render diagnostics let CI verify the actual game view's depth range.
globalThis.__ECLIPSE_RENDER_DIAGNOSTICS__ = () => {
  const gl = renderer.getContext();
  const pixel = new Uint8Array(4);
  try {
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  } catch (error) {
    pixel.fill(0);
  }
  const canvasStyle = getComputedStyle(renderer.domElement);
  return Object.freeze({
    cameraFar: camera.far,
    fogNear: scene.fog.near,
    fogFar: scene.fog.far,
    cameraPosition: camera.position.toArray(),
    cameraRotation: camera.rotation.toArray(),
    sceneChildCount: scene.children.length,
    sceneBackground: scene.background?.isColor ? "#" + scene.background.getHexString() : String(scene.background),
    contextLost: gl.isContextLost(),
    glError: gl.getError(),
    pixelRGBA: Array.from(pixel),
    renderCalls: renderer.info.render.calls,
    renderTriangles: renderer.info.render.triangles,
    canvasWidth: renderer.domElement.width,
    canvasHeight: renderer.domElement.height,
    canvasOpacity: canvasStyle.opacity,
    canvasDisplay: canvasStyle.display,
    canvasVisibility: canvasStyle.visibility
  });
};

// The live world now uses streamed chunks from the complete authored terrain plan.
let worldTerrainRuntime = null;
let worldTerrainRuntimePromise = Promise.resolve(null);
let sampleHighlandsBridgeSurface = () => null;
let sampleHighlandsApproachSurface = () => null;
if (!testMapMode) {
worldTerrainRuntimePromise = createWorldTerrainRuntime(scene, {
  textureLoader: new THREE.TextureLoader(),
  chunkSize: 256,
  // Keep 4 m detail in the player's current chunk. The terrain runtime
  // automatically uses 8 m and 16 m lattices in surrounding rings, while the
  // distant shell remains the same authored terrain at 32 m spacing.
  sampleSpacing: 4,
  // A 3×3 detailed window keeps nearby terrain responsive. The interleaved
  // distant shell covers the rest of the authored 4 km world underneath it.
  radius: 1,
  maxActiveChunks: 64
});

// Render the authored Ancient Forest river as a separate water ribbon. Its
// centerline and elevation come from the real fixed-world terrain sampler.
const forestRiverData = buildAncientForestRiverSurfaceData();
if (!forestRiverData.empty) riverCurrentSamplers.push(forestRiverData.sampleRiverCurrentAt);
if (!forestRiverData.empty) {
  createRiverBankMesh(forestRiverData, "ECLIPSE Ancient Forest natural riverbanks");
  createRiverbedMesh(forestRiverData, "ECLIPSE Ancient Forest riverbed", 0x514d3f);
  const riverGeometry = new THREE.BufferGeometry();
  const riverPositions = [];
  for (let i = 0; i < forestRiverData.positions.length; i += 3) {
    const worldX = forestRiverData.positions[i];
    const worldY = forestRiverData.positions[i + 1];
    const worldZ = forestRiverData.positions[i + 2];
    const scenePoint = worldToSceneCoordinates(worldX, worldZ);
    riverPositions.push(
      scenePoint.x,
      worldHeightToSceneHeight(worldY),
      scenePoint.z
    );
  }
  riverGeometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(riverPositions, 3)
  );
  riverGeometry.setAttribute(
    "uv",
    new THREE.Float32BufferAttribute(forestRiverData.uvs, 2)
  );
  riverGeometry.setIndex(forestRiverData.indices);
  riverGeometry.computeVertexNormals();
  riverGeometry.computeBoundingBox();
  riverGeometry.computeBoundingSphere();

  const riverMaterial = createFlowingWaterMaterial({
    color: 0x4f9697,
    opacity: 0.82,
    flowSpeed: 1.35,
    rippleAmplitude: 0.035,
    turbulence: 0.28
  });
  const riverMesh = new THREE.Mesh(riverGeometry, riverMaterial);
  riverMesh.name = "ECLIPSE Ancient Forest river surface";
  riverMesh.renderOrder = 2;
  riverMesh.receiveShadow = false;
  riverMesh.castShadow = false;

  scene.add(riverMesh);
}

// Complete the upper main-river route through the active mountain gorge.
// This ribbon uses the same fixed terrain samples as the streamed landscape.
const highlandsForestRiverData = buildHighlandsForestRiverSurfaceData();
if (!highlandsForestRiverData.empty) riverCurrentSamplers.push(highlandsForestRiverData.sampleRiverCurrentAt);
if (!highlandsForestRiverData.empty) {
  createRiverBankMesh(highlandsForestRiverData, "ECLIPSE Highlands gorge natural riverbanks");
  createRiverbedMesh(highlandsForestRiverData, "ECLIPSE Highlands gorge riverbed", 0x4b4a43);
  createRapidsRockMeshes(highlandsForestRiverData.rapidsRocks);
  const gorgeRiverGeometry = new THREE.BufferGeometry();
  const gorgeRiverPositions = [];
  for (let i = 0; i < highlandsForestRiverData.positions.length; i += 3) {
    const worldX = highlandsForestRiverData.positions[i];
    const worldY = highlandsForestRiverData.positions[i + 1];
    const worldZ = highlandsForestRiverData.positions[i + 2];
    const scenePoint = worldToSceneCoordinates(worldX, worldZ);
    gorgeRiverPositions.push(
      scenePoint.x,
      worldHeightToSceneHeight(worldY),
      scenePoint.z
    );
  }
  gorgeRiverGeometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(gorgeRiverPositions, 3)
  );
  gorgeRiverGeometry.setAttribute(
    "uv",
    new THREE.Float32BufferAttribute(highlandsForestRiverData.uvs, 2)
  );
  gorgeRiverGeometry.setIndex(highlandsForestRiverData.indices);
  gorgeRiverGeometry.computeVertexNormals();
  gorgeRiverGeometry.computeBoundingBox();
  gorgeRiverGeometry.computeBoundingSphere();

  const gorgeRiverMaterial = createFlowingWaterMaterial({
    color: 0x4b858f,
    opacity: 0.86,
    flowSpeed: 2.05,
    rippleAmplitude: 0.025,
    turbulence: 0.92
  });
  const gorgeRiverMesh = new THREE.Mesh(gorgeRiverGeometry, gorgeRiverMaterial);
  gorgeRiverMesh.name = "ECLIPSE Highlands–Forest gorge river";
  gorgeRiverMesh.renderOrder = 2;
  gorgeRiverMesh.receiveShadow = false;
  gorgeRiverMesh.castShadow = false;
  scene.add(gorgeRiverMesh);

  // Broken whitewater streaks are placed only in the measured steep-grade
  // section. Their positions are sampled from the same gorge water profile.
  if (highlandsForestRiverData.foamPositions.length > 0) {
    const rapidsFoamGeometry = new THREE.BufferGeometry();
    const rapidsFoamPositions = [];
    for (let i = 0; i < highlandsForestRiverData.foamPositions.length; i += 3) {
      const worldX = highlandsForestRiverData.foamPositions[i];
      const worldY = highlandsForestRiverData.foamPositions[i + 1];
      const worldZ = highlandsForestRiverData.foamPositions[i + 2];
      const scenePoint = worldToSceneCoordinates(worldX, worldZ);
      rapidsFoamPositions.push(
        scenePoint.x,
        worldHeightToSceneHeight(worldY),
        scenePoint.z
      );
    }
    rapidsFoamGeometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(rapidsFoamPositions, 3)
    );
    rapidsFoamGeometry.setAttribute(
      "uv",
      new THREE.Float32BufferAttribute(highlandsForestRiverData.foamUvs, 2)
    );
    rapidsFoamGeometry.setIndex(highlandsForestRiverData.foamIndices);
    rapidsFoamGeometry.computeVertexNormals();
    rapidsFoamGeometry.computeBoundingBox();
    rapidsFoamGeometry.computeBoundingSphere();

    const rapidsFoamMaterial = createFlowingWaterMaterial({
      color: 0xa9d8dc,
      opacity: 0.48,
      flowSpeed: 3.65,
      rippleAmplitude: 0.012
    });
    const rapidsFoamMesh = new THREE.Mesh(rapidsFoamGeometry, rapidsFoamMaterial);
    rapidsFoamMesh.name = "ECLIPSE Highlands gorge rapids foam";
    rapidsFoamMesh.renderOrder = 3;
    rapidsFoamMesh.castShadow = false;
    rapidsFoamMesh.receiveShadow = false;
    scene.add(rapidsFoamMesh);
  }
}

// Mossfall's waterfall is generated from the actual downhill break sampled
// along the authored tributary. No drop means no fabricated waterfall mesh.
const mossfallWaterfallData = buildMossfallWaterfallData();
if (!mossfallWaterfallData.empty) {
  const waterfallGeometry = new THREE.BufferGeometry();
  const waterfallPositions = [];
  for (let i = 0; i < mossfallWaterfallData.positions.length; i += 3) {
    const worldX = mossfallWaterfallData.positions[i];
    const worldY = mossfallWaterfallData.positions[i + 1];
    const worldZ = mossfallWaterfallData.positions[i + 2];
    const scenePoint = worldToSceneCoordinates(worldX, worldZ);
    waterfallPositions.push(
      scenePoint.x,
      worldHeightToSceneHeight(worldY),
      scenePoint.z
    );
  }
  waterfallGeometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(waterfallPositions, 3)
  );
  waterfallGeometry.setAttribute(
    "uv",
    new THREE.Float32BufferAttribute(mossfallWaterfallData.uvs, 2)
  );
  waterfallGeometry.setIndex(mossfallWaterfallData.indices);
  waterfallGeometry.computeVertexNormals();
  waterfallGeometry.computeBoundingBox();
  waterfallGeometry.computeBoundingSphere();

  const waterfallMaterial = createFlowingWaterMaterial({
    color: 0x91c7c8,
    opacity: 0.9,
    flowSpeed: 2.8,
    rippleAmplitude: 0.018,
    verticalFlow: true
  });
  const waterfallMesh = new THREE.Mesh(waterfallGeometry, waterfallMaterial);
  waterfallMesh.name = "ECLIPSE Mossfall waterfall";
  waterfallMesh.renderOrder = 3;
  waterfallMesh.castShadow = false;
  waterfallMesh.receiveShadow = false;
  scene.add(waterfallMesh);
}

// Place the complete Mossfall ravine bridge in the live world. Its authored
// geometry is in world coordinates; this group offset aligns it with the
// same Ranger's Clearing origin used by streamed terrain and the player.
const highlandsBridge = buildHighlandsBridgeSceneObject();
scene.add(highlandsBridge);
sampleHighlandsBridgeSurface = createHighlandsBridgeSurfaceSampler(highlandsBridge);

// Render the full Ranger's Clearing → Old Village route as a terrain-conforming
// road ribbon. Poly Haven's CC0 mossy-soil maps provide the first real surface.
const forestKingdomRoadData = buildForestKingdomRoadSurfaceData();
const forestKingdomRoadGeometry = new THREE.BufferGeometry();
const forestKingdomRoadPositions = [];
for (let i = 0; i < forestKingdomRoadData.positions.length; i += 3) {
  const worldX = forestKingdomRoadData.positions[i];
  const worldY = forestKingdomRoadData.positions[i + 1];
  const worldZ = forestKingdomRoadData.positions[i + 2];
  const scenePoint = worldToSceneCoordinates(worldX, worldZ);
  forestKingdomRoadPositions.push(
    scenePoint.x,
    worldHeightToSceneHeight(worldY),
    scenePoint.z
  );
}
forestKingdomRoadGeometry.setAttribute(
  "position",
  new THREE.Float32BufferAttribute(forestKingdomRoadPositions, 3)
);
forestKingdomRoadGeometry.setAttribute(
  "uv",
  new THREE.Float32BufferAttribute(forestKingdomRoadData.uvs, 2)
);
forestKingdomRoadGeometry.setIndex(forestKingdomRoadData.indices);
forestKingdomRoadGeometry.computeVertexNormals();
forestKingdomRoadGeometry.computeBoundingBox();
forestKingdomRoadGeometry.computeBoundingSphere();
const roadTextureLoader = new THREE.TextureLoader();
function loadRoadTexture(path, colorSpace = THREE.NoColorSpace) {
  const texture = roadTextureLoader.load(path, undefined, undefined, error => {
    console.warn("ECLIPSE road texture unavailable:", path, error);
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = colorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return texture;
}
const forestKingdomRoadMaterial = new THREE.MeshStandardMaterial({
  map: loadRoadTexture(
    "/assets/textures/terrain/forest/mossy-soil/albedo.jpg",
    THREE.SRGBColorSpace
  ),
  normalMap: loadRoadTexture("/assets/textures/terrain/forest/mossy-soil/normal.jpg"),
  roughnessMap: loadRoadTexture("/assets/textures/terrain/forest/mossy-soil/roughness.jpg"),
  roughness: 0.96,
  metalness: 0
});
forestKingdomRoadMaterial.normalScale.set(0.55, 0.55);
const forestKingdomRoadMesh = new THREE.Mesh(
  forestKingdomRoadGeometry,
  forestKingdomRoadMaterial
);
forestKingdomRoadMesh.name = "ECLIPSE Forest–Kingdom overland road";
forestKingdomRoadMesh.receiveShadow = true;
forestKingdomRoadMesh.castShadow = false;
forestKingdomRoadMesh.frustumCulled = true;
scene.add(forestKingdomRoadMesh);

// The road's broad verge ribbons are intentionally not rendered yet. Their
// separate textured strips read as detached flat bands against the live ground;
// keep the playable landscape unobstructed until they can be blended into terrain.


// Render the authored Mossfall-to-Broken-Pass trail ribbons directly over
// the continuous streamed ground. Detached verge strips stay disabled; the
// bridge span remains the separate modeled timber assembly.
const highlandsTrailTexture = loadRoadTexture(
  "/assets/textures/terrain/forest/mossy-soil/albedo.jpg",
  THREE.SRGBColorSpace
);
const highlandsTrailNormal = loadRoadTexture("/assets/textures/terrain/forest/mossy-soil/normal.jpg");
const highlandsTrailRoughness = loadRoadTexture("/assets/textures/terrain/forest/mossy-soil/roughness.jpg");
const highlandsRockTexture = loadRoadTexture(
  "/assets/textures/terrain/forest/forest-rock/albedo.jpg",
  THREE.SRGBColorSpace
);
const highlandsRockNormal = loadRoadTexture("/assets/textures/terrain/forest/forest-rock/normal.jpg");
const highlandsRockRoughness = loadRoadTexture("/assets/textures/terrain/forest/forest-rock/roughness.jpg");
const highlandsForestTrailMaterial = new THREE.MeshStandardMaterial({
  map: highlandsTrailTexture,
  normalMap: highlandsTrailNormal,
  roughnessMap: highlandsTrailRoughness,
  roughness: 0.97,
  metalness: 0
});
highlandsForestTrailMaterial.normalScale.set(0.62, 0.62);
const highlandsMountainTrailMaterial = new THREE.MeshStandardMaterial({
  map: highlandsRockTexture,
  normalMap: highlandsRockNormal,
  roughnessMap: highlandsRockRoughness,
  roughness: 0.99,
  metalness: 0
});
highlandsMountainTrailMaterial.normalScale.set(0.78, 0.78);
const highlandsApproachRoute = buildHighlandsApproachSceneObject({
  forestTrailMaterial: highlandsForestTrailMaterial,
  highlandTrailMaterial: highlandsMountainTrailMaterial
});
scene.add(highlandsApproachRoute);
sampleHighlandsApproachSurface = createHighlandsApproachSurfaceSampler(highlandsApproachRoute);


}
const traversalTestEnvironmentEnabled =
  isTraversalTestEnvironmentEnabled(window.location.search);

// Terrain is authored in the fixed world heightfields; no placeholder mound meshes.
const environmentColliders = createPrototypeEnvironment(scene, {
  includeTraversalTestProps: traversalTestEnvironmentEnabled || testMapMode
});
if (testMapMode) {
  // A compact, self-contained asset test ground. It deliberately avoids all
  // 4 km terrain, biome textures, water, roads and vegetation streaming.
  const testGround = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 120),
    new THREE.MeshStandardMaterial({ color: 0x536b4d, roughness: 0.96, metalness: 0 })
  );
  testGround.name = "ECLIPSE lightweight Meshy test ground";
  testGround.rotation.x = -Math.PI / 2;
  testGround.position.y = -0.08;
  testGround.receiveShadow = true;
  scene.add(testGround);
}
const playerCollisionRadius = 0.42;

// Temporary movement-test geometry is opt-in so it does not dominate the
// authored Ranger's Clearing view during normal play.
const staircases = [];
function addStaircase(x, startZ, stepCount = 32, stepDepth = 0.58, stepRise = 0.22) {
  const width = 3.6;
  const stairMat = new THREE.MeshStandardMaterial({ color: 0x777b78, roughness: 0.96 });
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0x555b58, roughness: 1 });
  for (let i = 0; i < stepCount; i++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(width, stepRise, stepDepth + 0.025),
      stairMat
    );
    step.position.set(
      x,
      (i + 0.5) * stepRise,
      startZ - (i + 0.5) * stepDepth
    );
    step.castShadow = true;
    step.receiveShadow = true;
    scene.add(step);
  }
  const totalHeight = stepCount * stepRise;
  const endZ = startZ - stepCount * stepDepth;
  const landing = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.45, 3.4),
    edgeMat
  );
  landing.position.set(x, totalHeight - 0.225, endZ - 1.7);
  landing.castShadow = true;
  landing.receiveShadow = true;
  scene.add(landing);
  for (const side of [-1, 1]) {
    const sideWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, totalHeight, stepCount * stepDepth + 0.2),
      edgeMat
    );
    sideWall.position.set(x + side * (width / 2 + 0.11), totalHeight / 2, startZ - stepCount * stepDepth / 2);
    sideWall.castShadow = true;
    scene.add(sideWall);
  }
  staircases.push({ x, startZ, endZ, stepCount, stepDepth, stepRise, width, totalHeight });
}
const climbableSurfaces = (traversalTestEnvironmentEnabled || testMapMode) ? [{
  x: 0, width: 4.4, frontZ: -5.35, depth: 0.35, bottomY: 0, topY: 3.8
}] : [];
if (traversalTestEnvironmentEnabled || testMapMode) {
  addStaircase(-8, -7.5);
  const climbingWall = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 3.8, 0.35),
    new THREE.MeshStandardMaterial({ color: 0x596d70, roughness: 0.9 })
  );
  climbingWall.position.set(0, 1.9, -5.35);
  climbingWall.castShadow = true;
  climbingWall.receiveShadow = true;
  scene.add(climbingWall);
  const climbLedge = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 0.3, 1.35),
    new THREE.MeshStandardMaterial({ color: 0x777b78, roughness: 0.95 })
  );
  climbLedge.position.set(0, 3.65, -6.25);
  climbLedge.castShadow = true;
  climbLedge.receiveShadow = true;
  scene.add(climbLedge);
}

// A clearly visible test resource placed near the starting clearing.
let gatheringNode = createGatheringNode(scene);


// The old prototype test pool has been removed. Swimming will be re-enabled
// when authored water volumes are integrated with the new terrain.

// The player root stays separate from the imported model so movement is controlled by game physics.
const player = new THREE.Group();
scene.add(player);
let veilstagTestRuntime = null;
let veilstagWorldRuntime = null;
if (testMapMode) veilstagTestRuntime = createVeilstagTestRuntime(scene, player);
else veilstagWorldRuntime = createVeilstagWorldRuntime(scene, player);
let mixer = null;
let actions = {};
let activeAction = null;
let trimmedJumpAction = null;
let trimmedRollAction = null;
let modelReady = false;
let verticalVelocity = 0;
let fallStartY = 0;
const highFallLandingDistance = 2.0;
const horizontalVelocity = new THREE.Vector3();
let grounded = true;
let landingStarted = false;
let landingClip = null;
let combatAction = null;
let combatActionActive = false;
let combatActionFinishedThisFrame = false;
let combatIdleBlendPending = false;
let hitReactionActive = false;
let hitReactionAction = null;
let hitReactionCooldown = 0;
let deathActive = false;
let deathAction = null;
let deathTimer = 0;
let gatheringActive = false;
let gatheringAction = null;
let gatheringTimer = 0;
let gatheredCount = 0;
let miningActive = false;
let miningAction = null;
let miningTimer = 0;
let swimmingActive = false;
let swimmingZone = null;
let swimmingAction = null;
let characterModel = null;
let climbingActive = false;
let climbingAction = null;
let climbingSurface = null;
let climbingLastAnimatedY = 0;
let climbingCycleHeight = 0;
let climbingLastDirection = 0;
const trainingShots = [];
let rootMotionNode = null;
const rootMotionLast = new THREE.Vector3();
const rootMotionBase = new THREE.Vector3();
const keys = new Set();
const clock = new THREE.Clock();
let cameraYaw = 0;
let cameraPitch = 0.22;
let flightMode = false;
const flightCruiseSpeed = 42;
const flightBoostMultiplier = 3.6;
let qaCameraOverride = false;
let cameraDistance = 6.8;
const minCameraDistance = 3.2;
const maxCameraDistance = 10.5;

function playAction(next, fadeDuration = 0.18) {
  if (!next || next === activeAction) return;
  // Give the completed combat pose a longer blend back to locomotion.
  if (combatIdleBlendPending) {
    fadeDuration = 0.42;
    combatIdleBlendPending = false;
  }
  next.reset().fadeIn(fadeDuration).play();
  if (activeAction) activeAction.fadeOut(fadeDuration);
  activeAction = next;
}

const {
  idleAction, walkAction, runAction, jumpAction, fallAction, landAction,
  rollAction, attackAction, tripleComboAction, hitReactionClip,
  gatheringClip, miningClip, swimmingClip, climbingClip, deathClip
} = createAnimationLookup(actions, () => trimmedRollAction);

function findClimbableSurface() {
  for (const surface of climbableSurfaces) {
    const withinWidth = Math.abs(player.position.x - surface.x) <= surface.width / 2 - 0.2;
    const wallFaceZ = surface.frontZ + surface.depth / 2;
    // The player approaches this wall from its positive-Z side.
    const nearFront = player.position.z >= wallFaceZ - 0.2 &&
      player.position.z <= wallFaceZ + 1.6;
    const inHeight = player.position.y <= surface.topY - 0.25;
    if (withinWidth && nearFront && inHeight) return surface;
  }
  return null;
}

function beginClimbing() {
  if (!modelReady || climbingActive || combatActionActive || gatheringActive || deathActive) return false;
  const surface = findClimbableSurface();
  if (!surface) return false;
  climbingSurface = surface;
  climbingActive = true;
  grounded = false;
  verticalVelocity = 0;
  horizontalVelocity.set(0, 0, 0);
  // Keep a little more clearance from the wall to avoid clipping during the
  // authored hand-and-foot motion.
  player.position.z = surface.frontZ + surface.depth / 2 + 0.62;
  player.position.y = Math.max(surface.bottomY, player.position.y);
  climbingLastDirection = 0;
  player.rotation.y = Math.PI;
  climbingAction = climbingClip();
  if (climbingAction) {
    // The climb pose loops while moving and pauses exactly where it is when
    // the player releases W/S. Gameplay height is controlled separately.
    climbingAction.setLoop(THREE.LoopRepeat, Infinity);
    climbingAction.clampWhenFinished = false;
    climbingAction.paused = false;
    climbingAction.timeScale = 1;
    climbingAction.reset().fadeIn(0.16).play();
    if (activeAction && activeAction !== climbingAction) activeAction.fadeOut(0.16);
    activeAction = climbingAction;
  }
  status.textContent = climbingAction
    ? "Climbing · hold W up / S down · release to stop · Space to jump away"
    : "Climbing · hold W up / S down · release to stop · Space to jump away";
  return true;
}

function stopClimbing(jumpAway = false) {
  if (!climbingActive) return;
  climbingActive = false;
  climbingSurface = null;

  // Stop the climb clip cleanly before starting another full-body animation.
  // This prevents its reversed pose from blending into the jump or locomotion.
  const finishedClimbAction = climbingAction;
  climbingAction = null;
  if (finishedClimbAction) {
    finishedClimbAction.fadeOut(0.06);
    finishedClimbAction.stop();
    finishedClimbAction.enabled = false;
  }
  if (activeAction === finishedClimbAction) activeAction = null;

  if (jumpAway) {
    verticalVelocity = 5.8;
    fallStartY = player.position.y;
    grounded = false;
    landingStarted = false;
    landingClip = null;
    status.textContent = "You jumped away!";
    if (activeAction) activeAction.fadeOut(0.08);
    activeAction = null;
    if (trimmedJumpAction) {
      trimmedJumpAction.reset().fadeIn(0.12).play();
      activeAction = trimmedJumpAction;
    } else {
      playAction(jumpAction(), 0.12);
    }
  } else {
    grounded = true;
    verticalVelocity = 0;
    status.textContent = "Climbing finished";
    const stillMoving = keys.has("KeyW") || keys.has("KeyA") ||
      keys.has("KeyS") || keys.has("KeyD") ||
      keys.has("ArrowUp") || keys.has("ArrowDown") ||
      keys.has("ArrowLeft") || keys.has("ArrowRight");
    const running = keys.has("ShiftLeft") || keys.has("ShiftRight");
    playAction(stillMoving ? (running ? runAction() : walkAction()) : idleAction(), 0.16);
  }
}

function startGathering() {
  if (!modelReady || !grounded || gatheringActive || !gatheringNode || !gatheringNode.visible) return;
  const distance = Math.hypot(
    player.position.x - gatheringNode.position.x,
    player.position.z - gatheringNode.position.z
  );
  if (distance > 2.35) {
    status.textContent = "Move closer to the glowing resource to gather it.";
    return;
  }
  // Invisible center-screen aim point with a forgiving angular pickup cone.
  // The tolerance grows with distance, so the player need not aim precisely.
  const aimDirection = camera.getWorldDirection(new THREE.Vector3()).normalize();
  const resourcePoint = gatheringNode.position.clone().add(new THREE.Vector3(0, 0.55, 0));
  const toResource = resourcePoint.sub(camera.position);
  const aimDepth = toResource.dot(aimDirection);
  const aimOffset = toResource.addScaledVector(aimDirection, -aimDepth).length();
  const aimTolerance = THREE.MathUtils.clamp(aimDepth * Math.tan(THREE.MathUtils.degToRad(7)), 0.8, 1.35);
  if (aimDepth <= 0 || aimOffset > aimTolerance) {
    status.textContent = "Aim the camera roughly toward the glowing resource, then press E.";
    return;
  }
  gatheringAction = gatheringClip();
  gatheringActive = true;
  gatheringTimer = gatheringAction ? Math.max(0.9, gatheringAction.getClip().duration) : 1.6;
  combatActionActive = false;
  combatAction = null;
  hitReactionActive = false;
  horizontalVelocity.set(0, 0, 0);
  if (gatheringAction) {
    gatheringAction.setLoop(THREE.LoopOnce, 1);
    gatheringAction.clampWhenFinished = true;
    gatheringAction.reset().fadeIn(0.12).play();
    if (activeAction && activeAction !== gatheringAction) activeAction.fadeOut(0.12);
    activeAction = gatheringAction;
  }
  status.textContent = "Gathering resource…";
}

function finishGathering() {
  gatheringActive = false;
  if (gatheringAction) gatheringAction.stop();
  gatheringAction = null;
  if (gatheringNode) {
    scene.remove(gatheringNode);
    gatheringNode = null;
  }
  gatheredCount++;
  status.textContent = `Gathered ${gatheredCount} resource${gatheredCount === 1 ? "" : "s"}!`;
  combatIdleBlendPending = true;
}

function startMining() {
  if (!modelReady || !grounded || miningActive || swimmingActive || climbingActive || gatheringActive || deathActive) return;
  let nearestRock = null;
  let nearestDistance = Infinity;
  for (const obstacle of environmentColliders) {
    if (obstacle.type !== "rock") continue;
    const distance = Math.hypot(player.position.x - obstacle.x, player.position.z - obstacle.z);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestRock = obstacle;
    }
  }
  if (!nearestRock || nearestDistance > 2.7) {
    status.textContent = "Move closer to a rock to mine it.";
    return;
  }
  const dx = nearestRock.x - player.position.x;
  const dz = nearestRock.z - player.position.z;
  player.rotation.y = Math.atan2(dx, dz);
  miningAction = miningClip();
  miningActive = true;
  miningTimer = miningAction ? Math.max(1.1, miningAction.getClip().duration) : 1.8;
  horizontalVelocity.set(0, 0, 0);
  if (miningAction) {
    miningAction.setLoop(THREE.LoopOnce, 1);
    miningAction.clampWhenFinished = true;
    miningAction.reset().fadeIn(0.12).play();
    if (activeAction && activeAction !== miningAction) activeAction.fadeOut(0.12);
    activeAction = miningAction;
    status.textContent = "Mining…";
  } else {
    status.textContent = "Mining animation clip not found.";
  }
}

function finishMining() {
  miningActive = false;
  if (miningAction) miningAction.stop();
  miningAction = null;
  if (activeAction) activeAction = null;
  playAction(idleAction(), 0.16);
  status.textContent = "Mining finished";
}

function isInsideSwimmingZone() {
  const worldPosition = sceneToWorldCoordinates(player.position.x, player.position.z);
  if (!worldPosition || riverCurrentSamplers.length === 0) {
    swimmingZone = null;
    return false;
  }

  let strongest = null;
  for (const sampleCurrent of riverCurrentSamplers) {
    const current = sampleCurrent(worldPosition.x, worldPosition.z, {
      influenceWidth: 7.2,
      baseSpeed: 1.65,
      gradeScale: 5.5,
      waterOffset: 1.25
    });
    if (current && (!strongest || current.influence > strongest.influence)) {
      strongest = current;
    }
  }
  if (!strongest || strongest.waterHalfWidth <= 0 ||
      strongest.distanceToCenterline > strongest.waterHalfWidth + 0.55) {
    swimmingZone = null;
    return false;
  }

  // Compare the real local ground against the sampled water surface. The
  // character only switches to swimming once the water is deep enough to
  // cover the lower body; shallow margins remain walkable/wadeable.
  const localGround = surfaceAt(player.position.x, player.position.z);
  const waterSurface = worldHeightToSceneHeight(strongest.waterHeight);
  const depth = waterSurface - localGround;
  if (!Number.isFinite(depth) || depth < 0.72) {
    swimmingZone = null;
    return false;
  }

  swimmingZone = {
    swimY: waterSurface - 1.08,
    waterSurface,
    depth,
    current: strongest
  };
  return true;
}

function syncSwimmingAnimation() {
  const wantsSwimAnimation = swimmingActive &&
    (keys.has("KeyW") || keys.has("ArrowUp") ||
     keys.has("KeyS") || keys.has("ArrowDown") ||
     keys.has("KeyA") || keys.has("ArrowLeft") ||
     keys.has("KeyD") || keys.has("ArrowRight"));

  if (wantsSwimAnimation && !swimmingAction) {
    swimmingAction = swimmingClip();
    if (swimmingAction) {
      swimmingAction.setLoop(THREE.LoopPingPong, Infinity);
      swimmingAction.clampWhenFinished = false;
      swimmingAction.timeScale = 0.72;
      swimmingAction.reset().fadeIn(0.18).play();
      if (activeAction && activeAction !== swimmingAction) activeAction.fadeOut(0.18);
      activeAction = swimmingAction;
    }
  } else if (!wantsSwimAnimation && swimmingAction) {
    const finishedSwimAction = swimmingAction;
    swimmingAction = null;
    finishedSwimAction.fadeOut(0.1);
    finishedSwimAction.stop();
    finishedSwimAction.enabled = false;
    if (activeAction === finishedSwimAction) activeAction = null;
    if (swimmingActive) playAction(idleAction(), 0.12);
  }
}

function updateSwimmingState(dt) {
  const shouldSwim = grounded && isInsideSwimmingZone();
  if (shouldSwim === swimmingActive) {
    if (swimmingActive) {
      // Ease down through the surface on entry and gently bob toward the
      // correct immersion depth instead of snapping onto the water plane.
      player.position.y = THREE.MathUtils.damp(
        player.position.y,
        swimmingZone.swimY,
        5.5,
        dt
      );
      if (characterModel) characterModel.rotation.x = -0.10;
    } else if (characterModel) characterModel.rotation.x = 0;
    return;
  }

  swimmingActive = shouldSwim;
  if (characterModel) characterModel.rotation.x = swimmingActive ? -0.06 : 0;
  if (swimmingActive) {
    // Preserve the entry height and let the next frames smoothly submerge.
    verticalVelocity = 0;
    status.textContent = "Entering water · hold W to swim";
  } else {
    if (swimmingAction) {
      const finishedSwimAction = swimmingAction;
      swimmingAction = null;
      // Let the fade finish naturally; stopping immediately would pop
      // the swim pose and briefly mix it with the land animation.
      finishedSwimAction.fadeOut(0.16);
      if (activeAction === finishedSwimAction) activeAction = null;
    }
    // Reset the swimming lean before starting the land locomotion pose.
    if (characterModel) characterModel.rotation.x = 0;
    player.position.y = surfaceAt(player.position.x, player.position.z);
    verticalVelocity = 0;
    grounded = true;
    activeAction = null;
    const moving = keys.has("KeyW") || keys.has("KeyA") || keys.has("KeyS") || keys.has("KeyD") ||
      keys.has("ArrowUp") || keys.has("ArrowDown") || keys.has("ArrowLeft") || keys.has("ArrowRight");
    const running = keys.has("ShiftLeft") || keys.has("ShiftRight");
    playAction(moving ? (running ? runAction() : walkAction()) : idleAction(), 0.18);
    status.textContent = "Out of water";
  }
}

function startDeathTest() {
  if (!modelReady || deathActive) return;
  deathAction = deathClip();
  deathActive = true;
  deathTimer = deathAction ? Math.max(2.2, deathAction.getClip().duration) + 0.5 : 2.5;
  gatheringActive = false;
  hitReactionActive = false;
  combatActionActive = false;
  combatAction = null;
  horizontalVelocity.set(0, 0, 0);
  if (gatheringAction) gatheringAction.stop();
  gatheringAction = null;
  if (deathAction) {
    deathAction.setLoop(THREE.LoopOnce, 1);
    deathAction.clampWhenFinished = true;
    deathAction.reset().fadeIn(0.08).play();
    if (activeAction && activeAction !== deathAction) activeAction.fadeOut(0.08);
    activeAction = deathAction;
  }
  status.textContent = deathAction ? "Death animation test…" : "No Death animation clip found.";
}

function fireDeathTestProjectile() {
  if (!modelReady || deathActive) return;
  const forward = new THREE.Vector3(
    Math.sin(player.rotation.y),
    0,
    Math.cos(player.rotation.y)
  );
  const origin = player.position.clone().addScaledVector(forward, 8);
  origin.y += 1.0;
  const target = player.position.clone();
  target.y += 0.85;
  const direction = target.sub(origin).normalize();
  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 12, 10),
    new THREE.MeshStandardMaterial({
      color: 0x9b6cff,
      emissive: 0x6330ff,
      emissiveIntensity: 2.0,
      roughness: 0.3
    })
  );
  orb.position.copy(origin);
  scene.add(orb);
  trainingShots.push({ mesh: orb, velocity: direction.multiplyScalar(10), life: 2.5, kind: "death" });
}

function startHitReaction(knockbackX, knockbackZ) {
  if (!modelReady || !hitReactionAction || hitReactionCooldown > 0) return;
  if (combatAction) combatAction.stop();
  combatAction = null;
  combatActionActive = false;
  combatActionFinishedThisFrame = false;
  hitReactionActive = true;
  hitReactionCooldown = 1.1;
  // Apply a small collision-checked recoil without forcing a fall, so the
  // Hit Reaction clip remains visible for its full duration.
  movePlayerWithCollisions(knockbackX * 0.09, knockbackZ * 0.09, 0.09);
  hitReactionAction.setLoop(THREE.LoopOnce, 1);
  hitReactionAction.clampWhenFinished = true;
  hitReactionAction.reset().fadeIn(0.08).play();
  if (activeAction && activeAction !== hitReactionAction) activeAction.fadeOut(0.08);
  activeAction = hitReactionAction;
}

function fireTrainingShot() {
  if (!modelReady) return;
  const forward = new THREE.Vector3(
    Math.sin(player.rotation.y),
    0,
    Math.cos(player.rotation.y)
  );
  const origin = player.position.clone().addScaledVector(forward, 8);
  origin.y += 1.0;
  const target = player.position.clone();
  target.y += 0.9;
  const direction = target.sub(origin).normalize();
  const shot = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 12, 10),
    new THREE.MeshStandardMaterial({
      color: 0xff7838,
      emissive: 0xff3b12,
      emissiveIntensity: 1.8,
      roughness: 0.35
    })
  );
  shot.position.copy(origin);
  shot.castShadow = true;
  scene.add(shot);
  trainingShots.push({ mesh: shot, velocity: direction.multiplyScalar(13), life: 2.5 });
}

function updateTrainingShots(dt) {
  hitReactionCooldown = Math.max(0, hitReactionCooldown - dt);
  for (let i = trainingShots.length - 1; i >= 0; i--) {
    const shot = trainingShots[i];
    shot.life -= dt;
    shot.mesh.position.addScaledVector(shot.velocity, dt);
    const dx = shot.mesh.position.x - player.position.x;
    const dy = shot.mesh.position.y - (player.position.y + 0.9);
    const dz = shot.mesh.position.z - player.position.z;
    if (dx * dx + dy * dy + dz * dz < 0.72 * 0.72) {
      if (shot.kind === "death") {
        startDeathTest();
      } else {
        const away = new THREE.Vector3(-shot.velocity.x, 0, -shot.velocity.z).normalize();
        startHitReaction(away.x * 3.0, away.z * 3.0);
      }
      shot.life = 0;
    }
    if (shot.life <= 0) {
      scene.remove(shot.mesh);
      shot.mesh.geometry.dispose();
      shot.mesh.material.dispose();
      trainingShots.splice(i, 1);
    }
  }
}

function startCombatAction(action) {
  if (!modelReady || !grounded || landingStarted || !action) return false;
  combatAction = action;
  combatActionActive = true;
  combatActionFinishedThisFrame = false;
  if (rootMotionNode) rootMotionLast.copy(rootMotionNode.position);
  action.setLoop(THREE.LoopOnce, 1);
  action.clampWhenFinished = true;
  action.reset().fadeIn(0.12).play();
  if (activeAction && activeAction !== action) activeAction.fadeOut(0.12);
  activeAction = action;
  return true;
}
function applyCombatRootMotion(dt) {
  if (!combatActionActive && !combatActionFinishedThisFrame) return;
  if (!rootMotionNode) {
    if (combatActionFinishedThisFrame) {
      if (combatAction) combatAction.stop();
      combatActionFinishedThisFrame = false;
      combatActionActive = false;
      combatAction = null;
    }
    return;
  }
  const current = rootMotionNode.position;
  const deltaX = current.x - rootMotionLast.x;
  const deltaZ = current.z - rootMotionLast.z;
  rootMotionLast.copy(current);
  const worldDelta = new THREE.Vector3(deltaX, 0, deltaZ).applyAxisAngle(
    new THREE.Vector3(0, 1, 0),
    player.rotation.y
  );
  // Move root-motion in short collision-checked steps. This prevents attacks
  // and the Triple Combo from carrying the player through rocks or trees.
  const distance = Math.hypot(worldDelta.x, worldDelta.z);
  const steps = Math.max(1, Math.ceil(distance / 0.08));
  for (let i = 0; i < steps; i++) {
    movePlayerWithCollisions(
      worldDelta.x / steps,
      worldDelta.z / steps,
      dt / steps
    );
  }
  // Keep the animated rig centered on the gameplay root. The extracted
  // horizontal movement is transferred to the player group instead.
  rootMotionNode.position.x = rootMotionBase.x;
  rootMotionNode.position.z = rootMotionBase.z;
  if (combatActionFinishedThisFrame) {
    // The clip is clamped at its last frame. Stop it after transferring the
    // final root-motion delta, so the next mixer update cannot restore the
    // animated root's old position and visually snap the character backward.
    if (combatAction) combatAction.stop();
    rootMotionNode.position.x = rootMotionBase.x;
    rootMotionNode.position.z = rootMotionBase.z;
    combatActionFinishedThisFrame = false;
    combatActionActive = false;
    combatAction = null;
    combatIdleBlendPending = true;
  }
}

const loader = new GLTFLoader();
loader.load(
  MODEL_URL,
  gltf => {
    const model = gltf.scene;
    characterModel = model;
    const bounds = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    bounds.getSize(size);
    const height = Math.max(size.y, 0.01);
    const scale = 1.8 / height;
    model.scale.setScalar(scale);
    const scaledBounds = new THREE.Box3().setFromObject(model);
    model.position.y -= scaledBounds.min.y;
    model.traverse(obj => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (obj.material) {
          obj.material.side = THREE.FrontSide;
        }
      }
    });
    player.add(model);
    if (gltf.animations?.length) {
      mixer = new THREE.AnimationMixer(model);
      model.traverse(obj => {
        if (!rootMotionNode && obj.isBone && /root|hips|pelvis/i.test(obj.name)) {
          rootMotionNode = obj;
        }
      });
      if (rootMotionNode) {
        rootMotionBase.copy(rootMotionNode.position);
        rootMotionLast.copy(rootMotionNode.position);
      }
      mixer.addEventListener("finished", event => {
        if (event.action === combatAction) combatActionFinishedThisFrame = true;
        if (event.action === hitReactionAction) {
          hitReactionActive = false;
          if (hitReactionAction) hitReactionAction.stop();
          combatIdleBlendPending = true;
        }
      });
      for (const clip of gltf.animations) {
        actions[clip.name] = mixer.clipAction(clip);
        if (!trimmedRollAction && /roll|dodge/i.test(clip.name) && clip.duration > 0.2) {
          // Preserve the original beginning of the Roll and trim only its
          // ending before the return-to-start loop/recovery section.
          const fps = 30;
          const firstFrame = 0;
          const endFrame = Math.max(2, Math.floor(clip.duration * 0.63 * fps));
          const rollClip = THREE.AnimationUtils.subclip(
            clip,
            `${clip.name}_main_roll_only`,
            firstFrame,
            endFrame,
            fps
          );
          trimmedRollAction = mixer.clipAction(rollClip);
          trimmedRollAction.setLoop(THREE.LoopOnce, 1);
          trimmedRollAction.clampWhenFinished = true;
        }
        if (!trimmedJumpAction && /jump|take.?off/i.test(clip.name) && clip.duration > 0.5) {
          // Keep the airborne middle of the authored jump, trimming its takeoff
          // and landing portions. Physics still controls the character's height.
          const fps = 30;
          const firstFrame = Math.floor((clip.duration * 0.15) * fps);
          const lastFrame = Math.max(firstFrame + 1, Math.floor((clip.duration * 0.85) * fps));
          const airborneClip = THREE.AnimationUtils.subclip(
            clip,
            `${clip.name}_airborne`,
            firstFrame,
            lastFrame,
            fps
          );
          trimmedJumpAction = mixer.clipAction(airborneClip);
          trimmedJumpAction.setLoop(THREE.LoopOnce, 1);
          trimmedJumpAction.clampWhenFinished = true;
          // Keep the takeoff/airborne pose brief for responsive combat movement.
          trimmedJumpAction.timeScale = airborneClip.duration / 0.65;
        }
      }
    }
    hitReactionAction = hitReactionClip();
    // Place the character feet on the same authored surface used by terrain rendering.
    player.position.set(0, surfaceAt(0, 0) + 0.05, 0);
    modelReady = true;
    playAction(idleAction());
    loading.classList.add("hidden");
    hud.classList.remove("hidden");
    status.textContent = testMapMode
      ? `MESHY TEST MAP · ${gltf.animations?.length ?? 0} animations`
      : gltf.animations?.length
        ? `Ready · ${gltf.animations.length} animations · E gather / M mine`
        : "Character ready · no animation clips found";
  },
  progress => {
    if (progress.total) {
      const pct = Math.round((progress.loaded / progress.total) * 100);
      progressBar.style.width = pct + "%";
      loadingMessage.textContent = `Loading character… ${pct}%`;
    } else {
      loadingMessage.textContent = "Loading character…";
    }
  },
  error => {
    console.error("ECLIPSE model load failed:", error);
    loading.classList.add("hidden");
    errorBox.classList.remove("hidden");
    errorMessage.textContent = "The game could not fetch the GLB. Check the file name and make sure the project is being served from the repository root.";
  }
);

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(terrainQaMode ? 1 : Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight);
}
addEventListener("resize", resize);

function toggleFlightMode() {
  if (!modelReady || climbingActive || deathActive) return false;
  flightMode = !flightMode;
  horizontalVelocity.set(0, 0, 0);
  verticalVelocity = 0;
  if (flightMode) {
    grounded = false;
    status.textContent = "FLIGHT · 42 m/s · SPACE up · CTRL down · SHIFT boost · V to land";
  } else {
    const ground = surfaceAt(player.position.x, player.position.z);
    if (player.position.y <= ground + 0.25) {
      player.position.y = ground;
      grounded = true;
    } else {
      grounded = false;
      fallStartY = player.position.y;
    }
    status.textContent = grounded ? "Flight ended · back on the ground" : "Flight ended · falling";
  }
  const flightButton = document.querySelector("#flight-toggle");
  if (flightButton) {
    flightButton.textContent = flightMode ? "LAND" : "TAKE OFF";
    flightButton.setAttribute("aria-pressed", String(flightMode));
  }
  return true;
}

const flightButton = document.querySelector("#flight-toggle");
flightButton?.addEventListener("click", event => {
  event.preventDefault();
  event.stopPropagation();
  toggleFlightMode();
});

addEventListener("keydown", e => {
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === "KeyV") {
    toggleFlightMode();
    return;
  }
  if (flightMode && ["Space","ControlLeft","ControlRight"].includes(e.code)) return;
  if (e.code === "KeyC") {
    startCombatAction(rollAction());
  } else if (e.code === "KeyF") {
    startCombatAction(attackAction());
  } else if (e.code === "KeyG") {
    startCombatAction(tripleComboAction());
  } else if (e.code === "KeyT") {
    fireTrainingShot();
  } else if (e.code === "KeyY") {
    fireDeathTestProjectile();
  } else if (e.code === "KeyE") {
    startGathering();
  }
  if (e.code === "Space" && modelReady && climbingActive) {
    stopClimbing(true);
    return;
  }
  // Jumping is disabled while swimming; use directional movement to reach shore.
  if (e.code === "Space" && swimmingActive) return;
  // Space is reserved for ordinary jumping (or letting go while climbing).
  if (e.code === "Space" && grounded && modelReady) {
    combatAction = null;
    combatActionActive = false;
    combatActionFinishedThisFrame = false;
    // Normal jumps use responsive game physics, not the authored Jump clip.
    verticalVelocity = 7.2;
    fallStartY = player.position.y;
    grounded = false;
    landingStarted = false;
    landingClip = null;
    if (activeAction) {
      activeAction.fadeOut(0.08);
      activeAction = null;
    }
    if (trimmedJumpAction) {
      trimmedJumpAction.reset().fadeIn(0.16).play();
      activeAction = trimmedJumpAction;
    }
  }
});
addEventListener("keyup", e => keys.delete(e.code));
addEventListener("blur", () => keys.clear());

// Pointer lock uses an invisible center-screen aim point; no crosshair is drawn.

const mouseLockHint = document.createElement("div");
mouseLockHint.textContent = "Click the game to lock mouse · Esc to unlock";
Object.assign(mouseLockHint.style, {
  position: "fixed", left: "50%", top: "18px", transform: "translateX(-50%)",
  zIndex: "20", padding: "7px 11px", borderRadius: "6px",
  background: "rgba(0,0,0,.48)", color: "white", font: "12px sans-serif",
  pointerEvents: "none", textAlign: "center"
});
document.body.appendChild(mouseLockHint);

renderer.domElement.addEventListener("click", () => {
  if (document.pointerLockElement !== renderer.domElement) {
    renderer.domElement.requestPointerLock?.();
  }
});
document.addEventListener("pointerlockchange", () => {
  const locked = document.pointerLockElement === renderer.domElement;
  mouseLockHint.textContent = locked
    ? "Mouse locked · Esc to unlock"
    : "Click the game to lock mouse · Esc to unlock";
});
document.addEventListener("pointerlockerror", () => {
  mouseLockHint.textContent = "Mouse lock unavailable · try clicking the game again";
});
document.addEventListener("mousemove", e => {
  if (document.pointerLockElement !== renderer.domElement) return;
  cameraYaw -= e.movementX * 0.003;
  cameraPitch = THREE.MathUtils.clamp(cameraPitch + e.movementY * 0.0025, -.05, .8);
});

// Mouse wheel smoothly changes the third-person camera distance.
renderer.domElement.addEventListener("wheel", e => {
  e.preventDefault();
  cameraDistance = THREE.MathUtils.clamp(
    cameraDistance + Math.sign(e.deltaY) * 0.65,
    minCameraDistance,
    maxCameraDistance
  );
}, { passive: false });

function canOccupyPosition(x, z, feetY = player.position.y) {
  const worldPosition = sceneToWorldCoordinates(x, z);
  const authoredSurface = !testMapMode && worldPosition
    ? sampleFixedWorldSurfaceAt(worldPosition.x, worldPosition.z)
    : null;
  if (!testMapMode && !authoredSurface &&
      sampleHighlandsBridgeSurface(x, z) === null &&
      sampleHighlandsApproachSurface(x, z) === null) return false;
  if (testMapMode && (Math.abs(x) > 58 || Math.abs(z) > 58)) return false;

  for (const obstacle of environmentColliders) {
    if (obstacle.type === "climbable") {
      const insideWall = Math.abs(x - obstacle.x) < obstacle.width / 2 + playerCollisionRadius &&
        Math.abs(z - obstacle.z) < obstacle.depth / 2 + playerCollisionRadius;
      // Allow an upward jump to clear the wall instead of hitting an invisible
      // side collider. Ordinary grounded movement still respects the wall.
      if (insideWall && !(!grounded && verticalVelocity > 0.15)) return false;
      continue;
    }
    if (obstacle.type === "rock") {
      const nextDistance = rockFootprintDistance(obstacle, x, z);
      const currentDistance = rockFootprintDistance(obstacle, player.position.x, player.position.z);
      if (nextDistance >= playerCollisionRadius) continue;

      // If already overlapping, permit movement that reduces the overlap.
      const escaping = currentDistance < playerCollisionRadius &&
        nextDistance > currentDistance + 0.0005;
      if (escaping) continue;

      // Rising jumps can pass the side; landing is checked against the mesh.
      if (!grounded && verticalVelocity > 0.15) continue;
      const rockTopHere = rockSurfaceAt(obstacle, x, z);
      if (rockTopHere !== null && feetY >= rockTopHere - 0.1) continue;
      return false;
    }

    const minDistance = obstacle.radius + playerCollisionRadius;
    const dx = x - obstacle.x;
    const dz = z - obstacle.z;
    if (dx * dx + dz * dz < minDistance * minDistance) return false;
  }
  return true;
}
function isOnStaircase(x, z) {
  return staircases.some(stairs =>
    Math.abs(x - stairs.x) <= stairs.width / 2 + playerCollisionRadius &&
    z <= stairs.startZ + stairs.stepDepth &&
    z >= stairs.endZ - 3.4 - playerCollisionRadius
  );
}

const rockSurfaceRaycaster = new THREE.Raycaster();
const rockSurfaceOrigin = new THREE.Vector3();
const rockSurfaceDown = new THREE.Vector3(0, -1, 0);

function rockSurfaceHit(obstacle, x, z) {
  // Raycast only near the actual outline, with a small edge margin.
  if (rockFootprintDistance(obstacle, x, z) > playerCollisionRadius + 0.12) return null;
  rockSurfaceOrigin.set(x, obstacle.rayTop, z);
  rockSurfaceRaycaster.set(rockSurfaceOrigin, rockSurfaceDown);
  rockSurfaceRaycaster.far = obstacle.rayTop + 1;
  return rockSurfaceRaycaster.intersectObject(obstacle.mesh, false)[0] || null;
}
function rockSurfaceAt(obstacle, x, z) {
  const hit = rockSurfaceHit(obstacle, x, z);
  return hit ? hit.point.y : null;
}
function canClimbRockTo(x, z, horizontalDistance) {
  for (const obstacle of environmentColliders) {
    if (obstacle.type !== "rock") continue;
    const hit = rockSurfaceHit(obstacle, x, z);
    if (!hit?.face) continue;
    const normal = hit.face.normal.clone().applyMatrix3(
      new THREE.Matrix3().getNormalMatrix(obstacle.mesh.matrixWorld)
    ).normalize();
    // Walkable rock faces may be steep, but near-vertical sides remain blocked.
    if (normal.y <= 0.38) continue;
    const allowedRise = horizontalDistance * 2.5 + 0.055;
    if (hit.point.y > player.position.y && hit.point.y - player.position.y <= allowedRise) {
      return true;
    }
  }
  return false;
}
function surfaceAt(x, z) {
  // Player ground sampling uses the same authoritative world query as the
  // rendered terrain, transformed into the prototype's local coordinate frame.
  const worldPosition = sceneToWorldCoordinates(x, z);
  const authoredSurface = !testMapMode && worldPosition
    ? sampleFixedWorldSurfaceAt(worldPosition.x, worldPosition.z)
    : null;
  let surface = testMapMode ? 0 : (authoredSurface && Number.isFinite(authoredSurface.surfaceHeight)
    ? worldHeightToSceneHeight(authoredSurface.surfaceHeight)
    : 0);
  const bridgeDeckHeight = sampleHighlandsBridgeSurface(x, z);
  if (bridgeDeckHeight !== null) surface = Math.max(surface, bridgeDeckHeight);
  const approachTrailHeight = sampleHighlandsApproachSurface(x, z);
  if (approachTrailHeight !== null) surface = Math.max(surface, approachTrailHeight);
  for (const obstacle of environmentColliders) {
    if (obstacle.type !== "rock") continue;
    const rockTopHere = rockSurfaceAt(obstacle, x, z);
    if (rockTopHere !== null) surface = Math.max(surface, rockTopHere);
  }

  // Treat each stair tread and the top landing as walkable surfaces.
  // The ledge above the marked climbing wall is a walkable landing.
  // The climb landing is now behind the wall on its far (negative-Z) side.
  if ((traversalTestEnvironmentEnabled || testMapMode) && Math.abs(x) <= 2.0 && z >= -7.0 && z <= -5.55) {
    surface = Math.max(surface, 3.8);
  }
  for (const stairs of staircases) {
    if (Math.abs(x - stairs.x) > stairs.width / 2 - playerCollisionRadius * 0.25) continue;
    if (z <= stairs.startZ && z > stairs.endZ) {
      const index = Math.min(
        stairs.stepCount - 1,
        Math.floor((stairs.startZ - z) / stairs.stepDepth)
      );
      surface = Math.max(surface, (index + 1) * stairs.stepRise);
    } else if (z <= stairs.endZ && z >= stairs.endZ - 3.4) {
      surface = Math.max(surface, stairs.totalHeight);
    }
  }
  return surface;
}

// A development-only landmark teleport lets browser QA inspect the actual
// streamed world away from the deliberately flat starting meadow. It does
// not change the player's normal spawn or add a user-facing map control.
if (import.meta.env.DEV) {
  globalThis.__ECLIPSE_QA_TELEPORT_TO_WORLD__ = ({
    x,
    z,
    yaw = 0,
    pitch = 0.12
  } = {}) => {
    if (!Number.isFinite(x) || !Number.isFinite(z)) {
      throw new Error("ECLIPSE QA teleport requires finite world coordinates.");
    }
    const authoredSurface = sampleFixedWorldSurfaceAt(x, z);
    if (!authoredSurface || !Number.isFinite(authoredSurface.surfaceHeight)) {
      throw new Error("ECLIPSE QA teleport target is outside authored surface terrain.");
    }
    const scenePoint = worldToSceneCoordinates(x, z);
    const sceneHeight = surfaceAt(scenePoint.x, scenePoint.z);
    player.position.set(scenePoint.x, sceneHeight + 0.05, scenePoint.z);
    player.rotation.y = 0;
    horizontalVelocity.set(0, 0, 0);
    verticalVelocity = 0;
    fallStartY = player.position.y;
    grounded = true;
    landingStarted = false;
    climbingActive = false;
    swimmingActive = false;
    deathActive = false;
    keys.clear();
    cameraYaw = Number.isFinite(yaw) ? yaw : 0;
    cameraPitch = THREE.MathUtils.clamp(
      Number.isFinite(pitch) ? pitch : 0.12,
      -0.05,
      0.8
    );
    cameraTargetInitialized = false;
    worldTerrainRuntime?.update(x, z);
    return Object.freeze({
      worldX: x,
      worldZ: z,
      regionId: authoredSurface.regionId,
      terrainHeight: authoredSurface.terrainHeight,
      sceneX: scenePoint.x,
      sceneY: sceneHeight,
      sceneZ: scenePoint.z,
      playerY: player.position.y
    });
  };

  globalThis.__ECLIPSE_QA_SET_CAMERA__ = ({
    cameraX,
    cameraZ,
    cameraHeightAboveGround = 300,
    targetX,
    targetZ,
    targetHeightAboveGround = 10
  } = {}) => {
    if (![cameraX, cameraZ, targetX, targetZ,
      cameraHeightAboveGround, targetHeightAboveGround].every(Number.isFinite)) {
      throw new Error("ECLIPSE QA camera requires finite world coordinates and height offsets.");
    }
    const cameraSurface = sampleFixedWorldSurfaceAt(cameraX, cameraZ);
    const targetSurface = sampleFixedWorldSurfaceAt(targetX, targetZ);
    if (!cameraSurface || !targetSurface) {
      throw new Error("ECLIPSE QA camera points must be inside authored surface terrain.");
    }
    const cameraWorld = worldToSceneCoordinates(cameraX, cameraZ);
    const targetWorld = worldToSceneCoordinates(targetX, targetZ);
    camera.position.set(
      cameraWorld.x,
      worldHeightToSceneHeight(cameraSurface.surfaceHeight + cameraHeightAboveGround),
      cameraWorld.z
    );
    camera.lookAt(
      targetWorld.x,
      worldHeightToSceneHeight(targetSurface.surfaceHeight + targetHeightAboveGround),
      targetWorld.z
    );
    camera.updateMatrixWorld(true);
    qaCameraOverride = true;
    return Object.freeze({
      cameraWorld: { x: cameraX, z: cameraZ, height: cameraSurface.surfaceHeight + cameraHeightAboveGround },
      targetWorld: { x: targetX, z: targetZ, height: targetSurface.surfaceHeight + targetHeightAboveGround },
      cameraPosition: camera.position.toArray(),
      targetPosition: targetWorld
    });
  };

  globalThis.__ECLIPSE_QA_SCENE_DIAGNOSTICS__ = () => {
    const worldPosition = sceneToWorldCoordinates(
      player.position.x,
      player.position.z
    );
    const terrainMeshes = scene.children
      .filter(object => object.isMesh && object.userData?.worldChunkId)
      .map(mesh => ({
        id: mesh.userData.worldChunkId,
        regionId: mesh.userData.regionId,
        visible: mesh.visible,
        position: mesh.position.toArray(),
        vertexCount: mesh.geometry.getAttribute("position")?.count ?? 0,
        triangleCount: (mesh.geometry.index?.count ?? 0) / 3,
        boundsMin: mesh.geometry.boundingBox?.min.toArray() ?? null,
        boundsMax: mesh.geometry.boundingBox?.max.toArray() ?? null,
        materialCount: Array.isArray(mesh.material) ? mesh.material.length : 1
      }));
    return Object.freeze({
      playerPosition: player.position.toArray(),
      worldPosition,
      cameraPosition: camera.position.toArray(),
      cameraFar: camera.far,
      terrainMeshCount: terrainMeshes.length,
      terrainMeshes: Object.freeze(terrainMeshes)
    });
  };
}

function movePlayerWithCollisions(dx, dz, dt) {
  // Resolve each axis separately so the player can slide along obstacles.
  // Keep the grounded height continuous instead of snapping at every stair riser.
  const maxStepUp = 0.26;
  const nextX = player.position.x + dx;
  const xSurface = surfaceAt(nextX, player.position.z);
  const xCanClimbRock = canClimbRockTo(nextX, player.position.z, Math.abs(dx));
  if (
    canOccupyPosition(nextX, player.position.z, xSurface) &&
    (!grounded || xSurface <= player.position.y + maxStepUp || xCanClimbRock)
  ) {
    player.position.x = nextX;
  }

  const nextZ = player.position.z + dz;
  const zSurface = surfaceAt(player.position.x, nextZ);
  const zCanClimbRock = canClimbRockTo(player.position.x, nextZ, Math.abs(dz));
  if (
    canOccupyPosition(player.position.x, nextZ, zSurface) &&
    (!grounded || zSurface <= player.position.y + maxStepUp || zCanClimbRock)
  ) {
    player.position.z = nextZ;
  }

  // Smoothly follow the new tread height. This also eases downward when walking
  // down stairs, while preserving the existing step-height limit.
  if (grounded) {
    const targetSurface = surfaceAt(player.position.x, player.position.z);
    const climbingRock = targetSurface > player.position.y &&
      canClimbRockTo(player.position.x, player.position.z, Math.hypot(dx, dz));
    if (Math.abs(targetSurface - player.position.y) <= maxStepUp || climbingRock) {
      // Follow descending steps quickly; use a quicker but still smooth blend
      // while climbing a rock so the feet keep contact with its sloped surface.
      const heightFollowSpeed = targetSurface < player.position.y ? 36 : (climbingRock ? 24 : 15);
      player.position.y = THREE.MathUtils.damp(
        player.position.y,
        targetSurface,
        heightFollowSpeed,
        dt
      );
      if (Math.abs(targetSurface - player.position.y) < 0.003) {
        player.position.y = targetSurface;
      }
    }
  }
}

const cameraTarget = new THREE.Vector3();
const rawCameraTarget = new THREE.Vector3();
let cameraTargetInitialized = false;
const desiredCamera = new THREE.Vector3();
const cameraDirection = new THREE.Vector3();
const cameraRaycaster = new THREE.Raycaster();
const cameraBlockers = [];
const cameraBlockerSnapshot = [];
const cameraHits = [];
const cameraCollisionClock = { elapsed: 1 / 30 };
let cameraSafeDistance = 10.5;

function movingFlightInput(forward, side, vertical) {
  return forward !== 0 || side !== 0 || vertical !== 0;
}

function updatePlayer(dt) {
  if (!modelReady) return;
  if (flightMode) {
    const forwardInput = (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) -
      (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0);
    const sideInput = (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) -
      (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0);
    const verticalInput = (keys.has("Space") ? 1 : 0) -
      (keys.has("ControlLeft") || keys.has("ControlRight") ? 1 : 0);
    const pitchCos = Math.cos(cameraPitch);
    const forward = new THREE.Vector3(
      -Math.sin(cameraYaw) * pitchCos,
      Math.sin(cameraPitch),
      -Math.cos(cameraYaw) * pitchCos
    );
    const right = new THREE.Vector3(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));
    const direction = forward.multiplyScalar(forwardInput)
      .addScaledVector(right, sideInput)
      .add(new THREE.Vector3(0, verticalInput, 0));
    if (direction.lengthSq() > 1) direction.normalize();
    const boosting = keys.has("ShiftLeft") || keys.has("ShiftRight");
    const speed = flightCruiseSpeed * (boosting ? flightBoostMultiplier : 1);
    const next = player.position.clone().addScaledVector(direction, speed * dt);
    const worldPosition = sceneToWorldCoordinates(next.x, next.z);
    // Flight must not depend on a ground-surface hit: the terrain sampler can
    // legitimately return no sample at chunk seams or while distant terrain streams.
    // Clamp only against the authored 4 km world bounds; altitude is unrestricted.
    const insideWorld = testMapMode
      ? Math.abs(next.x) <= 58 && Math.abs(next.z) <= 58
      : worldPosition &&
        worldPosition.x >= WORLD_SIZE.minX && worldPosition.x <= WORLD_SIZE.maxX &&
        worldPosition.z >= WORLD_SIZE.minZ && worldPosition.z <= WORLD_SIZE.maxZ;
    if (insideWorld) player.position.copy(next);
    horizontalVelocity.set(0, 0, 0);
    verticalVelocity = 0;
    grounded = false;
    if (movingFlightInput(forwardInput, sideInput, verticalInput)) {
      const flatForward = new THREE.Vector3(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
      const flatDirection = flatForward.multiplyScalar(forwardInput)
        .addScaledVector(right, sideInput);
      if (flatDirection.lengthSq() > 0.001) {
        player.rotation.y = Math.atan2(flatDirection.x, flatDirection.z);
      }
    }
    if (mixer) mixer.update(dt);
    status.textContent = boosting
      ? "FLIGHT BOOST · 151 m/s · V to land"
      : "FLIGHT · 42 m/s · SPACE up · CTRL down · SHIFT boost · V to land";
    return;
  }
  // Holding W automatically attaches to a marked climbable wall as soon as
  // the player reaches it; no separate jump/interaction key is required.
  if (!climbingActive && keys.has("KeyW")) beginClimbing();
  // Lock directional movement during Attack, Roll and Triple Combo so
  // player input cannot rotate or slide the character out of the authored pose.
  if (climbingActive && climbingSurface) {
    const surface = climbingSurface;
    // Climbing is vertical only; A/D and left/right do not move the player sideways.
    player.position.z = surface.frontZ + surface.depth / 2 + 0.62;
    player.rotation.y = Math.PI;
    const climbDirection = (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) -
      (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0);
    if (climbingAction) {
      // Reverse the actual Meshy animation when climbing down. Keep its
      // current frame when changing direction for a natural reversal.
      if (climbDirection !== 0 && climbingLastDirection !== 0 &&
          climbDirection !== climbingLastDirection) {
        const duration = climbingAction.getClip().duration;
        if (climbDirection < 0 && climbingAction.time < 0.03) {
          climbingAction.time = duration;
        } else if (climbDirection > 0 && climbingAction.time > duration - 0.03) {
          climbingAction.time = 0;
        }
      }
      climbingAction.timeScale = climbDirection < 0 ? -1 : 1;
      climbingAction.paused = climbDirection === 0;
    }
    if (climbDirection !== 0) climbingLastDirection = climbDirection;
    if (mixer) mixer.update(dt);
    // Keep the animated pose, but prevent the Meshy root bone from translating
    // the rig independently of the character controller.
    if (rootMotionNode) rootMotionNode.position.y = rootMotionBase.y;

    if (climbDirection > 0) {
      player.position.y = Math.min(surface.topY - 0.2, player.position.y + 1.05 * dt);
    } else if (climbDirection < 0) {
      player.position.y = Math.max(surface.bottomY, player.position.y - 1.05 * dt);
    }

    if (climbDirection > 0 && player.position.y >= surface.topY - 0.21) {
      // Move across the top onto the landing platform on the far side.
      player.position.y = surface.topY;
      player.position.z = surface.frontZ - surface.depth / 2 - 0.72;
      player.rotation.y = Math.PI;
      stopClimbing(false);
    } else if (climbDirection < 0 && player.position.y <= surface.bottomY + 0.01) {
      // Reaching the bottom returns the player to the approach side.
      player.position.y = surface.bottomY;
      player.position.z = surface.frontZ + surface.depth / 2 + 0.62;
      stopClimbing(false);
    } else if (climbDirection === 0) {
      status.textContent = "Climbing · paused · W up / S down · Space to jump away";
    }
    return;
  }
  // Lock directional movement during combat, hit reaction, gathering, and death.
  const combatMovementLocked = combatActionActive || hitReactionActive || gatheringActive || miningActive || deathActive || landingStarted;
  const forwardInput = combatMovementLocked ? 0 :
    (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) - (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0);
  const sideInput = combatMovementLocked ? 0 :
    (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) - (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0);
  const moving = forwardInput !== 0 || sideInput !== 0;
  const running = keys.has("ShiftLeft") || keys.has("ShiftRight");
  const speed = swimmingActive ? 2.4 : (running ? 7.2 : 4.2);
  const desiredVelocity = new THREE.Vector3();
  if (moving) {
    const input = new THREE.Vector2(sideInput, forwardInput).normalize();
    const sinYaw = Math.sin(cameraYaw);
    const cosYaw = Math.cos(cameraYaw);

    // All swimming directions are relative to the camera: W forward, S
    // backward, A left, and D right, including diagonal combinations.
    const dx = input.x * cosYaw - input.y * sinYaw;
    const dz = -input.x * sinYaw - input.y * cosYaw;
    desiredVelocity.set(dx * speed, 0, dz * speed);

    // Face the direction of travel while keeping movement camera-relative.
    const targetRotation = Math.atan2(dx, dz);
    const angleDifference = Math.atan2(
      Math.sin(targetRotation - player.rotation.y),
      Math.cos(targetRotation - player.rotation.y)
    );
    player.rotation.y += angleDifference * (1 - Math.exp(-16 * dt));
  }

  // Water current is a velocity contribution, not a per-frame impulse.
  // Applying it to the desired velocity keeps drift stable across frame rates
  // and prevents acceleration from growing without a physical limit.
  if (swimmingActive && swimmingZone?.current) {
    const current = swimmingZone.current;
    desiredVelocity.x += current.directionX * current.speed * 0.48;
    desiredVelocity.z += current.directionZ * current.speed * 0.48;
  }

  // Smoothly build speed and slow down on release, while keeping controls responsive.
  const response = moving ? 1 - Math.exp(-14 * dt) : 1 - Math.exp(-20 * dt);
  if (combatMovementLocked) {
    // Do not let leftover locomotion velocity drift the character during a move.
    horizontalVelocity.set(0, 0, 0);
  } else {
    horizontalVelocity.lerp(desiredVelocity, response);
  }
  if (swimmingActive) {
    // Underwater movement must not use ground-height collision checks: the
    // character root is below the pool floor's surrounding terrain height.
    // Let the player cross the shoreline instead of trapping them inside
    // the pool bounds. updateSwimmingState() switches back to ground movement
    // as soon as the player leaves the water zone.
    player.position.x += horizontalVelocity.x * dt;
    player.position.z += horizontalVelocity.z * dt;
  } else {
    movePlayerWithCollisions(horizontalVelocity.x * dt, horizontalVelocity.z * dt, dt);
  }
  updateSwimmingState(dt);
  syncSwimmingAnimation();

  // Walking off a raised rock starts a normal fall instead of hovering.
  if (
    grounded &&
    !isOnStaircase(player.position.x, player.position.z) &&
    player.position.y > 0.001 &&
    surfaceAt(player.position.x, player.position.z) < player.position.y - 0.08
  ) {
    grounded = false;
    fallStartY = player.position.y;
    verticalVelocity = 0;
  }

  // A short landing clip can finish naturally before locomotion resumes.
  if (deathActive) {
    deathTimer -= dt;
    if (mixer) mixer.update(dt);
    if (deathTimer <= 0) {
      deathActive = false;
      if (deathAction) deathAction.stop();
      deathAction = null;
      player.position.set(0, surfaceAt(0, 0) + 0.05, 0);
      verticalVelocity = 0;
      grounded = true;
      horizontalVelocity.set(0, 0, 0);
      playAction(idleAction(), 0.2);
      status.textContent = "Respawned · Death animation test complete";
    }
    return;
  }

  if (gatheringActive) {
    gatheringTimer -= dt;
    if (mixer) mixer.update(dt);
    if (gatheringTimer <= 0) finishGathering();
    return;
  }

  if (miningActive) {
    miningTimer -= dt;
    if (mixer) mixer.update(dt);
    if (miningTimer <= 0) {
      finishMining();
    }
    return;
  }

  if (landingStarted) {
    if (mixer) mixer.update(dt);
    if (landingClip && landingClip.time >= landingClip.getClip().duration - 0.02) {
      landingStarted = false;
      landingClip = null;
      playAction(moving ? (running ? runAction() : walkAction()) : idleAction());
    }
    return;
  }

  // Physics controls vertical movement. The trimmed authored Jump clip supplies
  // the airborne pose; Fall takes over during descent and Land on ground contact.
  if (!grounded) {
    verticalVelocity -= 19 * dt;
    player.position.y += verticalVelocity * dt;

    // Blend into the Fall clip close to the jump apex instead of waiting
    // until the character is already dropping quickly.
    if (verticalVelocity < 0.8) {
      playAction(fallAction(), 0.46);
    }

    const platformY = surfaceAt(player.position.x, player.position.z);
    if (verticalVelocity <= 0 && player.position.y <= platformY && player.position.y - verticalVelocity * dt >= platformY) {
      player.position.y = platformY;
      verticalVelocity = 0;
      grounded = true;

      // Use the authored landing animation only after a substantial fall.
      // Small drops and ordinary jumps keep their responsive locomotion transition.
      const fallDistance = Math.max(0, fallStartY - platformY);
      const highFallAction = fallDistance >= highFallLandingDistance ? landAction() : null;
      if (highFallAction) {
        landingClip = highFallAction;
        landingClip.setLoop(THREE.LoopOnce, 1);
        landingClip.clampWhenFinished = true;
        landingStarted = true;
        playAction(landingClip, 0.12);
      } else {
        landingStarted = false;
        landingClip = null;
        playAction(moving ? (running ? runAction() : walkAction()) : idleAction());
      }
    }
  } else {
    if (swimmingActive) {
      // syncSwimmingAnimation() starts the swim clip only while W is held.
    } else if (!combatActionActive && !hitReactionActive) {
      playAction(moving ? (running ? runAction() : walkAction()) : idleAction());
    }
  }

  if (mixer) mixer.update(dt);
  if (swimmingActive && rootMotionNode) {
    // Ignore any translation authored into the swim clip; horizontal travel
    // is handled by the player controller and vertical depth by the pool.
    rootMotionNode.position.copy(rootMotionBase);
  }
  applyCombatRootMotion(dt);
}
function updateCamera(dt) {
  if (qaCameraOverride) return;
  // Smooth the camera's look-at point separately from the player. This filters
  // the tiny vertical jumps between stair treads so the view glides uphill.
  rawCameraTarget.set(player.position.x, player.position.y + 1.15, player.position.z);
  if (!cameraTargetInitialized) {
    cameraTarget.copy(rawCameraTarget);
    cameraTargetInitialized = true;
  } else {
    const followSmoothness = 1 - Math.exp(-8.5 * dt);
    cameraTarget.lerp(rawCameraTarget, followSmoothness);
  }
  const horizontal = Math.cos(cameraPitch) * cameraDistance;
  // Over-the-shoulder view: offset the camera to the character's right
  // and look slightly ahead, keeping the character away from the center reticle.
  const cameraRight = new THREE.Vector3(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));
  const cameraForward = new THREE.Vector3(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
  const shoulderOffset = 0.9;
  // Keep the camera pivot on the player side of walls. Looking ahead from a
  // point beyond the character can place the camera through a climbable wall.
  const cameraLookTarget = cameraTarget.clone();
  desiredCamera.set(
    cameraTarget.x + Math.sin(cameraYaw) * horizontal + cameraRight.x * shoulderOffset,
    cameraTarget.y + 1.2 + Math.sin(cameraPitch) * cameraDistance,
    cameraTarget.z + Math.cos(cameraYaw) * horizontal + cameraRight.z * shoulderOffset
  );

  // Pull the camera forward when scenery blocks the view, preventing it
  // from passing through trees, rocks, or the terrain.
  cameraDirection.copy(desiredCamera).sub(cameraLookTarget);
  const desiredLength = cameraDirection.length();
  cameraDirection.normalize();
  cameraRaycaster.set(cameraTarget, cameraDirection);
  cameraRaycaster.far = desiredLength;
  // Refresh expensive recursive raycasts at 30 Hz; camera follow and smoothing
  // still run every frame. This limits collision-query cost on lower-power devices.
  if (shouldRefreshCameraCollision(cameraCollisionClock, dt)) {
    syncCameraCollisionObjects(scene, player, cameraBlockers, cameraBlockerSnapshot);
    cameraHits.length = 0;
    cameraRaycaster.intersectObjects(cameraBlockers, true, cameraHits);
    cameraSafeDistance = desiredLength;
    if (cameraHits.length > 0) {
      cameraSafeDistance = Math.max(1.15, cameraHits[0].distance - 0.3);
    }
  }
  // Clamp the cached clearance if the requested camera arm becomes shorter
  // between collision refreshes.
  desiredCamera.copy(cameraLookTarget).addScaledVector(
    cameraDirection,
    Math.min(cameraSafeDistance, desiredLength)
  );

  camera.position.lerp(desiredCamera, 1 - Math.pow(.001, dt));
  camera.lookAt(cameraLookTarget);
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), .04);
  updateTrainingShots(dt);
  updatePlayer(dt);
  if (veilstagTestRuntime?.update) veilstagTestRuntime.update(dt);
  if (veilstagWorldRuntime?.update) veilstagWorldRuntime.update(dt);
  updateCamera(dt);
  const waterTime = clock.elapsedTime;
  for (const material of animatedWaterMaterials) {
    const shader = material.userData.eclipseWaterShader;
    if (shader) shader.uniforms.uEclipseWaterTime.value = waterTime;
  }
  const worldPosition = testMapMode ? null : sceneToWorldCoordinates(player.position.x, player.position.z);
  if (worldPosition && worldTerrainRuntime) worldTerrainRuntime.update(worldPosition.x, worldPosition.z);
  if (worldPosition && forestVegetationRuntime) forestVegetationRuntime.update(worldPosition.x, worldPosition.z);
  if (worldPosition && closeRangeGroundDetail) closeRangeGroundDetail.update(worldPosition.x, worldPosition.z, waterTime);
  if (worldPosition && worldAmbientRuntime) {
    const localSurface = sampleFixedWorldSurfaceAt(worldPosition.x, worldPosition.z);
    worldAmbientRuntime.update(worldPosition.x, worldPosition.z, localSurface?.surfaceHeight ?? 0, waterTime);
  }
  if (worldPosition && worldMap) worldMap.update(worldPosition.x, worldPosition.z, player.rotation.y);
  renderer.render(scene, camera);
}
// Stream real Ancient Forest ecology in terrain-sized chunks around the player.
// Nearby woodland loads as the player explores; distant vegetation is released.
let forestVegetationRuntime = null;
try {
  // The runtime factory is synchronous; it manages its own asynchronous chunk
  // loads. Do not await it or chain Promise handlers during scene startup.
  if (!testMapMode && !terrainQaMode) forestVegetationRuntime = createAncientForestVegetationRuntime(scene, {
    chunkSize: 256,
    radius: 1,
    maxActiveChunks: 9,
    maxConcurrentLoads: 2,
    maxInstancesPerChunk: 180,
    maxUniqueAssets: 16,
    maxSpeciesPerZone: 16,
    renderer
  });
} catch (error) {
  console.error("ECLIPSE forest vegetation runtime could not initialize:", error);
}
globalThis.__ECLIPSE_FOREST_DIAGNOSTICS__ = () =>
  forestVegetationRuntime?.getStats() ?? Object.freeze({ state: "unavailable" });

let closeRangeGroundDetail = null;
try {
  if (!testMapMode && !terrainQaMode) {
    closeRangeGroundDetail = createCloseRangeGroundDetail(scene, {
      sampleSurface: sampleFixedWorldSurfaceAt,
      worldToScene: worldToSceneCoordinates,
      worldHeightToSceneHeight,
      radius: 40,
      spacing: 2.5,
      maxGrass: 720,
      maxPebbles: 260
    });
  }
} catch (error) {
  console.error("ECLIPSE close-range ground detail could not initialize:", error);
}
globalThis.__ECLIPSE_GROUND_DETAIL_DIAGNOSTICS__ = () =>
  closeRangeGroundDetail?.getStats() ?? Object.freeze({ state: "unavailable" });

let worldPoiAndLakeRuntime = null;
try {
  if (!testMapMode && !terrainQaMode) {
    worldPoiAndLakeRuntime = createWorldPoiAndLakeRuntime(scene, {
      sampleSurface: sampleFixedWorldSurfaceAt,
      worldToScene: worldToSceneCoordinates,
      worldHeightToSceneHeight
    });
  }
} catch (error) {
  console.error("ECLIPSE terrain POIs and alpine lakes could not initialize:", error);
}
globalThis.__ECLIPSE_POI_LAKE_DIAGNOSTICS__ = () =>
  worldPoiAndLakeRuntime?.getStats() ?? Object.freeze({ state: "unavailable" });

let worldAmbientRuntime = null;
try {
  if (!testMapMode && !terrainQaMode) {
    worldAmbientRuntime = createWorldAmbientRuntime(scene, {
      worldToScene: worldToSceneCoordinates,
      worldHeightToSceneHeight,
      particleCount: 150,
      snowCount: 90
    });
  }
} catch (error) {
  console.error("ECLIPSE ambient world runtime could not initialize:", error);
}
globalThis.__ECLIPSE_AMBIENT_DIAGNOSTICS__ = () =>
  worldAmbientRuntime?.getStats() ?? Object.freeze({ state: "unavailable" });

if (!testMapMode) attachWorldProgressPreview();
if (testMapMode) status.textContent = "MESHY TEST MAP · lightweight scene";
animate();
worldTerrainRuntimePromise.then(runtime => {
  if (!runtime) return;
  worldTerrainRuntime = runtime;
  // Expose read-only runtime diagnostics for the browser smoke test. This
  // verifies real terrain chunks exist before a screenshot is accepted.
  globalThis.__ECLIPSE_TERRAIN_DIAGNOSTICS__ = () => runtime.getStats();
}).catch(error => {
  console.error("ECLIPSE terrain runtime could not initialize:", error);
});