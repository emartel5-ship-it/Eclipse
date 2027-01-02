import erosionLayer from "./main-world-hydraulic-erosion.json" with { type: "json" };
import { WORLD_SIZE } from "./world-layout.js";

const GRID = erosionLayer.grid;
const DELTA = erosionLayer.elevationDelta;

if (!GRID || !Array.isArray(DELTA) ||
    DELTA.length !== GRID.rows ||
    DELTA.some(row => !Array.isArray(row) || row.length !== GRID.columns)) {
  throw new Error("ECLIPSE hydraulic erosion layer has invalid grid dimensions.");
}

/** Bilinearly sample the reviewed, additive 10 m erosion layer in world space. */
export function sampleHydraulicErosionDelta(worldX, worldZ) {
  if (!Number.isFinite(worldX) || !Number.isFinite(worldZ) ||
      worldX < WORLD_SIZE.minX || worldX > WORLD_SIZE.maxX ||
      worldZ < WORLD_SIZE.minZ || worldZ > WORLD_SIZE.maxZ) return 0;

  const gx = (worldX - WORLD_SIZE.minX) / GRID.spacingX;
  const gz = (worldZ - WORLD_SIZE.minZ) / GRID.spacingZ;
  const x0 = Math.min(GRID.columns - 2, Math.max(0, Math.floor(gx)));
  const z0 = Math.min(GRID.rows - 2, Math.max(0, Math.floor(gz)));
  const tx = Math.max(0, Math.min(1, gx - x0));
  const tz = Math.max(0, Math.min(1, gz - z0));
  const north = DELTA[z0][x0] * (1 - tx) + DELTA[z0][x0 + 1] * tx;
  const south = DELTA[z0 + 1][x0] * (1 - tx) + DELTA[z0 + 1][x0 + 1] * tx;
  return north * (1 - tz) + south * tz;
}

/** Apply erosion only after the authored complete-world sampler has resolved ownership. */
export function applyHydraulicErosion(sample) {
  if (!sample) return null;
  const delta = sampleHydraulicErosionDelta(sample.worldX, sample.worldZ);
  if (Math.abs(delta) < 1e-7) return sample;
  return Object.freeze({
    ...sample,
    terrainHeight: sample.terrainHeight + delta,
    hydraulicErosionDelta: delta,
    heightSource: sample.heightSource + "+hydraulic-erosion"
  });
}
