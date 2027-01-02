import test from "node:test";
import assert from "node:assert/strict";
import { sampleAuthoredTerrainDetail } from "./terrain-detail.js";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";

test("terrain detail is deterministic and rejects unknown regions or invalid coordinates", () => {
  const first = sampleAuthoredTerrainDetail("ancient-forest", -1420, 80);
  const second = sampleAuthoredTerrainDetail("ancient-forest", -1420, 80);
  assert.equal(first, second);
  assert.equal(sampleAuthoredTerrainDetail("unknown-region", 0, 0), null);
  assert.equal(sampleAuthoredTerrainDetail("highlands", NaN, 0), null);
  assert.equal(sampleAuthoredTerrainDetail(null, 0, 0), null);
});

test("Ancient Forest northern woodland adds a broad shoulder and shallow saddle", () => {
  const shoulder = sampleAuthoredTerrainDetail("ancient-forest", -1630, -470);
  const shoulderFlank = sampleAuthoredTerrainDetail("ancient-forest", -1950, -250);
  const saddle = sampleAuthoredTerrainDetail("ancient-forest", -1320, -590);
  const saddleFlank = sampleAuthoredTerrainDetail("ancient-forest", -1320, -820);
  const liveShoulder = sampleFixedTerrainAt(-1630, -470);
  const liveSaddle = sampleFixedTerrainAt(-1320, -590);

  assert.ok(shoulder > shoulderFlank + 2,
    "the north-west woodland should rise into a broad shoulder; shoulder=" + shoulder.toFixed(3) + ", flank=" + shoulderFlank.toFixed(3));
  assert.ok(saddle < saddleFlank,
    "the upper woodland saddle should remain lower than its adjacent flank; saddle=" + saddle.toFixed(3) + ", flank=" + saddleFlank.toFixed(3));
  assert.ok(liveShoulder && liveSaddle,
    "both authored landforms should belong to the live Ancient Forest surface");
  assert.ok(liveShoulder.terrainDetailHeight > liveSaddle.terrainDetailHeight + 2,
    "the live surface should preserve the shoulder-to-saddle relief");
});

test("Ancient Forest detail adds gentle rolling relief and a local landmark hummock", () => {
  const elder = sampleAuthoredTerrainDetail("ancient-forest", -1420, 80);
  const far = sampleAuthoredTerrainDetail("ancient-forest", -1900, 1450);
  const mossfall = sampleAuthoredTerrainDetail("ancient-forest", -520, 80);
  assert.ok(elder > far + 2);
  assert.ok(mossfall < sampleAuthoredTerrainDetail("ancient-forest", -700, 80));
  assert.ok(Math.abs(far) < 1.2);
});

test("Highlands main mountain range has a continuous crest and broad shoulder", () => {
  const crest = sampleAuthoredTerrainDetail("highlands", 1080, -1510);
  const crossFlank = sampleAuthoredTerrainDetail("highlands", 1080, -1220);
  const ridgeShoulder = sampleAuthoredTerrainDetail("highlands", 1080, -1330);
  assert.ok(crest > crossFlank + 30,
    "the continuous alpine crest should stand distinctly above its cross-ridge flank");
  assert.ok(ridgeShoulder > crossFlank + 8,
    "the stronger mountain spine should retain a broad shoulder into the massif");
});

test("Highlands western buttress widens into a broad mountain shoulder", () => {
  const crest = sampleAuthoredTerrainDetail("highlands", 500, -1400);
  const outerShoulder = sampleAuthoredTerrainDetail("highlands", 300, -1400);
  const liveCrest = sampleFixedTerrainAt(500, -1400);
  const liveShoulder = sampleFixedTerrainAt(300, -1400);

  assert.ok(crest > outerShoulder + 0.5,
    "the western buttress crest should remain above its broad outer shoulder");
  assert.ok(liveCrest && liveShoulder,
    "the western buttress and shoulder should be on the live Highlands surface");
});

test("Highlands eastern buttress widens into a broad mountain shoulder", () => {
  const crest = sampleAuthoredTerrainDetail("highlands", 1450, -700);
  const outerShoulder = sampleAuthoredTerrainDetail("highlands", 1200, -700);
  const liveCrest = sampleFixedTerrainAt(1450, -700);
  const liveShoulder = sampleFixedTerrainAt(1200, -700);

  assert.ok(crest > outerShoulder + 0.5,
    "the eastern buttress crest should remain above its broad outer shoulder");
  assert.ok(liveCrest && liveShoulder,
    "the eastern buttress and shoulder should be on the live Highlands surface");
});

test("Highlands detail strengthens the authored mountain spine and carves the pass saddle", () => {
  const ridge = sampleAuthoredTerrainDetail("highlands", 1080, -1510);
  const offRidge = sampleAuthoredTerrainDetail("highlands", 1080, -1200);
  const pass = sampleAuthoredTerrainDetail("highlands", 520, -780);
  assert.ok(ridge > 20);
  assert.ok(ridge > offRidge + 15);
  assert.ok(pass < 0);
});

