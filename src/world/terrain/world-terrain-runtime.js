import { Color, MeshStandardMaterial } from "three";
import { buildWorldTerrainChunkPlan, WORLD_TERRAIN_CHUNK_SIZE } from "./world-terrain-chunk-plan.js";
import { buildWorldTerrainChunkMeshData } from "./world-terrain-chunk-mesh-data.js";
import {
  createWorldTerrainChunkMesh,
  disposeWorldTerrainChunkMesh
} from "./world-terrain-chunk-three-geometry.js";
import { TERRAIN_SURFACE_PALETTES } from "./terrain-surface-style.js";
import { createTerrainPbrMaterialSet, disposeTerrainPbrMaterialSet } from "./terrain-pbr-material-loader.js";
import { PROTOTYPE_WORLD_ORIGIN, worldHeightToSceneHeight } from "./prototype-world-transform.js";
import { createTerrainSampleCache } from "./terrain-sample-cache.js";

function makeMaterialSet() {
  const ids = Object.keys(TERRAIN_SURFACE_PALETTES).sort();
  const materials = ids.map(id => {
    const palette = TERRAIN_SURFACE_PALETTES[id];
    return new MeshStandardMaterial({
      color: new Color(...palette.color),
      roughness: palette.roughness,
      metalness: 0
    });
  });
  return Object.freeze({
    materials: Object.freeze(materials),
    materialIds: Object.freeze(ids),
    fallbackMaterialIds: Object.freeze(ids),
    materialIndexById: Object.freeze(Object.fromEntries(ids.map((id, index) => [id, index])))
  });
}

function distanceToChunkSquared(chunk, x, z) {
  const dx = Math.max(chunk.bounds.minX - x, 0, x - chunk.bounds.maxX);
  const dz = Math.max(chunk.bounds.minZ - z, 0, z - chunk.bounds.maxZ);
  return dx * dx + dz * dz;
}

/** Selects a bounded, nearest-first chunk window in authored world coordinates. */
export function selectWorldTerrainChunks(plan, worldX, worldZ, {
  radius = 1,
  maxChunks = 12
} = {}) {
  if (!plan?.chunks || !Number.isFinite(worldX) || !Number.isFinite(worldZ) ||
      !Number.isInteger(radius) || radius < 0 ||
      !Number.isInteger(maxChunks) || maxChunks < 1) {
    throw new Error("World terrain selection requires valid coordinates and limits.");
  }
  const column = Math.floor((worldX - plan.worldBounds.minX) / plan.chunkSize);
  const row = Math.floor((worldZ - plan.worldBounds.minZ) / plan.chunkSize);
  return plan.chunks
    .filter(chunk => Math.abs(chunk.column - column) <= radius &&
      Math.abs(chunk.row - row) <= radius)
    .map(chunk => ({ chunk, distance: distanceToChunkSquared(chunk, worldX, worldZ) }))
    .sort((a, b) => a.distance - b.distance || a.chunk.id.localeCompare(b.chunk.id))
    .slice(0, maxChunks)
    .map(entry => entry.chunk);
}

/**
 * Async runtime factory loads the small set of imported CC0 terrain PBR maps
 * before chunk meshes are created. If a texture request fails, the complete
 * authored palette remains available as a safe offline fallback.
 */
