import { mkdir, writeFile } from "node:fs/promises";
import { auditWorldRiverTerrainCoverage } from "../src/world/terrain/world-river-coverage-audit.js";

const spacing = Number(process.env.ECLIPSE_RIVER_AUDIT_SPACING ?? 16);
const report = auditWorldRiverTerrainCoverage({ spacing });
const output = JSON.stringify(report, null, 2);
console.log(output);

if (process.env.ECLIPSE_RIVER_AUDIT_OUTPUT) {
  const outputPath = process.env.ECLIPSE_RIVER_AUDIT_OUTPUT;
  const outputDirectory = outputPath.slice(0, outputPath.lastIndexOf("/"));
  if (outputDirectory) await mkdir(outputDirectory, { recursive: true });
  await writeFile(outputPath, output + "\n", "utf8");
}
