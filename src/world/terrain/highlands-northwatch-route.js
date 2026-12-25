import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";

/**
 * Hand-authored Northwatch climb surveyed against the authoritative terrain.
 * The route follows the western shoulder in 20 m contour steps before turning
 * onto the long southern summit shelf. Keep the intermediate controls: they
 * prevent the renderer/navigation from cutting across steep shortcut lines.
 */
const points = [
  { id: "broken-pass", x: 520, z: -780 },
  { id: "northwatch-trail-01", x: 500, z: -780 },
  { id: "northwatch-trail-02", x: 480, z: -800 },
  { id: "northwatch-trail-03", x: 460, z: -820 },
  { id: "northwatch-trail-04", x: 440, z: -820 },
  { id: "northwatch-trail-05", x: 460, z: -840 },
  { id: "northwatch-trail-06", x: 440, z: -840 },
  { id: "northwatch-trail-07", x: 420, z: -840 },
  { id: "northwatch-trail-08", x: 400, z: -840 },
  { id: "northwatch-trail-09", x: 420, z: -860 },
  { id: "northwatch-trail-10", x: 440, z: -880 },
  { id: "northwatch-trail-11", x: 460, z: -900 },
  { id: "northwatch-trail-12", x: 440, z: -920 },
  { id: "northwatch-trail-13", x: 460, z: -940 },
  { id: "northwatch-trail-14", x: 480, z: -960 },
  { id: "northwatch-trail-15", x: 500, z: -980 },
  { id: "northwatch-trail-16", x: 520, z: -1000 },
  { id: "northwatch-trail-17", x: 540, z: -1020 },
  { id: "northwatch-trail-18", x: 560, z: -1040 },
  { id: "northwatch-trail-19", x: 580, z: -1060 },
  { id: "northwatch-trail-20", x: 600, z: -1080 },
  { id: "northwatch-trail-21", x: 620, z: -1100 },
  { id: "northwatch-trail-22", x: 640, z: -1120 },
  { id: "northwatch-trail-23", x: 660, z: -1140 },
  { id: "northwatch-trail-24", x: 680, z: -1160 },
  { id: "northwatch-trail-25", x: 700, z: -1180 },
  { id: "northwatch-trail-26", x: 720, z: -1200 },
  { id: "northwatch-trail-27", x: 700, z: -1220 },
  { id: "northwatch-trail-28", x: 680, z: -1240 },
  { id: "northwatch-trail-29", x: 660, z: -1260 },
  { id: "northwatch-trail-30", x: 640, z: -1280 },
  { id: "northwatch-trail-31", x: 620, z: -1300 },
  { id: "northwatch-trail-32", x: 620, z: -1320 },
  { id: "northwatch-trail-33", x: 620, z: -1340 },
  { id: "northwatch-trail-34", x: 620, z: -1360 },
  { id: "northwatch-trail-35", x: 620, z: -1380 },
  { id: "northwatch-trail-36", x: 620, z: -1400 },
  { id: "northwatch-trail-37", x: 640, z: -1400 },
  { id: "northwatch-trail-38", x: 660, z: -1400 },
  { id: "northwatch-trail-39", x: 680, z: -1400 },
  { id: "northwatch-trail-40", x: 700, z: -1400 },
  { id: "northwatch-trail-41", x: 720, z: -1400 },
  { id: "northwatch-trail-42", x: 740, z: -1400 },
  { id: "northwatch-trail-43", x: 760, z: -1420 },
  { id: "northwatch-trail-44", x: 780, z: -1420 },
  { id: "northwatch-trail-45", x: 800, z: -1420 },
  { id: "northwatch-trail-46", x: 820, z: -1420 },
  { id: "northwatch-trail-47", x: 840, z: -1420 },
  { id: "northwatch-trail-48", x: 860, z: -1420 },
  { id: "northwatch-trail-49", x: 880, z: -1420 },
  { id: "northwatch-trail-50", x: 900, z: -1420 },
  { id: "northwatch-trail-51", x: 920, z: -1420 },
  { id: "northwatch-trail-52", x: 940, z: -1420 },
  { id: "northwatch-trail-53", x: 960, z: -1420 },
  { id: "northwatch-trail-54", x: 980, z: -1420 },
  { id: "northwatch-trail-55", x: 1000, z: -1420 },
  { id: "northwatch-trail-56", x: 1020, z: -1420 },
  { id: "northwatch-trail-57", x: 1040, z: -1440 },
  { id: "northwatch-trail-58", x: 1060, z: -1460 },
  { id: "northwatch-trail-59", x: 1080, z: -1480 },
  { id: "northwatch-trail-60", x: 1100, z: -1500 },
  { id: "northwatch-peak", x: 1120, z: -1520 }
].map(point => Object.freeze(point));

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
