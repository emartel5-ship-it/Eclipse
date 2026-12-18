import test from "node:test";
import assert from "node:assert/strict";
import { auditWorldRiverTerrainCoverage } from "./world-river-coverage-audit.js";

test("main-river coverage audit is deterministic and reports complete authored route coverage", () => {
  const first = auditWorldRiverTerrainCoverage({ spacing: 16 });
  const second = auditWorldRiverTerrainCoverage({ spacing: 16 });
  assert.deepEqual(first, second);
  assert.ok(first.totalSamples > 100);
  assert.ok(first.coveredSamples > 0);
  assert.ok(first.coverageRatio > 0.95,
    "the central connector should be complete while the Forest handoff is being extended");
  assert.ok(first.missingSamples > 0);

  const centralGapSegments = first.segments.filter(segment =>
    segment.segmentIndex === 3 || segment.segmentIndex === 4
  );
  assert.equal(centralGapSegments.length, 2);
  assert.ok(centralGapSegments.every(segment => segment.coverageRatio === 1));
  assert.ok(first.regionCounts.highlands > 0);
  assert.ok(first.regionCounts["ancient-forest"] > 0);
});

test("coverage audit reports exact missing samples without bridging them", () => {
  const report = auditWorldRiverTerrainCoverage({
    spacing: 64,
    sampleTerrainAt: (x, z) => x < 0
      ? { regionId: "ancient-forest", terrainHeight: 12 }
      : null
  });
  assert.ok(report.missingSamples > 0);
  assert.ok(report.coveredSamples > 0);
  assert.ok(report.segments.some(segment => segment.firstMissing));
  assert.ok(report.segments.every(segment =>
    segment.coveredCount + segment.missingCount === segment.sampleCount
  ));
});

test("coverage audit rejects invalid options", () => {
  assert.throws(() => auditWorldRiverTerrainCoverage({ spacing: 1 }), /spacing/);
  assert.throws(() => auditWorldRiverTerrainCoverage({ spacing: 256 }), /spacing/);
  assert.throws(() => auditWorldRiverTerrainCoverage({ sampleTerrainAt: null }), /sampler/);
});
