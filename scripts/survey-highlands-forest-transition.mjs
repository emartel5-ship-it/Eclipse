import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { surveyHighlandsForestTransition } from "../src/world/terrain/highlands-forest-transition-survey.js";
import { sampleAuthoredRegionTerrainAt } from "../src/world/terrain/fixed-terrain-sampler.js";

const spacing = Number(process.env.ECLIPSE_TRANSITION_SURVEY_SPACING ?? 32);
const report = surveyHighlandsForestTransition({ alongSpacing: spacing });
const output = process.env.ECLIPSE_TRANSITION_SURVEY_OUTPUT;
if (output) {
  const path = resolve(output);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(report, null, 2));
}
const forestOutlet = [-260, 520];
const outletDirection = [-220, 340];
const outletLength = Math.hypot(...outletDirection);
const outletNormal = [
  -outletDirection[1] / outletLength,
  outletDirection[0] / outletLength
];
const forestOutletCrossSection = [-180, -120, -60, 0, 60, 120, 180].map(offset => {
  const x = forestOutlet[0] + outletNormal[0] * offset;
  const z = forestOutlet[1] + outletNormal[1] * offset;
  const sample = sampleAuthoredRegionTerrainAt("ancient-forest", x, z);
  return {
    offset,
    worldX: Number(x.toFixed(3)),
    worldZ: Number(z.toFixed(3)),
    terrainHeight: sample?.terrainHeight ?? null
  };
});
console.log(JSON.stringify({
  corridorId: report.corridorId,
  forestOutletCrossSection,
  routeLength: report.routeLength,
  stationCount: report.stationCount,
  totalSamples: report.totalSamples,
  coveredSamples: report.coveredSamples,
  missingSamples: report.missingSamples,
  coveragePercent: Number((report.coverageRatio * 100).toFixed(1)),
  regionCounts: report.regionCounts,
  firstStation: report.stations[0],
  middleStation: report.stations[Math.floor(report.stationCount / 2)],
  lastStation: report.stations.at(-1)
}, null, 2));
