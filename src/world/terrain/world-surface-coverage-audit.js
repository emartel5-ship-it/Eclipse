import {
  WORLD_RIVER_POINTS,
  WORLD_SIZE
} from "./world-layout.js";
import { sampleCompleteWorldTerrainAt } from "./fixed-terrain-sampler.js";
import { findSurfaceRegionAt } from "./region-boundaries.js";
import { getHighlandsForestTransitionDesignAt } from "./region-transitions.js";

function nearestRiverSegment(x, z, points) {
  let best = { distance: Infinity, segmentIndex: -1 };
  for (let index = 0; index < points.length - 1; index++) {
    const a = points[index];
    const b = points[index + 1];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const lengthSquared = dx * dx + dz * dz;
    const amount = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1,
      ((x - a[0]) * dx + (z - a[1]) * dz) / lengthSquared
    ));
    const distance = Math.hypot(
      x - (a[0] + dx * amount),
      z - (a[1] + dz * amount)
    );
    if (distance < best.distance) best = { distance, segmentIndex: index };
  }
  return best;
}

function summarizeComponents(mask, columns, rows, spacing) {
  const visited = new Uint8Array(mask.length);
  const queue = new Int32Array(mask.length);
  const components = [];

  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || visited[start]) continue;
    visited[start] = 1;
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    let count = 0;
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

      const neighbors = [
        column > 0 ? index - 1 : -1,
        column + 1 < columns ? index + 1 : -1,
        row > 0 ? index - columns : -1,
        row + 1 < rows ? index + columns : -1
      ];
      for (const neighbor of neighbors) {
        if (neighbor < 0 || !mask[neighbor] || visited[neighbor]) continue;
        visited[neighbor] = 1;
        queue[tail++] = neighbor;
      }
    }

    components.push(Object.freeze({
      sampleCount: count,
      bounds: Object.freeze({ minX, minZ, maxX, maxZ }),
      centroid: Object.freeze({
        x: Number((sumX / count).toFixed(1)),
        z: Number((sumZ / count).toFixed(1))
      }),
      touchesWorldEdge
    }));
  }

  components.sort((a, b) => b.sampleCount - a.sampleCount);
  return Object.freeze({
    count: components.length,
    largest: Object.freeze(components.slice(0, 25))
  });
}

/**
 * Audits the complete playable 4 km surface grid, including the authored
 * quadrant-heightmap world-fill used outside the four biome ownership polygons.
 * Missing samples are grouped into four-connected components. A separate
 * river-proximity mask isolates connector gaps from remote areas.
 */
