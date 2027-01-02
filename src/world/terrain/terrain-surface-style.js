import { WORLD_RIVER_POINTS } from "./world-layout.js";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";

const PALETTES = Object.freeze({
  "forest-floor": Object.freeze({ color: Object.freeze([0.19, 0.28, 0.16]), roughness: 0.96 }),
  "forest-moss": Object.freeze({ color: Object.freeze([0.29, 0.37, 0.20]), roughness: 0.94 }),
  "forest-riverbank": Object.freeze({ color: Object.freeze([0.25, 0.31, 0.22]), roughness: 0.88 }),
  "forest-rock": Object.freeze({ color: Object.freeze([0.34, 0.37, 0.31]), roughness: 0.91 }),
  "highland-grass": Object.freeze({ color: Object.freeze([0.34, 0.42, 0.30]), roughness: 0.95 }),
  "mountain-meadow": Object.freeze({ color: Object.freeze([0.43, 0.45, 0.36]), roughness: 0.93 }),
  "high-alpine-stone": Object.freeze({ color: Object.freeze([0.58, 0.59, 0.56]), roughness: 0.9 }),
  "alpine-snow": Object.freeze({ color: Object.freeze([0.91, 0.94, 0.96]), roughness: 0.88 }),
  "highland-cliff": Object.freeze({ color: Object.freeze([0.36, 0.38, 0.37]), roughness: 0.98 }),
  "kingdom-grass": Object.freeze({ color: Object.freeze([0.43, 0.40, 0.25]), roughness: 0.96 }),
  "kingdom-damp-earth": Object.freeze({ color: Object.freeze([0.29, 0.31, 0.23]), roughness: 0.9 }),
  "kingdom-ruin-stone": Object.freeze({ color: Object.freeze([0.49, 0.47, 0.39]), roughness: 0.92 }),
  "kingdom-weathered-rock": Object.freeze({ color: Object.freeze([0.43, 0.42, 0.36]), roughness: 0.97 }),
  "sanctuary-ground": Object.freeze({ color: Object.freeze([0.43, 0.44, 0.38]), roughness: 0.95 }),
  "sanctuary-stone": Object.freeze({ color: Object.freeze([0.58, 0.57, 0.49]), roughness: 0.88 }),
  "moonwell-stone": Object.freeze({ color: Object.freeze([0.35, 0.38, 0.37]), roughness: 0.84 }),
  "road-gravel": Object.freeze({ color: Object.freeze([0.31, 0.28, 0.23]), roughness: 0.99 })
});

// Fixed world polylines are queried for many terrain vertices. Prepare
// their segment vectors once, then reuse them for every style classification.
const preparedPolylineSegments = new WeakMap();
const FOREST_WESTERN_TRIBUTARY_POINTS = Object.freeze([
  [-1540, 620], [-1320, 700], [-1110, 820], [-930, 960], [-760, 1120]
]);

function getPreparedPolylineSegments(points) {
  let segments = preparedPolylineSegments.get(points);
  if (segments) return segments;

  segments = points.slice(0, -1).map((a, index) => {
    const b = points[index + 1];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    return Object.freeze({
      ax: a[0],
      az: a[1],
      dx,
      dz,
      lengthSquared: dx * dx + dz * dz
    });
  });
  preparedPolylineSegments.set(points, segments);
  return segments;
}

function distanceToPolyline(x, z, points) {
  let minimum = Infinity;
  for (const segment of getPreparedPolylineSegments(points)) {
    const t = segment.lengthSquared === 0 ? 0 : Math.max(0, Math.min(1,
      ((x - segment.ax) * segment.dx + (z - segment.az) * segment.dz) /
        segment.lengthSquared
    ));
    const closestX = segment.ax + segment.dx * t;
    const closestZ = segment.az + segment.dz * t;
    minimum = Math.min(minimum, Math.hypot(x - closestX, z - closestZ));
  }
  return minimum;
}


