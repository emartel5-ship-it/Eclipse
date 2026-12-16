import test from "node:test";
import assert from "node:assert/strict";
import {
  intersectConvexPolygons,
  intersectSimplePolygons,
  subtractConvexPolygon,
  subtractSimplePolygons
} from "./polygon-intersection.js";
import { WORLD_REGIONS } from "./world-layout.js";
import { isPointInRegionPolygon } from "./region-boundaries.js";

function area(polygon) {
  let twiceArea = 0;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    twiceArea += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(twiceArea / 2);
}

function region(id) {
  return WORLD_REGIONS.find(candidate => candidate.id === id);
}

test("intersects overlapping convex polygons with either clip winding", () => {
  const subject = [[0, 0], [10, 0], [10, 10], [0, 10]];
  const clip = [[5, -2], [12, -2], [12, 7], [5, 7]];
  const forward = intersectConvexPolygons(subject, clip);
  const reverse = intersectConvexPolygons(subject, [...clip].reverse());

  assert.ok(Math.abs(area(forward) - 35) < 1e-8);
  assert.ok(Math.abs(area(reverse) - 35) < 1e-8);
});

test("edge-only contact and separated convex polygons have no area", () => {
  const square = [[0, 0], [10, 0], [10, 10], [0, 10]];
  const touching = [[10, 0], [20, 0], [20, 10], [10, 10]];
  const separate = [[11, 0], [20, 0], [20, 10], [11, 10]];

  assert.deepEqual(intersectConvexPolygons(square, touching), []);
  assert.deepEqual(intersectConvexPolygons(square, separate), []);
});

test("simple concave polygon intersections are decomposed into disjoint-area pieces", () => {
  const concave = [[0, 0], [8, 0], [8, 2], [2, 2], [2, 8], [0, 8]];
  const clip = [[1, 1], [7, 1], [7, 7], [1, 7]];
  const result = intersectSimplePolygons(concave, clip);

  assert.ok(Math.abs(result.area - 11) < 1e-7);
  assert.ok(result.pieces.length > 1);
  const summedArea = result.pieces.reduce((sum, piece) => sum + area(piece), 0);
  assert.ok(Math.abs(summedArea - result.area) < 1e-8);
});

test("authored surface-region overlaps match the ownership audit", () => {
  const surfaces = WORLD_REGIONS.filter(candidate =>
    !candidate.underground && Array.isArray(candidate.outline)
  );
  const overlapPairs = [];

  for (let i = 0; i < surfaces.length; i++) {
    for (let j = i + 1; j < surfaces.length; j++) {
      const first = surfaces[i];
      const second = surfaces[j];
      const result = intersectSimplePolygons(first.outline, second.outline);
      if (result.area > 1e-5) {
        overlapPairs.push([first.id, second.id, result]);
      }
    }
  }

  assert.equal(overlapPairs.length, 1);
  assert.deepEqual(overlapPairs[0].slice(0, 2), [
    "ancient-forest",
    "eclipse-sanctuary"
  ]);

  const [forestId, sanctuaryId, overlap] = overlapPairs[0];
  const forest = region(forestId);
  const sanctuary = region(sanctuaryId);
  assert.ok(overlap.area > 100000 && overlap.area < 200000);

  for (const piece of overlap.pieces) {
    const x = piece.reduce((sum, point) => sum + point[0], 0) / piece.length;
    const z = piece.reduce((sum, point) => sum + point[1], 0) / piece.length;
    assert.equal(isPointInRegionPolygon(x, z, forest.outline), true);
    assert.equal(isPointInRegionPolygon(x, z, sanctuary.outline), true);
  }
});

test("invalid intersection inputs are rejected", () => {
  assert.throws(() => intersectConvexPolygons([], [[0, 0], [1, 0], [0, 1]]), /requires two/);
  assert.throws(() => intersectConvexPolygons([[0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0], [NaN, 1]]), /finite/);
});


test("subtracts an inner convex polygon into non-overlapping outer pieces", () => {
  const outer = [[0, 0], [10, 0], [10, 10], [0, 10]];
  const inner = [[2, 2], [8, 2], [8, 8], [2, 8]];
  const pieces = subtractConvexPolygon(outer, inner);
  assert.ok(Math.abs(pieces.reduce((sum, piece) => sum + area(piece), 0) - 64) < 1e-7);
  assert.equal(pieces.length, 4);
});

test("simple concave polygon difference preserves the exact remaining area", () => {
  const concave = [[0, 0], [8, 0], [8, 2], [2, 2], [2, 8], [0, 8]];
  const clip = [[1, 1], [7, 1], [7, 7], [1, 7]];
  const result = subtractSimplePolygons(concave, clip);
  assert.ok(Math.abs(result.area - 17) < 1e-7);
  assert.ok(result.pieces.length > 1);
});

test("disjoint subtraction preserves the source and a covering polygon removes it", () => {
  const source = [[0, 0], [5, 0], [5, 5], [0, 5]];
  const distant = [[8, 8], [10, 8], [10, 10], [8, 10]];
  const covering = [[-1, -1], [6, -1], [6, 6], [-1, 6]];
  assert.ok(Math.abs(subtractSimplePolygons(source, distant).area - 25) < 1e-7);
  assert.equal(subtractSimplePolygons(source, covering).area, 0);
});

test("authored Forest remainder plus its Sanctuary overlap reconstructs Forest area", () => {
  const forest = region("ancient-forest");
  const sanctuary = region("eclipse-sanctuary");
  const overlap = intersectSimplePolygons(forest.outline, sanctuary.outline);
  const remainder = subtractSimplePolygons(forest.outline, sanctuary.outline);
  assert.ok(Math.abs(
    remainder.area + overlap.area - area(forest.outline)
  ) < 1e-5);

  for (const piece of remainder.pieces) {
    const x = piece.reduce((sum, point) => sum + point[0], 0) / piece.length;
    const z = piece.reduce((sum, point) => sum + point[1], 0) / piece.length;
    assert.equal(isPointInRegionPolygon(x, z, forest.outline), true);
    assert.equal(isPointInRegionPolygon(x, z, sanctuary.outline), false);
  }
});

test("polygon subtraction enforces its output-fragment limit", () => {
  const outer = [[0, 0], [10, 0], [10, 10], [0, 10]];
  const inner = [[2, 2], [8, 2], [8, 8], [2, 8]];
  assert.throws(
    () => subtractSimplePolygons(outer, inner, { maxPieces: 1 }),
    /piece limit/
  );
});


test("convex subtraction supports clockwise subjects and clip polygons", () => {
  const outer = [[0, 0], [10, 0], [10, 10], [0, 10]];
  const inner = [[2, 2], [8, 2], [8, 8], [2, 8]];
  const variants = [
    subtractConvexPolygon(outer, [...inner].reverse()),
    subtractConvexPolygon([...outer].reverse(), inner),
    subtractConvexPolygon([...outer].reverse(), [...inner].reverse())
  ];

  for (const pieces of variants) {
    assert.ok(Math.abs(
      pieces.reduce((sum, piece) => sum + area(piece), 0) - 64
    ) < 1e-7);
    for (const piece of pieces) {
      const signs = piece.map((point, index) => {
        const next = piece[(index + 1) % piece.length];
        const after = piece[(index + 2) % piece.length];
        return (next[0] - point[0]) * (after[1] - next[1]) -
          (next[1] - point[1]) * (after[0] - next[0]);
      }).filter(value => Math.abs(value) > 1e-7);
      assert.ok(signs.every(value => Math.sign(value) === Math.sign(signs[0])));
    }
  }
});
