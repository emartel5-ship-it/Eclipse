import test from "node:test";
import assert from "node:assert/strict";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";
import { FOREST_KINGDOM_ROUTE } from "./region-routes.js";
import {
  buildForestKingdomRoadSurfaceData,
  FOREST_KINGDOM_ROAD_SURFACE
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



test("road texture UVs preserve the mossy-soil 3.2 m world tiling", () => {
  const data = buildForestKingdomRoadSurfaceData();
  const tileMeters = FOREST_KINGDOM_ROAD_SURFACE.textureTileMeters;
  const halfWidth = FOREST_KINGDOM_ROUTE.roadWidth / 2;
  const firstV = data.uvs[1];
  const firstCenterU = data.uvs[2];
  const firstRightU = data.uvs[4];
  assert.equal(firstV, 0);
  assert.ok(Math.abs(firstCenterU - halfWidth / tileMeters) < 1e-8);
  assert.ok(Math.abs(firstRightU - FOREST_KINGDOM_ROUTE.roadWidth / tileMeters) < 1e-8);

  const nextStation = data.stations[1];
  const nextV = data.uvs[6 + 1];
  assert.ok(Math.abs(nextV -
    (nextStation.distance / tileMeters)) < 1e-8);
});
