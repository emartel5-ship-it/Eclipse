import test from "node:test";
import assert from "node:assert/strict";
import { sampleRidgedMountainSignal } from "./mountain-noise.js";

test("ridged mountain signal is deterministic and finite across the Highlands", () => {
  const points = [[220,-1820],[650,-1660],[1080,-1510],[1510,-1260],[1810,-920],[520,-780]];
  for (const [x,z] of points) {
    const value = sampleRidgedMountainSignal(x,z);
    assert.ok(Number.isFinite(value));
    assert.ok(value >= 0 && value <= 1);
    assert.equal(value, sampleRidgedMountainSignal(x,z));
  }
  assert.ok(new Set(points.map(([x,z]) => sampleRidgedMountainSignal(x,z))).size > 2,
    "ridge detail should vary spatially rather than return a constant height");
});
