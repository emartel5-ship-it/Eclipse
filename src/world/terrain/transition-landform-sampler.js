import { getTransitionCorridorAt } from "./region-transitions.js";

function validateDefinition(definition) {
  if (!definition || typeof definition.fromRegionId !== "string" ||
      typeof definition.toRegionId !== "string" ||
      !Array.isArray(definition.centerline) || definition.centerline.length < 2 ||
      !Number.isFinite(definition.halfWidth) || definition.halfWidth <= 0 ||
      !Array.isArray(definition.stations) || definition.stations.length < 2) {
    return false;
  }

  let previousProgress = -Infinity;
  let referenceOffsets = null;
  for (const station of definition.stations) {
    if (!Number.isFinite(station.progress) || station.progress < 0 ||
        station.progress > 1 || station.progress <= previousProgress ||
        !Array.isArray(station.crossSection) || station.crossSection.length < 2) {
      return false;
    }
    previousProgress = station.progress;

    const offsets = station.crossSection.map(point => point.offset);
    if (!station.crossSection.every(point =>
      Number.isFinite(point.offset) && Number.isFinite(point.height)) ||
      offsets.some((offset, index) => index > 0 && offset <= offsets[index - 1])) {
      return false;
    }
    if (referenceOffsets && (offsets.length !== referenceOffsets.length ||
        offsets.some((offset, index) => Math.abs(offset - referenceOffsets[index]) > 1e-8))) {
      return false;
    }
    referenceOffsets = offsets;
  }

  return definition.stations[0].progress === 0 &&
    definition.stations.at(-1).progress === 1 &&
    referenceOffsets[0] <= -definition.halfWidth &&
    referenceOffsets.at(-1) >= definition.halfWidth;
}

/**
 * Shape-preserving cubic interpolation (PCHIP). Unlike independent linear
 * station segments, this keeps the first derivative continuous at authored
 * stations without overshooting measured elevations or bank profiles.
 */
function createMonotoneCurve(points, values) {
  const count = points.length;
  if (count !== values.length || count < 2) return null;
  const widths = new Float64Array(count - 1);
  const secants = new Float64Array(count - 1);
  const slopes = new Float64Array(count);

  for (let i = 0; i < count - 1; i++) {
    widths[i] = points[i + 1] - points[i];
    if (!(widths[i] > 0)) return null;
    secants[i] = (values[i + 1] - values[i]) / widths[i];
  }

  if (count === 2) {
    slopes[0] = secants[0];
    slopes[1] = secants[0];
  } else {
    const endpointSlope = (h0, h1, d0, d1) => {
      let slope = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1);
      if (Math.sign(slope) !== Math.sign(d0)) return 0;
      if (Math.sign(d0) !== Math.sign(d1) &&
          Math.abs(slope) > Math.abs(3 * d0)) return 3 * d0;
      return slope;
    };
    slopes[0] = endpointSlope(widths[0], widths[1], secants[0], secants[1]);
    slopes[count - 1] = endpointSlope(
      widths[count - 2], widths[count - 3],
      secants[count - 2], secants[count - 3]
    );
    for (let i = 1; i < count - 1; i++) {
      const before = secants[i - 1];
      const after = secants[i];
      if (before === 0 || after === 0 ||
          Math.sign(before) !== Math.sign(after)) {
        slopes[i] = 0;
      } else {
        const leftWeight = 2 * widths[i] + widths[i - 1];
        const rightWeight = widths[i] + 2 * widths[i - 1];
        slopes[i] = (leftWeight + rightWeight) /
          (leftWeight / before + rightWeight / after);
      }
    }
  }

  return target => {
    if (!Number.isFinite(target)) return NaN;
    let index = count - 2;
    for (let i = 0; i < count - 1; i++) {
      if (target >= points[i] && target <= points[i + 1]) {
        index = i;
        break;
      }
    }
    const width = widths[index];
    const amount = Math.max(0, Math.min(1,
      (target - points[index]) / width
    ));
    const amount2 = amount * amount;
    const amount3 = amount2 * amount;
    const h00 = 2 * amount3 - 3 * amount2 + 1;
    const h10 = amount3 - 2 * amount2 + amount;
    const h01 = -2 * amount3 + 3 * amount2;
    const h11 = amount3 - amount2;
    return h00 * values[index] +
      h10 * width * slopes[index] +
      h01 * values[index + 1] +
      h11 * width * slopes[index + 1];
  };
}

const preparedLandforms = new WeakMap();

function getPreparedLandform(definition) {
  const canCache = Object.isFrozen(definition) &&
    Object.isFrozen(definition.stations) &&
    definition.stations.every(station =>
      Object.isFrozen(station) && Object.isFrozen(station.crossSection) &&
      station.crossSection.every(point => Object.isFrozen(point))
    );
  let prepared = canCache ? preparedLandforms.get(definition) : null;
  if (prepared) return prepared;

  const stations = definition.stations;
  const progressValues = stations.map(station => station.progress);
  const offsets = stations[0].crossSection.map(point => point.offset);
  const longitudinalCurves = offsets.map((_, offsetIndex) =>
    createMonotoneCurve(
      progressValues,
      stations.map(station => station.crossSection[offsetIndex].height)
    )
  );
  prepared = Object.freeze({ offsets, longitudinalCurves });
  if (canCache) preparedLandforms.set(definition, prepared);
  return prepared;
}

