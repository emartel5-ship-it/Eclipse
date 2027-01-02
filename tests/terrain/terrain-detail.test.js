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
  assert.ok(center < northFlank, `valley floor should sit below its northern flank; center=${center}, northFlank=${northFlank}`);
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

test("Ancient Forest southern river outlet opens into a lower alluvial apron", () => {
  const outlet = sampleAuthoredTerrainDetail("ancient-forest", -1120, 1420);
  const bank = sampleAuthoredTerrainDetail("ancient-forest", -1120, 1260);
  // The authored river endpoint lies on the Forest's southern polygon edge.
  // Check the apron through the live sampler at an interior point instead.
  const liveOutlet = sampleFixedTerrainAt(-1250, 1250);
  const liveBank = sampleFixedTerrainAt(-1250, 1100);

  assert.ok(outlet < bank,
    "the river outlet apron should remain lower than its northern bank");
  assert.ok(liveOutlet && liveBank,
    "the outlet apron and comparison bank should both belong to the live Forest surface");
  assert.ok(liveOutlet.terrainHeight < liveBank.terrainHeight,
    "the live terrain should preserve the lower southern river outlet apron");
});

test("Ancient Forest western tributary widens into the main river confluence", () => {
  const confluence = sampleAuthoredTerrainDetail("ancient-forest", -760, 1120);
  const tributaryBank = sampleAuthoredTerrainDetail("ancient-forest", -850, 1120);
  const riverBank = sampleAuthoredTerrainDetail("ancient-forest", -690, 1190);
  const liveConfluence = sampleFixedTerrainAt(-760, 1120);
  const liveTributaryBank = sampleFixedTerrainAt(-850, 1120);
  const liveRiverBank = sampleFixedTerrainAt(-690, 1190);

  assert.ok(confluence < tributaryBank && confluence < riverBank,
    "the western confluence shelf should sit below both adjacent banks");
  assert.ok(liveConfluence && liveTributaryBank && liveRiverBank,
    "the confluence and both banks should belong to the live Forest surface");
  assert.ok(liveConfluence.terrainHeight < liveTributaryBank.terrainHeight &&
    liveConfluence.terrainHeight < liveRiverBank.terrainHeight,
    "the live terrain should preserve the lower western tributary confluence");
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
    `the rounded Crownkeep spur should rise above its adjacent flank (spur=${spur.toFixed(3)}, flank=${flank.toFixed(3)}, delta=${(spur - flank).toFixed(3)})`);
});

test("Sunken Courtyard has an asymmetric raised rim around its lower basin", () => {
  const basin = sampleAuthoredTerrainDetail("forgotten-kingdom", 280, 1280);
  const rim = sampleAuthoredTerrainDetail("forgotten-kingdom", 250, 1040);

  assert.ok(rim > basin + 4,
    "the broken courtyard rim should rise above the sunken basin");
});

test("Sunken Courtyard drains through a lower southern outlet notch", () => {
  const outlet = sampleAuthoredTerrainDetail("forgotten-kingdom", 500, 1460);
  const shoulder = sampleAuthoredTerrainDetail("forgotten-kingdom", 500, 1390);

  assert.ok(outlet < shoulder,
    `the outlet notch should sit below the adjacent southern shoulder (outlet=${outlet.toFixed(3)}, shoulder=${shoulder.toFixed(3)}, delta=${(shoulder - outlet).toFixed(3)})`);
});

test("Sunken Courtyard outlet continues as a lower foothill swale", () => {
  const outlet = sampleAuthoredTerrainDetail("forgotten-kingdom", 900, 1510);
  const shoulder = sampleAuthoredTerrainDetail("forgotten-kingdom", 900, 1430);
  const liveOutlet = sampleFixedTerrainAt(900, 1510);
  const liveShoulder = sampleFixedTerrainAt(900, 1430);
  const upperFan = sampleAuthoredTerrainDetail("forgotten-kingdom", 760, 1515);
  const upperBank = sampleAuthoredTerrainDetail("forgotten-kingdom", 760, 1435);
  const liveUpperFan = sampleFixedTerrainAt(760, 1515);
  const liveUpperBank = sampleFixedTerrainAt(760, 1435);

  assert.ok(outlet < shoulder,
    `the outlet swale should remain below its northern foothill shoulder (outlet=${outlet.toFixed(3)}, shoulder=${shoulder.toFixed(3)}, delta=${(shoulder - outlet).toFixed(3)})`);
  assert.ok(upperFan < upperBank,
    `the upper fan should remain below its northern bank (fan=${upperFan.toFixed(3)}, bank=${upperBank.toFixed(3)}, delta=${(upperBank - upperFan).toFixed(3)})`);
  assert.ok(liveOutlet && liveShoulder && liveUpperFan && liveUpperBank,
    "the outlet swale, fan and comparison banks should belong to the live Kingdom surface");
  assert.ok(liveOutlet.terrainHeight < liveShoulder.terrainHeight,
    "the live terrain should preserve the lower courtyard drainage corridor; outletBase=" + liveOutlet.baseHeightmapHeight.toFixed(3) + ", outletDetail=" + liveOutlet.terrainDetailHeight.toFixed(3) + ", outlet=" + liveOutlet.terrainHeight.toFixed(3) + ", shoulderBase=" + liveShoulder.baseHeightmapHeight.toFixed(3) + ", shoulderDetail=" + liveShoulder.terrainDetailHeight.toFixed(3) + ", shoulder=" + liveShoulder.terrainHeight.toFixed(3));
  assert.ok(liveUpperFan.terrainHeight < liveUpperBank.terrainHeight,
    "the live terrain should preserve the upper foothill drainage corridor");
});

