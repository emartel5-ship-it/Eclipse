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
