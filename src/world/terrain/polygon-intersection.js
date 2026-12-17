import { triangulateSimplePolygon } from "./polygon-triangulation.js";

const EPSILON = 1e-8;

function cross(a, b, point) {
  return (b[0] - a[0]) * (point[1] - a[1]) -
    (b[1] - a[1]) * (point[0] - a[0]);
}

function signedArea(polygon) {
  let twiceArea = 0;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    twiceArea += a[0] * b[1] - b[0] * a[1];
  }
  return twiceArea / 2;
}

function lineIntersection(start, end, clipStart, clipEnd) {
  const startDistance = cross(clipStart, clipEnd, start);
  const endDistance = cross(clipStart, clipEnd, end);
  const denominator = startDistance - endDistance;
  if (Math.abs(denominator) <= EPSILON) return [...end];
  const t = startDistance / denominator;
  return [
    start[0] + (end[0] - start[0]) * t,
    start[1] + (end[1] - start[1]) * t
  ];
}

function deduplicateAdjacent(points) {
  const result = [];
  for (const point of points) {
    const previous = result[result.length - 1];
    if (!previous || Math.hypot(
      point[0] - previous[0],
      point[1] - previous[1]
    ) > EPSILON) {
      result.push(point);
    }
  }
  if (result.length > 1 && Math.hypot(
    result[0][0] - result[result.length - 1][0],
    result[0][1] - result[result.length - 1][1]
  ) <= EPSILON) {
    result.pop();
  }
  return result;
}

/**
 * Clips one convex polygon against another using Sutherland–Hodgman.
 * Both outlines must be finite, convex, and ordered consistently.
 * Returns an empty array when their intersection has no area.
 */
export function intersectConvexPolygons(subject, clip) {
  if (!Array.isArray(subject) || !Array.isArray(clip) ||
      subject.length < 3 || clip.length < 3) {
    throw new Error("Convex polygon intersection requires two polygon outlines.");
  }
  for (const polygon of [subject, clip]) {
    for (const point of polygon) {
      if (!Array.isArray(point) || !Number.isFinite(point[0]) ||
          !Number.isFinite(point[1])) {
        throw new Error("Polygon intersection coordinates must be finite.");
      }
    }
    if (Math.abs(signedArea(polygon)) <= EPSILON) {
      throw new Error("Polygon intersection outlines must have non-zero area.");
    }
  }

  const orientation = Math.sign(signedArea(clip));
  let output = subject.map(point => [point[0], point[1]]);

  for (let i = 0; i < clip.length && output.length; i++) {
    const clipStart = clip[i];
    const clipEnd = clip[(i + 1) % clip.length];
    const input = output;
    output = [];
    let start = input[input.length - 1];
    let startInside = cross(clipStart, clipEnd, start) * orientation >= -EPSILON;

    for (const end of input) {
      const endInside = cross(clipStart, clipEnd, end) * orientation >= -EPSILON;
      if (endInside) {
        if (!startInside) {
          output.push(lineIntersection(start, end, clipStart, clipEnd));
        }
        output.push(end);
      } else if (startInside) {
        output.push(lineIntersection(start, end, clipStart, clipEnd));
      }
      start = end;
      startInside = endInside;
    }
    output = deduplicateAdjacent(output);
  }

  if (output.length < 3 || Math.abs(signedArea(output)) <= EPSILON) {
    return Object.freeze([]);
  }
  return Object.freeze(output.map(point => Object.freeze(point)));
}

/**
 * Decomposes the intersection of two simple polygons into convex pieces.
 *
 * Each source polygon is ear-clipped first; every triangle pair is then
 * intersected. Triangle interiors do not overlap within either triangulation,
 * so the returned pieces have disjoint interiors (shared edges are possible).
 * This is an audit/geometry primitive, not a complete polygon-difference mesh.
 */
export function intersectSimplePolygons(first, second) {
  const firstMesh = triangulateSimplePolygon(first);
  const secondMesh = triangulateSimplePolygon(second);
  const pieces = [];
  let area = 0;

  for (let i = 0; i < firstMesh.indices.length; i += 3) {
    const a = [
      first[firstMesh.indices[i]],
      first[firstMesh.indices[i + 1]],
      first[firstMesh.indices[i + 2]]
    ];
    for (let j = 0; j < secondMesh.indices.length; j += 3) {
      const b = [
        second[secondMesh.indices[j]],
        second[secondMesh.indices[j + 1]],
        second[secondMesh.indices[j + 2]]
      ];
      const piece = intersectConvexPolygons(a, b);
      if (piece.length) {
        const pieceArea = Math.abs(signedArea(piece));
        if (pieceArea > EPSILON) {
          pieces.push(piece);
          area += pieceArea;
        }
      }
    }
  }

  return Object.freeze({
    area,
    pieces: Object.freeze(pieces)
  });
}


