/**
 * Authored walking connection from Mossfall Waterfall to the Broken Pass.
 *
 * This is fixed route-layout data only. The unassigned middle section is an
 * explicit bridge crossing; no base terrain elevation is invented there.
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