test("Old Village and Sunken Courtyard are joined by a shallow approach", () => {
  const route = sampleAuthoredTerrainDetail("forgotten-kingdom", 400, 1170);
  const routeFlank = sampleAuthoredTerrainDetail("forgotten-kingdom", 400, 1100);
  const liveRoute = sampleFixedTerrainAt(400, 1170);
  const liveFlank = sampleFixedTerrainAt(400, 1100);

  assert.ok(route < routeFlank,
    "the approach should form a shallow lower corridor");
  assert.ok(liveRoute && liveFlank,
    "the approach and flank should both be part of the live Kingdom surface");
  assert.ok(liveRoute.terrainHeight < liveFlank.terrainHeight,
    "the live terrain should preserve the lower village-to-courtyard route");
});

test("Sanctuary southern gate forms a lower entry saddle through the caldera rim", () => {
  const gate = sampleAuthoredTerrainDetail("eclipse-sanctuary", -1170, -1410);
  const shoulder = sampleAuthoredTerrainDetail("eclipse-sanctuary", -1300, -1410);

  assert.ok(gate < shoulder,
    "the southern gate should sit below the adjacent caldera rim");
});

test("Sanctuary eastern basin bench adds a raised inner-wall shelf", () => {
  const bench = sampleAuthoredTerrainDetail("eclipse-sanctuary", -610, -870);
  const flank = sampleAuthoredTerrainDetail("eclipse-sanctuary", -690, -870);

  assert.ok(bench > flank,
    "the eastern basin bench should rise above its adjacent inner-wall flank");
});

test("Highlands western cirque is a raised-rim basin above the glacial trough", () => {
  const basin = sampleAuthoredTerrainDetail("highlands", 500, -1250);
  const rim = sampleAuthoredTerrainDetail("highlands", 500, -1440);
  const liveBasin = sampleFixedTerrainAt(500, -1250);
  const liveRim = sampleFixedTerrainAt(500, -1440);

  assert.ok(rim > basin + 5,
    "the western cirque rim should stand above its sheltered hollow");
  assert.ok(liveBasin && liveRim,
    "the western cirque must be inside the authoritative Highlands surface");
  assert.ok(liveRim.terrainHeight > liveBasin.terrainHeight,
    "the live heightfield should retain the western cirque relief");
});

test("Highlands western cirque outlet widens into a lower glacial confluence", () => {
  const confluence = sampleAuthoredTerrainDetail("highlands", 220, -960);
  const bank = sampleAuthoredTerrainDetail("highlands", 340, -960);
  const liveConfluence = sampleFixedTerrainAt(220, -960);
  const liveBank = sampleFixedTerrainAt(340, -960);

  assert.ok(confluence < bank,
    "the cirque outlet should widen into a lower confluence hollow");
  assert.ok(liveConfluence && liveBank,
    "the confluence and bank should belong to the live Highlands surface");
  assert.ok(liveConfluence.terrainDetailHeight < liveBank.terrainDetailHeight,
    "the authoritative surface should retain the confluence relief");
});


test("Highlands western cirque outlet joins the main glacial trough", () => {
  const outlet = sampleAuthoredTerrainDetail("highlands", 330, -1030);
  const shoulder = sampleAuthoredTerrainDetail("highlands", 400, -1030);
  const liveOutlet = sampleFixedTerrainAt(330, -1030);
  const liveShoulder = sampleFixedTerrainAt(400, -1030);

  assert.ok(outlet < shoulder,
    "the western cirque outlet should sit below its adjacent shoulder");
  assert.ok(liveOutlet && liveShoulder,
    "the outlet and shoulder should both belong to the live Highlands surface");
  assert.ok(liveOutlet.terrainHeight < liveShoulder.terrainHeight,
    "the live terrain should preserve the lower cirque outlet");
});

