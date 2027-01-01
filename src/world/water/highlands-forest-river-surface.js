import { HIGHLANDS_FOREST_TRANSITION_DESIGN } from "../terrain/region-transitions.js";
import { sampleFixedTerrainAt } from "../terrain/fixed-terrain-sampler.js";
import { buildRiverBankData, buildRiverChannelBedData, sampleRiverCurrentAt } from "./river-channel.js";

const DEFAULT_SPACING = 6;
const DEFAULT_WIDTH = 7.5;
const DEFAULT_WATER_OFFSET = 1.25;
const RAPIDS_GRADE_THRESHOLD = 0.12;
const CORRIDOR_ID = "highlands-forest-river";

function getCenterlineLength(points) {
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    total += Math.hypot(
      points[i + 1][0] - points[i][0],
      points[i + 1][1] - points[i][1]
    );
  }
  return total;
}

function buildRapidsSections(samples) {
  const sections = [];
  let active = null;
  for (let i = 1; i < samples.length; i++) {
    const previous = samples[i - 1];
    const current = samples[i];
    const distance = Math.hypot(current.x - previous.x, current.z - previous.z);
    const grade = distance > 0
      ? (previous.height - current.height) / distance
      : 0;
    if (grade >= RAPIDS_GRADE_THRESHOLD) {
      if (!active) {
        active = {
          startIndex: i - 1,
          endIndex: i,
          startDistance: previous.distance,
          endDistance: current.distance,
          totalDrop: previous.height - current.height,
          maxGrade: grade,
          gradeDistance: grade * distance,
          length: distance
        };
      } else {
        active.endIndex = i;
        active.endDistance = current.distance;
        active.totalDrop += previous.height - current.height;
        active.maxGrade = Math.max(active.maxGrade, grade);
        active.gradeDistance += grade * distance;
        active.length += distance;
      }
    } else if (active) {
      if (active.length >= 30) {
        sections.push(Object.freeze({
          type: "rapids",
          startIndex: active.startIndex,
          endIndex: active.endIndex,
          startDistance: active.startDistance,
          endDistance: active.endDistance,
          length: active.length,
          totalDrop: active.totalDrop,
          averageGrade: active.totalDrop / active.length,
          maxGrade: active.maxGrade
        }));
      }
      active = null;
    }
  }
  if (active && active.length >= 30) {
    sections.push(Object.freeze({
      type: "rapids",
      startIndex: active.startIndex,
      endIndex: active.endIndex,
      startDistance: active.startDistance,
      endDistance: active.endDistance,
      length: active.length,
      totalDrop: active.totalDrop,
      averageGrade: active.totalDrop / active.length,
      maxGrade: active.maxGrade
    }));
  }
  return Object.freeze(sections);
}

function buildRapidsRocks(samples, sections, width, waterOffset) {
  const rocks = [];
  for (const section of sections) {
    // Place a small number of deterministic, partially submerged boulders
    // through the measured whitewater reach. Alternate banks to break the flow.
    let side = -1;
    for (let i = section.startIndex + 5; i < section.endIndex - 2; i += 11) {
      const current = samples[i];
      const previous = samples[i - 1];
      const next = samples[i + 1];
      const dx = next.x - previous.x;
      const dz = next.z - previous.z;
      const length = Math.hypot(dx, dz) || 1;
      const normalX = -dz / length;
      const normalZ = dx / length;
      const radius = 0.62 + 0.28 * (0.5 + 0.5 * Math.sin(i * 1.31));
      const lateral = side * width * (0.18 + 0.035 * Math.sin(i * 0.77));
      rocks.push(Object.freeze({
        x: current.x + normalX * lateral,
        y: current.height + waterOffset - radius * 0.55,
        z: current.z + normalZ * lateral,
        radius,
        rotation: i * 0.73
      }));
      side *= -1;
    }
  }
  return Object.freeze(rocks);
}

