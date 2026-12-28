import { WORLD_REGIONS, WORLD_SIZE } from "./world-layout.js";
import {
  HIGHLANDS_FOREST_TRANSITION_DESIGN,
  HIGHLANDS_SANCTUARY_TRANSITION_DESIGN
} from "./region-transitions.js";

export const WORLD_TERRAIN_CHUNK_SIZE = 256;

function pointInPolygon(x, z, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, zi] = polygon[i];
    const [xj, zj] = polygon[j];
    const crosses = ((zi > z) !== (zj > z)) &&
      (x < (xj - xi) * (z - zi) / ((zj - zi) || Number.EPSILON) + xi);
    if (crosses) inside = !inside;
  }
  return inside;
}

function pointInRect(x, z, rect) {
  return x >= rect.minX && x <= rect.maxX && z >= rect.minZ && z <= rect.maxZ;
}

function orientation(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) -
    (b[1] - a[1]) * (c[0] - a[0]);
}

function onSegment(a, b, point) {
  const epsilon = 1e-9;
  return point[0] >= Math.min(a[0], b[0]) - epsilon &&
    point[0] <= Math.max(a[0], b[0]) + epsilon &&
    point[1] >= Math.min(a[1], b[1]) - epsilon &&
    point[1] <= Math.max(a[1], b[1]) + epsilon;
}

function segmentsIntersect(a, b, c, d) {
  const o1 = orientation(a, b, c);
  const o2 = orientation(a, b, d);
  const o3 = orientation(c, d, a);
  const o4 = orientation(c, d, b);
  if (((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) &&
      ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0))) return true;
  return (Math.abs(o1) <= 1e-9 && onSegment(a, b, c)) ||
    (Math.abs(o2) <= 1e-9 && onSegment(a, b, d)) ||
    (Math.abs(o3) <= 1e-9 && onSegment(c, d, a)) ||
    (Math.abs(o4) <= 1e-9 && onSegment(c, d, b));
}

function polygonIntersectsRect(polygon, rect, bounds = getPolygonBounds(polygon)) {
  if (bounds.maxX < rect.minX || bounds.minX > rect.maxX ||
      bounds.maxZ < rect.minZ || bounds.minZ > rect.maxZ) return false;
  if (polygon.some(([x, z]) => pointInRect(x, z, rect))) return true;
  const corners = [
    [rect.minX, rect.minZ], [rect.maxX, rect.minZ],
    [rect.maxX, rect.maxZ], [rect.minX, rect.maxZ]
  ];
  if (corners.some(([x, z]) => pointInPolygon(x, z, polygon))) return true;

  const rectEdges = corners.map((corner, index) => [
    corner, corners[(index + 1) % corners.length]
  ]);
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    if (rectEdges.some(([c, d]) => segmentsIntersect(a, b, c, d))) return true;
  }
  return false;
}

function getPolygonBounds(polygon) {
  return polygon.reduce((bounds, [x, z]) => ({
    minX: Math.min(bounds.minX, x),
    maxX: Math.max(bounds.maxX, x),
    minZ: Math.min(bounds.minZ, z),
    maxZ: Math.max(bounds.maxZ, z)
  }), {
    minX: Infinity, maxX: -Infinity,
    minZ: Infinity, maxZ: -Infinity
  });
}

function pointAtTransitionProgress(transition, progress) {
  const points = transition.centerline;
  const lengths = points.slice(1).map((point, index) =>
    Math.hypot(
      point[0] - points[index][0],
      point[1] - points[index][1]
    )
  );
  const total = lengths.reduce((sum, length) => sum + length, 0);
  let remaining = Math.max(0, Math.min(1, progress)) * total;
  for (let index = 0; index < lengths.length; index++) {
    if (remaining <= lengths[index] || index === lengths.length - 1) {
      const a = points[index];
      const b = points[index + 1];
      const amount = lengths[index] === 0 ? 0 :
        Math.min(1, remaining / lengths[index]);
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const length = lengths[index] || 1;
      return {
        x: a[0] + dx * amount,
        z: a[1] + dz * amount,
        normalX: -dz / length,
        normalZ: dx / length
      };
    }
    remaining -= lengths[index];
  }
  return null;
}

