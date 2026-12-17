import { WORLD_REGIONS } from "./world-layout.js";
import { getForestSanctuaryTransitionAt } from "./region-transitions.js";

/**
 * Surface ownership rules for the fixed world.
 *
 * The polygon outlines are authored design data. Some outlines overlap;
 * the Forest / Sanctuary overlap has an explicit authored resolution: the
 * route corridor blends from Forest to Sanctuary, and the remaining overlap
 * belongs to the Sanctuary. Other overlaps retain source-array priority.
 *
 * Underground regions are excluded from surface ownership.
 */

// Authored world outlines are stable design data. Prepare their bounds and
// edge vectors once so terrain sampling can reject distant polygons cheaply.
const preparedAuthoredOutlines = new WeakMap();
const authoredOutlineSet = new WeakSet(
  WORLD_REGIONS.filter(region => Array.isArray(region.outline))
    .map(region => region.outline)
);
const authoredSurfaceRegions = Object.freeze(WORLD_REGIONS.filter(region =>
  !region.underground && Array.isArray(region.outline) &&
  region.outline.length >= 3
));

function prepareOutline(outline) {
  let prepared = preparedAuthoredOutlines.get(outline);
  if (prepared) return prepared;

  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  const segments = [];

  for (let i = 0; i < outline.length; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];
    if (!Array.isArray(a) || !Array.isArray(b) ||
        !Number.isFinite(a[0]) || !Number.isFinite(a[1]) ||
        !Number.isFinite(b[0]) || !Number.isFinite(b[1])) {
      return null;
    }
    minX = Math.min(minX, a[0]);
    minZ = Math.min(minZ, a[1]);
    maxX = Math.max(maxX, a[0]);
    maxZ = Math.max(maxZ, a[1]);
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    segments.push(Object.freeze({
      ax: a[0], az: a[1], bx: b[0], bz: b[1],
      dx, dz, lengthSquared: dx * dx + dz * dz
    }));
  }

  prepared = Object.freeze({ minX, minZ, maxX, maxZ, segments });
  if (authoredOutlineSet.has(outline)) {
    preparedAuthoredOutlines.set(outline, prepared);
  }
  return prepared;
}

function getSurfaceRegions(regions) {
  if (regions === WORLD_REGIONS) return authoredSurfaceRegions;
  return regions.filter(region =>
    !region.underground &&
    Array.isArray(region.outline) &&
    region.outline.length >= 3
  );
}

function pointOnSegment(x, z, ax, az, bx, bz, epsilon) {
  const dx = bx - ax;
  const dz = bz - az;
  const lengthSquared = dx * dx + dz * dz;

  if (lengthSquared === 0) {
    return Math.hypot(x - ax, z - az) <= epsilon;
  }

  const projection = Math.max(0, Math.min(1,
    ((x - ax) * dx + (z - az) * dz) / lengthSquared
  ));
  const closestX = ax + projection * dx;
  const closestZ = az + projection * dz;
  return Math.hypot(x - closestX, z - closestZ) <= epsilon;
}

/**
 * Tests a world-space X/Z point against a polygon outline.
 * Polygon vertices are [x, z] pairs. Edges count as inside.
 */
export function isPointInRegionPolygon(x, z, outline, {
  epsilon = 1e-6
} = {}) {
  if (!Number.isFinite(x) || !Number.isFinite(z) ||
      !Array.isArray(outline) || outline.length < 3) {
    return false;
  }

  const prepared = prepareOutline(outline);
  if (!prepared || x < prepared.minX - epsilon ||
      x > prepared.maxX + epsilon ||
      z < prepared.minZ - epsilon ||
      z > prepared.maxZ + epsilon) {
    return false;
  }

  let inside = false;
  for (const segment of prepared.segments) {
    if (pointOnSegment(x, z, segment.ax, segment.az,
      segment.bx, segment.bz, epsilon)) {
      return true;
    }

    const crosses = (segment.bz > z) !== (segment.az > z);
    if (crosses) {
      const crossingX = (segment.ax - segment.bx) *
        (z - segment.bz) / (segment.az - segment.bz) + segment.bx;
      if (x < crossingX) inside = !inside;
    }
  }

  return inside;
}
export function distanceToRegionBoundary(x, z, outline) {
  if (!Number.isFinite(x) || !Number.isFinite(z) ||
      !Array.isArray(outline) || outline.length < 3) {
    return null;
  }

  const prepared = prepareOutline(outline);
  if (!prepared) return null;

  let minimum = Infinity;
  for (const segment of prepared.segments) {
    const projection = segment.lengthSquared === 0 ? 0 : Math.max(0, Math.min(1,
      ((x - segment.ax) * segment.dx + (z - segment.az) * segment.dz) /
        segment.lengthSquared
    ));
    const closestX = segment.ax + projection * segment.dx;
    const closestZ = segment.az + projection * segment.dz;
    minimum = Math.min(minimum, Math.hypot(x - closestX, z - closestZ));
  }

  return minimum;
}



/**
 * Returns the first owning surface region, or null outside all surface
 * polygons. Array order in WORLD_REGIONS is the explicit overlap priority.
 */
function resolveSurfaceOwner(matches, x, z) {
  const forest = matches.find(region => region.id === "ancient-forest");
  const sanctuary = matches.find(region => region.id === "eclipse-sanctuary");

  if (forest && sanctuary) {
    const transition = getForestSanctuaryTransitionAt(x, z);
    if (!transition) return sanctuary;
    return transition.toWeight >= 0.5 ? sanctuary : forest;
  }

  return matches[0] ?? null;
}

/**
 * Returns the owning surface region, or null outside all surface polygons.
 * The Forest / Sanctuary overlap follows its authored route transition.
 */
export function findSurfaceRegionAt(x, z, regions = WORLD_REGIONS) {
  if (!Number.isFinite(x) || !Number.isFinite(z) || !Array.isArray(regions)) {
    return null;
  }

  const matches = getSurfaceRegions(regions).filter(region =>
    isPointInRegionPolygon(x, z, region.outline)
  );
  return resolveSurfaceOwner(matches, x, z);
}

/**
 * Describes all matching surface polygons and the single deterministic owner.
 * Useful for auditing overlaps without losing the authoritative owner.
 */
export function getRegionMaskAt(x, z, regions = WORLD_REGIONS) {
  if (!Number.isFinite(x) || !Number.isFinite(z) || !Array.isArray(regions)) {
    return {
      regionId: null,
      matchingRegionIds: [],
      overlap: false
    };
  }

  const matches = getSurfaceRegions(regions).filter(region =>
    isPointInRegionPolygon(x, z, region.outline)
  );

  return {
    regionId: resolveSurfaceOwner(matches, x, z)?.id ?? null,
    matchingRegionIds: matches.map(region => region.id),
    overlap: matches.length > 1
  };
}
