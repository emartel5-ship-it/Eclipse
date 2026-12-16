import test from "node:test";
import assert from "node:assert/strict";
import {
  HIGHLANDS_APPROACH_ROUTE,
  getHighlandsApproachElevationProfile
} from "./highlands-approach-route.js";
import {
  HIGHLANDS_APPROACH_SURFACE,
  buildHighlandsApproachCrossSections,
  buildHighlandsApproachSurfaceData
} from "./highlands-approach-surface.js";

test("Highlands route cross-sections use trail and bridge widths", () => {
  const sections = buildHighlandsApproachCrossSections();
  assert.ok(sections);
  assert.equal(sections.length, HIGHLANDS_APPROACH_ROUTE.points.length);
  assert.equal(sections[0].width, HIGHLANDS_APPROACH_ROUTE.trailWidth);
  assert.equal(sections[3].width, HIGHLANDS_APPROACH_ROUTE.bridgeWidth);
  assert.equal(sections[5].width, HIGHLANDS_APPROACH_ROUTE.trailWidth);
  assert.ok(sections.every(section =>
    Number.isFinite(section.left.x) &&
    Number.isFinite(section.left.y) &&
    Number.isFinite(section.right.z)
  ));
  assert.ok(sections.every(Object.isFrozen));
});

test("bridge deck has a gentler crossfall and edge treatment", () => {
  assert.ok(
    HIGHLANDS_APPROACH_SURFACE.bridgeCrossfall <
    HIGHLANDS_APPROACH_SURFACE.trailCrossfall
  );
  assert.ok(
    HIGHLANDS_APPROACH_SURFACE.bridgeEdgeDrop <
    HIGHLANDS_APPROACH_SURFACE.trailEdgeDrop
  );
});

test("mesh-ready data separates trail and bridge material strips", () => {
  const data = buildHighlandsApproachSurfaceData();
  assert.ok(data);
  assert.equal(data.sections.length, 8);
  assert.equal(data.strips.length, 3);
  assert.deepEqual(data.strips.map(strip => strip.surface), [
    "forest-trail", "bridge", "highland-trail"
  ]);
  for (const strip of data.strips) {
    assert.equal(strip.vertexCount, (strip.indices.length / 6 + 1) * 2);
    assert.ok(strip.indices.every(index => index >= 0 && index < strip.vertexCount));
    assert.ok(strip.vertices.every(Number.isFinite));
    assert.ok(Object.isFrozen(strip.vertices));
    assert.ok(Object.isFrozen(strip.indices));
  }
});

test("invalid route profile is rejected without producing partial geometry", () => {
  const profile = getHighlandsApproachElevationProfile();
  assert.equal(buildHighlandsApproachCrossSections(null, profile), null);
  assert.equal(buildHighlandsApproachCrossSections(
    HIGHLANDS_APPROACH_ROUTE,
    profile.slice(1)
  ), null);
  assert.equal(buildHighlandsApproachSurfaceData(null, profile), null);
});
