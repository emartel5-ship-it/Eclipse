import test from "node:test";
import assert from "node:assert/strict";
import { auditWorldSurfaceCoverage } from "./world-surface-coverage-audit.js";
import { WORLD_SIZE } from "./world-layout.js";

test("world surface audit counts valid samples and groups missing components", () => {
  const result = auditWorldSurfaceCoverage({
    spacing: 100,
    riverProximity: 0,
    riverPoints: [[-2000, -2000], [2000, 2000]],
    findOwnerAt: (x) => x <= 0 ? { id: "ancient-forest" } : null,
    sampleTerrainAt(x, z) {
      const firstPatch = x >= -100 && x <= 0 && z >= -100 && z <= 0;
      const secondPatch = x === 500 && z === 500;
      if (firstPatch || secondPatch) return null;
      return { regionId: "ancient-forest", terrainHeight: 12 };
    }
  });

  assert.equal(result.columns, WORLD_SIZE.width / 100 + 1);
  assert.equal(result.rows, WORLD_SIZE.depth / 100 + 1);
  assert.equal(result.sampleCount, result.columns * result.rows);
  assert.equal(result.missingSamples, 5);
  assert.equal(result.componentCount, 2);
  assert.equal(result.largestMissingComponents[0].sampleCount, 4);
  assert.equal(result.largestMissingComponents[1].sampleCount, 1);
  assert.equal(result.regionCounts["ancient-forest"], result.coveredSamples);
  assert.equal(result.missingByOwner["ancient-forest"], 4);
  assert.equal(result.unownedMissingSamples, 1);
  assert.equal(result.authoredDomainSamples, result.sampleCount - 1);
  assert.equal(result.coveredAuthoredDomainSamples, result.coveredSamples);
  assert.equal(result.missingInsideAuthoredDomainSamples, 4);
  assert.equal(result.outsideAuthoredDomainSamples, 1);
  assert.equal(result.authoredDomainCoverageRatio,
    Number((result.coveredSamples / (result.sampleCount - 1)).toFixed(6)));
  assert.ok(result.activeRiverCorridorSamples > 0);
  assert.equal(result.coveredActiveRiverCorridorSamples +
    result.missingActiveRiverCorridorSamples, result.activeRiverCorridorSamples);
  assert.equal(result.activeRiverCorridorCoverageRatio,
    Number((result.coveredActiveRiverCorridorSamples /
      result.activeRiverCorridorSamples).toFixed(6)));
});

test("world surface audit reports river-adjacent missing samples", () => {
  const result = auditWorldSurfaceCoverage({
    spacing: 100,
    riverProximity: 1,
    riverPoints: [[-2000, -2000], [2000, 2000]],
    findOwnerAt: () => ({ id: "highlands" }),
    sampleTerrainAt(x, z) {
      if (x === 0 && z === 0) return null;
      return { regionId: "highlands", terrainHeight: 0 };
    }
  });

  assert.equal(result.missingSamples, 1);
  assert.equal(result.authoredDomainSamples, result.sampleCount);
  assert.equal(result.missingInsideAuthoredDomainSamples, 1);
  assert.equal(result.outsideAuthoredDomainSamples, 0);
  assert.equal(result.authoredDomainCoverageRatio,
    Number(((result.coveredSamples) / result.sampleCount).toFixed(6)));
  assert.equal(result.coveredActiveRiverCorridorSamples +
    result.missingActiveRiverCorridorSamples, result.activeRiverCorridorSamples);
  assert.equal(result.nearRiverMissingSamples, 1);
  assert.equal(result.nearRiverMissingComponents, 1);
  assert.equal(result.nearRiverMissingBySegment.length, 1);
  assert.equal(result.nearRiverMissingBySegment[0].segmentIndex, 0);
  assert.equal(result.nearRiverMissingBySegment[0].sampleCount, 1);
  assert.deepEqual(result.nearRiverMissingBySegment[0].ownedMissingCounts,
    { highlands: 1 });
  assert.equal(result.nearRiverMissingBySegment[0].unownedMissingSamples, 0);
});


test("world surface audit separates native fill from edge-clamped fill", () => {
  const result = auditWorldSurfaceCoverage({
    spacing: 100,
    riverProximity: 0,
    riverPoints: [[-2000, -2000], [2000, 2000]],
    findOwnerAt: () => null,
    sampleTerrainAt(x) {
      return {
        regionId: "ancient-forest",
        terrainHeight: 12,
        worldFill: true,
        sourceClampDistance: x < 0 ? Math.abs(x) / 10 : 0
      };
    }
  });

  assert.equal(result.worldFillSamples, result.sampleCount);
  assert.ok(result.nativeWorldFillSamples > 0);
  assert.ok(result.clampedWorldFillSamples > 0);
  assert.equal(
    result.nativeWorldFillSamples + result.clampedWorldFillSamples,
    result.worldFillSamples
  );
  assert.equal(result.maximumWorldFillSourceClampDistance, 200);
  assert.ok(result.clampedWorldFillComponentCount > 0);
  assert.ok(result.largestClampedWorldFillComponents.length > 0);
  assert.equal(result.clampedWorldFillComponentsByRegion["ancient-forest"].count, 1);
  assert.ok(result.clampedWorldFillComponentsByRegion["ancient-forest"]
    .largest[0].bounds.minX < 0);
});

test("world surface audit rejects invalid spacing and survey inputs", () => {
  assert.throws(() => auditWorldSurfaceCoverage({ spacing: 15 }),
    /valid spacing/);
  assert.throws(() => auditWorldSurfaceCoverage({ riverProximity: -1 }),
    /valid spacing/);
});
