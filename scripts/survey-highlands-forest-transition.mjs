import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { surveyHighlandsForestTransition } from "../src/world/terrain/highlands-forest-transition-survey.js";

const spacing = Number(process.env.ECLIPSE_TRANSITION_SURVEY_SPACING ?? 32);
const report = surveyHighlandsForestTransition({ alongSpacing: spacing });
const output = process.env.ECLIPSE_TRANSITION_SURVEY_OUTPUT;
if (output) {
  const path = resolve(output);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(report, null, 2));
}
console.log(JSON.stringify({
  corridorId: report.corridorId,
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
