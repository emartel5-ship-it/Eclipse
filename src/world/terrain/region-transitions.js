/**
 * Authored transition corridors between existing surface biomes.
 *
 * Corridor geometry provides deterministic along-route progress and smooth
 * blend weights. It does not create terrain or meshes; each live transition
 * must separately prove that both source heightfields cover its footprint.
 */
export const FOREST_SANCTUARY_TRANSITION = Object.freeze({
  fromRegionId: "ancient-forest",
  toRegionId: "eclipse-sanctuary",
  centerline: Object.freeze([
    Object.freeze([-978, -500]),
    Object.freeze([-964, -590]),
    Object.freeze([-950, -680])
  ]),
  halfWidth: 170,
  status: "active"
});

/**
 * Design-only Highlands–Forest corridor following the central river route.
 * It is deliberately not consumed by the fixed terrain sampler: neither
 * regional source heightfield currently covers the full corridor.
 */
export const HIGHLANDS_FOREST_TRANSITION_DESIGN = Object.freeze({
  fromRegionId: "highlands",
  toRegionId: "ancient-forest",
  centerline: Object.freeze([
    Object.freeze([610, -420]),
    Object.freeze([280, -120]),
    Object.freeze([-40, 180])
  ]),
  halfWidth: 180,
  status: "design-only"
});

function closestPointOnSegment(x, z, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const lengthSquared = dx * dx + dz * dz;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1,
    ((x - a[0]) * dx + (z - a[1]) * dz) / lengthSquared
  ));
  const px = a[0] + dx * t;
  const pz = a[1] + dz * t;
  const length = Math.sqrt(lengthSquared);
  const signedOffset = length > 0
    ? (dx * (z - pz) - dz * (x - px)) / length
    : 0;
  return {
    t,
    px,
    pz,
    signedOffset,
    distance: Math.hypot(x - px, z - pz)
  };
}

/**
 * Returns deterministic corridor progress and smoothstep biome blend weights.
 * This is geometry metadata only; callers must not treat it as a height source.
 */
export function getTransitionCorridorAt(x, z, transition) {
  if (!Number.isFinite(x) || !Number.isFinite(z) ||
      !transition || typeof transition.fromRegionId !== "string" ||
      typeof transition.toRegionId !== "string" ||
      !Array.isArray(transition.centerline) ||
      transition.centerline.length < 2 ||
      !transition.centerline.every(point => Array.isArray(point) &&
        point.length >= 2 && Number.isFinite(point[0]) && Number.isFinite(point[1])) ||
      !Number.isFinite(transition.halfWidth) || transition.halfWidth <= 0) {
    return null;
  }

  const points = transition.centerline;
  let totalLength = 0;
  const segmentLengths = [];
  for (let i = 0; i < points.length - 1; i++) {
    const length = Math.hypot(
      points[i + 1][0] - points[i][0],
      points[i + 1][1] - points[i][1]
    );
    segmentLengths.push(length);
    totalLength += length;
  }
  if (totalLength === 0) return null;

  let best = null;
  let distanceBefore = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const projected = closestPointOnSegment(x, z, points[i], points[i + 1]);
    if (!best || projected.distance < best.distance) {
      best = {
        distance: projected.distance,
        signedOffset: projected.signedOffset,
        segmentIndex: i,
        along: distanceBefore + projected.t * segmentLengths[i]
      };
    }
    distanceBefore += segmentLengths[i];
  }

  if (best.distance > transition.halfWidth) return null;

  const progress = Math.max(0, Math.min(1, best.along / totalLength));
  const toWeight = progress * progress * (3 - 2 * progress);
  return Object.freeze({
    fromRegionId: transition.fromRegionId,
    toRegionId: transition.toRegionId,
    progress,
    alongDistance: best.along,
    signedOffset: best.signedOffset,
    segmentIndex: best.segmentIndex,
    fromWeight: 1 - toWeight,
    toWeight,
    distanceToCenterline: best.distance,
    corridorHalfWidth: transition.halfWidth,
    status: transition.status ?? "design-only"
  });
}

export function getForestSanctuaryTransitionAt(
  x,
  z,
  transition = FOREST_SANCTUARY_TRANSITION
) {
  return getTransitionCorridorAt(x, z, transition);
}

export function getHighlandsForestTransitionDesignAt(x, z) {
  return getTransitionCorridorAt(x, z, HIGHLANDS_FOREST_TRANSITION_DESIGN);
}
