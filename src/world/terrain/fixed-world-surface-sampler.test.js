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
  const point = { x: -1420, z: 80 };
  const base = sampleFixedTerrainAt(point.x, point.z);
  const surface = sampleFixedWorldSurfaceAt(point.x, point.z);
  assert.equal(surface.surfaceType, "terrain");
  assert.equal(surface.surfaceHeight, base.terrainHeight);
  assert.equal(surface.regionId, base.regionId);
  assert.equal(surface.heightSource, "authored-heightmap+landform-detail");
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

test("shoulder uses base terrain and never invents terrain across the route gap", () => {
  const point = offsetFromFirstSegment(12);
  const surface = sampleFixedWorldSurfaceAt(point.x, point.z);
  assert.equal(surface.surfaceType, "shoulder");
  assert.ok(Number.isFinite(surface.surfaceHeight));
  assert.equal(surface.heightSource, "road-shoulder-blend");

  // The Forest–Kingdom polygon gap is bridged by the authored road only.
  const gapShoulder = { x: 19.3, z: 316.1 };
  assert.equal(sampleFixedTerrainAt(gapShoulder.x, gapShoulder.z), null);
  const gapCorridor = getAuthoredRouteCorridorAt(gapShoulder.x, gapShoulder.z);
  assert.equal(gapCorridor.zone, "shoulder");
  const unresolved = sampleFixedWorldSurfaceAt(gapShoulder.x, gapShoulder.z);
  assert.equal(unresolved.surfaceType, "shoulder");
  assert.equal(unresolved.surfaceHeight, null);
  assert.equal(unresolved.heightSource, "unresolved-missing-base-terrain");
});
test("numeric surface query returns null for ungrounded locations", () => {
  assert.equal(sampleFixedWorldSurfaceAt(NaN, 0), null);
  assert.equal(sampleFixedWorldSurfaceHeight(1990, 1990), null);
  assert.equal(
    sampleFixedWorldSurfaceHeight(-1420, 80),
    sampleFixedWorldSurfaceAt(-1420, 80).surfaceHeight
  );
});


test("every authored Forest–Kingdom route control point resolves to its fixed road height", () => {
  for (const point of FOREST_KINGDOM_ROUTE.points) {
    const surface = sampleFixedWorldSurfaceAt(point.x, point.z);
    assert.ok(surface, point.id);
    assert.equal(surface.surfaceType, "road", point.id);
    assert.equal(surface.routeId, FOREST_KINGDOM_ROUTE.id, point.id);
    assert.ok(Math.abs(surface.surfaceHeight - point.height) < 1e-8, point.id);
    assert.equal(surface.heightSource, "authored-road-profile", point.id);
  }
});

test("the authored bridge control remains grounded while its base terrain stays absent", () => {
  const bridge = FOREST_KINGDOM_ROUTE.points.find(point => point.id === "gap-center");
  assert.ok(bridge);
  assert.equal(sampleFixedTerrainAt(bridge.x, bridge.z), null);
  const surface = sampleFixedWorldSurfaceAt(bridge.x, bridge.z);
  assert.equal(surface.surfaceType, "road");
  assert.equal(surface.surfaceHeight, bridge.height);
  assert.equal(surface.baseTerrainHeight, null);
  assert.equal(surface.regionId, null);
  assert.equal(surface.heightSource, "authored-road-profile");
});
