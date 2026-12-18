import { HIGHLANDS_FOREST_TRANSITION_DESIGN } from "./region-transitions.js";
import { sampleAuthoredRegionTerrainAt, sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";

function pointAtProgress(centerline, progress) {
  const lengths = [];
  let total = 0;
  for (let i = 0; i < centerline.length - 1; i++) {
    const length = Math.hypot(
      centerline[i + 1][0] - centerline[i][0],
      centerline[i + 1][1] - centerline[i][1]
    );
    lengths.push(length);
    total += length;
  }
  let remaining = Math.max(0, Math.min(1, progress)) * total;
  for (let i = 0; i < lengths.length; i++) {
    if (remaining <= lengths[i] || i === lengths.length - 1) {
      const a = centerline[i];
      const b = centerline[i + 1];
      const t = lengths[i] === 0 ? 0 : Math.min(1, remaining / lengths[i]);
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const length = lengths[i] || 1;
      return {
        x: a[0] + dx * t,
        z: a[1] + dz * t,
        normalX: -dz / length,
        normalZ: dx / length,
        tangentX: dx / length,
        tangentZ: dz / length
      };
    }
    remaining -= lengths[i];
  }
  return null;
}

/**
 * Surveys the proposed Highlands–Forest corridor without generating terrain.
 * Every reported height comes from the authoritative live sampler; missing
 * samples remain null so the report cannot disguise a source-height gap.
 */
export function surveyHighlandsForestTransition({
  alongSpacing = 32,
  lateralOffsets = [-180, -120, -60, 0, 60, 120, 180],
  sampleTerrainAt = sampleFixedTerrainAt,
  sampleSourceTerrainAt = sampleAuthoredRegionTerrainAt
} = {}) {
  if (!Number.isFinite(alongSpacing) || alongSpacing < 4 || alongSpacing > 128 ||
      !Array.isArray(lateralOffsets) || lateralOffsets.length < 3 ||
      !lateralOffsets.every(Number.isFinite) ||
      lateralOffsets.some((offset, index) => index > 0 &&
        offset <= lateralOffsets[index - 1]) ||
      typeof sampleTerrainAt !== "function" ||
      typeof sampleSourceTerrainAt !== "function") {
    throw new Error("Transition survey requires valid spacing, ordered offsets and a terrain sampler.");
  }

  const routeLength = HIGHLANDS_FOREST_TRANSITION_DESIGN.centerline
    .slice(1)
    .reduce((sum, point, index, points) => {
      const previous = HIGHLANDS_FOREST_TRANSITION_DESIGN.centerline[index];
      return sum + Math.hypot(point[0] - previous[0], point[1] - previous[1]);
    }, 0);
  const steps = Math.ceil(routeLength / alongSpacing);
  const stations = [];
  const regionCounts = {};
  let coveredSamples = 0;
  let missingSamples = 0;

  for (let step = 0; step <= steps; step++) {
    const progress = step / steps;
    const frame = pointAtProgress(
      HIGHLANDS_FOREST_TRANSITION_DESIGN.centerline,
      progress
    );
    const crossSection = lateralOffsets.map(offset => {
      const x = frame.x + frame.normalX * offset;
      const z = frame.z + frame.normalZ * offset;
      const sample = sampleTerrainAt(x, z);
      if (sample && Number.isFinite(sample.terrainHeight)) {
        coveredSamples++;
        regionCounts[sample.regionId] = (regionCounts[sample.regionId] ?? 0) + 1;
      } else {
        missingSamples++;
      }
      return {
        offset,
        worldX: Number(x.toFixed(3)),
        worldZ: Number(z.toFixed(3)),
        regionId: sample?.regionId ?? null,
        terrainHeight: Number.isFinite(sample?.terrainHeight)
          ? Number(sample.terrainHeight.toFixed(3))
          : null,
        sourceHeights: Object.freeze({
          highlands: sampleSourceTerrainAt("highlands", x, z)?.terrainHeight ?? null,
          ancientForest: sampleSourceTerrainAt("ancient-forest", x, z)?.terrainHeight ?? null
        })
      };
    });
    stations.push({
      progress: Number(progress.toFixed(5)),
      worldX: Number(frame.x.toFixed(3)),
      worldZ: Number(frame.z.toFixed(3)),
      crossSection
    });
  }

  return Object.freeze({
    corridorId: "highlands-forest-river",
    routeLength: Number(routeLength.toFixed(3)),
    alongSpacing: Number((routeLength / steps).toFixed(3)),
    lateralOffsets: [...lateralOffsets],
    stationCount: stations.length,
    samplesPerStation: lateralOffsets.length,
    totalSamples: coveredSamples + missingSamples,
    coveredSamples,
    missingSamples,
    coverageRatio: coveredSamples / (coveredSamples + missingSamples),
    regionCounts,
    stations
  });
}
