import { sampleTerrainHeight } from "./terrain-grid.js";
import { findSurfaceRegionAt } from "./region-boundaries.js";
import { ANCIENT_FOREST_TERRAIN } from "./ancient-forest-heightmap.js";
import { HIGHLANDS_TERRAIN } from "./highlands-heightmap.js";
import { FORGOTTEN_KINGDOM_TERRAIN } from "./forgotten-kingdom-heightmap.js";
import { ECLIPSE_SANCTUARY_TERRAIN } from "./eclipse-sanctuary-heightmap.js";
import { sampleAuthoredTerrainDetail } from "./terrain-detail.js";

/**
 * The four fixed, hand-authored surface heightmaps.
 * Region ownership is decided by region-boundaries.js before a heightmap
 * is sampled, so overlapping rectangles never compete for the same point.
 */
const TERRAIN_BY_REGION = Object.freeze({
  "ancient-forest": ANCIENT_FOREST_TERRAIN,
  "highlands": HIGHLANDS_TERRAIN,
  "forgotten-kingdom": FORGOTTEN_KINGDOM_TERRAIN,
  "eclipse-sanctuary": ECLIPSE_SANCTUARY_TERRAIN
});

/**
 * Samples the authoritative fixed surface terrain at world-space X/Z.
 *
 * Returns null outside authored surface polygons, outside the selected
 * heightmap's rectangle, or for invalid coordinates. It never averages
 * overlapping heightmaps and never invents a height for unassigned space.
 *
 * The returned height is the base landform elevation. Road overlays and
 * gameplay-specific surfaces must be layered on top by their own systems.
 */
export function sampleFixedTerrainAt(worldX, worldZ) {
  if (!Number.isFinite(worldX) || !Number.isFinite(worldZ)) return null;

  const region = findSurfaceRegionAt(worldX, worldZ);
  if (!region) return null;

  const terrain = TERRAIN_BY_REGION[region.id];
  if (!terrain) return null;

  // Heightmap coordinates are centred locally; convert from world space.
  const localX = worldX - terrain.centerX;
  const localZ = worldZ - terrain.centerZ;
  const baseHeightmapHeight = sampleTerrainHeight(
    terrain.heightmap,
    localX,
    localZ,
    { width: terrain.width, depth: terrain.depth }
  );
  const terrainDetailHeight = sampleAuthoredTerrainDetail(
    region.id,
    worldX,
    worldZ
  );

  if (!Number.isFinite(baseHeightmapHeight) ||
      !Number.isFinite(terrainDetailHeight)) return null;

  const terrainHeight = baseHeightmapHeight + terrainDetailHeight;
  return Object.freeze({
    worldX,
    worldZ,
    regionId: region.id,
    terrainHeight,
    baseHeightmapHeight,
    terrainDetailHeight,
    heightSource: "authored-heightmap+landform-detail"
  });
}

/** Convenience query for callers that only need the base elevation. */
export function sampleFixedTerrainHeight(worldX, worldZ) {
  return sampleFixedTerrainAt(worldX, worldZ)?.terrainHeight ?? null;
}
