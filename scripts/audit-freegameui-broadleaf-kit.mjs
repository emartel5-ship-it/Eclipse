import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { inspectGlbContainer } from "../src/world/environment/freegameui-glb-audit.js";

const OUTPUT = path.join(process.cwd(), "docs/freegameui-tree-kit-audit.json");
const OUTPUT_DIR = path.join(process.cwd(), "public/assets/models/forest/candidates");
const MAX_BYTES = 16 * 1024 * 1024;
const KITS = [
  {
    id: "broadleaf",
    name: "Nature Tree Broadleaf Kit",
    page: "https://3d.freegameui.net/en/models/nature-tree-broadleaf-kit",
    url: "https://3d-api.freegameui.net/files/models/nature-tree-broadleaf-kit/6f8b22f2369f/glb.glb?dl=1",
    species: ["oak", "beech", "linden", "birch"],
    publishedBytes: 8.4 * 1024 * 1024,
    publishedTriangles: 9201,
    publishedMeshes: 12,
    publishedMaterials: 5,
    publishedTextures: 15,
    ecologicalFit: "strong-temperate-broadleaf"
  },
  {
    id: "conifer",
    name: "Nature Tree Conifer Kit",
    page: "https://3d.freegameui.net/en/models/nature-tree-conifer-kit",
    url: "https://3d-api.freegameui.net/files/models/nature-tree-conifer-kit/d13d4372d8cf/glb.glb?dl=1",
    species: ["spruce", "Scots pine", "fir"],
    publishedBytes: 7.1 * 1024 * 1024,
    publishedTriangles: 7018,
    publishedMeshes: 9,
    publishedMaterials: 4,
    publishedTextures: 12,
    ecologicalFit: "strong-temperate-conifer"
  },
  {
    id: "cherry",
    name: "Nature Tree Cherry Kit",
    page: "https://3d.freegameui.net/en/models/nature-tree-cherry-kit",
    url: "https://3d-api.freegameui.net/files/models/nature-tree-cherry-kit/da89a97d68ac/glb.glb?dl=1",
    species: ["Somei Yoshino cherry", "weeping cherry", "double-flowered cherry", "mountain cherry"],
    publishedBytes: 4.7 * 1024 * 1024,
    publishedTriangles: 20617,
    publishedMeshes: 12,
    publishedMaterials: 5,
    publishedTextures: 6,
    ecologicalFit: "ornamental-or-special-grove-only"
  },
  {
    id: "seasonal",
    name: "Nature Tree Seasonal Kit",
    page: "https://3d.freegameui.net/en/models/nature-tree-seasonal-kit",
    url: "https://3d-api.freegameui.net/files/models/nature-tree-seasonal-kit/138766eb7da3/glb.glb?dl=1",
    species: ["cherry blossom", "Japanese maple", "ginkgo", "weeping willow"],
    publishedBytes: 8.6 * 1024 * 1024,
    publishedTriangles: 9321,
    publishedMeshes: 12,
    publishedMaterials: 5,
    publishedTextures: 15,
    ecologicalFit: "selective-ornamental-and-river-edge"
  }
];

const results = [];
await mkdir(OUTPUT_DIR, { recursive: true });
for (const kit of KITS) {
  const response = await fetch(kit.url, {
    headers: { "User-Agent": "ECLIPSE-Forest-Asset-Audit/1.0" }
  });
  if (!response.ok) throw new Error(`${kit.id} kit download failed: HTTP ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const inspection = inspectGlbContainer(bytes, { maxBytes: MAX_BYTES });
  if (inspection.externalUris.length > 0) {
    throw new Error(`${kit.id} GLB references external files; dependency package audit is required.`);
  }
  if (inspection.meshCount === 0 || inspection.meshNodeCount === 0) {
    throw new Error(`${kit.id} GLB contains no usable mesh nodes.`);
  }
  const filename = `freegameui-${kit.id}-tree-kit.glb`;
  const assetPath = `/assets/models/forest/candidates/${filename}`;
  await writeFile(path.join(OUTPUT_DIR, filename), bytes);
  results.push({
    source: {
      name: kit.name,
      page: kit.page,
      downloadUrl: kit.url,
      license: "CC0-1.0",
      claimedSpecies: kit.species,
      ecologicalFit: kit.ecologicalFit,
      published: {
        bytes: kit.publishedBytes,
        triangles: kit.publishedTriangles,
        meshes: kit.publishedMeshes,
        materials: kit.publishedMaterials,
        textures: kit.publishedTextures
      },
      distinctSourceModelCount: 1,
      note: "One bundled GLB source kit. The listed tree forms are not counted as separate imported source models."
    },
    download: {
      bytes: inspection.bytes,
      maxAllowedBytes: MAX_BYTES,
      withinBudget: inspection.bytes <= MAX_BYTES,
      format: "GLB 2.0",
      ...inspection
    },
    assetPath,
    runtimeDecision: "candidate-only",
    approval: {
      sourcePreviewReview: kit.id === "broadleaf" ? "preview inspected; in-engine review still required" : "source listing inspected; visual in-engine review still required",
      geometryReview: "container inspected; individual mesh topology and LODs not yet reviewed",
      runtimeProfiling: "not performed",
      assetStoredInProject: true,
      enabledForPlacement: false
    }
  });
}

const report = {
  auditedAt: new Date().toISOString(),
  policy: {
    license: "CC0-1.0",
    maxPackageBytes: MAX_BYTES,
    allAssetsCandidateOnly: true,
    bundledKitsCountAsOneSourceAssetEach: true
  },
  totalDownloadedBytes: results.reduce((sum, item) => sum + item.download.bytes, 0),
  kits: results
};
await writeFile(OUTPUT, JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({
  totalDownloadedBytes: report.totalDownloadedBytes,
  kits: results.map(item => ({
    name: item.source.name,
    bytes: item.download.bytes,
    meshes: item.download.meshCount,
    meshNodes: item.download.meshNodeCount,
    triangles: item.download.triangleCount,
    externalUris: item.download.externalUris,
    assetPath: item.assetPath
  }))
}, null, 2));
