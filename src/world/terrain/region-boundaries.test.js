import test from "node:test";
import assert from "node:assert/strict";
import {
  WORLD_LANDMARKS,
  WORLD_REGIONS
} from "./world-layout.js";
import {
  distanceToRegionBoundary,
  findSurfaceRegionAt,
  getRegionMaskAt,
  isPointInRegionPolygon
} from "./region-boundaries.js";

test("every authored surface landmark belongs to its declared region", () => {
  for (const landmark of WORLD_LANDMARKS) {
    if (landmark.region === "deep-below") continue;
    assert.equal(
      findSurfaceRegionAt(landmark.x, landmark.z)?.id ?? null,
      landmark.region,
      landmark.id
    );
  }
});

test("underground region is never returned as a surface owner", () => {
  assert.equal(
    findSurfaceRegionAt(380, 640)?.id,
    "forgotten-kingdom"
  );
  assert.equal(
    WORLD_REGIONS.find(region => region.id === "deep-below").underground,
    true
  );
});

test("points outside all authored surface polygons return null", () => {
  assert.equal(findSurfaceRegionAt(1990, 1990), null);
  assert.equal(findSurfaceRegionAt(-1990, -1990), null);
  assert.equal(findSurfaceRegionAt(Number.NaN, 0), null);
});

test("overlapping polygons retain every match and select a stable owner", () => {
  const first = getRegionMaskAt(-1300, -660);
  const second = getRegionMaskAt(-1300, -660);

  assert.deepEqual(first, second);
  assert.deepEqual(first.matchingRegionIds, [
    "ancient-forest",
    "eclipse-sanctuary"
  ]);
  assert.equal(first.regionId, "eclipse-sanctuary");
  assert.equal(first.overlap, true);
});

test("Forest / Sanctuary ownership follows the authored transition corridor", () => {
  const forestSide = getRegionMaskAt(-978, -510);
  const sanctuarySide = getRegionMaskAt(-950, -670);
  const outsideCorridor = getRegionMaskAt(-1300, -660);

  assert.equal(forestSide.regionId, "ancient-forest");
  assert.equal(sanctuarySide.regionId, "eclipse-sanctuary");
  assert.equal(outsideCorridor.regionId, "eclipse-sanctuary");
});

test("polygon edges count as inside and ownership is deterministic", () => {
  const forest = WORLD_REGIONS.find(region => region.id === "ancient-forest");
  assert.equal(isPointInRegionPolygon(-1950, -250, forest.outline), true);
  assert.equal(findSurfaceRegionAt(-1950, -250)?.id, "ancient-forest");
});

test("distance to polygon boundary is measured in world metres", () => {
  const square = [[0, 0], [10, 0], [10, 10], [0, 10]];
  assert.equal(distanceToRegionBoundary(5, 5, square), 5);
  assert.equal(distanceToRegionBoundary(5, 0, square), 0);
  assert.equal(distanceToRegionBoundary(20, 5, square), 10);
  assert.equal(distanceToRegionBoundary(0, 0, []), null);
});

test("custom region lists use their own declared order as priority", () => {
  const custom = [
    { id: "first", outline: [[0, 0], [10, 0], [10, 10], [0, 10]] },
    { id: "second", outline: [[5, 0], [15, 0], [15, 10], [5, 10]] },
    { id: "underground", underground: true, outline: [[0, 0], [15, 0], [15, 10]] }
  ];
  assert.equal(findSurfaceRegionAt(7, 5, custom)?.id, "first");
  assert.deepEqual(getRegionMaskAt(7, 5, custom).matchingRegionIds, [
    "first",
    "second"
  ]);
});


function referencePointInPolygon(x, z, outline) {
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [xi, zi] = outline[i];
    const [xj, zj] = outline[j];
    const crosses = (zi > z) !== (zj > z);
    if (crosses && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

test("cached polygon preparation preserves point-in-polygon results across the world grid", () => {
  const regions = WORLD_REGIONS.filter(region =>
    !region.underground && Array.isArray(region.outline)
  );

  for (let z = -2000; z <= 2000; z += 80) {
    for (let x = -2000; x <= 2000; x += 80) {
      for (const region of regions) {
        // The reference ray-cast deliberately ignores boundary inclusion;
        // the production API treats polygon edges as inside. Compare only
        // points strictly away from edges in this equivalence grid.
        if (distanceToRegionBoundary(x, z, region.outline) < 1e-5) continue;
        const expected = referencePointInPolygon(x, z, region.outline);
        const actual = isPointInRegionPolygon(x, z, region.outline);
        assert.equal(actual, expected,
          `${region.id} at (${x}, ${z})`
        );
      }
    }
  }
});

test("polygon bounding-box rejection handles distant and malformed outlines", () => {
  const triangle = [[0, 0], [20, 0], [0, 20]];
  assert.equal(isPointInRegionPolygon(19, 19, triangle), false);
  assert.equal(isPointInRegionPolygon(21, 1, triangle), false);
  assert.equal(isPointInRegionPolygon(0, 0, triangle), true);
  assert.equal(isPointInRegionPolygon(1, 1, [[0, 0], [10, 0], [NaN, 10]]), false);
  assert.equal(distanceToRegionBoundary(1, 1, [[0, 0], [10, 0], [NaN, 10]]), null);
});
