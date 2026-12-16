import { WORLD_SIZE } from "./world-layout.js";

/**
 * Authored outer-ocean design boundary.
 *
 * This is planning/query data only: it does not create water, extend terrain,
 * or change the current playable prototype. Coast scenery will be built as a
 * separate render layer after the land mesh and shoreline heights are ready.
 */
export const WORLD_OCEAN_BOUNDARY = Object.freeze({
  seaLevel: -8,
  horizonDistance: 900,
  fogStartDistance: 420,
  fogEndDistance: 1500,
  shorelineBandWidth: 90,
  deepWaterDistance: 260,
  edges: Object.freeze([
    Object.freeze({ id: "north", axis: "z", coordinate: WORLD_SIZE.minZ, outwardSign: -1, style: "highland-cliffs" }),
    Object.freeze({ id: "east", axis: "x", coordinate: WORLD_SIZE.maxX, outwardSign: 1, style: "kingdom-rocky-shore" }),
    Object.freeze({ id: "south", axis: "z", coordinate: WORLD_SIZE.maxZ, outwardSign: 1, style: "forest-wild-coast" }),
    Object.freeze({ id: "west", axis: "x", coordinate: WORLD_SIZE.minX, outwardSign: -1, style: "sanctuary-mist-coast" })
  ])
});

/**
 * Finds the nearest authored outer-world edge for a world-space point.
 * This does not determine land ownership or generate a shoreline height.
 */
export function sampleOceanBoundaryAt(worldX, worldZ) {
  if (!Number.isFinite(worldX) || !Number.isFinite(worldZ)) return null;
  const { minX, maxX, minZ, maxZ } = WORLD_SIZE;
  if (worldX < minX || worldX > maxX || worldZ < minZ || worldZ > maxZ) {
    return null;
  }

  const candidates = [
    { edge: WORLD_OCEAN_BOUNDARY.edges[0], distance: worldZ - minZ, along: worldX },
    { edge: WORLD_OCEAN_BOUNDARY.edges[1], distance: maxX - worldX, along: worldZ },
    { edge: WORLD_OCEAN_BOUNDARY.edges[2], distance: maxZ - worldZ, along: worldX },
    { edge: WORLD_OCEAN_BOUNDARY.edges[3], distance: worldX - minX, along: worldZ }
  ];
  candidates.sort((a, b) => a.distance - b.distance);
  const nearest = candidates[0];
  return Object.freeze({
    edgeId: nearest.edge.id,
    coastalStyle: nearest.edge.style,
    distanceToBoundary: nearest.distance,
    alongEdge: nearest.along,
    shorelineBand: nearest.distance <= WORLD_OCEAN_BOUNDARY.shorelineBandWidth,
    deepWaterBeyond: WORLD_OCEAN_BOUNDARY.deepWaterDistance
  });
}
