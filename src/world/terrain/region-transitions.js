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
 * A broad, low mountain saddle linking the Sanctuary's eastern rim to the
 * Highlands' western foothills. The corridor lies inside the overlap of both
 * authored heightmap domains; the live sampler blends those two measured
 * sources laterally and carves only a restrained central lowland.
 */
export const HIGHLANDS_SANCTUARY_TRANSITION_DESIGN = Object.freeze({
  id: "highlands-sanctuary-saddle",
  fromRegionId: "eclipse-sanctuary",
  toRegionId: "highlands",
  centerline: Object.freeze([
    Object.freeze([-112, -900]),
    Object.freeze([-126, -1100]),
    Object.freeze([-140, -1250]),
    Object.freeze([-155, -1400]),
    Object.freeze([-170, -1550])
  ]),
  halfWidth: 42,
  endTaperStartProgress: 0.08,
  endTaperEndProgress: 1,
  endHalfWidth: 48,
  ownershipSwitchProgress: 0.5,
  finiteEnds: true,
  status: "active"
});

/**
 * Authored live Highlands–Forest river gorge. Endpoint cross-sections are
 * anchored to measured regional source heights. At the middle and Forest
 * endpoint, the source heightmap covers only the south-west bank; the
 * opposite bank mirrors that measured relief to complete a coherent valley
 * profile without inventing an unrelated elevation scale. A restrained,
 * progress-faded bank-relief pass adds rounded rock shoulders between the
 * source-anchored endpoint cross-sections while preserving the measured bed.
 *
 * The approximately 166 m descent over 1.29 km is intentionally a steep
 * mountain-river gorge; the live water profile derives rapids from its grade.
 */
export const HIGHLANDS_FOREST_TRANSITION_DESIGN = Object.freeze({
  fromRegionId: "highlands",
  toRegionId: "ancient-forest",
  centerline: Object.freeze([
    Object.freeze([610, -420]),
    Object.freeze([280, -120]),
    Object.freeze([-40, 180]),
    Object.freeze([-260, 520])
  ]),
  // The measured cross-sections support a broad 180 m upstream valley.
  // Taper to 120 m by the existing ownership switch so the widened shoulders
  // never intrude into the Forest/Kingdom connector downstream.
  halfWidth: 180,
  endTaperStartProgress: 0.58,
  endTaperEndProgress: 0.755,
  endHalfWidth: 120,
  ownershipSwitchProgress: 0.755,
  finiteEnds: true,
  bankRelief: Object.freeze({
    leftShoulderOffset: -94,
    rightShoulderOffset: 88,
    leftShoulderAmplitude: 4.0,
    rightShoulderAmplitude: 3.4,
    shoulderWidth: 29,
  }),
  // A shallow, rounded channel is carved directly into the authoritative
  // transition heightfield. The water surface is then sampled from this bed.
  riverChannel: Object.freeze({
    depth: 2.6,
    halfWidth: 5.2,
    shoulderDepth: 0.42,
    shoulderWidth: 9.5,
    endFadeProgress: 0.035
  }),
  status: "active",
  stations: Object.freeze([
    Object.freeze({
      progress: 0,
      crossSection: Object.freeze([
        Object.freeze({ offset: -180, height: 153.125 }),
        Object.freeze({ offset: -120, height: 158.224 }),
        Object.freeze({ offset: -60, height: 163.877 }),
        Object.freeze({ offset: 0, height: 169.741 }),
        Object.freeze({ offset: 60, height: 176.214 }),
        Object.freeze({ offset: 120, height: 180.261 }),
        Object.freeze({ offset: 180, height: 182.878 })
      ])
    }),
    Object.freeze({
      progress: 0.345833667,
      crossSection: Object.freeze([
        Object.freeze({ offset: -180, height: 155.813 }),
        Object.freeze({ offset: -120, height: 149.976 }),
        Object.freeze({ offset: -60, height: 142.969 }),
        Object.freeze({ offset: 0, height: 136.424 }),
        Object.freeze({ offset: 60, height: 142.969 }),
        Object.freeze({ offset: 120, height: 149.976 }),
        Object.freeze({ offset: 180, height: 155.813 })
      ])
    }),
    Object.freeze({
      progress: 0.685969520,
      crossSection: Object.freeze([
        Object.freeze({ offset: -180, height: 41.982 }),
        Object.freeze({ offset: -120, height: 35.145 }),
        Object.freeze({ offset: -60, height: 27.210 }),
        Object.freeze({ offset: 0, height: 19.325 }),
        Object.freeze({ offset: 60, height: 27.210 }),
        Object.freeze({ offset: 120, height: 35.145 }),
        Object.freeze({ offset: 180, height: 41.982 })
      ])
    }),
    Object.freeze({
      progress: 1,
      crossSection: Object.freeze([
        Object.freeze({ offset: -180, height: 34.3746230708168 }),
        Object.freeze({ offset: -120, height: 26.43949928228932 }),
        Object.freeze({ offset: -60, height: 15.214824664249235 }),
        Object.freeze({ offset: 0, height: 3.3738292198707054 }),
        Object.freeze({ offset: 60, height: 7.435405866445843 }),
        Object.freeze({ offset: 120, height: 11.070056576905246 }),
        Object.freeze({ offset: 180, height: 18.48887780414892 })
      ])
    })
  ])
});

