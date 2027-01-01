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
 * Returns a deterministic local current estimate at a world position.
 * Strength combines downhill grade and lateral proximity to the centerline;
 * consumers can use it for swimming drift, buoyancy and floating objects.
 */
export function sampleRiverCurrentAt(samples, worldX, worldZ, {
  baseSpeed = 1.8,
  gradeScale = 7,
  influenceWidth = 12
} = {}) {
  if (!Array.isArray(samples) || samples.length < 2 ||
      !Number.isFinite(worldX) || !Number.isFinite(worldZ) ||
      !Number.isFinite(baseSpeed) || baseSpeed < 0 ||
      !Number.isFinite(gradeScale) || gradeScale < 0 ||
      !Number.isFinite(influenceWidth) || influenceWidth <= 0) return null;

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
    speed: best.speed * falloff,
    grade: best.grade,
    distanceToCenterline: best.distance,
    influence: falloff
  });
}
