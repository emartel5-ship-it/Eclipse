import test from "node:test";
import assert from "node:assert/strict";
import {
  FOREST_SANCTUARY_TRANSITION,
  HIGHLANDS_FOREST_TRANSITION_DESIGN,
  getForestSanctuaryTransitionAt,
  getHighlandsForestTransitionDesignAt,
  getTransitionCorridorAt
} from "./region-transitions.js";
import { findSurfaceRegionAt } from "./region-boundaries.js";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";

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
  assert.equal(atStart.status, "active");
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
  assert.equal(getTransitionCorridorAt(0, 0, {
    fromRegionId: "a",
    toRegionId: "b",
    centerline: [[0, 0], [Number.NaN, 1]],
    halfWidth: 10
  }), null);
});

test("Highlands–Forest river corridor is active authored terrain geometry", () => {
  const [start, middle, forestApproach, end] = HIGHLANDS_FOREST_TRANSITION_DESIGN.centerline;
  const atStart = getHighlandsForestTransitionDesignAt(...start);
  const atMiddle = getHighlandsForestTransitionDesignAt(...middle);
  const atForestApproach = getHighlandsForestTransitionDesignAt(...forestApproach);
  const atEnd = getHighlandsForestTransitionDesignAt(...end);

  assert.equal(HIGHLANDS_FOREST_TRANSITION_DESIGN.status, "active");
  assert.equal(atStart.fromRegionId, "highlands");
  assert.equal(atStart.toRegionId, "ancient-forest");
  assert.equal(atStart.progress, 0);
  assert.ok(Math.abs(atMiddle.progress - 0.345833667) < 1e-5);
  assert.ok(Math.abs(atForestApproach.progress - 0.685969520) < 1e-5);
  assert.equal(atEnd.progress, 1);
  assert.equal(atStart.toWeight, 0);
  assert.equal(atEnd.toWeight, 1);
  assert.equal(atMiddle.status, "active");
});

test("active river corridor resolves terrain ownership without changing biome count", () => {
  const middle = HIGHLANDS_FOREST_TRANSITION_DESIGN.centerline[1];
  const corridor = getHighlandsForestTransitionDesignAt(...middle);
  const sample = sampleFixedTerrainAt(...middle);
  assert.ok(corridor);
  assert.equal(corridor.status, "active");
  assert.equal(findSurfaceRegionAt(...middle), null,
    "the corridor remains an authored transition rather than a fifth biome polygon");
  assert.ok(sample);
  assert.equal(sample.regionId, "highlands",
    "the mid-river corridor remains Highlands until the authored Forest boundary");
  assert.equal(sample.transition.corridorId, "highlands-forest-river");
});

test("Forest–Sanctuary live overlap stays continuous across its ownership switch", () => {
  const [start, , end] = FOREST_SANCTUARY_TRANSITION.centerline;
  const dx = end[0] - start[0];
  const dz = end[1] - start[1];
  const length = Math.hypot(dx, dz);
  const normalX = -dz / length;
  const normalZ = dx / length;
  let maximumCrossSwitchDifference = 0;
  let maximumGradientDifference = 0;

  // Survey the active corridor at regular stations. The same blended
  // surface must be returned on either side of the ownership threshold.
  for (let step = 5; step <= 95; step += 5) {
    const t = step / 100;
    const x = start[0] + dx * t;
    const z = start[1] + dz * t;
    const before = sampleFixedTerrainAt(x - normalX, z - normalZ);
    const after = sampleFixedTerrainAt(x + normalX, z + normalZ);
    assert.ok(before && after,
      `both sides of the live overlap must have terrain at t=${t}`);
    maximumCrossSwitchDifference = Math.max(
      maximumCrossSwitchDifference,
      Math.abs(before.terrainHeight - after.terrainHeight)
    );

    const gradientAt = (sampleX, sampleZ) => {
      const west = sampleFixedTerrainAt(sampleX - 1, sampleZ)?.terrainHeight;
      const east = sampleFixedTerrainAt(sampleX + 1, sampleZ)?.terrainHeight;
      const north = sampleFixedTerrainAt(sampleX, sampleZ - 1)?.terrainHeight;
      const south = sampleFixedTerrainAt(sampleX, sampleZ + 1)?.terrainHeight;
      assert.ok([west, east, north, south].every(Number.isFinite),
        `gradient stencil must remain on valid terrain at t=${t}`);
      return { x: (east - west) / 2, z: (south - north) / 2 };
    };
    const a = gradientAt(x - normalX, z - normalZ);
    const b = gradientAt(x + normalX, z + normalZ);
    maximumGradientDifference = Math.max(
      maximumGradientDifference,
      Math.hypot(a.x - b.x, a.z - b.z)
    );
  }

  assert.ok(maximumCrossSwitchDifference < 1,
    `ownership switch must not create a height step; max difference=${maximumCrossSwitchDifference.toFixed(3)} m`);
  assert.ok(maximumGradientDifference < 0.35,
    `ownership switch must not create a sharp normal change; max gradient delta=${maximumGradientDifference.toFixed(3)}`);
});