function makeTransitionPolygon(start, end, startWidth, endWidth) {
  const polygon = [
    [start.x + start.normalX * startWidth, start.z + start.normalZ * startWidth],
    [end.x + end.normalX * endWidth, end.z + end.normalZ * endWidth],
    [end.x - end.normalX * endWidth, end.z - end.normalZ * endWidth],
    [start.x - start.normalX * startWidth, start.z - start.normalZ * startWidth]
  ];
  if (endWidth === 0) polygon.splice(2, 1);
  if (startWidth === 0) polygon.shift();
  return polygon;
}

function appendTransitionChunks(chunks, transition, chunkSize) {
  const ownershipSwitch = transition.ownershipSwitchProgress ?? 0.5;
  const parts = [
    {
      startProgress: 0,
      endProgress: ownershipSwitch,
      regionId: transition.fromRegionId
    },
    {
      startProgress: ownershipSwitch,
      endProgress: 1,
      regionId: transition.toRegionId
    }
  ];

  for (let partIndex = 0; partIndex < parts.length; partIndex++) {
    const part = parts[partIndex];
    const taperStart = Number.isFinite(transition.endTaperStartProgress)
      ? Math.max(0, Math.min(1, transition.endTaperStartProgress))
      : 1;
    const taperEnd = Number.isFinite(transition.endTaperEndProgress)
      ? Math.max(taperStart, Math.min(1, transition.endTaperEndProgress))
      : 1;
    const endHalfWidth = Number.isFinite(transition.endHalfWidth)
      ? Math.max(0, transition.endHalfWidth)
      : transition.halfWidth;
    const widthAt = progress => {
      const amount = taperStart >= 1 || progress <= taperStart ? 0 :
        taperEnd <= taperStart ? 1 : Math.max(0, Math.min(1,
          (progress - taperStart) / (taperEnd - taperStart)
        ));
      return transition.halfWidth +
        (endHalfWidth - transition.halfWidth) * amount;
    };
    const polygon = makeTransitionPolygon(
      pointAtTransitionProgress(transition, part.startProgress),
      pointAtTransitionProgress(transition, part.endProgress),
      widthAt(part.startProgress),
      widthAt(part.endProgress)
    );
    const bounds = getPolygonBounds(polygon);
    const minColumn = Math.max(0,
      Math.floor((bounds.minX - WORLD_SIZE.minX) / chunkSize));
    const maxColumn = Math.min(
      Math.ceil(WORLD_SIZE.width / chunkSize) - 1,
      Math.floor((bounds.maxX - WORLD_SIZE.minX) / chunkSize)
    );
    const minRow = Math.max(0,
      Math.floor((bounds.minZ - WORLD_SIZE.minZ) / chunkSize));
    const maxRow = Math.min(
      Math.ceil(WORLD_SIZE.depth / chunkSize) - 1,
      Math.floor((bounds.maxZ - WORLD_SIZE.minZ) / chunkSize)
    );

    for (let row = minRow; row <= maxRow; row++) {
      for (let column = minColumn; column <= maxColumn; column++) {
        const minX = WORLD_SIZE.minX + column * chunkSize;
        const minZ = WORLD_SIZE.minZ + row * chunkSize;
        const rect = {
          minX,
          maxX: Math.min(minX + chunkSize, WORLD_SIZE.maxX),
          minZ,
          maxZ: Math.min(minZ + chunkSize, WORLD_SIZE.maxZ)
        };
        if (!polygonIntersectsRect(polygon, rect, bounds)) continue;
        chunks.push(Object.freeze({
          id: "transition:" + (transition.id ?? "highlands-forest-river") +
            ":" + partIndex + ":" + part.regionId + ":" + column + ":" + row,
          regionId: part.regionId,
          column,
          row,
          bounds: Object.freeze(rect),
          center: Object.freeze({
            x: (rect.minX + rect.maxX) / 2,
            z: (rect.minZ + rect.maxZ) / 2
          }),
          clipPolygon: polygon,
          transitionOnly: true,
          transitionCorridorId: transition.id ?? "highlands-forest-river"
        }));
      }
    }
  }
}

/**
 * Builds the deterministic chunk partition used by the live player-centered
 * terrain streamer. Each surface region is clipped independently so region
 * ownership stays explicit at biome boundaries.
 */
