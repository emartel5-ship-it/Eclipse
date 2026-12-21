import { addAncientForestPrototypeVegetation } from "./ancient-forest-prototype-integration.js";
import { getAncientForestPlacementPlan } from "./ancient-forest-placement.js";

function chunkKey(column, row) {
  return column + ":" + row;
}

/** Deterministic square chunk bounds in authored world metres. */
export function getAncientForestVegetationChunkBounds(column, row, {
  chunkSize = 256,
  worldMin = -2000,
  worldMax = 2000
} = {}) {
  if (!Number.isInteger(column) || !Number.isInteger(row) ||
      !Number.isFinite(chunkSize) || chunkSize < 64 ||
      !Number.isFinite(worldMin) || !Number.isFinite(worldMax) || worldMin >= worldMax) {
    throw new Error("Ancient Forest vegetation chunk coordinates and dimensions must be valid.");
  }
  const minX = worldMin + column * chunkSize;
  const minZ = worldMin + row * chunkSize;
  return Object.freeze({
    minX: Math.max(worldMin, minX),
    maxX: Math.min(worldMax, minX + chunkSize),
    minZ: Math.max(worldMin, minZ),
    maxZ: Math.min(worldMax, minZ + chunkSize)
  });
}

/**
 * Streams authored vegetation alongside terrain. Only nearby chunks are kept
 * attached; each chunk uses the same deterministic ecology plan, so revisiting
 * a place restores the same forest instead of generating a new random layout.
 */
export function createAncientForestVegetationRuntime(scene, {
  chunkSize = 256,
  radius = 1,
  maxActiveChunks = 9,
  maxConcurrentLoads = 2,
  maxInstancesPerChunk = 180,
  maxUniqueAssets = 16,
  maxSpeciesPerZone = 16,
  renderer,
  loadChunk = addAncientForestPrototypeVegetation
} = {}) {
  if (!scene?.isObject3D) throw new Error("Ancient Forest vegetation runtime requires a Three.js scene.");
  if (!Number.isInteger(chunkSize) || chunkSize < 64 || chunkSize > 512 ||
      !Number.isInteger(radius) || radius < 0 || radius > 2 ||
      !Number.isInteger(maxActiveChunks) || maxActiveChunks < 1 || maxActiveChunks > 25 ||
      !Number.isInteger(maxConcurrentLoads) || maxConcurrentLoads < 1 || maxConcurrentLoads > 4 ||
      !Number.isInteger(maxInstancesPerChunk) || maxInstancesPerChunk < 1 ||
      !Number.isInteger(maxUniqueAssets) || maxUniqueAssets < 1 ||
      !Number.isInteger(maxSpeciesPerZone) || maxSpeciesPerZone < 1 ||
      typeof loadChunk !== "function") {
    throw new Error("Ancient Forest vegetation runtime limits are invalid.");
  }

  const loaded = new Map();
  const pending = new Map();
  let desired = [];
  let lastCell = null;
  let disposed = false;
  let loadCount = 0;
  let unloadCount = 0;
  let failureCount = 0;

  function update(worldX, worldZ) {
    if (!Number.isFinite(worldX) || !Number.isFinite(worldZ)) {
      throw new Error("Ancient Forest vegetation updates require finite world coordinates.");
    }
    if (disposed) return getStats();

    const column = Math.floor((worldX + 2000) / chunkSize);
    const row = Math.floor((worldZ + 2000) / chunkSize);
    const cell = chunkKey(column, row);
    if (cell !== lastCell) {
      lastCell = cell;
      const candidates = [];
      for (let dx = -radius; dx <= radius; dx++) {
        for (let dz = -radius; dz <= radius; dz++) {
          const c = column + dx;
          const r = row + dz;
          const bounds = getAncientForestVegetationChunkBounds(c, r, { chunkSize });
          if (bounds.minX >= bounds.maxX || bounds.minZ >= bounds.maxZ) continue;
          if (getAncientForestPlacementPlan(bounds, { maxInstances: 1 }).zones.length === 0) continue;
          const centerX = (bounds.minX + bounds.maxX) / 2;
          const centerZ = (bounds.minZ + bounds.maxZ) / 2;
          candidates.push({
            key: chunkKey(c, r),
            bounds,
            distance: (centerX - worldX) ** 2 + (centerZ - worldZ) ** 2
          });
        }
      }
      desired = candidates
        .sort((a, b) => a.distance - b.distance || a.key.localeCompare(b.key))
        .slice(0, maxActiveChunks);
    }

    const desiredKeys = new Set(desired.map(entry => entry.key));
    for (const [key, result] of loaded) {
      if (!desiredKeys.has(key)) {
        result.dispose();
        loaded.delete(key);
        unloadCount++;
      }
    }
    for (const [key, task] of pending) {
      if (!desiredKeys.has(key)) task.controller.abort();
    }

    while (pending.size < maxConcurrentLoads) {
      const next = desired.find(entry => !loaded.has(entry.key) && !pending.has(entry.key));
      if (!next) break;
      const controller = new AbortController();
      const task = { controller, promise: null };
      task.promise = Promise.resolve(loadChunk(scene, next.bounds, {
        maxInstances: maxInstancesPerChunk,
        maxUniqueAssets,
        maxSpeciesPerZone,
        renderer,
        signal: controller.signal
      })).then(result => {
        if (!result || typeof result.dispose !== "function") {
          throw new Error("Forest chunk loader returned no disposable vegetation group.");
        }
        if (disposed || controller.signal.aborted || !desiredKeys.has(next.key)) {
          result.dispose();
        } else {
          loaded.set(next.key, result);
          loadCount++;
        }
      }).catch(error => {
        if (error?.name !== "AbortError") {
          failureCount++;
          console.error("ECLIPSE forest vegetation chunk failed:", next.key, error);
        }
      }).finally(() => {
        pending.delete(next.key);
      });
      pending.set(next.key, task);
    }
    return getStats();
  }

  function getStats() {
    const roleCounts = {};
    let renderedInstanceCount = 0;
    let plannedInstanceCount = 0;
    let meshCount = 0;
    const loadedAssetIds = new Set();
    const missingAssetIds = new Set();
    const failedAssets = [];
    for (const result of loaded.values()) {
      renderedInstanceCount += result.renderedInstanceCount ?? 0;
      plannedInstanceCount += result.plannedInstanceCount ?? 0;
      meshCount += result.meshCount ?? 0;
      for (const assetId of result.loadedAssetIds ?? []) loadedAssetIds.add(assetId);
      for (const assetId of result.missingAssetIds ?? []) missingAssetIds.add(assetId);
      failedAssets.push(...(result.failedAssets ?? []));
      for (const [role, count] of Object.entries(result.roleCounts ?? {})) {
        roleCounts[role] = (roleCounts[role] ?? 0) + count;
      }
    }
    return Object.freeze({
      state: disposed ? "disposed" : pending.size ? "loading" : "ready",
      activeChunks: loaded.size,
      desiredChunks: desired.length,
      pendingChunks: pending.size,
      renderedInstanceCount,
      plannedInstanceCount,
      meshCount,
      roleCounts: Object.freeze(roleCounts),
      loadedAssetIds: Object.freeze([...loadedAssetIds].sort()),
      missingAssetIds: Object.freeze([...missingAssetIds].sort()),
      failedAssets: Object.freeze(failedAssets),
      loadCount,
      unloadCount,
      failureCount,
      chunkSize,
      radius,
      maxActiveChunks
    });
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const task of pending.values()) task.controller.abort();
    for (const result of loaded.values()) result.dispose();
    loaded.clear();
  }

  return Object.freeze({ update, getStats, dispose });
}
