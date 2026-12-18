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
function interpolateMonotone(points, values, target) {
  const count = points.length;
  if (count !== values.length || count < 2 ||
      !Number.isFinite(target)) return null;

  const secantAt = index => {
    const width = points[index + 1] - points[index];
    return width > 0 ? (values[index + 1] - values[index]) / width : NaN;
  };
  const widthAt = index => points[index + 1] - points[index];
  const endpointSlope = (h0, h1, d0, d1) => {
    let slope = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1);
    if (Math.sign(slope) !== Math.sign(d0)) return 0;
    if (Math.sign(d0) !== Math.sign(d1) &&
        Math.abs(slope) > Math.abs(3 * d0)) return 3 * d0;
    return slope;
  };
  const slopeAt = index => {
    if (count === 2) return secantAt(0);
    if (index === 0) {
      return endpointSlope(
        widthAt(0), widthAt(1), secantAt(0), secantAt(1)
      );
    }
    if (index === count - 1) {
      return endpointSlope(
        widthAt(count - 2), widthAt(count - 3),
        secantAt(count - 2), secantAt(count - 3)
      );
    }
    const before = secantAt(index - 1);
    const after = secantAt(index);
    if (before === 0 || after === 0 ||
        Math.sign(before) !== Math.sign(after)) return 0;
    const leftWeight = 2 * widthAt(index) + widthAt(index - 1);
    const rightWeight = widthAt(index) + 2 * widthAt(index - 1);
    return (leftWeight + rightWeight) /
      (leftWeight / before + rightWeight / after);
  };

  let index = count - 2;
  for (let i = 0; i < count - 1; i++) {
    if (!(widthAt(i) > 0)) return null;
    if (target >= points[i] && target <= points[i + 1]) {
      index = i;
      break;
    }
  }
  const width = widthAt(index);
  if (!(width > 0)) return null;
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
    h10 * width * slopeAt(index) +
    h01 * values[index + 1] +
    h11 * width * slopeAt(index + 1);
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

  const stations = definition.stations;
  const progressValues = stations.map(station => station.progress);
  const offsets = stations[0].crossSection.map(point => point.offset);
  const profileHeights = offsets.map((_, offsetIndex) =>
    interpolateMonotone(
      progressValues,
      stations.map(station => station.crossSection[offsetIndex].height),
      corridor.progress
    )
  );

  const lateralOffset = corridor.signedOffset;
  if (lateralOffset < offsets[0] || lateralOffset > offsets.at(-1)) return null;
  let terrainHeight = interpolateMonotone(
    offsets,
    profileHeights,
    lateralOffset
  );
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

  if (!Number.isFinite(terrainHeight)) return null;
  return Object.freeze({
    worldX: x,
    worldZ: z,
    terrainHeight,
    fromRegionId: definition.fromRegionId,
    toRegionId: definition.toRegionId,
    progress: corridor.progress,
    lateralOffset,
    heightSource: "authored-transition-cross-sections"
  });
}

export function isValidTransitionLandformDefinition(definition) {
  return validateDefinition(definition);
}
