import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";

/**
 * Authored walking connection from Mossfall Waterfall to the Broken Pass.
 *
 * This is fixed route-layout data plus a derived elevation profile. Trail
 * elevations come from the authoritative terrain sampler; bridge elevations
 * interpolate only between the nearest sampled terrain anchors.
 */
const points = [
  { id: "mossfall-departure", x: -520, z: 80, surface: "forest-trail", regionId: "ancient-forest" },
  { id: "upper-river-trail", x: -430, z: -80, surface: "forest-trail", regionId: "ancient-forest" },
  { id: "north-woodland-switchback", x: -250, z: -300, surface: "forest-trail", regionId: "ancient-forest" },
  { id: "western-bridge-approach", x: -80, z: -470, surface: "bridge", regionId: null },
  { id: "ravine-bridge-midpoint", x: 120, z: -560, surface: "bridge", regionId: null },
  { id: "eastern-bridge-landing", x: 300, z: -650, surface: "highland-trail", regionId: "highlands" },
  { id: "broken-pass-approach", x: 410, z: -720, surface: "highland-trail", regionId: "highlands" },
  { id: "broken-pass", x: 520, z: -780, surface: "highland-trail", regionId: "highlands" }
].map(point => Object.freeze(point));

export const HIGHLANDS_APPROACH_ROUTE = Object.freeze({
  id: "mossfall-to-broken-pass",
  name: "Mossfall to the Broken Pass",
  style: "woodland switchbacks, a narrow ravine bridge, and a rocky mountain trail",
  trailWidth: 5,
  bridgeWidth: 4,
  points: Object.freeze(points)
});

/** Returns the horizontal length of the authored route in metres. */
export function getHighlandsApproachLength(route = HIGHLANDS_APPROACH_ROUTE) {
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
 * Builds a deterministic route elevation profile. Terrain-trail points are
 * sampled from the same fixed terrain source used by the world surface.
 * Consecutive bridge controls are interpolated by horizontal route distance
 * between their surrounding terrain anchors; they never query missing ground.
 */
export function getHighlandsApproachElevationProfile(
  route = HIGHLANDS_APPROACH_ROUTE
) {
  if (!route || !Array.isArray(route.points) || route.points.length < 2) {
    return null;
  }

  const points = route.points;
  const profile = new Array(points.length);
  const cumulative = [0];

  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (![a?.x, a?.z, b?.x, b?.z].every(Number.isFinite)) return null;
    cumulative.push(cumulative[i - 1] + Math.hypot(b.x - a.x, b.z - a.z));
  }

  for (let i = 0; i < points.length; i++) {
    const point = points[i];
    if (point.surface === "bridge") continue;
    const sample = sampleFixedTerrainAt(point.x, point.z);
    if (!sample || !Number.isFinite(sample.terrainHeight) ||
        sample.regionId !== point.regionId) return null;
    profile[i] = {
      id: point.id,
      x: point.x,
      z: point.z,
      height: sample.terrainHeight,
      source: sample.heightSource,
      surface: point.surface
    };
  }

  for (let i = 0; i < points.length; i++) {
    if (points[i].surface !== "bridge") continue;

    let before = i - 1;
    while (before >= 0 && !profile[before]) before--;
    let after = i + 1;
    while (after < points.length && !profile[after]) after++;
    if (before < 0 || after >= points.length) return null;

    const span = cumulative[after] - cumulative[before];
    if (!(span > 0)) return null;
    const t = (cumulative[i] - cumulative[before]) / span;
    profile[i] = {
      id: points[i].id,
      x: points[i].x,
      z: points[i].z,
      height: profile[before].height +
        (profile[after].height - profile[before].height) * t,
      source: "interpolated-bridge-deck",
      surface: "bridge"
    };
  }

  return Object.freeze(profile.map(entry => Object.freeze(entry)));
}

/** Returns the steepest segment grade as a decimal (0.12 = 12%). */
export function getHighlandsApproachMaximumGrade(profile) {
  if (!Array.isArray(profile) || profile.length < 2) return null;
  let maximum = 0;
  for (let i = 1; i < profile.length; i++) {
    const a = profile[i - 1];
    const b = profile[i];
    const distance = Math.hypot(b.x - a.x, b.z - a.z);
    if (!(distance > 0) || !Number.isFinite(a.height) ||
        !Number.isFinite(b.height)) return null;
    maximum = Math.max(maximum, Math.abs(b.height - a.height) / distance);
  }
  return maximum;
}
