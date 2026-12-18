import test from "node:test";
import assert from "node:assert/strict";
import { surveyHighlandsForestTransition } from "./highlands-forest-transition-survey.js";

test("Highlands–Forest survey is deterministic and preserves missing samples", () => {
  const sampleTerrainAt = (x, z) => x < 0
    ? { regionId: "ancient-forest", terrainHeight: 100 - z * 0.01 }
    : x > 400
      ? { regionId: "highlands", terrainHeight: 180 - z * 0.02 }
      : null;
  const options = { alongSpacing: 64, sampleTerrainAt };
  const first = surveyHighlandsForestTransition(options);
  const second = surveyHighlandsForestTransition(options);

  assert.deepEqual(first, second);
  assert.ok(first.stationCount > 10);
  assert.equal(first.totalSamples,
    first.stationCount * first.samplesPerStation);
  assert.ok(first.coveredSamples > 0);
  assert.ok(first.missingSamples > 0);
  assert.ok(first.regionCounts.highlands > 0);
  assert.ok(first.regionCounts["ancient-forest"] > 0);
  assert.ok(first.stations.some(station =>
    station.crossSection.some(point => point.terrainHeight === null)
  ));
});

test("transition survey rejects malformed spacing and cross-sections", () => {
  assert.throws(() => surveyHighlandsForestTransition({ alongSpacing: 1 }), /spacing/);
  assert.throws(() => surveyHighlandsForestTransition({
    lateralOffsets: [0, 0, 10]
  }), /offsets/);
  assert.throws(() => surveyHighlandsForestTransition({
    sampleTerrainAt: null
  }), /sampler/);
});
