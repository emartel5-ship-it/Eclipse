import test from "node:test";
import assert from "node:assert/strict";
import {
  choosePolyHavenGltfDownload,
  getPolyHavenGltfDownloadOptions
} from "./polyhaven-tree-download-audit.js";

test("GLTF audit counts model plus all texture dependencies", () => {
  const options = getPolyHavenGltfDownloadOptions({
    gltf: {
      "2k": { gltf: { url: "https://example.test/tree-2k.zip", size: 800, include: {
        "textures/albedo.jpg": { url: "https://example.test/albedo.jpg", size: 300 },
        "textures/normal.jpg": { url: "https://example.test/normal.jpg", size: 200 }
      } } },
      "1k": { gltf: { url: "https://example.test/tree-1k.zip", size: 500, include: {
        "textures/albedo.jpg": { url: "https://example.test/albedo.jpg", size: 100 }
      } } }
    }
  });
  assert.deepEqual(options.map(option => option.totalBytes), [600, 1300]);
  assert.equal(options[0].dependencies.length, 1);
});

test("audit refuses to guess a total when dependency sizes are missing", () => {
  const options = getPolyHavenGltfDownloadOptions({
    gltf: { "1k": { gltf: { url: "https://example.test/tree.zip", size: 500, include: {
      "textures/albedo.jpg": { url: "https://example.test/albedo.jpg" }
    } } } }
  });
  assert.equal(options[0].totalBytes, null);
  assert.equal(choosePolyHavenGltfDownload(options, 1000), null);
});

test("budget selection chooses the smallest known complete GLTF package", () => {
  const options = getPolyHavenGltfDownloadOptions({
    gltf: {
      "1k": { gltf: { url: "https://example.test/tree-1k.zip", size: 1200 } },
      "2k": { gltf: { url: "https://example.test/tree-2k.zip", size: 800 } },
      "4k": { gltf: { url: "https://example.test/tree-4k.zip", size: 1800 } }
    }
  });
  assert.equal(choosePolyHavenGltfDownload(options, 1000).resolution, "2k");
  assert.equal(choosePolyHavenGltfDownload(options, 700), null);
});

test("invalid download budgets are rejected", () => {
  assert.throws(() => choosePolyHavenGltfDownload([], 0), TypeError);
});
