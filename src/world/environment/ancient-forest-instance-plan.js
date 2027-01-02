import { sampleFixedTerrainAt, sampleAuthoredRegionTerrainAt } from "../terrain/fixed-terrain-sampler.js";
import { getAncientForestAssetDefinition } from "./ancient-forest-asset-manifest.js";
import {
  ANCIENT_FOREST_HERO_SITES,
  getAncientForestPlacementPlan,
  isAncientForestWorldPoint
} from "./ancient-forest-placement.js";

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

function smoothNoise2D(x, z, scale, seed) {
  const px = x / scale;
  const pz = z / scale;
  const ix = Math.floor(px), iz = Math.floor(pz);
  const fx = px - ix, fz = pz - iz;
  const fade = value => value * value * (3 - 2 * value);
  const a = hashString(seed + ":" + ix + ":" + iz) / 0xffffffff;
  const b = hashString(seed + ":" + (ix + 1) + ":" + iz) / 0xffffffff;
  const c = hashString(seed + ":" + ix + ":" + (iz + 1)) / 0xffffffff;
  const d = hashString(seed + ":" + (ix + 1) + ":" + (iz + 1)) / 0xffffffff;
  const u = fade(fx), v = fade(fz);
  return (a * (1-u) + b*u) * (1-v) + (c * (1-u) + d*u) * v;
}

