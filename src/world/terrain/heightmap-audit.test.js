import test from "node:test";
import assert from "node:assert/strict";
import { ANCIENT_FOREST_TERRAIN } from "./ancient-forest-heightmap.js";
import { HIGHLANDS_TERRAIN } from "./highlands-heightmap.js";
import { FORGOTTEN_KINGDOM_TERRAIN } from "./forgotten-kingdom-heightmap.js";
import { ECLIPSE_SANCTUARY_TERRAIN } from "./eclipse-sanctuary-heightmap.js";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";

const HEIGHTMAPS = [
  ANCIENT_FOREST_TERRAIN,
  HIGHLANDS_TERRAIN,
  FORGOTTEN_KINGDOM_TERRAIN,
  ECLIPSE_SANCTUARY_TERRAIN
];

test("each authored region has a complete finite heightmap with matching metadata", () => {
  for (const terrain of HEIGHTMAPS) {
    assert.ok(terrain.rows >= 17, terrain.id + " rows");
    assert.ok(terrain.columns >= 17, terrain.id + " columns");
    assert.equal(terrain.heightmap.length, terrain.rows, terrain.id);
    assert.ok(Object.isFrozen(terrain.heightmap), terrain.id + " heightmap frozen");

    for (const [rowIndex, row] of terrain.heightmap.entries()) {
      assert.equal(row.length, terrain.columns,
        terrain.id + " row " + rowIndex + " width");
      assert.ok(Object.isFrozen(row), terrain.id + " row " + rowIndex + " frozen");
      for (const [columnIndex, height] of row.entries()) {
        assert.ok(Number.isFinite(height),
          terrain.id + " sample " + rowIndex + "," + columnIndex);
      }
    }
  }
});

test("heightmap spacing metadata exactly spans its declared dimensions", () => {
  for (const terrain of HEIGHTMAPS) {
    assert.ok(Number.isFinite(terrain.width) && terrain.width > 0, terrain.id);
    assert.ok(Number.isFinite(terrain.depth) && terrain.depth > 0, terrain.id);
    assert.ok(Number.isFinite(terrain.centerX), terrain.id);
    assert.ok(Number.isFinite(terrain.centerZ), terrain.id);
    assert.equal(
      terrain.sampleSpacingX * (terrain.columns - 1),
      terrain.width,
      terrain.id + " horizontal spacing"
    );
    assert.equal(
      terrain.sampleSpacingZ * (terrain.rows - 1),
      terrain.depth,
      terrain.id + " vertical spacing"
    );
  }
});

test("authored heightmaps have region-appropriate elevation ranges", () => {
  const ranges = new Map(HEIGHTMAPS.map(terrain => {
    const values = terrain.heightmap.flat();
    return [terrain.id, {
      minimum: Math.min(...values),
      maximum: Math.max(...values)
    }];
  }));

  assert.ok(ranges.get("ancient-forest").minimum >= 0);
  assert.ok(ranges.get("ancient-forest").maximum < 100);
  assert.ok(ranges.get("highlands").maximum >= 600);
  assert.ok(ranges.get("forgotten-kingdom").maximum >= 120);
  assert.ok(ranges.get("eclipse-sanctuary").maximum >= 170);
});


test("authored heightmap slopes stay within the broad-landform design limit", () => {
  const maximumAllowedGradient = 1.5;

  for (const terrain of HEIGHTMAPS) {
    let maximumGradient = 0;

    for (let row = 0; row < terrain.rows; row++) {
      for (let column = 0; column < terrain.columns; column++) {
        const height = terrain.heightmap[row][column];

        if (column + 1 < terrain.columns) {
          const gradient = Math.abs(
            terrain.heightmap[row][column + 1] - height
          ) / terrain.sampleSpacingX;
          maximumGradient = Math.max(maximumGradient, gradient);
        }

        if (row + 1 < terrain.rows) {
          const gradient = Math.abs(
            terrain.heightmap[row + 1][column] - height
          ) / terrain.sampleSpacingZ;
          maximumGradient = Math.max(maximumGradient, gradient);
        }
      }
    }

    assert.ok(
      maximumGradient <= maximumAllowedGradient,
      terrain.id + " maximum adjacent-cell gradient " + maximumGradient
    );
  }
});


test("Northwatch is a genuinely high summit above the western gateway foothills", () => {
  const northwatch = sampleFixedTerrainAt(1120, -1510);
  const gateway = sampleFixedTerrainAt(260, -650);

  assert.ok(northwatch, "Northwatch must be sampled from the live Highlands terrain");
  assert.ok(gateway, "the western gateway foothills must be sampled from live terrain");
  assert.equal(northwatch.regionId, "highlands");
  assert.equal(gateway.regionId, "highlands");
  assert.ok(northwatch.terrainHeight > 700,
    "the live Northwatch summit should rise above 700 terrain-height units");
  assert.ok(northwatch.terrainHeight - gateway.terrainHeight > 450,
    "Northwatch should stand substantially above its western foothill approach");
});
