/**
 * Builds renderer-independent triangle data from the authoritative world
 * surface sampler. Mixed ownership cells are adaptively subdivided near
 * boundaries instead of being discarded immediately.
 *
 * This is still a conservative sampling mask, not exact polygon clipping.
 * It remains disconnected from the live game until boundary topology is
 * visually reviewed.
 */

function getDomainKey(surface) {
  if (!surface || !Number.isFinite(surface.surfaceHeight)) return null;
  if (surface.surfaceType === "terrain" && typeof surface.regionId === "string") {
    return `terrain:${surface.regionId}`;
  }
  if ((surface.surfaceType === "road" || surface.surfaceType === "shoulder") &&
      typeof surface.routeId === "string") {
    return `route:${surface.routeId}`;
  }
  return null;
}

function validBounds(bounds) {
  return bounds && Number.isFinite(bounds.minX) &&
    Number.isFinite(bounds.maxX) && Number.isFinite(bounds.minZ) &&
    Number.isFinite(bounds.maxZ) && bounds.maxX > bounds.minX &&
    bounds.maxZ > bounds.minZ;
}

export function buildConservativeSurfaceGridData({
  bounds,
  cellSize,
  sampleSurface,
  sampleStyle = null,
  maxSubdivisionDepth = 1
} = {}) {
  if (!validBounds(bounds)) throw new Error("Surface grid bounds must have positive finite dimensions.");
  if (!Number.isFinite(cellSize) || cellSize <= 0) {
    throw new Error("Surface grid cellSize must be a positive finite number.");
  }
  if (!Number.isInteger(maxSubdivisionDepth) || maxSubdivisionDepth < 0 || maxSubdivisionDepth > 2) {
    throw new Error("Surface grid maxSubdivisionDepth must be an integer from 0 to 2.");
  }
  if (typeof sampleSurface !== "function") {
    throw new Error("Surface grid requires an authoritative sampleSurface function.");
  }
  if (sampleStyle !== null && typeof sampleStyle !== "function") {
    throw new Error("Surface grid sampleStyle must be a function when supplied.");
  }

  const columns = Math.ceil((bounds.maxX - bounds.minX) / cellSize);
  const rows = Math.ceil((bounds.maxZ - bounds.minZ) / cellSize);
  const cellCount = columns * rows;
  if (!Number.isSafeInteger(cellCount) || cellCount > 40000) {
    throw new Error("Surface grid exceeds the 40,000-cell safety limit.");
  }

  const positions = [];
  const indices = [];
  const colors = sampleStyle ? [] : null;
  const colorSampleCounts = sampleStyle ? [] : null;
  const vertexIndices = new Map();
  const vertexDomains = [];
  const emittedDomains = new Set();
  let acceptedCells = 0;
  let rejectedCells = 0;
  let subdividedCells = 0;
  let visitedCells = 0;
  const visitBudget = 80000;

  function visitCell(x0, x1, z0, z1, depth) {
    visitedCells++;
    if (visitedCells > visitBudget) {
      throw new Error("Adaptive surface grid exceeds the 80,000-cell work budget.");
    }
    const xm = (x0 + x1) / 2;
    const zm = (z0 + z1) / 2;
    const probes = [
      [x0, z0], [xm, z0], [x1, z0],
      [x0, zm],  [xm, zm],  [x1, zm],
      [x0, z1], [xm, z1], [x1, z1]
    ].map(([x, z]) => {
      const surface = sampleSurface(x, z);
      return { x, z, surface, domain: getDomainKey(surface) };
    });

    const domain = probes[0].domain;
    const homogeneous = domain && probes.every(probe => probe.domain === domain);
    if (!homogeneous && depth < maxSubdivisionDepth) {
      subdividedCells++;
      visitCell(x0, xm, z0, zm, depth + 1);
      visitCell(xm, x1, z0, zm, depth + 1);
      visitCell(x0, xm, zm, z1, depth + 1);
      visitCell(xm, x1, zm, z1, depth + 1);
      return;
    }

    if (!homogeneous) {
      rejectedCells++;
      return;
    }

    const corners = [probes[0], probes[2], probes[8], probes[6]];
    const [northWest, northEast, southEast, southWest] = corners;
    const width = x1 - x0;
    const cellDepthMeters = z1 - z0;
    const gradientX = (
      northEast.surface.surfaceHeight - northWest.surface.surfaceHeight +
      southEast.surface.surfaceHeight - southWest.surface.surfaceHeight
    ) / (2 * width);
    const gradientZ = (
      southWest.surface.surfaceHeight - northWest.surface.surfaceHeight +
      southEast.surface.surfaceHeight - northEast.surface.surfaceHeight
    ) / (2 * cellDepthMeters);
    const slope = Math.hypot(gradientX, gradientZ);
    const cellVertexIndices = [];
    for (const corner of corners) {
      const vertexKey = domain + "|" +
        corner.x.toPrecision(12) + "|" + corner.z.toPrecision(12);
      let vertexIndex = vertexIndices.get(vertexKey);
      if (vertexIndex === undefined) {
        vertexIndex = positions.length / 3;
        vertexIndices.set(vertexKey, vertexIndex);
        vertexDomains.push(domain);
        positions.push(corner.x, corner.surface.surfaceHeight, corner.z);
        if (colors) {
          colors.push(0, 0, 0);
          colorSampleCounts.push(0);
        }
      } else {
        const existingHeight = positions[vertexIndex * 3 + 1];
        if (Math.abs(existingHeight - corner.surface.surfaceHeight) > 1e-5) {
          throw new Error("Shared terrain vertex received inconsistent surface heights.");
        }
      }

      if (colors) {
        const style = sampleStyle({
          surface: corner.surface,
          slope,
          worldX: corner.x,
          worldZ: corner.z
        });
        const color = style?.color;
        if (!Array.isArray(color) || color.length !== 3 ||
            !color.every(channel => Number.isFinite(channel) && channel >= 0 && channel <= 1)) {
          throw new Error("Surface grid style must provide a valid linear RGB color.");
        }
        const colorOffset = vertexIndex * 3;
        colors[colorOffset] += color[0];
        colors[colorOffset + 1] += color[1];
        colors[colorOffset + 2] += color[2];
        colorSampleCounts[vertexIndex]++;
      }
      cellVertexIndices.push(vertexIndex);
    }
    const [northWestIndex, northEastIndex, southEastIndex, southWestIndex] = cellVertexIndices;
    // Consistent top-facing winding for a Y-up renderer.
    indices.push(
      northWestIndex, southWestIndex, northEastIndex,
      northEastIndex, southWestIndex, southEastIndex
    );
    acceptedCells++;
    emittedDomains.add(domain);
  }

  for (let row = 0; row < rows; row++) {
    const z0 = bounds.minZ + (bounds.maxZ - bounds.minZ) * row / rows;
    const z1 = bounds.minZ + (bounds.maxZ - bounds.minZ) * (row + 1) / rows;
    for (let column = 0; column < columns; column++) {
      const x0 = bounds.minX + (bounds.maxX - bounds.minX) * column / columns;
      const x1 = bounds.minX + (bounds.maxX - bounds.minX) * (column + 1) / columns;
      visitCell(x0, x1, z0, z1, 0);
    }
  }

  // Area-weighted vertex normals are accumulated from the final indexed
  // triangles, so adjacent cells in one surface domain shade continuously.
  const normals = Array.from({ length: positions.length }, () => 0);
  for (let triangle = 0; triangle < indices.length; triangle += 3) {
    const ia = indices[triangle] * 3;
    const ib = indices[triangle + 1] * 3;
    const ic = indices[triangle + 2] * 3;
    const abx = positions[ib] - positions[ia];
    const aby = positions[ib + 1] - positions[ia + 1];
    const abz = positions[ib + 2] - positions[ia + 2];
    const acx = positions[ic] - positions[ia];
    const acy = positions[ic + 1] - positions[ia + 1];
    const acz = positions[ic + 2] - positions[ia + 2];
    const nx = aby * acz - abz * acy;
    const ny = abz * acx - abx * acz;
    const nz = abx * acy - aby * acx;
    for (const vertexIndex of [ia, ib, ic]) {
      normals[vertexIndex] += nx;
      normals[vertexIndex + 1] += ny;
      normals[vertexIndex + 2] += nz;
    }
  }
  for (let vertex = 0; vertex < positions.length; vertex += 3) {
    const length = Math.hypot(normals[vertex], normals[vertex + 1], normals[vertex + 2]);
    if (length > 1e-12) {
      normals[vertex] /= length;
      normals[vertex + 1] /= length;
      normals[vertex + 2] /= length;
    } else {
      normals[vertex] = 0;
      normals[vertex + 1] = 1;
      normals[vertex + 2] = 0;
    }
  }

  // Count mesh boundary edges (edges referenced by exactly one triangle).
  // These diagnostics expose open borders for later seam stitching without
  // fabricating terrain across unassigned region boundaries.
  const edgeUseCounts = new Map();
  for (let triangle = 0; triangle < indices.length; triangle += 3) {
    const tri = [indices[triangle], indices[triangle + 1], indices[triangle + 2]];
    for (let edge = 0; edge < 3; edge++) {
      const a = tri[edge];
      const b = tri[(edge + 1) % 3];
      const key = a < b ? a + ":" + b : b + ":" + a;
      edgeUseCounts.set(key, (edgeUseCounts.get(key) || 0) + 1);
    }
  }
  let boundaryEdgeCount = 0;
  const boundaryEdgesByDomain = {};
  for (const [edgeKey, useCount] of edgeUseCounts) {
    if (useCount === 1) {
      boundaryEdgeCount++;
      const [a] = edgeKey.split(":").map(Number);
      const domain = vertexDomains[a];
      boundaryEdgesByDomain[domain] = (boundaryEdgesByDomain[domain] || 0) + 1;
    }
  }

  if (colors) {
    for (let vertex = 0; vertex < colorSampleCounts.length; vertex++) {
      const count = colorSampleCounts[vertex];
      const offset = vertex * 3;
      colors[offset] /= count;
      colors[offset + 1] /= count;
      colors[offset + 2] /= count;
    }
  }

  return Object.freeze({
    positions: Object.freeze(positions),
    indices: Object.freeze(indices),
    normals: Object.freeze(normals),
    colors: colors ? Object.freeze(colors) : null,
    columns,
    rows,
    acceptedCells,
    rejectedCells,
    subdividedCells,
    visitedCells,
    boundaryEdgeCount,
    boundaryEdgesByDomain: Object.freeze(Object.fromEntries(Object.entries(boundaryEdgesByDomain).sort(([a], [b]) => a.localeCompare(b)))),
    emittedDomains: Object.freeze([...emittedDomains].sort())
  });
}