// Cache projected river-bed samples so repeated terrain vertices share the
// same water datum. The water surface is authored 1.25 m above the sampled
// channel centreline; wetness is restricted to ground immediately above it.
const riverWaterHeightCache = new Map();
function sampleRiverShorelineWetness(worldX, worldZ, elevation, slope) {
  let nearestDistance = Infinity;
  let nearestX = worldX;
  let nearestZ = worldZ;
  for (const segment of getPreparedPolylineSegments(WORLD_RIVER_POINTS)) {
    const t = segment.lengthSquared === 0 ? 0 : Math.max(0, Math.min(1,
      ((worldX - segment.ax) * segment.dx + (worldZ - segment.az) * segment.dz) /
        segment.lengthSquared
    ));
    const x = segment.ax + segment.dx * t;
    const z = segment.az + segment.dz * t;
    const distance = Math.hypot(worldX - x, worldZ - z);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestX = x;
      nearestZ = z;
    }
  }
  if (nearestDistance > 16 || slope > 0.72) return 0;
  const cacheX = Math.round(nearestX / 4);
  const cacheZ = Math.round(nearestZ / 4);
  const key = cacheX + ":" + cacheZ;
  let waterHeight = riverWaterHeightCache.get(key);
  if (waterHeight === undefined) {
    const channel = sampleFixedTerrainAt(cacheX * 4, cacheZ * 4);
    waterHeight = Number.isFinite(channel?.terrainHeight)
      ? channel.terrainHeight + 1.25
      : null;
    if (riverWaterHeightCache.size >= 8192) {
      riverWaterHeightCache.delete(riverWaterHeightCache.keys().next().value);
    }
    riverWaterHeightCache.set(key, waterHeight);
  }
  if (!Number.isFinite(waterHeight)) return 0;
  const heightAboveWater = elevation - waterHeight;
  const verticalBand = smoothstep(0.04, 0.32, heightAboveWater) *
    (1 - smoothstep(1.7, 3.1, heightAboveWater));
  const bankBand = 1 - smoothstep(3.4, 14.5, nearestDistance);
  return Math.max(0, Math.min(1, verticalBand * bankBand *
    (1 - smoothstep(0.38, 0.72, slope))));
}

function distanceToPoint(x, z, pointX, pointZ) {
  return Math.hypot(x - pointX, z - pointZ);
}

