import { triangulateSimplePolygon } from "./polygon-triangulation.js";
import { intersectConvexPolygons } from "./polygon-intersection.js";

const EPSILON = 1e-7;

function polygonArea(polygon) {
  let twiceArea = 0;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    twiceArea += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(twiceArea) / 2;
}

function makeChunkRectangle(bounds) {
  return [
    [bounds.minX, bounds.minZ],
    [bounds.maxX, bounds.minZ],
    [bounds.maxX, bounds.maxZ],
    [bounds.minX, bounds.maxZ]
  ];
}

/**
 * Clips a simple authored region outline to one rectangular world chunk.
 *
 * Concave region outlines are ear-triangulated first; each triangle is then
 * intersected with the convex chunk rectangle. The resulting convex pieces
 * have disjoint interiors, so their areas can be summed without overlap.
 * This is exact polygon topology, not a coarse grid mask.
 */
export function buildWorldTerrainChunkClipData(chunk) {
  if (!chunk || typeof chunk.regionId !== "string" ||
      !Array.isArray(chunk.clipPolygon) || chunk.clipPolygon.length < 3 ||
      !chunk.bounds ||
      ![chunk.bounds.minX, chunk.bounds.maxX, chunk.bounds.minZ, chunk.bounds.maxZ]
        .every(Number.isFinite) ||
      chunk.bounds.maxX <= chunk.bounds.minX ||
      chunk.bounds.maxZ <= chunk.bounds.minZ) {
    throw new Error("World terrain chunk clipping requires a valid chunk and region outline.");
  }

  const outline = chunk.clipPolygon;
  const triangulation = triangulateSimplePolygon(outline);
  const rectangle = makeChunkRectangle(chunk.bounds);
  const pieces = [];
  let area = 0;

  for (let i = 0; i < triangulation.indices.length; i += 3) {
    const triangle = [
      outline[triangulation.indices[i]],
      outline[triangulation.indices[i + 1]],
      outline[triangulation.indices[i + 2]]
    ];
    const clipped = intersectConvexPolygons(triangle, rectangle);
    if (clipped.length < 3) continue;
    const clippedArea = polygonArea(clipped);
    if (clippedArea <= EPSILON) continue;
    pieces.push(clipped);
    area += clippedArea;
  }

  const frozenPieces = Object.freeze(pieces.map(piece =>
    Object.freeze(piece.map(point => Object.freeze([...point])))
  ));

  return Object.freeze({
    chunkId: chunk.id,
    regionId: chunk.regionId,
    bounds: chunk.bounds,
    pieces: frozenPieces,
    pieceCount: frozenPieces.length,
    area,
    vertexCount: frozenPieces.reduce((sum, piece) => sum + piece.length, 0),
    isEmpty: frozenPieces.length === 0
  });
}

/** Clips every planned chunk, retaining the plan's deterministic order. */
export function buildWorldTerrainChunkClipPlan(chunkPlan) {
  if (!chunkPlan || !Array.isArray(chunkPlan.chunks)) {
    throw new Error("World terrain chunk clip plan requires a chunk plan.");
  }
  const clips = chunkPlan.chunks.map(buildWorldTerrainChunkClipData);
  const areaByRegion = {};
  for (const clip of clips) {
    areaByRegion[clip.regionId] = (areaByRegion[clip.regionId] || 0) + clip.area;
  }
  return Object.freeze({
    chunkCount: clips.length,
    nonEmptyChunkCount: clips.filter(clip => !clip.isEmpty).length,
    pieceCount: clips.reduce((sum, clip) => sum + clip.pieceCount, 0),
    vertexCount: clips.reduce((sum, clip) => sum + clip.vertexCount, 0),
    areaByRegion: Object.freeze(areaByRegion),
    clips: Object.freeze(clips)
  });
}
