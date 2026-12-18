import test from "node:test";
import assert from "node:assert/strict";
import {
  FOREST_KINGDOM_ROUTE,
  getAuthoredRouteLength,
  sampleAuthoredRouteAtDistance,
  getAuthoredRouteCorridorAt
} from "./region-routes.js";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";

test("Forest to Old Village route has fixed authored control points", () => {
  assert.equal(FOREST_KINGDOM_ROUTE.id, "forest-to-old-village");
  assert.equal(FOREST_KINGDOM_ROUTE.points[0].id, "ranger-clearing");
  assert.equal(FOREST_KINGDOM_ROUTE.points.at(-1).id, "old-village");
  assert.equal(FOREST_KINGDOM_ROUTE.points.length, 13);
  assert.equal(FOREST_KINGDOM_ROUTE.points[4].structure, "river-bridge-abutment");
  assert.equal(FOREST_KINGDOM_ROUTE.points[5].structure, "river-bridge-deck");
  assert.equal(FOREST_KINGDOM_ROUTE.points[6].structure, "river-bridge-abutment");
  assert.ok(Object.isFrozen(FOREST_KINGDOM_ROUTE.points));
});

test("route length is positive and endpoint heights match current fixed terrain", () => {
  const length = getAuthoredRouteLength();
  assert.ok(length > 0);
  const start = sampleAuthoredRouteAtDistance(0);
  const end = sampleAuthoredRouteAtDistance(length);
  const startTerrain = sampleFixedTerrainAt(-1120, 520);
  const endTerrain = sampleFixedTerrainAt(720, 780);
  assert.deepEqual(
    { x: start.x, z: start.z, height: start.height },
    { x: -1120, z: 520, height: startTerrain.terrainHeight }
  );
  assert.deepEqual(
    { x: end.x, z: end.z, height: end.height },
    { x: 720, z: 780, height: endTerrain.terrainHeight }
  );
});

test("every terrain route control follows the current fixed-world elevation sampler", () => {
  for (const point of FOREST_KINGDOM_ROUTE.points) {
    assert.ok(Number.isFinite(point.height), point.id);
    if (point.id === "gap-center") {
      assert.equal(point.source, "interpolated-terrain-transition");
      const before = FOREST_KINGDOM_ROUTE.points[4];
      const after = FOREST_KINGDOM_ROUTE.points[6];
      assert.ok(point.height >= Math.min(before.height, after.height));
      assert.ok(point.height <= Math.max(before.height, after.height));
      continue;
    }
    const terrain = sampleFixedTerrainAt(point.x, point.z);
    assert.ok(terrain, point.id);
    assert.ok(Math.abs(point.height - terrain.terrainHeight) < 1e-9, point.id);
    assert.equal(point.source, terrain.heightSource, point.id);
  }
});

test("route sampling clamps negative distances to its start", () => {
  assert.deepEqual(
    sampleAuthoredRouteAtDistance(-100),
    sampleAuthoredRouteAtDistance(0)
  );
});

test("invalid route distances return null", () => {
  assert.equal(sampleAuthoredRouteAtDistance(Number.NaN), null);
});


function offsetFromFirstSegment(distance) {
  const a = FOREST_KINGDOM_ROUTE.points[0];
  const b = FOREST_KINGDOM_ROUTE.points[1];
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const length = Math.hypot(dx, dz);
  const normalX = -dz / length;
  const normalZ = dx / length;
  return {
    x: (a.x + b.x) / 2 + normalX * distance,
    z: (a.z + b.z) / 2 + normalZ * distance
  };
}

test("route corridor identifies its centerline as road", () => {
  const a = FOREST_KINGDOM_ROUTE.points[0];
  const b = FOREST_KINGDOM_ROUTE.points[1];
  const result = getAuthoredRouteCorridorAt((a.x + b.x) / 2, (a.z + b.z) / 2);
  assert.equal(result.zone, "road");
  assert.equal(result.distanceToCenterline, 0);
  assert.equal(result.roadWeight, 1);
  assert.equal(result.shoulderWeight, 1);
  assert.ok(result.centerlineHeight > Math.min(a.height, b.height));
  assert.ok(result.centerlineHeight < Math.max(a.height, b.height));
});

test("road edge is included and the shoulder fades to its outer edge", () => {
  const roadEdge = getAuthoredRouteCorridorAt(...Object.values(offsetFromFirstSegment(6)));
  const shoulderMiddle = getAuthoredRouteCorridorAt(...Object.values(offsetFromFirstSegment(12)));
  const shoulderEdge = getAuthoredRouteCorridorAt(...Object.values(offsetFromFirstSegment(18)));

  assert.equal(roadEdge.zone, "road");
  assert.equal(roadEdge.roadWeight, 1);
  assert.equal(shoulderMiddle.zone, "shoulder");
  assert.ok(shoulderMiddle.shoulderWeight > 0 && shoulderMiddle.shoulderWeight < 1);
  assert.equal(shoulderEdge.zone, "shoulder");
  assert.equal(shoulderEdge.shoulderWeight, 0);
});

test("positions outside the grading corridor are not masked", () => {
  const outside = getAuthoredRouteCorridorAt(...Object.values(offsetFromFirstSegment(19)));
  assert.equal(outside.zone, "outside");
  assert.equal(outside.roadWeight, 0);
  assert.equal(outside.shoulderWeight, 0);
});

test("route corridor handles both endpoints and clamps to endpoint geometry", () => {
  const start = FOREST_KINGDOM_ROUTE.points[0];
  const end = FOREST_KINGDOM_ROUTE.points.at(-1);
  const atStart = getAuthoredRouteCorridorAt(start.x, start.z);
  const atEnd = getAuthoredRouteCorridorAt(end.x, end.z);

  assert.equal(atStart.zone, "road");
  assert.equal(atStart.alongDistance, 0);
  assert.equal(atEnd.zone, "road");
  assert.ok(Math.abs(atEnd.alongDistance - getAuthoredRouteLength()) < 1e-8);
});

test("invalid coordinates and malformed route data return null", () => {
  assert.equal(getAuthoredRouteCorridorAt(Number.NaN, 0), null);
  assert.equal(getAuthoredRouteCorridorAt(0, Infinity), null);
  assert.equal(getAuthoredRouteCorridorAt(0, 0, { points: [] }), null);
  assert.equal(getAuthoredRouteCorridorAt(0, 0, {
    id: "broken",
    roadWidth: 12,
    shoulderWidth: 24,
    points: [{ x: 0, z: 0, height: 1 }, { x: 1, z: 1, height: NaN }]
  }), null);
});
