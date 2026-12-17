import { addAncientForestPrototypeVegetation } from "./ancient-forest-prototype-integration.js";

/**
 * Coordinates bounded forest chunks around the active world area.
 * The caller decides which chunk keys/bounds are currently relevant; this
 * manager owns deduplication, cancellation, capacity limits and cleanup.
 */
export function createAncientForestChunkStreamer(
  scene,
  {
    maxActiveChunks = 9,
    loadChunk = addAncientForestPrototypeVegetation,
    chunkOptions = {}
  } = {}
) {
  if (!scene?.isObject3D) throw new Error("A Three.js scene or group is required.");
  if (!Number.isInteger(maxActiveChunks) || maxActiveChunks < 1) {
    throw new Error("Forest streamer maxActiveChunks must be a positive integer.");
  }
  if (typeof loadChunk !== "function") {
    throw new Error("A forest chunk loader is required.");
  }

  const loaded = new Map();
  const pending = new Map();
  let disposed = false;

  const ensureActive = () => {
    if (disposed) throw new Error("Ancient Forest chunk streamer has been disposed.");
  };
  const abortError = () => {
    const error = new Error("Ancient Forest chunk request was cancelled.");
    error.name = "AbortError";
    return error;
  };

  const load = (key, bounds, options = {}) => {
    ensureActive();
    if (typeof key !== "string" || key.length === 0) {
      return Promise.reject(new Error("Forest chunk key must be a non-empty string."));
    }
    if (loaded.has(key)) return Promise.resolve(loaded.get(key));
    if (pending.has(key)) return pending.get(key).promise;
    if (loaded.size + pending.size >= maxActiveChunks) {
      return Promise.reject(new Error("Ancient Forest active chunk limit reached."));
    }

    const controller = new AbortController();
    const record = { controller, promise: null };
    const requestOptions = { ...chunkOptions, ...options, signal: controller.signal };
    record.promise = Promise.resolve()
      .then(() => loadChunk(scene, bounds, requestOptions))
      .then(result => {
        if (controller.signal.aborted || disposed || pending.get(key) !== record) {
          result?.dispose?.();
          throw abortError();
        }
        if (!result || typeof result.dispose !== "function") {
          throw new Error("Forest chunk loader returned an invalid disposable chunk.");
        }
        loaded.set(key, result);
        return result;
      })
      .finally(() => {
        if (pending.get(key) === record) pending.delete(key);
      });

    pending.set(key, record);
    return record.promise;
  };

  const unload = key => {
    const request = pending.get(key);
    if (request) {
      pending.delete(key);
      request.controller.abort();
    }
    const chunk = loaded.get(key);
    if (chunk) {
      loaded.delete(key);
      chunk.dispose();
    }
    return Boolean(request || chunk);
  };

  const getStats = () => Object.freeze({
    loadedChunks: loaded.size,
    pendingChunks: pending.size,
    activeChunks: loaded.size + pending.size,
    maxActiveChunks,
    disposed
  });

  /**
   * Keeps a square window of world-space chunks around a world-space point.
   * worldBounds is the authoritative rectangular region for this streamer.
   * The player position must be in authored world metres, not scene-local units.
   */
  const updateAround = async (
    worldX,
    worldZ,
    {
      chunkSize = 256,
      radius = 1,
      worldBounds
    } = {}
  ) => {
    ensureActive();
    if (!Number.isFinite(worldX) || !Number.isFinite(worldZ)) {
      throw new Error("Forest streamer player coordinates must be finite world coordinates.");
    }
    if (!Number.isFinite(chunkSize) || chunkSize <= 0 ||
        !Number.isInteger(radius) || radius < 0 ||
        !worldBounds ||
        !["minX", "maxX", "minZ", "maxZ"].every(key => Number.isFinite(worldBounds[key])) ||
        worldBounds.minX >= worldBounds.maxX || worldBounds.minZ >= worldBounds.maxZ) {
      throw new Error("Forest streamer requires a positive chunk size, non-negative radius and valid world bounds.");
    }
    const windowSide = radius * 2 + 1;
    if (windowSide * windowSide > maxActiveChunks) {
      throw new Error("Forest streamer active chunk limit is smaller than the requested window.");
    }

    const insideBounds = worldX >= worldBounds.minX && worldX <= worldBounds.maxX &&
      worldZ >= worldBounds.minZ && worldZ <= worldBounds.maxZ;
    const desired = new Map();
    if (insideBounds) {
      const centerX = Math.floor((worldX - worldBounds.minX) / chunkSize);
      const centerZ = Math.floor((worldZ - worldBounds.minZ) / chunkSize);
      const countX = Math.ceil((worldBounds.maxX - worldBounds.minX) / chunkSize);
      const countZ = Math.ceil((worldBounds.maxZ - worldBounds.minZ) / chunkSize);
      for (let offsetX = -radius; offsetX <= radius; offsetX++) {
        for (let offsetZ = -radius; offsetZ <= radius; offsetZ++) {
          const chunkX = centerX + offsetX;
          const chunkZ = centerZ + offsetZ;
          if (chunkX < 0 || chunkZ < 0 || chunkX >= countX || chunkZ >= countZ) continue;
          const minX = worldBounds.minX + chunkX * chunkSize;
          const minZ = worldBounds.minZ + chunkZ * chunkSize;
          const bounds = Object.freeze({
            minX,
            maxX: Math.min(worldBounds.maxX, minX + chunkSize),
            minZ,
            maxZ: Math.min(worldBounds.maxZ, minZ + chunkSize)
          });
          desired.set(chunkX + ":" + chunkZ, bounds);
        }
      }
    }

    // Release obsolete entries before requesting replacements so the active
    // capacity remains bounded during movement between adjacent windows.
    for (const key of [...loaded.keys(), ...pending.keys()]) {
      if (!desired.has(key)) unload(key);
    }

    const requests = [];
    for (const [key, bounds] of desired) {
      if (loaded.has(key) || pending.has(key)) continue;
      requests.push(load(key, bounds).then(
        value => ({ key, status: "loaded", value }),
        error => ({ key, status: "error", error })
      ));
    }
    const results = await Promise.all(requests);
    return Object.freeze({
      desiredChunkKeys: Object.freeze([...desired.keys()]),
      results: Object.freeze(results),
      stats: getStats()
    });
  };

  return Object.freeze({
    load,
    unload,
    updateAround,
    dispose: () => {
      if (disposed) return;
      disposed = true;
      for (const request of pending.values()) request.controller.abort();
      pending.clear();
      for (const chunk of loaded.values()) chunk.dispose();
      loaded.clear();
    },
    getStats
  });
}
