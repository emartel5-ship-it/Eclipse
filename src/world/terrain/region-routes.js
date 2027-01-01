import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";

/**
 * Fixed, authored overland route from Ranger's Clearing to the Old Village.
 * Terrain controls always derive their elevation from the current fixed-world
 * sampler. Only the unassigned polygon gap uses an interpolated connector
 * height, preventing the road profile from drifting away from later terrain
 * revisions.
 */
const routePointDefinitions = [
  { id: "ranger-clearing", x: -1120, z: 520 },
  { id: "forest-west-bend", x: -850, z: 470 },
  { id: "forest-river-approach", x: -600, z: 420 },
  { id: "forest-bank-01", x: -580, z: 420 },
  { id: "forest-bank-02", x: -560, z: 420 },
  { id: "forest-bank-03", x: -540, z: 420 },
  { id: "forest-bank-04", x: -520, z: 420 },
  { id: "forest-bank-05", x: -500, z: 420 },
  { id: "forest-bank-06", x: -480, z: 420 },
  { id: "forest-bank-07", x: -460, z: 420 },
  { id: "forest-bank-08", x: -440, z: 420 },
  { id: "forest-bank-09", x: -420, z: 420 },
  { id: "forest-bank-10", x: -400, z: 420 },
  { id: "forest-bank-11", x: -380, z: 420 },
  { id: "forest-bank-12", x: -360, z: 420 },
  { id: "forest-bank-13", x: -340, z: 420 },
  { id: "forest-bank-14", x: -320, z: 400 },
  { id: "forest-bank-15", x: -300, z: 380 },
  { id: "forest-bank-16", x: -280, z: 360 },
  { id: "forest-bank-17", x: -260, z: 340 },
  { id: "forest-bank-18", x: -240, z: 340 },
  { id: "forest-bank-19", x: -220, z: 340 },
  { id: "forest-bank-20", x: -200, z: 340 },
  { id: "forest-bank-21", x: -180, z: 320 },
  { id: "forest-bank-22", x: -160, z: 300 },
  { id: "forest-bank-23", x: -140, z: 280 },
  { id: "forest-bank-24", x: -120, z: 260 },
  { id: "forest-boundary", x: -103.4, z: 259.5, structure: "river-bridge-abutment" },
  { id: "gap-center", x: 23.3, z: 304.75, transition: true, structure: "river-bridge-deck" },
  { id: "kingdom-boundary", x: 150, z: 350, structure: "river-bridge-abutment" },
  { id: "kingdom-west-road", x: 350, z: 455 },
  { id: "village-south-approach", x: 530, z: 610 },
  { id: "village-switchback-lower", x: 560, z: 700 },
  { id: "village-switchback-upper", x: 650, z: 690 },
  { id: "village-north-approach", x: 620, z: 800 },
  { id: "old-village", x: 720, z: 780 }
];

const sampledRoutePoints = routePointDefinitions.map(point => {
  if (point.transition) return null;
  const sample = sampleFixedTerrainAt(point.x, point.z);
  if (!sample || !Number.isFinite(sample.terrainHeight)) {
    throw new Error("Forest–Kingdom route control is outside authored terrain: " + point.id);
  }
  return {
    ...point,
    height: sample.terrainHeight,
    source: sample.heightSource
  };
});

const gapIndex = routePointDefinitions.findIndex(point => point.transition);
if (gapIndex <= 0 || gapIndex >= routePointDefinitions.length - 1 ||
    sampledRoutePoints[gapIndex] !== null) {
  throw new Error("Forest–Kingdom route requires an interior transition control.");
}
const gapBefore = sampledRoutePoints[gapIndex - 1];
const gapAfter = sampledRoutePoints[gapIndex + 1];
const gapA = routePointDefinitions[gapIndex - 1];
const gapB = routePointDefinitions[gapIndex];
const gapC = routePointDefinitions[gapIndex + 1];
const gapSegmentLength = Math.hypot(gapC.x - gapA.x, gapC.z - gapA.z);
const gapProgress = gapSegmentLength === 0 ? 0 :
  Math.hypot(gapB.x - gapA.x, gapB.z - gapA.z) / gapSegmentLength;