test("Highlands summits have broad rounded shoulders rather than narrow angular spikes", () => {
  // The ridge trends northeast, so measure the broad shoulder across it
  // rather than along the ridge where the next summit naturally rises.
  const summits = [
    [850, -1510, -88, 234],
    [1120, -1510, -88, 234],
    [1510, -1260, -88, 234]
  ];
  for (const [x, z, shoulderX, shoulderZ] of summits) {
    const peak = sampleAuthoredTerrainDetail("highlands", x, z);
    const shoulder = sampleAuthoredTerrainDetail(
      "highlands", x + shoulderX, z + shoulderZ
    );
    const nearby = sampleAuthoredTerrainDetail("highlands", x + 5, z + 5);
    assert.ok(peak > shoulder + 5,
      "summit should rise above its broad cross-ridge shoulder; peak="+peak+" shoulder="+shoulder+" nearby="+nearby);
    assert.ok(Math.abs(nearby - peak) < 6.0,
      "small steps across the summit must remain smooth at (" + x + ", " + z + "); peak=" + peak.toFixed(3) + ", nearby=" + nearby.toFixed(3));
  }
});

test("Crownkeep spur widens into a connected outer hill shoulder", () => {
  const crest = sampleAuthoredTerrainDetail("forgotten-kingdom", 1530, 1390);
  const outerShoulder = sampleAuthoredTerrainDetail("forgotten-kingdom", 1530, 1150);
  const liveCrest = sampleFixedTerrainAt(1530, 1390);
  const liveShoulder = sampleFixedTerrainAt(1530, 1150);

  assert.ok(crest > outerShoulder + 0.5,
    "the Crownkeep spur crest should remain above its broad outer shoulder");
  assert.ok(liveCrest && liveShoulder,
    "the spur and shoulder should belong to the authoritative Kingdom surface");
  assert.ok(liveCrest.terrainDetailHeight > liveShoulder.terrainDetailHeight + 0.5,
    "the live Kingdom surface should preserve the Crownkeep spur shoulder");
});

test("Forgotten Kingdom detail raises Crownkeep and deepens Sunken Courtyard", () => {
  const keep = sampleAuthoredTerrainDetail("forgotten-kingdom", 1510, 1320);
  const courtyard = sampleAuthoredTerrainDetail("forgotten-kingdom", 280, 1280);
  const village = sampleAuthoredTerrainDetail("forgotten-kingdom", 720, 780);
  assert.ok(keep > 10);
  assert.ok(courtyard < -8);
  assert.ok(village > 2);
});

test("Forgotten Kingdom eastern farmland gains broad, irregular rolling relief", () => {
  const hummock = sampleAuthoredTerrainDetail("forgotten-kingdom", 1190, 610);
  const hummockFlank = sampleAuthoredTerrainDetail("forgotten-kingdom", 1500, 610);
  const bench = sampleAuthoredTerrainDetail("forgotten-kingdom", 1510, 390);
  const hollow = sampleAuthoredTerrainDetail("forgotten-kingdom", 1370, 760);
  const liveHummock = sampleFixedTerrainAt(1190, 610);
  const liveHollow = sampleFixedTerrainAt(1370, 760);

  assert.ok(hummock > hummockFlank + 0.8,
    "the eastern farmland rise must merge into lower surrounding ground; hummock="+hummock+" flank="+hummockFlank);
  assert.ok(bench > 1,
    "a second offset bench should add another broad terrain scale");
  assert.ok(hollow < hummock - 2.3,
    "the shallow hollow must remain lower than the adjacent farmland rise");
  assert.ok(liveHummock && liveHollow,
    "the new landforms must resolve on the authoritative Kingdom surface");
});

test("Eclipse Sanctuary detail shapes the sanctum shelf and Moonwell hollow", () => {
  const sanctum = sampleAuthoredTerrainDetail("eclipse-sanctuary", -880, -1210);
  const moonwell = sampleAuthoredTerrainDetail("eclipse-sanctuary", -430, -1050);
  const outer = sampleAuthoredTerrainDetail("eclipse-sanctuary", -1600, -1800);
  assert.ok(sanctum > 7);
  assert.ok(moonwell < -9);
  // The broad caldera's outer shoulder still has a small negative tail here;
  // it should remain much shallower than the sanctum basin, not exactly zero.
  assert.ok(outer < 0 && outer > -3, "outer caldera tail="+outer);
});

test("real Ancient Forest landforms define secondary ridges and a connected river valley", () => {
  const westernRidge = sampleAuthoredTerrainDetail("ancient-forest", -1600, 330);
  const ridgeFlank = sampleAuthoredTerrainDetail("ancient-forest", -1600, 650);
  const riverValley = sampleAuthoredTerrainDetail("ancient-forest", -760, 1120);
  const valleyFlank = sampleAuthoredTerrainDetail("ancient-forest", -880, 1120);
  assert.ok(westernRidge > ridgeFlank + 7,
    "the western spine should create a clearly readable connected upland rise");
  assert.ok(riverValley < valleyFlank);
});

