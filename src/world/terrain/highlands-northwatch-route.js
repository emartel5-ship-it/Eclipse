import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";

/**
 * Northwatch climb aligned to the latest contour survey of authoritative terrain.
 * The authored controls retain every sampled survey waypoint so the displayed
 * trail matches the surveyed sub-65% maximum grade path rather than shortcutting
 * across steep terrain.
 */
const waypoints = [
  [520, -780],
  [540, -780],
  [560, -780],
  [580, -780],
  [600, -780],
  [620, -780],
  [640, -780],
  [660, -780],
  [680, -800],
  [700, -820],
  [720, -820],
  [740, -820],
  [760, -820],
  [780, -840],
  [800, -860],
  [820, -880],
  [800, -900],
  [820, -920],
  [800, -940],
  [780, -960],
  [760, -980],
  [740, -1000],
  [740, -1020],
  [740, -1040],
  [740, -1060],
  [740, -1080],
  [740, -1100],
  [740, -1120],
  [760, -1140],
  [780, -1160],
  [760, -1180],
  [740, -1200],
  [720, -1220],
  [700, -1240],
  [680, -1260],
  [700, -1260],
  [720, -1260],
  [700, -1280],
  [720, -1280],
  [700, -1300],
  [720, -1300],
  [700, -1320],
  [720, -1320],
  [740, -1320],
  [760, -1320],
  [740, -1340],
  [720, -1360],
  [740, -1360],
  [760, -1360],
  [780, -1360],
  [760, -1380],
  [780, -1380],
  [800, -1380],
  [820, -1380],
  [840, -1380],
  [820, -1400],
  [840, -1400],
  [860, -1400],
  [880, -1400],
  [860, -1420],
  [880, -1420],
  [860, -1440],
  [880, -1440],
  [900, -1440],
  [920, -1440],
  [940, -1440],
  [960, -1420],
  [980, -1420],
  [1000, -1420],
  [1020, -1420],
  [1000, -1440],
  [1020, -1440],
  [1000, -1460],
  [1020, -1460],
  [1000, -1480],
  [1020, -1480],
  [1040, -1480],
  [1060, -1480],
  [1080, -1480],
  [1100, -1500],
  [1120, -1520]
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
