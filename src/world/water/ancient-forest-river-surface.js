import { WORLD_RIVER_POINTS } from "../terrain/world-layout.js";
import { sampleFixedTerrainAt } from "../terrain/fixed-terrain-sampler.js";
import { buildRiverBankData, buildRiverChannelBedData, sampleRiverCurrentAt } from "./river-channel.js";

const DEFAULT_SPACING = 8;
const DEFAULT_WIDTH = 7.2;
const DEFAULT_WATER_OFFSET = 1.25;

function sampleRiverCenterline(spacing) {
  const samples = [];
  for (let segment = 0; segment < WORLD_RIVER_POINTS.length - 1; segment++) {
    const a = WORLD_RIVER_POINTS[segment];
    const b = WORLD_RIVER_POINTS[segment + 1];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(1, Math.ceil(length / spacing));
    for (let step = 0; step < steps; step++) {
      const t = step / steps;
      const x = a[0] + (b[0] - a[0]) * t;
      const z = a[1] + (b[1] - a[1]) * t;
      const terrain = sampleFixedTerrainAt(x, z);
      if (terrain?.regionId === "ancient-forest") {
        samples.push({ x, z, height: terrain.terrainHeight });
      }
    }
  }
  const last = WORLD_RIVER_POINTS.at(-1);
  const lastTerrain = sampleFixedTerrainAt(last[0], last[1]);
  if (lastTerrain?.regionId === "ancient-forest") {
    samples.push({ x: last[0], z: last[1], height: lastTerrain.terrainHeight });
  }
  return samples;
}

/**
 * Builds a narrow, world-authored water ribbon for the Ancient Forest section
 * of the main river. The ribbon follows the sampled channel floor and remains
 * separate from terrain geometry so it can be rendered and animated as water.
 */
export function buildAncientForestRiverSurfaceData({
  spacing = DEFAULT_SPACING,
  width = DEFAULT_WIDTH,
  waterOffset = DEFAULT_WATER_OFFSET
} = {}) {
  if (!Number.isFinite(spacing) || spacing < 2 || spacing > 32 ||
      !Number.isFinite(width) || width < 2 || width > 24 ||
      !Number.isFinite(waterOffset) || waterOffset < 0.2 || waterOffset > 5) {
    throw new Error("Forest river surface requires valid spacing, width, and water offset.");
  }

  const samples = sampleRiverCenterline(spacing);
  if (samples.length < 2) {
    return Object.freeze({
      positions: Object.freeze([]),
      uvs: Object.freeze([]),
      indices: Object.freeze([]),
      sampleCount: 0,
      width,
      empty: true
    });
  }

  const positions = [];
  const uvs = [];
  const indices = [];
  const halfWidth = width / 2;

  for (let i = 0; i < samples.length; i++) {
    const current = samples[i];
    const previous = samples[Math.max(0, i - 1)];
    const next = samples[Math.min(samples.length - 1, i + 1)];
    const dx = next.x - previous.x;
    const dz = next.z - previous.z;
    const length = Math.hypot(dx, dz) || 1;
    const normalX = -dz / length;
    const normalZ = dx / length;
    const waterY = current.height + waterOffset;

    const widthVariation = 0.78 + 0.13 * Math.sin(i * 0.087) +
      0.06 * Math.sin(i * 0.231 + 1.4);
    const halfWidth = width / 2 * widthVariation;
    current.waterHalfWidth = halfWidth;
    positions.push(
      current.x + normalX * halfWidth, waterY, current.z + normalZ * halfWidth,
      current.x - normalX * halfWidth, waterY, current.z - normalZ * halfWidth
    );
    uvs.push(i * spacing / 5, 0, i * spacing / 5, 1);

    if (i > 0) {
      const base = i * 2;
      const prior = base - 2;
      indices.push(prior, prior + 1, base, prior + 1, base + 1, base);
    }
  }

  const channelBed = buildRiverChannelBedData(samples, {
    width,
    depth: 1.65,
    sampleTerrainAt: sampleFixedTerrainAt
  });
  const riverBanks = buildRiverBankData(samples, {
    width,
    sampleTerrainAt: sampleFixedTerrainAt,
    seed: 7
  });

  return Object.freeze({
    positions: Object.freeze(positions),
    uvs: Object.freeze(uvs),
    indices: Object.freeze(indices),
    bankPositions: riverBanks.positions,
    bankColors: riverBanks.colors,
    bankIndices: riverBanks.indices,
    channelBedPositions: channelBed.positions,
    channelBedUvs: channelBed.uvs,
    channelBedIndices: channelBed.indices,
    channelBedLaneCount: channelBed.laneCount,
    channelSamples: Object.freeze(samples.map(sample => Object.freeze({ ...sample }))),
    sampleRiverCurrentAt: (x, z, options) => sampleRiverCurrentAt(samples, x, z, options),
    sampleCount: samples.length,
    width,
    empty: false
  });
}
