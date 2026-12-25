import test from "node:test";
import assert from "node:assert/strict";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";
import { findSurfaceRegionAt } from "./region-boundaries.js";

const LAND_FORM_PATHS = Object.freeze([
  {
    regionId: "ancient-forest",
    name: "eastern woodland rise",
    points: [[-250, 640], [-220, 730], [-230, 820], [-280, 900], [-300, 930]]
  },
  {
    regionId: "ancient-forest",
    name: "western hollow feeder",
    points: [[-1830, 600], [-1740, 680], [-1650, 760], [-1560, 850], [-1480, 930]]
  },
  {
    regionId: "highlands",
    name: "north-west shoulder",
    points: [[120, -1940], [260, -1900], [410, -1850], [560, -1800], [700, -1750]]
  },
  {
    regionId: "highlands",
    name: "eastern foothill spine",
    points: [[1900, -1080], [1840, -900], [1770, -740], [1700, -610], [1630, -500]]
  },
  {
    regionId: "forgotten-kingdom",
    name: "central western rise",
    points: [[570, 410], [760, 470], [950, 500], [1140, 470], [1320, 410]]
  },
  {
    regionId: "forgotten-kingdom",
    name: "eastern drainage",
    points: [[1730, 550], [1680, 680], [1580, 820], [1500, 990], [1450, 1150]]
  },
  {
    regionId: "forgotten-kingdom",
    name: "northern farmland rise",
    points: [[900, 260], [1120, 300], [1360, 365], [1570, 440], [1730, 570]]
  },
  {
    regionId: "forgotten-kingdom",
    name: "Crownkeep western approach lowland",
    points: [[790, 820], [930, 875], [1080, 950], [1230, 1035], [1370, 1135], [1480, 1245]]
  },
  {
    regionId: "eclipse-sanctuary",
    name: "western inner bench",
    points: [[-1450, -1050], [-1300, -980], [-1120, -950], [-950, -980]]
  },
  {
    regionId: "eclipse-sanctuary",
    name: "northwestern caldera rim",
    points: [[-1450, -1580], [-1250, -1690], [-1050, -1740], [-850, -1710], [-650, -1630]]
  },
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