export function buildWorldTerrainChunkPlan({ chunkSize = WORLD_TERRAIN_CHUNK_SIZE } = {}) {
  if (!Number.isFinite(chunkSize) || chunkSize < 64 || chunkSize > 512) {
    throw new Error("World terrain chunkSize must be between 64m and 512m.");
  }

  const chunks = [];
  const surfaceRegions = WORLD_REGIONS.filter(region => !region.underground);

  for (const region of surfaceRegions) {
    const polygon = region.outline;
    const bounds = getPolygonBounds(polygon);
    const minColumn = Math.floor((bounds.minX - WORLD_SIZE.minX) / chunkSize);
    const maxColumn = Math.floor((bounds.maxX - WORLD_SIZE.minX) / chunkSize);
    const minRow = Math.floor((bounds.minZ - WORLD_SIZE.minZ) / chunkSize);
    const maxRow = Math.floor((bounds.maxZ - WORLD_SIZE.minZ) / chunkSize);

    for (let row = minRow; row <= maxRow; row++) {
      for (let column = minColumn; column <= maxColumn; column++) {
        const minX = WORLD_SIZE.minX + column * chunkSize;
        const minZ = WORLD_SIZE.minZ + row * chunkSize;
        const rect = {
          minX,
          maxX: Math.min(minX + chunkSize, WORLD_SIZE.maxX),
          minZ,
          maxZ: Math.min(minZ + chunkSize, WORLD_SIZE.maxZ)
        };
        if (!polygonIntersectsRect(polygon, rect, bounds)) continue;
        chunks.push(Object.freeze({
          id: region.id + ":" + column + ":" + row,
          regionId: region.id,
          column,
          row,
          bounds: Object.freeze(rect),
          center: Object.freeze({
            x: (rect.minX + rect.maxX) / 2,
            z: (rect.minZ + rect.maxZ) / 2
          }),
          clipPolygon: polygon
        }));
      }
    }
  }

  appendTransitionChunks(
    chunks,
    HIGHLANDS_FOREST_TRANSITION_DESIGN,
    chunkSize
  );

  appendTransitionChunks(
    chunks,
    HIGHLANDS_SANCTUARY_TRANSITION_DESIGN,
    chunkSize
  );

  // Add a continuous, lower-priority fill layer over every cell of the 4 km
  // world. The mesh sampler emits geometry only where no authored biome or
  // transition owns the point, so these chunks close genuine holes without
  // overlapping or replacing the four designed biome surfaces.
  const fillColumns = Math.ceil(WORLD_SIZE.width / chunkSize);
  const fillRows = Math.ceil(WORLD_SIZE.depth / chunkSize);
  for (let row = 0; row < fillRows; row++) {
    for (let column = 0; column < fillColumns; column++) {
      const minX = WORLD_SIZE.minX + column * chunkSize;
      const minZ = WORLD_SIZE.minZ + row * chunkSize;
      const rect = {
        minX,
        maxX: Math.min(minX + chunkSize, WORLD_SIZE.maxX),
        minZ,
        maxZ: Math.min(minZ + chunkSize, WORLD_SIZE.maxZ)
      };
      chunks.push(Object.freeze({
        id: "world-fill:" + column + ":" + row,
        regionId: "world-fill",
        column,
        row,
        bounds: Object.freeze(rect),
        center: Object.freeze({
          x: (rect.minX + rect.maxX) / 2,
          z: (rect.minZ + rect.maxZ) / 2
        }),
        clipPolygon: Object.freeze([
          [rect.minX, rect.minZ],
          [rect.maxX, rect.minZ],
          [rect.maxX, rect.maxZ],
          [rect.minX, rect.maxZ]
        ]),
        worldFill: true
      }));
    }
  }

  chunks.sort((a, b) =>
    a.regionId.localeCompare(b.regionId) || a.row - b.row ||
    a.column - b.column || a.id.localeCompare(b.id)
  );

  const countsByRegion = Object.fromEntries(surfaceRegions.map(region => [
    region.id, chunks.filter(chunk => chunk.regionId === region.id).length
  ]));

  return Object.freeze({
    worldBounds: WORLD_SIZE,
    chunkSize,
    regionCount: surfaceRegions.length,
    chunkCount: chunks.length,
    countsByRegion: Object.freeze(countsByRegion),
    chunks: Object.freeze(chunks)
  });
}
