import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { auditWorldSurfaceCoverage } from "../src/world/terrain/world-surface-coverage-audit.js";

const spacing = Number(process.env.ECLIPSE_SURFACE_AUDIT_SPACING ?? 32);
const riverProximity = Number(process.env.ECLIPSE_SURFACE_AUDIT_RIVER_PROXIMITY ?? 240);
const report = auditWorldSurfaceCoverage({ spacing, riverProximity });
const summary = {
  spacing: report.spacing,
  grid: report.columns + " × " + report.rows,
  covered: report.coveredSamples + "/" + report.sampleCount,
  missing: report.missingSamples,
  unownedMissing: report.unownedMissingSamples,
  worldFillSamples: report.worldFillSamples,
  clampedWorldFillSamples: report.clampedWorldFillSamples,
  clampedWorldFillComponentCount: report.clampedWorldFillComponentCount,
  missingInsideOwnedRegions: Object.values(report.missingByOwner)
    .reduce((sum, count) => sum + count, 0),
  nearRiverMissing: report.nearRiverMissingSamples,
  components: report.componentCount,
  nearRiverComponents: report.nearRiverMissingComponents
};
console.log("ECLIPSE full-world surface coverage:", JSON.stringify(summary, null, 2));
console.log("Largest edge-clamped world-fill clusters:", JSON.stringify(
  report.largestClampedWorldFillComponents, null, 2
));
console.log("Edge-clamped world-fill clusters by source biome:", JSON.stringify(
  report.clampedWorldFillComponentsByRegion, null, 2
));
console.log("River-adjacent missing components:", JSON.stringify(
  report.largestNearRiverMissingComponents, null, 2
));
console.log("Missing samples inside authored biome polygons:", JSON.stringify(
  report.missingByOwner, null, 2
));
console.log("River-adjacent gaps by route segment:", JSON.stringify(
  report.nearRiverMissingBySegment, null, 2
));

const output = process.env.ECLIPSE_SURFACE_AUDIT_OUTPUT;
if (output) {
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(report, null, 2) + "\n");
  console.log("Wrote full-world surface coverage report to " + output);
}
