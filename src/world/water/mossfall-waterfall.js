import { sampleFixedTerrainAt } from "../terrain/fixed-terrain-sampler.js";

export const FOREST_MOSSFALL_TRIBUTARY_POINTS = Object.freeze([
  [-940, 40], [-790, 0], [-650, 20], [-520, 80], [-410, 180]
]);

/**
 * Finds the strongest authored downhill break along the Mossfall stream and
 * builds a vertical water sheet across its channel. If the sampled terrain
 * does not contain a meaningful drop, it returns empty geometry instead of
 * inventing a waterfall at an arbitrary height.
 */
export function buildMossfallWaterfallData({ width = 8.5, minimumDrop = 1.5 } = {}) {
  if (!Number.isFinite(width) || width < 2 || width > 20 ||
      !Number.isFinite(minimumDrop) || minimumDrop < 0.5 || minimumDrop > 8) {
    throw new Error("Mossfall waterfall requires valid width and minimum drop.");
  }

  let best = null;
  for (let segment = 0; segment < FOREST_MOSSFALL_TRIBUTARY_POINTS.length - 1; segment++) {
    const a = FOREST_MOSSFALL_TRIBUTARY_POINTS[segment];
    const b = FOREST_MOSSFALL_TRIBUTARY_POINTS[segment + 1];
    const upper = sampleFixedTerrainAt(a[0], a[1]);
    const lower = sampleFixedTerrainAt(b[0], b[1]);
    if (upper?.regionId !== "ancient-forest" ||
        lower?.regionId !== "ancient-forest") continue;

    const drop = upper.terrainHeight - lower.terrainHeight;
    if (!best || drop > best.drop) {
      best = { a, b, upperHeight: upper.terrainHeight, lowerHeight: lower.terrainHeight, drop };
    }
  }

  if (!best || best.drop < minimumDrop) {
    return Object.freeze({
      positions: Object.freeze([]),
      uvs: Object.freeze([]),
      indices: Object.freeze([]),
      drop: best?.drop ?? 0,
      empty: true
    });
  }

  const dx = best.b[0] - best.a[0];
  const dz = best.b[1] - best.a[1];
  const length = Math.hypot(dx, dz) || 1;
  const nx = -dz / length;
  const nz = dx / length;
  const centerX = (best.a[0] + best.b[0]) / 2;
  const centerZ = (best.a[1] + best.b[1]) / 2;
  const halfWidth = width / 2;
  const topY = best.upperHeight + 0.18;
  const bottomY = best.lowerHeight + 0.42;

  const positions = [
    centerX + nx * halfWidth, topY, centerZ + nz * halfWidth,
    centerX - nx * halfWidth, topY, centerZ - nz * halfWidth,
    centerX + nx * halfWidth, bottomY, centerZ + nz * halfWidth,
    centerX - nx * halfWidth, bottomY, centerZ - nz * halfWidth
  ];

  return Object.freeze({
    positions: Object.freeze(positions),
    uvs: Object.freeze([0, 1, 1, 1, 0, 0, 1, 0]),
    indices: Object.freeze([0, 2, 1, 1, 2, 3]),
    drop: best.drop,
    empty: false
  });
}