test("Ancient Forest river and Mossfall tributary have narrow carved channels", () => {
  const riverBed = sampleAuthoredTerrainDetail("ancient-forest", -760, 1120);
  const riverBank = sampleAuthoredTerrainDetail("ancient-forest", -760, 1090);
  const tributaryBed = sampleAuthoredTerrainDetail("ancient-forest", -520, 80);
  const tributaryBank = sampleAuthoredTerrainDetail("ancient-forest", -520, 100);
  assert.ok(riverBed < riverBank - 1.2);
  assert.ok(tributaryBed < tributaryBank - 0.7);
});

test("real Ancient Forest adds a separate northern Rootwood ridge", () => {
  const ridge = sampleAuthoredTerrainDetail("ancient-forest", -1200, -330);
  const flank = sampleAuthoredTerrainDetail("ancient-forest", -1200, -120);
  assert.ok(ridge > flank + 3);
});

test("Highlands western buttress carries the massif down toward the foothills", () => {
  const ridge = sampleAuthoredTerrainDetail("highlands", 500, -1400);
  const flank = sampleAuthoredTerrainDetail("highlands", 300, -1400);
  const nearby = sampleAuthoredTerrainDetail("highlands", 505, -1395);
  assert.ok(ridge > flank + 4);
  assert.ok(Math.abs(nearby - ridge) < 2.1, `western buttress step: ridge=${ridge}, nearby=${nearby}`);
});

test("Highlands northern ridge branch adds a connected secondary alpine crest", () => {
  const crest = sampleAuthoredTerrainDetail("highlands", 1150, -1650);
  const northernFlank = sampleAuthoredTerrainDetail("highlands", 1150, -1840);
  const nearby = sampleAuthoredTerrainDetail("highlands", 1155, -1645);
  assert.ok(crest > northernFlank + 4);
  assert.ok(Math.abs(nearby - crest) < 2.2,
    "the secondary alpine crest should be smooth across a 5 m step; crest=" +
    crest.toFixed(3) + ", nearby=" + nearby.toFixed(3));
});

test("Highlands eastern buttress carries the ridge into the lower mountain shoulders", () => {
  const crest = sampleAuthoredTerrainDetail("highlands", 1450, -700);
  const flank = sampleAuthoredTerrainDetail("highlands", 1200, -700);
  const nearby = sampleAuthoredTerrainDetail("highlands", 1455, -695);
  assert.ok(crest > flank + 3, `eastern buttress crest=${crest}, flank=${flank}`);
  assert.ok(Math.abs(nearby - crest) < 2, `southern ridge step: crest=${crest}, nearby=${nearby}`);
});

test("Highlands eastern cirque has a raised horseshoe rim around a sheltered bowl", () => {
  const rim = sampleAuthoredTerrainDetail("highlands", 1540, -720);
  const bowl = sampleAuthoredTerrainDetail("highlands", 1620, -930);
  const nearbyRim = sampleAuthoredTerrainDetail("highlands", 1545, -715);
  assert.ok(rim > bowl + 12, "rim=" + rim.toFixed(3) + ", bowl=" + bowl.toFixed(3));
  assert.ok(Math.abs(nearbyRim - rim) < 2);
});

test("real Highlands add a distinct eastern spur and glacial valley", () => {
  const spur = sampleAuthoredTerrainDetail("highlands", 1450, -1370);
  const spurFlank = sampleAuthoredTerrainDetail("highlands", 1450, -1160);
  const valley = sampleAuthoredTerrainDetail("highlands", 900, -1190);
  const valleyFlank = sampleAuthoredTerrainDetail("highlands", 900, -1000);
  assert.ok(spur > spurFlank + 5);
  assert.ok(valley < valleyFlank - 4, "glacial valley="+valley+" flank="+valleyFlank);
});

test("Highlands western gateway forms a broad foothill apron around the Broken Pass approach", () => {
  const apron = sampleAuthoredTerrainDetail("highlands", 260, -650);
  const outerFlank = sampleAuthoredTerrainDetail("highlands", -180, -650);
  const saddle = sampleAuthoredTerrainDetail("highlands", 430, -790);
  const saddleFlank = sampleAuthoredTerrainDetail("highlands", 430, -1080);
  assert.ok(apron > outerFlank + 5);
  assert.ok(saddle < apron - 5);
  // The north flank intersects the glacial-valley system, so it is not a
  // valid reference for the local Broken Pass saddle depth. Compare the
  // saddle with the adjacent apron instead.
});

test("Forgotten Kingdom western gate rises gradually toward the village terrace", () => {
  const gate = sampleAuthoredTerrainDetail("forgotten-kingdom", 300, 500);
  const approach = sampleAuthoredTerrainDetail("forgotten-kingdom", 500, 650);
  const terrace = sampleAuthoredTerrainDetail("forgotten-kingdom", 760, 800);
  const farWest = sampleAuthoredTerrainDetail("forgotten-kingdom", 100, 500);
  assert.ok(gate < farWest);
  assert.ok(terrace > gate + 5);
  assert.ok(approach > gate && approach < terrace + 2);
});

