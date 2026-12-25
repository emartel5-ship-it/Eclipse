import test from "node:test";
import assert from "node:assert/strict";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";
import { findSurfaceRegionAt } from "./region-boundaries.js";

const ROUTE_START = [-1120, 520]; // Ranger's Clearing
const ROUTE_END = [720, 780]; // Old Village

test("the Forest-to-Kingdom overland route has continuous live terrain", () => {
  const distance = Math.hypot(
    ROUTE_END[0] - ROUTE_START[0],
    ROUTE_END[1] - ROUTE_START[1]
  );
  const steps = Math.ceil(distance / 8);
  let previous = null;
  let maximumGrade = 0;
  let sawForest = false;
  let sawKingdom = false;
  let sawBlend = false;

  for (let index = 0; index <= steps; index++) {
    const amount = index / steps;
    const x = ROUTE_START[0] + (ROUTE_END[0] - ROUTE_START[0]) * amount;
    const z = ROUTE_START[1] + (ROUTE_END[1] - ROUTE_START[1]) * amount;
    const owner = findSurfaceRegionAt(x, z);
    const sample = sampleFixedTerrainAt(x, z);

    assert.ok(owner, "route must remain inside authored surface regions");
    assert.ok(
      owner.id === "ancient-forest" || owner.id === "forgotten-kingdom",
      "route must connect Forest and Kingdom without crossing an unrelated biome"
    );
    assert.ok(
      sample && Number.isFinite(sample.terrainHeight),
      "route must have live terrain at (" + x.toFixed(1) + ", " +
      z.toFixed(1) + ")"
    );

    sawForest ||= owner.id === "ancient-forest";
    sawKingdom ||= owner.id === "forgotten-kingdom";
    sawBlend ||= sample.transition?.toRegionId === "forgotten-kingdom";

    if (previous) {
      const grade = Math.abs(sample.terrainHeight - previous.height) /
        Math.max(1e-6, Math.hypot(x - previous.x, z - previous.z));
      maximumGrade = Math.max(maximumGrade, grade);
    }
    previous = { x, z, height: sample.terrainHeight };
  }

  assert.ok(sawForest, "route must traverse the Ancient Forest");
  assert.ok(sawKingdom, "route must reach the Forgotten Kingdom");
  assert.ok(sawBlend, "route must exercise the authored biome height blend");
  assert.ok(
    maximumGrade < 1.5,
    "route must not contain a near-vertical terrain discontinuity; max grade=" +
    maximumGrade.toFixed(4)
  );
});
