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
  centerCrown: 0.025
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
    const v = distance / 8;
    uvs.push(0, v, halfWidth, v, halfWidth * 2, v);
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


/**
 * Builds the two broad earth shoulders beside the road. Their inner edge
 * tucks slightly beneath the road mesh; their outer edge settles back onto
 * the sampled landscape over the full 12 m shoulder on each side.
 */
export function buildForestKingdomRoadShoulderData({
  sampleSpacing = FOREST_KINGDOM_ROAD_SURFACE.sampleSpacing
} = {}) {
  if (!Number.isFinite(sampleSpacing) || sampleSpacing < 1 || sampleSpacing > 16) {
    throw new Error("Forest–Kingdom shoulder spacing must be between 1m and 16m.");
  }

  const routeLength = getAuthoredRouteLength(FOREST_KINGDOM_ROUTE);
  const halfRoad = FOREST_KINGDOM_ROAD_SURFACE.roadWidth / 2;
  const outerRadius = halfRoad + FOREST_KINGDOM_ROUTE.shoulderWidth / 2;
  const offsets = [halfRoad, (halfRoad + outerRadius) / 2, outerRadius];
  const positions = [];
  const uvs = [];
  const indices = [];
  const stations = [];
  const count = Math.ceil(routeLength / sampleSpacing);
  const distances = Array.from({ length: count + 1 }, (_, i) =>
    Math.min(routeLength, i * sampleSpacing)
  );

  for (let i = 0; i < distances.length; i++) {
    const distance = distances[i];
    const center = sampleCenterline(distance);
    const before = sampleCenterline(Math.max(0, distance - 0.5));
    const after = sampleCenterline(Math.min(routeLength, distance + 0.5));
    if (!center || !before || !after) {
      throw new Error("Forest–Kingdom shoulder could not sample its route.");
    }

    let tangentX = after.x - before.x;
    let tangentZ = after.z - before.z;
    const tangentLength = Math.hypot(tangentX, tangentZ) || 1;
    tangentX /= tangentLength;
    tangentZ /= tangentLength;
    const normalX = -tangentZ;
    const normalZ = tangentX;
    const roadCenter = sampleFixedTerrainAt(center.x, center.z);
    const centerHeight = Number.isFinite(roadCenter?.terrainHeight)
      ? roadCenter.terrainHeight
      : center.height;
    const roadLeft = sampleFixedTerrainAt(
      center.x + normalX * halfRoad,
      center.z + normalZ * halfRoad
    );
    const roadRight = sampleFixedTerrainAt(
      center.x - normalX * halfRoad,
      center.z - normalZ * halfRoad
    );
    const leftEdgeHeight = (Number.isFinite(roadLeft?.terrainHeight)
      ? roadLeft.terrainHeight
      : centerHeight) + FOREST_KINGDOM_ROAD_SURFACE.surfaceLift - 0.02;
    const rightEdgeHeight = (Number.isFinite(roadRight?.terrainHeight)
      ? roadRight.terrainHeight
      : centerHeight) + FOREST_KINGDOM_ROAD_SURFACE.surfaceLift - 0.02;
    const rowStart = positions.length / 3;
    const stationSides = [];

    for (const side of [1, -1]) {
      const edgeHeight = side === 1 ? leftEdgeHeight : rightEdgeHeight;
      const sideStations = [];
      for (let j = 0; j < offsets.length; j++) {
        const offset = offsets[j];
        const x = center.x + normalX * offset * side;
        const z = center.z + normalZ * offset * side;
        const terrain = sampleFixedTerrainAt(x, z);
        const terrainHeight = Number.isFinite(terrain?.terrainHeight)
          ? terrain.terrainHeight
          : centerHeight;
        const blend = j / (offsets.length - 1);
        const height = edgeHeight * (1 - blend) +
          (terrainHeight + 0.035) * blend;
        positions.push(x, height, z);
        uvs.push(offset / 6, distance / 8);
        sideStations.push(Object.freeze({
          x, z, height, terrainAvailable: Boolean(terrain)
        }));
      }
      stationSides.push(Object.freeze(sideStations));
    }

    stations.push(Object.freeze({
      distance,
      left: stationSides[0],
      right: stationSides[1],
      fallbackTerrain: stationSides.some(side =>
        side.some(point => !point.terrainAvailable)
      )
    }));

    if (i > 0) {
      const previous = rowStart - 6;
      const current = rowStart;
      for (let side = 0; side < 2; side++) {
        const sideOffset = side * 3;
        for (let j = 0; j < 2; j++) {
          const a = previous + sideOffset + j;
          const b = current + sideOffset + j;
          const c = previous + sideOffset + j + 1;
          const d = current + sideOffset + j + 1;
          indices.push(a, b, c, c, b, d);
        }
      }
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
    outerRadius,
    sampleSpacing
  });
}
