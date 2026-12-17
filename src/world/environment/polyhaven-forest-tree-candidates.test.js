import test from "node:test";
import assert from "node:assert/strict";
import { TEMPERATE_FOREST_MODEL_CATALOG } from "./temperate-forest-model-catalog.js";
import { POLYHAVEN_FOREST_TREE_CANDIDATES, getPolyHavenForestCandidates } from "./polyhaven-forest-tree-candidates.js";

test("AI-generated temperate models remain candidates until visually approved", () => {
  const entries = Object.values(TEMPERATE_FOREST_MODEL_CATALOG);
  assert.equal(entries.length, 108);
  assert.ok(entries.every(asset => asset.aiGenerated === true));
  assert.ok(entries.every(asset => asset.artDirectionTier === "candidate"));
  assert.ok(entries.every(asset => asset.artDirectionReview === "unreviewed"));
});

test("Poly Haven tree candidates retain source provenance and are not runtime-ready by default", () => {
  const entries = Object.values(POLYHAVEN_FOREST_TREE_CANDIDATES);
  assert.equal(entries.length, 6);
  assert.ok(entries.every(asset => asset.license === "CC0-1.0"));
  assert.ok(entries.every(asset => asset.runtimeStatus === "not-ready"));
  assert.ok(entries.every(asset => asset.sourceUrl.startsWith("https://polyhaven.com/a/")));
  assert.ok(entries.every(asset => Number.isFinite(asset.polycount) && asset.polycount > 0));
});

test("candidate filtering can select lower-complexity source models for optimization work", () => {
  const selected = getPolyHavenForestCandidates({ maxTriangles: 500000 });
  assert.deepEqual(selected.map(asset => asset.id), ["fir_sapling", "pine_sapling_small"]);
  assert.ok(selected.every(asset => asset.runtimeStatus === "not-ready"));
});
