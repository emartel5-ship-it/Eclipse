import {
  Color,
  MeshStandardMaterial,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace
} from "three";
import {
  getAllTerrainMaterialDefinitions
} from "./terrain-material-library.js";
import {
  TERRAIN_SURFACE_PALETTES
} from "./terrain-surface-style.js";

function configureTexture(texture, definition, colorSpace) {
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.colorSpace = colorSpace;
  texture.repeat.set(
    definition.uv.repeatPerMeter,
    definition.uv.repeatPerMeter
  );
  texture.needsUpdate = true;
  return texture;
}

async function loadTexture(textureLoader, url, definition, colorSpace) {
  const texture = await textureLoader.loadAsync(url);
  return configureTexture(texture, definition, colorSpace);
}

/**
 * Creates the terrain material array expected by the chunk geometry adapter.
 *
 * Definitions marked "not-imported" deliberately receive a palette-backed
 * material without attempting to fetch reserved texture paths. Once real,
 * licensed image files are committed, mark only those definitions "imported"
 * and the loader will use their albedo, normal, roughness and AO maps.
 *
 * UVs are authored in world metres, so each texture repeats according to the
 * material's tileMeters setting. AO uses the adapter's uv2 channel.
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

      try {
        const [map, normalMap, roughnessMap, aoMap] = await Promise.all([
          loadTexture(textureLoader, definition.maps.albedo, definition, SRGBColorSpace),
          definition.pbr.useNormalMap
            ? loadTexture(textureLoader, definition.maps.normal, definition, NoColorSpace)
            : null,
          definition.pbr.useRoughnessMap
            ? loadTexture(textureLoader, definition.maps.roughness, definition, NoColorSpace)
            : null,
          definition.pbr.useAmbientOcclusionMap
            ? loadTexture(textureLoader, definition.maps.ambientOcclusion, definition, NoColorSpace)
            : null
        ]);
        material.map = map;
        material.normalMap = normalMap;
        material.roughnessMap = roughnessMap;
        material.aoMap = aoMap;
        material.needsUpdate = true;
      } catch (error) {
        material.dispose();
        throw new Error("Failed to load terrain texture set '" + definition.id + "': " + error.message);
      }
    }

    materials.push(material);
    materialIds.push(definition.id);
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
