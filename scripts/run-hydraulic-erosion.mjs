/**
 * Offline, deterministic hydraulic erosion for ECLIPSE's complete 4 km world.
 *
 * Run: npm run terrain:erode
 * Output: public/data/main-world-hydraulic-erosion.json
 *
 * The simulation samples the authoritative composed world surface (regional
 * heightmaps, authored landforms, transition corridors and microrelief). It
 * writes a separate additive elevation-delta layer; it never edits source
 * heightmaps. Review the report and rendered output before enabling the layer
 * in the live terrain sampler.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { sampleCompleteWorldTerrainAt } from "../src/world/terrain/fixed-terrain-sampler.js";
import { WORLD_SIZE } from "../src/world/terrain/world-layout.js";

const CONFIG = Object.freeze({
  raindrops: 400_000,
  gridCells: 400,
  maxLifetime: 36,
  inertia: 0.08,
  capacity: 4.0,
  minSlope: 0.01,
  depositionRate: 0.3,
  erosionRate: 0.22,
  evaporation: 0.015,
  gravity: 4,
  initialWater: 1,
  initialSpeed: 1,
  seed: 0xEC11_5E,
  maxErosionPerStep: 0.00005,
  maxDepositionPerStep: 0.00005,
  thermalIterations: 12,
  // A 4.5 m rise over 10 m is roughly a natural coarse-grid scree repose.
  talusSlope: 4.5,
  thermalTransferRate: 0.12,
  maxThermalTransferPerPass: 0.025,
  maxThermalShiftPerNode: 0.2,
  output: "src/world/terrain/main-world-hydraulic-erosion.json"
});

const CELLS = CONFIG.gridCells;
const SIZE = CELLS + 1;
const SPACING_X = WORLD_SIZE.width / CELLS;
const SPACING_Z = WORLD_SIZE.depth / CELLS;
const COUNT = SIZE * SIZE;

function mulberry32(seed) {
  return function random() {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const random = mulberry32(CONFIG.seed);
const indexOf = (x, z) => z * SIZE + x;
const heights = new Float32Array(COUNT);
const deltas = new Float32Array(COUNT);
const visits = new Uint32Array(COUNT);
const valid = new Uint8Array(COUNT);

console.log("Sampling authoritative ECLIPSE terrain at 10 m resolution...");
let missingSamples = 0;
let minimum = Infinity;
let maximum = -Infinity;
for (let z = 0; z < SIZE; z++) {
  const worldZ = WORLD_SIZE.minZ + z * SPACING_Z;
  for (let x = 0; x < SIZE; x++) {
    const worldX = WORLD_SIZE.minX + x * SPACING_X;
    const sample = sampleCompleteWorldTerrainAt(worldX, worldZ);
    const index = indexOf(x, z);
    if (!sample || !Number.isFinite(sample.terrainHeight)) {
      missingSamples++;
      continue;
    }
    heights[index] = sample.terrainHeight;
    valid[index] = 1;
    minimum = Math.min(minimum, sample.terrainHeight);
    maximum = Math.max(maximum, sample.terrainHeight);
  }
}
if (missingSamples) {
  throw new Error(`Terrain coverage is incomplete: ${missingSamples} of ${COUNT} grid samples are missing. No erosion output written.`);
}

function sampleBilinear(x, z) {
  const gx = Math.max(0, Math.min(CELLS - 1e-6, x));
  const gz = Math.max(0, Math.min(CELLS - 1e-6, z));
  const x0 = Math.floor(gx);
  const z0 = Math.floor(gz);
  const tx = gx - x0;
  const tz = gz - z0;
  const a = heights[indexOf(x0, z0)] + deltas[indexOf(x0, z0)];
  const b = heights[indexOf(x0 + 1, z0)] + deltas[indexOf(x0 + 1, z0)];
  const c = heights[indexOf(x0, z0 + 1)] + deltas[indexOf(x0, z0 + 1)];
  const d = heights[indexOf(x0 + 1, z0 + 1)] + deltas[indexOf(x0 + 1, z0 + 1)];
  return {
    height: (a * (1 - tx) + b * tx) * (1 - tz) +
      (c * (1 - tx) + d * tx) * tz,
    dx: ((b - a) * (1 - tz) + (d - c) * tz) / SPACING_X,
    dz: ((c - a) * (1 - tx) + (d - b) * tx) / SPACING_Z
  };
}

function depositAt(x, z, amount) {
  const gx = Math.max(0, Math.min(CELLS - 1e-6, x));
  const gz = Math.max(0, Math.min(CELLS - 1e-6, z));
  const x0 = Math.floor(gx);
  const z0 = Math.floor(gz);
  const tx = gx - x0;
  const tz = gz - z0;
  const weights = [
    [(1 - tx) * (1 - tz), indexOf(x0, z0)],
    [tx * (1 - tz), indexOf(x0 + 1, z0)],
    [(1 - tx) * tz, indexOf(x0, z0 + 1)],
    [tx * tz, indexOf(x0 + 1, z0 + 1)]
  ];
  for (const [weight, index] of weights) deltas[index] += amount * weight;
}

function applyErosion(x, z, amount) {
  const gx = Math.max(0, Math.min(CELLS - 1e-6, x));
  const gz = Math.max(0, Math.min(CELLS - 1e-6, z));
  const x0 = Math.floor(gx);
  const z0 = Math.floor(gz);
  const tx = gx - x0;
  const tz = gz - z0;
  const weights = [
    [(1 - tx) * (1 - tz), indexOf(x0, z0)],
    [tx * (1 - tz), indexOf(x0 + 1, z0)],
    [(1 - tx) * tz, indexOf(x0, z0 + 1)],
    [tx * tz, indexOf(x0 + 1, z0 + 1)]
  ];
  let removed = 0;
  for (const [weight, index] of weights) {
    const take = Math.min(Math.max(0, heights[index] + deltas[index] - 0.001),
      amount * weight);
    deltas[index] -= take;
    removed += take;
  }
  return removed;
}

console.log(`Running ${CONFIG.raindrops.toLocaleString()} deterministic raindrops...`);
let completed = 0;
let escaped = 0;
let eroded = 0;
let deposited = 0;
let sedimentExported = 0;
for (let drop = 0; drop < CONFIG.raindrops; drop++) {
  let x = random() * CELLS;
  let z = random() * CELLS;
  let directionX = 0;
  let directionZ = 0;
  let speed = CONFIG.initialSpeed;
  let water = CONFIG.initialWater;
  let sediment = 0;
  let moved = false;

  for (let step = 0; step < CONFIG.maxLifetime; step++) {
    const current = sampleBilinear(x, z);
    const nextDirectionX = directionX * CONFIG.inertia - current.dx * (1 - CONFIG.inertia);
    const nextDirectionZ = directionZ * CONFIG.inertia - current.dz * (1 - CONFIG.inertia);
    const length = Math.hypot(nextDirectionX, nextDirectionZ);
    if (length < 1e-8) break;
    directionX = nextDirectionX / length;
    directionZ = nextDirectionZ / length;

    const nextX = x + directionX;
    const nextZ = z + directionZ;
    if (nextX < 0 || nextX >= CELLS || nextZ < 0 || nextZ >= CELLS) {
      escaped++;
      break;
    }

    const next = sampleBilinear(nextX, nextZ);
    const heightDifference = next.height - current.height;
    const capacity = Math.max(-heightDifference, CONFIG.minSlope) *
      speed * water * CONFIG.capacity;

    if (sediment > capacity || heightDifference > 0) {
      const amount = heightDifference > 0
        ? Math.min(sediment, heightDifference, CONFIG.maxDepositionPerStep)
        : Math.min(sediment - capacity, CONFIG.maxDepositionPerStep);
      if (amount > 0) {
        depositAt(x, z, amount);
        sediment -= amount;
        deposited += amount;
      }
    } else {
      const requested = Math.min((capacity - sediment) * CONFIG.erosionRate,
        CONFIG.maxErosionPerStep);
      const removed = applyErosion(x, z, requested);
      sediment += removed;
      eroded += removed;
    }

    speed = Math.sqrt(Math.max(0.01,
      speed * speed - heightDifference * CONFIG.gravity));
    water *= 1 - CONFIG.evaporation;
    x = nextX;
    z = nextZ;
    moved = true;
    visits[indexOf(Math.round(x), Math.round(z))]++;
    if (water < 0.05) break;
  }

  if (sediment > 0) {
    // A droplet must not dump its entire carried load into one stopping cell.
    // Allow only a small final settling amount; the remaining suspended load
    // leaves the simulated tile as sediment export.
    const finalDeposit = Math.min(sediment, CONFIG.maxDepositionPerStep);
    if (finalDeposit > 0) {
      depositAt(x, z, finalDeposit);
      deposited += finalDeposit;
    }
    sedimentExported += sediment - finalDeposit;
  }
  if (moved) completed++;
  if ((drop + 1) % 50_000 === 0) {
    console.log(`  ${(drop + 1).toLocaleString()} / ${CONFIG.raindrops.toLocaleString()} raindrops`);
  }
}

const hydraulicOnlyDeltas = new Float32Array(deltas);

// Rockfall / talus relaxation. Use a coarse-grid repose angle and
// distribute each source node's movement across every qualifying downslope
// neighbour. This avoids the directional contour bands caused by selecting
// only one steepest neighbour. All transfers are simultaneous per pass.
const thermalDelta = new Float64Array(COUNT);
const thermalOutgoingTotal = new Float64Array(COUNT);
const thermalIncomingTotal = new Float64Array(COUNT);
const neighborOffsets = [
  [-1, 0, SPACING_X], [1, 0, SPACING_X],
  [0, -1, SPACING_Z], [0, 1, SPACING_Z],
  [-1, -1, Math.hypot(SPACING_X, SPACING_Z)],
  [1, -1, Math.hypot(SPACING_X, SPACING_Z)],
  [-1, 1, Math.hypot(SPACING_X, SPACING_Z)],
  [1, 1, Math.hypot(SPACING_X, SPACING_Z)]
];
let thermalMoved = 0;
for (let pass = 0; pass < CONFIG.thermalIterations; pass++) {
  thermalDelta.fill(0);
  let passMoved = 0;
  for (let z = 1; z < CELLS; z++) {
    for (let x = 1; x < CELLS; x++) {
      const index = indexOf(x, z);
      const height = heights[index] + deltas[index];
      const candidates = [];
      let totalExcess = 0;
      for (const [ox, oz, distance] of neighborOffsets) {
        const neighbor = indexOf(x + ox, z + oz);
        const neighborHeight = heights[neighbor] + deltas[neighbor];
        const excess = height - neighborHeight - CONFIG.talusSlope * distance;
        if (excess > 0) {
          candidates.push([neighbor, excess]);
          totalExcess += excess;
        }
      }
      if (!candidates.length) continue;
      const availableOut = Math.min(
        CONFIG.maxThermalTransferPerPass,
        CONFIG.maxThermalShiftPerNode - thermalOutgoingTotal[index]
      );
      const requested = Math.min(totalExcess * CONFIG.thermalTransferRate, availableOut);
      if (requested <= 0) continue;

      let movedFromNode = 0;
      for (const [neighbor, excess] of candidates) {
        const proportionalShare = requested * (excess / totalExcess);
        const availableIn = CONFIG.maxThermalShiftPerNode - thermalIncomingTotal[neighbor];
        const amount = Math.min(proportionalShare, availableIn);
        if (amount <= 0) continue;
        thermalDelta[index] -= amount;
        thermalDelta[neighbor] += amount;
        thermalIncomingTotal[neighbor] += amount;
        movedFromNode += amount;
      }
      thermalOutgoingTotal[index] += movedFromNode;
      passMoved += movedFromNode;
    }
  }
  for (let i = 0; i < COUNT; i++) deltas[i] += thermalDelta[i];
  thermalMoved += passMoved;
}

let minDelta = Infinity;
let maxDelta = -Infinity;
let totalDelta = 0;
let changedCells = 0;
let maxAbsDelta = 0;
for (let i = 0; i < COUNT; i++) {
  minDelta = Math.min(minDelta, deltas[i]);
  maxDelta = Math.max(maxDelta, deltas[i]);
  totalDelta += deltas[i];
  maxAbsDelta = Math.max(maxAbsDelta, Math.abs(deltas[i]));
  if (Math.abs(deltas[i]) > 0.005) changedCells++;
}

if (maxAbsDelta > 1.0) {
  throw new Error("Hydraulic erosion exceeded the 1.0 m per-node safety envelope (" + maxAbsDelta.toFixed(3) + " m). Output rejected.");
}
if (Math.abs(eroded - deposited - sedimentExported) > 1e-5) {
  throw new Error("Sediment mass balance failed. Output rejected.");
}

const report = {
  algorithm: "deterministic-grid-hydraulic-droplet-erosion",
  version: 8,
  world: { width: WORLD_SIZE.width, depth: WORLD_SIZE.depth },
  grid: { columns: SIZE, rows: SIZE, spacingX: SPACING_X, spacingZ: SPACING_Z },
  config: CONFIG,
  sourceTerrain: { minHeight: minimum, maxHeight: maximum, missingSamples },
  simulation: {
    requestedRaindrops: CONFIG.raindrops,
    completedRaindrops: completed,
    escapedRaindrops: escaped,
    maxLifetimeSteps: CONFIG.maxLifetime,
    erodedHeightUnits: Number(eroded.toFixed(3)),
    depositedHeightUnits: Number(deposited.toFixed(3)),
    exportedSedimentUnits: Number(sedimentExported.toFixed(3))
  },
  result: {
    minDelta: Number(minDelta.toFixed(4)),
    maxDelta: Number(maxDelta.toFixed(4)),
    maxAbsoluteDelta: Number(maxAbsDelta.toFixed(4)),
    meanDelta: Number((totalDelta / COUNT).toFixed(6)),
    changedCells,
    visitedCells: visits.reduce((sum, count) => sum + (count > 0 ? 1 : 0), 0),
    thermalMovedHeightUnits: Number(thermalMoved.toFixed(3)),
    thermalIterations: CONFIG.thermalIterations
  },
  // Additive deltas are kept separate from the authored source terrain.
  // Runtime integration must clamp/interpolate this layer and be validated
  // against the existing landmark, river and transition tests.
  sourceElevation: Array.from({ length: SIZE }, (_, z) =>
    Array.from(heights.subarray(z * SIZE, (z + 1) * SIZE), value => Number(value.toFixed(3)))
  ),
  hydraulicOnlyDelta: Array.from({ length: SIZE }, (_, z) =>
    Array.from(hydraulicOnlyDeltas.subarray(z * SIZE, (z + 1) * SIZE), value => Number(value.toFixed(4)))
  ),
  thermalOnlyDelta: Array.from({ length: SIZE }, (_, z) =>
    Array.from(deltas.subarray(z * SIZE, (z + 1) * SIZE), (value, x) =>
      Number((value - hydraulicOnlyDeltas[z * SIZE + x]).toFixed(4)))
  ),
  elevationDelta: Array.from({ length: SIZE }, (_, z) =>
    Array.from(deltas.subarray(z * SIZE, (z + 1) * SIZE),
      value => Number(value.toFixed(4)))
  )
};

// Keep the runtime asset compact: diagnostic source and per-process layers
// stay in the CI report, while the game needs only the reviewed final delta.
const runtimeLayer = {
  algorithm: report.algorithm,
  version: report.version,
  world: report.world,
  grid: report.grid,
  result: report.result,
  elevationDelta: report.elevationDelta
};
const outputPath = resolve(CONFIG.output);
await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, JSON.stringify(runtimeLayer));
console.log(`Runtime erosion layer written to ${CONFIG.output}`);
console.log(JSON.stringify({
  algorithm: runtimeLayer.algorithm,
  version: runtimeLayer.version,
  world: runtimeLayer.world,
  grid: runtimeLayer.grid,
  result: runtimeLayer.result,
  output: CONFIG.output
}, null, 2));