function clipToHalfPlane(polygon, lineStart, lineEnd, orientation, keepInside) {
  if (!polygon.length) return [];
  const result = [];
  let start = polygon[polygon.length - 1];
  let startSide = cross(lineStart, lineEnd, start) * orientation;
  let startKept = keepInside
    ? startSide >= -EPSILON
    : startSide <= EPSILON;

  for (const end of polygon) {
    const endSide = cross(lineStart, lineEnd, end) * orientation;
    const endKept = keepInside
      ? endSide >= -EPSILON
      : endSide <= EPSILON;

    if (endKept) {
      if (!startKept) {
        result.push(lineIntersection(start, end, lineStart, lineEnd));
      }
      result.push([...end]);
    } else if (startKept) {
      result.push(lineIntersection(start, end, lineStart, lineEnd));
    }
    start = end;
    startSide = endSide;
    startKept = endKept;
  }

  return deduplicateAdjacent(result);
}

function freezePositiveAreaPieces(pieces) {
  return Object.freeze(pieces
    .filter(piece => piece.length >= 3 && Math.abs(signedArea(piece)) > EPSILON)
    .map(piece => Object.freeze(piece.map(point => Object.freeze([...point])))));
}

/**
 * Returns the convex pieces of subject that lie outside a convex clip polygon.
 * The pieces have disjoint interiors and may share boundary edges.
 */
export function subtractConvexPolygon(subject, clip) {
  if (!Array.isArray(subject) || !Array.isArray(clip) ||
      subject.length < 3 || clip.length < 3) {
    throw new Error("Convex polygon subtraction requires two polygon outlines.");
  }
  for (const polygon of [subject, clip]) {
    for (const point of polygon) {
      if (!Array.isArray(point) || !Number.isFinite(point[0]) ||
          !Number.isFinite(point[1])) {
        throw new Error("Polygon subtraction coordinates must be finite.");
      }
    }
    if (Math.abs(signedArea(polygon)) <= EPSILON) {
      throw new Error("Polygon subtraction outlines must have non-zero area.");
    }
  }

  const orientation = Math.sign(signedArea(clip));
  let remaining = subject.map(point => [point[0], point[1]]);
  const outsidePieces = [];

  for (let i = 0; i < clip.length && remaining.length; i++) {
    const a = clip[i];
    const b = clip[(i + 1) % clip.length];
    const outside = clipToHalfPlane(remaining, a, b, orientation, false);
    if (outside.length >= 3 && Math.abs(signedArea(outside)) > EPSILON) {
      outsidePieces.push(outside);
    }
    remaining = clipToHalfPlane(remaining, a, b, orientation, true);
  }

  return freezePositiveAreaPieces(outsidePieces);
}

/**
 * Decomposes A minus B into convex, non-overlapping pieces.
 *
 * Both simple polygons are triangulated. Each triangle from B is subtracted
 * from the current convex pieces of A in sequence. This computes polygon
 * difference without raster sampling; output complexity is guarded so this
 * helper cannot generate an unbounded number of fragments.
 */
export function subtractSimplePolygons(first, second, {
  maxPieces = 50000
} = {}) {
  if (!Number.isInteger(maxPieces) || maxPieces < 1) {
    throw new Error("Polygon subtraction maxPieces must be a positive integer.");
  }
  const firstMesh = triangulateSimplePolygon(first);
  const secondMesh = triangulateSimplePolygon(second);
  let pieces = [];

  for (let i = 0; i < firstMesh.indices.length; i += 3) {
    pieces.push([
      first[firstMesh.indices[i]],
      first[firstMesh.indices[i + 1]],
      first[firstMesh.indices[i + 2]]
    ]);
  }

  for (let j = 0; j < secondMesh.indices.length; j += 3) {
    const clip = [
      second[secondMesh.indices[j]],
      second[secondMesh.indices[j + 1]],
      second[secondMesh.indices[j + 2]]
    ];
    const nextPieces = [];
    for (const piece of pieces) {
      nextPieces.push(...subtractConvexPolygon(piece, clip));
      if (nextPieces.length > maxPieces) {
        throw new Error("Polygon subtraction exceeded its configured piece limit.");
      }
    }
    pieces = nextPieces;
    if (!pieces.length) break;
  }

  const frozenPieces = freezePositiveAreaPieces(pieces);
  const area = frozenPieces.reduce(
    (sum, piece) => sum + Math.abs(signedArea(piece)),
    0
  );
  return Object.freeze({ area, pieces: frozenPieces });
}
