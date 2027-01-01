import test from "node:test";
import assert from "node:assert/strict";
import {
  WORLD_LANDMARKS,
  WORLD_RIVER_POINTS,
  WORLD_SIZE
} from "./world-layout.js";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";
import { findSurfaceRegionAt } from "./region-boundaries.js";

function sampleLine(a, b, spacing = 32) {
  const distance = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const steps = Math.max(1, Math.ceil(distance / spacing));
  return Array.from({ length: steps + 1 }, (_, index) => {
    const amount = index / steps;
    return [
      a[0] + (b[0] - a[0]) * amount,
      a[1] + (b[1] - a[1]) * amount
    ];
  });
}

test("every surface landmark resolves to finite terrain in the 4 km world", () => {
  const surfaceLandmarks = WORLD_LANDMARKS.filter(
    landmark => landmark.region !== "deep-below"
  );

  for (const landmark of surfaceLandmarks) {
    assert.ok(
      landmark.x >= WORLD_SIZE.minX && landmark.x <= WORLD_SIZE.maxX &&
      landmark.z >= WORLD_SIZE.minZ && landmark.z <= WORLD_SIZE.maxZ,
      landmark.id + " must remain inside the 4 km world bounds"
    );
    const owner = findSurfaceRegionAt(landmark.x, landmark.z);
    assert.equal(owner?.id, landmark.region, landmark.id + " ownership");
    const sample = sampleFixedTerrainAt(landmark.x, landmark.z);
    assert.ok(sample, landmark.id + " must have a live terrain sample");
    assert.ok(Number.isFinite(sample.terrainHeight),
      landmark.id + " must have a finite live elevation");
  }
});

test("the authored highland-to-forest river has continuous live terrain support", () => {
  let sampled = 0;
  let previous = null;
  let maximumStep = 0;
  let steepest = null;

  for (let segment = 0; segment < WORLD_RIVER_POINTS.length - 1; segment++) {
    const points = sampleLine(
      WORLD_RIVER_POINTS[segment],
      WORLD_RIVER_POINTS[segment + 1]
    );
    for (let index = 0; index < points.length; index++) {
      if (segment > 0 && index === 0) continue;
      const [x, z] = points[index];
      const sample = sampleFixedTerrainAt(x, z);
      assert.ok(sample && Number.isFinite(sample.terrainHeight),
        "river corridor must resolve at (" + x.toFixed(1) + ", " +
        z.toFixed(1) + ")");
      if (previous) {
        const distance = Math.hypot(x - previous.x, z - previous.z);
        const verticalStep = Math.abs(sample.terrainHeight - previous.height);
        const grade = verticalStep / Math.max(distance, 1e-6);
        if (grade > maximumStep) {
          maximumStep = grade;
          steepest = {
            x, z, grade,
            previousX: previous.x,
            previousZ: previous.z,
            previousHeight: previous.height,
            height: sample.terrainHeight,
            verticalStep
          };
        }
      }
      previous = { x, z, height: sample.terrainHeight };
      sampled++;
    }
  }

  assert.ok(sampled > 100, "the river audit must cover a world-scale route");
  assert.ok(maximumStep < 1.25,
    "river terrain must not contain a near-vertical sample discontinuity; " +
    JSON.stringify(steepest));
});