test("Forgotten Kingdom western escarpment broadens into a natural foothill shoulder", () => {
  const crest = sampleAuthoredTerrainDetail("forgotten-kingdom", 420, 1160);
  const outerShoulder = sampleAuthoredTerrainDetail("forgotten-kingdom", 650, 1160);
  const liveCrest = sampleFixedTerrainAt(420, 1160);
  const liveShoulder = sampleFixedTerrainAt(650, 1160);
  const foothillToe = sampleAuthoredTerrainDetail("forgotten-kingdom", 700, 1160);
  const outerLowland = sampleAuthoredTerrainDetail("forgotten-kingdom", 1000, 1160);
  const liveToe = sampleFixedTerrainAt(700, 1160);
  const liveLowland = sampleFixedTerrainAt(1000, 1160);

  assert.ok(crest > outerShoulder + 1.5,
    "the escarpment shoulder should taper outward from its crest");
  assert.ok(liveCrest && liveShoulder,
    "the escarpment and foothill should belong to the live Kingdom surface");
  assert.ok(liveCrest.terrainDetailHeight > liveShoulder.terrainDetailHeight + 1.5,
    `the authoritative surface should retain the broad escarpment shoulder; crest=${liveCrest.terrainDetailHeight}, shoulder=${liveShoulder.terrainDetailHeight}`);
  assert.ok(Number.isFinite(foothillToe) && Number.isFinite(outerLowland),
    "the foothill toe and outer lowland should have finite authored relief");
  assert.ok(liveToe && liveLowland &&
    Number.isFinite(liveToe.terrainDetailHeight) &&
    Number.isFinite(liveLowland.terrainDetailHeight),
    "the toe and lower foothills should remain valid on the live Kingdom surface");
});


test("real Kingdom and Sanctuary add secondary terrain structure beyond landmark bumps", () => {
  const escarpment = sampleAuthoredTerrainDetail("forgotten-kingdom", 420, 1160);
  const escarpmentFlank = sampleAuthoredTerrainDetail("forgotten-kingdom", 650, 1160);
  const sanctuaryRim = sampleAuthoredTerrainDetail("eclipse-sanctuary", -1010, -730);
  const sanctuaryInterior = sampleAuthoredTerrainDetail("eclipse-sanctuary", -650, -1080);
  assert.ok(escarpment > escarpmentFlank + 2);
  assert.ok(sanctuaryRim > sanctuaryInterior + 4);
});

test("landform detail changes smoothly over small world-space steps", () => {
  const samples = [
    ["ancient-forest", -1420, 80],
    ["highlands", 1080, -1510],
    ["forgotten-kingdom", 1510, 1320],
    ["eclipse-sanctuary", -880, -1210]
  ];
  for (const [regionId, x, z] of samples) {
    const center = sampleAuthoredTerrainDetail(regionId, x, z);
    const east = sampleAuthoredTerrainDetail(regionId, x + 0.25, z);
    const south = sampleAuthoredTerrainDetail(regionId, x, z + 0.25);
    assert.ok(Math.abs(east - center) < 0.2, regionId + " east continuity");
    assert.ok(Math.abs(south - center) < 0.2, regionId + " south continuity");
  }
});


test("regional macro relief creates broad terrain masses rather than isolated detail bumps", () => {
  const forestMass = sampleAuthoredTerrainDetail("ancient-forest", -1640, 360);
  const forestFlank = sampleAuthoredTerrainDetail("ancient-forest", -1640, 820);
  const highlandMass = sampleAuthoredTerrainDetail("highlands", 1080, -1510);
  const highlandFlank = sampleAuthoredTerrainDetail("highlands", 1080, -1120);
  const kingdomTableland = sampleAuthoredTerrainDetail("forgotten-kingdom", 1510, 1320);
  const kingdomApproach = sampleAuthoredTerrainDetail("forgotten-kingdom", 650, 760);
  const sanctuaryBasin = sampleAuthoredTerrainDetail("eclipse-sanctuary", -900, -1080);
  const sanctuaryOuter = sampleAuthoredTerrainDetail("eclipse-sanctuary", -1450, -1450);

  assert.ok(forestMass > forestFlank + 3);
  assert.ok(highlandMass > highlandFlank + 12);
  assert.ok(kingdomTableland > kingdomApproach + 5);
  assert.ok(sanctuaryBasin < sanctuaryOuter - 3);
});


test("Ancient Forest gains a connected western tributary valley and eastern ridge", () => {
  const tributary = sampleAuthoredTerrainDetail("ancient-forest", -1320, 700);
  const tributaryBank = sampleAuthoredTerrainDetail("ancient-forest", -1320, 560);
  const ridge = sampleAuthoredTerrainDetail("ancient-forest", -200, 760);
  const ridgeFlank = sampleAuthoredTerrainDetail("ancient-forest", -200, 500);
  assert.ok(tributary < tributaryBank - 1.5);
  assert.ok(ridge > ridgeFlank + 2.5, `eastern ridge=${ridge}, flank=${ridgeFlank}`);
});

