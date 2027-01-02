import { Color, MeshStandardMaterial } from "three";
import { buildWorldTerrainChunkPlan, WORLD_TERRAIN_CHUNK_SIZE } from "./world-terrain-chunk-plan.js";
import { buildWorldTerrainChunkMeshData } from "./world-terrain-chunk-mesh-data.js";
import { sampleCompleteWorldTerrainAt } from "./fixed-terrain-sampler.js";
import { applyHydraulicErosion } from "./hydraulic-erosion-sampler.js";

const sampleLiveWorldTerrainAt = (worldX, worldZ) =>
  applyHydraulicErosion(sampleCompleteWorldTerrainAt(worldX, worldZ));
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

/**
 * Uses the finest mesh only in the player's current chunk, then progressively
 * coarser (but globally aligned) lattices in the surrounding rings. Every
 * level divides the 256 m chunk size, so neighbouring chunks still share
 * exact edge samples and normals while the full nearby world can stream
 * without forcing every chunk to use the most expensive 4 m mesh.
 */
export function getWorldTerrainChunkSampleSpacing(chunk, worldX, worldZ, {
  baseSpacing = 16,
  chunkSize = WORLD_TERRAIN_CHUNK_SIZE
} = {}) {
  if (!chunk?.bounds || !Number.isFinite(worldX) || !Number.isFinite(worldZ) ||
      !Number.isFinite(baseSpacing) || baseSpacing < 4 || baseSpacing > 64 ||
      !Number.isFinite(chunkSize) || chunkSize <= 0) {
    throw new Error("Terrain LOD selection requires a valid chunk, position and spacing.");
  }
  const distanceSquared = distanceToChunkSquared(chunk, worldX, worldZ);
  const ringScale = distanceSquared <= 1e-9
    ? 1
    : distanceSquared <= chunkSize * chunkSize ? 2 : 4;
  return Math.min(16, baseSpacing * ringScale);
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
  const owner = sampleLiveWorldTerrainAt(worldX, worldZ);
  const ownerRank = chunk => {
    if (!owner) return 2;
    if (owner.transition?.corridorId &&
        chunk.transitionOnly &&
        chunk.transitionCorridorId === owner.transition.corridorId) return 0;
    if (!owner.worldFill && chunk.regionId === owner.regionId &&
        !chunk.transitionOnly && !chunk.worldFill) return 1;
    if (owner.worldFill && chunk.worldFill) return 0;
    if (chunk.worldFill) return 3;
    return 2;
  };
  return plan.chunks
    .filter(chunk => Math.abs(chunk.column - column) <= radius &&
      Math.abs(chunk.row - row) <= radius)
    .map(chunk => ({
      chunk,
      distance: distanceToChunkSquared(chunk, worldX, worldZ),
      ownership: ownerRank(chunk)
    }))
    .sort((a, b) =>
      a.distance - b.distance ||
      a.ownership - b.ownership ||
      a.chunk.id.localeCompare(b.chunk.id)
    )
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
  // Terrain mesh generation is CPU-heavy. Pace it so streaming does not
  // compete with the frame loop; this changes loading cadence, not mesh detail.
  chunkBuildIntervalMs = 80,
  now = () => globalThis.performance?.now?.() ?? Date.now()
} = {}) {
  if (!scene?.isObject3D) throw new Error("World terrain runtime requires a Three.js scene or group.");
  if (!Number.isFinite(sampleSpacing) || sampleSpacing < 4 || sampleSpacing > 64) {
    throw new Error("World terrain sample spacing must be between 4m and 64m.");
  }
  if (!Number.isInteger(radius) || radius < 0 || radius > 4) {
    throw new Error("World terrain chunk radius must be an integer from 0 to 4.");
  }
  if (!Number.isInteger(maxActiveChunks) || maxActiveChunks < 1 || maxActiveChunks > 64) {
    throw new Error("World terrain active chunk limit must be an integer from 1 to 64.");
  }

  if (!Number.isFinite(chunkBuildIntervalMs) || chunkBuildIntervalMs < 0 ||
      chunkBuildIntervalMs > 1000) {
    throw new Error("World terrain chunk build interval must be between 0 and 1000 ms.");
  }
  if (typeof now !== "function") throw new Error("World terrain runtime requires a timing function.");
  if (!Number.isInteger(sampleCacheEntries) || sampleCacheEntries < 256 || sampleCacheEntries > 65536) {
    throw new Error("World terrain sample cache must contain between 256 and 65536 entries.");
  }
  const plan = buildWorldTerrainChunkPlan({ chunkSize });
  const terrainSampleCache = createTerrainSampleCache({
    maxEntries: sampleCacheEntries,
    sampleAt: sampleLiveWorldTerrainAt
  });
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
  const distantLoaded = new Map();
  const distantBuilt = new Set();
  const distantFailed = new Set();
  let desiredKeys = [];
  let desiredChunks = [];
  let distantQueue = [];
  let lastCellKey = null;
  let lastWorldX = null;
  let lastWorldZ = null;
  let disposed = false;
  let chunkBuildCount = 0;
  let lastChunkBuildMs = 0;
  let totalChunkBuildMs = 0;
  let maxChunkBuildMs = 0;
  let lastChunkBuildAt = -Infinity;

  function buildChunk(chunk, playerX, playerZ, detail = true) {
    // The distant shell is sampled from the exact same authored terrain and
    // biome masks as the foreground streamer, at 32 m spacing. The foreground
    // uses 4 m detail in the player's chunk, then 8 m and 16 m in the next
    // rings. All levels share a world-aligned lattice to keep chunk edges joined.
    const chunkSampleSpacing = detail
      ? getWorldTerrainChunkSampleSpacing(chunk, playerX, playerZ, {
        baseSpacing: sampleSpacing,
        chunkSize
      })
      : 32;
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
    mesh.name = "ECLIPSE " + (detail ? "near" : "distant") + " terrain " + chunk.id;
    mesh.receiveShadow = detail;
    mesh.castShadow = false;
    mesh.frustumCulled = true;
    mesh.userData.worldChunkId = chunk.id;
    mesh.userData.regionId = chunk.regionId;
    mesh.userData.sampleSpacing = chunkSampleSpacing;
    mesh.userData.worldDetailLevel = detail ? "near" : "distant";
    mesh.userData.worldBounds = chunk.bounds;
    scene.add(mesh);
    return mesh;
  }

  function update(worldX, worldZ) {
    if (!Number.isFinite(worldX) || !Number.isFinite(worldZ)) {
      throw new Error("World terrain updates require finite world coordinates.");
    }
    if (disposed) return getStats();
    lastWorldX = worldX;
    lastWorldZ = worldZ;
    const column = Math.floor((worldX - plan.worldBounds.minX) / plan.chunkSize);
    const row = Math.floor((worldZ - plan.worldBounds.minZ) / plan.chunkSize);
    const cellKey = column + ":" + row;
    if (cellKey !== lastCellKey) {
      lastCellKey = cellKey;
      desiredChunks = selectWorldTerrainChunks(plan, worldX, worldZ, { radius, maxChunks: maxActiveChunks });
      desiredKeys = desiredChunks.map(chunk => chunk.id);
      distantQueue = plan.chunks
        .filter(chunk => !distantBuilt.has(chunk.id) && !distantFailed.has(chunk.id))
        .sort((a, b) =>
          distanceToChunkSquared(a, worldX, worldZ) -
            distanceToChunkSquared(b, worldX, worldZ) ||
          a.id.localeCompare(b.id)
        );
      const desiredSet = new Set(desiredKeys);
      for (const [key, mesh] of loaded) {
        if (!desiredSet.has(key)) {
          scene.remove(mesh);
          disposeWorldTerrainChunkMesh(mesh);
          loaded.delete(key);
          built.delete(key);
          failed.delete(key);
          const distantMesh = distantLoaded.get(key);
          if (distantMesh) scene.add(distantMesh);
        }
      }
      for (const key of [...built]) if (!desiredSet.has(key)) built.delete(key);
      for (const key of [...failed]) if (!desiredSet.has(key)) failed.delete(key);
    }
    // Build at most one terrain mesh per interval. Near gameplay chunks take
    // priority over distant shell chunks; this prevents two expensive geometry
    // builds from landing in the same animation frame. Sampling density,
    // materials, and final mesh quality are unchanged.
    const buildTime = now();
    if (buildTime - lastChunkBuildAt >= chunkBuildIntervalMs) {
      const next = desiredChunks.find(chunk => !built.has(chunk.id) && !failed.has(chunk.id));
      const nextDistant = distantQueue.find(chunk =>
        !distantBuilt.has(chunk.id) && !distantFailed.has(chunk.id)
      );
      const buildStartedAt = buildTime;
      // Keep a coarse, real terrain shell growing while detailed chunks load.
      // Building only near chunks first left the rest of the 4 km world empty
      // for too long, especially when the player moved before the first window
      // had settled. One distant chunk is interleaved after every three near
      // chunks; the nearest player chunks still receive priority.
      const buildDistantThisTick = Boolean(nextDistant &&
        (!next || chunkBuildCount % 4 === 3));
      if (next && !buildDistantThisTick) {
        built.add(next.id);
        try {
          const mesh = buildChunk(next, worldX, worldZ);
          if (mesh) {
            loaded.set(next.id, mesh);
            const distantMesh = distantLoaded.get(next.id);
            if (distantMesh) scene.remove(distantMesh);
          }
        } catch (error) {
          failed.add(next.id);
          console.error("ECLIPSE terrain chunk failed:", next.id, error);
        }
      } else if (nextDistant) {
        distantBuilt.add(nextDistant.id);
        try {
          const mesh = buildChunk(nextDistant, worldX, worldZ, false);
          if (mesh) {
            distantLoaded.set(nextDistant.id, mesh);
            if (loaded.has(nextDistant.id)) scene.remove(mesh);
          }
        } catch (error) {
          distantFailed.add(nextDistant.id);
          console.error("ECLIPSE distant terrain chunk failed:", nextDistant.id, error);
        }
      }
      if (next || nextDistant) {
        lastChunkBuildAt = buildStartedAt;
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
    // Keep the complete visible landscape shell ready out to 2 km. A 768 m
    // radius left distant mountain skylines outside the built window, so the
    // player saw a flat horizon even though the authored mountain terrain
    // existed farther away. The remaining outer world can stream in the
    // background beyond this practical view radius.
    const viewRadius = 2048;
    const viewChunks = lastWorldX === null ? [] : plan.chunks.filter(chunk =>
      distanceToChunkSquared(chunk, lastWorldX, lastWorldZ) <= viewRadius * viewRadius
    );
    const viewBuilt = viewChunks.filter(chunk => distantBuilt.has(chunk.id)).length;
    const viewFailed = viewChunks.filter(chunk => distantFailed.has(chunk.id)).length;
    return Object.freeze({
      distantViewRadius: viewRadius,
      distantViewChunks: viewChunks.length,
      distantViewBuiltChunks: viewBuilt,
      distantViewQueuedChunks: viewChunks.length - viewBuilt - viewFailed,
      distantViewFailedChunks: viewFailed,
      loadedChunks: loaded.size,
      distantLoadedChunks: distantLoaded.size,
      distantBuiltChunks: distantBuilt.size,
      distantQueuedChunks: plan.chunks.length - distantBuilt.size,
      distantFailedChunks: distantFailed.size,
      distantTerrainComplete: distantBuilt.size === plan.chunks.length &&
        distantFailed.size === 0,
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
    for (const mesh of distantLoaded.values()) {
      scene.remove(mesh);
      disposeWorldTerrainChunkMesh(mesh);
    }
    distantLoaded.clear();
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
