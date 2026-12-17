import { getAuthoredRouteCorridorAt } from "./region-routes.js";

/**
 * Fixed first-pass cross-section for the Forest -> Old Village road.
 *
 * The road has a subtle 2% crossfall for drainage. The shoulder eases from
 * the road edge to the supplied surrounding-terrain height. The caller must
 * provide that base height from the same authoritative terrain sampler used
 * by the final terrain mesh; this module does not guess it.
 */
export const FOREST_KINGDOM_ROAD_CROSS_SECTION = Object.freeze({
  crossfall: 0.02,
  shoulderBlend: "smoothstep",
  version: 1
});

function smoothstep01(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

/**
 * Samples the authored road cross-section at world X/Z.
 *
 * baseTerrainHeight is required for a final shoulder elevation. On the road,
 * the road elevation is available without it. Outside the grading corridor,
 * null is returned. The road remains design data and is not yet rendered.
 */
export function sampleForestKingdomRoadCrossSection(
  x,
  z,
  baseTerrainHeight,
  corridor = getAuthoredRouteCorridorAt(x, z)
) {
  if (!Number.isFinite(x) || !Number.isFinite(z) ||
      (baseTerrainHeight !== null && baseTerrainHeight !== undefined &&
       !Number.isFinite(baseTerrainHeight)) ||
      !corridor || !["road", "shoulder"].includes(corridor.zone) ||
      !Number.isFinite(corridor.centerlineHeight) ||
      !Number.isFinite(corridor.lateralOffset) ||
      !Number.isFinite(corridor.roadHalfWidth) ||
      !Number.isFinite(corridor.gradingRadius)) {
    return null;
  }

  const lateralDistance = Math.abs(corridor.lateralOffset);
  const roadEdgeDistance = Math.min(lateralDistance, corridor.roadHalfWidth);
  const roadHeight = corridor.centerlineHeight -
    roadEdgeDistance * FOREST_KINGDOM_ROAD_CROSS_SECTION.crossfall;

  if (corridor.zone === "road") {
    return {
      routeId: corridor.routeId,
      zone: "road",
      roadHeight,
      shoulderBlend: 0,
      baseTerrainHeight: baseTerrainHeight ?? null,
      surfaceHeight: roadHeight
    };
  }

  if (!Number.isFinite(baseTerrainHeight)) {
    return {
      routeId: corridor.routeId,
      zone: "shoulder",
      roadHeight,
      shoulderBlend: null,
      baseTerrainHeight: null,
      surfaceHeight: null
    };
  }

  const shoulderWidth = corridor.gradingRadius - corridor.roadHalfWidth;
  const shoulderProgress = shoulderWidth <= 0
    ? 1
    : (lateralDistance - corridor.roadHalfWidth) / shoulderWidth;
  const shoulderBlend = smoothstep01(shoulderProgress);
  return {
    routeId: corridor.routeId,
    zone: "shoulder",
    roadHeight,
    shoulderBlend,
    baseTerrainHeight,
    surfaceHeight: roadHeight + (baseTerrainHeight - roadHeight) * shoulderBlend
  };
}