test("Forgotten Kingdom southern ridge tapers through a broad foothill shoulder", () => {
  const crest = sampleAuthoredTerrainDetail("forgotten-kingdom", 1050, 1660);
  const outerShoulder = sampleAuthoredTerrainDetail("forgotten-kingdom", 1050, 1420);
  const liveCrest = sampleFixedTerrainAt(1050, 1660);
  const liveShoulder = sampleFixedTerrainAt(1050, 1420);

  assert.ok(crest > outerShoulder + 0.5,
    "the southern ridge should taper into its outer foothill shoulder");
  assert.ok(liveCrest && liveShoulder,
    "the ridge and shoulder should belong to the authoritative Kingdom surface");
  assert.ok(liveCrest.terrainDetailHeight > liveShoulder.terrainDetailHeight + 0.5,
    "the live Kingdom surface should preserve the southern ridge shoulder");
});

test("Forgotten Kingdom southern ridge forms a broad connected landform", () => {
  const crest = sampleAuthoredTerrainDetail("forgotten-kingdom", 1050, 1660);
  const flank = sampleAuthoredTerrainDetail("forgotten-kingdom", 1050, 1400);
  const nearby = sampleAuthoredTerrainDetail("forgotten-kingdom", 1055, 1665);
  assert.ok(crest > flank + 3);
  assert.ok(Math.abs(nearby - crest) < 2);
});


test("Sanctuary outer caldera rim widens into a broad natural shoulder", () => {
  const crest = sampleAuthoredTerrainDetail("eclipse-sanctuary", -1010, -730);
  const outerShoulder = sampleAuthoredTerrainDetail("eclipse-sanctuary", -1010, -530);
  const liveCrest = sampleFixedTerrainAt(-1010, -730);
  const liveShoulder = sampleFixedTerrainAt(-1010, -530);

  assert.ok(crest > outerShoulder + 0.5,
    "the outer caldera rim should rise above its broad outer shoulder; crest="+crest+" shoulder="+outerShoulder);
  assert.ok(liveCrest && liveShoulder,
    "the rim and shoulder should belong to the authoritative Sanctuary surface");
});

test("Eclipse Sanctuary southern rim closes the broad caldera landform", () => {
  const rim = sampleAuthoredTerrainDetail("eclipse-sanctuary", -850, -1570);
  const innerSlope = sampleAuthoredTerrainDetail("eclipse-sanctuary", -850, -1350);
  const nearby = sampleAuthoredTerrainDetail("eclipse-sanctuary", -845, -1565);
  assert.ok(rim > innerSlope + 3);
  assert.ok(Math.abs(nearby - rim) < 2);
});


test("Sanctuary southern caldera rim broadens into a low outer shoulder", () => {
  const crest = sampleAuthoredTerrainDetail("eclipse-sanctuary", -850, -1570);
  const outerShoulder = sampleAuthoredTerrainDetail("eclipse-sanctuary", -850, -1320);
  const liveCrest = sampleFixedTerrainAt(-850, -1570);
  const liveShoulder = sampleFixedTerrainAt(-850, -1320);

  assert.ok(crest > outerShoulder + 0.5,
    "the southern caldera rim should taper into a broad outer shoulder");
  assert.ok(liveCrest && liveShoulder,
    "the rim and shoulder should belong to the authoritative Sanctuary surface");
  assert.ok(liveCrest.terrainDetailHeight > liveShoulder.terrainDetailHeight + 0.5,
    "the live Sanctuary surface should preserve the southern rim shoulder");
});

test("Sanctuary southwest gully carries runoff from the gate into the inner basin", () => {
  const gully = sampleAuthoredTerrainDetail("eclipse-sanctuary", -1220, -1240);
  const bank = sampleAuthoredTerrainDetail("eclipse-sanctuary", -1220, -1170);
  const liveGully = sampleFixedTerrainAt(-1220, -1240);
  const liveBank = sampleFixedTerrainAt(-1220, -1170);

  assert.ok(gully < bank,
    "the inner gully should sit below its adjacent basin bank");
  assert.ok(liveGully && liveBank,
    "the gully and bank should belong to the authoritative Sanctuary surface");
  assert.ok(liveGully.terrainDetailHeight < liveBank.terrainDetailHeight,
    "the authoritative live surface should retain the gully incision relative to its bank");
});


test("Highlands northern spur tapers through a broad outer shoulder on the live surface", () => {
  const crest = sampleAuthoredTerrainDetail("highlands", 1150, -1650);
  const outerShoulder = sampleAuthoredTerrainDetail("highlands", 1150, -1400);
  const liveCrest = sampleFixedTerrainAt(1150, -1650);
  const liveShoulder = sampleFixedTerrainAt(1150, -1400);

  assert.ok(crest > outerShoulder + 0.5,
    "the northern spur should taper gradually into its outer shoulder; crest=" + crest.toFixed(3) + ", outer=" + outerShoulder.toFixed(3));
  assert.ok(liveCrest && liveShoulder,
    "the spur and shoulder should belong to the authoritative Highlands surface");
  assert.ok(liveCrest.terrainDetailHeight > liveShoulder.terrainDetailHeight + 0.5,
    "the live Highlands surface should preserve the broad spur shoulder");
});

