import { sampleCompleteWorldTerrainAt } from "./fixed-terrain-sampler.js";
import { getAuthoredRouteCorridorAt } from "./region-routes.js";
import { sampleForestKingdomRoadCrossSection } from "./region-route-cross-section.js";

/**
 * Shared fixed-world surface query for future mesh vertices and player
 * ground sampling. The narrow road ribbon overlays base terrain; all ground
 * outside that ribbon remains the untouched authored landscape.
 *
 * This is query/design infrastructure only. It is not connected to the
 * prototype runtime and does not create or render geometry.
 */
export function sampleFixedWorldSurfaceAt(worldX, worldZ) {
  if (!Number.isFinite(worldX) || !Number.isFinite(worldZ)) return null;

  const baseTerrain = sampleCompleteWorldTerrainAt(worldX, worldZ);
  const corridor = getAuthoredRouteCorridorAt(worldX, worldZ);

  if (corridor && corridor.zone !== "outside") {
    const road = sampleForestKingdomRoadCrossSection(
      worldX,
      worldZ,
      baseTerrain?.terrainHeight ?? null,
      corridor
    );
    if (!road) return null;

    return Object.freeze({
      worldX,
      worldZ,
      surfaceType: road.zone,
      surfaceHeight: road.surfaceHeight,
      regionId: baseTerrain?.regionId ?? null,
      baseTerrainHeight: baseTerrain?.terrainHeight ?? null,
      heightSource: "authored-road-profile",
      routeId: road.routeId
    });
  }

  if (!baseTerrain) return null;
  return Object.freeze({
    worldX,
    worldZ,
    surfaceType: "terrain",
    surfaceHeight: baseTerrain.terrainHeight,
    regionId: baseTerrain.regionId,
    baseTerrainHeight: baseTerrain.terrainHeight,
    heightSource: baseTerrain.heightSource,
    routeId: null
  });
}

/** Numeric interface for callers that only need a grounded surface height. */
export function sampleFixedWorldSurfaceHeight(worldX, worldZ) {
  return sampleFixedWorldSurfaceAt(worldX, worldZ)?.surfaceHeight ?? null;
}
