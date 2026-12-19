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
  let maximumGradientDifference = 0;
  let worstGradientSample = null;

  const heightAt = (x, z) => sampleFixedTerrainAt(x, z)?.terrainHeight ?? null;
  const gradientAt = (x, z) => {
    const west = heightAt(x - 1, z);
    const east = heightAt(x + 1, z);
    const north = heightAt(x, z - 1);
    const south = heightAt(x, z + 1);
    assert.ok([west, east, north, south].every(Number.isFinite),
      `gradient stencil must remain on valid terrain at (${x}, ${z})`);
    return { x: (east - west) / 2, z: (south - north) / 2 };
  };

  for (let z = 350; z <= 1095; z += 5) {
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

    // Matching heights alone can hide a sharp change in surface direction.
    // Compare finite-difference gradients immediately inside both regions.
    // At the two polygon vertices, the shared edge meets other region
    // boundaries. Keep the height audit there, but measure slope only where
    // the finite-difference stencil can stay safely inside both regions.
    if (z >= 370 && z <= 1080) {
      const forestGradient = gradientAt(forestX, z);
      const kingdomGradient = gradientAt(kingdomX, z);
      const gradientDifference = Math.hypot(
        forestGradient.x - kingdomGradient.x,
        forestGradient.z - kingdomGradient.z
      );
      if (gradientDifference > maximumGradientDifference) {
        maximumGradientDifference = gradientDifference;
        worstGradientSample = {
          z, boundaryX, forestGradient, kingdomGradient
        };
      }
    }
  }

  assert.ok(maximumDifference < 5,
    "the shared biome seam must not form a cliff or trench; maximum two-metre cross-seam difference=" +
    maximumDifference.toFixed(3) + " at " + JSON.stringify(worstSample));

  assert.ok(maximumGradientDifference < 0.5,
    "the shared biome seam must not create an abrupt surface-normal change; maximum gradient delta=" +
    maximumGradientDifference.toFixed(3) + " at " + JSON.stringify(worstGradientSample));
});
