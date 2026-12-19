import test from "node:test";
import assert from "node:assert/strict";
import { findSurfaceRegionAt } from "./region-boundaries.js";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";

// The Forest and Kingdom share this authored diagonal boundary. Sampling
// just either side protects the actual rendered heightfield, not merely the
// polygon ownership labels, against a visible ridge or trench at the seam.
test("Forest–Kingdom shared boundary has continuous live terrain heights", () => {
  let maximumDifference = 0;
  let worstSample = null;

  for (let z = 400; z <= 1000; z += 25) {
    const boundaryX = 150 - (z - 350) / 15;
    const forestX = boundaryX - 1;
    const kingdomX = boundaryX + 1;
    const forestOwner = findSurfaceRegionAt(forestX, z);
    const kingdomOwner = findSurfaceRegionAt(kingdomX, z);
    assert.equal(forestOwner?.id, "ancient-forest", `Forest side at z=${z}`);
    assert.equal(kingdomOwner?.id, "forgotten-kingdom", `Kingdom side at z=${z}`);

    const forest = sampleFixedTerrainAt(forestX, z);
    const kingdom = sampleFixedTerrainAt(kingdomX, z);
    assert.ok(forest && kingdom, `both sides must have live terrain at z=${z}`);
    const difference = Math.abs(forest.terrainHeight - kingdom.terrainHeight);
    if (difference > maximumDifference) {
      maximumDifference = difference;
      worstSample = { z, boundaryX, forestHeight: forest.terrainHeight,
        kingdomHeight: kingdom.terrainHeight };
    }
  }

  assert.ok(maximumDifference < 5,
    "the shared biome seam must not form a cliff or trench; maximum two-metre cross-seam difference=" +
    maximumDifference.toFixed(3) + " at " + JSON.stringify(worstSample));
});
