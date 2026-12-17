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

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (const request of pending.values()) request.controller.abort();
    pending.clear();
    for (const chunk of loaded.values()) chunk.dispose();
    loaded.clear();
  };

  return Object.freeze({
    load,
    unload,
    dispose,
    getStats: () => Object.freeze({
      loadedChunks: loaded.size,
      pendingChunks: pending.size,
      activeChunks: loaded.size + pending.size,
      maxActiveChunks,
      disposed
    })
  });
}
