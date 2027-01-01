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
  [820, -940],
  [820, -960],
  [820, -980],
  [820, -1000],
  [820, -1020],
  [820, -1040],
  [820, -1060],
  [820, -1080],
  [820, -1100],
  [820, -1120],
  [820, -1140],
  [800, -1160],
  [780, -1180],
  [760, -1200],
  [740, -1220],
  [720, -1240],
  [700, -1260],
  [720, -1260],
  [700, -1280],
  [720, -1280],
  [700, -1300],
  [720, -1300],
  [700, -1320],
  [720, -1320],
  [700, -1340],
  [720, -1340],
  [700, -1360],
  [720, -1360],
  [740, -1360],
  [760, -1360],
  [740, -1380],
  [760, -1380],
  [780, -1380],
  [800, -1380],
  [780, -1400],
  [800, -1400],
  [820, -1400],
  [840, -1400],
  [860, -1400],
  [880, -1400],
  [900, -1400],
  [920, -1400],
  [940, -1400],
  [960, -1400],
  [980, -1400],
  [1000, -1400],
  [1020, -1400],
  [1000, -1420],
  [1020, -1420],
  [1000, -1440],
  [1020, -1440],
  [1040, -1440],
  [1020, -1460],
  [1040, -1460],
  [1060, -1460],
  [1080, -1460],
  [1100, -1480],
  [1120, -1500],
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
