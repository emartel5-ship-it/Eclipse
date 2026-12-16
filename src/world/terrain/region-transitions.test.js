import test from "node:test";
import assert from "node:assert/strict";
import {
  FOREST_SANCTUARY_TRANSITION,
  getForestSanctuaryTransitionAt
} from "./region-transitions.js";
import { findSurfaceRegionAt } from "./region-boundaries.js";

test("authored transition centreline progresses smoothly from Forest to Sanctuary", () => {
  const [start, bend, end] = FOREST_SANCTUARY_TRANSITION.centerline;
  const atStart = getForestSanctuaryTransitionAt(...start);
  const atBend = getForestSanctuaryTransitionAt(...bend);
  const atEnd = getForestSanctuaryTransitionAt(...end);

  assert.equal(atStart.toWeight, 0);
  assert.ok(Math.abs(atBend.toWeight - 0.5) < 1e-8);
  assert.equal(atEnd.toWeight, 1);
  assert.equal(atStart.distanceToCenterline, 0);
  assert.equal(atBend.distanceToCenterline, 0);
  assert.equal(atEnd.distanceToCenterline, 0);
});

test("transition corridor includes its authored half-width and rejects points beyond it", () => {
  const [start, next] = FOREST_SANCTUARY_TRANSITION.centerline;
  const dx = next[0] - start[0];
  const dz = next[1] - start[1];
  const length = Math.hypot(dx, dz);
  const normalX = -dz / length;
  const normalZ = dx / length;
  const halfWidth = FOREST_SANCTUARY_TRANSITION.halfWidth;

  const onEdge = getForestSanctuaryTransitionAt(
    start[0] + normalX * halfWidth,
    start[1] + normalZ * halfWidth
  );
  const outside = getForestSanctuaryTransitionAt(
    start[0] + normalX * (halfWidth + 0.1),
    start[1] + normalZ * (halfWidth + 0.1)
  );

  assert.ok(onEdge);
  assert.ok(Math.abs(onEdge.distanceToCenterline - halfWidth) < 1e-7);
  assert.equal(outside, null);
});

test("surface ownership switches at the transition's 50 percent progress threshold", () => {
  const [start, end] = [
    FOREST_SANCTUARY_TRANSITION.centerline[0],
    FOREST_SANCTUARY_TRANSITION.centerline[2]
  ];
  const before = [
    start[0] + (end[0] - start[0]) * 0.49,
    start[1] + (end[1] - start[1]) * 0.49
  ];
  const midpoint = [
    start[0] + (end[0] - start[0]) * 0.5,
    start[1] + (end[1] - start[1]) * 0.5
  ];
  const after = [
    start[0] + (end[0] - start[0]) * 0.51,
    start[1] + (end[1] - start[1]) * 0.51
  ];

  assert.equal(findSurfaceRegionAt(...before)?.id, "ancient-forest");
  assert.equal(findSurfaceRegionAt(...midpoint)?.id, "eclipse-sanctuary");
  assert.equal(findSurfaceRegionAt(...after)?.id, "eclipse-sanctuary");
});

test("invalid transition coordinates and malformed corridor data return null", () => {
  assert.equal(getForestSanctuaryTransitionAt(Number.NaN, 0), null);
  assert.equal(getForestSanctuaryTransitionAt(0, 0, null), null);
  assert.equal(getForestSanctuaryTransitionAt(0, 0, {
    centerline: [[0, 0]],
    halfWidth: 10
  }), null);
});
