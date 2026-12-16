import test from "node:test";
import assert from "node:assert/strict";
import {
  buildTransitionCorridorBounds
} from "./region-transition-geometry.js";
import { FOREST_SANCTUARY_TRANSITION, getForestSanctuaryTransitionAt } from "./region-transitions.js";

function pointInPolygon(point, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    const cross = (b[0] - a[0]) * (point[1] - a[1]) -
      (b[1] - a[1]) * (point[0] - a[0]);
    const within = point[0] >= Math.min(a[0], b[0]) - 1e-6 &&
      point[0] <= Math.max(a[0], b[0]) + 1e-6 &&
      point[1] >= Math.min(a[1], b[1]) - 1e-6 &&
      point[1] <= Math.max(a[1], b[1]) + 1e-6;
    if (Math.abs(cross) <= 1e-6 && within) return true;
    if ((a[1] > point[1]) !== (b[1] > point[1]) &&
        point[0] < (b[0] - a[0]) * (point[1] - a[1]) /
          (b[1] - a[1]) + a[0]) {
      inside = !inside;
    }
  }
  return inside;
}

function distanceToSegment(point, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const lengthSquared = dx * dx + dz * dz;
  const t = Math.max(0, Math.min(1,
    ((point[0] - a[0]) * dx + (point[1] - a[1]) * dz) / lengthSquared
  ));
  return Math.hypot(
    point[0] - (a[0] + dx * t),
    point[1] - (a[1] + dz * t)
  );
}

function polygonArea(polygon) {
  let twiceArea = 0;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    twiceArea += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(twiceArea / 2);
}

test("inner corridor polygon stays inside the exact authored round corridor", () => {
  const bounds = buildTransitionCorridorBounds();
  const [start, , end] = FOREST_SANCTUARY_TRANSITION.centerline;

  for (const point of bounds.innerCorridor) {
    assert.ok(
      distanceToSegment(point, start, end) <= FOREST_SANCTUARY_TRANSITION.halfWidth + 1e-6
    );
  }
  assert.ok(bounds.innerRadius < FOREST_SANCTUARY_TRANSITION.halfWidth);
  assert.ok(bounds.outerRadius > FOREST_SANCTUARY_TRANSITION.halfWidth);
});

test("outer corridor polygon contains sampled points on the exact round boundary", () => {
  const bounds = buildTransitionCorridorBounds();
  const [start, , end] = FOREST_SANCTUARY_TRANSITION.centerline;
  const dx = end[0] - start[0];
  const dz = end[1] - start[1];
  const length = Math.hypot(dx, dz);
  const axis = [dx / length, dz / length];
  const radius = FOREST_SANCTUARY_TRANSITION.halfWidth;

  for (const center of [start, end]) {
    for (let i = 0; i < 360; i++) {
      const angle = i * Math.PI / 180;
      const point = [
        center[0] + Math.cos(angle) * radius,
        center[1] + Math.sin(angle) * radius
      ];
      const projection = (point[0] - start[0]) * axis[0] +
        (point[1] - start[1]) * axis[1];
      if ((center === start && projection <= 0) ||
          (center === end && projection >= length)) {
        assert.ok(pointInPolygon(point, bounds.outerCorridor));
      }
    }
  }
  for (let i = 0; i <= 100; i++) {
    const t = i / 100;
    const center = [
      start[0] + dx * t,
      start[1] + dz * t
    ];
    const normal = [-axis[1], axis[0]];
    for (const side of [-1, 1]) {
      const point = [
        center[0] + normal[0] * radius * side,
        center[1] + normal[1] * radius * side
      ];
      assert.ok(pointInPolygon(point, bounds.outerCorridor));
    }
  }
});

test("midpoint split creates matching Forest and Sanctuary half-corridors", () => {
  const bounds = buildTransitionCorridorBounds();
  const axis = bounds.axis;
  const midpoint = bounds.midpoint;

  for (const point of bounds.forestHalf) {
    assert.ok((point[0] - midpoint[0]) * axis[0] +
      (point[1] - midpoint[1]) * axis[1] <= 1e-6);
  }
  for (const point of bounds.sanctuaryHalf) {
    assert.ok((point[0] - midpoint[0]) * axis[0] +
      (point[1] - midpoint[1]) * axis[1] >= -1e-6);
  }
  assert.ok(Math.abs(
    polygonArea(bounds.forestHalf) + polygonArea(bounds.sanctuaryHalf) -
    polygonArea(bounds.innerCorridor)
  ) < 1e-4);
  assert.equal(bounds.unresolvedBoundaryBand, true);
});

test("half-corridor polygons agree with the existing transition progress rule", () => {
  const bounds = buildTransitionCorridorBounds();
  for (const point of bounds.forestHalf) {
    const transition = getForestSanctuaryTransitionAt(...point);
    assert.ok(transition);
    assert.ok(transition.toWeight <= 0.5 + 1e-6);
  }
  for (const point of bounds.sanctuaryHalf) {
    const transition = getForestSanctuaryTransitionAt(...point);
    assert.ok(transition);
    assert.ok(transition.toWeight >= 0.5 - 1e-6);
  }
});

test("transition corridor geometry rejects invalid and bent centreline inputs", () => {
  assert.throws(() => buildTransitionCorridorBounds(null), /valid corridor/);
  assert.throws(() => buildTransitionCorridorBounds({
    centerline: [[0, 0], [NaN, 1], [2, 2]],
    halfWidth: 3
  }), /finite X\/Z pairs/);
  assert.throws(() => buildTransitionCorridorBounds(
    FOREST_SANCTUARY_TRANSITION,
    { segmentsPerCap: 3 }
  ), /4 through 128/);
  assert.throws(() => buildTransitionCorridorBounds({
    centerline: [[0, 0], [5, 2], [10, 0]],
    halfWidth: 3
  }), /straight, forward centreline/);
  assert.throws(() => buildTransitionCorridorBounds({
    centerline: [[0, 0], [8, 0], [4, 0], [10, 0]],
    halfWidth: 3
  }), /straight, forward centreline/);
});
