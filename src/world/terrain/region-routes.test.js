import test from "node:test";
import assert from "node:assert/strict";
import {
  FOREST_KINGDOM_ROUTE,
  getAuthoredRouteLength,
  sampleAuthoredRouteAtDistance
} from "./region-routes.js";

test("Forest to Old Village route has fixed authored control points", () => {
  assert.equal(FOREST_KINGDOM_ROUTE.id, "forest-to-old-village");
  assert.equal(FOREST_KINGDOM_ROUTE.points[0].id, "ranger-clearing");
  assert.equal(FOREST_KINGDOM_ROUTE.points.at(-1).id, "old-village");
  assert.equal(FOREST_KINGDOM_ROUTE.points.length, 13);
  assert.ok(Object.isFrozen(FOREST_KINGDOM_ROUTE.points));
});

test("route length is positive and endpoint sampling is stable", () => {
  const length = getAuthoredRouteLength();
  assert.ok(length > 0);
  const start = sampleAuthoredRouteAtDistance(0);
  const end = sampleAuthoredRouteAtDistance(length);
  assert.deepEqual(
    { x: start.x, z: start.z, height: start.height },
    { x: -1120, z: 520, height: 29.21 }
  );
  assert.deepEqual(
    { x: end.x, z: end.z, height: end.height },
    { x: 720, z: 780, height: 63.35 }
  );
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