export function auditWorldSurfaceCoverage({
  spacing = 32,
  riverProximity = 240,
  sampleTerrainAt = sampleCompleteWorldTerrainAt,
  findOwnerAt = findSurfaceRegionAt,
  riverPoints = WORLD_RIVER_POINTS
} = {}) {
  if (!Number.isFinite(spacing) || spacing < 4 || spacing > 128 ||
      WORLD_SIZE.width % spacing !== 0 ||
      WORLD_SIZE.depth % spacing !== 0 ||
      !Number.isFinite(riverProximity) || riverProximity < 0 ||
      typeof sampleTerrainAt !== "function" ||
      typeof findOwnerAt !== "function" ||
      !Array.isArray(riverPoints) || riverPoints.length < 2 ||
      !riverPoints.every(point => Array.isArray(point) &&
        Number.isFinite(point[0]) && Number.isFinite(point[1]))) {
    throw new Error("World surface coverage audit requires valid spacing, river geometry and terrain sampler.");
  }

  const columns = WORLD_SIZE.width / spacing + 1;
  const rows = WORLD_SIZE.depth / spacing + 1;
  const sampleCount = columns * rows;
  const valid = new Uint8Array(sampleCount);
  const nearRiverMissing = new Uint8Array(sampleCount);
  const clampedWorldFillMask = new Uint8Array(sampleCount);
  const clampedWorldFillMasksByRegion = Object.fromEntries([
    "ancient-forest", "highlands", "forgotten-kingdom", "eclipse-sanctuary"
  ].map(regionId => [regionId, new Uint8Array(sampleCount)]));
  const regionCounts = {};
  const missingByOwner = {};
  let unownedMissingSamples = 0;
  let worldFillSamples = 0;
  let clampedWorldFillSamples = 0;
  let maximumWorldFillSourceClampDistance = 0;
  const segmentSummaries = riverPoints.slice(0, -1).map((from, segmentIndex) => ({
    segmentIndex,
    from: [...from],
    to: [...riverPoints[segmentIndex + 1]],
    sampleCount: 0,
    minDistance: Infinity,
    minX: Infinity,
    minZ: Infinity,
    maxX: -Infinity,
    maxZ: -Infinity,
    sumX: 0,
    sumZ: 0,
    ownedMissingCounts: {}
  }));
  let coveredSamples = 0;
  let missingSamples = 0;
  let authoredDomainSamples = 0;
  let coveredAuthoredDomainSamples = 0;
  let missingInsideAuthoredDomainSamples = 0;
  let activeRiverCorridorSamples = 0;
  let coveredActiveRiverCorridorSamples = 0;
  let missingActiveRiverCorridorSamples = 0;
  let nearRiverMissingSamples = 0;

  for (let row = 0; row < rows; row++) {
    const z = WORLD_SIZE.minZ + row * spacing;
    for (let column = 0; column < columns; column++) {
      const x = WORLD_SIZE.minX + column * spacing;
      const index = row * columns + column;
      const sample = sampleTerrainAt(x, z);
      const insideActiveRiverCorridor = Boolean(
        getHighlandsForestTransitionDesignAt(x, z)
      );
      if (insideActiveRiverCorridor) activeRiverCorridorSamples++;
      const sampleIsValid = sample && Number.isFinite(sample.terrainHeight) &&
        typeof sample.regionId === "string";
      const ownerId = findOwnerAt(x, z)?.id ??
        (sampleIsValid && !sample.worldFill ? sample.regionId : null);
      if (ownerId) authoredDomainSamples++;

      if (sampleIsValid) {
        valid[index] = 1;
        if (sample.worldFill) {
          worldFillSamples++;
          const clampDistance = Number.isFinite(sample.sourceClampDistance)
            ? Math.max(0, sample.sourceClampDistance)
            : 0;
          if (clampDistance > 1e-6) {
            clampedWorldFillSamples++;
            clampedWorldFillMask[index] = 1;
            if (clampedWorldFillMasksByRegion[sample.regionId]) {
              clampedWorldFillMasksByRegion[sample.regionId][index] = 1;
            }
          }
          maximumWorldFillSourceClampDistance = Math.max(
            maximumWorldFillSourceClampDistance,
            clampDistance
          );
        }
        coveredSamples++;
        if (insideActiveRiverCorridor) coveredActiveRiverCorridorSamples++;
        if (ownerId) coveredAuthoredDomainSamples++;
        regionCounts[sample.regionId] = (regionCounts[sample.regionId] ?? 0) + 1;
        continue;
      }

      missingSamples++;
      if (insideActiveRiverCorridor) missingActiveRiverCorridorSamples++;
      if (ownerId) {
        missingInsideAuthoredDomainSamples++;
        missingByOwner[ownerId] = (missingByOwner[ownerId] ?? 0) + 1;
      } else unownedMissingSamples++;
      const nearest = nearestRiverSegment(x, z, riverPoints);
      if (nearest.distance > riverProximity) continue;
      nearRiverMissing[index] = 1;
      nearRiverMissingSamples++;
      const summary = segmentSummaries[nearest.segmentIndex];
      summary.sampleCount++;
      if (ownerId) summary.ownedMissingCounts[ownerId] =
        (summary.ownedMissingCounts[ownerId] ?? 0) + 1;
      summary.minDistance = Math.min(summary.minDistance, nearest.distance);
      summary.minX = Math.min(summary.minX, x);
      summary.minZ = Math.min(summary.minZ, z);
      summary.maxX = Math.max(summary.maxX, x);
      summary.maxZ = Math.max(summary.maxZ, z);
      summary.sumX += x;
      summary.sumZ += z;
    }
  }

  const allMissing = new Uint8Array(sampleCount);
  for (let index = 0; index < sampleCount; index++) {
    allMissing[index] = valid[index] ? 0 : 1;
  }
  const allMissingComponents = summarizeComponents(
    allMissing, columns, rows, spacing
  );
  const nearRiverComponents = summarizeComponents(
    nearRiverMissing, columns, rows, spacing
  );
  const clampedWorldFillComponents = summarizeComponents(
    clampedWorldFillMask, columns, rows, spacing
  );
  const clampedWorldFillComponentsByRegion = Object.freeze(
    Object.fromEntries(Object.entries(clampedWorldFillMasksByRegion)
      .map(([regionId, mask]) => [regionId, summarizeComponents(
        mask, columns, rows, spacing
      )]))
  );
  const nearRiverMissingBySegment = segmentSummaries
    .filter(segment => segment.sampleCount > 0)
    .map(segment => Object.freeze({
      segmentIndex: segment.segmentIndex,
      from: Object.freeze(segment.from),
      to: Object.freeze(segment.to),
      sampleCount: segment.sampleCount,
      ownedMissingCounts: Object.freeze(Object.fromEntries(
        Object.entries(segment.ownedMissingCounts).sort(([a], [b]) => a.localeCompare(b))
      )),
      unownedMissingSamples: segment.sampleCount -
        Object.values(segment.ownedMissingCounts).reduce((sum, count) => sum + count, 0),
      minimumDistance: Number(segment.minDistance.toFixed(1)),
      bounds: Object.freeze({
        minX: segment.minX,
        minZ: segment.minZ,
        maxX: segment.maxX,
        maxZ: segment.maxZ
      }),
      centroid: Object.freeze({
        x: Number((segment.sumX / segment.sampleCount).toFixed(1)),
        z: Number((segment.sumZ / segment.sampleCount).toFixed(1))
      })
    }));

  return Object.freeze({
    spacing,
    columns,
    rows,
    sampleCount,
    coveredSamples,
    missingSamples,
    authoredDomainSamples,
    coveredAuthoredDomainSamples,
    missingInsideAuthoredDomainSamples,
    activeRiverCorridorSamples,
    coveredActiveRiverCorridorSamples,
    missingActiveRiverCorridorSamples,
    activeRiverCorridorCoverageRatio: activeRiverCorridorSamples > 0
      ? Number((coveredActiveRiverCorridorSamples / activeRiverCorridorSamples).toFixed(6))
      : null,
    outsideAuthoredDomainSamples: sampleCount - authoredDomainSamples,
    authoredDomainCoverageRatio: authoredDomainSamples > 0
      ? Number((coveredAuthoredDomainSamples / authoredDomainSamples).toFixed(6))
      : null,
    unownedMissingSamples,
    worldFillSamples,
    nativeWorldFillSamples: worldFillSamples - clampedWorldFillSamples,
    clampedWorldFillSamples,
    clampedWorldFillComponentCount: clampedWorldFillComponents.count,
    largestClampedWorldFillComponents: clampedWorldFillComponents.largest,
    clampedWorldFillComponentsByRegion,
    maximumWorldFillSourceClampDistance: Number(
      maximumWorldFillSourceClampDistance.toFixed(3)
    ),
    missingByOwner: Object.freeze(Object.fromEntries(
      Object.entries(missingByOwner).sort(([a], [b]) => a.localeCompare(b))
    )),
    coverageRatio: Number((coveredSamples / sampleCount).toFixed(6)),
    nearRiverProximity: riverProximity,
    nearRiverMissingSamples,
    nearRiverMissingComponents: nearRiverComponents.count,
    componentCount: allMissingComponents.count,
    largestMissingComponents: allMissingComponents.largest,
    largestNearRiverMissingComponents: nearRiverComponents.largest,
    nearRiverMissingBySegment: Object.freeze(nearRiverMissingBySegment),
    regionCounts: Object.freeze(Object.fromEntries(
      Object.entries(regionCounts).sort(([a], [b]) => a.localeCompare(b))
    ))
  });
}
