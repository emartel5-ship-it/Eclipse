import { IMPORTED_TERRAIN_TEXTURE_SETS } from "./terrain-texture-catalog.js";
import { TERRAIN_SURFACE_MATERIAL_IDS } from "./terrain-surface-style.js";

const TEXTURE_ROOT = "/assets/textures/terrain";

const DEFINITIONS = {
  "forest-floor": ["forest/forest-floor", 5.5, 0.96, 0.0],
  "forest-moss": ["forest/mossy-soil", 3.2, 0.94, 0.0],
  "forest-riverbank": ["forest/wet-riverbank", 4.0, 0.88, 0.0],
  "forest-rock": ["forest/forest-rock", 3.0, 0.91, 0.0],
  "highland-grass": ["highlands/alpine-grass", 5.0, 0.95, 0.0],
  "mountain-meadow": ["highlands/mountain-meadow", 4.5, 0.93, 0.0],
  "high-alpine-stone": ["highlands/alpine-stone", 2.8, 0.90, 0.0],
  // Snow uses the fine alpine surface maps with a pale vertex/material tint
  // until a dedicated snow PBR set is added; it is only assigned to high,
  // relatively flat summit surfaces.
  "alpine-snow": ["highlands/alpine-stone", 3.4, 0.88, 0.0],
  "highland-cliff": ["highlands/alpine-stone", 5.0, 0.98, 0.0],
  "kingdom-grass": ["kingdom/overgrown-grass", 4.5, 0.96, 0.0],
  "kingdom-damp-earth": ["kingdom/damp-earth", 3.8, 0.90, 0.0],
  "kingdom-ruin-stone": ["kingdom/ancient-paving", 2.4, 0.92, 0.0],
  // Weathered cliff strata are reserved for exposed rock in the Kingdom
  // and Sanctuary. The Highlands keep their finer, less-banded alpine stone.
  "kingdom-weathered-rock": ["highlands/weathered-cliff", 4.2, 0.97, 0.0],
  "sanctuary-ground": ["sanctuary/dark-ground", 4.0, 0.95, 0.0],
  "sanctuary-stone": ["highlands/weathered-cliff", 3.6, 0.88, 0.0],
  "moonwell-stone": ["kingdom/ancient-paving", 1.8, 0.84, 0.0],
  "road-gravel": ["shared/packed-road-gravel", 2.2, 0.99, 0.0]
};

function makeReservedTextureMapSet(textureSetId) {
  const base = TEXTURE_ROOT + "/" + textureSetId;
  return Object.freeze({
    albedo: base + "/albedo.webp",
    normal: base + "/normal.webp",
    roughness: base + "/roughness.webp",
    ambientOcclusion: base + "/ao.webp"
  });
}

const MATERIAL_LIBRARY = Object.freeze(Object.fromEntries(
  TERRAIN_SURFACE_MATERIAL_IDS.map(materialId => {
    const definition = DEFINITIONS[materialId];
    if (!definition) throw new Error("Missing terrain texture definition: " + materialId);
    const [textureSetId, tileMeters, roughness, metalness] = definition;
    const importedSet = IMPORTED_TERRAIN_TEXTURE_SETS[textureSetId] ?? null;
    return [materialId, Object.freeze({
      id: materialId,
      textureSetId,
      textureStatus: importedSet ? "imported" : "not-imported",
      source: importedSet?.source ?? null,
      sourceUrl: importedSet?.sourceUrl ?? null,
      license: importedSet?.license ?? null,
      maps: Object.freeze({ ...(importedSet?.maps ?? makeReservedTextureMapSet(textureSetId)) }),
      uv: Object.freeze({
        worldSpace: true,
        tileMeters,
        repeatPerMeter: 1 / tileMeters
      }),
      pbr: Object.freeze({
        roughness,
        metalness,
        useNormalMap: true,
        useRoughnessMap: true,
        useAmbientOcclusionMap: true
      }),
      colorSpace: Object.freeze({
        albedo: "srgb",
        normal: "linear",
        roughness: "linear",
        ambientOcclusion: "linear"
      })
    })];
  })
));

/** Returns an authored terrain material contract and its verified import state. */
export function getTerrainMaterialDefinition(materialId) {
  return MATERIAL_LIBRARY[materialId] ?? null;
}

export function getAllTerrainMaterialDefinitions() {
  return Object.freeze(Object.values(MATERIAL_LIBRARY));
}

export const TERRAIN_MATERIAL_LIBRARY = MATERIAL_LIBRARY;