sampledRoutePoints[gapIndex] = {
  ...gapB,
  height: gapBefore.height + (gapAfter.height - gapBefore.height) * gapProgress,
  source: "interpolated-terrain-transition"
};

const routePoints = sampledRoutePoints.map(point => Object.freeze(point));

export const FOREST_KINGDOM_ROUTE = Object.freeze({
  id: "forest-to-old-village",
  name: "Ranger's Clearing to the Old Village",
  style: "overgrown woodland road becoming an old stone approach",
  roadWidth: 12,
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
  if (remaining === 0) {
    return { routeId: route.id, segmentIndex: 0, progress: 0,
      x: points[0].x, z: points[0].z, height: points[0].height };
  }

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const segmentLength = Math.hypot(b.x - a.x, b.z - a.z);
    if (!Number.isFinite(segmentLength) ||
        !Number.isFinite(a.height) || !Number.isFinite(b.height)) {
      return null;
    }

    if (i === points.length - 2 && remaining >= segmentLength - 1e-8) {
      return { routeId: route.id, segmentIndex: i, progress: 1,
        x: b.x, z: b.z, height: b.height };
    }

    if (remaining <= segmentLength) {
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


/**
 * Finds the closest point on the fixed route and classifies only the narrow
 * drivable road ribbon. The surrounding landscape remains untouched terrain.
 *
 * Returns null for invalid coordinates or malformed route data. This is
 * shared design/query data only; it does not deform terrain or create meshes.
 */
export function getAuthoredRouteCorridorAt(
  x,
  z,
  route = FOREST_KINGDOM_ROUTE
) {
  if (!Number.isFinite(x) || !Number.isFinite(z) || !route ||
      !Array.isArray(route.points) || route.points.length < 2 ||
      !Number.isFinite(route.roadWidth) || route.roadWidth <= 0) {
    return null;
  }

  let best = null;
  let distanceBefore = 0;
  for (let i = 0; i < route.points.length - 1; i++) {
    const a = route.points[i];
    const b = route.points[i + 1];
    if (![a?.x, a?.z, a?.height, b?.x, b?.z, b?.height].every(Number.isFinite)) {
      return null;
    }

    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lengthSquared = dx * dx + dz * dz;
    const segmentLength = Math.sqrt(lengthSquared);
    const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1,
      ((x - a.x) * dx + (z - a.z) * dz) / lengthSquared
    ));
    const closestX = a.x + dx * t;
    const closestZ = a.z + dz * t;
    const offsetX = x - closestX;
    const offsetZ = z - closestZ;
    const distance = Math.hypot(offsetX, offsetZ);

    // Signed lateral offset: positive is to the segment's left in X/Z space.
    const lateralOffset = segmentLength === 0
      ? 0
      : (dx * offsetZ - dz * offsetX) / segmentLength;

    if (!best || distance < best.distance) {
      best = {
        segmentIndex: i,
        progress: t,
        x: closestX,
        z: closestZ,
        height: a.height + (b.height - a.height) * t,
        distance,
        lateralOffset,
        alongDistance: distanceBefore + segmentLength * t
      };
    }
    distanceBefore += segmentLength;
  }

  if (!best) return null;

  const roadHalfWidth = route.roadWidth / 2;
  const gradingRadius = roadHalfWidth;
  const zone = best.distance <= roadHalfWidth + 1e-6 ? "road" : "outside";

  return {
    routeId: route.id ?? null,
    segmentIndex: best.segmentIndex,
    progress: best.progress,
    alongDistance: best.alongDistance,
    centerlineX: best.x,
    centerlineZ: best.z,
    centerlineHeight: best.height,
    distanceToCenterline: best.distance,
    lateralOffset: best.lateralOffset,
    zone,
    roadHalfWidth,
    gradingRadius,
    roadWeight: zone === "road" ? 1 : 0
  };
}
