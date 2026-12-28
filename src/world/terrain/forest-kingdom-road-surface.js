import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";
import {
  FOREST_KINGDOM_ROUTE,
  getAuthoredRouteLength,
  sampleAuthoredRouteAtDistance
} from "./region-routes.js";

export const FOREST_KINGDOM_ROAD_SURFACE = Object.freeze({
  sampleSpacing: 4,
  roadWidth: FOREST_KINGDOM_ROUTE.roadWidth,
  surfaceLift: 0.09,
  centerCrown: 0.025,
  textureTileMeters: 3.2
});

function sampleCenterline(distance) {
  return sampleAuthoredRouteAtDistance(distance, FOREST_KINGDOM_ROUTE);
}

/**
 * Builds a terrain-conforming, renderer-neutral road ribbon from Ranger's
 * Clearing to the Old Village. It samples the same fixed-world terrain used
 * by streamed terrain chunks. The unassigned transition gap is bridged by
 * the route's interpolated control elevation instead of producing NaNs.
 */
export function buildForestKingdomRoadSurfaceData({
  sampleSpacing = FOREST_KINGDOM_ROAD_SURFACE.sampleSpacing
} = {}) {
  if (!Number.isFinite(sampleSpacing) || sampleSpacing < 1 || sampleSpacing > 16) {
    throw new Error("Forest–Kingdom road spacing must be between 1m and 16m.");
  }

  const routeLength = getAuthoredRouteLength(FOREST_KINGDOM_ROUTE);
  if (!(routeLength > 0)) throw new Error("Forest–Kingdom road route is invalid.");

  const distances = [];
  for (let distance = 0; distance < routeLength; distance += sampleSpacing) {
    distances.push(distance);
  }
  if (distances.length === 0 || routeLength - distances[distances.length - 1] > 1e-6) {
    distances.push(routeLength);
  }

  const halfWidth = FOREST_KINGDOM_ROAD_SURFACE.roadWidth / 2;
  const positions = [];
  const uvs = [];
  const indices = [];
  const stations = [];

  for (let i = 0; i < distances.length; i++) {
    const distance = distances[i];
    const center = sampleCenterline(distance);
    const before = sampleCenterline(Math.max(0, distance - 0.5));
    const after = sampleCenterline(Math.min(routeLength, distance + 0.5));
    if (!center || !before || !after) {
      throw new Error("Forest–Kingdom road could not sample its authored centerline.");
    }

    let tangentX = after.x - before.x;
    let tangentZ = after.z - before.z;
    let tangentLength = Math.hypot(tangentX, tangentZ);
    if (!(tangentLength > 1e-8)) {
      tangentX = 1;
      tangentZ = 0;
      tangentLength = 1;
    }
    tangentX /= tangentLength;
    tangentZ /= tangentLength;
    const normalX = -tangentZ;
    const normalZ = tangentX;

    const centerTerrain = sampleFixedTerrainAt(center.x, center.z);
    const centerHeight = Number.isFinite(centerTerrain?.terrainHeight)
      ? centerTerrain.terrainHeight
      : center.height;
    const leftX = center.x + normalX * halfWidth;
    const leftZ = center.z + normalZ * halfWidth;
    const rightX = center.x - normalX * halfWidth;
    const rightZ = center.z - normalZ * halfWidth;
    const leftTerrain = sampleFixedTerrainAt(leftX, leftZ);
    const rightTerrain = sampleFixedTerrainAt(rightX, rightZ);
    const lift = FOREST_KINGDOM_ROAD_SURFACE.surfaceLift;
    const crown = FOREST_KINGDOM_ROAD_SURFACE.centerCrown;

    const leftHeight = (Number.isFinite(leftTerrain?.terrainHeight)
      ? leftTerrain.terrainHeight
      : centerHeight) + lift;
    const centerY = centerHeight + lift + crown;
    const rightHeight = (Number.isFinite(rightTerrain?.terrainHeight)
      ? rightTerrain.terrainHeight
      : centerHeight) + lift;

    const base = positions.length / 3;
    positions.push(
      leftX, leftHeight, leftZ,
      center.x, centerY, center.z,
      rightX, rightHeight, rightZ
    );
    // The live road uses the same 3.2 m mossy-soil texture scale as the
    // surrounding forest-floor material. Keep U and V in matching world units.
    const v = distance / FOREST_KINGDOM_ROAD_SURFACE.textureTileMeters;
    const centerU = halfWidth / FOREST_KINGDOM_ROAD_SURFACE.textureTileMeters;
    uvs.push(0, v, centerU, v, centerU * 2, v);
    stations.push(Object.freeze({
      distance,
      x: center.x,
      z: center.z,
      centerHeight: centerY,
      leftHeight,
      rightHeight,
      fallbackTerrain: !centerTerrain || !leftTerrain || !rightTerrain
    }));

    if (i > 0) {
      const previous = base - 3;
      // Two upward-facing quads: left half and right half of the crowned road.
      indices.push(
        previous, previous + 1, base,
        previous + 1, base + 1, base,
        previous + 1, previous + 2, base + 1,
        previous + 2, base + 2, base + 1
      );
    }
  }

  return Object.freeze({
    routeId: FOREST_KINGDOM_ROUTE.id,
    positions: Object.freeze(positions),
    uvs: Object.freeze(uvs),
    indices: Object.freeze(indices),
    stations: Object.freeze(stations),
    vertexCount: positions.length / 3,
    triangleCount: indices.length / 3,
    routeLength,
    sampleSpacing
  });
}

