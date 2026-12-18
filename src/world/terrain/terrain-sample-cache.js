import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";

/**
 * Bounded least-recently-used cache for immutable fixed-world terrain samples.
 * A runtime shares one instance across chunk builds so common edge and
 * derivative samples are not recalculated for neighbouring chunks.
 */
export function createTerrainSampleCache({
  maxEntries = 16384,
  sampleAt = sampleFixedTerrainAt
} = {}) {
  if (!Number.isInteger(maxEntries) || maxEntries < 1 || maxEntries > 65536 ||
      typeof sampleAt !== "function") {
    throw new Error("Terrain sample cache requires a valid capacity and sampler.");
  }

  const samples = new Map();
  let hits = 0;
  let misses = 0;

  function sample(worldX, worldZ) {
    if (!Number.isFinite(worldX) || !Number.isFinite(worldZ)) return null;
    const key = worldX + "|" + worldZ;
    if (samples.has(key)) {
      const value = samples.get(key);
      samples.delete(key);
      samples.set(key, value);
      hits++;
      return value;
    }

    const value = sampleAt(worldX, worldZ);
    misses++;
    samples.set(key, value);
    if (samples.size > maxEntries) {
      const oldestKey = samples.keys().next().value;
      samples.delete(oldestKey);
    }
    return value;
  }

  function getStats() {
    return Object.freeze({
      entries: samples.size,
      maxEntries,
      hits,
      misses
    });
  }

  function clear() {
    samples.clear();
    hits = 0;
    misses = 0;
  }

  return Object.freeze({ sampleAt: sample, getStats, clear });
}