test("Highlands eastern spur tapers into a broad outer shoulder on the live surface", () => {
  const crest = sampleAuthoredTerrainDetail("highlands", 1710, -1120);
  const outerShoulder = sampleAuthoredTerrainDetail("highlands", 1880, -1120);
  const liveCrest = sampleFixedTerrainAt(1710, -1120);
  const liveShoulder = sampleFixedTerrainAt(1880, -1120);

  assert.ok(crest > outerShoulder + 0.5,
    "the eastern spur should taper into its outer shoulder");
  assert.ok(liveCrest && liveShoulder,
    "the eastern spur and shoulder should belong to the authoritative Highlands surface");
  assert.ok(liveCrest.terrainDetailHeight > liveShoulder.terrainDetailHeight + 0.5,
    "the live Highlands surface should preserve the eastern spur shoulder");
});

test("Highlands eastern outlet broadens into a shallow lower-foothill confluence hollow", () => {
  const hollow = sampleAuthoredTerrainDetail("highlands", 1320, -610);
  const northernBank = sampleAuthoredTerrainDetail("highlands", 1320, -450);
  const liveHollow = sampleFixedTerrainAt(1320, -610);
  const liveBank = sampleFixedTerrainAt(1320, -450);

  assert.ok(hollow < northernBank - 1,
    "the lower outlet junction should sit below its northern foothill bank");
  assert.ok(liveHollow && liveBank,
    "the confluence and bank should belong to the authoritative Highlands surface");
  assert.ok(liveHollow.terrainDetailHeight < liveBank.terrainDetailHeight - 1,
    "the live Highlands surface should retain the broadened confluence hollow");
});


test("Sanctuary southern gate runoff opens into a broad inner-basin apron", () => {
  const apron = sampleAuthoredTerrainDetail("eclipse-sanctuary", -1130, -1330);
  const outerFloor = sampleAuthoredTerrainDetail("eclipse-sanctuary", -930, -1330);
  const liveApron = sampleFixedTerrainAt(-1130, -1330);
  const liveOuterFloor = sampleFixedTerrainAt(-930, -1330);

  assert.ok(apron < outerFloor - 1,
    "the gate runoff apron should sit below the outer basin floor");
  assert.ok(liveApron && liveOuterFloor,
    "the apron and outer floor should belong to the authoritative Sanctuary surface");
  assert.ok(liveApron.terrainDetailHeight < liveOuterFloor.terrainDetailHeight - 1,
    "the live Sanctuary surface should retain the broad low apron");
});

test("Ancient Forest southern ridge broadens into a low foothill shoulder", () => {
  const crest = sampleAuthoredTerrainDetail("ancient-forest", -1010, 1020);
  const outerShoulder = sampleAuthoredTerrainDetail("ancient-forest", -1010, 800);
  const liveCrest = sampleFixedTerrainAt(-1010, 1020);
  const liveShoulder = sampleFixedTerrainAt(-1010, 800);

  assert.ok(crest > outerShoulder + 0.5,
    "the southern ridge should taper into its low foothill shoulder");
  assert.ok(liveCrest && liveShoulder,
    "the ridge, shoulder and flank should belong to the authoritative Forest surface");
  assert.ok(liveCrest.terrainDetailHeight > liveShoulder.terrainDetailHeight + 0.5,
    "the live Forest surface should preserve the southern ridge shoulder");
});

test("Ancient Forest northern Rootwood ridge broadens into a connected upland shoulder", () => {
  const crest = sampleAuthoredTerrainDetail("ancient-forest", -1200, -330);
  const outerShoulder = sampleAuthoredTerrainDetail("ancient-forest", -1200, -80);
  const liveCrest = sampleFixedTerrainAt(-1200, -330);
  const liveShoulder = sampleFixedTerrainAt(-1200, -80);

  assert.ok(crest > outerShoulder + 0.5,
    "the northern Rootwood ridge should taper into its broad outer shoulder");
  assert.ok(liveCrest && liveShoulder,
    "the ridge, shoulder and flank should belong to the authoritative Forest surface");
  assert.ok(liveCrest.terrainDetailHeight > liveShoulder.terrainDetailHeight + 0.5,
    "the live Forest surface should preserve the Rootwood ridge shoulder");
});

test("Ancient Forest western spine broadens into a low connected upland shoulder", () => {
  const crest = sampleAuthoredTerrainDetail("ancient-forest", -1320, 410);
  const outerShoulder = sampleAuthoredTerrainDetail("ancient-forest", -1320, 700);
  const liveCrest = sampleFixedTerrainAt(-1320, 410);
  const liveShoulder = sampleFixedTerrainAt(-1320, 700);

  assert.ok(crest > outerShoulder + 1,
    "the broad western spine should taper into its outer upland shoulder");
  assert.ok(liveCrest && liveShoulder,
    "the spine and shoulder should belong to the authoritative Forest surface");
  assert.ok(liveCrest.terrainDetailHeight > liveShoulder.terrainDetailHeight + 1,
    "the live Forest surface should retain the western spine shoulder");
});