function buildRapidsFoam(samples, sections, waterOffset) {
  const positions = [];
  const uvs = [];
  const indices = [];
  for (const section of sections) {
    // Short, separated foam streaks follow the actual sampled water surface.
    // Their placement is deterministic and remains inside the river ribbon.
    for (let i = section.startIndex + 2; i < section.endIndex - 1; i += 4) {
      const current = samples[i];
      const previous = samples[i - 1];
      const next = samples[i + 1];
      const dx = next.x - previous.x;
      const dz = next.z - previous.z;
      const tangentLength = Math.hypot(dx, dz) || 1;
      const tangentX = dx / tangentLength;
      const tangentZ = dz / tangentLength;
      const normalX = -tangentZ;
      const normalZ = tangentX;
      const halfLength = 2.1 + 1.1 * (0.5 + 0.5 * Math.sin(i * 1.73));
      const streakWidth = 0.16 + 0.28 * (0.5 + 0.5 * Math.sin(i * 0.91));
      const lateral = Math.sin(i * 0.67) * 2.1;
      const centerX = current.x + normalX * lateral;
      const centerZ = current.z + normalZ * lateral;
      const y = current.height + waterOffset + 0.045;
      const base = positions.length / 3;
      positions.push(
        centerX - tangentX * halfLength - normalX * streakWidth,
        y,
        centerZ - tangentZ * halfLength - normalZ * streakWidth,
        centerX - tangentX * halfLength + normalX * streakWidth,
        y,
        centerZ - tangentZ * halfLength + normalZ * streakWidth,
        centerX + tangentX * halfLength - normalX * streakWidth,
        y,
        centerZ + tangentZ * halfLength - normalZ * streakWidth,
        centerX + tangentX * halfLength + normalX * streakWidth,
        y,
        centerZ + tangentZ * halfLength + normalZ * streakWidth
      );
      uvs.push(0, 0, 0, 1, 1, 0, 1, 1);
      indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
  }
  return {
    positions: Object.freeze(positions),
    uvs: Object.freeze(uvs),
    indices: Object.freeze(indices)
  };
}

/**
 * Builds the mountain-gorge river from the active transition's real terrain
 * samples. Rapids are identified from measured downhill grade; no waterfall
 * is generated because the current authored profile has no verified vertical
 * break.
 */
export function buildHighlandsForestRiverSurfaceData({
  spacing = DEFAULT_SPACING,
  width = DEFAULT_WIDTH,
  waterOffset = DEFAULT_WATER_OFFSET
} = {}) {
  if (!Number.isFinite(spacing) || spacing < 2 || spacing > 24 ||
      !Number.isFinite(width) || width < 3 || width > 18 ||
      !Number.isFinite(waterOffset) || waterOffset < 0.25 || waterOffset > 3) {
    throw new Error("Highlands–Forest river requires valid spacing, width, and water offset.");
  }

  const points = HIGHLANDS_FOREST_TRANSITION_DESIGN.centerline;
  const totalLength = getCenterlineLength(points);
  const samples = [];
  let travelled = 0;
  for (let segment = 0; segment < points.length - 1; segment++) {
    const a = points[segment];
    const b = points[segment + 1];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(1, Math.ceil(length / spacing));
    for (let step = 0; step < steps; step++) {
      const t = step / steps;
      const x = a[0] + (b[0] - a[0]) * t;
      const z = a[1] + (b[1] - a[1]) * t;
      const terrain = sampleFixedTerrainAt(x, z);
      if (terrain?.transition?.corridorId === CORRIDOR_ID &&
          (terrain.regionId === "highlands" || terrain.regionId === "ancient-forest")) {
        samples.push({
          x,
          z,
          height: terrain.terrainHeight,
          progress: travelled / totalLength,
          distance: travelled
        });
      }
      travelled += length / steps;
    }
  }
  const last = points.at(-1);
  const lastTerrain = sampleFixedTerrainAt(last[0], last[1]);
  if (lastTerrain?.transition?.corridorId === CORRIDOR_ID) {
    samples.push({
      x: last[0],
      z: last[1],
      height: lastTerrain.terrainHeight,
      progress: 1,
      distance: totalLength
    });
  }

  if (samples.length < 2) {
    return Object.freeze({
      positions: Object.freeze([]),
      uvs: Object.freeze([]),
      indices: Object.freeze([]),
      rapidsSections: Object.freeze([]),
      foamPositions: Object.freeze([]),
      foamUvs: Object.freeze([]),
      foamIndices: Object.freeze([]),
      sampleCount: 0,
      elevationDrop: 0,
      width,
      empty: true
    });
  }

  const positions = [];
  const uvs = [];
  const indices = [];
  let cumulativeDistance = 0;
  for (let i = 0; i < samples.length; i++) {
    const current = samples[i];
    const previous = samples[Math.max(0, i - 1)];
    const next = samples[Math.min(samples.length - 1, i + 1)];
    const dx = next.x - previous.x;
    const dz = next.z - previous.z;
    const length = Math.hypot(dx, dz) || 1;
    const normalX = -dz / length;
    const normalZ = dx / length;
    const widthVariation = 0.43 + 0.10 * Math.sin(current.progress * Math.PI) +
      0.055 * Math.sin(i * 0.19 + 0.8);
    const halfWidth = width * widthVariation;
    current.waterHalfWidth = halfWidth;
    const waterY = current.height + waterOffset;

    if (i > 0) {
      cumulativeDistance += Math.hypot(current.x - previous.x, current.z - previous.z);
    }
    positions.push(
      current.x + normalX * halfWidth, waterY, current.z + normalZ * halfWidth,
      current.x - normalX * halfWidth, waterY, current.z - normalZ * halfWidth
    );
    uvs.push(cumulativeDistance / 5, 0, cumulativeDistance / 5, 1);

    if (i > 0) {
      const base = i * 2;
      const prior = base - 2;
      indices.push(prior, prior + 1, base, prior + 1, base + 1, base);
    }
  }

  const rapidsSections = buildRapidsSections(samples);
  const foam = buildRapidsFoam(samples, rapidsSections, waterOffset);
  const rapidsRocks = buildRapidsRocks(samples, rapidsSections, width, waterOffset);
  const channelBed = buildRiverChannelBedData(samples, {
    width,
    depth: 2.4,
    sampleTerrainAt: sampleFixedTerrainAt
  });
  const riverBanks = buildRiverBankData(samples, {
    width,
    sampleTerrainAt: sampleFixedTerrainAt,
    seed: 19
  });
  return Object.freeze({
    positions: Object.freeze(positions),
    uvs: Object.freeze(uvs),
    indices: Object.freeze(indices),
    rapidsSections,
    foamPositions: foam.positions,
    foamUvs: foam.uvs,
    foamIndices: foam.indices,
    rapidsRocks,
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
    elevationDrop: samples[0].height - samples.at(-1).height,
    width,
    empty: false
  });
}
