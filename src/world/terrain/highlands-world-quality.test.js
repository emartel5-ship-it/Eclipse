import test from "node:test";
import assert from "node:assert/strict";
import {
  sampleAuthoredRegionTerrainAt,
  sampleFixedTerrainAt
} from "./fixed-terrain-sampler.js";
import {
  HIGHLANDS_APPROACH_ROUTE,
  getHighlandsApproachElevationProfile,
  getHighlandsApproachLength,
  getHighlandsApproachMaximumGrade
} from "./highlands-approach-route.js";

const finiteTerrain = (x, z, label) => {
  const sample = sampleFixedTerrainAt(x, z);
  assert.ok(sample, `${label} must belong to the authored surface`);
  assert.ok(Number.isFinite(sample.terrainHeight),
    `${label} must have a finite terrain elevation`);
  return sample;
};

test("Highlands landmarks resolve against their authored regional terrain", () => {
  const landmarks = [
    { name: "Northwatch Peak", x: 1120, z: -1510 },
    { name: "Broken Pass", x: 520, z: -780 }
  ];

  for (const landmark of landmarks) {
    const sample = finiteTerrain(landmark.x, landmark.z, landmark.name);
    assert.equal(sample.regionId, "highlands");
  }

  const peak = sampleAuthoredRegionTerrainAt("highlands", 1120, -1510);
  const pass = sampleAuthoredRegionTerrainAt("highlands", 520, -780);
  assert.ok(peak.terrainHeight > pass.terrainHeight + 100,
    "Northwatch Peak must remain substantially higher than Broken Pass");
});

test("Mossfall-to-Broken-Pass route remains a continuous authored crossing", () => {
  const profile = getHighlandsApproachElevationProfile(HIGHLANDS_APPROACH_ROUTE);
  assert.ok(profile, "the complete route must resolve against authored terrain");
  assert.equal(profile.length, HIGHLANDS_APPROACH_ROUTE.points.length);
  assert.ok(getHighlandsApproachLength(HIGHLANDS_APPROACH_ROUTE) > 1000,
    "the route should remain a substantial world-scale connection");

  for (let index = 1; index < profile.length; index++) {
    const previous = profile[index - 1];
    const current = profile[index];
    assert.ok(Number.isFinite(current.height));
    assert.ok(Math.hypot(current.x - previous.x, current.z - previous.z) > 0);
  }

  const bridgeSamples = profile.filter(point => point.surface === "bridge");
  assert.equal(bridgeSamples.length, 2);
  assert.ok(bridgeSamples.every(point =>
    point.source === "interpolated-bridge-deck"));
  assert.ok(Number.isFinite(getHighlandsApproachMaximumGrade(profile)));
});

test("the bridge landings meet their owning forest and highland terrain", () => {
  const western = HIGHLANDS_APPROACH_ROUTE.points.find(
    point => point.id === "north-woodland-switchback"
  );
  const eastern = HIGHLANDS_APPROACH_ROUTE.points.find(
    point => point.id === "eastern-bridge-landing"
  );
  const westSample = finiteTerrain(western.x, western.z, "western bridge approach");
  const eastSample = finiteTerrain(eastern.x, eastern.z, "eastern bridge landing");
  assert.equal(westSample.regionId, "ancient-forest");
  assert.equal(eastSample.regionId, "highlands");
});

test("Northwatch runoff forms a water-cut channel into the western cirque", () => {
  const channel = sampleAuthoredRegionTerrainAt("highlands", 900, -1490);
  const shoulder = sampleAuthoredRegionTerrainAt("highlands", 980, -1490);
  assert.ok(channel && shoulder);
  assert.ok(channel.terrainDetailHeight < shoulder.terrainDetailHeight - 2,
    "the runoff channel must sit below its adjacent shoulder");
});

test("western cirque side ravine joins the Northwatch runoff", () => {
  const channel = sampleAuthoredRegionTerrainAt("highlands", 635, -1365);
  const shoulder = sampleAuthoredRegionTerrainAt("highlands", 635, -1425);
  const confluence = sampleAuthoredRegionTerrainAt("highlands", 730, -1320);
  assert.ok(channel && shoulder && confluence);
  assert.ok(channel.terrainDetailHeight < shoulder.terrainDetailHeight - 1,
    "the side ravine must be lower than its adjacent cirque shoulder");
  assert.ok(confluence.terrainDetailHeight < shoulder.terrainDetailHeight,
    "the ravine junction must remain a broad low confluence");
});

test("authored Highlands relief is continuous across a coarse regional survey", () => {
  const minX = -150;
  const maxX = 1900;
  const minZ = -1900;
  const maxZ = -350;
  const spacing = 50;
  let validSamples = 0;
  let minimum = Infinity;
  let maximum = -Infinity;

  for (let z = minZ; z <= maxZ; z += spacing) {
    for (let x = minX; x <= maxX; x += spacing) {
      const sample = sampleFixedTerrainAt(x, z);
      if (!sample || sample.regionId !== "highlands") continue;
      validSamples++;
      minimum = Math.min(minimum, sample.terrainHeight);
      maximum = Math.max(maximum, sample.terrainHeight);
    }
  }

  assert.ok(validSamples > 250,
    "the Highlands survey should cover a broad connected landscape");
  assert.ok(maximum - minimum > 250,
    "the Highlands must retain mountain-scale vertical relief");
});


