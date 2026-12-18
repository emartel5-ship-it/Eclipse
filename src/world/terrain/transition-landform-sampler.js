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

function interpolate(a, b, amount) {
  return a + (b - a) * amount;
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
  let lowerIndex = -1;
  for (let i = 0; i < stations.length - 1; i++) {
    if (corridor.progress >= stations[i].progress &&
        corridor.progress <= stations[i + 1].progress) {
      lowerIndex = i;
      break;
    }
  }
  if (lowerIndex < 0) return null;

  const lower = stations[lowerIndex];
  const upper = stations[lowerIndex + 1];
  const alongSpan = upper.progress - lower.progress;
  if (alongSpan <= 0) return null;
  const alongAmount = (corridor.progress - lower.progress) / alongSpan;
  const offsets = lower.crossSection.map(point => point.offset);
  const profileHeights = offsets.map((_, index) =>
    interpolate(
      lower.crossSection[index].height,
      upper.crossSection[index].height,
      alongAmount
    )
  );

  const lateralOffset = corridor.signedOffset;
  if (lateralOffset < offsets[0] || lateralOffset > offsets.at(-1)) return null;

  let lateralIndex = offsets.length - 2;
  for (let i = 0; i < offsets.length - 1; i++) {
    if (lateralOffset >= offsets[i] && lateralOffset <= offsets[i + 1]) {
      lateralIndex = i;
      break;
    }
  }
  const lateralSpan = offsets[lateralIndex + 1] - offsets[lateralIndex];
  const lateralAmount = (lateralOffset - offsets[lateralIndex]) / lateralSpan;
  const terrainHeight = interpolate(
    profileHeights[lateralIndex],
    profileHeights[lateralIndex + 1],
    lateralAmount
  );

  const bankRelief = definition.bankRelief;
  if (bankRelief) {
    const values = [
      bankRelief.leftShoulderOffset,
      bankRelief.rightShoulderOffset,
      bankRelief.leftShoulderAmplitude,
      bankRelief.rightShoulderAmplitude,
      bankRelief.shoulderWidth,
      bankRelief.channelDepth,
      bankRelief.channelWidth
    ];
    if (!values.every(Number.isFinite) ||
        bankRelief.shoulderWidth <= 0 || bankRelief.channelWidth <= 0 ||
        bankRelief.channelDepth < 0) return null;

    // Fade the secondary rock shoulders and channel cut to zero at both
    // measured source cross-sections. This preserves exact endpoint matching.
    const longitudinalEnvelope = Math.sin(Math.PI * corridor.progress) ** 2;
    const leftShoulder = bankRelief.leftShoulderAmplitude *
      gaussian(lateralOffset - bankRelief.leftShoulderOffset, bankRelief.shoulderWidth);
    const rightShoulder = bankRelief.rightShoulderAmplitude *
      gaussian(lateralOffset - bankRelief.rightShoulderOffset, bankRelief.shoulderWidth);
    const channelIncision = bankRelief.channelDepth *
      gaussian(lateralOffset, bankRelief.channelWidth);
    terrainHeight += longitudinalEnvelope *
      (leftShoulder + rightShoulder - channelIncision);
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
