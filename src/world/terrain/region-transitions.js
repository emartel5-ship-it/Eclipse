/**
 * Fixed, authored transition between the Ancient Forest and Eclipse Sanctuary.
 *
 * The corridor follows the existing Ranger's Clearing -> Eclipse Sanctum route.
 * Its geometry is world-space design data; it does not create terrain or meshes.
 */
export const FOREST_SANCTUARY_TRANSITION = Object.freeze({
  fromRegionId: "ancient-forest",
  toRegionId: "eclipse-sanctuary",
  centerline: Object.freeze([
    Object.freeze([-985, -450]),
    Object.freeze([-967, -585]),
    Object.freeze([-945, -720])
  ]),
  halfWidth: 170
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
  return {
    x: px,
    z: pz,
    t,
    distance: Math.hypot(x - px, z - pz),
    length: Math.sqrt(lengthSquared)
  };
}

/**
 * Returns a deterministic forest-to-sanctuary blend for points inside the
 * authored corridor, or null outside it. toWeight ranges smoothly from 0 to 1.
 */
export function getForestSanctuaryTransitionAt(
  x,
  z,
  transition = FOREST_SANCTUARY_TRANSITION
) {
  if (!Number.isFinite(x) || !Number.isFinite(z) ||
      !transition || !Array.isArray(transition.centerline) ||
      transition.centerline.length < 2 ||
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
        along: distanceBefore + projected.t * segmentLengths[i]
      };
    }
    distanceBefore += segmentLengths[i];
  }

  if (best.distance > transition.halfWidth) return null;

  const progress = Math.max(0, Math.min(1, best.along / totalLength));
  const toWeight = progress * progress * (3 - 2 * progress);
  return {
    fromRegionId: transition.fromRegionId,
    toRegionId: transition.toRegionId,
    fromWeight: 1 - toWeight,
    toWeight,
    distanceToCenterline: best.distance,
    corridorHalfWidth: transition.halfWidth
  };
}
