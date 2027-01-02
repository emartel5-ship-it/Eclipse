import { triangulateSimplePolygon } from "./polygon-triangulation.js";
import { intersectConvexPolygons } from "./polygon-intersection.js";
import { sampleCompleteWorldTerrainAt } from "./fixed-terrain-sampler.js";
import { sampleTerrainSurfaceStyle, TERRAIN_SURFACE_PALETTES } from "./terrain-surface-style.js";

const EPSILON = 1e-7;
const DEFAULT_SAMPLE_SPACING = 16;
const MAX_SAMPLE_SPACING = 64;
const MIN_SAMPLE_SPACING = 4;

function makeRect(minX, minZ, maxX, maxZ) {
  return [[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ]];
}

function areaOf(polygon) {
  let sum = 0;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(sum) * 0.5;
}

function sampleAxisSlope(negative, positive, centerHeight, step) {
  if (negative && positive) {
    return (positive.terrainHeight - negative.terrainHeight) / (2 * step);
  }
  if (positive) return (positive.terrainHeight - centerHeight) / step;
  if (negative) return (centerHeight - negative.terrainHeight) / step;
  return null;
}

function sampleSlope(x, z, step, centerSample, sampleAt = sampleFixedTerrainAt) {
  const west = sampleAt(x - step, z);
  const east = sampleAt(x + step, z);
  const north = sampleAt(x, z - step);
  const south = sampleAt(x, z + step);

  // At authored region edges, one side of the finite-difference stencil may
  // fall outside the world. Use a one-sided derivative there instead of
  // discarding valid terrain triangles and creating a boundary gap.
  const dx = sampleAxisSlope(west, east, centerSample.terrainHeight, step);
  const dz = sampleAxisSlope(north, south, centerSample.terrainHeight, step);
  if (dx === null || dz === null) return null;
  return Math.hypot(dx, dz);
}

function sampleTerrainNormal(worldX, worldZ, centerSample, sampleAt, step = 2) {
  const west = sampleAt(worldX - step, worldZ);
  const east = sampleAt(worldX + step, worldZ);
  const north = sampleAt(worldX, worldZ - step);
  const south = sampleAt(worldX, worldZ + step);
  const dx = sampleAxisSlope(west, east, centerSample.terrainHeight, step);
  const dz = sampleAxisSlope(north, south, centerSample.terrainHeight, step);
  if (dx === null || dz === null) return [0, 1, 0];

  // These world-space derivatives are evaluated at every vertex, not from
  // each chunk's local triangles. Adjacent chunks therefore receive the
  // same normal at a shared coordinate and avoid lighting seams.
  const length = Math.hypot(dx, 1, dz);
  return [-dx / length, 1 / length, -dz / length];
}

export function canonicalizeTerrainStyleMaterialPair(style) {
  if (!style?.blendMaterialId || style.blendMaterialId === style.materialId) {
    return style;
  }
  if (style.materialId < style.blendMaterialId) return style;
  return Object.freeze({
    ...style,
    materialId: style.blendMaterialId,
    blendMaterialId: style.materialId,
    blendWeight: 1 - (style.blendWeight ?? 0)
  });
}

function getStyleColor(style) {
  const primary = TERRAIN_SURFACE_PALETTES[style?.materialId]?.color;
  if (!primary) return null;
  const secondary = style.blendMaterialId
    ? TERRAIN_SURFACE_PALETTES[style.blendMaterialId]?.color
    : null;
  if (!secondary) return primary;
  const weight = Math.max(0, Math.min(1, style.blendWeight ?? 0));
  return primary.map((channel, index) =>
    channel * (1 - weight) + secondary[index] * weight
  );
}

export function projectTerrainStyleOntoMaterialPair(style, primaryMaterialId, secondaryMaterialId) {
  const color = getStyleColor(style);
  const primary = TERRAIN_SURFACE_PALETTES[primaryMaterialId]?.color;
  const secondary = TERRAIN_SURFACE_PALETTES[secondaryMaterialId]?.color;
  if (!color || !primary || !secondary) return style?.blendWeight ?? 0;

  // A triangle keeps one shader material pair, but a neighbouring vertex can
  // legitimately classify into a different pair (for example alpine stone
  // beside a cliff/meadow transition). Project that vertex's composed palette
  // colour onto this triangle's pair instead of copying the centroid weight.
  // This preserves a spatially varying transition and avoids triangular
  // patches where the pair changes across the mountain surface.
  let numerator = 0;
  let denominator = 0;
  for (let channel = 0; channel < 3; channel++) {
    const direction = secondary[channel] - primary[channel];
    numerator += (color[channel] - primary[channel]) * direction;
    denominator += direction * direction;
  }
  if (denominator <= 1e-10) return 0;
  return Math.max(0, Math.min(1, numerator / denominator));
}