function smoothstep(edge0, edge1, value) {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Classifies the ground for a future region-aware terrain material.
 *
 * slope is rise/run (0 is flat; 1 is a 45-degree slope). Returned colors are
 * linear RGB values for vertex-color/material use, not CSS/sRGB strings.
 */
export function sampleTerrainSurfaceStyle({
  regionId,
  elevation,
  slope,
  worldX,
  worldZ
} = {}) {
  if (typeof regionId !== "string" ||
      ![elevation, slope, worldX, worldZ].every(Number.isFinite) ||
      slope < 0) return null;

  let materialId;
  switch (regionId) {
    case "ancient-forest":
      if (slope >= 0.78) materialId = "forest-rock";
      else if (distanceToPolyline(worldX, worldZ, WORLD_RIVER_POINTS) <= 34 ||
          distanceToPolyline(worldX, worldZ, FOREST_WESTERN_TRIBUTARY_POINTS) <= 30 ||
          distanceToPoint(worldX, worldZ, -520, 80) <= 58) {
        materialId = "forest-riverbank";
      } else if (elevation >= 34) materialId = "forest-moss";
      else materialId = "forest-floor";
      break;

    case "highlands":
      if (slope >= 0.68) materialId = "highland-cliff";
      else if (elevation >= 600 && slope < 0.42) materialId = "alpine-snow";
      else if (elevation >= 520) materialId = "high-alpine-stone";
      else if (elevation >= 260) materialId = "mountain-meadow";
      else materialId = "highland-grass";
      break;

    case "forgotten-kingdom": {
      const ruinDistance = distanceToPoint(worldX, worldZ, 1510, 1320);
      const dampEarthDistance = distanceToPoint(worldX, worldZ, 280, 1280);
      const ruinInfluence = 1 - smoothstep(165, 245, ruinDistance);
      const dampEarthInfluence = 1 - smoothstep(115, 185, dampEarthDistance);
      if (slope >= 0.78) materialId = "kingdom-weathered-rock";
      else if (ruinInfluence >= 0.5) materialId = "kingdom-ruin-stone";
      else if (dampEarthInfluence >= 0.5) materialId = "kingdom-damp-earth";
      else materialId = "kingdom-grass";
      break;
    }

    case "eclipse-sanctuary": {
      const moonwellDistance = distanceToPoint(worldX, worldZ, -430, -1050);
      const sanctumDistance = distanceToPoint(worldX, worldZ, -880, -1210);
      const moonwellInfluence = 1 - smoothstep(95, 155, moonwellDistance);
      const sanctumInfluence = 1 - smoothstep(180, 260, sanctumDistance);
      if (moonwellInfluence >= 0.5) materialId = "moonwell-stone";
      else if (slope >= 0.62 || sanctumInfluence >= 0.5) materialId = "sanctuary-stone";
      else materialId = "sanctuary-ground";
      break;
    }

    default:
      return null;
  }

  let blendMaterialId = null;
  let blendWeight = 0;

  // The forest's ground layers fade across authored distance/elevation/slope
  // bands. The dominant material remains materialId for compatibility with
  // existing callers; the secondary layer is consumed by the terrain blend
  // renderer in a later integration step.
  if (regionId === "ancient-forest") {
    const riverDistance = Math.min(
      distanceToPolyline(worldX, worldZ, WORLD_RIVER_POINTS),
      distanceToPolyline(worldX, worldZ, FOREST_WESTERN_TRIBUTARY_POINTS),
      distanceToPoint(worldX, worldZ, -520, 80)
    );
    // Let moss and green groundcover spread through the lower woodland
    // slopes instead of reserving the moss surface for only the highest
    // forest shelves. The base floor remains visible in low clearings.
    const mossWeight = smoothstep(22, 38, elevation);
    const riverWeight = 1 - smoothstep(22, 46, riverDistance);
    const rockWeight = smoothstep(0.68, 0.88, slope);

    if (rockWeight > 0) {
      const underlying = riverWeight > 0.5
        ? "forest-riverbank"
        : mossWeight > 0.5 ? "forest-moss" : "forest-floor";
      blendMaterialId = materialId === "forest-rock" ? underlying : "forest-rock";
      blendWeight = materialId === "forest-rock" ? 1 - rockWeight : rockWeight;
    } else if (riverWeight > 0) {
      blendMaterialId = materialId === "forest-riverbank"
        ? (mossWeight > 0.5 ? "forest-moss" : "forest-floor")
        : "forest-riverbank";
      blendWeight = materialId === "forest-riverbank"
        ? 1 - riverWeight
        : riverWeight;
    } else if (mossWeight > 0) {
      blendMaterialId = materialId === "forest-moss" ? "forest-floor" : "forest-moss";
      blendWeight = materialId === "forest-moss" ? 1 - mossWeight : mossWeight;
    }
    if (blendWeight <= 1e-5 || blendMaterialId === materialId) {
      blendMaterialId = null;
      blendWeight = 0;
    }
  }

  // Alpine rock, meadow and lowland grass fade through authored slope and
  // elevation bands. Keep the primary material stable for existing callers;
  // the secondary layer carries the transition weight for the terrain mesh.
  if (regionId === "highlands") {
    const cliffWeight = smoothstep(0.68, 0.88, slope);
    if (cliffWeight > 0) {
      // Keep one stable cliff blend pair across altitude bands. Choosing
      // grass/meadow/stone independently per triangle made the shader pair
      // change abruptly along elevation contours, which appeared as jagged
      // diagonal material seams on Northwatch. Alpine stone is the exposed
      // rock substrate; the elevation bands still govern gentler slopes.
      const underlying = "high-alpine-stone";
      blendMaterialId = materialId === "highland-cliff"
        ? underlying
        : "highland-cliff";
      blendWeight = materialId === "highland-cliff"
        ? 1 - cliffWeight
        : cliffWeight;
    } else if (elevation >= 580 && elevation < 620 && slope < 0.42) {
      blendMaterialId = materialId === "alpine-snow" ? "high-alpine-stone" : "alpine-snow";
      blendWeight = materialId === "alpine-snow"
        ? 1 - smoothstep(580, 620, elevation)
        : smoothstep(580, 620, elevation);
    } else if (elevation >= 500 && elevation < 540) {
      blendMaterialId = materialId === "high-alpine-stone"
        ? "mountain-meadow"
        : "high-alpine-stone";
      blendWeight = materialId === "high-alpine-stone"
        ? 1 - smoothstep(500, 540, elevation)
        : smoothstep(500, 540, elevation);
    } else if (elevation >= 240 && elevation < 280) {
      blendMaterialId = materialId === "mountain-meadow"
        ? "highland-grass"
        : "mountain-meadow";
      blendWeight = materialId === "mountain-meadow"
        ? 1 - smoothstep(240, 280, elevation)
        : smoothstep(240, 280, elevation);
    }
  } else if (regionId === "forgotten-kingdom") {
    const cliffWeight = smoothstep(0.66, 0.88, slope);
    if (cliffWeight > 0) {
      const underlying = distanceToPoint(worldX, worldZ, 1510, 1320) <= 205
        ? "kingdom-ruin-stone"
        : distanceToPoint(worldX, worldZ, 280, 1280) <= 150
          ? "kingdom-damp-earth"
          : "kingdom-grass";
      blendMaterialId = materialId === "kingdom-weathered-rock"
        ? underlying
        : "kingdom-weathered-rock";
      blendWeight = materialId === "kingdom-weathered-rock"
        ? 1 - cliffWeight
        : cliffWeight;
    }
  } else if (regionId === "eclipse-sanctuary") {
    const slopeStoneWeight = smoothstep(0.52, 0.72, slope);
    if (slopeStoneWeight > 0) {
      const underlying = distanceToPoint(worldX, worldZ, -430, -1050) <= 125
        ? "moonwell-stone"
        : "sanctuary-ground";
      blendMaterialId = materialId === "sanctuary-stone"
        ? underlying
        : "sanctuary-stone";
      blendWeight = materialId === "sanctuary-stone"
        ? 1 - slopeStoneWeight
        : slopeStoneWeight;
    }
  }

  // Landmark ground zones fade into their surrounding biome instead of
  // ending as hard-edged circles. Keep the dominant material stable at each
  // point and express only the secondary surface as a continuous blend.
  if (regionId === "forgotten-kingdom" &&
      materialId !== "kingdom-weathered-rock") {
    const ruinInfluence = 1 - smoothstep(
      165, 245, distanceToPoint(worldX, worldZ, 1510, 1320)
    );
    const dampEarthInfluence = 1 - smoothstep(
      115, 185, distanceToPoint(worldX, worldZ, 280, 1280)
    );
    const featureInfluence = Math.max(ruinInfluence, dampEarthInfluence);
    if (featureInfluence > 1e-5) {
      const featureMaterial = ruinInfluence >= dampEarthInfluence
        ? "kingdom-ruin-stone"
        : "kingdom-damp-earth";
      const featureIsPrimary = materialId === featureMaterial;
      blendMaterialId = featureIsPrimary ? "kingdom-grass" : featureMaterial;
      blendWeight = featureIsPrimary
        ? 1 - featureInfluence
        : featureInfluence;
    }
  } else if (regionId === "eclipse-sanctuary") {
    const moonwellInfluence = 1 - smoothstep(
      95, 155, distanceToPoint(worldX, worldZ, -430, -1050)
    );
    const sanctumInfluence = 1 - smoothstep(
      180, 260, distanceToPoint(worldX, worldZ, -880, -1210)
    );
    const featureInfluence = Math.max(moonwellInfluence, sanctumInfluence);
    if (featureInfluence > 1e-5 &&
        (materialId === "moonwell-stone" ||
         materialId === "sanctuary-stone" || slope < 0.62)) {
      const featureMaterial = moonwellInfluence >= sanctumInfluence
        ? "moonwell-stone"
        : "sanctuary-stone";
      const featureIsPrimary = materialId === featureMaterial;
      const surroundingMaterial = featureMaterial === "moonwell-stone"
        ? "sanctuary-ground"
        : "sanctuary-ground";
      blendMaterialId = featureIsPrimary
        ? surroundingMaterial
        : featureMaterial;
      blendWeight = featureIsPrimary
        ? 1 - featureInfluence
        : featureInfluence;
    }
  }

  // The Forest owns the narrow diagonal connector into the Kingdom, and
  // fixed-terrain-sampler blends the two authored heightfields across this
  // same footprint. Carry that geography into the live material layer too:
  // fade Forest ground into Kingdom grass/stone instead of ending at a hard
  // biome-colour boundary. Keep the existing Forest material as the primary
  // layer so local moss, riverbank and rock identity remains intact.
  if (regionId === "ancient-forest" && worldZ > 290 && worldZ <= 1100) {
    const kingdomBoundaryX = worldZ < 350
      ? 2.5 * worldZ - 725
      : 150 - (worldZ - 350) / 15;
    const forestBlendStartX = Math.max(0, worldZ > 950
      ? -350 + 3 * (worldZ - 950)
      : 0);
    const forestBlendWidth = kingdomBoundaryX - forestBlendStartX;
    if (forestBlendWidth > 1e-6 &&
        worldX >= forestBlendStartX && worldX <= kingdomBoundaryX) {
      const kingdomMaterialId = slope >= 0.78
        ? "kingdom-weathered-rock"
        : distanceToPoint(worldX, worldZ, 1510, 1320) <= 205
          ? "kingdom-ruin-stone"
          : distanceToPoint(worldX, worldZ, 280, 1280) <= 150
            ? "kingdom-damp-earth"
            : "kingdom-grass";
      blendMaterialId = kingdomMaterialId;
      blendWeight = smoothstep(
        0, 1, (worldX - forestBlendStartX) / forestBlendWidth
      );
    }
  }

  if (blendWeight <= 1e-5 || blendMaterialId === materialId) {
    blendMaterialId = null;
    blendWeight = 0;
  }

  const palette = PALETTES[materialId];
  const wetness = regionId === "ancient-forest"
    ? sampleRiverShorelineWetness(worldX, worldZ, elevation, slope)
    : 0;
  return Object.freeze({
    regionId,
    materialId,
    blendMaterialId,
    blendWeight,
    wetness,
    color: palette.color,
    roughness: palette.roughness
  });
}

export const TERRAIN_SURFACE_PALETTES = PALETTES;
export const TERRAIN_SURFACE_MATERIAL_IDS = Object.freeze(
  Object.keys(PALETTES).sort()
);


/** Region terrain plus authored road/shoulder styling for the fixed world grid. */
export function sampleFixedWorldSurfaceStyle({
  surface,
  slope,
  worldX,
  worldZ
} = {}) {
  if (!surface || !Number.isFinite(slope) ||
      !Number.isFinite(worldX) || !Number.isFinite(worldZ)) return null;

  if (surface.surfaceType === "road") {
    return Object.freeze({
      regionId: surface.regionId ?? null,
      materialId: "road-gravel",
      color: PALETTES["road-gravel"].color,
      roughness: PALETTES["road-gravel"].roughness
    });
  }

  return sampleTerrainSurfaceStyle({
    regionId: surface.regionId,
    elevation: surface.surfaceHeight,
    slope,
    worldX,
    worldZ
  });
}