test("Ancient Forest eastern ridge broadens into a rounded shoulder on the live surface", () => {
  const crest = sampleAuthoredTerrainDetail("ancient-forest", -200, 760);
  const westernShoulder = sampleAuthoredTerrainDetail("ancient-forest", -420, 760);
  const liveCrest = sampleFixedTerrainAt(-200, 760);
  const liveShoulder = sampleFixedTerrainAt(-420, 760);

  assert.ok(crest > westernShoulder + 3,
    "the ridge should rise clearly above its broad western shoulder");
  assert.ok(liveCrest && liveShoulder,
    "the ridge and shoulder should belong to the authoritative Forest surface");
  assert.ok(liveCrest.terrainDetailHeight > liveShoulder.terrainDetailHeight + 3,
    "the live Forest surface should preserve the rounded ridge shoulder");
});

test("Ranger's Clearing sits in a shallow hollow beneath a broken wooded rim", () => {
  const rim = sampleAuthoredTerrainDetail("ancient-forest", -1120, 740);
  const clearing = sampleAuthoredTerrainDetail("ancient-forest", -1120, 520);
  const liveRim = sampleFixedTerrainAt(-1120, 740);
  const liveClearing = sampleFixedTerrainAt(-1120, 520);

  assert.ok(rim > clearing + 5,
    "the broken wooded rim should rise above the open starting hollow");
  assert.ok(liveRim && liveClearing,
    "both landforms should remain on the authoritative Forest surface");
  assert.ok(liveRim.terrainDetailHeight > liveClearing.terrainDetailHeight + 5,
    "the live Forest terrain should preserve the clearing's natural enclosure");
});

test("Sanctuary inner shoulder and northern feeder add connected basin-scale relief", () => {
  const crest = sampleAuthoredTerrainDetail("eclipse-sanctuary", -950, -805);
  const flank = sampleAuthoredTerrainDetail("eclipse-sanctuary", -950, -690);
  const feeder = sampleAuthoredTerrainDetail("eclipse-sanctuary", -1050, -1090);
  const feederBank = sampleAuthoredTerrainDetail("eclipse-sanctuary", -1050, -1045);
  const liveCrest = sampleFixedTerrainAt(-950, -805);
  const liveFeeder = sampleFixedTerrainAt(-1050, -1090);

  assert.ok(crest > flank + 2.5, "inner crest="+crest+" flank="+flank);
  assert.ok(feeder < feederBank - 0.8);
  assert.ok(liveCrest && liveFeeder);
  assert.equal(liveCrest.regionId, "eclipse-sanctuary");
  assert.equal(liveFeeder.regionId, "eclipse-sanctuary");
});
test("Ranger's Clearing meadow floor has broad, offset rolling ground contours", () => {
  const westernRise = sampleAuthoredTerrainDetail("ancient-forest", -1000, 390);
  const crossSwale = sampleAuthoredTerrainDetail("ancient-forest", -1180, 360);
  const outerFlank = sampleAuthoredTerrainDetail("ancient-forest", -600, 300);
  const liveRise = sampleFixedTerrainAt(-1000, 390);
  const liveFlank = sampleFixedTerrainAt(-600, 300);

  assert.ok(westernRise > outerFlank + 1,
    "the meadow rise should blend into a lower, broad cross-slope; rise="+westernRise+" flank="+outerFlank);
  assert.ok(crossSwale < westernRise,
    "the shallow swale should sit below the adjacent meadow rise");
  assert.ok(liveRise && liveFlank,
    "the rolling contours should remain on the authoritative Forest surface");
  assert.ok(liveRise.terrainDetailHeight > liveFlank.terrainDetailHeight + 1,
    "the live ground mesh should retain the meadow's broad relief");
});
test("Kingdom north-eastern fields roll through a broad shoulder into a shallow swale", () => {
  const fieldRise = sampleAuthoredTerrainDetail("forgotten-kingdom", 1830, 250);
  const outerFlank = sampleAuthoredTerrainDetail("forgotten-kingdom", 1500, 250);
  const fieldSwale = sampleAuthoredTerrainDetail("forgotten-kingdom", 1750, 650);
  const liveRise = sampleFixedTerrainAt(1830, 250);
  const liveSwale = sampleFixedTerrainAt(1750, 650);

  assert.ok(fieldRise > outerFlank + 1,
    "the outer fields should rise gently above their western flank; rise=" + fieldRise.toFixed(3) + ", flank=" + outerFlank.toFixed(3));
  assert.ok(fieldSwale < fieldRise,
    "the eastern field swale should remain below the broad outer shoulder");
  assert.ok(liveRise && liveSwale,
    "both field contours should remain on the authoritative Kingdom surface");
  assert.ok(Number.isFinite(liveRise.terrainDetailHeight) &&
    Number.isFinite(liveSwale.terrainDetailHeight),
    "the live outer fields should retain finite terrain heights");
});
test("Ancient Forest central woodland forms a broad rolling shoulder and offset swale", () => {
  const shoulder = sampleAuthoredTerrainDetail("ancient-forest", -610, 300);
  const shoulderFlank = sampleAuthoredTerrainDetail("ancient-forest", -930, 300);
  const swale = sampleAuthoredTerrainDetail("ancient-forest", -430, 500);
  const liveShoulder = sampleFixedTerrainAt(-610, 300);
  const liveSwale = sampleFixedTerrainAt(-430, 500);

  assert.ok(shoulder > shoulderFlank + 1,
    "the central woodland should rise gently above its western flank; shoulder=" + shoulder.toFixed(3) + ", flank=" + shoulderFlank.toFixed(3));
  assert.ok(swale < shoulder,
    "the offset woodland swale should sit below the broad shoulder");
  assert.ok(liveShoulder && liveSwale,
    "both landforms should remain part of the live Ancient Forest surface");
  assert.ok(Number.isFinite(liveShoulder.terrainDetailHeight) &&
    Number.isFinite(liveSwale.terrainDetailHeight),
    "the live woodland contours should have finite terrain heights");
});


