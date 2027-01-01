import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";

/**
 * Hand-authored Northwatch climb surveyed against the authoritative terrain.
 * The route follows the measured contour candidate around the western shoulder
 * and onto the southern summit shelf. Intermediate controls keep the trail
 * below the 65% grade ceiling without cutting across steep shortcut lines.
 */
const waypoints = [
  [520, -780], [500, -780], [480, -780], [460, -780], [440, -780],
  [420, -800], [400, -820], [400, -840], [420, -860], [400, -860],
  [420, -880], [400, -880], [420, -900], [400, -920], [420, -940],
  [440, -960], [460, -980], [480, -1000], [500, -1020], [520, -1040],
  [540, -1060], [560, -1080], [580, -1100], [600, -1120], [620, -1140],
  [640, -1160], [660, -1180], [660, -1200], [640, -1220], [620, -1240],
  [600, -1260], [580, -1280], [560, -1300], [540, -1320], [540, -1340],
  [560, -1340], [560, -1360], [560, -1380], [560, -1400], [580, -1420],
  [600, -1420], [620, -1440], [640, -1460], [660, -1440], [680, -1420],
  [700, -1420], [720, -1420], [740, -1420], [760, -1420], [780, -1420],
  [800, -1420], [820, -1420], [840, -1420], [860, -1420], [880, -1420],
  [900, -1420], [920, -1400], [940, -1400], [960, -1400], [980, -1400],
  [1000, -1400], [1020, -1400], [1000, -1420], [1020, -1420], [1000, -1440],
  [1020, -1440], [1040, -1440], [1020, -1460], [1040, -1460], [1060, -1460],
  [1080, -1460], [1100, -1480], [1120, -1500], [1120, -1520]
];

const points = waypoints.map(([x, z], index) => Object.freeze({
  id: index === 0 ? "broken-pass" :
    index === waypoints.length - 1 ? "northwatch-peak" :
      `northwatch-trail-${String(index).padStart(2, "0")}`,
  x,
  z
}));

export const HIGHLANDS_NORTHWATCH_ROUTE = Object.freeze({
  id: "broken-pass-to-northwatch-peak",
  name: "Broken Pass to Northwatch Peak",
  style: "rocky alpine switchbacks, broad mountain benches, exposed summit ridge",
  trailWidth: 4,
  points: Object.freeze(points)
});

/** Returns the horizontal length of the authored mountain route in metres. */
export function getNorthwatchRouteLength(route = HIGHLANDS_NORTHWATCH_ROUTE) {
  if (!route || !Array.isArray(route.points) || route.points.length < 2) return 0;
  let length = 0;
  for (let index = 1; index < route.points.length; index++) {
    const a = route.points[index - 1];
    const b = route.points[index];
    if (![a?.x, a?.z, b?.x, b?.z].every(Number.isFinite)) return 0;
    length += Math.hypot(b.x - a.x, b.z - a.z);
  }
  return length;
}

/**
 * Samples the route against the same fixed terrain source used by the world.
 * Mid-segment checks catch any accidental excursion beyond Highlands ownership.
 */
export function getNorthwatchRouteElevationProfile(route = HIGHLANDS_NORTHWATCH_ROUTE) {
  if (!route || !Array.isArray(route.points) || route.points.length < 2) return null;
  const profile = [];
  for (let index = 0; index < route.points.length; index++) {
    const point = route.points[index];
    if (![point?.x, point?.z].every(Number.isFinite)) return null;
    const sample = sampleFixedTerrainAt(point.x, point.z);
    if (!sample || sample.regionId !== "highlands" ||
        !Number.isFinite(sample.terrainHeight)) return null;
    profile.push(Object.freeze({
      id: point.id,
      x: point.x,
      z: point.z,
      height: sample.terrainHeight,
      source: sample.heightSource
    }));
    if (index === 0) continue;
    const previous = route.points[index - 1];
    const midpoint = sampleFixedTerrainAt(
      (previous.x + point.x) * 0.5,
      (previous.z + point.z) * 0.5
    );
    if (!midpoint || midpoint.regionId !== "highlands" ||
        !Number.isFinite(midpoint.terrainHeight)) return null;
  }
  return Object.freeze(profile);
}

/** Returns the steepest segment grade as a decimal. */
export function getNorthwatchRouteMaximumGrade(profile) {
  if (!Array.isArray(profile) || profile.length < 2) return null;
  let maximum = 0;
  for (let index = 1; index < profile.length; index++) {
    const a = profile[index - 1];
    const b = profile[index];
    const distance = Math.hypot(b.x - a.x, b.z - a.z);
    if (!(distance > 0) || !Number.isFinite(a.height) ||
        !Number.isFinite(b.height)) return null;
    maximum = Math.max(maximum, Math.abs(b.height - a.height) / distance);
  }
  return maximum;
}
