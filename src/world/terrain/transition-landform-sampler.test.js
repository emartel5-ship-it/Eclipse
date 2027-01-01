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

test("optional gorge bank relief creates rounded shoulders without changing the river bed", () => {
  const relieved = {
    ...TEST_LANDFORM,
    bankRelief: {
      leftShoulderOffset: -7,
      rightShoulderOffset: 7,
      leftShoulderAmplitude: 3,
      rightShoulderAmplitude: 2.5,
      shoulderWidth: 2.5,
    }
  };
  const baseline = sampleTransitionLandformAt(50, 0, TEST_LANDFORM);
  const channel = sampleTransitionLandformAt(50, 0, relieved);
  const leftShoulder = sampleTransitionLandformAt(50, -7, relieved);
  const rightShoulder = sampleTransitionLandformAt(50, 7, relieved);
  const leftBaseline = sampleTransitionLandformAt(50, -7, TEST_LANDFORM);
  const rightBaseline = sampleTransitionLandformAt(50, 7, TEST_LANDFORM);

  assert.equal(channel.terrainHeight, baseline.terrainHeight);
  assert.ok(leftShoulder.terrainHeight > leftBaseline.terrainHeight + 2.85);
  assert.ok(rightShoulder.terrainHeight > rightBaseline.terrainHeight + 2.35);

  const start = sampleTransitionLandformAt(0, 0, relieved);
  const end = sampleTransitionLandformAt(100, 0, relieved);
  assert.equal(start.terrainHeight, 100);
  assert.equal(end.terrainHeight, 80);
});

test("river channel carves a rounded trough directly into the terrain heightfield", () => {
  const carved = {
    ...TEST_LANDFORM,
    riverChannel: {
      depth: 2.6,
      halfWidth: 5.2,
      shoulderDepth: 0.42,
      shoulderWidth: 9.5,
      endFadeProgress: 0.035
    }
  };
  const baselineCenter = sampleTransitionLandformAt(50, 0, TEST_LANDFORM);
  const carvedCenter = sampleTransitionLandformAt(50, 0, carved);
  const baselineBank = sampleTransitionLandformAt(50, 5.2, TEST_LANDFORM);
  const carvedBank = sampleTransitionLandformAt(50, 5.2, carved);
  const baselineOuterBank = sampleTransitionLandformAt(50, 10, TEST_LANDFORM);
  const carvedOuterBank = sampleTransitionLandformAt(50, 10, carved);

  assert.ok(baselineCenter.terrainHeight - carvedCenter.terrainHeight > 2.9);
  assert.ok(baselineBank.terrainHeight - carvedBank.terrainHeight > 1.5);
  assert.ok(baselineOuterBank.terrainHeight - carvedOuterBank.terrainHeight > 0.5);
  assert.equal(carvedCenter.heightSource,
    "authored-transition-cross-sections+carved-river-channel");

  // The cut fades to zero where the authored river joins the adjoining reach.
  const start = sampleTransitionLandformAt(0, 0, carved);
  assert.equal(start.terrainHeight, 100);
});

test("invalid river channel settings fail safely", () => {
  const malformed = {
    ...TEST_LANDFORM,
    riverChannel: {
      depth: 2,
      halfWidth: 5,
      shoulderDepth: 0.5,
      shoulderWidth: 4,
      endFadeProgress: 0.03
    }
  };
  assert.equal(sampleTransitionLandformAt(50, 0, malformed), null);
});

test("invalid optional bank-relief settings fail safely", () => {
  const malformed = {
    ...TEST_LANDFORM,
    bankRelief: { shoulderWidth: 0 }
  };
  assert.equal(sampleTransitionLandformAt(50, 0, malformed), null);
});


test("shape-preserving interpolation keeps station slopes continuous without overshoot", () => {
  const landform = {
    ...TEST_LANDFORM,
    stations: [
      {
        progress: 0,
        crossSection: [
          { offset: -10, height: 110 },
          { offset: 0, height: 100 },
          { offset: 10, height: 110 }
        ]
      },
      {
        progress: 0.5,
        crossSection: [
          { offset: -10, height: 91 },
          { offset: 0, height: 82 },
          { offset: 10, height: 91 }
        ]
      },
      {
        progress: 1,
        crossSection: [
          { offset: -10, height: 79 },
          { offset: 0, height: 70 },
          { offset: 10, height: 79 }
        ]
      }
    ]
  };

  const sampleAt = progress =>
    sampleTransitionLandformAt(progress * 100, 0, landform).terrainHeight;
  const epsilon = 0.001;
  const leftSlope = (sampleAt(0.5) - sampleAt(0.5 - epsilon)) / epsilon;
  const rightSlope = (sampleAt(0.5 + epsilon) - sampleAt(0.5)) / epsilon;
  assert.ok(Math.abs(leftSlope - rightSlope) < 0.1,
    "longitudinal grade should not kink at a measured station");

  const centerValues = Array.from({ length: 101 }, (_, index) =>
    sampleAt(index / 100)
  );
  assert.ok(Math.min(...centerValues) >= 69.999);
  assert.ok(Math.max(...centerValues) <= 100.001);
  for (let i = 1; i < centerValues.length; i++) {
    assert.ok(centerValues[i] <= centerValues[i - 1] + 1e-8,
      "downhill profile should remain monotonic between measured stations");
  }

  for (let index = 0; index <= 100; index++) {
    const offset = -10 + index * 0.2;
    const height = sampleTransitionLandformAt(50, offset, landform).terrainHeight;
    assert.ok(height >= 81.999 && height <= 91.001,
      "lateral cubic interpolation must not overshoot the measured bank profile");
  }
});


test("mutable transition definitions are not served from the immutable-profile cache", () => {
  const mutable = {
    ...TEST_LANDFORM,
    stations: TEST_LANDFORM.stations.map(station => ({
      progress: station.progress,
      crossSection: station.crossSection.map(point => ({ ...point }))
    }))
  };
  const before = sampleTransitionLandformAt(100, 0, mutable).terrainHeight;
  mutable.stations[1].crossSection[1].height = 60;
  const after = sampleTransitionLandformAt(100, 0, mutable).terrainHeight;
  assert.notEqual(after, before);
  assert.equal(after, 60);
});
