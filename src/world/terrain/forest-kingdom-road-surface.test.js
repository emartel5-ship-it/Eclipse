import test from "node:test";
import assert from "node:assert/strict";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";
import { FOREST_KINGDOM_ROUTE } from "./region-routes.js";
import {
  buildForestKingdomRoadSurfaceData,
  buildForestKingdomRoadShoulderData
} from "./forest-kingdom-road-surface.js";

test("Forest–Kingdom road ribbon is a finite indexed surface", () => {
  const data = buildForestKingdomRoadSurfaceData();
  assert.ok(data.vertexCount > 100);
  assert.equal(data.positions.length, data.vertexCount * 3);
  assert.equal(data.uvs.length, data.vertexCount * 2);
  assert.equal(data.indices.length, data.triangleCount * 3);
  assert.ok(data.triangleCount > 100);
  assert.ok(data.positions.every(Number.isFinite));
  assert.ok(data.uvs.every(Number.isFinite));
  assert.ok(data.indices.every(index =>
    Number.isInteger(index) && index >= 0 && index < data.vertexCount
  ));
});

test("road ribbon begins at Ranger's Clearing and ends at the Old Village", () => {
  const data = buildForestKingdomRoadSurfaceData();
  const first = data.stations[0];
  const last = data.stations.at(-1);
  assert.deepEqual({ x: first.x, z: first.z }, {
    x: FOREST_KINGDOM_ROUTE.points[0].x,
    z: FOREST_KINGDOM_ROUTE.points[0].z
  });
  assert.deepEqual({ x: last.x, z: last.z }, {
    x: FOREST_KINGDOM_ROUTE.points.at(-1).x,
    z: FOREST_KINGDOM_ROUTE.points.at(-1).z
  });
});

test("road ribbon samples actual terrain wherever a surface region exists", () => {
  const data = buildForestKingdomRoadSurfaceData();
  for (const station of data.stations) {
    const terrain = sampleFixedTerrainAt(station.x, station.z);
    if (terrain) {
      assert.ok(Math.abs(station.centerHeight -
        (terrain.terrainHeight + 0.09 + 0.025)) < 1e-8);
    } else {
      assert.equal(station.fallbackTerrain, true);
    }
  }
});

test("road ribbon preserves its full drivable width at every station", () => {
  const data = buildForestKingdomRoadSurfaceData();
  for (let i = 0; i < data.stations.length; i++) {
    const offset = i * 9;
    const leftX = data.positions[offset];
    const leftZ = data.positions[offset + 2];
    const rightX = data.positions[offset + 6];
    const rightZ = data.positions[offset + 8];
    const width = Math.hypot(leftX - rightX, leftZ - rightZ);
    assert.ok(Math.abs(width - FOREST_KINGDOM_ROUTE.roadWidth) < 1e-6);
  }
});

test("road mesh density is bounded by the requested sample spacing", () => {
  const data = buildForestKingdomRoadSurfaceData({ sampleSpacing: 8 });
  for (let i = 1; i < data.stations.length; i++) {
    assert.ok(data.stations[i].distance - data.stations[i - 1].distance <= 8 + 1e-8);
  }
});


test("road shoulders form continuous finite ribbons on both sides", () => {
  const data = buildForestKingdomRoadShoulderData();
  assert.ok(data.vertexCount > 1000);
  assert.equal(data.positions.length, data.vertexCount * 3);
  assert.equal(data.uvs.length, data.vertexCount * 2);
  assert.equal(data.indices.length, data.triangleCount * 3);
  assert.ok(data.positions.every(Number.isFinite));
  assert.ok(data.uvs.every(Number.isFinite));
  assert.ok(data.indices.every(index =>
    Number.isInteger(index) && index >= 0 && index < data.vertexCount
  ));
  assert.equal(data.outerRadius, 18);
});

test("road shoulders span six to eighteen metres from the centerline", () => {
  const data = buildForestKingdomRoadShoulderData();
  const first = data.stations[0];
  const center = FOREST_KINGDOM_ROUTE.points[0];
  for (const side of [first.left, first.right]) {
    assert.equal(side.length, 3);
    const inner = Math.hypot(side[0].x - center.x, side[0].z - center.z);
    const outer = Math.hypot(side[2].x - center.x, side[2].z - center.z);
    assert.ok(Math.abs(inner - 6) < 1e-6);
    assert.ok(Math.abs(outer - 18) < 1e-6);
  }
});

test("road shoulders taper back toward sampled terrain at their outer edges", () => {
  const data = buildForestKingdomRoadShoulderData();
  for (const station of data.stations) {
    for (const side of [station.left, station.right]) {
      const outer = side[2];
      const terrain = sampleFixedTerrainAt(outer.x, outer.z);
      if (terrain) {
        assert.ok(Math.abs(outer.height - (terrain.terrainHeight + 0.035)) < 1e-8);
      }
    }
  }
});

test("shoulder mesh spacing stays within the configured interval", () => {
  const data = buildForestKingdomRoadShoulderData({ sampleSpacing: 8 });
  for (let i = 1; i < data.stations.length; i++) {
    assert.ok(data.stations[i].distance - data.stations[i - 1].distance <= 8 + 1e-8);
  }
});
