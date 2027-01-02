import test from "node:test";
import assert from "node:assert/strict";
import { FOREST_KINGDOM_ROUTE, getAuthoredRouteCorridorAt } from "./region-routes.js";
import {
  sampleFixedWorldSurfaceAt,
  sampleFixedWorldSurfaceHeight
} from "./fixed-world-surface-sampler.js";
import { sampleFixedTerrainAt, sampleCompleteWorldTerrainAt } from "./fixed-terrain-sampler.js";
import { applyHydraulicErosion } from "./hydraulic-erosion-sampler.js";


test("ordinary surface queries exactly reuse authoritative base terrain", () => {
  const point = { x: -1420, z: 80 };
  const base = applyHydraulicErosion(
    sampleCompleteWorldTerrainAt(point.x, point.z)
  );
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
test("ground immediately outside the narrow road is ordinary authored terrain", () => {
  const a = FOREST_KINGDOM_ROUTE.points[0];
  const b = FOREST_KINGDOM_ROUTE.points[1];
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const length = Math.hypot(dx, dz);
  const point = {
    x: (a.x + b.x) / 2 - dz / length * 6.1,
    z: (a.z + b.z) / 2 + dx / length * 6.1
  };
  const base = applyHydraulicErosion(
    sampleCompleteWorldTerrainAt(point.x, point.z)
  );
  const corridor = getAuthoredRouteCorridorAt(point.x, point.z);
  const surface = sampleFixedWorldSurfaceAt(point.x, point.z);
  assert.equal(corridor.zone, "outside");
  assert.equal(surface.surfaceType, "terrain");
  assert.equal(surface.surfaceHeight, base.terrainHeight);
  assert.equal(surface.heightSource, base.heightSource);
});

test("numeric surface query covers the complete 4 km world and rejects outside coordinates", () => {
  assert.equal(sampleFixedWorldSurfaceAt(NaN, 0), null);
  assert.equal(sampleFixedWorldSurfaceHeight(2100, 2100), null);
  assert.ok(Number.isFinite(sampleFixedWorldSurfaceHeight(1990, 1990)));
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

test("the former bridge control now has real blended base terrain beneath the road", () => {
  const bridge = FOREST_KINGDOM_ROUTE.points.find(point => point.id === "gap-center");
  assert.ok(bridge);
  const base = sampleFixedTerrainAt(bridge.x, bridge.z);
  assert.ok(base);
  assert.equal(base.regionId, "ancient-forest");
  const surface = sampleFixedWorldSurfaceAt(bridge.x, bridge.z);
  assert.equal(surface.surfaceType, "road");
  assert.equal(surface.surfaceHeight, bridge.height);
  assert.ok(Number.isFinite(surface.baseTerrainHeight));
  assert.equal(surface.regionId, "ancient-forest");
  assert.equal(surface.heightSource, "authored-road-profile");
});


test("outer world fill provides a walkable surface without overriding authored biome terrain", () => {
  const outer = sampleFixedWorldSurfaceAt(1990, 1990);
  assert.ok(outer);
  assert.equal(outer.surfaceType, "terrain");
  assert.equal(outer.regionId, "forgotten-kingdom");
  const erodedOuter = applyHydraulicErosion(
    sampleCompleteWorldTerrainAt(1990, 1990)
  );
  assert.equal(outer.heightSource, erodedOuter.heightSource);

  const biome = sampleFixedWorldSurfaceAt(-1420, 80);
  const erodedBiome = applyHydraulicErosion(
    sampleCompleteWorldTerrainAt(-1420, 80)
  );
  assert.equal(biome.heightSource, erodedBiome.heightSource);
  assert.equal(biome.regionId, "ancient-forest");
});
