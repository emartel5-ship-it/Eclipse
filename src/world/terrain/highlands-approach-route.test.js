import test from "node:test";
import assert from "node:assert/strict";
import { findSurfaceRegionAt } from "./region-boundaries.js";
import {
  HIGHLANDS_APPROACH_ROUTE,
  getHighlandsApproachLength
} from "./highlands-approach-route.js";

test("Mossfall to Broken Pass route has fixed, immutable authored points", () => {
  const route = HIGHLANDS_APPROACH_ROUTE;
  assert.equal(route.id, "mossfall-to-broken-pass");
  assert.equal(route.points[0].id, "mossfall-departure");
  assert.equal(route.points.at(-1).id, "broken-pass");
  assert.equal(route.points.length, 8);
  assert.ok(Object.isFrozen(route));
  assert.ok(Object.isFrozen(route.points));
  assert.ok(route.points.every(Object.isFrozen));
});

test("route starts in the Forest and reaches Broken Pass in the Highlands", () => {
  const points = HIGHLANDS_APPROACH_ROUTE.points;
  assert.equal(findSurfaceRegionAt(points[0].x, points[0].z)?.id, "ancient-forest");
  assert.equal(findSurfaceRegionAt(points.at(-1).x, points.at(-1).z)?.id, "highlands");
  assert.equal(points[0].regionId, "ancient-forest");
  assert.equal(points.at(-1).regionId, "highlands");
});

test("the unassigned polygon gap is explicitly reserved for a bridge", () => {
  const bridgePoints = HIGHLANDS_APPROACH_ROUTE.points.filter(
    point => point.surface === "bridge"
  );
  assert.equal(bridgePoints.length, 2);
  for (const point of bridgePoints) {
    assert.equal(findSurfaceRegionAt(point.x, point.z), null);
    assert.equal(point.regionId, null);
  }
  assert.equal(
    HIGHLANDS_APPROACH_ROUTE.points[3].surface,
    "bridge"
  );
  assert.equal(
    HIGHLANDS_APPROACH_ROUTE.points[4].surface,
    "bridge"
  );
});

test("every terrain-trail control point lies inside its declared region", () => {
  for (const point of HIGHLANDS_APPROACH_ROUTE.points) {
    if (point.surface === "bridge") continue;
    assert.equal(findSurfaceRegionAt(point.x, point.z)?.id, point.regionId, point.id);
  }
});

test("authored mountain approach has a finite, positive horizontal length", () => {
  const length = getHighlandsApproachLength();
  assert.ok(Number.isFinite(length));
  assert.ok(length > 0 && length < 2000);
  assert.equal(getHighlandsApproachLength(null), 0);
});


test("route elevation profile samples terrain and bridges only the unassigned gap", async () => {
  const {
    getHighlandsApproachElevationProfile,
    getHighlandsApproachMaximumGrade
  } = await import("./highlands-approach-route.js");
  const profile = getHighlandsApproachElevationProfile();
  assert.ok(profile);
  assert.equal(profile.length, HIGHLANDS_APPROACH_ROUTE.points.length);
  assert.ok(profile.every(point => Number.isFinite(point.height)));
  assert.ok(profile.every(Object.isFrozen));
  assert.equal(profile[3].source, "interpolated-bridge-deck");
  assert.equal(profile[4].source, "interpolated-bridge-deck");
  assert.ok(profile[0].source.includes("authored-heightmap"));
  assert.ok(profile.at(-1).source.includes("authored-heightmap"));
  const maximumGrade = getHighlandsApproachMaximumGrade(profile);
  assert.ok(Number.isFinite(maximumGrade));
  assert.ok(maximumGrade < 0.65, `maximum route grade was ${(maximumGrade * 100).toFixed(1)}%`);
});

test("invalid elevation profile input is rejected", async () => {
  const {
    getHighlandsApproachElevationProfile,
    getHighlandsApproachMaximumGrade
  } = await import("./highlands-approach-route.js");
  assert.equal(getHighlandsApproachElevationProfile(null), null);
  assert.equal(getHighlandsApproachMaximumGrade(null), null);
});
