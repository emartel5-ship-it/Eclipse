import {
  Color,
  MeshStandardMaterial,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace
} from "three";
import { getAllTerrainMaterialDefinitions } from "./terrain-material-library.js";
import { TERRAIN_SURFACE_PALETTES } from "./terrain-surface-style.js";

function configureTexture(texture, definition, colorSpace) {
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.colorSpace = colorSpace;
  texture.repeat.set(definition.uv.repeatPerMeter, definition.uv.repeatPerMeter);
  texture.needsUpdate = true;
  return texture;
}

async function loadTexture(textureLoader, url, definition, colorSpace) {
  return configureTexture(
    await textureLoader.loadAsync(url),
    definition,
    colorSpace
  );
}

function validateMaterialDefinition(definition) {
  if (!definition || typeof definition.id !== "string" ||
      definition.id.length === 0 || !definition.pbr || !definition.uv ||
      !definition.maps) {
    throw new Error("Invalid terrain PBR material definition.");
  }
  if (definition.textureStatus !== "imported" &&
      definition.textureStatus !== "not-imported") {
    throw new Error("Terrain textureStatus must be 'imported' or 'not-imported'.");
  }
  if (!Number.isFinite(definition.uv.repeatPerMeter) ||
      definition.uv.repeatPerMeter <= 0) {
    throw new Error("Terrain texture repeatPerMeter must be a positive finite number.");
  }
  for (const key of ["roughness", "metalness"]) {
    if (!Number.isFinite(definition.pbr[key]) ||
        definition.pbr[key] < 0 || definition.pbr[key] > 1) {
      throw new Error("Terrain PBR " + key + " must be between 0 and 1.");
    }
  }
  if (definition.textureStatus === "imported") {
    const requiredMaps = ["albedo"];
    if (definition.pbr.useNormalMap) requiredMaps.push("normal");
    if (definition.pbr.useRoughnessMap) requiredMaps.push("roughness");
    if (definition.pbr.useAmbientOcclusionMap) requiredMaps.push("ambientOcclusion");
    for (const key of requiredMaps) {
      if (typeof definition.maps[key] !== "string" ||
          definition.maps[key].trim().length === 0) {
        throw new Error("Imported terrain material '" + definition.id +
          "' is missing its " + key + " texture path.");
      }
    }
  }
}

/**
 * Creates the material array expected by the terrain chunk adapter.
 * Each imported texture set loads independently: one missing Poly Haven map
 * falls back to its authored palette without discarding other successful PBR
 * sets. Failed partial loads dispose every map that did succeed.
 */
export async function createTerrainPbrMaterialSet({
  textureLoader,
  materialDefinitions = getAllTerrainMaterialDefinitions()
} = {}) {
  if (!Array.isArray(materialDefinitions) || materialDefinitions.length === 0) {
    throw new Error("Terrain PBR material definitions are required.");
  }

  const materials = [];
  const materialIds = [];
  const fallbackMaterialIds = [];
  const failedTextureSets = [];

  try {
    for (const definition of materialDefinitions) {
      validateMaterialDefinition(definition);

      const palette = TERRAIN_SURFACE_PALETTES[definition.id];
      const material = new MeshStandardMaterial({
        color: new Color(...(palette?.color ?? [0.4, 0.4, 0.4])),
        roughness: definition.pbr.roughness,
        metalness: definition.pbr.metalness
      });
      // Keep steep alpine faces on the same fine-grained natural stone set as
      // exposed summit rock. A restrained normal response avoids turning
      // high-frequency surface relief into distant, repeated visual bands.
      if (definition.id === "highland-cliff") {
        material.normalScale.set(0.12, 0.12);
      }

      if (definition.textureStatus === "imported") {
        if (!textureLoader || typeof textureLoader.loadAsync !== "function") {
          material.dispose();
          throw new Error("An asynchronous Three.js texture loader is required for imported terrain maps.");
        }

        const requests = [
          loadTexture(textureLoader, definition.maps.albedo, definition, SRGBColorSpace),
          definition.pbr.useNormalMap
            ? loadTexture(textureLoader, definition.maps.normal, definition, NoColorSpace)
            : Promise.resolve(null),
          definition.pbr.useRoughnessMap
            ? loadTexture(textureLoader, definition.maps.roughness, definition, NoColorSpace)
            : Promise.resolve(null),
          definition.pbr.useAmbientOcclusionMap
            ? loadTexture(textureLoader, definition.maps.ambientOcclusion, definition, NoColorSpace)
            : Promise.resolve(null)
        ];
        const results = await Promise.allSettled(requests);
        const failed = results.find(result => result.status === "rejected");
        if (failed) {
          for (const result of results) {
            if (result.status === "fulfilled") result.value?.dispose?.();
          }
          fallbackMaterialIds.push(definition.id);
          failedTextureSets.push(Object.freeze({
            id: definition.id,
            message: failed.reason?.message ?? String(failed.reason)
          }));
        } else {
          const [map, normalMap, roughnessMap, aoMap] =
            results.map(result => result.value);
          material.map = map;
          material.normalMap = normalMap;
          material.roughnessMap = roughnessMap;
          material.aoMap = aoMap;
          // Imported albedo textures already contain the authored surface
          // colour. Multiplying them by the dark fallback palette would crush
          // their values and make every biome look muddy; reserve palette tint
          // exclusively for the offline fallback path.
          material.color.setRGB(1, 1, 1);
          material.needsUpdate = true;
        }
      } else {
        fallbackMaterialIds.push(definition.id);
      }

      materials.push(material);
      materialIds.push(definition.id);
    }
  } catch (error) {
    for (const material of materials) {
      for (const key of ["map", "normalMap", "roughnessMap", "aoMap"]) {
        material[key]?.dispose?.();
      }
      material.dispose();
    }
    throw error;
  }

  return Object.freeze({
    materials: Object.freeze(materials),
    materialIds: Object.freeze(materialIds),
    materialIndexById: Object.freeze(Object.fromEntries(
      materialIds.map((id, index) => [id, index])
    )),
    fallbackMaterialIds: Object.freeze(fallbackMaterialIds),
    failedTextureSets: Object.freeze(failedTextureSets)
  });
}

/** Disposes every material and texture owned by a created terrain set. */
export function disposeTerrainPbrMaterialSet(materialSet) {
  if (!materialSet || !Array.isArray(materialSet.materials)) return;
  for (const material of materialSet.materials) {
    for (const key of ["map", "normalMap", "roughnessMap", "aoMap"]) {
      material[key]?.dispose?.();
    }
    material.dispose();
  }
}