function isPointOnPolygonBoundary(worldX, worldZ, polygon, epsilon = 1e-5) {
  const epsilonSquared = epsilon * epsilon;
  for (let index = 0; index < polygon.length; index++) {
    const a = polygon[index];
    const b = polygon[(index + 1) % polygon.length];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const lengthSquared = dx * dx + dz * dz;
    const amount = lengthSquared > EPSILON
      ? Math.max(0, Math.min(1,
        ((worldX - a[0]) * dx + (worldZ - a[1]) * dz) / lengthSquared
      ))
      : 0;
    const closestX = a[0] + dx * amount;
    const closestZ = a[1] + dz * amount;
    const distanceX = worldX - closestX;
    const distanceZ = worldZ - closestZ;
    if (distanceX * distanceX + distanceZ * distanceZ <= epsilonSquared) {
      return true;
    }
  }
  return false;
}

function validateChunk(chunk, sampleSpacing) {
  if (!chunk || typeof chunk.regionId !== "string" ||
      !Array.isArray(chunk.clipPolygon) || chunk.clipPolygon.length < 3 ||
      !chunk.bounds ||
      ![chunk.bounds.minX, chunk.bounds.maxX, chunk.bounds.minZ, chunk.bounds.maxZ]
        .every(Number.isFinite) ||
      chunk.bounds.maxX <= chunk.bounds.minX ||
      chunk.bounds.maxZ <= chunk.bounds.minZ) {
    throw new Error("Terrain mesh generation requires a valid planned chunk.");
  }
  if (!Number.isFinite(sampleSpacing) ||
      sampleSpacing < MIN_SAMPLE_SPACING || sampleSpacing > MAX_SAMPLE_SPACING) {
    throw new Error("Terrain sampleSpacing must be between 4m and 64m.");
  }
}

/**
 * Builds renderer-independent, world-space terrain mesh data for one chunk.
 *
 * A globally aligned sampling lattice keeps neighbouring chunk boundaries
 * consistent. Biome polygons are clipped to each lattice cell before
 * triangulation. Separate world-fill chunks use the complete-world sampler
 * and emit geometry only where no authored biome or transition owns the point.
 * Heights and surface classifications come from the fixed world samplers.
 *
 * This produces geometry/material IDs for the live 4 km terrain runtime. It
 * does not load image textures or create Three.js objects.
 */
