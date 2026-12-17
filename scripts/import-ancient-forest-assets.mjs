import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const OUTPUT_ROOT = path.join(ROOT, "public/assets/models/forest/polyhaven");
const MANIFEST_PATH = path.join(ROOT, "src/world/environment/ancient-forest-asset-manifest.js");
const USER_AGENT = "ECLIPSE-Forest-Asset-Importer/1.0 (https://github.com/emartel5-ship-it/Eclipse)";
const MAX_FILE_BYTES = 30 * 1024 * 1024;
const MAX_TOTAL_BYTES = 140 * 1024 * 1024;

const SOURCES = [
  { assetId: "fern_cluster", slug: "fern_02" },
  { assetId: "shrub_02", slug: "shrub_02" },
  { assetId: "shrub_03", slug: "shrub_03" },
  { assetId: "shrub_04", slug: "shrub_04" },
  { assetId: "tree_stump_01", slug: "tree_stump_01" },
  { assetId: "tree_stump_02", slug: "tree_stump_02" },
  { assetId: "single_root", slug: "single_root" },
  { assetId: "nettle_plant", slug: "nettle_plant" },
  { assetId: "periwinkle_plant", slug: "periwinkle_plant" },
  { assetId: "shrub_sorrel_01", slug: "shrub_sorrel_01" },
  { assetId: "weed_plant_02", slug: "weed_plant_02" },
  { assetId: "dandelion_01", slug: "dandelion_01" }
];

let totalDownloaded = 0;

async function getJson(url) {
  const response = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response.json();
}

function safeRelativePath(value) {
  const normalized = String(value).replaceAll("\\", "/");
  if (!normalized || normalized.startsWith("/") || normalized.split("/").some(part => part === ".." || part === ".")) {
    throw new Error(`Unsafe asset dependency path: ${value}`);
  }
  return normalized;
}

