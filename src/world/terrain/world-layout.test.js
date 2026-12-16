import test from "node:test";
import assert from "node:assert/strict";
import {
  WORLD_SIZE,
  WORLD_REGIONS,
  WORLD_LANDMARKS,
  WORLD_RIVER_POINTS,
  WORLD_MOUNTAIN_RIDGE,
  WORLD_ROUTES
} from "./world-layout.js";
import { findSurfaceRegionAt } from "./region-boundaries.js";

const insideWorld = (x, z) =>
  Number.isFinite(x) && Number.isFinite(z) &&
  x >= WORLD_SIZE.minX && x <= WORLD_SIZE.maxX &&
  z >= WORLD_SIZE.minZ && z <= WORLD_SIZE.maxZ;

test("fixed world dimensions and bounds are internally consistent", () => {
  assert.equal(WORLD_SIZE.maxX - WORLD_SIZE.minX, WORLD_SIZE.width);
  assert.equal(WORLD_SIZE.maxZ - WORLD_SIZE.minZ, WORLD_SIZE.depth);
  assert.equal(WORLD_SIZE.width, 4000);
  assert.equal(WORLD_SIZE.depth, 4000);
});

test("all authored region outlines are valid world-space polygons", () => {
  const ids = WORLD_REGIONS.map(region => region.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const region of WORLD_REGIONS) {
    assert.ok(region.id && region.name && region.theme);
    if (region.underground) continue;
    assert.ok(Array.isArray(region.outline) && region.outline.length >= 3, region.id);
    for (const [x, z] of region.outline) {
      assert.ok(insideWorld(x, z), `${region.id} vertex ${x},${z} is outside world`);
    }
  }
});

test("all surface landmarks are in bounds and owned by their declared region", () => {
  const ids = WORLD_LANDMARKS.map(landmark => landmark.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const landmark of WORLD_LANDMARKS) {
    assert.ok(insideWorld(landmark.x, landmark.z), landmark.id);
    if (landmark.region === "deep-below") continue;
    assert.equal(findSurfaceRegionAt(landmark.x, landmark.z)?.id, landmark.region, landmark.id);
  }
});

test("every underground entrance is in bounds and opens into a surface region", () => {
  const underground = WORLD_REGIONS.find(region => region.id === "deep-below");
  assert.ok(underground?.underground);
  assert.equal(underground.surfaceEntrances.length, 3);
  const ids = underground.surfaceEntrances.map(entrance => entrance.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const entrance of underground.surfaceEntrances) {
    assert.ok(insideWorld(entrance.x, entrance.z), entrance.id);
    assert.ok(findSurfaceRegionAt(entrance.x, entrance.z), entrance.id);
  }
});

test("all authored route links reference existing landmarks", () => {
  const ids = new Set(WORLD_LANDMARKS.map(landmark => landmark.id));
  assert.ok(WORLD_ROUTES.length >= 7);
  for (const [from, to] of WORLD_ROUTES) {
    assert.ok(ids.has(from), `unknown route start: ${from}`);
    assert.ok(ids.has(to), `unknown route end: ${to}`);
    assert.notEqual(from, to);
  }
});

test("river and mountain ridge control points remain within the fixed world", () => {
  assert.ok(WORLD_RIVER_POINTS.length >= 2);
  assert.ok(WORLD_MOUNTAIN_RIDGE.length >= 2);
  for (const [x, z] of [...WORLD_RIVER_POINTS, ...WORLD_MOUNTAIN_RIDGE]) {
    assert.ok(insideWorld(x, z), `control point ${x},${z} is outside world`);
  }
});


test("every surface region has at least one declared landmark", () => {
  const surfaceRegions = WORLD_REGIONS.filter(region => !region.underground);
  const landmarkRegions = new Set(
    WORLD_LANDMARKS
      .filter(landmark => landmark.region !== "deep-below")
      .map(landmark => landmark.region)
  );
  for (const region of surfaceRegions) {
    assert.ok(landmarkRegions.has(region.id), `surface region has no landmark: ${region.id}`);
  }
});

test("the Forest hub route network reaches every surface region", () => {
  const landmarksById = new Map(WORLD_LANDMARKS.map(landmark => [landmark.id, landmark]));
  const adjacency = new Map(WORLD_LANDMARKS.map(landmark => [landmark.id, []]));
  for (const [from, to] of WORLD_ROUTES) {
    adjacency.get(from).push(to);
    adjacency.get(to).push(from);
  }

  const start = "ranger-clearing";
  assert.ok(landmarksById.has(start), "Forest hub landmark must exist");
  const visited = new Set([start]);
  const queue = [start];
  while (queue.length) {
    const current = queue.shift();
    for (const next of adjacency.get(current) ?? []) {
      if (visited.has(next)) continue;
      visited.add(next);
      queue.push(next);
    }
  }

  const reachableRegions = new Set(
    [...visited]
      .map(id => landmarksById.get(id)?.region)
      .filter(region => region && region !== "deep-below")
  );
  for (const region of WORLD_REGIONS.filter(item => !item.underground)) {
    assert.ok(
      reachableRegions.has(region.id),
      `Forest hub route network cannot reach region: ${region.id}`
    );
  }
});
