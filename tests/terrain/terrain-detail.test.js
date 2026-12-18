import test from "node:test";
import assert from "node:assert/strict";
import { sampleAuthoredTerrainDetail } from "../../src/world/terrain/terrain-detail.js";

test("Highlands hanging valley is a connected low corridor", () => {
  const center = sampleAuthoredTerrainDetail("highlands", 1600, -1240);
  const flank = sampleAuthoredTerrainDetail("highlands", 1600, -1080);
  const farSlope = sampleAuthoredTerrainDetail("highlands", 1840, -1240);

  assert.ok(Number.isFinite(center));
  assert.ok(center < flank, "valley floor should sit below its adjacent flank");
  assert.ok(center < farSlope, "valley floor should sit below the outer mountain slope");
});

test("Highlands hanging valley wall and central bench add broad relief", () => {
  const wall = sampleAuthoredTerrainDetail("highlands", 1900, -1450);
  const nearbySlope = sampleAuthoredTerrainDetail("highlands", 1900, -1300);
  const bench = sampleAuthoredTerrainDetail("highlands", 1000, -990);
  const benchEdge = sampleAuthoredTerrainDetail("highlands", 1000, -850);

  assert.ok(wall > nearbySlope, "valley wall should rise above the adjacent slope");
  assert.ok(bench > benchEdge, "the broad valley bench should be raised above its edge");
});

test("new Highlands landforms remain finite and deterministic", () => {
  for (const [x, z] of [[1300, -1090], [1600, -1240], [1900, -1450], [1000, -990]]) {
    const first = sampleAuthoredTerrainDetail("highlands", x, z);
    const second = sampleAuthoredTerrainDetail("highlands", x, z);
    assert.ok(Number.isFinite(first));
    assert.equal(first, second);
  }
});
