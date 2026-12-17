/**
 * Deterministically triangulates a simple X/Z polygon with ear clipping.
 *
 * Returns indices into the original outline array. The input must describe
 * one finite, non-self-intersecting polygon without repeated adjacent points.
 * This utility does not clip region overlaps or resolve terrain ownership.
 */

const EPSILON = 1e-9;

function cross(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) -
    (b[1] - a[1]) * (c[0] - a[0]);
}

function samePoint(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]) <= EPSILON;
}

function pointOnSegment(point, a, b) {
  return Math.abs(cross(a, b, point)) <= EPSILON &&
    point[0] >= Math.min(a[0], b[0]) - EPSILON &&
    point[0] <= Math.max(a[0], b[0]) + EPSILON &&
    point[1] >= Math.min(a[1], b[1]) - EPSILON &&
    point[1] <= Math.max(a[1], b[1]) + EPSILON;
}

function segmentsIntersect(a, b, c, d) {
  const abC = cross(a, b, c);
  const abD = cross(a, b, d);
  const cdA = cross(c, d, a);
  const cdB = cross(c, d, b);

  if (((abC > EPSILON && abD < -EPSILON) ||
       (abC < -EPSILON && abD > EPSILON)) &&
      ((cdA > EPSILON && cdB < -EPSILON) ||
       (cdA < -EPSILON && cdB > EPSILON))) {
    return true;
  }

  return (Math.abs(abC) <= EPSILON && pointOnSegment(c, a, b)) ||
    (Math.abs(abD) <= EPSILON && pointOnSegment(d, a, b)) ||
    (Math.abs(cdA) <= EPSILON && pointOnSegment(a, c, d)) ||
    (Math.abs(cdB) <= EPSILON && pointOnSegment(b, c, d));
}

function signedArea(outline) {
  let areaTwice = 0;
  for (let i = 0; i < outline.length; i++) {
    const current = outline[i];
    const next = outline[(i + 1) % outline.length];
    areaTwice += current[0] * next[1] - next[0] * current[1];
  }
  return areaTwice / 2;
}

function validateSimplePolygon(outline) {
  if (!Array.isArray(outline) || outline.length < 3) {
    throw new Error("Polygon triangulation requires at least three vertices.");
  }

  for (const point of outline) {
    if (!Array.isArray(point) || point.length < 2 ||
        !Number.isFinite(point[0]) || !Number.isFinite(point[1])) {
      throw new Error("Polygon vertices must contain finite X/Z coordinates.");
    }
  }

  const count = outline.length;
  for (let i = 0; i < count; i++) {
    if (samePoint(outline[i], outline[(i + 1) % count])) {
      throw new Error("Polygon cannot contain repeated adjacent vertices.");
    }
  }

  const area = signedArea(outline);
  if (!Number.isFinite(area) || Math.abs(area) <= EPSILON) {
    throw new Error("Polygon area must be non-zero.");
  }

  for (let i = 0; i < count; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % count];
    for (let j = i + 1; j < count; j++) {
      const adjacent = j === i || j === i + 1 ||
        (i === 0 && j === count - 1);
      if (adjacent) continue;
      const c = outline[j];
      const d = outline[(j + 1) % count];
      if (segmentsIntersect(a, b, c, d)) {
        throw new Error("Polygon outline must not self-intersect.");
      }
    }
  }

  return area;
}

function pointInTriangle(point, a, b, c, orientation) {
  const ab = cross(a, b, point) * orientation;
  const bc = cross(b, c, point) * orientation;
  const ca = cross(c, a, point) * orientation;
  return ab >= -EPSILON && bc >= -EPSILON && ca >= -EPSILON;
}

/**
 * @param {Array<[number, number]>} outline Polygon vertices in X/Z order.
 * @returns {{ indices: readonly number[], signedArea: number }}
 */
export function triangulateSimplePolygon(outline) {
  const area = validateSimplePolygon(outline);
  const orientation = Math.sign(area);
  const remaining = outline.map((_, index) => index);
  const indices = [];
  let guard = remaining.length * remaining.length;

  while (remaining.length > 3 && guard-- > 0) {
    let earFound = false;

    for (let i = 0; i < remaining.length; i++) {
      const previous = remaining[(i - 1 + remaining.length) % remaining.length];
      const current = remaining[i];
      const next = remaining[(i + 1) % remaining.length];
      const a = outline[previous];
      const b = outline[current];
      const c = outline[next];

      if (cross(a, b, c) * orientation <= EPSILON) continue;

      let containsVertex = false;
      for (const candidate of remaining) {
        if (candidate === previous || candidate === current || candidate === next) continue;
        if (pointInTriangle(outline[candidate], a, b, c, orientation)) {
          containsVertex = true;
          break;
        }
      }
      if (containsVertex) continue;

      indices.push(previous, current, next);
      remaining.splice(i, 1);
      earFound = true;
      break;
    }

    if (!earFound) {
      throw new Error("Polygon could not be triangulated without degeneracy.");
    }
  }

  if (remaining.length !== 3) {
    throw new Error("Polygon triangulation did not converge.");
  }

  indices.push(remaining[0], remaining[1], remaining[2]);
  return Object.freeze({
    indices: Object.freeze(indices),
    signedArea: area
  });
}
