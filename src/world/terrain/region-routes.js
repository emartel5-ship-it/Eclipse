/**
 * Fixed, authored overland route from Ranger's Clearing to the Old Village.
 *
 * This is route design data only. It does not create a road mesh, deform
 * terrain, or change player movement/collision. Heights are sampled from the
 * current coarse heightmaps except for the two explicit gap-bridge controls.
 */

const routePoints = [
  { id: "ranger-clearing", x: -1120, z: 520, height: 29.21, source: "ancient-forest-heightmap" },
  { id: "forest-west-bend", x: -850, z: 470, height: 31.51, source: "ancient-forest-heightmap" },
  { id: "forest-river-approach", x: -600, z: 420, height: 31.64, source: "ancient-forest-heightmap" },
  { id: "forest-east-approach", x: -350, z: 350, height: 20.00, source: "ancient-forest-heightmap" },
  { id: "forest-boundary", x: -103.4, z: 259.5, height: 24.80, source: "ancient-forest-heightmap" },
  { id: "gap-center", x: 23.3, z: 304.75, height: 23.50, source: "authored-transition-control" },
  { id: "kingdom-boundary", x: 150, z: 350, height: 22.20, source: "forgotten-kingdom-heightmap" },
  { id: "kingdom-west-road", x: 350, z: 455, height: 27.68, source: "forgotten-kingdom-heightmap" },
  { id: "village-south-approach", x: 530, z: 610, height: 39.23, source: "forgotten-kingdom-heightmap" },
  { id: "village-switchback-lower", x: 560, z: 700, height: 46.02, source: "forgotten-kingdom-heightmap" },
  { id: "village-switchback-upper", x: 650, z: 690, height: 52.46, source: "forgotten-kingdom-heightmap" },
  { id: "village-north-approach", x: 620, z: 800, height: 55.20, source: "forgotten-kingdom-heightmap" },
  { id: "old-village", x: 720, z: 780, height: 63.35, source: "forgotten-kingdom-heightmap" }
].map(point => Object.freeze(point));

export const FOREST_KINGDOM_ROUTE = Object.freeze({
  id: "forest-to-old-village",
  name: "Ranger's Clearing to the Old Village",
  style: "overgrown woodland road becoming an old stone approach",
  roadWidth: 12,
  shoulderWidth: 24,
  points: Object.freeze(routePoints)
});

/** Returns the total authored route length in world metres. */
export function getAuthoredRouteLength(route = FOREST_KINGDOM_ROUTE) {
  if (!route || !Array.isArray(route.points) || route.points.length < 2) {
    return 0;
  }

  let length = 0;
  for (let i = 0; i < route.points.length - 1; i++) {
    const a = route.points[i];
    const b = route.points[i + 1];
    if (![a?.x, a?.z, b?.x, b?.z].every(Number.isFinite)) return 0;
    length += Math.hypot(b.x - a.x, b.z - a.z);
  }
  return length;
}

/**
 * Samples the authored centerline by distance from its start.
 * Height is linearly interpolated between fixed control points. This is a
 * planning/query helper, not the final terrain surface sampler.
 */
export function sampleAuthoredRouteAtDistance(
  distance,
  route = FOREST_KINGDOM_ROUTE
) {
  if (!Number.isFinite(distance) || !route ||
      !Array.isArray(route.points) || route.points.length < 2) {
    return null;
  }

  const points = route.points;
  let remaining = Math.max(0, distance);

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const segmentLength = Math.hypot(b.x - a.x, b.z - a.z);
    if (!Number.isFinite(segmentLength) ||
        !Number.isFinite(a.height) || !Number.isFinite(b.height)) {
      return null;
    }

    if (remaining <= segmentLength || i === points.length - 2) {
      const t = segmentLength === 0
        ? 0
        : Math.max(0, Math.min(1, remaining / segmentLength));
      return {
        routeId: route.id,
        segmentIndex: i,
        progress: t,
        x: a.x + (b.x - a.x) * t,
        z: a.z + (b.z - a.z) * t,
        height: a.height + (b.height - a.height) * t
      };
    }

    remaining -= segmentLength;
  }

  return null;
}
