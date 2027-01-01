/**
 * Shared river-channel geometry and current field for ECLIPSE.
 * The bed is sampled against the same authored terrain as the water surface,
 * then lowered through a broad, shallow cross-section so the water has a
 * visible channel instead of appearing as a strip laid over the ground.
 */
export function buildRiverChannelBedData(samples, {
  width = 7.5,
  bankWidthScale = 1.55,
  depth = 2.2,
  sampleTerrainAt
} = {}) {
  if (!Array.isArray(samples) || samples.length < 2 ||
      !Number.isFinite(width) || width < 2 ||
      !Number.isFinite(bankWidthScale) || bankWidthScale < 1.1 || bankWidthScale > 2.5 ||
      !Number.isFinite(depth) || depth < 0.5 || depth > 5 ||
      typeof sampleTerrainAt !== "function") {
    throw new Error("River channel bed requires samples, dimensions, and a terrain sampler.");
  }

  const lanes = [-1, -0.5, 0, 0.5, 1];
  const depthProfile = [0.12, 0.58, 1, 0.58, 0.12];
  const positions = [];
  const indices = [];
  const uvs = [];

  for (let i = 0; i < samples.length; i++) {
    const current = samples[i];
    const previous = samples[Math.max(0, i - 1)];
    const next = samples[Math.min(samples.length - 1, i + 1)];
    const dx = next.x - previous.x;
    const dz = next.z - previous.z;
    const length = Math.hypot(dx, dz) || 1;
    const normalX = -dz / length;
    const normalZ = dx / length;
    const halfBankWidth = width * bankWidthScale * (
      0.47 + 0.13 * Math.sin((current.progress ?? i / (samples.length - 1)) * Math.PI * 2)
    );

    for (let lane = 0; lane < lanes.length; lane++) {
      const lateral = lanes[lane] * halfBankWidth;
      const x = current.x + normalX * lateral;
      const z = current.z + normalZ * lateral;
      const terrain = sampleTerrainAt(x, z);
      const groundHeight = Number.isFinite(terrain?.terrainHeight)
        ? terrain.terrainHeight
        : current.height;
      // This bed overlay follows the actual terrain cross-section rather
      // than sinking beneath the terrain mesh, which would make it invisible.
      // The existing authored channel relief supplies the basin; this darker,
      // multi-lane surface makes the submerged bed readable through the water.
      const bedHeight = groundHeight + 0.035 - depth * depthProfile[lane] * 0.005;
      positions.push(x, bedHeight, z);
      uvs.push(i / Math.max(1, samples.length - 1) * 8, lane / (lanes.length - 1));
      if (i > 0) {
        const base = i * lanes.length + lane;
        const prior = base - lanes.length;
        if (lane > 0) {
          indices.push(prior - 1, prior, base - 1, prior, base, base - 1);
        }
      }
    }
  }

  return Object.freeze({
    positions: Object.freeze(positions),
    uvs: Object.freeze(uvs),
    indices: Object.freeze(indices),
    sampleCount: samples.length,
    laneCount: lanes.length,
    empty: false
  });
}

/**
 * Builds two irregular, terrain-hugging shoreline bands. Width and stone/soil
 * tones vary smoothly along each bank, with a small deterministic detail
 * signal so the edge reads as a natural river margin rather than a repeated
 * uniform trim. Colors blend from wet dark silt to gravel and mossy earth.
 */
