import { getAuthoredRouteCorridorAt } from "./region-routes.js";

/**
 * Narrow road-only cross-section for the Forest -> Old Village route.
 * The adjacent landscape is not graded or replaced by a shoulder surface.
 */
export const FOREST_KINGDOM_ROAD_CROSS_SECTION = Object.freeze({
  crossfall: 0.02,
  version: 2
});

/** Samples the authored road ribbon; returns null everywhere outside it. */
export function sampleForestKingdomRoadCrossSection(
  x,
  z,
  baseTerrainHeight,
  corridor = getAuthoredRouteCorridorAt(x, z)
) {
  if (!Number.isFinite(x) || !Number.isFinite(z) ||
      (baseTerrainHeight !== null && baseTerrainHeight !== undefined &&
       !Number.isFinite(baseTerrainHeight)) ||
      !corridor || corridor.zone !== "road" ||
      !Number.isFinite(corridor.centerlineHeight) ||
      !Number.isFinite(corridor.lateralOffset) ||
      !Number.isFinite(corridor.roadHalfWidth)) {
    return null;
  }

  const lateralDistance = Math.min(
    Math.abs(corridor.lateralOffset),
    corridor.roadHalfWidth
  );
  const surfaceHeight = corridor.centerlineHeight -
    lateralDistance * FOREST_KINGDOM_ROAD_CROSS_SECTION.crossfall;
  return {
    routeId: corridor.routeId,
    zone: "road",
    roadHeight: surfaceHeight,
    baseTerrainHeight: baseTerrainHeight ?? null,
    surfaceHeight
  };
}
