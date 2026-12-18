import { WORLD_LANDMARKS, WORLD_REGIONS, WORLD_SIZE } from "./world-layout.js";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";

const REGION_COLORS = Object.freeze({
  "ancient-forest": [0.24, 0.39, 0.27],
  "highlands": [0.48, 0.52, 0.49],
  "forgotten-kingdom": [0.48, 0.43, 0.30],
  "eclipse-sanctuary": [0.35, 0.39, 0.43]
});

function validateSpacing(spacing) {
  if (!Number.isFinite(spacing) || spacing < 4 || spacing > 64 ||
      WORLD_SIZE.width % spacing !== 0 || WORLD_SIZE.depth % spacing !== 0) {
    throw new Error("World map preview spacing must divide the 4 km world and be between 4m and 64m.");
  }
}

/**
 * Builds a complete, renderer-independent overview of the authored surface.
 * This is deliberately separate from live chunk streaming: previewing the
 * whole world never inserts, replaces, or mutates live scene terrain.
 */
export function buildWorldMapPreviewData({ spacing = 16 } = {}) {
  validateSpacing(spacing);
  const columns = WORLD_SIZE.width / spacing + 1;
  const rows = WORLD_SIZE.depth / spacing + 1;
  const grid = new Int32Array(columns * rows);
  grid.fill(-1);
  const positions = [];
  const colors = [];
  const sampleRegionIds = [];
  const regionRanges = new Map();
  const regionCounts = new Map();
  let minElevation = Infinity;
  let maxElevation = -Infinity;

  for (let row = 0; row < rows; row++) {
    const worldZ = WORLD_SIZE.minZ + row * spacing;
    for (let column = 0; column < columns; column++) {
      const worldX = WORLD_SIZE.minX + column * spacing;
      const sample = sampleFixedTerrainAt(worldX, worldZ);
      if (!sample || !Number.isFinite(sample.terrainHeight)) continue;
      const index = positions.length / 3;
      grid[row * columns + column] = index;
      positions.push(worldX, sample.terrainHeight, worldZ);
      sampleRegionIds.push(sample.regionId);
      regionCounts.set(sample.regionId, (regionCounts.get(sample.regionId) ?? 0) + 1);
      minElevation = Math.min(minElevation, sample.terrainHeight);
      maxElevation = Math.max(maxElevation, sample.terrainHeight);
      const range = regionRanges.get(sample.regionId) ?? {
        min: Infinity, max: -Infinity
      };
      range.min = Math.min(range.min, sample.terrainHeight);
      range.max = Math.max(range.max, sample.terrainHeight);
      regionRanges.set(sample.regionId, range);
    }
  }

  for (let index = 0; index < sampleRegionIds.length; index++) {
    const regionId = sampleRegionIds[index];
    const height = positions[index * 3 + 1];
    const base = REGION_COLORS[regionId] ?? [0.42, 0.42, 0.42];
    const range = regionRanges.get(regionId);
    const elevation = range.max > range.min
      ? (height - range.min) / (range.max - range.min)
      : 0.5;
    const shade = 0.82 + elevation * 0.24;
    colors.push(
      Math.min(1, base[0] * shade),
      Math.min(1, base[1] * shade),
      Math.min(1, base[2] * shade)
    );
  }

  const indices = [];
  for (let row = 0; row < rows - 1; row++) {
    for (let column = 0; column < columns - 1; column++) {
      const a = grid[row * columns + column];
      const b = grid[row * columns + column + 1];
      const c = grid[(row + 1) * columns + column];
      const d = grid[(row + 1) * columns + column + 1];
      if (a < 0 || b < 0 || c < 0 || d < 0) continue;
      indices.push(a, c, b, b, c, d);
    }
  }

  // Measure adjacent-sample grades and region-boundary height changes.
  // These diagnostics expose abrupt joins without altering the authored surface.
  let maxAdjacentHeightDelta = 0;
  let maxAdjacentGrade = 0;
  let regionBoundaryEdgeCount = 0;
  let maxRegionBoundaryHeightDelta = 0;
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const index = grid[row * columns + column];
      if (index < 0) continue;
      const height = positions[index * 3 + 1];
      // Check right and down only, so each undirected edge is measured once.
      if (column + 1 < columns) {
        const nextIndex = grid[row * columns + column + 1];
        if (nextIndex >= 0) {
          const delta = Math.abs(positions[nextIndex * 3 + 1] - height);
          maxAdjacentHeightDelta = Math.max(maxAdjacentHeightDelta, delta);
          maxAdjacentGrade = Math.max(maxAdjacentGrade, delta / spacing);
          if (sampleRegionIds[index] !== sampleRegionIds[nextIndex]) {
            regionBoundaryEdgeCount++;
            maxRegionBoundaryHeightDelta = Math.max(
              maxRegionBoundaryHeightDelta, delta
            );
          }
        }
      }
      if (row + 1 < rows) {
        const nextIndex = grid[(row + 1) * columns + column];
        if (nextIndex >= 0) {
          const delta = Math.abs(positions[nextIndex * 3 + 1] - height);
          maxAdjacentHeightDelta = Math.max(maxAdjacentHeightDelta, delta);
          maxAdjacentGrade = Math.max(maxAdjacentGrade, delta / spacing);
          if (sampleRegionIds[index] !== sampleRegionIds[nextIndex]) {
            regionBoundaryEdgeCount++;
            maxRegionBoundaryHeightDelta = Math.max(
              maxRegionBoundaryHeightDelta, delta
            );
          }
        }
      }
    }
  }

  const sortedRegionCounts = Object.fromEntries(
    [...regionCounts.entries()].sort(([a], [b]) => a.localeCompare(b))
  );
  const landmarks = WORLD_LANDMARKS.map(landmark => {
    const sample = sampleFixedTerrainAt(landmark.x, landmark.z);
    return sample ? Object.freeze({
      ...landmark,
      terrainHeight: sample.terrainHeight
    }) : null;
  }).filter(Boolean);

  return Object.freeze({
    width: WORLD_SIZE.width,
    depth: WORLD_SIZE.depth,
    spacing,
    columns,
    rows,
    positions: new Float32Array(positions),
    colors: new Float32Array(colors),
    indices: new Uint32Array(indices),
    vertexCount: positions.length / 3,
    triangleCount: indices.length / 3,
    sampleCount: sampleRegionIds.length,
    cellCount: (columns - 1) * (rows - 1),
    coveredCellCount: indices.length / 6,
    coverageRatio: indices.length / 6 / ((columns - 1) * (rows - 1)),
    // Maximum adjacent height delta is in metres; grade is rise/run (m/m).
    maxAdjacentHeightDelta,
    maxAdjacentGrade,
    regionBoundaryEdgeCount,
    maxRegionBoundaryHeightDelta,
    minElevation,
    maxElevation,
    regionCounts: Object.freeze(sortedRegionCounts),
    regionOutlines: Object.freeze(WORLD_REGIONS
      .filter(region => !region.underground)
      .map(region => Object.freeze({
        id: region.id,
        name: region.name,
        points: region.outline
      }))),
    landmarks: Object.freeze(landmarks)
  });
}
