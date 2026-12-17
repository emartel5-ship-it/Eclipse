import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const PACK_URL = "https://3dassets.dev/api/v1/packs/temperate-forest-ecology";
const OUTPUT_ROOT = path.join(ROOT, "public/assets/models/forest/temperate-ecology");
const CATALOG_PATH = path.join(ROOT, "src/world/environment/temperate-forest-model-catalog.js");
const USER_AGENT = "ECLIPSE-Forest-Asset-Importer/1.0 (https://github.com/emartel5-ship-it/Eclipse)";
const MAX_TOTAL_BYTES = 16 * 1024 * 1024;
const MAX_FILE_BYTES = 1024 * 1024;
const MAX_MODEL_TRIANGLES = 25000;

function classifyRole(asset) {
  const title = asset.title.toLowerCase();
  if (/\b(rock|boulder|stone|cliff|crag|outcrop|cobble|scree)\b/.test(title)) return "rock";
  if (/\b(log|root|stump|trunk|branch|deadwood|fallen|woodpile|brash|bark|snag|stool cut)\b/.test(title)) return "deadwood";
  if (/\b(anthill|badger|soil scrape|earth bank|woodland pool)\b/.test(title)) return "habitat";
  if (/\b(willow|alder|reed|sedge|marsh|bog|wetland|river)\b/.test(title)) return "wetland";
  if (/\b(shrub|bush|hazel|holly|sapling|seedling|coppice|young|understorey|understory|thicket|scrub|juniper|bilberry|blackthorn|dogwood|hawthorn|gorse|heather|rhododendron|dog rose|elder)\b/.test(title)) return "understory";
  if (/\b(tree|oak|beech|birch|ash|cherry|chestnut|maple|fir|larch|spruce|pine|yew|rowan|sycamore|aspen|lime|hornbeam)\b/.test(title)) return "canopy";
  if (/\b(fern|bracken|grass|moss|mushroom|fung|chanterelle|agaric|morel|penny bun|puffball|inkcap|turkeytail|flower|plant|litter|leaf|leaves|herb|ivy|bluebell|parsley|foxglove|nettle|willowherb|garlic|anemone|earthstar|carpet|clump|mound)\b/.test(title)) return "groundcover";
  return "habitat";
}
function safeSlug(value) {
  const slug = String(value).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
  if (!slug || slug.length > 120) throw new Error("Unsafe or invalid model slug: " + value);
  return slug;
}

function verifyGlb(bytes, expectedSize, title) {
  if (bytes.length < 20) throw new Error(title + " GLB is too small.");
  if (bytes.toString("ascii", 0, 4) !== "glTF") throw new Error(title + " is not a binary glTF file.");
  if (bytes.readUInt32LE(4) !== 2) throw new Error(title + " is not glTF 2.0.");
  if (bytes.readUInt32LE(8) !== bytes.length) throw new Error(title + " GLB length header does not match its bytes.");
  if (Number.isFinite(expectedSize) && Math.abs(expectedSize - bytes.length) > 16) {
    throw new Error(title + " file size mismatch exceeds the 16-byte metadata tolerance: expected " +
      expectedSize + ", received " + bytes.length);
  }
  const jsonLength = bytes.readUInt32LE(12);
  const jsonType = bytes.readUInt32LE(16);
  if (jsonType !== 0x4e4f534a || jsonLength < 2 || 20 + jsonLength > bytes.length) {
    throw new Error(title + " has an invalid GLB JSON chunk.");
  }
  const document = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString("utf8").trim());
  if (document.asset?.version !== "2.0" || !Array.isArray(document.meshes) || document.meshes.length === 0) {
    throw new Error(title + " has no valid glTF 2.0 mesh scene.");
  }
  return document;
}

async function fetchJson(url) {
  const response = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!response.ok) throw new Error("HTTP " + response.status + " fetching " + url);
  return response.json();
}

async function fetchModel(asset) {
  const url = new URL(asset.cdnUrl);
  if (url.protocol !== "https:" || url.hostname !== "cdn.3dassets.dev" ||
      !/^\/assets\/[0-9]+\/v1\/model\.glb$/.test(url.pathname)) {
    throw new Error("Rejected unexpected model URL for " + asset.title);
  }
  if (!Number.isFinite(asset.stats?.fileSize) || asset.stats.fileSize <= 0 ||
      asset.stats.fileSize > MAX_FILE_BYTES) {
    throw new Error("Rejected file size for " + asset.title);
  }
  if (!Number.isFinite(asset.stats?.triangles) || asset.stats.triangles <= 0 ||
      asset.stats.triangles > MAX_MODEL_TRIANGLES) {
    throw new Error("Rejected triangle count for " + asset.title);
  }

  const response = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!response.ok) throw new Error("HTTP " + response.status + " downloading " + asset.title);
  const bytes = Buffer.from(await response.arrayBuffer());
  verifyGlb(bytes, asset.stats.fileSize, asset.title);
  return bytes;
}

