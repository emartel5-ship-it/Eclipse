import { writeFile } from "node:fs/promises";
import {
  choosePolyHavenGltfDownload,
  getPolyHavenGltfDownloadOptions
} from "../src/world/environment/polyhaven-tree-download-audit.js";

const USER_AGENT = "ECLIPSE-Forest-Asset-Audit/1.0 (https://github.com/emartel5-ship-it/Eclipse)";
const MAX_PACKAGE_BYTES = 50 * 1024 * 1024;
const OUTPUT = new URL("../docs/polyhaven-tree-download-audit.json", import.meta.url);
const TREE_IDS = [
  "tree_small_02",
  "jacaranda_tree",
  "fir_tree_01",
  "island_tree_02",
  "island_tree_01",
  "fir_sapling_medium",
  "pine_tree_01",
  "quiver_tree_02",
  "pine_sapling_medium",
  "island_tree_03",
  "pine_sapling_small",
  "fir_sapling",
  "quiver_tree_01"
];

async function getJson(url) {
  const response = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!response.ok) throw new Error(`Poly Haven API returned HTTP ${response.status} for ${url}`);
  return response.json();
}

const assets = [];
for (const id of TREE_IDS) {
  try {
    const [info, filesResponse] = await Promise.all([
      getJson(`https://api.polyhaven.com/info/${id}`),
      getJson(`https://api.polyhaven.com/files/${id}`)
    ]);
    const files = filesResponse.data ?? filesResponse;
    const options = getPolyHavenGltfDownloadOptions(files);
    const recommended = choosePolyHavenGltfDownload(options, MAX_PACKAGE_BYTES);
    assets.push({
      id,
      title: info.name ?? id,
      category: info.category ?? null,
      authors: Object.keys(info.authors ?? {}),
      license: "CC0-1.0",
      polycount: info.polycount ?? null,
      lods: info.lods ?? info.attributes?.lods ?? null,
      ecologicalReview: "required",
      variants: options.map(option => ({
        resolution: option.resolution,
        modelBytes: option.modelBytes,
        dependencyBytes: option.dependencies.every(file => file.bytes !== null)
          ? option.dependencies.reduce((sum, file) => sum + file.bytes, 0)
          : null,
        totalBytes: option.totalBytes,
        dependencyCount: option.dependencies.length,
        md5Available: Boolean(option.md5)
      })),
      recommendedResolution: recommended?.resolution ?? null,
      recommendedPackageBytes: recommended?.totalBytes ?? null,
      downloadStatus: recommended ? "budget-qualified-not-downloaded" : "no-complete-package-under-50MiB"
    });
  } catch (error) {
    assets.push({ id, downloadStatus: "audit-failed", error: error instanceof Error ? error.message : String(error) });
    console.error(`Audit failed for ${id}: ${error instanceof Error ? error.message : error}`);
  }
}

const report = {
  generatedAt: new Date().toISOString(),
  source: "Poly Haven public API",
  license: "CC0-1.0",
  maxPackageBytes: MAX_PACKAGE_BYTES,
  note: "A budget-qualified download is not an art approval. Geometry, textures, alpha sorting, scale and LOD behaviour still require visual/runtime review.",
  assets
};
await writeFile(OUTPUT, JSON.stringify(report, null, 2) + "\n");
console.log(`Wrote audit for ${assets.length} Poly Haven tree candidates to docs/polyhaven-tree-download-audit.json`);
