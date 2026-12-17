import { ANCIENT_FOREST_TERRAIN } from "./ancient-forest-heightmap.js";
import { HIGHLANDS_TERRAIN } from "./highlands-heightmap.js";
import { FORGOTTEN_KINGDOM_TERRAIN } from "./forgotten-kingdom-heightmap.js";
import { ECLIPSE_SANCTUARY_TERRAIN } from "./eclipse-sanctuary-heightmap.js";

export const WORLD_HEIGHTMAPS = Object.freeze([
  ANCIENT_FOREST_TERRAIN,
  HIGHLANDS_TERRAIN,
  FORGOTTEN_KINGDOM_TERRAIN,
  ECLIPSE_SANCTUARY_TERRAIN
]);

/** Bilinear elevation lookup in world metres; null means no authored coverage. */
export function sampleWorldElevation(worldX, worldZ) {
  if (!Number.isFinite(worldX) || !Number.isFinite(worldZ)) return null;
  for (const terrain of WORLD_HEIGHTMAPS) {
    const left = terrain.centerX - terrain.width / 2;
    const top = terrain.centerZ - terrain.depth / 2;
    const gx = (worldX - left) / terrain.sampleSpacingX;
    const gz = (worldZ - top) / terrain.sampleSpacingZ;
    if (gx < 0 || gz < 0 || gx > terrain.columns - 1 || gz > terrain.rows - 1) continue;
    const x0 = Math.min(Math.floor(gx), terrain.columns - 2);
    const z0 = Math.min(Math.floor(gz), terrain.rows - 2);
    const tx = gx - x0;
    const tz = gz - z0;
    const h = terrain.heightmap;
    const north = h[z0][x0] * (1 - tx) + h[z0][x0 + 1] * tx;
    const south = h[z0 + 1][x0] * (1 - tx) + h[z0 + 1][x0 + 1] * tx;
    return north * (1 - tz) + south * tz;
  }
  return null;
}
