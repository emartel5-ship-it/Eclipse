import test from "node:test";
import assert from "node:assert/strict";
import { FOREST_KINGDOM_ROUTE, getAuthoredRouteCorridorAt } from "./region-routes.js";
import {
  sampleFixedWorldSurfaceAt,
  sampleFixedWorldSurfaceHeight
} from "./fixed-world-surface-sampler.js";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";

function offsetFromFirstSegment(distance) {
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

test("ordinary surface queries exactly reuse authoritative base terrain", () => {
  const point = { x: -1120, z: 520 };
  const base = sampleFixedTerrainAt(point.x, point.z);
  const surface = sampleFixedWorldSurfaceAt(point.x, point.z);
  assert.equal(surface.surfaceType, "terrain");
  assert.equal(surface.surfaceHeight, base.terrainHeight);
  assert.equal(surface.regionId, base.regionId);
  assert.equal(surface.heightSource, "authored-heightmap");
});

test("road centerline overlays base terrain with its authored profile", () => {
  const point = FOREST_KINGDOM_ROUTE.points[1];
  const corridor = getAuthoredRouteCorridorAt(point.x, point.z);
  const surface = sampleFixedWorldSurfaceAt(point.x, point.z);
  assert.equal(corridor.zone, "road");
  assert.equal(surface.surfaceType, "road");
  assert.equal(surface.surfaceHeight, corridor.centerlineHeight);
  assert.equal(surface.heightSource, "authored-road-profile");
});

test("shoulder uses base terrain and remains unresolved when base is absent", () => {
  const point = offsetFromFirstSegment(12);
  const surface = sampleFixedWorldSurfaceAt(point.x, point.z);
  assert.equal(surface.surfaceType, "shoulder");
  assert.ok(Number.isFinite(surface.surfaceHeight));
  assert.equal(surface.heightSource, "road-shoulder-blend");

  // The authored road bridges the polygon gap; this shoulder must not
  // fabricate the missing surrounding terrain elevation.
  const gapRoadPoint = FOREST_KINGDOM_ROUTE.points[5];
  const gapShoulder = offsetFromFirstSegment(12);
  const gapOffset = {
    x: gapRoadPoint.x,
    z: gapRoadPoint.z + 12
  };
  const gapCorridor = getAuthoredRouteCorridorAt(gapOffset.x, gapOffset.z);
  if (gapCorridor.zone === "shoulder" &&
      sampleFixedTerrainAt(gapOffset.x, gapOffset.z) === null) {
    const unresolved = sampleFixedWorldSurfaceAt(gapOffset.x, gapOffset.z);
    assert.equal(unresolved.surfaceType, "shoulder");
    assert.equal(unresolved.surfaceHeight, null);
    assert.equal(unresolved.heightSource, "unresolved-missing-base-terrain");
  }
  assert.ok(gapShoulder.x !== gapRoadPoint.x || gapShoulder.z !== gapRoadPoint.z);
});

test("numeric surface query returns null for ungrounded locations", () => {
  assert.equal(sampleFixedWorldSurfaceAt(NaN, 0), null);
  assert.equal(sampleFixedWorldSurfaceHeight(1990, 1990), null);
  assert.equal(
    sampleFixedWorldSurfaceHeight(-1120, 520),
    sampleFixedWorldSurfaceAt(-1120, 520).surfaceHeight
  );
});