test("Eastern cirque drainage continues through the lower southern foothills", () => {
  const outlet = sampleAuthoredTerrainDetail("highlands", 1450, -560);
  const shoulder = sampleAuthoredTerrainDetail("highlands", 1450, -480);
  const liveOutlet = sampleFixedTerrainAt(1450, -560);
  const liveShoulder = sampleFixedTerrainAt(1450, -480);

  assert.ok(outlet < shoulder,
    "the eastern foothill outlet should sit below its southern shoulder");
  assert.ok(liveOutlet && liveShoulder,
    "the extended eastern drainage must remain inside the Highlands surface");
  assert.ok(liveOutlet.terrainHeight < liveShoulder.terrainHeight,
    "the live terrain should preserve the eastern foothill drainage");
});


test("Highlands southern spur has a broad connected shoulder", () => {
  const crest = sampleAuthoredTerrainDetail("highlands", 1060, -700);
  const outerFlank = sampleAuthoredTerrainDetail("highlands", 1060, -400);
  const liveCrest = sampleFixedTerrainAt(1060, -700);
  const liveFlank = sampleFixedTerrainAt(1060, -400);

  assert.ok(crest > outerFlank,
    "the southern spur shoulder should rise above its outer flank");
  assert.ok(liveCrest && liveFlank,
    "both southern spur samples should belong to the live Highlands surface");
});

test("Highlands north-east shoulder ridge forms a second connected outer spine", () => {
  const crest = sampleAuthoredTerrainDetail("highlands", 1740, -1370);
  const flank = sampleAuthoredTerrainDetail("highlands", 1850, -1370);

  assert.ok(crest > flank + 2,
    "the outer shoulder ridge should rise above its adjacent mountain flank");
});

 
test("Whispering Marsh spreads into a broad east-west wetland lowland", () => {
  const center = sampleAuthoredTerrainDetail("ancient-forest", -360, 760);
  const westBank = sampleAuthoredTerrainDetail("ancient-forest", -620, 760);
  const northBank = sampleAuthoredTerrainDetail("ancient-forest", -360, 930);
  const liveCenter = sampleFixedTerrainAt(-360, 760);
  const liveWestBank = sampleFixedTerrainAt(-620, 760);
  const liveNorthBank = sampleFixedTerrainAt(-360, 930);

  assert.ok(center < westBank,
    "the wetland lowland should extend east-west beyond its western bank");
  assert.ok(center < northBank,
    "the wetland lowland should sit below its northern edge");
  assert.ok(liveCenter && liveWestBank && liveNorthBank,
    "the marsh and its banks should belong to the authoritative Forest surface");
  assert.ok(liveCenter.terrainDetailHeight < liveWestBank.terrainDetailHeight);
  assert.ok(liveCenter.terrainDetailHeight < liveNorthBank.terrainDetailHeight);
});


test("Mossfall lower drainage connects into the Whispering Marsh basin", () => {
  const feeder = sampleAuthoredTerrainDetail("ancient-forest", -370, 500);
  const shoulder = sampleAuthoredTerrainDetail("ancient-forest", -440, 500);
  const liveFeeder = sampleFixedTerrainAt(-370, 500);
  const liveShoulder = sampleFixedTerrainAt(-440, 500);

  assert.ok(feeder < shoulder,
    "the marsh feeder should sit below its adjacent forest shoulder");
  assert.ok(liveFeeder && liveShoulder,
    "the feeder and shoulder should both belong to the live Forest surface");
  assert.ok(liveFeeder.terrainHeight < liveShoulder.terrainHeight,
    "the live terrain should preserve the lower Mossfall-to-marsh corridor");
});

test("Mossfall's marsh feeder blends into the main river at a broad confluence", () => {
  const confluence = sampleAuthoredTerrainDetail("ancient-forest", -360, 690);
  const feederBank = sampleAuthoredTerrainDetail("ancient-forest", -430, 690);
  const riverBank = sampleAuthoredTerrainDetail("ancient-forest", -300, 750);
  const liveConfluence = sampleFixedTerrainAt(-360, 690);
  const liveFeederBank = sampleFixedTerrainAt(-430, 690);
  const liveRiverBank = sampleFixedTerrainAt(-300, 750);

  assert.ok(confluence < feederBank && confluence < riverBank,
    `the confluence hollow should sit below both adjacent banks (confluence=${confluence.toFixed(3)}, feederBank=${feederBank.toFixed(3)}, riverBank=${riverBank.toFixed(3)}, feederDelta=${(feederBank-confluence).toFixed(3)}, riverDelta=${(riverBank-confluence).toFixed(3)})`);
  assert.ok(liveConfluence && liveFeederBank && liveRiverBank,
    "the confluence and both banks should belong to the live Forest surface");
  assert.ok(liveConfluence.terrainHeight < liveFeederBank.terrainHeight &&
    liveConfluence.terrainHeight < liveRiverBank.terrainHeight,
    "the live terrain should preserve the joined, lower confluence");
});
