import test from "node:test";
import assert from "node:assert/strict";
import { FOREST_SANCTUARY_TRANSITION } from "./region-transitions.js";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";
import { findSurfaceRegionAt } from "./region-boundaries.js";

function pointAtProgress(points, progress) {
  const lengths = [];
  let total = 0;
  for (let index = 0; index < points.length - 1; index++) {
    const length = Math.hypot(
      points[index + 1][0] - points[index][0],
      points[index + 1][1] - points[index][1]
    );
    lengths.push(length);
    total += length;
  }

  let remaining = total * progress;
  for (let index = 0; index < lengths.length; index++) {
    if (remaining <= lengths[index] || index === lengths.length - 1) {
      const amount = lengths[index] > 0
        ? Math.max(0, Math.min(1, remaining / lengths[index]))
        : 0;
      return [
        points[index][0] + (points[index + 1][0] - points[index][0]) * amount,
        points[index][1] + (points[index + 1][1] - points[index][1]) * amount
      ];
    }
    remaining -= lengths[index];
  }
  return [...points.at(-1)];
}

test("Forest–Sanctuary transition is live terrain across its complete authored route", () => {
  const points = FOREST_SANCTUARY_TRANSITION.centerline;
  let previous = null;
  let maximumGrade = 0;
  let maximumStep = null;
  let forestSamples = 0;
  let sanctuarySamples = 0;

  // Sample at 8 m intervals so short holes and sudden height changes cannot
  // hide between the broad heightmap control points.
  const routeLength = points.slice(1).reduce((sum, point, index) =>
    sum + Math.hypot(
      point[0] - points[index][0],
      point[1] - points[index][1]
    ), 0);
  const steps = Math.ceil(routeLength / 8);

  for (let index = 0; index <= steps; index++) {
    const [x, z] = pointAtProgress(points, index / steps);
    const sample = sampleFixedTerrainAt(x, z);
    assert.ok(sample && Number.isFinite(sample.terrainHeight),
      "transition route must have live terrain at (" +
      x.toFixed(2) + ", " + z.toFixed(2) + ")");

    const owner = findSurfaceRegionAt(x, z);
    assert.ok(
      owner?.id === "ancient-forest" || owner?.id === "eclipse-sanctuary",
      "transition must retain one of its two authored biome owners"
    );
    if (owner.id === "ancient-forest") forestSamples++;
    if (owner.id === "eclipse-sanctuary") sanctuarySamples++;

    if (previous) {
      const distance = Math.hypot(x - previous.x, z - previous.z);
      const grade = Math.abs(sample.terrainHeight - previous.height) /
        Math.max(distance, 1e-6);
      if (grade > maximumGrade) {
        maximumGrade = grade;
        maximumStep = { x, z, grade };
      }
    }
    previous = { x, z, height: sample.terrainHeight };
  }

  assert.ok(forestSamples > 0, "route must begin in the Ancient Forest");
  assert.ok(sanctuarySamples > 0, "route must reach the Eclipse Sanctuary");
  assert.ok(maximumGrade < 0.5,
    "transition must not create a sharp terrain seam: " +
    JSON.stringify(maximumStep));
});
