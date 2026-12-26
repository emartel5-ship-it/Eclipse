import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const OUTPUT_ROOT = path.join(ROOT, "public/assets/textures/terrain");
const CATALOG_PATH = path.join(ROOT, "src/world/terrain/terrain-texture-catalog.js");
const USER_AGENT = "ECLIPSE-Terrain-Texture-Importer/1.0 (https://github.com/emartel5-ship-it/Eclipse)";
const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MAX_TOTAL_BYTES = 32 * 1024 * 1024;

// Focus imports on high-impact gameplay surfaces. This batch includes the
// alpine ground layers plus a dedicated stratified cliff-face material for
// exposed mountain walls. All sources are CC0 and validated from Poly Haven
// metadata before download.
const SETS = [
  { key: "forest/forest-floor", id: "forest_floor", name: "Forest Floor" },
  { key: "forest/mossy-soil", id: "forrest_ground_01", name: "Forest Ground 01" },
  { key: "forest/wet-riverbank", id: "brown_mud_leaves_01", name: "Brown Mud Leaves 01" },
  { key: "forest/forest-rock", id: "forest_ground_04", name: "Forest Ground 04" },
  { key: "highlands/alpine-grass", id: "sparse_grass", name: "Sparse Grass" },
  { key: "highlands/mountain-meadow", id: "rocky_terrain_02", name: "Rocky Terrain 02" },
  { key: "highlands/alpine-stone", id: "rock_ground", name: "Rock Ground" },
  { key: "highlands/weathered-cliff", id: "cliff_side", name: "Cliff Side" },
  { key: "kingdom/overgrown-grass", id: "leafy_grass", name: "Leafy Grass" },
  { key: "kingdom/damp-earth", id: "dirt", name: "Dirt" },
  { key: "kingdom/ancient-paving", id: "concrete_rock_path", name: "Concrete Rock Path" },
  { key: "kingdom/weathered-masonry", id: "rock_path", name: "Rock Path" },
  { key: "sanctuary/dark-ground", id: "rocks_ground_08", name: "Rocks Ground 08" },
  { key: "sanctuary/dark-stone", id: "rocks_ground_01", name: "Rocks Ground 01" }
];

async function fetchJson(url) {
  const response = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!response.ok) throw new Error("HTTP " + response.status + " fetching " + url);
  return response.json();
}

function chooseFile(files, aliases, preferredFormats) {
  const maps = files;
  if (!maps || typeof maps !== "object") return null;
  const resolutions = Object.keys(maps[aliases[0]] ?? {}).sort((a, b) => {
    const rank = value => value === "1k" ? 0 : value === "2k" ? 1 : 2;
    return rank(a) - rank(b);
  });
  for (const resolution of resolutions) {
    for (const alias of aliases) {
      const formats = maps?.[alias]?.[resolution];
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
  if (metadata.type !== 1 || !/ground|terrain|rock|cliff/i.test(metadata.category ?? "") ||
      !metadata.authors || !metadata.name) {
    throw new Error("Poly Haven metadata validation failed for " + set.id);
  }
  const files = await fetchJson("https://api.polyhaven.com/files/" + set.id);
  const mapDefinitions = {
    albedo: { aliases: ["Diffuse", "diffuse", "diff"], formats: ["jpg"] },
    normal: { aliases: ["nor_gl"], formats: ["jpg"] },
    roughness: { aliases: ["Rough", "rough"], formats: ["jpg"] },
    ambientOcclusion: { aliases: ["AO", "ao"], formats: ["jpg"] }
  };
  const paths = {};
  for (const [mapName, options] of Object.entries(mapDefinitions)) {
    const entry = chooseFile(files, options.aliases, options.formats);
    if (!entry) throw new Error("Missing " + mapName + " map for " + set.id);
    const extension = entry.format;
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
console.log("Imported " + Object.keys(catalog).length + " terrain PBR sets (" + totalBytes + " bytes total).");
