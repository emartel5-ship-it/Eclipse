import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { inspectGlbContainer } from "../src/world/environment/freegameui-glb-audit.js";

const SOURCE_PAGE = "https://3d.freegameui.net/en/models/nature-tree-broadleaf-kit";
const DOWNLOAD_URL = "https://3d-api.freegameui.net/files/models/nature-tree-broadleaf-kit/6f8b22f2369f/glb.glb?dl=1";
const OUTPUT = path.join(process.cwd(), "docs/freegameui-broadleaf-kit-audit.json");
const ASSET_OUTPUT = path.join(process.cwd(), "public/assets/models/forest/candidates/freegameui-broadleaf-kit.glb");
const ASSET_OUTPUT = path.join(process.cwd(), "public/assets/models/forest/candidates/freegameui-broadleaf-kit.glb");
const MAX_BYTES = 16 * 1024 * 1024;

const response = await fetch(DOWNLOAD_URL, {
  headers: { "User-Agent": "ECLIPSE-Forest-Asset-Audit/1.0" }
});
if (!response.ok) throw new Error(`Broadleaf kit download failed: HTTP ${response.status}`);
const bytes = new Uint8Array(await response.arrayBuffer());
const inspection = inspectGlbContainer(bytes, { maxBytes: MAX_BYTES });
if (inspection.externalUris.length > 0) {
  throw new Error("Broadleaf GLB references external files; dependency package audit is required.");
}
if (inspection.meshCount === 0 || inspection.meshNodeCount === 0) {
  throw new Error("Broadleaf GLB contains no usable mesh nodes.");
}

const report = {
  auditedAt: new Date().toISOString(),
  source: {
    name: "Nature Tree Broadleaf Kit",
    page: SOURCE_PAGE,
    downloadUrl: DOWNLOAD_URL,
    license: "CC0-1.0",
    sourcePublishedBytes: 8.4 * 1024 * 1024,
    sourcePublishedTriangles: 9198,
    sourcePublishedMeshes: 12,
    sourcePublishedMaterials: 5,
    sourcePublishedTextures: 15,
    sourcePublishedTextureMaxDimension: 1024,
    claimedSpecies: ["oak", "beech", "linden", "birch"],
    previewedTreeForms: 4,
    distinctSourceModelCount: 1,
    note: "The page preview shows four tree forms in one GLB kit. They are not counted as four independent source models."
  },
  download: {
    bytes: inspection.bytes,
    maxAllowedBytes: MAX_BYTES,
    withinBudget: inspection.bytes <= MAX_BYTES,
    format: "GLB 2.0",
    ...inspection
  },
  runtimeDecision: "candidate-only",
  approval: {
    visualReview: "preview inspected; in-engine review still required",
    geometryReview: "container inspected; individual mesh topology and LODs not yet reviewed",
    runtimeProfiling: "not performed",
    assetStoredInProject: true,
    enabledForPlacement: false
  }
};

await mkdir(path.dirname(OUTPUT), { recursive: true });
await mkdir(path.dirname(ASSET_OUTPUT), { recursive: true });
await writeFile(ASSET_OUTPUT, bytes);
report.assetPath = "/assets/models/forest/candidates/freegameui-broadleaf-kit.glb";
await writeFile(OUTPUT, JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({
  bytes: inspection.bytes,
  meshCount: inspection.meshCount,
  meshNodeCount: inspection.meshNodeCount,
  triangleCount: inspection.triangleCount,
  externalUris: inspection.externalUris
}, null, 2));
