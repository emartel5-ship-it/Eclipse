import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const OUTPUT_ROOT = path.join(ROOT, "public/assets/textures/terrain");
const CATALOG_PATH = path.join(ROOT, "src/world/terrain/terrain-texture-catalog.js");
const USER_AGENT = "ECLIPSE-Terrain-Texture-Importer/1.0 (https://github.com/emartel5-ship-it/Eclipse)";
const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MAX_TOTAL_BYTES = 24 * 1024 * 1024;

// A deliberately small first batch: establish a coherent forest ground palette
// before expanding into the other regions.
const SETS = [
  { key: "forest/forest-floor", id: "forest_floor", name: "Forest Floor" },
  { key: "forest/mossy-soil", id: "forrest_ground_01", name: "Forest Ground 01" },
  { key: "forest/wet-riverbank", id: "brown_mud_leaves_01", name: "Brown Mud Leaves 01" },
  { key: "forest/forest-rock", id: "forest_ground_04", name: "Forest Ground 04" }
];

async function fetchJson(url) {
  const response = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!response.ok) throw new Error("HTTP " + response.status + " fetching " + url);
  return response.json();
}

function chooseFile(files, aliases, preferredFormats) {
  const maps = files?.["$map"];
  if (!maps || typeof maps !== "object") return null;
  const resolutions = Object.keys(maps).sort((a, b) => {
    const rank = value => value === "1k" ? 0 : value === "2k" ? 1 : 2;
    return rank(a) - rank(b);
  });
  for (const resolution of resolutions) {
    const mapGroup = maps[resolution];
    for (const alias of aliases) {
      const formats = mapGroup?.[alias];
      if (!formats || typeof formats !== "object") continue;
      for (const format of preferredFormats) {
        const entry = formats[format];
        if (entry?.url && Number.isFinite(entry.size) && entry.size > 0) {
          return { ...entry, resolution, map: alias, format };
        }
      }
    }
  }
  return null;
}

function safeDestination(root, relative) {
  const destination = path.resolve(root, relative);
  if (!destination.startsWith(root + path.sep)) throw new Error("Rejected unsafe texture destination.");
  return destination;
}

async function downloadMap(entry, destination, label) {
  if (!entry || !Number.isFinite(entry.size) || entry.size > MAX_FILE_BYTES) {
    throw new Error(label + " is missing or exceeds the per-map size budget.");
  }
  const url = new URL(entry.url);
  if (url.protocol !== "https:" || url.hostname !== "dl.polyhaven.org" ||
      !url.pathname.startsWith("/file/ph-assets/")) {
    throw new Error("Rejected unexpected Poly Haven download URL for " + label);
  }
  const response = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!response.ok) throw new Error("HTTP " + response.status + " downloading " + label);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length !== entry.size) throw new Error(label + " size mismatch.");
  const md5 = createHash("md5").update(bytes).digest("hex");
  if (entry.md5 && md5 !== entry.md5) throw new Error(label + " MD5 checksum mismatch.");
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, bytes);
  return { bytes: bytes.length, md5 };
}

const catalog = {};
let totalBytes = 0;
for (const set of SETS) {
  const metadata = await fetchJson("https://api.polyhaven.com/info/" + set.id);
  if (metadata.type !== 1 || !/ground|terrain/i.test(metadata.category ?? "") ||
      !metadata.authors || !metadata.name) {
    throw new Error("Poly Haven metadata validation failed for " + set.id);
  }
  const files = await fetchJson("https://api.polyhaven.com/files/" + set.id);
  console.log("Poly Haven file map shape for " + set.id + ": " + JSON.stringify(files).slice(0, 5000));
  const mapDefinitions = {
    albedo: { aliases: ["diff", "diffuse"], formats: ["jpg", "png"] },
    normal: { aliases: ["nor_gl"], formats: ["png", "jpg"] },
    roughness: { aliases: ["rough"], formats: ["jpg", "png"] },
    ambientOcclusion: { aliases: ["ao"], formats: ["jpg", "png"] }
  };
  const paths = {};
  for (const [mapName, options] of Object.entries(mapDefinitions)) {
    const entry = chooseFile(files, options.aliases, options.formats);
    if (!entry) throw new Error("Missing " + mapName + " map for " + set.id);
    const extension = entry.format === "jpg" ? "jpg" : "png";
    const relative = set.key + "/" + mapName + "." + extension;
    const result = await downloadMap(entry, safeDestination(OUTPUT_ROOT, relative), set.id + " " + mapName);
    totalBytes += result.bytes;
    if (totalBytes > MAX_TOTAL_BYTES) throw new Error("Terrain texture library exceeded total size budget.");
    paths[mapName] = "/assets/textures/terrain/" + relative;
  }
  catalog[set.key] = Object.freeze({
    source: "Poly Haven",
    sourceUrl: "https://polyhaven.com/a/" + set.id,
    license: "CC0-1.0",
    author: Object.keys(metadata.authors).join(", "),
    name: metadata.name,
    maps: paths
  });
  console.log("Imported verified 1K terrain texture set: " + metadata.name);
}

const lines = [
  "/** Generated by scripts/import-terrain-texture-library.mjs. Poly Haven assets are CC0. */",
  "export const IMPORTED_TERRAIN_TEXTURE_SETS = Object.freeze({",
  ...Object.entries(catalog).map(([key, value]) =>
    "  " + JSON.stringify(key) + ": Object.freeze(" + JSON.stringify(value) + "),"),
  "});",
  ""
];
await writeFile(CATALOG_PATH, lines.join("\n"));
console.log("Imported " + Object.keys(catalog).length + " terrain PBR sets (" + totalBytes + " bytes).");
