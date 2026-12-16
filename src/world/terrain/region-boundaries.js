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

function getSurfaceRegions(regions) {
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

  let inside = false;

  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const a = outline[j];
    const b = outline[i];
    if (!Array.isArray(a) || !Array.isArray(b) ||
        !Number.isFinite(a[0]) || !Number.isFinite(a[1]) ||
        !Number.isFinite(b[0]) || !Number.isFinite(b[1])) {
      return false;
    }

    if (pointOnSegment(x, z, a[0], a[1], b[0], b[1], epsilon)) {
      return true;
    }

    const crosses = (b[1] > z) !== (a[1] > z);
    if (crosses) {
      const crossingX = (a[0] - b[0]) * (z - b[1]) /
        (a[1] - b[1]) + b[0];
      if (x < crossingX) inside = !inside;
    }
  }

  return inside;
}

/**
 * Returns the closest distance in metres from a point to any polygon edge.
 * Returns null for invalid coordinates or outlines.
 */
export function distanceToRegionBoundary(x, z, outline) {
  if (!Number.isFinite(x) || !Number.isFinite(z) ||
      !Array.isArray(outline) || outline.length < 3) {
    return null;
  }

  let minimum = Infinity;
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];
    if (!Array.isArray(a) || !Array.isArray(b) ||
        !Number.isFinite(a[0]) || !Number.isFinite(a[1]) ||
        !Number.isFinite(b[0]) || !Number.isFinite(b[1])) {
      return null;
    }

    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const lengthSquared = dx * dx + dz * dz;
    const projection = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1,
      ((x - a[0]) * dx + (z - a[1]) * dz) / lengthSquared
    ));
    const closestX = a[0] + projection * dx;
    const closestZ = a[1] + projection * dz;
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