function makeCatalogSource(assets) {
  const roleGroups = {
    canopy: [],
    understory: [],
    wetland: [],
    groundcover: [],
    deadwood: [],
    rock: [],
    habitat: []
  };
  const entries = [];

  for (const asset of assets) {
    const slug = safeSlug(asset.slug);
    const assetId = "ecology_" + slug.replace(/-/g, "_");
    const role = classifyRole(asset);
    roleGroups[role].push(assetId);
    const definition = {
      path: "/assets/models/forest/temperate-ecology/" + slug + ".glb",
      role,
      status: "imported",
      title: asset.title,
      source: "3DAssets.dev — Forest Trees and Woodland Plants",
      sourceUrl: asset.url,
      license: "CC0-1.0",
      aiGenerated: asset.aiGenerated === true,
      artDirectionTier: "candidate",
      artDirectionReview: "unreviewed",
      triangles: asset.stats.triangles,
      bytes: asset.stats.fileSize
    };
    entries.push("  " + assetId + ": Object.freeze(" + JSON.stringify(definition) + ")");
  }

  const lines = [
    "/**",
    " * Generated by scripts/import-temperate-forest-model-library.mjs.",
    " * Source pack: 3DAssets.dev Forest Trees and Woodland Plants (CC0 1.0).",
    " * The source pack discloses AI generation for all 112 entries; four starter scenes are excluded.",
    " */",
    "export const TEMPERATE_FOREST_MODEL_CATALOG = Object.freeze({",
    entries.join(",\n"),
    "});",
    "",
    "export const TEMPERATE_FOREST_ASSET_ROLES = Object.freeze({"
  ];
  for (const [role, ids] of Object.entries(roleGroups)) {
    lines.push("  " + role + ": Object.freeze(" + JSON.stringify(ids.sort()) + "),");
  }
  lines.push("});", "");
  return lines.join("\n");
}

const payload = await fetchJson(PACK_URL);
const pack = payload.data ?? payload;
const allAssets = payload.assets ?? pack.assets;
if (!Array.isArray(allAssets) || allAssets.length !== 112 || pack.assetCount !== 112) {
  throw new Error("Expected the published 112-entry forest pack; source inventory changed.");
}
if (pack.licenseLabel !== "CC0 1.0 Universal" || pack.aiGenerated !== true ||
    pack.aiGeneratedAssetCount !== 112 || allAssets.some(asset =>
      asset.status !== "published" || asset.license?.slug !== "cc0-1.0" ||
      !["nature", "environments"].includes(asset.category?.slug)
    )) {
  const invalidAssets = allAssets.filter(asset =>
    asset.status !== "published" || asset.license?.slug !== "cc0-1.0" ||
    !["nature", "environments"].includes(asset.category?.slug)
  ).map(asset => ({
    slug: asset.slug,
    status: asset.status,
    license: asset.license?.slug,
    category: asset.category?.slug
  }));
  throw new Error("Pack license/provenance or an individual asset check changed: " +
    JSON.stringify({
      licenseLabel: pack.licenseLabel,
      aiGenerated: pack.aiGenerated,
      aiGeneratedAssetCount: pack.aiGeneratedAssetCount,
      invalidAssets
    }));
}
const assets = allAssets.filter(asset => asset.category.slug === "nature");
const sceneEntries = allAssets.filter(asset => asset.category.slug === "environments");
if (assets.length < 100 || sceneEntries.length !== 4) {
  throw new Error("Expected at least 100 individual nature models and exactly four non-model starter scenes.");
}

const expectedTotal = assets.reduce((sum, asset) => sum + (asset.stats?.fileSize ?? 0), 0);
const expectedTriangles = assets.reduce((sum, asset) => sum + (asset.stats?.triangles ?? 0), 0);
if (expectedTotal > MAX_TOTAL_BYTES || expectedTriangles > 300000) {
  throw new Error("Pack exceeds the ECLIPSE size or geometry budget.");
}

await rm(OUTPUT_ROOT, { recursive: true, force: true });
await mkdir(OUTPUT_ROOT, { recursive: true });
let totalBytes = 0;
const hashes = [];

for (const asset of assets) {
  const slug = safeSlug(asset.slug);
  const bytes = await fetchModel(asset);
  totalBytes += bytes.length;
  if (totalBytes > MAX_TOTAL_BYTES) throw new Error("Downloaded forest library exceeds its total byte budget.");
  const destination = path.join(OUTPUT_ROOT, slug + ".glb");
  await writeFile(destination, bytes);
  hashes.push({
    slug,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    bytes: bytes.length
  });
  console.log("Verified " + asset.title + " (" + asset.stats.triangles + " triangles, " + bytes.length + " bytes)");
}

if (Math.abs(totalBytes - expectedTotal) > assets.length * 16) {
  throw new Error("Total downloaded size differs from published metadata beyond the per-file padding tolerance: expected " +
    expectedTotal + ", received " + totalBytes);
}
await writeFile(CATALOG_PATH, makeCatalogSource(assets));
const roleCounts = Object.fromEntries(Object.entries({}).map(([key, value]) => [key, value.length]));
console.log("Imported " + assets.length + " individual CC0 nature models; " + totalBytes + " bytes; " +
  expectedTriangles + " triangles; SHA-256 records: " + hashes.length);
