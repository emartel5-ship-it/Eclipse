import { HIGHLANDS_FOREST_TRANSITION_DESIGN } from "../terrain/region-transitions.js";
import { sampleFixedTerrainAt } from "../terrain/fixed-terrain-sampler.js";

const DEFAULT_SPACING = 6;
const DEFAULT_WIDTH = 7.5;
const DEFAULT_WATER_OFFSET = 0.9;
const CORRIDOR_ID = "highlands-forest-river";

/**
 * Builds the missing mountain-gorge section of the main river.
 *
 * Every vertex is sampled from the active Highlands–Forest transition rather
 * than from an independent guessed water profile. The ribbon therefore follows
 * the real authored gorge descent and joins the existing Forest river at the
 * transition outlet.
 */
export function buildHighlandsForestRiverSurfaceData({
  spacing = DEFAULT_SPACING,
  width = DEFAULT_WIDTH,
  waterOffset = DEFAULT_WATER_OFFSET
} = {}) {
  if (!Number.isFinite(spacing) || spacing < 2 || spacing > 24 ||
      !Number.isFinite(width) || width < 3 || width > 18 ||
      !Number.isFinite(waterOffset) || waterOffset < 0.25 || waterOffset > 3) {
    throw new Error("Highlands–Forest river requires valid spacing, width, and water offset.");
  }

  const points = HIGHLANDS_FOREST_TRANSITION_DESIGN.centerline;
  const samples = [];
  let travelled = 0;
  for (let segment = 0; segment < points.length - 1; segment++) {
    const a = points[segment];
    const b = points[segment + 1];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(1, Math.ceil(length / spacing));
    for (let step = 0; step < steps; step++) {
      const t = step / steps;
      const x = a[0] + (b[0] - a[0]) * t;
      const z = a[1] + (b[1] - a[1]) * t;
      const terrain = sampleFixedTerrainAt(x, z);
      if (terrain?.transition?.corridorId === CORRIDOR_ID &&
          (terrain.regionId === "highlands" || terrain.regionId === "ancient-forest")) {
        samples.push({
          x, z,
          height: terrain.terrainHeight,
          progress: travelled / (
            points.slice(0, -1).reduce((sum, point, index) =>
              sum + Math.hypot(points[index + 1][0] - point[0], points[index + 1][1] - point[1]), 0
            ) || 1
          )
        });
      }
      travelled += length / steps;
    }
  }
  const last = points.at(-1);
  const lastTerrain = sampleFixedTerrainAt(last[0], last[1]);
  if (lastTerrain?.transition?.corridorId === CORRIDOR_ID) {
    samples.push({
      x: last[0],
      z: last[1],
      height: lastTerrain.terrainHeight,
      progress: 1
    });
  }

  if (samples.length < 2) {
    return Object.freeze({
      positions: Object.freeze([]),
      uvs: Object.freeze([]),
      indices: Object.freeze([]),
      sampleCount: 0,
      elevationDrop: 0,
      width,
      empty: true
    });
  }

  const positions = [];
  const uvs = [];
  const indices = [];
  let cumulativeDistance = 0;
  for (let i = 0; i < samples.length; i++) {
    const current = samples[i];
    const previous = samples[Math.max(0, i - 1)];
    const next = samples[Math.min(samples.length - 1, i + 1)];
    const dx = next.x - previous.x;
    const dz = next.z - previous.z;
    const length = Math.hypot(dx, dz) || 1;
    const normalX = -dz / length;
    const normalZ = dx / length;
    const halfWidth = width * (0.46 + 0.12 * Math.sin(current.progress * Math.PI));
    const waterY = current.height + waterOffset;

    if (i > 0) {
      cumulativeDistance += Math.hypot(current.x - previous.x, current.z - previous.z);
    }
    positions.push(
      current.x + normalX * halfWidth, waterY, current.z + normalZ * halfWidth,
      current.x - normalX * halfWidth, waterY, current.z - normalZ * halfWidth
    );
    uvs.push(cumulativeDistance / 5, 0, cumulativeDistance / 5, 1);

    if (i > 0) {
      const base = i * 2;
      const prior = base - 2;
      indices.push(prior, prior + 1, base, prior + 1, base + 1, base);
    }
  }

  return Object.freeze({
    positions: Object.freeze(positions),
    uvs: Object.freeze(uvs),
    indices: Object.freeze(indices),
    sampleCount: samples.length,
    elevationDrop: samples[0].height - samples.at(-1).height,
    width,
    empty: false
  });
}
