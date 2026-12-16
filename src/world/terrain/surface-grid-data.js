/**
 * Builds conservative, fixed-grid triangle data from the authoritative
 * world-surface sampler. This module is renderer-independent and does not
 * import Three.js, so its topology rules can be tested in plain Node.
 *
 * A cell is emitted only when its four corners, four edge midpoints, and
 * centre all resolve to finite heights in the same ownership domain:
 * one terrain region, or one explicitly authored road route. This rejects
 * unresolved shoulders and most cells crossing polygon/ownership edges.
 *
 * This is a conservative sampling mask, not an exact polygon clipper.
 * Reduce cellSize near boundaries or replace this with exact clipping before
 * production terrain integration. It is not connected to the live game.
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

/**
 * @param {{minX:number,maxX:number,minZ:number,maxZ:number}} bounds
 * @param {number} cellSize Maximum grid-cell width/depth in world metres.
 * @param {(x:number,z:number)=>object|null} sampleSurface Usually
 *        sampleFixedWorldSurfaceAt from fixed-world-surface-sampler.js.
 */
export function buildConservativeSurfaceGridData({
  bounds,
  cellSize,
  sampleSurface
} = {}) {
  if (!validBounds(bounds)) throw new Error("Surface grid bounds must have positive finite dimensions.");
  if (!Number.isFinite(cellSize) || cellSize <= 0) {
    throw new Error("Surface grid cellSize must be a positive finite number.");
  }
  if (typeof sampleSurface !== "function") {
    throw new Error("Surface grid requires an authoritative sampleSurface function.");
  }

  const columns = Math.ceil((bounds.maxX - bounds.minX) / cellSize);
  const rows = Math.ceil((bounds.maxZ - bounds.minZ) / cellSize);
  const cellCount = columns * rows;
  if (!Number.isSafeInteger(cellCount) || cellCount > 250000) {
    throw new Error("Surface grid exceeds the 250,000-cell safety limit.");
  }

  const positions = [];
  const indices = [];
  const emittedDomains = new Set();
  let acceptedCells = 0;
  let rejectedCells = 0;

  for (let row = 0; row < rows; row++) {
    const z0 = bounds.minZ + (bounds.maxZ - bounds.minZ) * row / rows;
    const z1 = bounds.minZ + (bounds.maxZ - bounds.minZ) * (row + 1) / rows;
    const zm = (z0 + z1) / 2;

    for (let column = 0; column < columns; column++) {
      const x0 = bounds.minX + (bounds.maxX - bounds.minX) * column / columns;
      const x1 = bounds.minX + (bounds.maxX - bounds.minX) * (column + 1) / columns;
      const xm = (x0 + x1) / 2;
      const probes = [
        [x0, z0], [xm, z0], [x1, z0],
        [x0, zm],  [xm, zm],  [x1, zm],
        [x0, z1], [xm, z1], [x1, z1]
      ].map(([x, z]) => {
        const surface = sampleSurface(x, z);
        return { x, z, surface, domain: getDomainKey(surface) };
      });

      const domain = probes[0].domain;
      if (!domain || probes.some(probe => probe.domain !== domain)) {
        rejectedCells++;
        continue;
      }

      const corners = [probes[0], probes[2], probes[8], probes[6]];
      const first = positions.length / 3;
      for (const corner of corners) {
        positions.push(corner.x, corner.surface.surfaceHeight, corner.z);
      }
      // Winding is consistent across every cell: top-facing in Three.js Y-up.
      indices.push(first, first + 3, first + 1, first + 1, first + 3, first + 2);
      acceptedCells++;
      emittedDomains.add(domain);
    }
  }

  return Object.freeze({
    positions: Object.freeze(positions),
    indices: Object.freeze(indices),
    columns,
    rows,
    acceptedCells,
    rejectedCells,
    emittedDomains: Object.freeze([...emittedDomains].sort())
  });
}
