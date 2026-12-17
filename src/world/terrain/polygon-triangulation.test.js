import test from "node:test";
import assert from "node:assert/strict";
import { triangulateSimplePolygon } from "./polygon-triangulation.js";
import { WORLD_REGIONS } from "./world-layout.js";
import { isPointInRegionPolygon } from "./region-boundaries.js";

function triangleArea(a, b, c) {
  return Math.abs(
    (b[0] - a[0]) * (c[1] - a[1]) -
    (b[1] - a[1]) * (c[0] - a[0])
  ) / 2;
}

function sumTriangleArea(outline, indices) {
  let total = 0;
  for (let i = 0; i < indices.length; i += 3) {
    total += triangleArea(
      outline[indices[i]],
      outline[indices[i + 1]],
      outline[indices[i + 2]]
    );
  }
  return total;
}

test("triangulates a convex rectangle into two area-matching triangles", () => {
  const outline = [[0, 0], [10, 0], [10, 5], [0, 5]];
  const result = triangulateSimplePolygon(outline);

  assert.equal(result.indices.length, 6);
  assert.equal(result.signedArea, 50);
  assert.equal(sumTriangleArea(outline, result.indices), 50);
});

test("triangulates a concave polygon without changing its total area", () => {
  const outline = [[0, 0], [6, 0], [6, 6], [3, 2], [0, 6]];
  const result = triangulateSimplePolygon(outline);

  assert.equal(result.indices.length, (outline.length - 2) * 3);
  assert.equal(sumTriangleArea(outline, result.indices), Math.abs(result.signedArea));
});

test("supports clockwise and counter-clockwise vertex order", () => {
  const counterClockwise = [[0, 0], [8, 0], [8, 8], [0, 8]];
  const clockwise = [...counterClockwise].reverse();

  const a = triangulateSimplePolygon(counterClockwise);
  const b = triangulateSimplePolygon(clockwise);

  assert.equal(sumTriangleArea(counterClockwise, a.indices), 64);
  assert.equal(sumTriangleArea(clockwise, b.indices), 64);
  assert.ok(a.signedArea > 0);
  assert.ok(b.signedArea < 0);
});

test("rejects malformed, degenerate, repeated-edge and self-intersecting outlines", () => {
  assert.throws(() => triangulateSimplePolygon([[0, 0], [1, 1]]), /at least three/);
  assert.throws(() => triangulateSimplePolygon([[0, 0], [1, 0], [NaN, 1]]), /finite/);
  assert.throws(() => triangulateSimplePolygon([[0, 0], [1, 0], [1, 0], [0, 1]]), /repeated adjacent/);
  assert.throws(() => triangulateSimplePolygon([[0, 0], [2, 2], [0, 2], [2, 0]]), /non-zero|self-intersect/);
  assert.throws(() => triangulateSimplePolygon([[0, 0], [1, 1], [2, 2]]), /non-zero/);
});


function polygonArea(outline) {
  let twiceArea = 0;
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];
    twiceArea += a[0] * b[1] - b[0] * a[1];
  }
  return twiceArea / 2;
}

test("all authored surface-region outlines are simple and triangulatable", () => {
  const surfaceRegions = WORLD_REGIONS.filter(region =>
    !region.underground && Array.isArray(region.outline)
  );

  assert.equal(surfaceRegions.length, 4);

  for (const region of surfaceRegions) {
    const result = triangulateSimplePolygon(region.outline);
    assert.equal(
      result.indices.length,
      (region.outline.length - 2) * 3,
      region.id
    );
    assert.ok(
      Math.abs(Math.abs(result.signedArea) - Math.abs(polygonArea(region.outline))) < 1e-7,
      region.id
    );
    assert.ok(
      Math.abs(sumTriangleArea(region.outline, result.indices) - Math.abs(result.signedArea)) < 1e-7,
      region.id
    );
    for (let i = 0; i < result.indices.length; i += 3) {
      const a = region.outline[result.indices[i]];
      const b = region.outline[result.indices[i + 1]];
      const c = region.outline[result.indices[i + 2]];
      const probes = [
        [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3],
        [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
        [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2],
        [(c[0] + a[0]) / 2, (c[1] + a[1]) / 2]
      ];
      for (const [x, z] of probes) {
        assert.ok(
          isPointInRegionPolygon(x, z, region.outline),
          `${region.id}: triangle probe (${x}, ${z}) must remain inside its authored outline`
        );
      }
    }
  }
});
