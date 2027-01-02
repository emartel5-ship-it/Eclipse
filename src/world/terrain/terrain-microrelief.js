/**
 * Deterministic, world-space secondary relief for the authored main-world
 * terrain. This adds restrained natural variation between broad landforms
 * without changing region ownership or introducing chunk-dependent seams.
 *
 * The same world-space field is used on every side of a biome boundary.
 * Long wavelengths are deliberately used so the relief remains coherent
 * across streamed chunks and is resolved by the live 4 m terrain lattice;
 * this is terrain undulation, not a substitute for fine material normal maps.
 */

function latticeHash(x, z) {
  let value = Math.imul(x | 0, 0x1f123bb5) ^
    Math.imul(z | 0, 0x5f356495) ^ 0x6c8e9cf5;
  value = Math.imul(value ^ (value >>> 15), value | 1);
  value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
  return ((value ^ (value >>> 14)) >>> 0) / 2147483647.5 - 1;
}

function fade(value) {
  return value * value * value * (value * (value * 6 - 15) + 10);
}

function lerp(a, b, amount) {
  return a + (b - a) * amount;
}

function sampleValueNoise(x, z) {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const tx = fade(x - x0);
  const tz = fade(z - z0);
  const north = lerp(
    latticeHash(x0, z0),
    latticeHash(x0 + 1, z0),
    tx
  );
  const south = lerp(
    latticeHash(x0, z0 + 1),
    latticeHash(x0 + 1, z0 + 1),
    tx
  );
  return lerp(north, south, tz);
}

/**
 * Returns a small deterministic height offset in metres.
 * The maximum absolute contribution is bounded by 1.5 m.
 */
export function sampleTerrainMicrorelief(worldX, worldZ, slopeAttenuation = 1) {
  if (!Number.isFinite(worldX) || !Number.isFinite(worldZ)) return 0;
  const attenuation = Number.isFinite(slopeAttenuation)
    ? Math.max(0.25, Math.min(1, slopeAttenuation))
    : 1;

  // A mild domain warp prevents the relief from reading as a regular grid.
  const warpX = sampleValueNoise(worldX / 230 + 17.2, worldZ / 230 - 8.4) * 13;
  const warpZ = sampleValueNoise(worldX / 230 - 4.8, worldZ / 230 + 21.6) * 13;
  const x = worldX + warpX;
  const z = worldZ + warpZ;

  return (
    sampleValueNoise(x / 128, z / 128) * 0.9 +
    sampleValueNoise(x / 64 + 31.7, z / 64 - 12.3) * 0.42 * attenuation +
    sampleValueNoise(x / 32 - 19.1, z / 32 + 7.6) * 0.18 * attenuation
  );
}