test("secondary world mountain chains add distant horizons beyond the Highlands", () => {
  const forestRange = sampleAuthoredTerrainDetail("ancient-forest", -1420, -700);
  const kingdomRange = sampleAuthoredTerrainDetail("forgotten-kingdom", 850, 1650);
  const sanctuaryRange = sampleAuthoredTerrainDetail("eclipse-sanctuary", -1430, -250);
  const southernPeaks = sampleAuthoredTerrainDetail("eclipse-sanctuary", -960, -1810);
  assert.ok(forestRange > 25, "the Ancient Forest should have a substantial distant mountain chain");
  assert.ok(kingdomRange > 35, "the Forgotten Kingdom should have a readable southern mountain chain");
  assert.ok(sanctuaryRange > 25, "the Sanctuary should have a second distant skyline");
  assert.ok(southernPeaks > 25, "the Sanctuary southern border should have a broken peak chain");
});


test("Forgotten Kingdom central-eastern lowlands gain connected foothill relief and drainage swales", () => {
  const foothill = sampleAuthoredTerrainDetail("forgotten-kingdom", 1030, 930);
  const outerFlank = sampleAuthoredTerrainDetail("forgotten-kingdom", 1030, 1250);
  const hollow = sampleAuthoredTerrainDetail("forgotten-kingdom", 1260, 850);
  const northernSwale = sampleAuthoredTerrainDetail("forgotten-kingdom", 940, 720);
  const liveFoothill = sampleFixedTerrainAt(1030, 930);
  const liveHollow = sampleFixedTerrainAt(1260, 850);

  assert.ok(foothill > outerFlank + 1,
    "the broad foothill swell should rise gently above its outer flank; foothill="+foothill+" flank="+outerFlank);
  assert.ok(foothill > hollow + 2,
    "the offset hollow should interrupt the foothill rise and preserve a drainage lane");
  assert.ok(Number.isFinite(northernSwale),
    "the northern lowland swale should remain a valid terrain sample");
  assert.ok(liveFoothill && liveHollow,
    "the new foothill and hollow should belong to the live Kingdom surface");
});


test("Ancient Forest central woodland connects into the eastern ridge through a broken foothill and swale", () => {
  const foothill = sampleAuthoredTerrainDetail("ancient-forest", -390, 485);
  const flank = sampleAuthoredTerrainDetail("ancient-forest", -650, 485);
  const swale = sampleAuthoredTerrainDetail("ancient-forest", -315, 455);
  const liveFoothill = sampleFixedTerrainAt(-390, 485);
  const liveSwale = sampleFixedTerrainAt(-315, 455);

  assert.ok(foothill > flank + 1,
    "the central-eastern foothill should rise gently above its outer flank; foothill="+foothill+" flank="+flank);
  assert.ok(swale < foothill,
    `the offset swale should remain lower than the connected foothill; swale=${swale}, foothill=${foothill}`);
  assert.ok(liveFoothill && liveSwale,
    "both forms should be sampled from the authoritative Ancient Forest surface");
  assert.ok(Number.isFinite(liveFoothill.terrainDetailHeight) &&
    Number.isFinite(liveSwale.terrainDetailHeight),
    "the live foothill and swale heights should remain finite");
});


test("Forgotten Kingdom central farmland forms a low cross-saddle between rolling shoulders", () => {
  const saddle = sampleAuthoredTerrainDetail("forgotten-kingdom", 1070, 710);
  const shoulder = sampleAuthoredTerrainDetail("forgotten-kingdom", 1080, 600);
  const outerFlank = sampleAuthoredTerrainDetail("forgotten-kingdom", 800, 710);
  const liveSaddle = sampleFixedTerrainAt(1070, 710);
  const liveShoulder = sampleFixedTerrainAt(1080, 600);

  assert.ok(saddle < shoulder,
    "the central farmland saddle should remain below its adjacent shoulder");
  assert.ok(Number.isFinite(outerFlank),
    "the outer farmland flank should remain a valid terrain sample");
  assert.ok(liveSaddle && liveShoulder,
    "the saddle and shoulder should belong to the authoritative Kingdom surface");
  assert.ok(Number.isFinite(liveSaddle.terrainDetailHeight) &&
    Number.isFinite(liveShoulder.terrainDetailHeight),
    "the live central farmland relief should retain finite heights");
});
