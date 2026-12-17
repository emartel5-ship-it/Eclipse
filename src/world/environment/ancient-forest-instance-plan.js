import { sampleFixedTerrainHeight } from "../terrain/fixed-terrain-sampler.js";
import {
  ANCIENT_FOREST_HERO_SITES,
  FOREST_ASSET_ROLES,
  getAncientForestPlacementPlan,
  isAncientForestWorldPoint
} from "./ancient-forest-placement.js";

const ROLE_BY_ASSET = new Map(
  Object.entries(FOREST_ASSET_ROLES).flatMap(([role, assets]) => assets.map(asset => [asset, role]))
);

function hashString(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function makeRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6D2B79F5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function isInsideBounds(point, bounds) {
  return point.x >= bounds.minX && point.x <= bounds.maxX &&
    point.z >= bounds.minZ && point.z <= bounds.maxZ;
}

function isClearOfHeroSites(x, z) {
  return ANCIENT_FOREST_HERO_SITES.every(site =>
    Math.hypot(x - site.x, z - site.z) >= site.keepClearRadius
  );
}

function buildZoneInstances(zone) {
  const random = makeRandom(hashString("eclipse:ancient-forest:" + zone.id));
  const instances = [];
  const minimumDistanceSquared = zone.minSpacing * zone.minSpacing;
  const maxAttempts = zone.maxInstances * 100;

  for (let attempt = 0; attempt < maxAttempts && instances.length < zone.maxInstances; attempt++) {
    // sqrt(random) keeps samples uniform over the zone's circular area.
    const radius = zone.radius * Math.sqrt(random());
    const angle = random() * Math.PI * 2;
    const x = zone.center[0] + Math.cos(angle) * radius;
    const z = zone.center[1] + Math.sin(angle) * radius;
    if (!isAncientForestWorldPoint(x, z) || !isClearOfHeroSites(x, z)) continue;
    const y = sampleFixedTerrainHeight(x, z);
    if (!Number.isFinite(y)) continue;
    if (instances.some(point => {
      const dx = point.x - x;
      const dz = point.z - z;
      return dx * dx + dz * dz < minimumDistanceSquared;
    })) continue;

    const assetIndex = Math.floor(random() * zone.species.length);
    instances.push(Object.freeze({
      id: zone.id + ":" + String(instances.length).padStart(3, "0"),
      zoneId: zone.id,
      biome: zone.biome,
      role: ROLE_BY_ASSET.get(zone.species[assetIndex]) ?? "understory",
      assetId: zone.species[assetIndex],
      x,
      y,
      z,
      rotationY: random() * Math.PI * 2,
      scale: 0.82 + random() * 0.36
    }));
  }

  return instances;
}

/**
 * Builds deterministic, renderer-independent forest instance data for one
 * terrain chunk. Asset IDs are model slots; this function does not create
 * meshes or claim that model files have been imported.
 */
export function getAncientForestInstancePlan(bounds, options = {}) {
  const maxInstances = options.maxInstances ?? 240;
  if (!bounds || !["minX", "maxX", "minZ", "maxZ"].every(key => Number.isFinite(bounds[key])) ||
      bounds.minX > bounds.maxX || bounds.minZ > bounds.maxZ ||
      !Number.isInteger(maxInstances) || maxInstances < 0) {
    return Object.freeze({ instances: Object.freeze([]), heroSites: Object.freeze([]), instanceCount: 0 });
  }

  const placement = getAncientForestPlacementPlan(bounds, { maxInstances });
  const instances = [];
  const spacingByZone = new Map(placement.zones.map(zone => [zone.id, zone.minSpacing]));
  for (const zone of placement.zones) {
    if (instances.length >= maxInstances) break;
    const candidates = buildZoneInstances(zone).filter(point => isInsideBounds(point, bounds));
    let acceptedFromZone = 0;
    for (const candidate of candidates) {
      if (acceptedFromZone >= zone.budget || instances.length >= maxInstances) break;
      const overlapsExisting = instances.some(existing => {
        const requiredSpacing = Math.max(zone.minSpacing, spacingByZone.get(existing.zoneId) ?? 0);
        return Math.hypot(existing.x - candidate.x, existing.z - candidate.z) < requiredSpacing;
      });
      if (overlapsExisting) continue;
      instances.push(candidate);
      acceptedFromZone++;
    }
  }

  return Object.freeze({
    instances: Object.freeze(instances),
    heroSites: placement.heroSites,
    instanceCount: instances.length
  });
}