function sampleForestClumpMask(x, z, zoneId) {
  const broad = smoothNoise2D(x, z, 74, zoneId + ":forest-clumps");
  const medium = smoothNoise2D(x + 137, z - 91, 31, zoneId + ":meadow-gaps");
  return broad * 0.72 + medium * 0.28;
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

function getRoleScaleRange(role) {
  // Small forest-floor plants need visibly more size variation than mature
  // canopy forms. Keep the range role-specific so one global scale jitter
  // does not make trees look toy-like or groundcover unnaturally oversized.
  const ranges = {
    canopy: [0.9, 1.1],
    understory: [0.76, 1.24],
    wetland: [0.78, 1.22],
    groundcover: [0.62, 1.38],
    deadwood: [0.82, 1.18],
    rock: [0.78, 1.22],
    habitat: [0.82, 1.18],
    landmark: [0.94, 1.06]
  };
  return ranges[role] ?? [0.8, 1.2];
}

export function getAncientForestRoleSpacing(role, zoneMinSpacing = 12, overrides = {}) {
  if (!Number.isFinite(zoneMinSpacing) || zoneMinSpacing <= 0) return Infinity;
  if (Number.isFinite(overrides[role]) && overrides[role] > 0) return overrides[role];
  const multipliers = {
    canopy: 1.45,
    understory: 0.42,
    wetland: 0.38,
    groundcover: 0.16,
    deadwood: 0.62,
    rock: 0.48,
    habitat: 0.36
  };
  const minimums = {
    canopy: 12,
    understory: 4.5,
    wetland: 3.5,
    groundcover: 1.6,
    deadwood: 6,
    rock: 4.5,
    habitat: 4
  };
  return Math.max(minimums[role] ?? 5, zoneMinSpacing * (multipliers[role] ?? 0.5));
}

const zoneInstanceCache = new Map();
const MAX_CACHED_ZONE_VARIANTS = 64;

function getPlacementVariantIds(assetId) {
  const definition = getAncientForestAssetDefinition(assetId);
  return Array.isArray(definition?.variants) ? definition.variants : [assetId];
}

function isRuntimeEligibleAsset(assetId, allowUnreviewedCandidates) {
  const definition = getAncientForestAssetDefinition(assetId);
  if (!definition || definition.status !== "imported" || definition.sourceOnly === true) return false;
  return allowUnreviewedCandidates || definition.artDirectionReview !== "unreviewed";
}

function getCachedZoneInstances(zone, maxSpeciesPerZone, allowUnreviewedCandidates) {
  const key = zone.id + ":" + (zone.targetInstances ?? zone.maxInstances) + ":" + zone.minSpacing + ":" + JSON.stringify(zone.roleSpacingOverrides ?? {}) + ":" + maxSpeciesPerZone + ":" + (allowUnreviewedCandidates ? "candidates" : "approved");
  const cached = zoneInstanceCache.get(key);
  if (cached) {
    // Refresh insertion order so frequently queried chunk variants stay warm.
    zoneInstanceCache.delete(key);
    zoneInstanceCache.set(key, cached);
    return cached;
  }

  const generated = Object.freeze(buildZoneInstances(zone, maxSpeciesPerZone, allowUnreviewedCandidates));
  zoneInstanceCache.set(key, generated);
  if (zoneInstanceCache.size > MAX_CACHED_ZONE_VARIANTS) {
    const oldestKey = zoneInstanceCache.keys().next().value;
    zoneInstanceCache.delete(oldestKey);
  }
  return generated;
}

function buildZoneInstances(zone, maxSpeciesPerZone, allowUnreviewedCandidates) {
  const random = makeRandom(hashString("eclipse:ancient-forest:" + zone.id));
  const instances = [];
  const availableSpecies = [...new Set(zone.species.flatMap(getPlacementVariantIds))].filter(assetId => {
    const definition = getAncientForestAssetDefinition(assetId);
    return isRuntimeEligibleAsset(assetId, allowUnreviewedCandidates) &&
      Array.isArray(zone.roles) && zone.roles.includes(definition.role);
  });
  if (availableSpecies.length === 0) return instances;

  // Reserve a model slot for each available authored role before adding
  // extra species. This prevents a zone from accidentally becoming a
  // single-role patch just because its species list is longer for that role.
  const speciesByRole = new Map();
  for (const assetId of availableSpecies) {
    const role = getAncientForestAssetDefinition(assetId).role;
    const roleAssets = speciesByRole.get(role) ?? [];
    roleAssets.push(assetId);
    speciesByRole.set(role, roleAssets);
  }
  const roleOrder = [...speciesByRole.keys()];
  for (let i = roleOrder.length - 1; i > 0; i--) {
    const swapIndex = Math.floor(random() * (i + 1));
    [roleOrder[i], roleOrder[swapIndex]] = [roleOrder[swapIndex], roleOrder[i]];
  }

  const selectedSpecies = [];
  const remainingSpecies = new Set(availableSpecies);
  for (const role of roleOrder) {
    if (selectedSpecies.length >= maxSpeciesPerZone) break;
    const roleAssets = speciesByRole.get(role).filter(assetId => remainingSpecies.has(assetId));
    const chosen = roleAssets[Math.floor(random() * roleAssets.length)];
    if (!chosen) continue;
    selectedSpecies.push(chosen);
    remainingSpecies.delete(chosen);
  }
  while (selectedSpecies.length < Math.min(maxSpeciesPerZone, availableSpecies.length)) {
    const remaining = [...remainingSpecies];
    if (remaining.length === 0) break;
    const index = Math.floor(random() * remaining.length);
    selectedSpecies.push(remaining[index]);
    remainingSpecies.delete(remaining[index]);
  }
  if (selectedSpecies.length === 0) return instances;

  // Natural forest structure has many small ground-layer plants, fewer
  // shrubs and deadwood features, and much fewer canopy/large-form objects.
  // Weights are normalized over roles actually available in this zone.
  const roleWeights = Object.freeze({
    canopy: 1,
    understory: 2.2,
    wetland: 2,
    groundcover: 4.2,
    deadwood: 1.35,
    rock: 0.85,
    habitat: 0.55,
    landmark: 0.2
  });
  const speciesBySelectedRole = new Map();
  for (const assetId of selectedSpecies) {
    const role = getAncientForestAssetDefinition(assetId).role;
    const roleAssets = speciesBySelectedRole.get(role) ?? [];
    roleAssets.push(assetId);
    speciesBySelectedRole.set(role, roleAssets);
  }
  const authoredRoleWeights = zone.roleWeights ?? {};
  const weightedRoles = [...speciesBySelectedRole.entries()].map(([role, assets]) => ({
    role,
    assets,
    weight: Number.isFinite(authoredRoleWeights[role])
      ? Math.max(0.01, authoredRoleWeights[role])
      : (roleWeights[role] ?? 1)
  }));
  const totalRoleWeight = weightedRoles.reduce((sum, entry) => sum + entry.weight, 0);
  const chooseAsset = () => {
    let roll = random() * totalRoleWeight;
    for (const entry of weightedRoles) {
      roll -= entry.weight;
      if (roll < 0) return entry.assets[Math.floor(random() * entry.assets.length)];
    }
    const fallback = weightedRoles[weightedRoles.length - 1];
    return fallback.assets[Math.floor(random() * fallback.assets.length)];
  };
  const targetInstances = zone.targetInstances ?? zone.maxInstances;
  const maxAttempts = targetInstances * 100;

  // Canopy spacing is the largest role spacing in this zone. Using it as
  // the spatial-hash cell width means any conflicting pair must be in the
  // same cell or one of its eight neighbors.
  const spacingCellSize = getAncientForestRoleSpacing("canopy", zone.minSpacing, zone.roleSpacingOverrides);
  const spacingBuckets = new Map();
  const getBucketCoordinates = (x, z) => ({
    x: Math.floor(x / spacingCellSize),
    z: Math.floor(z / spacingCellSize)
  });
  const hasSpacingConflict = (x, z, requiredSpacing) => {
    const cell = getBucketCoordinates(x, z);
    for (let offsetX = -1; offsetX <= 1; offsetX++) {
      for (let offsetZ = -1; offsetZ <= 1; offsetZ++) {
        const bucket = spacingBuckets.get((cell.x + offsetX) + ":" + (cell.z + offsetZ));
        if (!bucket) continue;
        for (const point of bucket) {
          const dx = point.x - x;
          const dz = point.z - z;
          const pairSpacing = Math.max(
            requiredSpacing,
            getAncientForestRoleSpacing(point.role, zone.minSpacing, zone.roleSpacingOverrides)
          );
          if (dx * dx + dz * dz < pairSpacing * pairSpacing) return true;
        }
      }
    }
    return false;
  };

  for (let attempt = 0; attempt < maxAttempts && instances.length < targetInstances; attempt++) {
    // sqrt(random) keeps samples uniform over the zone's circular area.
    const innerRadius = Number.isFinite(zone.innerRadius)
      ? Math.min(zone.radius, Math.max(0, zone.innerRadius))
      : 0;
    // A zone may bias mature canopy toward its inner woodland edge so the
    // clearing is framed by nearby trees instead of a thin distant horizon.
    const radialBias = Number.isFinite(zone.radialBias)
      ? Math.min(4, Math.max(0.25, zone.radialBias))
      : 1;
    const radius = innerRadius + Math.pow(random(), radialBias) *
      (zone.radius - innerRadius);
    const angle = random() * Math.PI * 2;
    const x = zone.center[0] + Math.cos(angle) * radius;
    const z = zone.center[1] + Math.sin(angle) * radius;
    if (!isAncientForestWorldPoint(x, z) || !isClearOfHeroSites(x, z)) continue;
    const terrainSample = sampleFixedTerrainAt(x, z);
    const y = terrainSample?.terrainHeight;
    if (!Number.isFinite(y)) continue;
    const assetId = chooseAsset();
    const role = getAncientForestAssetDefinition(assetId)?.role ?? "understory";
    if (role === "canopy" || role === "rock") {
      // Sample the authored macro surface for placement slope. This avoids
      // recursively evaluating secondary relief at every probe point.
      const heightAt = (sampleX, sampleZ) =>
        sampleAuthoredRegionTerrainAt(zone.regionId ?? "ancient-forest", sampleX, sampleZ)?.terrainHeight ?? y;
      const west = heightAt(x - 6, z), east = heightAt(x + 6, z);
      const north = heightAt(x, z - 6), south = heightAt(x, z + 6);
      const localSlope = Math.hypot((east - west) / 12, (south - north) / 12);
      if (role === "canopy" && (y >= 580 || localSlope >= 0.58 || (zone.id !== "ranger-clearing-canopy-ring" && sampleForestClumpMask(x, z, zone.id) < 0.47))) continue;
      if (role === "rock") {
        const outerWest = heightAt(x - 12, z), outerEast = heightAt(x + 12, z);
        const outerNorth = heightAt(x, z - 12), outerSouth = heightAt(x, z + 12);
        const nearbyCliffSlope = Math.max(
          localSlope,
          Math.hypot((outerEast - outerWest) / 24, (outerSouth - outerNorth) / 24)
        );
        if (zone.id === "mossfall-shoreline-stones") {
          if (localSlope > 0.28 || y > 360) continue;
        } else if (zone.id === "western-cliff-talus") {
          if (localSlope > 0.42 || nearbyCliffSlope < 0.58) continue;
        } else if (localSlope < 0.16 || nearbyCliffSlope < 0.58) continue;
      }
    }
    const requiredSpacing = getAncientForestRoleSpacing(role, zone.minSpacing, zone.roleSpacingOverrides);
    if (hasSpacingConflict(x, z, requiredSpacing)) continue;

    const instance = Object.freeze({
      id: zone.id + ":" + String(instances.length).padStart(3, "0"),
      zoneId: zone.id,
      biome: zone.biome,
      role,
      assetId,
      x,
      y,
      z,
      rotationY: random() * Math.PI * 2,
      scale: (() => { const [min, max] = getRoleScaleRange(role); return min + random() * (max - min); })()
    });
    instances.push(instance);
    const cell = getBucketCoordinates(x, z);
    const bucketKey = cell.x + ":" + cell.z;
    const bucket = spacingBuckets.get(bucketKey) ?? [];
    bucket.push(instance);
    spacingBuckets.set(bucketKey, bucket);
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
  const maxUniqueAssets = options.maxUniqueAssets ?? 12;
  const maxSpeciesPerZone = options.maxSpeciesPerZone ?? 10;
  const allowUnreviewedCandidates = options.allowUnreviewedCandidates ?? false;
  if (!bounds || !["minX", "maxX", "minZ", "maxZ"].every(key => Number.isFinite(bounds[key])) ||
      bounds.minX > bounds.maxX || bounds.minZ > bounds.maxZ ||
      !Number.isInteger(maxInstances) || maxInstances < 0 ||
      !Number.isInteger(maxUniqueAssets) || maxUniqueAssets < 0 ||
      !Number.isInteger(maxSpeciesPerZone) || maxSpeciesPerZone < 1 ||
      typeof allowUnreviewedCandidates !== "boolean") {
    return Object.freeze({ instances: Object.freeze([]), heroSites: Object.freeze([]), instanceCount: 0 });
  }

  const placement = getAncientForestPlacementPlan(bounds, { maxInstances });
  const instances = [];
  const selectedAssetIds = new Set();
  const zoneById = new Map(placement.zones.map(zone => [zone.id, zone]));

  // A cell is at least as wide as the largest canopy spacing in any selected
  // zone. Since every other role has equal or smaller spacing, a conflicting
  // pair can only occupy the same cell or one of its eight neighbors.
  // This keeps chunk assembly close to linear instead of comparing every
  // candidate against every already accepted instance.
  const spacingCellSize = Math.max(
    1,
    ...placement.zones.map(zone => getAncientForestRoleSpacing("canopy", zone.minSpacing, zone.roleSpacingOverrides))
  );
  const acceptedBuckets = new Map();
  const getBucket = (x, z) => ({
    x: Math.floor(x / spacingCellSize),
    z: Math.floor(z / spacingCellSize)
  });
  const hasAcceptedSpacingConflict = (candidate, candidateZone) => {
    const cell = getBucket(candidate.x, candidate.z);
    const candidateSpacing = getAncientForestRoleSpacing(candidate.role, candidateZone.minSpacing, candidateZone.roleSpacingOverrides);
    for (let offsetX = -1; offsetX <= 1; offsetX++) {
      for (let offsetZ = -1; offsetZ <= 1; offsetZ++) {
        const bucket = acceptedBuckets.get((cell.x + offsetX) + ":" + (cell.z + offsetZ));
        if (!bucket) continue;
        for (const existing of bucket) {
          const existingZone = zoneById.get(existing.zoneId);
          const existingSpacing = getAncientForestRoleSpacing(existing.role, existingZone?.minSpacing ?? 12, existingZone?.roleSpacingOverrides);
          const requiredSpacing = Math.max(candidateSpacing, existingSpacing);
          const dx = existing.x - candidate.x;
          const dz = existing.z - candidate.z;
          if (dx * dx + dz * dz < requiredSpacing * requiredSpacing) return true;
        }
      }
    }
    return false;
  };

  for (const zone of placement.zones) {
    if (instances.length >= maxInstances) break;
    const candidates = getCachedZoneInstances(zone, maxSpeciesPerZone, allowUnreviewedCandidates).filter(point => isInsideBounds(point, bounds));
    let acceptedFromZone = 0;
    for (const candidate of candidates) {
      if (acceptedFromZone >= zone.budget || instances.length >= maxInstances) break;
      if (hasAcceptedSpacingConflict(candidate, zone)) continue;
      if (!selectedAssetIds.has(candidate.assetId) && selectedAssetIds.size >= maxUniqueAssets) continue;
      selectedAssetIds.add(candidate.assetId);
      instances.push(candidate);
      const cell = getBucket(candidate.x, candidate.z);
      const bucketKey = cell.x + ":" + cell.z;
      const bucket = acceptedBuckets.get(bucketKey) ?? [];
      bucket.push(candidate);
      acceptedBuckets.set(bucketKey, bucket);
      acceptedFromZone++;
    }
  }

  return Object.freeze({
    instances: Object.freeze(instances),
    heroSites: placement.heroSites,
    instanceCount: instances.length
  });
}