export function buildWorldTerrainChunkMeshData(chunk, {
  sampleSpacing = DEFAULT_SAMPLE_SPACING,
  sampleTerrainAt = sampleCompleteWorldTerrainAt
} = {}) {
  validateChunk(chunk, sampleSpacing);
  if (typeof sampleTerrainAt !== "function") {
    throw new Error("Terrain mesh generation requires a terrain sampler.");
  }

  const { minX, maxX, minZ, maxZ } = chunk.bounds;
  const firstColumn = Math.floor(minX / sampleSpacing);
  const lastColumn = Math.ceil(maxX / sampleSpacing) - 1;
  const firstRow = Math.floor(minZ / sampleSpacing);
  const lastRow = Math.ceil(maxZ / sampleSpacing) - 1;
  const positions = [];
  const normals = [];
  const terrainSampleCache = new Map();
  let terrainSampleRequests = 0;
  const sampleAt = (worldX, worldZ) => {
    terrainSampleRequests++;
    const key = worldX + "|" + worldZ;
    if (terrainSampleCache.has(key)) return terrainSampleCache.get(key);
    const sample = sampleTerrainAt(worldX, worldZ);
    terrainSampleCache.set(key, sample);
    return sample;
  };
  const uvs = [];
  const indices = [];
  const triangleMaterialIds = [];
  const triangleBlendMaterialIds = [];
  const triangleBlendWeights = [];
  const vertexBlendWeights = [];
  const materialTriangleCounts = {};
  let coveredArea = 0;
  let rejectedOwnershipArea = 0;

  // The region's triangulation is reused for all lattice cells.
  const outline = chunk.clipPolygon;
  const regionTriangles = triangulateSimplePolygon(outline).indices;
  const outlineTriangles = [];
  for (let i = 0; i < regionTriangles.length; i += 3) {
    const triangle = [
      outline[regionTriangles[i]],
      outline[regionTriangles[i + 1]],
      outline[regionTriangles[i + 2]]
    ];
    outlineTriangles.push({
      points: triangle,
      minX: Math.min(triangle[0][0], triangle[1][0], triangle[2][0]),
      maxX: Math.max(triangle[0][0], triangle[1][0], triangle[2][0]),
      minZ: Math.min(triangle[0][1], triangle[1][1], triangle[2][1]),
      maxZ: Math.max(triangle[0][1], triangle[1][1], triangle[2][1])
    });
  }

  for (let row = firstRow; row <= lastRow; row++) {
    const cellMinZ = Math.max(minZ, row * sampleSpacing);
    const cellMaxZ = Math.min(maxZ, (row + 1) * sampleSpacing);
    if (cellMaxZ - cellMinZ <= EPSILON) continue;

    for (let column = firstColumn; column <= lastColumn; column++) {
      const cellMinX = Math.max(minX, column * sampleSpacing);
      const cellMaxX = Math.min(maxX, (column + 1) * sampleSpacing);
      if (cellMaxX - cellMinX <= EPSILON) continue;
      const cell = makeRect(cellMinX, cellMinZ, cellMaxX, cellMaxZ);

      for (const regionTriangle of outlineTriangles) {
        // Skip polygon triangles whose bounds cannot intersect this lattice
        // cell. Large biome outlines often contain many distant triangles;
        // this cheap test avoids running polygon clipping for most of them.
        if (regionTriangle.maxX <= cellMinX + EPSILON ||
            regionTriangle.minX >= cellMaxX - EPSILON ||
            regionTriangle.maxZ <= cellMinZ + EPSILON ||
            regionTriangle.minZ >= cellMaxZ - EPSILON) continue;
        const clipped = intersectConvexPolygons(regionTriangle.points, cell);
        if (clipped.length < 3) continue;
        const clippedArea = areaOf(clipped);
        if (clippedArea <= EPSILON) continue;

        const triangulation = triangulateSimplePolygon(clipped);
        for (let i = 0; i < triangulation.indices.length; i += 3) {
          const triangle = [
            clipped[triangulation.indices[i]],
            clipped[triangulation.indices[i + 1]],
            clipped[triangulation.indices[i + 2]]
          ];
          const centroidX = (triangle[0][0] + triangle[1][0] + triangle[2][0]) / 3;
          const centroidZ = (triangle[0][1] + triangle[1][1] + triangle[2][1]) / 3;
          const centerSample = sampleAt(centroidX, centroidZ);
          const isTransitionSample = typeof chunk.transitionCorridorId === "string" &&
            centerSample?.transition?.corridorId === chunk.transitionCorridorId;
          const centerOwnsChunk = chunk.worldFill
            ? centerSample?.worldFill === true
            : centerSample?.regionId === chunk.regionId;
          if (!centerSample || !centerOwnsChunk ||
              Boolean(chunk.transitionOnly) !== isTransitionSample) {
            rejectedOwnershipArea += areaOf(triangle);
            continue;
          }

          const slope = sampleSlope(centroidX, centroidZ, Math.min(2, sampleSpacing / 4), centerSample, sampleAt);
          if (slope === null) {
            rejectedOwnershipArea += areaOf(triangle);
            continue;
          }
          const sampledStyle = sampleTerrainSurfaceStyle({
            regionId: centerSample.regionId,
            elevation: centerSample.terrainHeight,
            slope,
            worldX: centroidX,
            worldZ: centroidZ
          });
          // Keep an unordered material transition in one stable orientation.
          // Otherwise adjacent triangles can build separate shader groups for
          // A→B and B→A, producing visible patch boundaries on the same blend.
          const style = canonicalizeTerrainStyleMaterialPair(sampledStyle);
          if (!style) {
            rejectedOwnershipArea += areaOf(triangle);
            continue;
          }

          const vertexSamples = triangle.map(([worldX, worldZ]) =>
            sampleAt(worldX, worldZ)
          );
          // Material transitions are evaluated at each vertex as well as at
          // the triangle centre. Keeping the centre's material pair stable
          // avoids per-vertex material changes, while interpolating its blend
          // weight removes the visible constant-weight triangular patches.
          const triangleVertexBlendWeights = triangle.map(([worldX, worldZ], vertex) => {
            const vertexSample = vertexSamples[vertex];
            if (!vertexSample) return style.blendWeight ?? 0;
            const vertexSlope = sampleSlope(
              worldX, worldZ, Math.min(2, sampleSpacing / 4), vertexSample, sampleAt
            );
            if (vertexSlope === null) return style.blendWeight ?? 0;
            const vertexStyle = sampleTerrainSurfaceStyle({
              regionId: vertexSample.regionId,
              elevation: vertexSample.terrainHeight,
              slope: vertexSlope,
              worldX,
              worldZ
            });
            if (!style.blendMaterialId) return 0;
            return projectTerrainStyleOntoMaterialPair(
              vertexStyle,
              style.materialId,
              style.blendMaterialId
            );
          });
          const verticesMatchOwnership = vertexSamples.every((sample, vertex) => {
            if (!sample) return false;
            const [worldX, worldZ] = triangle[vertex];
            const boundaryVertex = isPointOnPolygonBoundary(worldX, worldZ, outline);
            if (chunk.worldFill) return sample.worldFill === true;

            // The triangle centre decides which authored surface owns the
            // face. A vertex exactly on that face's polygon boundary may be
            // owned by the neighbouring biome (or fall just outside a
            // transition corridor), but its height and normal must still come
            // from the same authoritative world sampler. Rejecting that
            // shared boundary vertex drops the entire edge triangle and can
            // leave a narrow crack between otherwise continuous biome meshes.
            const regionMatches = sample.regionId === chunk.regionId || boundaryVertex;
            const transitionMatches = Boolean(chunk.transitionOnly) === (
              typeof chunk.transitionCorridorId === "string" &&
              sample.transition?.corridorId === chunk.transitionCorridorId
            );
            return regionMatches && (transitionMatches || boundaryVertex);
          });
          if (!verticesMatchOwnership) {
            rejectedOwnershipArea += areaOf(triangle);
            continue;
          }

          const baseIndex = positions.length / 3;
          for (let vertex = 0; vertex < triangle.length; vertex++) {
            const [worldX, worldZ] = triangle[vertex];
            const sample = vertexSamples[vertex];
            positions.push(worldX, sample.terrainHeight, worldZ);
            normals.push(...sampleTerrainNormal(worldX, worldZ, sample, sampleAt));
            // UVs remain in world metres; the material contract controls tiling.
            uvs.push(worldX, worldZ);
          }
          // X/Z polygons are triangulated counter-clockwise in map space.
          // With Three.js Y-up coordinates that winding points downward, so
          // reverse the final two vertices to make FrontSide terrain visible
          // from above and keep geometric faces aligned with sampled normals.
          indices.push(baseIndex, baseIndex + 2, baseIndex + 1);
          triangleMaterialIds.push(style.materialId);
          triangleBlendMaterialIds.push(style.blendMaterialId ?? null);
          triangleBlendWeights.push(style.blendMaterialId ? style.blendWeight : 0);
          vertexBlendWeights.push(...triangleVertexBlendWeights);
          materialTriangleCounts[style.materialId] =
            (materialTriangleCounts[style.materialId] || 0) + 1;
          coveredArea += areaOf(triangle);
        }
      }
    }
  }

  return Object.freeze({
    chunkId: chunk.id,
    regionId: chunk.regionId,
    sampleSpacing,
    terrainSampleCount: terrainSampleCache.size,
    terrainSampleRequests,
    terrainSampleCacheHits: terrainSampleRequests - terrainSampleCache.size,
    vertexCount: positions.length / 3,
    triangleCount: indices.length / 3,
    positions: Object.freeze(positions),
    normals: Object.freeze(normals),
    uvs: Object.freeze(uvs),
    indices: Object.freeze(indices),
    triangleMaterialIds: Object.freeze(triangleMaterialIds),
    triangleBlendMaterialIds: Object.freeze(triangleBlendMaterialIds),
    triangleBlendWeights: Object.freeze(triangleBlendWeights),
    vertexBlendWeights: Object.freeze(vertexBlendWeights),
    materialTriangleCounts: Object.freeze(materialTriangleCounts),
    coveredArea,
    rejectedOwnershipArea,
    empty: indices.length === 0
  });
}

export const WORLD_TERRAIN_DEFAULT_SAMPLE_SPACING = DEFAULT_SAMPLE_SPACING;
