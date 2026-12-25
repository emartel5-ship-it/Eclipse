import test from "node:test";
import assert from "node:assert/strict";
import {
  HIGHLANDS_NORTHWATCH_ROUTE,
  getNorthwatchRouteElevationProfile,
  getNorthwatchRouteLength,
  getNorthwatchRouteMaximumGrade
} from "./highlands-northwatch-route.js";

test("Broken Pass has a continuous authored trail to Northwatch Peak", () => {
  const profile = getNorthwatchRouteElevationProfile(HIGHLANDS_NORTHWATCH_ROUTE);
  assert.ok(profile, "every route control and segment midpoint must remain on Highlands terrain");
  assert.equal(profile.length, HIGHLANDS_NORTHWATCH_ROUTE.points.length);
  assert.ok(getNorthwatchRouteLength() > 1000,
    "the summit approach should use a substantial mountain route rather than a direct line");
  assert.ok(profile[0].height < profile.at(-1).height,
    "Northwatch Peak must sit above the Broken Pass departure");
  assert.ok(profile.every(point => Number.isFinite(point.height)));
});

test("Northwatch switchbacks keep each authored climb segment within a traversable grade", () => {
  const profile = getNorthwatchRouteElevationProfile();
  assert.ok(profile);
  const maximumGrade = getNorthwatchRouteMaximumGrade(profile);
  assert.ok(Number.isFinite(maximumGrade));
  const segmentGrades = profile.slice(1).map((point, index) => {
    const previous = profile[index];
    const distance = Math.hypot(point.x - previous.x, point.z - previous.z);
    return `${previous.id}->${point.id}: ${(Math.abs(point.height - previous.height) / distance * 100).toFixed(1)}%`;
  });
  assert.ok(maximumGrade < 0.65,
    `each summit-trail segment must stay below a 65% grade; measured ${(maximumGrade * 100).toFixed(1)}%. Segments: ${segmentGrades.join(", ")}`);
});

test("Northwatch route rejects malformed route data", () => {
  assert.equal(getNorthwatchRouteElevationProfile(null), null);
  assert.equal(getNorthwatchRouteLength({ points: [] }), 0);
  assert.equal(getNorthwatchRouteMaximumGrade([]), null);
});

test("Northwatch route retains surveyed contour waypoints instead of cutting across steep slopes", () => {
  assert.ok(HIGHLANDS_NORTHWATCH_ROUTE.points.length >= 50,
    "the summit trail must retain its surveyed intermediate switchbacks");
  for (let index = 1; index < HIGHLANDS_NORTHWATCH_ROUTE.points.length; index++) {
    const a = HIGHLANDS_NORTHWATCH_ROUTE.points[index - 1];
    const b = HIGHLANDS_NORTHWATCH_ROUTE.points[index];
    const spacing = Math.hypot(b.x - a.x, b.z - a.z);
    assert.ok(spacing <= 30,
      `route segment ${a.id}->${b.id} skips too much surveyed contour: ${spacing.toFixed(1)} m`);
  }
});