function gaussian(distance, radius) {
  const scaled = distance / radius;
  return Math.exp(-0.5 * scaled * scaled);
}

/**
 * Samples a deterministic, authored transition valley from longitudinal
 * stations and matching lateral cross-sections. No edge extrapolation,
 * fallback elevation or procedural noise is applied.
 */
export function sampleTransitionLandformAt(x, z, definition) {
  if (!Number.isFinite(x) || !Number.isFinite(z) ||
      !validateDefinition(definition)) return null;

  const corridor = getTransitionCorridorAt(x, z, definition);
  if (!corridor) return null;

  const prepared = getPreparedLandform(definition);
  const offsets = prepared.offsets;
  const profileHeights = new Float64Array(offsets.length);
  for (let i = 0; i < offsets.length; i++) {
    profileHeights[i] = prepared.longitudinalCurves[i](corridor.progress);
  }

  const lateralOffset = corridor.signedOffset;
  if (lateralOffset < offsets[0] || lateralOffset > offsets[offsets.length - 1]) return null;
  const lateralCurve = createMonotoneCurve(offsets, profileHeights);
  if (!lateralCurve) return null;
  let terrainHeight = lateralCurve(lateralOffset);
  if (!Number.isFinite(terrainHeight)) return null;

  const bankRelief = definition.bankRelief;
  if (bankRelief) {
    const values = [
      bankRelief.leftShoulderOffset,
      bankRelief.rightShoulderOffset,
      bankRelief.leftShoulderAmplitude,
      bankRelief.rightShoulderAmplitude,
      bankRelief.shoulderWidth,
    ];
    if (!values.every(Number.isFinite) ||
        bankRelief.shoulderWidth <= 0) return null;

    // Fade the secondary rock shoulders to zero at both
    // measured source cross-sections. This preserves exact endpoint matching.
    const longitudinalEnvelope = Math.sin(Math.PI * corridor.progress) ** 2;
    const leftShoulder = bankRelief.leftShoulderAmplitude * (
      gaussian(lateralOffset - bankRelief.leftShoulderOffset, bankRelief.shoulderWidth) -
      gaussian(bankRelief.leftShoulderOffset, bankRelief.shoulderWidth)
    );
    const rightShoulder = bankRelief.rightShoulderAmplitude * (
      gaussian(lateralOffset - bankRelief.rightShoulderOffset, bankRelief.shoulderWidth) -
      gaussian(bankRelief.rightShoulderOffset, bankRelief.shoulderWidth)
    );
    terrainHeight += longitudinalEnvelope * (leftShoulder + rightShoulder);
  }

  const riverChannel = definition.riverChannel;
  if (riverChannel) {
    const values = [
      riverChannel.depth,
      riverChannel.halfWidth,
      riverChannel.shoulderDepth,
      riverChannel.shoulderWidth,
      riverChannel.endFadeProgress
    ];
    if (!values.every(Number.isFinite) || riverChannel.depth < 0 ||
        riverChannel.halfWidth <= 0 || riverChannel.shoulderDepth < 0 ||
        riverChannel.shoulderWidth <= riverChannel.halfWidth ||
        riverChannel.endFadeProgress < 0 || riverChannel.endFadeProgress >= 0.5) {
      return null;
    }

    // Fade the cut into the existing upstream and downstream channels. The
    // main trough and its broad shoulder form a rounded, walkable riverbed.
    const endFade = riverChannel.endFadeProgress > 0
      ? Math.max(0, Math.min(1,
          corridor.progress / riverChannel.endFadeProgress,
          (1 - corridor.progress) / riverChannel.endFadeProgress
        ))
      : 1;
    const longitudinalFade = endFade * endFade * (3 - 2 * endFade);
    const mainCut = riverChannel.depth * gaussian(
      lateralOffset, riverChannel.halfWidth
    );
    const shoulderCut = riverChannel.shoulderDepth * gaussian(
      lateralOffset, riverChannel.shoulderWidth
    );
    terrainHeight -= longitudinalFade * (mainCut + shoulderCut);
  }

  if (!Number.isFinite(terrainHeight)) return null;
  return Object.freeze({
    worldX: x,
    worldZ: z,
    terrainHeight,
    fromRegionId: definition.fromRegionId,
    toRegionId: definition.toRegionId,
    progress: corridor.progress,
    lateralOffset,
    corridorHalfWidth: corridor.corridorHalfWidth,
    heightSource: riverChannel ? "authored-transition-cross-sections+carved-river-channel" : "authored-transition-cross-sections"
  });
}

export function isValidTransitionLandformDefinition(definition) {
  return validateDefinition(definition);
}
