import {
  WORLD_RIVER_POINTS,
  WORLD_SIZE
} from "./world-layout.js";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";

function distanceToSegment(x, z, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const lengthSquared = dx * dx + dz * dz;
  const amount = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1,
    ((x - a[0]) * dx + (z - a[1]) * dz) / lengthSquared
  ));
  return Math.hypot(x - (a[0] + dx * amount), z - (a[1] + dz * amount));
}

function distanceToPolyline(x, z, points) {
  let minimum = Infinity;
  for (let index = 0; index < points.length - 1; index++) {
    minimum = Math.min(minimum,
      distanceToSegment(x, z, points[index], points[index + 1]));
  }
  return minimum;
}

/**
 * Audits the complete authored 4 km surface grid without inventing fallback
 * elevations. Missing samples are grouped into four-connected components;
 * proximity to the main river helps distinguish connector gaps from remote
 * unowned areas that may intentionally remain outside the surface biomes.
 */
export function auditWorldSurfaceCoverage({
  spacing = 32,
  riverProximity = 240,
  sampleTerrainAt = sampleFixedTerrainAt,
  riverPoints = WORLD_RIVER_POINTS
} = {}) {
  if (!Number.isFinite(spacing) || spacing < 4 || spacing > 128 ||
      WORLD_SIZE.width % spacing !== 0 ||
      WORLD_SIZE.depth % spacing !== 0 ||
      !Number.isFinite(riverProximity) || riverProximity < 0 ||
      typeof sampleTerrainAt !== "function" ||
      !Array.isArray(riverPoints) || riverPoints.length < 2 ||
      !riverPoints.every(point => Array.isArray(point) &&
        Number.isFinite(point[0]) && Number.isFinite(point[1]))) {
    throw new Error("World surface coverage audit requires valid spacing, river geometry and terrain sampler.");
  }

  const columns = WORLD_SIZE.width / spacing + 1;
  const rows = WORLD_SIZE.depth / spacing + 1;
  const sampleCount = columns * rows;
  const valid = new Uint8Array(sampleCount);
  const regionCounts = {};
  let coveredSamples = 0;

  for (let row = 0; row < rows; row++) {
    const z = WORLD_SIZE.minZ + row * spacing;
    for (let column = 0; column < columns; column++) {
      const x = WORLD_SIZE.minX + column * spacing;
      const sample = sampleTerrainAt(x, z);
      if (!sample || !Number.isFinite(sample.terrainHeight) ||
          typeof sample.regionId !== "string") continue;
      valid[row * columns + column] = 1;
      coveredSamples++;
      regionCounts[sample.regionId] = (regionCounts[sample.regionId] ?? 0) + 1;
    }
  }

  const visited = new Uint8Array(sampleCount);
  const queue = new Int32Array(sampleCount);
  const components = [];
  let missingSamples = 0;
  let nearRiverMissingSamples = 0;

  for (let start = 0; start < sampleCount; start++) {
    if (valid[start] || visited[start]) continue;
    missingSamples++;
    visited[start] = 1;
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    let count = 0;
    let nearRiverCount = 0;
    let minX = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxZ = -Infinity;
    let sumX = 0;
    let sumZ = 0;
    let touchesWorldEdge = false;

    while (head < tail) {
      const index = queue[head++];
      const row = Math.floor(index / columns);
      const column = index - row * columns;
      const x = WORLD_SIZE.minX + column * spacing;
      const z = WORLD_SIZE.minZ + row * spacing;
      count++;
      sumX += x;
      sumZ += z;
      minX = Math.min(minX, x);
      minZ = Math.min(minZ, z);
      maxX = Math.max(maxX, x);
      maxZ = Math.max(maxZ, z);
      if (row === 0 || column === 0 ||
          row === rows - 1 || column === columns - 1) {
        touchesWorldEdge = true;
      }
      if (distanceToPolyline(x, z, riverPoints) <= riverProximity) {
        nearRiverCount++;
      }

      const neighbors = [
        column > 0 ? index - 1 : -1,
        column + 1 < columns ? index + 1 : -1,
        row > 0 ? index - columns : -1,
        row + 1 < rows ? index + columns : -1
      ];
      for (const neighbor of neighbors) {
        if (neighbor < 0 || valid[neighbor] || visited[neighbor]) continue;
        visited[neighbor] = 1;
        queue[tail++] = neighbor;
        missingSamples++;
      }
    }

    nearRiverMissingSamples += nearRiverCount;
    components.push(Object.freeze({
      sampleCount: count,
      nearRiverSampleCount: nearRiverCount,
      bounds: Object.freeze({ minX, minZ, maxX, maxZ }),
      centroid: Object.freeze({
        x: Number((sumX / count).toFixed(1)),
        z: Number((sumZ / count).toFixed(1))
      }),
      touchesWorldEdge
    }));
  }

  components.sort((a, b) => b.sampleCount - a.sampleCount);
  const nearRiverMissingComponents = components.filter(component =>
    component.nearRiverSampleCount > 0).length;

  return Object.freeze({
    spacing,
    columns,
    rows,
    sampleCount,
    coveredSamples,
    missingSamples,
    coverageRatio: Number((coveredSamples / sampleCount).toFixed(6)),
    nearRiverProximity: riverProximity,
    nearRiverMissingSamples,
    nearRiverMissingComponents,
    componentCount: components.length,
    largestMissingComponents: Object.freeze(components.slice(0, 25)),
    regionCounts: Object.freeze(Object.fromEntries(
      Object.entries(regionCounts).sort(([a], [b]) => a.localeCompare(b))
    ))
  });
}
