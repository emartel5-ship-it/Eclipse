import test from "node:test";
import assert from "node:assert/strict";
import {
  isValidTransitionLandformDefinition,
  sampleTransitionLandformAt
} from "./transition-landform-sampler.js";

const TEST_LANDFORM = Object.freeze({
  fromRegionId: "highlands",
  toRegionId: "ancient-forest",
  centerline: [[0, 0], [100, 0]],
  halfWidth: 10,
  stations: [
    {
      progress: 0,
      crossSection: [
        { offset: -10, height: 104 },
        { offset: 0, height: 100 },
        { offset: 10, height: 104 }
      ]
    },
    {
      progress: 1,
      crossSection: [
        { offset: -10, height: 84 },
        { offset: 0, height: 80 },
        { offset: 10, height: 84 }
      ]
    }
  ]
});

test("authored transition landform validates complete longitudinal and lateral stations", () => {
  assert.equal(isValidTransitionLandformDefinition(TEST_LANDFORM), true);
  assert.equal(isValidTransitionLandformDefinition({
    ...TEST_LANDFORM,
    stations: TEST_LANDFORM.stations.slice(0, 1)
  }), false);
});

test("transition landform interpolates a continuous downhill channel and raised banks", () => {
  const start = sampleTransitionLandformAt(0, 0, TEST_LANDFORM);
  const middle = sampleTransitionLandformAt(50, 0, TEST_LANDFORM);
  const end = sampleTransitionLandformAt(100, 0, TEST_LANDFORM);
  const middleBank = sampleTransitionLandformAt(50, 10, TEST_LANDFORM);

  assert.equal(start.terrainHeight, 100);
  assert.equal(middle.terrainHeight, 90);
  assert.equal(end.terrainHeight, 80);
  assert.equal(middleBank.terrainHeight, 94);
  assert.equal(middle.heightSource, "authored-transition-cross-sections");
  assert.equal(middle.fromRegionId, "highlands");
  assert.equal(middle.toRegionId, "ancient-forest");
});

test("transition landform rejects points outside the authored corridor", () => {
  assert.equal(sampleTransitionLandformAt(50, 10.1, TEST_LANDFORM), null);
  assert.equal(sampleTransitionLandformAt(50, 0, null), null);
  assert.equal(sampleTransitionLandformAt(Number.NaN, 0, TEST_LANDFORM), null);
});

test("transition landform rejects inconsistent stations and missing endpoint coverage", () => {
  const mismatched = {
    ...TEST_LANDFORM,
    stations: [
      TEST_LANDFORM.stations[0],
      {
        progress: 1,
        crossSection: [
          { offset: -10, height: 84 },
          { offset: 2, height: 80 },
          { offset: 10, height: 84 }
        ]
      }
    ]
  };
  const incomplete = {
    ...TEST_LANDFORM,
    stations: [
      { ...TEST_LANDFORM.stations[0], progress: 0.1 },
      TEST_LANDFORM.stations[1]
    ]
  };

  assert.equal(isValidTransitionLandformDefinition(mismatched), false);
  assert.equal(isValidTransitionLandformDefinition(incomplete), false);
  assert.equal(sampleTransitionLandformAt(50, 0, mismatched), null);
});

test("optional gorge bank relief creates rounded shoulders and a shallow channel cut", () => {
  const relieved = {
    ...TEST_LANDFORM,
    bankRelief: {
      leftShoulderOffset: -7,
      rightShoulderOffset: 7,
      leftShoulderAmplitude: 3,
      rightShoulderAmplitude: 2.5,
      shoulderWidth: 2.5,
      channelDepth: 0.8,
      channelWidth: 2
    }
  };
  const baseline = sampleTransitionLandformAt(50, 0, TEST_LANDFORM);
  const channel = sampleTransitionLandformAt(50, 0, relieved);
  const leftShoulder = sampleTransitionLandformAt(50, -7, relieved);
  const rightShoulder = sampleTransitionLandformAt(50, 7, relieved);
  const leftBaseline = sampleTransitionLandformAt(50, -7, TEST_LANDFORM);
  const rightBaseline = sampleTransitionLandformAt(50, 7, TEST_LANDFORM);

  assert.ok(channel.terrainHeight < baseline.terrainHeight);
  assert.ok(leftShoulder.terrainHeight > leftBaseline.terrainHeight + 2.9);
  assert.ok(rightShoulder.terrainHeight > rightBaseline.terrainHeight + 2.4);

  const start = sampleTransitionLandformAt(0, 0, relieved);
  const end = sampleTransitionLandformAt(100, 0, relieved);
  assert.equal(start.terrainHeight, 100);
  assert.equal(end.terrainHeight, 80);
});

test("invalid optional bank-relief settings fail safely", () => {
  const malformed = {
    ...TEST_LANDFORM,
    bankRelief: { shoulderWidth: 0 }
  };
  assert.equal(sampleTransitionLandformAt(50, 0, malformed), null);
});
