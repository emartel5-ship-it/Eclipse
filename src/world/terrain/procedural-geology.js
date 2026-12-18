import { analyzeLandscapeDrainage, evolveLandscape } from "./landscape-evolution.js";

/**
 * Deterministic, standalone geological terrain generator.
 *
 * Generates a complete heightfield from a seed, then applies hydraulic
 * droplet erosion and thermal talus relaxation. This is an authoring/prototype
 * pipeline: it does not replace the live fixed-world sampler until its output
 * has been visually reviewed and its region boundaries have been reconciled.
 */

function hash2(x, z, seed) {
  let h = Math.imul(x | 0, 0x1f123bb5) ^
    Math.imul(z | 0, 0x5f356495) ^ Math.imul(seed | 0, 0x6c8e9cf5);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967295;
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

function valueNoise(x, z, seed) {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const tx = smooth(x - x0);
  const tz = smooth(z - z0);
  const a = hash2(x0, z0, seed);
  const b = hash2(x0 + 1, z0, seed);
  const c = hash2(x0, z0 + 1, seed);
  const d = hash2(x0 + 1, z0 + 1, seed);
  const north = a + (b - a) * tx;
  const south = c + (d - c) * tx;
  return north + (south - north) * tz;
}

function fbm(x, z, seed, octaves = 5, lacunarity = 2.03, persistence = 0.5) {
  let sum = 0;
  let amplitude = 0.5;
  let total = 0;
  for (let octave = 0; octave < octaves; octave++) {
    sum += (valueNoise(x, z, seed + octave * 1013) * 2 - 1) * amplitude;
    total += amplitude;
    x *= lacunarity;
    z *= lacunarity;
    amplitude *= persistence;
  }
  return sum / total;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function validateOptions(options) {
  const columns = options.columns ?? 129;
  const rows = options.rows ?? 129;
  const width = options.width ?? 4000;
  const depth = options.depth ?? 4000;
  if (!Number.isInteger(columns) || columns < 3 || columns > 1025 ||
      !Number.isInteger(rows) || rows < 3 || rows > 1025) {
    throw new Error("Terrain dimensions must be integers from 3 to 1025.");
  }
  if (!(Number.isFinite(width) && width > 0 &&
        Number.isFinite(depth) && depth > 0)) {
    throw new Error("Terrain width and depth must be positive finite numbers.");
  }
  return { columns, rows, width, depth };
}

function createGeologicalBase({ columns, rows, width, depth, seed, relief }) {
  const heights = new Float32Array(columns * rows);
  const aspect = width / depth;
  for (let row = 0; row < rows; row++) {
    const v = row / (rows - 1);
    const z = (v - 0.5) * 2;
    for (let column = 0; column < columns; column++) {
      const u = column / (columns - 1);
      const x = (u - 0.5) * 2 * aspect;
      const warpX = fbm(x * 1.15 + 17, z * 1.15 - 9, seed + 11, 3);
      const warpZ = fbm(x * 1.15 - 31, z * 1.15 + 23, seed + 29, 3);
      const wx = x + warpX * 0.24;
      const wz = z + warpZ * 0.24;

      const continental = fbm(wx * 0.72, wz * 0.72, seed + 43, 4);
      const broad = fbm(wx * 1.55, wz * 1.55, seed + 71, 5);
      const detail = fbm(wx * 5.8, wz * 5.8, seed + 97, 4);
      const ridged = 1 - Math.abs(fbm(wx * 2.1, wz * 2.1, seed + 131, 5));
      const ridgeMask = clamp((continental + 0.42) * 1.45, 0, 1);
      const mountainBelts = Math.pow(clamp(ridged, 0, 1), 2.2) * ridgeMask;
      const basin = Math.max(0, -continental - 0.12) * 12;
      const rolling = broad * 13 + detail * 2.1;
      const mountainMass = mountainBelts * (31 + Math.max(0, broad) * 15);
      const edgeFade = Math.min(1, (1 - Math.abs(u * 2 - 1)) * 7,
        (1 - Math.abs(v * 2 - 1)) * 7);
      heights[row * columns + column] =
        (rolling + mountainMass - basin) * relief * edgeFade;
    }
  }
  return heights;
}

function sampleGrid(data, columns, rows, x, z) {
  const gx = clamp(x, 0, columns - 1);
  const gz = clamp(z, 0, rows - 1);
  const x0 = Math.min(columns - 2, Math.floor(gx));
  const z0 = Math.min(rows - 2, Math.floor(gz));
  const tx = gx - x0;
  const tz = gz - z0;
  const a = data[z0 * columns + x0];
  const b = data[z0 * columns + x0 + 1];
  const c = data[(z0 + 1) * columns + x0];
  const d = data[(z0 + 1) * columns + x0 + 1];
  return (a + (b - a) * tx) * (1 - tz) +
    (c + (d - c) * tx) * tz;
}

function sampleHeightAndGradient(heights, columns, rows, x, z) {
  const cellX = Math.min(columns - 2, Math.floor(x));
  const cellZ = Math.min(rows - 2, Math.floor(z));
  const tx = x - cellX;
  const tz = z - cellZ;
  const i = cellZ * columns + cellX;
  const h00 = heights[i];
  const h10 = heights[i + 1];
  const h01 = heights[i + columns];
  const h11 = heights[i + columns + 1];
  const north = h00 + (h10 - h00) * tx;
  const south = h01 + (h11 - h01) * tx;
  const height = north + (south - north) * tz;
  const gradientX = (h10 - h00) * (1 - tz) + (h11 - h01) * tz;
  const gradientZ = (h01 - h00) * (1 - tx) + (h11 - h10) * tx;
  return { height, gradientX, gradientZ, cellX, cellZ, tx, tz };
}

function distributeAtCell(heights, columns, sample, amount) {
  const { cellX, cellZ, tx, tz } = sample;
  const index = cellZ * columns + cellX;
  const northWest = (1 - tx) * (1 - tz);
  const northEast = tx * (1 - tz);
  const southWest = (1 - tx) * tz;
  const southEast = tx * tz;
  heights[index] += amount * northWest;
  heights[index + 1] += amount * northEast;
  heights[index + columns] += amount * southWest;
  heights[index + columns + 1] += amount * southEast;
}

function erodeHydraulically(heights, columns, rows, {
  dropletCount, maxSteps, erosionRate, seed, inertia = 0.28
}) {
  let randomState = seed >>> 0;
  const random = () => {
    randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
    return randomState / 4294967296;
  };
  const safeInertia = clamp(inertia, 0, 0.95);
  const depositRate = 0.3;
  const capacityFactor = 3.2;
  const minimumCapacity = 0.015;
  const evaporation = 0.985;
  const gravity = 4;

  for (let drop = 0; drop < dropletCount; drop++) {
    let x = 1 + random() * (columns - 3);
    let z = 1 + random() * (rows - 3);
    let directionX = 0;
    let directionZ = 0;
    let speed = 1;
    let water = 1;
    let sediment = 0;

    for (let step = 0; step < maxSteps && water > 0.025; step++) {
      const current = sampleHeightAndGradient(heights, columns, rows, x, z);
      directionX = directionX * safeInertia -
        current.gradientX * (1 - safeInertia);
      directionZ = directionZ * safeInertia -
        current.gradientZ * (1 - safeInertia);
      const directionLength = Math.hypot(directionX, directionZ);
      if (directionLength < 1e-6) break;
      directionX /= directionLength;
      directionZ /= directionLength;

      const nextX = x + directionX;
      const nextZ = z + directionZ;
      if (nextX < 1 || nextX >= columns - 2 ||
          nextZ < 1 || nextZ >= rows - 2) break;

      const next = sampleHeightAndGradient(heights, columns, rows, nextX, nextZ);
      const deltaHeight = next.height - current.height;
      const capacity = Math.max(
        -deltaHeight * speed * water * capacityFactor,
        minimumCapacity
      );

      if (sediment > capacity || deltaHeight > 0) {
        const deposit = deltaHeight > 0
          ? Math.min(sediment, deltaHeight)
          : (sediment - capacity) * depositRate;
        if (deposit > 0) {
          distributeAtCell(heights, columns, current, deposit);
          sediment -= deposit;
        }
      } else {
        const erosion = Math.min(
          (capacity - sediment) * erosionRate,
          Math.max(0, -deltaHeight) * 0.9
        );
        if (erosion > 0) {
          distributeAtCell(heights, columns, current, -erosion);
          sediment += erosion;
        }
      }

      speed = Math.sqrt(Math.max(0.01,
        speed * speed - deltaHeight * gravity));
      water *= evaporation;
      x = nextX;
      z = nextZ;
    }

    if (sediment > 0) {
      const finalSample = sampleHeightAndGradient(heights, columns, rows, x, z);
      distributeAtCell(heights, columns, finalSample, sediment);
    }
  }
}
function relaxThermally(heights, columns, rows, iterations, talus, rate) {
  const delta = new Float32Array(heights.length);
  const neighbours = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (let iteration = 0; iteration < iterations; iteration++) {
    delta.fill(0);
    for (let z = 1; z < rows - 1; z++) {
      for (let x = 1; x < columns - 1; x++) {
        const index = z * columns + x;
        const height = heights[index];
        let steepest = -1;
        let target = -1;
        for (const [dx, dz] of neighbours) {
          const next = (z + dz) * columns + x + dx;
          const difference = height - heights[next];
          if (difference > steepest) {
            steepest = difference;
            target = next;
          }
        }
        if (steepest > talus) {
          const transfer = (steepest - talus) * rate;
          delta[index] -= transfer;
          delta[target] += transfer;
        }
      }
    }
    for (let i = 0; i < heights.length; i++) heights[i] += delta[i];
  }
}


function deriveDrainageAndSlope(heights, columns, rows, width, depth) {
  const count = heights.length;
  const accumulation = new Float32Array(count);
  const slope = new Float32Array(count);
  const downstream = new Int32Array(count);
  const cellWidth = width / (columns - 1);
  const cellDepth = depth / (rows - 1);
  const neighbours = [
    [-1, 0, 1], [1, 0, 1], [0, -1, 1], [0, 1, 1],
    [-1, -1, Math.SQRT2], [1, -1, Math.SQRT2],
    [-1, 1, Math.SQRT2], [1, 1, Math.SQRT2]
  ];

  for (let z = 0; z < rows; z++) {
    for (let x = 0; x < columns; x++) {
      const index = z * columns + x;
      accumulation[index] = 1;
      downstream[index] = -1;
      const left = heights[z * columns + Math.max(0, x - 1)];
      const right = heights[z * columns + Math.min(columns - 1, x + 1)];
      const north = heights[Math.max(0, z - 1) * columns + x];
      const south = heights[Math.min(rows - 1, z + 1) * columns + x];
      const dxSpan = (x === 0 || x === columns - 1) ? cellWidth : 2 * cellWidth;
      const dzSpan = (z === 0 || z === rows - 1) ? cellDepth : 2 * cellDepth;
      slope[index] = Math.hypot((right - left) / dxSpan, (south - north) / dzSpan);

      let lowest = heights[index];
      let target = -1;
      for (const [dx, dz, distance] of neighbours) {
        const nx = x + dx;
        const nz = z + dz;
        if (nx < 0 || nx >= columns || nz < 0 || nz >= rows) continue;
        const candidate = heights[nz * columns + nx];
        if (candidate < lowest) {
          lowest = candidate;
          target = nz * columns + nx;
        }
      }
      downstream[index] = target;
    }
  }

  // High cells are processed first so every upstream contribution reaches
  // its downstream cell before that cell is itself visited.
  const order = Array.from({ length: count }, (_, index) => index);
  order.sort((a, b) => heights[b] - heights[a]);
  for (const index of order) {
    const target = downstream[index];
    if (target >= 0) accumulation[target] += accumulation[index];
  }

  let maximumFlow = 1;
  for (const value of accumulation) maximumFlow = Math.max(maximumFlow, value);
  const flow = new Float32Array(count);
  const denominator = Math.log1p(maximumFlow);
  for (let i = 0; i < count; i++) {
    flow[i] = Math.log1p(accumulation[i]) / denominator;
  }

  return { flowAccumulation: flow, slope };
}

function toHeightmapRows(terrain) {
  if (!terrain || !Number.isInteger(terrain.columns) ||
      !Number.isInteger(terrain.rows) ||
      !(terrain.heights instanceof Float32Array) ||
      terrain.heights.length !== terrain.columns * terrain.rows) {
    throw new Error("A valid generated terrain heightfield is required.");
  }
  return Array.from({ length: terrain.rows }, (_, row) =>
    Array.from(terrain.heights.subarray(
      row * terrain.columns, (row + 1) * terrain.columns
    ))
  );
}

export function sampleProceduralTerrainHeight(terrain, worldX, worldZ) {
  if (!terrain || !Number.isFinite(worldX) || !Number.isFinite(worldZ) ||
      !(terrain.width > 0) || !(terrain.depth > 0) ||
      !Number.isInteger(terrain.columns) || !Number.isInteger(terrain.rows) ||
      !(terrain.heights instanceof Float32Array)) return null;
  const u = worldX / terrain.width + 0.5;
  const v = worldZ / terrain.depth + 0.5;
  if (u < 0 || u > 1 || v < 0 || v > 1) return null;
  return sampleGrid(
    terrain.heights, terrain.columns, terrain.rows,
    u * (terrain.columns - 1), v * (terrain.rows - 1)
  );
}

export { toHeightmapRows };

function calculateStats(heights) {
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  for (const height of heights) {
    min = Math.min(min, height);
    max = Math.max(max, height);
    sum += height;
  }
  return Object.freeze({ min, max, mean: sum / heights.length });
}

/**
 * Generate a deterministic geological heightfield.
 *
 * Returns row-major Float32Array heights, dimensions, seed, and elevation
 * statistics. The optional erosion passes are intentionally bounded so this
 * can later run in a Web Worker without tying up the render loop.
 */
export function generateProceduralTerrain(options = {}) {
  const dimensions = validateOptions(options);
  const seed = Number.isInteger(options.seed) ? options.seed : 20261217;
  const relief = Number.isFinite(options.relief) ? clamp(options.relief, 0.1, 4) : 1;
  const heights = createGeologicalBase({
    ...dimensions, seed, relief
  });

  const erosion = options.hydraulicErosion !== false;
  const erosionMethod = options.erosionMethod === "landscape"
    ? "landscape"
    : "droplet";
  let landscapeResult = null;
  if (erosion && erosionMethod === "landscape") {
    landscapeResult = evolveLandscape(heights, {
      ...dimensions,
      iterations: options.landscapeIterations ?? 3,
      incisionStrength: options.incisionStrength ?? 6,
      transportCapacity: options.transportCapacity ?? 3
    });
    heights.set(landscapeResult.height);
  } else if (erosion) {
    const scale = (dimensions.columns * dimensions.rows) / (129 * 129);
    erodeHydraulically(heights, dimensions.columns, dimensions.rows, {
      dropletCount: Math.round(clamp(options.dropletCount ?? 18000, 0, 120000) * scale),
      maxSteps: Math.round(clamp(options.maxDropletSteps ?? 36, 4, 100)),
      erosionRate: clamp(options.erosionRate ?? 0.16, 0, 0.5),
      inertia: options.erosionInertia ?? 0.28,
      seed
    });
  }

  const thermalIterations = Math.round(clamp(options.thermalIterations ?? 10, 0, 40));
  if (thermalIterations > 0) {
    relaxThermally(heights, dimensions.columns, dimensions.rows,
      thermalIterations, options.talus ?? 0.9, clamp(options.thermalRate ?? 0.18, 0, 0.5));
  }

  const drainage = options.calculateDrainage === false
    ? null
    : erosionMethod === "landscape"
      ? analyzeLandscapeDrainage(heights, dimensions)
      : deriveDrainageAndSlope(
        heights, dimensions.columns, dimensions.rows,
        dimensions.width, dimensions.depth
      );

  return Object.freeze({
    ...dimensions,
    seed,
    heights,
    flowAccumulation: drainage?.flowAccumulation ?? null,
    slope: drainage?.slope ?? null,
    sedimentBudget: landscapeResult?.sedimentBudget ?? null,
    toHeightmapRows: () => toHeightmapRows({
      ...dimensions, heights
    }),
    stats: calculateStats(heights),
    metadata: Object.freeze({
      generator: "eclipse-procedural-geology-v1",
      hydraulicErosion: erosion,
      erosionMethod,
      thermalIterations
    })
  });
}
