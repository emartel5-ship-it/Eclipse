import test from "node:test";
import assert from "node:assert/strict";
import { sampleTerrainMicrorelief } from "./terrain-microrelief.js";

test("terrain microrelief is deterministic and bounded", () => {
  for (const [x, z] of [[0, 0], [-1120, 520], [875, -1050], [1999, 1999]]) {
    const first = sampleTerrainMicrorelief(x, z);
    assert.equal(sampleTerrainMicrorelief(x, z), first);
    assert.ok(Number.isFinite(first));
    assert.ok(Math.abs(first) <= 1.5);
  }
});

test("terrain microrelief remains continuous across nearby world samples", () => {
  for (const [x, z] of [[-1120, 520], [875, -1050], [-430, -1050]]) {
    const center = sampleTerrainMicrorelief(x, z);
    for (const [dx, dz] of [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]]) {
      assert.ok(
        Math.abs(sampleTerrainMicrorelief(x + dx, z + dz) - center) < 0.02,
        "nearby samples must not create visible height steps"
      );
    }
  }
});

test("terrain microrelief does not depend on biome or chunk ownership", () => {
  const sharedWorldPoint = [-875, -1000];
  const first = sampleTerrainMicrorelief(...sharedWorldPoint);
  const second = sampleTerrainMicrorelief(...sharedWorldPoint);
  assert.equal(first, second);
});
