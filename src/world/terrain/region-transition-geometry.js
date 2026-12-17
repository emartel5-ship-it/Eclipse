import { FOREST_SANCTUARY_TRANSITION } from "./region-transitions.js";

const EPSILON = 1e-7;

function freezePolygon(polygon) {
  return Object.freeze(polygon.map(point => Object.freeze([...point])));
}

function signedDistance(point, midpoint, axis) {
  return (point[0] - midpoint[0]) * axis[0] +
    (point[1] - midpoint[1]) * axis[1];
}

function clipAtMidpoint(polygon, midpoint, axis, keepBefore) {
  const output = [];
  let start = polygon[polygon.length - 1];
  let startDistance = signedDistance(start, midpoint, axis);
  let startInside = keepBefore
    ? startDistance <= EPSILON
    : startDistance >= -EPSILON;

  for (const end of polygon) {
    const endDistance = signedDistance(end, midpoint, axis);
    const endInside = keepBefore
      ? endDistance <= EPSILON
      : endDistance >= -EPSILON;

    if (endInside) {
      if (!startInside) {
        const t = startDistance / (startDistance - endDistance);
        output.push([
          start[0] + (end[0] - start[0]) * t,
          start[1] + (end[1] - start[1]) * t
        ]);
      }
      output.push([...end]);
    } else if (startInside) {
      const t = startDistance / (startDistance - endDistance);
      output.push([
        start[0] + (end[0] - start[0]) * t,
        start[1] + (end[1] - start[1]) * t
      ]);
    }

    start = end;
    startDistance = endDistance;
    startInside = endInside;
  }

  const deduplicated = [];
  for (const point of output) {
    const previous = deduplicated[deduplicated.length - 1];
    if (!previous || Math.hypot(
      point[0] - previous[0],
      point[1] - previous[1]
    ) > EPSILON) deduplicated.push(point);
  }
  if (deduplicated.length > 1 && Math.hypot(
    deduplicated[0][0] - deduplicated[deduplicated.length - 1][0],
    deduplicated[0][1] - deduplicated[deduplicated.length - 1][1]
  ) <= EPSILON) deduplicated.pop();
  return deduplicated;
}

function makeCapsule(start, end, radius, segmentsPerCap, normalAngle) {
  const points = [];
  const step = Math.PI / segmentsPerCap;
  const endCenter = end;
  const startCenter = start;

  for (let i = 0; i <= segmentsPerCap; i++) {
    const angle = normalAngle - i * step;
    points.push([
      endCenter[0] + Math.cos(angle) * radius,
      endCenter[1] + Math.sin(angle) * radius
    ]);
  }
  for (let i = 0; i <= segmentsPerCap; i++) {
    const angle = normalAngle - Math.PI - i * step;
    points.push([
      startCenter[0] + Math.cos(angle) * radius,
      startCenter[1] + Math.sin(angle) * radius
    ]);
  }
  return points;
}

/**
 * Builds conservative polygon bounds for a straight authored transition.
 *
 * The inner polygon is inscribed in the exact round-ended corridor; the outer
 * polygon is circumscribed. The narrow band between them remains unresolved
 * until a curved-boundary representation is used. This avoids silently
 * claiming polygon edges exactly match the circular distance test.
 */
export function buildTransitionCorridorBounds(
  transition = FOREST_SANCTUARY_TRANSITION,
  { segmentsPerCap = 32 } = {}
) {
  if (!transition || !Array.isArray(transition.centerline) ||
      transition.centerline.length < 2 ||
      !Number.isFinite(transition.halfWidth) || transition.halfWidth <= 0) {
    throw new Error("Transition geometry requires a valid corridor definition.");
  }
  if (!Number.isInteger(segmentsPerCap) || segmentsPerCap < 4 || segmentsPerCap > 128) {
    throw new Error("segmentsPerCap must be an integer from 4 through 128.");
  }

  const points = transition.centerline;
  for (const point of points) {
    if (!Array.isArray(point) || point.length < 2 ||
        !Number.isFinite(point[0]) || !Number.isFinite(point[1])) {
      throw new Error("Transition centreline coordinates must be finite X/Z pairs.");
    }
  }
  const start = points[0];
  const end = points[points.length - 1];

  const dx = end[0] - start[0];
  const dz = end[1] - start[1];
  const length = Math.hypot(dx, dz);
  if (length <= EPSILON) {
    throw new Error("Transition centreline must have positive length.");
  }

  const axis = [dx / length, dz / length];
  let previousOffset = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const offset = signedDistance(points[i], start, axis);
    const lateral = (points[i][0] - start[0]) * -axis[1] +
      (points[i][1] - start[1]) * axis[0];
    if (Math.abs(lateral) > EPSILON ||
        offset <= previousOffset + EPSILON || offset > length + EPSILON) {
      throw new Error("Polygon corridor bounds currently require a straight, forward centreline.");
    }
    previousOffset = offset;
  }

  const midpoint = [
    start[0] + axis[0] * length / 2,
    start[1] + axis[1] * length / 2
  ];
  const normalAngle = Math.atan2(axis[0], -axis[1]);
  const halfStep = Math.PI / (2 * segmentsPerCap);
  const innerRadius = transition.halfWidth * Math.cos(halfStep);
  const outerRadius = transition.halfWidth / Math.cos(halfStep);

  const inner = makeCapsule(start, end, innerRadius, segmentsPerCap, normalAngle);
  const outer = makeCapsule(start, end, outerRadius, segmentsPerCap, normalAngle);
  const forestHalf = clipAtMidpoint(inner, midpoint, axis, true);
  const sanctuaryHalf = clipAtMidpoint(inner, midpoint, axis, false);

  return Object.freeze({
    axis: Object.freeze(axis),
    midpoint: Object.freeze(midpoint),
    centerlineLength: length,
    segmentsPerCap,
    innerRadius,
    outerRadius,
    innerCorridor: freezePolygon(inner),
    outerCorridor: freezePolygon(outer),
    forestHalf: freezePolygon(forestHalf),
    sanctuaryHalf: freezePolygon(sanctuaryHalf),
    unresolvedBoundaryBand: true
  });
}
