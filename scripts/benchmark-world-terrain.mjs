import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { runWorldTerrainBenchmark } from "../src/world/terrain/world-terrain-benchmark.js";

const report = runWorldTerrainBenchmark({
  chunksPerRegion: Number(process.env.ECLIPSE_BENCHMARK_CHUNKS_PER_REGION ?? 3),
  sampleSpacing: Number(process.env.ECLIPSE_BENCHMARK_SPACING ?? 24)
});

const serialized = JSON.stringify(report, null, 2);
console.log(serialized);

if (process.env.ECLIPSE_BENCHMARK_OUTPUT) {
  const outputPath = process.env.ECLIPSE_BENCHMARK_OUTPUT;
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, serialized + "\n", "utf8");
  console.log("Terrain benchmark report written to " + outputPath);
}