export function buildRiverBankData(samples, {
  width = 7.5,
  sampleTerrainAt,
  seed = 1
} = {}) {
  if (!Array.isArray(samples) || samples.length < 2 ||
      !Number.isFinite(width) || width < 2 ||
      typeof sampleTerrainAt !== "function" ||
      !Number.isFinite(seed)) {
    throw new Error("River banks require samples, a width, and a terrain sampler.");
  }

  const positions = [];
  const colors = [];
  const indices = [];
  const lanes = [0, 0.34, 0.72, 1];
  const basePalette = [
    [0.20, 0.19, 0.15],
    [0.34, 0.31, 0.24],
    [0.39, 0.37, 0.29],
    [0.28, 0.34, 0.25]
  ];
  const smoothSignal = (progress, side) =>
    0.5 * Math.sin(progress * 17.3 + seed * 0.73 + side * 1.7) +
    0.28 * Math.sin(progress * 39.1 + seed * 1.91 - side * 0.8) +
    0.14 * Math.sin(progress * 83.7 + seed * 2.37 + side * 2.2);

  for (let i = 0; i < samples.length; i++) {
    const current = samples[i];
    const previous = samples[Math.max(0, i - 1)];
    const next = samples[Math.min(samples.length - 1, i + 1)];
    const dx = next.x - previous.x;
    const dz = next.z - previous.z;
    const tangentLength = Math.hypot(dx, dz) || 1;
    const normalX = -dz / tangentLength;
    const normalZ = dx / tangentLength;
    const progress = current.progress ?? i / (samples.length - 1);
    const halfWater = Number.isFinite(current.waterHalfWidth)
      ? current.waterHalfWidth
      : width * (0.40 + 0.045 * Math.sin(progress * Math.PI * 2));
    for (const side of [-1, 1]) {
      const signal = smoothSignal(progress, side);
      const bankWidth = Math.max(1.25, 2.65 + signal * 1.05 +
        0.32 * Math.sin(progress * 8.1 + side));
      const base = positions.length / 3;
      for (let lane = 0; lane < lanes.length; lane++) {
        const amount = lanes[lane];
        const edgeVariation = 0.24 * Math.sin(progress * 31 + side * 2.4) +
          0.11 * Math.sin(progress * 67 + seed + side);
        const lateral = side * (
          halfWater + 0.18 + amount * (bankWidth + edgeVariation)
        );
        const x = current.x + normalX * lateral;
        const z = current.z + normalZ * lateral;
        const terrain = sampleTerrainAt(x, z);
        const y = (Number.isFinite(terrain?.terrainHeight)
          ? terrain.terrainHeight
          : current.height) + 0.045;
        positions.push(x, y, z);

        const palette = basePalette[lane];
        const tone = 0.88 + 0.12 * Math.sin(progress * 53 + lane * 1.9 + side * 2.7 + seed);
        const grain = 0.94 + 0.06 * Math.sin(progress * 127 + lane * 3.1 + seed * 4);
        colors.push(
          Math.max(0, Math.min(1, palette[0] * tone * grain)),
          Math.max(0, Math.min(1, palette[1] * tone * grain)),
          Math.max(0, Math.min(1, palette[2] * tone * grain))
        );
        if (lane > 0) {
          const a = base + lane - 1;
          const b = base + lane;
          const priorA = a - lanes.length * 2;
          const priorB = b - lanes.length * 2;
          if (i > 0) {
            if (side > 0) indices.push(priorA, a, priorB, a, b, priorB);
            else indices.push(priorA, priorB, a, a, priorB, b);
          }
        }
      }
    }
  }

  return Object.freeze({
    positions: Object.freeze(positions),
    colors: Object.freeze(colors),
    indices: Object.freeze(indices),
    sampleCount: samples.length,
    empty: indices.length === 0
  });
}

/**
 * Returns a deterministic local current estimate at a world position.
 * Strength combines downhill grade and lateral proximity to the centerline;
 * consumers can use it for swimming drift, buoyancy and floating objects.
 */
export function sampleRiverCurrentAt(samples, worldX, worldZ, {
  baseSpeed = 1.8,
  gradeScale = 7,
  influenceWidth = 12,
  waterOffset = 1.25
} = {}) {
  if (!Array.isArray(samples) || samples.length < 2 ||
      !Number.isFinite(worldX) || !Number.isFinite(worldZ) ||
      !Number.isFinite(baseSpeed) || baseSpeed < 0 ||
      !Number.isFinite(gradeScale) || gradeScale < 0 ||
      !Number.isFinite(influenceWidth) || influenceWidth <= 0 ||
      !Number.isFinite(waterOffset) || waterOffset < 0) return null;

  let best = null;
  for (let i = 0; i < samples.length - 1; i++) {
    const a = samples[i];
    const b = samples[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lengthSquared = dx * dx + dz * dz;
    const t = lengthSquared > 0
      ? Math.max(0, Math.min(1, ((worldX - a.x) * dx + (worldZ - a.z) * dz) / lengthSquared))
      : 0;
    const x = a.x + dx * t;
    const z = a.z + dz * t;
    const distance = Math.hypot(worldX - x, worldZ - z);
    if (!best || distance < best.distance) {
      const length = Math.sqrt(lengthSquared) || 1;
      const grade = Math.max(0, (a.height - b.height) / length);
      best = {
        distance,
        x,
        z,
        directionX: dx / length,
        directionZ: dz / length,
        grade,
        height: a.height + (b.height - a.height) * t,
        waterHalfWidth: Number.isFinite(a.waterHalfWidth) && Number.isFinite(b.waterHalfWidth)
          ? a.waterHalfWidth + (b.waterHalfWidth - a.waterHalfWidth) * t
          : 0,
        speed: baseSpeed * (1 + Math.min(1.5, grade * gradeScale))
      };
    }
  }
  if (!best || best.distance >= influenceWidth) return null;
  const falloff = 1 - best.distance / influenceWidth;
  return Object.freeze({
    directionX: best.directionX,
    directionZ: best.directionZ,
    height: best.height,
    waterHeight: best.height + waterOffset,
    waterHalfWidth: best.waterHalfWidth,
    speed: best.speed * falloff,
    grade: best.grade,
    distanceToCenterline: best.distance,
    influence: falloff
  });
}
