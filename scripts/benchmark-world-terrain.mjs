import { runWorldTerrainBenchmark } from "../src/world/terrain/world-terrain-benchmark.js";

const report = runWorldTerrainBenchmark({
  iterations: Number(process.env.ECLIPSE_BENCHMARK_ITERATIONS ?? 3),
  sampleSpacing: Number(process.env.ECLIPSE_BENCHMARK_SPACING ?? 24)
});

console.log(JSON.stringify(report, null, 2));