async function downloadFile(file, destination) {
  if (!file?.url) throw new Error("Poly Haven file entry has no download URL.");
  if (Number.isFinite(file.size) && file.size > MAX_FILE_BYTES) {
    throw new Error(`File exceeds the ${MAX_FILE_BYTES} byte safety limit.`);
  }
  const response = await fetch(file.url, { headers: { "User-Agent": USER_AGENT } });
  if (!response.ok) throw new Error(`Download failed with HTTP ${response.status}: ${file.url}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > MAX_FILE_BYTES) throw new Error("Downloaded file exceeds the safety limit.");
  if (Number.isFinite(file.size) && file.size !== bytes.length) {
    throw new Error(`Size mismatch for ${file.url}: expected ${file.size}, received ${bytes.length}`);
  }
  if (file.md5) {
    const digest = createHash("md5").update(bytes).digest("hex");
    if (digest.toLowerCase() !== file.md5.toLowerCase()) throw new Error(`MD5 mismatch for ${file.url}`);
  }
  totalDownloaded += bytes.length;
  if (totalDownloaded > MAX_TOTAL_BYTES) throw new Error("Forest import batch exceeded its total download safety limit.");
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, bytes);
  return bytes;
}

async function findModelFile(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      const nested = await findModelFile(fullPath);
      if (nested) return nested;
    } else if (/\.(gltf|glb)$/i.test(entry.name)) {
      return fullPath;
    }
  }
  return null;
}

async function importOne({ assetId, slug }) {
  const info = await getJson(`https://api.polyhaven.com/info/${slug}`);
  if (info.type !== 2) throw new Error(`${slug} is not a Poly Haven 3D model.`);
  const payload = await getJson(`https://api.polyhaven.com/files/${slug}`);
  const files = payload.data ?? payload;
  const resolutions = Object.keys(files.gltf ?? {});
  const resolution = ["1k", "2k", "4k", "8k"].find(value => resolutions.includes(value));
  if (!resolution) throw new Error(`${slug} has no supported GLTF resolution.`);
  const modelFile = files.gltf[resolution]?.gltf;
  if (!modelFile?.url) throw new Error(`${slug} has no GLTF download.`);

  const destination = path.join(OUTPUT_ROOT, slug);
  await rm(destination, { recursive: true, force: true });
  await mkdir(destination, { recursive: true });

  const urlPath = new URL(modelFile.url).pathname;
  const extension = path.extname(decodeURIComponent(urlPath)).toLowerCase();
  const temporaryMain = path.join(destination, extension === ".zip" ? "model.zip" : "model.download");
  const mainBytes = await downloadFile(modelFile, temporaryMain);
  let scenePath;

  if (mainBytes.subarray(0, 2).toString() === "PK" || extension === ".zip") {
    execFileSync("unzip", ["-q", temporaryMain, "-d", destination]);
    await rm(temporaryMain, { force: true });
    scenePath = await findModelFile(destination);
  } else {
    const isGlb = mainBytes.subarray(0, 4).toString() === "glTF";
    const mainName = isGlb ? "scene.glb" : "scene.gltf";
    scenePath = path.join(destination, mainName);
    await writeFile(scenePath, mainBytes);
    if (!isGlb) {
      const gltf = JSON.parse(mainBytes.toString("utf8"));
      if (!gltf.asset?.version || !Array.isArray(gltf.meshes)) {
        throw new Error(`${slug} returned an invalid glTF scene.`);
      }
      for (const [relativePath, dependency] of Object.entries(modelFile.include ?? {})) {
        const safePath = safeRelativePath(relativePath);
        await downloadFile(dependency, path.join(destination, safePath));
      }
    }
  }

  await rm(temporaryMain, { force: true });
  if (!scenePath) throw new Error(`${slug} archive contains no glTF/GLB scene.`);
  if (scenePath.endsWith(".gltf")) {
    const scene = JSON.parse(await readFile(scenePath, "utf8"));
    if (!scene.asset?.version || !Array.isArray(scene.meshes)) {
      throw new Error(`${slug} extracted an invalid glTF scene.`);
    }
  } else {
    const bytes = await readFile(scenePath);
    if (bytes.subarray(0, 4).toString() !== "glTF") throw new Error(`${slug} extracted an invalid GLB scene.`);
  }

  const relativeScene = path.relative(ROOT, scenePath).split(path.sep).join("/");
  const publicPath = "/" + relativeScene.replace(/^public\//, "");
  console.log(`Imported ${assetId} from Poly Haven ${slug} (${resolution}, ${(totalDownloaded / 1024 / 1024).toFixed(1)} MB batch): ${publicPath}`);
  return { assetId, publicPath };
}

const manifestOriginal = await readFile(MANIFEST_PATH, "utf8");
let manifest = manifestOriginal;
const imported = [];
const failures = [];

for (const source of SOURCES) {
  const manifestLine = manifest.split("\n").find(line => line.includes(`${source.assetId}: Object.freeze`));
  if (manifestLine?.includes('status: "imported"')) {
    console.log(`Skipping already imported asset ${source.assetId}.`);
    continue;
  }
  if (!manifestLine?.includes('status: "pending"')) {
    failures.push({ assetId: source.assetId, message: "Manifest entry is missing or has an unknown status." });
    continue;
  }
  try {
    const result = await importOne(source);
    const escapedId = source.assetId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(`(${escapedId}: Object\\.freeze\\(\\{ path: ")[^"]+(", role: "[^"]+", status: )"pending"( \\})`);
    if (!pattern.test(manifest)) throw new Error(`Manifest entry not found or not pending: ${source.assetId}`);
    manifest = manifest.replace(pattern, `$1${result.publicPath}$2"imported"$3`);
    imported.push(source.assetId);
  } catch (error) {
    failures.push({ assetId: source.assetId, message: error instanceof Error ? error.message : String(error) });
    console.error(`Could not import ${source.assetId}: ${error instanceof Error ? error.message : error}`);
  }
}

if (imported.length === 0 && failures.length === 0) {
  console.log("All configured forest source assets are already imported.");
} else if (imported.length === 0) {
  throw new Error("No forest assets were imported. The repository was left unchanged.");
}

await writeFile(MANIFEST_PATH, manifest);
console.log(`Imported ${imported.length}/${SOURCES.length} forest assets: ${imported.join(", ")}`);
if (failures.length) console.warn(`Some assets remain pending: ${JSON.stringify(failures)}`);
