import test from "node:test";
import assert from "node:assert/strict";
import {
  FOREST_KINGDOM_ROUTE,
  getAuthoredRouteCorridorAt
} from "./region-routes.js";
import {
  FOREST_KINGDOM_ROAD_CROSS_SECTION,
  sampleForestKingdomRoadCrossSection
} from "./region-route-cross-section.js";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";

function pointAtOffset(distance) {
  const a = FOREST_KINGDOM_ROUTE.points[0];
  const b = FOREST_KINGDOM_ROUTE.points[1];
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const length = Math.hypot(dx, dz);
  return {
    x: (a.x + b.x) / 2 - dz / length * distance,
    z: (a.z + b.z) / 2 + dx / length * distance
  };
}

test("road cross-section applies a subtle symmetric crossfall", () => {
  assert.equal(FOREST_KINGDOM_ROAD_CROSS_SECTION.crossfall, 0.02);
  const center = pointAtOffset(0);
  const edge = pointAtOffset(6);
  const centerResult = sampleForestKingdomRoadCrossSection(center.x, center.z, 30);
  const edgeResult = sampleForestKingdomRoadCrossSection(edge.x, edge.z, 30);
  assert.equal(centerResult.zone, "road");
  assert.equal(edgeResult.zone, "road");
  assert.ok(Math.abs(centerResult.surfaceHeight - edgeResult.surfaceHeight - 0.12) < 1e-6);
});

test("shoulder blends smoothly from road edge to supplied terrain", () => {
  const inner = pointAtOffset(6);
  const middle = pointAtOffset(12);
  const outer = pointAtOffset(18);
  const innerResult = sampleForestKingdomRoadCrossSection(inner.x, inner.z, 100);
  const middleResult = sampleForestKingdomRoadCrossSection(middle.x, middle.z, 100);
  const outerCorridor = getAuthoredRouteCorridorAt(outer.x, outer.z);
  assert.equal(innerResult.zone, "road");
  assert.equal(middleResult.zone, "shoulder");
  assert.ok(middleResult.shoulderBlend > 0 && middleResult.shoulderBlend < 1);
  assert.ok(Math.abs(
    middleResult.surfaceHeight - (
      middleResult.roadHeight +
      (100 - middleResult.roadHeight) * middleResult.shoulderBlend
    )
  ) < 1e-8);
  assert.equal(outerCorridor.zone, "shoulder");
  const outerResult = sampleForestKingdomRoadCrossSection(outer.x, outer.z, 100);
  assert.equal(outerResult.shoulderBlend, 1);
  assert.equal(outerResult.surfaceHeight, 100);
});

test("shoulder elevation stays unresolved without a base terrain sample", () => {
  const middle = pointAtOffset(12);
  const result = sampleForestKingdomRoadCrossSection(middle.x, middle.z);
  assert.equal(result.zone, "shoulder");
  assert.equal(result.surfaceHeight, null);
  assert.equal(result.shoulderBlend, null);
});

test("invalid inputs and points outside the corridor return null", () => {
  assert.equal(sampleForestKingdomRoadCrossSection(NaN, 0, 1), null);
  assert.equal(sampleForestKingdomRoadCrossSection(0, 0, Infinity), null);
  const outside = pointAtOffset(25);
  assert.equal(sampleForestKingdomRoadCrossSection(outside.x, outside.z, 20), null);
});


test("Forest–Kingdom road remains continuous across its river bridge deck", () => {
  const points = FOREST_KINGDOM_ROUTE.points;
  let previousHeight = null;
  let maximumStep = 0;
  let maximumStepAt = null;
  let previousPoint = null;
  let sampleCount = 0;

  for (let segment = 0; segment < points.length - 1; segment++) {
    const a = points[segment];
    const b = points[segment + 1];
    for (let step = 0; step <= 20; step++) {
      if (segment > 0 && step === 0) continue;
      const t = step / 20;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      const terrain = sampleFixedTerrainAt(x, z);
      assert.ok(terrain, "route terrain at segment " + segment + ", step " + step);
      assert.ok(Number.isFinite(terrain.terrainHeight));
      const onRiverBridge = segment >= 4 && segment <= 5;
      const roadSurface = onRiverBridge
        ? sampleForestKingdomRoadCrossSection(x, z, terrain.terrainHeight)
        : null;
      const routeHeight = roadSurface?.zone === "road"
        ? roadSurface.surfaceHeight
        : terrain.terrainHeight;
      assert.ok(Number.isFinite(routeHeight));
      if (previousHeight !== null) {
        const stepHeight = Math.abs(routeHeight - previousHeight);
        if (stepHeight > maximumStep) {
          maximumStep = stepHeight;
          maximumStepAt = { segment, step, x, z, previousPoint };
        }
      }
      previousHeight = routeHeight;
      previousPoint = { segment, step, x, z, routeHeight };
      sampleCount++;
    }
  }

  assert.ok(sampleCount > 200);
  assert.ok(maximumStep < 5,
    "the authored route should not cross a sudden terrain height discontinuity; " +
    "maximum step=" + maximumStep.toFixed(3) + " at " +
    JSON.stringify(maximumStepAt));
});
