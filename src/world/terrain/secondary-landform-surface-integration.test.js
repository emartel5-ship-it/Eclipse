import test from "node:test";
import assert from "node:assert/strict";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";
import { findSurfaceRegionAt } from "./region-boundaries.js";

const LAND_FORM_PATHS = Object.freeze([
  {
    regionId: "ancient-forest",
    name: "eastern woodland rise",
    points: [[-245, 410], [-205, 555], [-225, 705], [-290, 855], [-335, 1010]]
  },
  {
    regionId: "ancient-forest",
    name: "western hollow feeder",
    points: [[-1690, 720], [-1510, 790], [-1320, 900], [-1120, 1010], [-930, 1110]]
  },
  {
    regionId: "highlands",
    name: "north-west shoulder",
    points: [[120, -1570], [260, -1510], [390, -1410], [500, -1280], [570, -1140]]
  },
  {
    regionId: "highlands",
    name: "eastern foothill spine",
    points: [[1760, -1030], [1650, -850], [1510, -690], [1350, -560], [1190, -470]]
  },
  {
    regionId: "forgotten-kingdom",
    name: "central western rise",
    points: [[570, 410], [760, 470], [950, 500], [1140, 470], [1320, 410]]
  },
  {
    regionId: "forgotten-kingdom",
    name: "eastern drainage",
    points: [[1760, 480], [1680, 660], [1580, 820], [1500, 990], [1450, 1150]]
  },
  {
    regionId: "eclipse-sanctuary",
    name: "western inner bench",
    points: [[-1450, -1050], [-1300, -1010], [-1140, -990], [-980, -1015], [-830, -1080]]
  },
  {
    regionId: "eclipse-sanctuary",
    name: "south-east swale",
    points: [[-900, -900], [-790, -850], [-680, -820], [-570, -835], [-470, -900]]
  }
]);

function samplePath(path) {
  let previous = null;
  let maximumGrade = 0;
  let samples = 0;

  for (let segmentIndex = 0; segmentIndex < path.points.length - 1; segmentIndex++) {
    const start = path.points[segmentIndex];
    const end = path.points[segmentIndex + 1];
    const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
    const steps = Math.ceil(length / 8);

    for (let step = segmentIndex === 0 ? 0 : 1; step <= steps; step++) {
      const amount = step / steps;
      const x = start[0] + (end[0] - start[0]) * amount;
      const z = start[1] + (end[1] - start[1]) * amount;
      const owner = findSurfaceRegionAt(x, z);
      const sample = sampleFixedTerrainAt(x, z);

      assert.equal(
        owner?.id,
        path.regionId,
        path.name + " must remain inside its authored biome at (" +
          x.toFixed(1) + ", " + z.toFixed(1) + ")"
      );
      assert.ok(
        sample && Number.isFinite(sample.terrainHeight),
        path.name + " must have finite live terrain at (" +
          x.toFixed(1) + ", " + z.toFixed(1) + ")"
      );

      if (previous) {
        const distance = Math.hypot(x - previous.x, z - previous.z);
        const grade = Math.abs(sample.terrainHeight - previous.height) /
          Math.max(distance, 1e-6);
        maximumGrade = Math.max(maximumGrade, grade);
      }
      previous = { x, z, height: sample.terrainHeight };
      samples++;
    }
  }

  return { samples, maximumGrade };
}

test("secondary authored landforms remain on finite, continuous live terrain", () => {
  for (const path of LAND_FORM_PATHS) {
    const result = samplePath(path);
    assert.ok(result.samples > 20, path.name + " must be meaningfully sampled");
    assert.ok(
      result.maximumGrade < 1.5,
      path.name + " must not introduce a near-vertical terrain discontinuity; max grade=" +
        result.maximumGrade.toFixed(4)
    );
  }
});
