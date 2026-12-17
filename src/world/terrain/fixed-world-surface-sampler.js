import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";
import { getAuthoredRouteCorridorAt } from "./region-routes.js";
import { sampleForestKingdomRoadCrossSection } from "./region-route-cross-section.js";

/**
 * Shared fixed-world surface query for future mesh vertices and player
 * ground sampling. Road overlays take precedence over base terrain.
 *
 * A road can cross an unassigned polygon gap because its elevation is
 * explicitly authored. A shoulder still requires a valid base-terrain
 * sample; when that source is absent, surfaceHeight remains null.
 *
 * This is query/design infrastructure only. It is not connected to the
 * prototype runtime and does not create or render geometry.
 */
export function sampleFixedWorldSurfaceAt(worldX, worldZ) {
  if (!Number.isFinite(worldX) || !Number.isFinite(worldZ)) return null;

  const baseTerrain = sampleFixedTerrainAt(worldX, worldZ);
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
      heightSource: road.zone === "road"
        ? "authored-road-profile"
        : road.surfaceHeight === null
          ? "unresolved-missing-base-terrain"
          : "road-shoulder-blend",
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