// Transition definitions are immutable world-design data. Prepare their
// segment lengths and cumulative distances once instead of rebuilding those
// arrays for every terrain vertex sampled by chunk meshes and player queries.
const preparedTransitions = new WeakMap();

function getPreparedTransition(transition) {
  const immutable = Object.isFrozen(transition) &&
    Object.isFrozen(transition.centerline) &&
    transition.centerline.every(Object.isFrozen);
  let prepared = immutable ? preparedTransitions.get(transition) : null;
  if (prepared) return prepared;

  const segmentLengths = [];
  const cumulativeLengths = [0];
  for (let index = 0; index < transition.centerline.length - 1; index++) {
    const a = transition.centerline[index];
    const b = transition.centerline[index + 1];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segmentLengths.push(length);
    cumulativeLengths.push(cumulativeLengths.at(-1) + length);
  }
  prepared = Object.freeze({
    segmentLengths: Object.freeze(segmentLengths),
    cumulativeLengths: Object.freeze(cumulativeLengths),
    totalLength: cumulativeLengths.at(-1)
  });
  if (immutable) preparedTransitions.set(transition, prepared);
  return prepared;
}

function closestPointOnSegment(x, z, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const lengthSquared = dx * dx + dz * dz;
  const rawT = lengthSquared === 0 ? 0 :
    ((x - a[0]) * dx + (z - a[1]) * dz) / lengthSquared;
  const t = Math.max(0, Math.min(1, rawT));
  const px = a[0] + dx * t;
  const pz = a[1] + dz * t;
  const length = Math.sqrt(lengthSquared);
  const signedOffset = length > 0
    ? (dx * (z - pz) - dz * (x - px)) / length
    : 0;
  return {
    t,
    rawT,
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
  const prepared = getPreparedTransition(transition);
  const { segmentLengths, totalLength } = prepared;
  if (totalLength === 0) return null;

  let best = null;
  for (let i = 0; i < points.length - 1; i++) {
    const projected = closestPointOnSegment(x, z, points[i], points[i + 1]);
    if (!best || projected.distance < best.distance) {
      best = {
        distance: projected.distance,
        signedOffset: projected.signedOffset,
        segmentIndex: i,
        rawT: projected.rawT,
        along: prepared.cumulativeLengths[i] +
          projected.t * segmentLengths[i]
      };
    }
  }

  const lastSegmentIndex = segmentLengths.length - 1;
  // A corridor ends at its authored cross-section planes; it must not create
  // rounded caps that overwrite valid upstream/downstream biome terrain.
  if (transition.finiteEnds === true &&
      ((best.segmentIndex === 0 && best.rawT < 0) ||
       (best.segmentIndex === lastSegmentIndex && best.rawT > 1))) return null;

  const progress = Math.max(0, Math.min(1, best.along / totalLength));
  const taperStart = Number.isFinite(transition.endTaperStartProgress)
    ? Math.max(0, Math.min(1, transition.endTaperStartProgress))
    : 1;
  const taperEnd = Number.isFinite(transition.endTaperEndProgress)
    ? Math.max(taperStart, Math.min(1, transition.endTaperEndProgress))
    : 1;
  const endHalfWidth = Number.isFinite(transition.endHalfWidth)
    ? Math.max(0, transition.endHalfWidth)
    : transition.halfWidth;
  const taperAmount = taperStart >= 1 || progress <= taperStart ? 0 :
    taperEnd <= taperStart ? 1 : Math.max(0, Math.min(1,
      (progress - taperStart) / (taperEnd - taperStart)
    ));
  const corridorHalfWidth = transition.halfWidth +
    (endHalfWidth - transition.halfWidth) * taperAmount;
  if (best.distance > corridorHalfWidth + 1e-6) return null;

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
    corridorHalfWidth,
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
