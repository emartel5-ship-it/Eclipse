import { sampleFixedTerrainAt } from "../terrain/fixed-terrain-sampler.js";
import { findSurfaceRegionAt } from "../terrain/region-boundaries.js";
import { ANCIENT_FOREST_ASSET_MANIFEST } from "./ancient-forest-asset-manifest.js";

function hash32(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function randomAt(x, z, salt) {
  return hash32(`eclipse:highlands-rocks:${Math.round(x)}:${Math.round(z)}:${salt}`) / 0xffffffff;
}

function slopeAt(sampleSurface, x, z, radius) {
  const west = sampleSurface(x - radius, z);
  const east = sampleSurface(x + radius, z);
  const north = sampleSurface(x, z - radius);
  const south = sampleSurface(x, z + radius);
  if (![west, east, north, south].every(value => Number.isFinite(value?.terrainHeight))) {
    return null;
  }
  return Math.hypot(
    (east.terrainHeight - west.terrainHeight) / (2 * radius),
    (south.terrainHeight - north.terrainHeight) / (2 * radius)
  );
}

function eligibleRockIds(definitions) {
  return Object.entries(definitions)
    .filter(([, definition]) =>
      definition?.role === "rock" &&
      definition.status === "imported" &&
      definition.sourceOnly !== true &&
      definition.artDirectionReview !== "unreviewed" &&
      !definition.path?.includes("/stylized-accent/") &&
      typeof definition.artStyle !== "string"
    )
    .map(([id]) => id)
    .sort();
}

/**
 * Deterministic, terrain-validated Highlands talus placement plan.
 * It only plans models explicitly eligible for runtime use; pending or
 * unreviewed catalogue candidates are never silently promoted.
 */
export function getHighlandsRockPlacementPlan(bounds, {
  sampleSurface = sampleFixedTerrainAt,
  assetDefinitions = ANCIENT_FOREST_ASSET_MANIFEST,
  spacing = 44,
  maxInstances = 48,
  minElevation = 90,
  maxElevation = 900,
  nearSlopeMax = 0.42,
  cliffSlopeMin = 0.55
} = {}) {
  const empty = reason => Object.freeze({
    instances: Object.freeze([]),
    instanceCount: 0,
    eligibleAssetIds: Object.freeze([]),
    reason
  });
  if (!bounds || !["minX", "maxX", "minZ", "maxZ"].every(key => Number.isFinite(bounds[key])) ||
      bounds.minX > bounds.maxX || bounds.minZ > bounds.maxZ ||
      typeof sampleSurface !== "function" ||
      !Number.isFinite(spacing) || spacing < 12 ||
      !Number.isInteger(maxInstances) || maxInstances < 0 ||
      !Number.isFinite(minElevation) || !Number.isFinite(maxElevation) || minElevation > maxElevation ||
      !Number.isFinite(nearSlopeMax) || nearSlopeMax < 0 ||
      !Number.isFinite(cliffSlopeMin) || cliffSlopeMin <= nearSlopeMax) {
    return empty("invalid-options");
  }
  const eligibleAssetIds = eligibleRockIds(assetDefinitions);
  if (maxInstances === 0) return empty("instance-cap-zero");
  if (eligibleAssetIds.length === 0) {
    return Object.freeze({
      instances: Object.freeze([]),
      instanceCount: 0,
      eligibleAssetIds: Object.freeze([]),
      reason: "no-approved-rock-assets"
    });
  }

  const instances = [];
  const startX = Math.ceil(bounds.minX / spacing) * spacing;
  const startZ = Math.ceil(bounds.minZ / spacing) * spacing;
  for (let x = startX; x <= bounds.maxX && instances.length < maxInstances; x += spacing) {
    for (let z = startZ; z <= bounds.maxZ && instances.length < maxInstances; z += spacing) {
      const jitterX = (randomAt(x, z, "x") - 0.5) * spacing * 0.48;
      const jitterZ = (randomAt(x, z, "z") - 0.5) * spacing * 0.48;
      const worldX = x + jitterX;
      const worldZ = z + jitterZ;
      if (findSurfaceRegionAt(worldX, worldZ)?.id !== "highlands") continue;
      const surface = sampleSurface(worldX, worldZ);
      if (!Number.isFinite(surface?.terrainHeight) ||
          surface.terrainHeight < minElevation || surface.terrainHeight > maxElevation) continue;

      // Talus belongs on a gentler shelf below a nearby steep face, not on
      // the cliff itself or scattered indiscriminately across flat valleys.
      const localSlope = slopeAt(sampleSurface, worldX, worldZ, 9);
      const cliffSlope = slopeAt(sampleSurface, worldX, worldZ, 27);
      if (localSlope === null || cliffSlope === null ||
          localSlope > nearSlopeMax || cliffSlope < cliffSlopeMin) continue;

      const assetId = eligibleAssetIds[
        Math.floor(randomAt(x, z, "asset") * eligibleAssetIds.length)
      ];
      instances.push(Object.freeze({
        id: "highlands-talus:" + String(instances.length).padStart(3, "0"),
        zoneId: "highlands-talus",
        biome: "highlands",
        role: "rock",
        assetId,
        x: worldX,
        y: surface.terrainHeight,
        z: worldZ,
        rotationY: randomAt(x, z, "rotation") * Math.PI * 2,
        scale: 0.82 + randomAt(x, z, "scale") * 0.48
      }));
    }
  }
  return Object.freeze({
    instances: Object.freeze(instances),
    instanceCount: instances.length,
    eligibleAssetIds: Object.freeze(eligibleAssetIds),
    reason: instances.length ? "ready" : "no-valid-talus-sites"
  });
}
