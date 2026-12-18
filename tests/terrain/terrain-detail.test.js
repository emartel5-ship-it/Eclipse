import test from "node:test";
import assert from "node:assert/strict";
import { sampleAuthoredTerrainDetail } from "../../src/world/terrain/terrain-detail.js";
import { sampleFixedTerrainAt } from "../../src/world/terrain/fixed-terrain-sampler.js";

test("Highlands hanging valley is a connected low corridor", () => {
  // Test near the valley's lower confluence, where the authored trough is
  // not masked by the Northwatch summit shoulder farther north-east.
  const center = sampleAuthoredTerrainDetail("highlands", 1300, -1090);
  const southFlank = sampleAuthoredTerrainDetail("highlands", 1263, -1183);
  const northFlank = sampleAuthoredTerrainDetail("highlands", 1337, -997);

  assert.ok(Number.isFinite(center));
  assert.ok(center < southFlank, "valley floor should sit below its southern flank");
  assert.ok(center < northFlank, "valley floor should sit below its northern flank");
});

test("Highlands hanging valley wall and central bench add broad relief", () => {
  const wall = sampleAuthoredTerrainDetail("highlands", 1800, -1300);
  const nearbySlope = sampleAuthoredTerrainDetail("highlands", 1883, -1245);
  const bench = sampleAuthoredTerrainDetail("highlands", 900, -980);
  const benchEdge = sampleAuthoredTerrainDetail("highlands", 900, -1080);

  assert.ok(wall > nearbySlope, "valley wall should rise above the adjacent slope");
  assert.ok(bench > benchEdge, "the broad valley bench should be raised above its edge");
});

test("new Highlands landforms remain finite and deterministic", () => {
  for (const [x, z] of [[1300, -1090], [1600, -1240], [1800, -1300], [900, -980]]) {
    const first = sampleAuthoredTerrainDetail("highlands", x, z);
    const second = sampleAuthoredTerrainDetail("highlands", x, z);
    assert.ok(Number.isFinite(first));
    assert.equal(first, second);
  }
});

test("Broken Pass drains through a connected western outlet ravine", () => {
  const outletFloor = sampleAuthoredTerrainDetail("highlands", 370, -630);
  const outletShoulder = sampleAuthoredTerrainDetail("highlands", 370, -550);
  const lowerFan = sampleAuthoredTerrainDetail("highlands", 255, -555);

  assert.ok(outletFloor < outletShoulder,
    "the outlet floor should sit below its adjacent foothill shoulder");
  assert.ok(Number.isFinite(lowerFan),
    "the outlet fan should produce a finite terrain contribution");
});

test("Broken Pass outlet relief is present in the authoritative live terrain sampler", () => {
  const outlet = sampleFixedTerrainAt(370, -630);
  const shoulder = sampleFixedTerrainAt(370, -550);

  assert.ok(outlet, "the outlet corridor should belong to the Highlands surface");
  assert.ok(shoulder, "the adjacent shoulder should belong to the Highlands surface");
  assert.ok(outlet.terrainHeight < shoulder.terrainHeight,
    "the live terrain should preserve a lower outlet corridor");
});

test("Ancient Forest river has a broad floodplain and lower inner channel", () => {
  const channel = sampleAuthoredTerrainDetail("ancient-forest", -520, 820);
  const bank = sampleAuthoredTerrainDetail("ancient-forest", -588, 761);
  const liveChannel = sampleFixedTerrainAt(-520, 820);
  const liveBank = sampleFixedTerrainAt(-588, 761);

  assert.ok(channel < bank,
    "the inner river channel should sit below its broad floodplain bank");
  assert.ok(liveChannel && liveBank,
    "both channel and bank should be sampled from the live forest terrain");
  assert.ok(liveChannel.terrainHeight < liveBank.terrainHeight,
    "the live forest terrain should retain the lower river channel");
});

test("Forgotten Kingdom western gate cut forms a lower approach into the village terrace", () => {
  const cut = sampleAuthoredTerrainDetail("forgotten-kingdom", 410, 600);
  const shoulder = sampleAuthoredTerrainDetail("forgotten-kingdom", 410, 680);
  const liveCut = sampleFixedTerrainAt(410, 600);
  const liveShoulder = sampleFixedTerrainAt(410, 680);

  assert.ok(cut < shoulder,
    "the gate approach floor should sit below its adjacent shoulder");
  assert.ok(liveCut && liveShoulder,
    "the approach and shoulder should both belong to the live Kingdom terrain");
  assert.ok(liveCut.terrainHeight < liveShoulder.terrainHeight,
    "the live terrain should preserve the lower western gate approach");
});

test("Crownkeep's eastern shoulder connects into the southern ridge", () => {
  const spur = sampleAuthoredTerrainDetail("forgotten-kingdom", 1530, 1390);
  const flank = sampleAuthoredTerrainDetail("forgotten-kingdom", 1600, 1330);

  assert.ok(Number.isFinite(spur));
  assert.ok(spur > flank,
    "the rounded Crownkeep spur should rise above its adjacent flank");
});
