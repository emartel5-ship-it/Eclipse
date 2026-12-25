import test from "node:test";
import assert from "node:assert/strict";
import { sampleTerrainHeight } from "./terrain-grid.js";

const bounds = { width: 2, depth: 2 };

test("shape-preserving terrain interpolation reproduces planar ground exactly", () => {
  const plane = [
    [-5, -3, -1],
    [-2, 0, 2],
    [1, 3, 5]
  ];

  for (const [x, z] of [
    [-0.85, -0.7], [-0.4, 0.2], [0.25, 0.4], [0.8, 0.9]
  ]) {
    const actual = sampleTerrainHeight(plane, x, z, bounds);
    const expected = 2 * x + 3 * z;
    assert.ok(Math.abs(actual - expected) < 1e-10,
      `planar sample at (${x}, ${z}) should remain exact; got ${actual}`);
  }
});

test("shape-preserving interpolation passes exactly through every authored grid point", () => {
  const heightmap = [
    [12, 18, 21, 19],
    [15, 24, 29, 22],
    [17, 20, 34, 27],
    [14, 19, 25, 31]
  ];
  const width = 3;
  const depth = 3;

  for (let row = 0; row < heightmap.length; row++) {
    for (let column = 0; column < heightmap[row].length; column++) {
      const x = (column / (heightmap[row].length - 1) - 0.5) * width;
      const z = (row / (heightmap.length - 1) - 0.5) * depth;
      assert.equal(
        sampleTerrainHeight(heightmap, x, z, { width, depth }),
        heightmap[row][column]
      );
    }
  }
});

test("interpolation stays within the local four-corner elevation range", () => {
  const heightmap = [
    [10, 12, 18, 17],
    [11, 16, 25, 20],
    [9, 14, 22, 19],
    [7, 12, 16, 15]
  ];
  const width = 3;
  const depth = 3;

  for (let row = 0; row < heightmap.length - 1; row++) {
    for (let column = 0; column < heightmap[0].length - 1; column++) {
      const corners = [
        heightmap[row][column],
        heightmap[row][column + 1],
        heightmap[row + 1][column],
        heightmap[row + 1][column + 1]
      ];
      const minimum = Math.min(...corners);
      const maximum = Math.max(...corners);

      for (let stepZ = 1; stepZ < 10; stepZ++) {
        for (let stepX = 1; stepX < 10; stepX++) {
          const x = ((column + stepX / 10) /
            (heightmap[0].length - 1) - 0.5) * width;
          const z = ((row + stepZ / 10) /
            (heightmap.length - 1) - 0.5) * depth;
          const sample = sampleTerrainHeight(heightmap, x, z, { width, depth });
          assert.ok(sample >= minimum - 1e-9 && sample <= maximum + 1e-9,
            `sample ${sample} escaped local range [${minimum}, ${maximum}]`);
        }
      }
    }
  }
});

test("interpolated slope remains continuous across an authored grid line", () => {
  const heightmap = [
    [0, 2, 7, 9],
    [1, 4, 8, 11],
    [3, 5, 10, 12],
    [4, 7, 11, 15]
  ];
  const width = 3;
  const depth = 3;
  const z = 0.2;
  const epsilon = 1e-4;
  const left = sampleTerrainHeight(heightmap, -epsilon, z, { width, depth });
  const center = sampleTerrainHeight(heightmap, 0, z, { width, depth });
  const right = sampleTerrainHeight(heightmap, epsilon, z, { width, depth });
  const leftSlope = (center - left) / epsilon;
  const rightSlope = (right - center) / epsilon;

  assert.ok(Math.abs(leftSlope - rightSlope) < 0.02,
    `grid-line slope jump should be small; left=${leftSlope}, right=${rightSlope}`);
});

test("terrain interpolation rejects invalid and out-of-bounds samples", () => {
  const heightmap = [[0, 1], [2, 3]];
  assert.equal(sampleTerrainHeight(heightmap, NaN, 0, bounds), null);
  assert.equal(sampleTerrainHeight(heightmap, 1.01, 0, bounds), null);
  assert.equal(sampleTerrainHeight(heightmap, 0, -1.01, bounds), null);
  assert.equal(sampleTerrainHeight([[0, Infinity], [2, 3]], 0, 0, bounds), null);
});

test("heightmap validation cache never hides edits to mutable grids", () => {
  const heightmap = [[0, 1], [2, 3]];
  assert.equal(sampleTerrainHeight(heightmap, 0, 0, bounds), 1.5);
  heightmap[0][1] = Infinity;
  assert.equal(sampleTerrainHeight(heightmap, 0, 0, bounds), null);
});

test("heightmap validation rejects sparse rows instead of treating holes as heights", () => {
  const heightmap = [[0, , 1], [2, 3, 4]];
  assert.equal(sampleTerrainHeight(heightmap, 0, 0, bounds), null);
});
