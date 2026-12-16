import { WORLD_REGIONS } from "./world-layout.js";
import {
  intersectSimplePolygons,
  subtractSimplePolygons
} from "./polygon-intersection.js";

const DEFAULT_MAX_PIECES_PER_REGION = 50000;
const DEFAULT_AREA_EPSILON = 1e-5;

function polygonArea(outline) {
  let twiceArea = 0;
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];
    twiceArea += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(twiceArea / 2);
}

function freezePieces(pieces) {
  return Object.freeze(pieces.map(piece =>
    Object.freeze(piece.map(point => Object.freeze([...point])))
  ));
}

/**
 * Builds exact exclusive polygon pieces for authored surface regions.
 *
 * Positive-area overlaps are deliberately withheld as unresolved overlap
 * pieces instead of guessing an owner. This is important for the authored
 * Forest/Sanctuary transition: its current nearest-centreline rule must be
 * converted into geometry before those pieces can safely be emitted.
 *
 * The result is geometry data only. It does not create meshes or alter runtime.
 */
export function buildExclusiveRegionGeometry(regions = WORLD_REGIONS, {
  maxPiecesPerRegion = DEFAULT_MAX_PIECES_PER_REGION,
  areaEpsilon = DEFAULT_AREA_EPSILON
} = {}) {
  if (!Array.isArray(regions)) {
    throw new Error("Region geometry requires an array of authored regions.");
  }
  if (!Number.isInteger(maxPiecesPerRegion) || maxPiecesPerRegion < 1) {
    throw new Error("maxPiecesPerRegion must be a positive integer.");
  }
  if (!Number.isFinite(areaEpsilon) || areaEpsilon < 0) {
    throw new Error("areaEpsilon must be a finite non-negative number.");
  }

  const surfaces = regions.filter(region =>
    !region.underground && Array.isArray(region.outline) &&
    region.outline.length >= 3
  );
  const overlapPairs = [];

  for (let i = 0; i < surfaces.length; i++) {
    for (let j = i + 1; j < surfaces.length; j++) {
      const first = surfaces[i];
      const second = surfaces[j];
      const intersection = intersectSimplePolygons(first.outline, second.outline);
      if (intersection.area > areaEpsilon) {
        overlapPairs.push({
          regionIds: Object.freeze([first.id, second.id]),
          area: intersection.area,
          pieces: intersection.pieces
        });
      }
    }
  }

  // The current ownership data has one overlap pair. Refuse ambiguous triple
  // overlaps until a dedicated multi-region arrangement is implemented.
  for (const overlap of overlapPairs) {
    for (const third of surfaces) {
      if (overlap.regionIds.includes(third.id)) continue;
      const thirdArea = overlap.pieces.reduce((sum, piece) =>
        sum + intersectSimplePolygons(piece, third.outline).area, 0);
      if (thirdArea > areaEpsilon) {
        throw new Error("Triple surface-region overlaps require an explicit arrangement.");
      }
    }
  }

  const exclusiveRegions = surfaces.map(region => {
    let pieces = [region.outline.map(point => [point[0], point[1]])];

    for (const other of surfaces) {
      if (other.id === region.id || pieces.length === 0) continue;
      const next = [];
      for (const piece of pieces) {
        next.push(...subtractSimplePolygons(piece, other.outline, {
          maxPieces: maxPiecesPerRegion
        }).pieces);
        if (next.length > maxPiecesPerRegion) {
          throw new Error(`Exclusive geometry for ${region.id} exceeded its piece limit.`);
        }
      }
      pieces = next;
    }

    return Object.freeze({
      regionId: region.id,
      area: pieces.reduce((sum, piece) => sum + polygonArea(piece), 0),
      pieces: freezePieces(pieces)
    });
  });

  const sourceArea = surfaces.reduce((sum, region) =>
    sum + polygonArea(region.outline), 0);
  const exclusiveArea = exclusiveRegions.reduce((sum, region) =>
    sum + region.area, 0);
  const unresolvedOverlapArea = overlapPairs.reduce((sum, pair) =>
    sum + pair.area, 0);

  return Object.freeze({
    exclusiveRegions: Object.freeze(exclusiveRegions),
    unresolvedOverlapPairs: Object.freeze(overlapPairs.map(pair =>
      Object.freeze({
        regionIds: pair.regionIds,
        area: pair.area,
        pieces: freezePieces(pair.pieces)
      })
    )),
    sourceAreaSum: sourceArea,
    exclusiveArea,
    unresolvedOverlapArea,
    unionArea: exclusiveArea + unresolvedOverlapArea
  });
}
