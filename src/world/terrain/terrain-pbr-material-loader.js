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

/**
 * Creates the material array expected by the terrain chunk adapter.
 * Reserved paths are never requested until a texture set is explicitly
 * marked imported. Failed partial loads dispose every map that did succeed.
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

  try {
    for (const definition of materialDefinitions) {
      if (!definition || typeof definition.id !== "string" ||
          !definition.pbr || !definition.uv || !definition.maps) {
        throw new Error("Invalid terrain PBR material definition.");
      }

      const palette = TERRAIN_SURFACE_PALETTES[definition.id];
      const material = new MeshStandardMaterial({
        color: new Color(...(palette?.color ?? [0.4, 0.4, 0.4])),
        roughness: definition.pbr.roughness,
        metalness: definition.pbr.metalness
      });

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
          material.dispose();
          throw new Error("Failed to load terrain texture set '" +
            definition.id + "': " + failed.reason?.message);
        }

        const [map, normalMap, roughnessMap, aoMap] =
          results.map(result => result.value);
        material.map = map;
        material.normalMap = normalMap;
        material.roughnessMap = roughnessMap;
        material.aoMap = aoMap;
        material.needsUpdate = true;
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
    ))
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