export async function createWorldTerrainRuntime(scene, {
  chunkSize = WORLD_TERRAIN_CHUNK_SIZE,
  sampleSpacing = 16,
  radius = 1,
  maxActiveChunks = 12,
  materialSet = null,
  textureLoader = null,
  sampleCacheEntries = 16384,
  now = () => globalThis.performance?.now?.() ?? Date.now()
} = {}) {
  if (!scene?.isObject3D) throw new Error("World terrain runtime requires a Three.js scene or group.");
  if (!Number.isFinite(sampleSpacing) || sampleSpacing < 4 || sampleSpacing > 64) {
    throw new Error("World terrain sample spacing must be between 4m and 64m.");
  }
  if (!Number.isInteger(radius) || radius < 0 || radius > 4) {
    throw new Error("World terrain chunk radius must be an integer from 0 to 4.");
  }
  if (!Number.isInteger(maxActiveChunks) || maxActiveChunks < 1 || maxActiveChunks > 16) {
    throw new Error("World terrain active chunk limit must be an integer from 1 to 16.");
  }

  if (typeof now !== "function") throw new Error("World terrain runtime requires a timing function.");
  if (!Number.isInteger(sampleCacheEntries) || sampleCacheEntries < 256 || sampleCacheEntries > 65536) {
    throw new Error("World terrain sample cache must contain between 256 and 65536 entries.");
  }
  const plan = buildWorldTerrainChunkPlan({ chunkSize });
  const terrainSampleCache = createTerrainSampleCache({ maxEntries: sampleCacheEntries });
  let ownsMaterials = !materialSet;
  let ownedMaterialSet = materialSet;
  if (!ownedMaterialSet && textureLoader) {
    try {
      ownedMaterialSet = await createTerrainPbrMaterialSet({ textureLoader });
    } catch (error) {
      console.warn("ECLIPSE terrain PBR maps unavailable; using authored fallback palettes.", error);
    }
  }
  if (!ownedMaterialSet) ownedMaterialSet = makeMaterialSet();

  const loaded = new Map();
  const built = new Set();
  const failed = new Set();
  let desiredKeys = [];
  let desiredChunks = [];
  let lastCellKey = null;
  let disposed = false;
  let chunkBuildCount = 0;
  let lastChunkBuildMs = 0;
  let totalChunkBuildMs = 0;
  let maxChunkBuildMs = 0;

  function buildChunk(chunk) {
    // Use the same 16 m maximum lattice in every surface biome. The former
    // 24 m default made the forest, kingdom and sanctuary visibly coarser than
    // the Highlands and softened the authored ravines, shelves and riverbanks.
    // A caller may still request a finer lattice for controlled QA captures.
    const chunkSampleSpacing = Math.min(sampleSpacing, 16);
    const data = buildWorldTerrainChunkMeshData(chunk, {
      sampleSpacing: chunkSampleSpacing,
      sampleTerrainAt: terrainSampleCache.sampleAt
    });
    if (data.empty) return null;
    const mesh = createWorldTerrainChunkMesh(data, ownedMaterialSet);
    const positions = mesh.geometry.getAttribute("position");
    for (let i = 0; i < positions.count; i++) {
      positions.setXYZ(
        i,
        positions.getX(i) - PROTOTYPE_WORLD_ORIGIN.worldX,
        worldHeightToSceneHeight(positions.getY(i)),
        positions.getZ(i) - PROTOTYPE_WORLD_ORIGIN.worldZ
      );
    }
    positions.needsUpdate = true;
    mesh.geometry.computeBoundingBox();
    mesh.geometry.computeBoundingSphere();
    mesh.name = "ECLIPSE terrain " + chunk.id;
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.frustumCulled = true;
    mesh.userData.worldChunkId = chunk.id;
    mesh.userData.regionId = chunk.regionId;
    mesh.userData.sampleSpacing = chunkSampleSpacing;
    mesh.userData.worldBounds = chunk.bounds;
    scene.add(mesh);
    return mesh;
  }

  function update(worldX, worldZ) {
    if (!Number.isFinite(worldX) || !Number.isFinite(worldZ)) {
      throw new Error("World terrain updates require finite world coordinates.");
    }
    if (disposed) return getStats();
    const column = Math.floor((worldX - plan.worldBounds.minX) / plan.chunkSize);
    const row = Math.floor((worldZ - plan.worldBounds.minZ) / plan.chunkSize);
    const cellKey = column + ":" + row;
    if (cellKey !== lastCellKey) {
      lastCellKey = cellKey;
      desiredChunks = selectWorldTerrainChunks(plan, worldX, worldZ, { radius, maxChunks: maxActiveChunks });
      desiredKeys = desiredChunks.map(chunk => chunk.id);
      const desiredSet = new Set(desiredKeys);
      for (const [key, mesh] of loaded) {
        if (!desiredSet.has(key)) {
          scene.remove(mesh); disposeWorldTerrainChunkMesh(mesh); loaded.delete(key); built.delete(key); failed.delete(key);
        }
      }
      for (const key of [...built]) if (!desiredSet.has(key)) built.delete(key);
      for (const key of [...failed]) if (!desiredSet.has(key)) failed.delete(key);
    }
    const next = desiredChunks.find(chunk => !built.has(chunk.id) && !failed.has(chunk.id));
    if (next) {
      built.add(next.id);
      const buildStartedAt = now();
      try {
        const mesh = buildChunk(next);
        if (mesh) loaded.set(next.id, mesh);
      } catch (error) {
        failed.add(next.id);
        console.error("ECLIPSE terrain chunk failed:", next.id, error);
      } finally {
        const elapsed = Math.max(0, now() - buildStartedAt);
        chunkBuildCount++;
        lastChunkBuildMs = elapsed;
        totalChunkBuildMs += elapsed;
        maxChunkBuildMs = Math.max(maxChunkBuildMs, elapsed);
      }
    }
    return getStats();
  }

  function getStats() {
    return Object.freeze({
      loadedChunks: loaded.size,
      desiredChunks: desiredKeys.length,
      queuedChunks: desiredKeys.filter(key => !built.has(key) && !failed.has(key)).length,
      failedChunks: desiredKeys.filter(key => failed.has(key)).length,
      chunkBuildCount,
      lastChunkBuildMs,
      averageChunkBuildMs: chunkBuildCount ? totalChunkBuildMs / chunkBuildCount : 0,
      maxChunkBuildMs,
      maxActiveChunks,
      chunkSize,
      sampleSpacing,
      terrainSampleCache: terrainSampleCache.getStats(),
      materialMode: ownedMaterialSet.materials.every(material => material.map)
        ? "pbr"
        : ownedMaterialSet.materials.some(material => material.map) ? "mixed" : "palette",
      pbrMaterialCount: ownedMaterialSet.materials.filter(material => material.map).length,
      fallbackMaterialCount: ownedMaterialSet.materials.filter(material => !material.map).length,
      fallbackMaterialIds: Object.freeze([...(ownedMaterialSet.fallbackMaterialIds ??
        ownedMaterialSet.materialIds.filter((id, index) => !ownedMaterialSet.materials[index]?.map))]),
      failedTextureSets: Object.freeze([...(ownedMaterialSet.failedTextureSets ?? [])]),
      disposed
    });
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const mesh of loaded.values()) {
      scene.remove(mesh);
      disposeWorldTerrainChunkMesh(mesh);
    }
    loaded.clear();
    terrainSampleCache.clear();
    if (ownsMaterials) {
      if (ownedMaterialSet.materials.some(material => material.map || material.normalMap ||
          material.roughnessMap || material.aoMap)) {
        disposeTerrainPbrMaterialSet(ownedMaterialSet);
      } else {
        for (const material of ownedMaterialSet.materials) material.dispose();
      }
    }
  }

  return Object.freeze({ update, getStats, dispose, plan });
}
