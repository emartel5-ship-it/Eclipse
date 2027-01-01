import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";

/**
 * Hand-authored Northwatch climb surveyed against the authoritative terrain.
 * The route follows the measured contour candidate around the western shoulder
 * and onto the southern summit shelf. Intermediate controls keep the trail
 * below the 65% grade ceiling without cutting across steep shortcut lines.
 */
const waypoints = [
  [520, -780], [540, -780], [560, -780], [580, -780], [600, -780],
  [620, -780], [640, -780], [660, -780], [680, -800], [700, -820],
  [720, -820], [740, -820], [760, -840], [780, -860], [800, -880],
  [780, -900], [800, -920], [800, -940], [800, -960], [800, -980],
  [800, -1000], [800, -1020], [800, -1040], [800, -1060], [800, -1080],
  [800, -1100], [800, -1120], [800, -1140], [800, -1160], [780, -1180],
  [760, -1200], [740, -1220], [720, -1240], [700, -1260], [680, -1280],
  [660, -1300], [640, -1320], [620, -1340], [620, -1360], [620, -1380],
  [620, -1400], [640, -1420], [660, -1440], [680, -1440], [700, -1440],
  [720, -1440], [740, -1440], [760, -1440], [780, -1440], [800, -1440],
  [800, -1460], [800, -1480], [800, -1500], [800, -1520], [800, -1540],
  [800, -1560], [820, -1540], [820, -1560], [840, -1540], [840, -1560],
  [860, -1540], [860, -1560], [880, -1540], [880, -1560], [900, -1540],
  [900, -1560], [920, -1540], [920, -1560], [940, -1580], [960, -1580],
  [960, -1560], [980, -1560], [1000, -1560], [1020, -1560], [1040, -1560],
  [1060, -1560], [1080, -1560], [1100, -1540], [1120, -1520]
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