test("Broken Pass is framed by two connected mountain shoulders", () => {
  const northFlank = sampleAuthoredRegionTerrainAt("highlands", 540, -900);
  const southFlank = sampleAuthoredRegionTerrainAt("highlands", 520, -665);
  const saddle = sampleAuthoredRegionTerrainAt("highlands", 520, -790);
  assert.ok(northFlank && southFlank && saddle);
  assert.ok(northFlank.terrainDetailHeight > saddle.terrainDetailHeight + 4,
    "the northern mountain shoulder must rise above the pass crossing");
  assert.ok(southFlank.terrainDetailHeight > saddle.terrainDetailHeight + 4,
    "the southern mountain shoulder must rise above the pass crossing");
});


test("Broken Pass north tributary drains into the authored outlet", () => {
  const channel = sampleAuthoredRegionTerrainAt("highlands", 660, -870);
  const shoulder = sampleAuthoredRegionTerrainAt("highlands", 700, -820);
  const confluence = sampleAuthoredRegionTerrainAt("highlands", 520, -780);
  assert.ok(channel && shoulder && confluence);
  assert.ok(channel.terrainDetailHeight < shoulder.terrainDetailHeight - 1,
    "the tributary channel must sit below its adjacent shoulder");
  assert.ok(confluence.terrainDetailHeight < shoulder.terrainDetailHeight,
    "the tributary must join the lower Broken Pass outlet");
});


test("the central glacial valley drains continuously into the eastern foothills", () => {
  const upperChannel = sampleAuthoredRegionTerrainAt("highlands", 1370, -970);
  const lowerChannel = sampleAuthoredRegionTerrainAt("highlands", 1450, -620);
  const valleyShoulder = sampleAuthoredRegionTerrainAt("highlands", 1335, -835);
  const outlet = sampleAuthoredRegionTerrainAt("highlands", 1320, -610);
  assert.ok(upperChannel && lowerChannel && valleyShoulder && outlet);
  assert.ok(upperChannel.terrainDetailHeight < valleyShoulder.terrainDetailHeight,
    "the upper drainage channel must sit below its flanking valley shoulder");
  assert.ok(lowerChannel.terrainDetailHeight < valleyShoulder.terrainDetailHeight,
    "the lower drainage channel must remain below its valley shoulder");
  assert.ok(outlet.terrainDetailHeight < valleyShoulder.terrainDetailHeight,
    "the drainage corridor must resolve into the eastern foothill outlet");
});


test("the eastern drainage corridor has two authored valley flanks", () => {
  const channel = sampleAuthoredRegionTerrainAt("highlands", 1435, -845);
  const westernFlank = sampleAuthoredRegionTerrainAt("highlands", 1335, -835);
  const easternFlank = sampleAuthoredRegionTerrainAt("highlands", 1570, -850);
  assert.ok(channel && westernFlank && easternFlank);
  assert.ok(westernFlank.terrainDetailHeight > channel.terrainDetailHeight + 2,
    "the western valley flank must rise above the drainage floor");
  assert.ok(easternFlank.terrainDetailHeight > channel.terrainDetailHeight + 2,
    "the eastern valley flank must rise above the drainage floor");
});

test("the lower southeast foothills retain a raised southern spine above the outlet", () => {
  const southernSpine = sampleAuthoredRegionTerrainAt("highlands", 1350, -455);
  const outlet = sampleAuthoredRegionTerrainAt("highlands", 1320, -610);
  assert.ok(southernSpine && outlet);
  assert.ok(southernSpine.terrainDetailHeight > outlet.terrainDetailHeight + 3,
    "the southern foothill spine must rise above the open drainage outlet");
});

test("the eastern outlet continues as an authored channel into the lower foothill fan", () => {
  const channel = sampleAuthoredRegionTerrainAt("highlands", 1250, -430);
  // Sample across the channel, perpendicular to its authored south-west to
  // north-east course. A point farther downstream is still on the channel
  // and is not a valid bank comparison.
  const adjacentBank = sampleAuthoredRegionTerrainAt("highlands", 1305, -407);
  const fanOutlet = sampleAuthoredRegionTerrainAt("highlands", 1190, -245);
  const fanShoulder = sampleAuthoredRegionTerrainAt("highlands", 1270, -245);
  assert.ok(channel && adjacentBank && fanOutlet && fanShoulder);
  assert.ok(channel.terrainDetailHeight < adjacentBank.terrainDetailHeight - 1,
    "the lower foothill channel must remain below its adjacent bank");
  assert.ok(fanOutlet.terrainDetailHeight < fanShoulder.terrainDetailHeight - 1,
    "the outlet must open into a lower fan floor rather than end abruptly");
});

test("the lower foothill channel remains incised along its full authored course", () => {
  const stations = [
    { x: 1290, z: -525, bankX: 1330, bankZ: -510 },
    { x: 1250, z: -430, bankX: 1290, bankZ: -415 },
    { x: 1210, z: -335, bankX: 1250, bankZ: -320 }
  ];
  for (const station of stations) {
    const channel = sampleAuthoredRegionTerrainAt("highlands", station.x, station.z);
    const bank = sampleAuthoredRegionTerrainAt(
      "highlands", station.bankX, station.bankZ
    );
    assert.ok(channel && bank, "each channel station and bank must be on authored terrain");
    assert.ok(channel.terrainDetailHeight < bank.terrainDetailHeight - 0.5,
      "the channel must remain below its neighboring bank throughout the fan");
  }
});
