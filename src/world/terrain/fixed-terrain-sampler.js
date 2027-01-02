import { sampleTerrainHeight } from "./terrain-grid.js";
import { WORLD_SIZE } from "./world-layout.js";
import { findSurfaceRegionAt, getRegionMaskAt } from "./region-boundaries.js";
import {
  getTransitionCorridorAt,
  getForestSanctuaryTransitionAt,
  HIGHLANDS_FOREST_TRANSITION_DESIGN,
  HIGHLANDS_SANCTUARY_TRANSITION_DESIGN
} from "./region-transitions.js";
import { sampleTransitionLandformAt } from "./transition-landform-sampler.js";
import { ANCIENT_FOREST_TERRAIN } from "./ancient-forest-heightmap.js";
import { HIGHLANDS_TERRAIN } from "./highlands-heightmap.js";
import { FORGOTTEN_KINGDOM_TERRAIN } from "./forgotten-kingdom-heightmap.js";
import { ECLIPSE_SANCTUARY_TERRAIN } from "./eclipse-sanctuary-heightmap.js";
import { sampleAuthoredTerrainDetail } from "./terrain-detail.js";
import { sampleTerrainMicrorelief } from "./terrain-microrelief.js";

const TERRAIN_BY_REGION = Object.freeze({
  "ancient-forest": ANCIENT_FOREST_TERRAIN,
  "highlands": HIGHLANDS_TERRAIN,
  "forgotten-kingdom": FORGOTTEN_KINGDOM_TERRAIN,
  "eclipse-sanctuary": ECLIPSE_SANCTUARY_TERRAIN
});

function sampleRegionHeight(regionId, worldX, worldZ) {
  const terrain = TERRAIN_BY_REGION[regionId];
  if (!terrain) return null;

  const baseHeightmapHeight = sampleTerrainHeight(
    terrain.heightmap,
    worldX - terrain.centerX,
    worldZ - terrain.centerZ,
    { width: terrain.width, depth: terrain.depth }
  );
  const terrainDetailHeight = sampleAuthoredTerrainDetail(
    regionId,
    worldX,
    worldZ
  );
  if (!Number.isFinite(baseHeightmapHeight) ||
      !Number.isFinite(terrainDetailHeight)) return null;

  return {
    baseHeightmapHeight,
    terrainDetailHeight,
    terrainHeight: baseHeightmapHeight + terrainDetailHeight
  };
}

/**
 * Samples one authored regional height source without requiring its polygon
 * to own the point. This is for transition design/survey only; it does not
 * grant surface ownership or extrapolate beyond the source heightmap.
 */
export function sampleAuthoredRegionTerrainAt(regionId, worldX, worldZ) {
  if (!Number.isFinite(worldX) || !Number.isFinite(worldZ)) return null;
  const sample = sampleRegionHeight(regionId, worldX, worldZ);
  return sample ? Object.freeze({ regionId, worldX, worldZ, ...sample }) : null;
}

/**
 * Samples the authoritative fixed surface terrain at world-space X/Z.
 * The Forest / Sanctuary overlap corridor blends both authored heightfields
 * using the same transition weights that define region ownership.
 */
function sampleFixedTerrainAtBase(worldX, worldZ) {
  if (!Number.isFinite(worldX) || !Number.isFinite(worldZ)) return null;

  const authoredRegion = findSurfaceRegionAt(worldX, worldZ);
  const saddleTransition = getTransitionCorridorAt(
    worldX,
    worldZ,
    HIGHLANDS_SANCTUARY_TRANSITION_DESIGN
  );
  const saddleRegions = [
    HIGHLANDS_SANCTUARY_TRANSITION_DESIGN.fromRegionId,
    HIGHLANDS_SANCTUARY_TRANSITION_DESIGN.toRegionId
  ];
  // The saddle is only active in its authored connector. Blend the two
  // existing regional sources across the corridor width; the outer edges
  // resolve exactly to their respective source, with no extrapolation.
  if (saddleTransition &&
      (!authoredRegion || saddleRegions.includes(authoredRegion.id))) {
    const sanctuary = sampleRegionHeight("eclipse-sanctuary", worldX, worldZ);
    const highlands = sampleRegionHeight("highlands", worldX, worldZ);
    if (!sanctuary || !highlands) return null;

    const lateralAmount = Math.max(0, Math.min(1,
      (saddleTransition.signedOffset /
        saddleTransition.corridorHalfWidth + 1) / 2
    ));
    const lateralSmooth = lateralAmount * lateralAmount *
      (3 - 2 * lateralAmount);
    const baseHeightmapHeight =
      sanctuary.baseHeightmapHeight * (1 - lateralSmooth) +
      highlands.baseHeightmapHeight * lateralSmooth;
    const blendedDetail =
      sanctuary.terrainDetailHeight * (1 - lateralSmooth) +
      highlands.terrainDetailHeight * lateralSmooth;

    const progressEnvelope = Math.sin(Math.PI * saddleTransition.progress) ** 2;
    const lateral = saddleTransition.signedOffset;
    const normalizedOffset = Math.abs(lateral) /
      saddleTransition.corridorHalfWidth;
    const edgeFadeAmount = Math.max(0, Math.min(1,
      (normalizedOffset - 0.78) / 0.22
    ));
    const edgeFade = 1 - edgeFadeAmount * edgeFadeAmount *
      (3 - 2 * edgeFadeAmount);
    const centralLowland = -5.5 * Math.exp(
      -0.5 * (lateral / 34) ** 2
    );
    const leftShoulder = 2.0 * Math.exp(
      -0.5 * ((lateral + 55) / 22) ** 2
    );
    const rightShoulder = 2.0 * Math.exp(
      -0.5 * ((lateral - 55) / 22) ** 2
    );
    const saddleRelief = progressEnvelope * edgeFade *
      (centralLowland + leftShoulder + rightShoulder);
    const terrainDetailHeight = blendedDetail + saddleRelief;
    const regionId = saddleTransition.progress <
      HIGHLANDS_SANCTUARY_TRANSITION_DESIGN.ownershipSwitchProgress
      ? HIGHLANDS_SANCTUARY_TRANSITION_DESIGN.fromRegionId
      : HIGHLANDS_SANCTUARY_TRANSITION_DESIGN.toRegionId;

    return Object.freeze({
      worldX,
      worldZ,
      regionId,
      terrainHeight: baseHeightmapHeight + terrainDetailHeight,
      baseHeightmapHeight,
      terrainDetailHeight,
      transition: Object.freeze({
        corridorId: HIGHLANDS_SANCTUARY_TRANSITION_DESIGN.id,
        fromRegionId: HIGHLANDS_SANCTUARY_TRANSITION_DESIGN.fromRegionId,
        toRegionId: HIGHLANDS_SANCTUARY_TRANSITION_DESIGN.toRegionId,
        progress: saddleTransition.progress,
        lateralOffset: lateral,
        blend: lateralSmooth,
        saddleRelief
      }),
      heightSource: "authored-highlands-sanctuary-sources+carved-saddle"
    });
  }

  const riverTransition = sampleTransitionLandformAt(
    worldX,
    worldZ,
    HIGHLANDS_FOREST_TRANSITION_DESIGN
  );
  const transitionRegions = [
    HIGHLANDS_FOREST_TRANSITION_DESIGN.fromRegionId,
    HIGHLANDS_FOREST_TRANSITION_DESIGN.toRegionId
  ];
  // Existing polygon ownership always wins where one of the two authored
  // regions already covers the point. Progress-based ownership is reserved
  // for the genuinely unowned connector; this prevents a wider measured
  // shoulder from stealing Forest road/bridge controls.
  if (riverTransition &&
      (!authoredRegion || transitionRegions.includes(authoredRegion.id))) {
    const ownershipSwitch = HIGHLANDS_FOREST_TRANSITION_DESIGN
      .ownershipSwitchProgress ?? 0.5;
    const regionId = authoredRegion?.id ??
      (riverTransition.progress < ownershipSwitch
        ? riverTransition.fromRegionId
        : riverTransition.toRegionId);

    // The measured gorge cross-sections extend beyond the active ownership
    // corridor. Fade the outer 48 m of the live profile back to its owning
    // regional source so the transition into the surrounding hillside is
    // gradual rather than forming a steep outer-bank ramp. The river bed and
    // inner bank survey remain untouched; only the outer shoulders are blended.
    const preferredSource = sampleRegionHeight(regionId, worldX, worldZ);
    // In the formerly unowned diagonal connector, the progress-selected
    // region can reach beyond its heightmap edge before the ownership switch.
    // Use the opposite transition source only when the preferred authored
    // source has no sample at all; never extrapolate either heightfield.
    const source = preferredSource ??
      sampleRegionHeight(
        regionId === riverTransition.fromRegionId
          ? riverTransition.toRegionId
          : riverTransition.fromRegionId,
        worldX,
        worldZ
      );
    // Begin the bank-to-source blend farther inside the shoulder. A
    // 48 m smooth fade spreads the height difference across the full outer
    // bank instead of concentrating it into a narrow edge lip.
    const edgeFadeWidth = 48;
    const edgeFadeStart = Math.max(0,
      riverTransition.corridorHalfWidth - edgeFadeWidth
    );
    const edgeProgress = Math.max(0, Math.min(1,
      (Math.abs(riverTransition.lateralOffset) - edgeFadeStart) /
        edgeFadeWidth
    ));
    const edgeBlend = edgeProgress * edgeProgress *
      (3 - 2 * edgeProgress);
    // The authored river route continues beyond the final measured
    // gorge cross-section. Ease the final 10% of the transition back to its
    // owning regional heightfield so the finite corridor endpoint matches
    // the terrain sampled immediately downstream instead of ending in a step.
    const endpointProgress = Math.max(0, Math.min(1,
      (riverTransition.progress - 0.9) / 0.1
    ));
    const endpointBlend = edgeBlend * endpointProgress * endpointProgress *
      endpointProgress * (endpointProgress * (endpointProgress * 6 - 15) + 10);
    const shoulderHeight = source
      ? riverTransition.terrainHeight * (1 - edgeBlend) +
        source.terrainHeight * edgeBlend
      : riverTransition.terrainHeight;
    const terrainHeight = source
      ? shoulderHeight * (1 - endpointBlend) +
        source.terrainHeight * endpointBlend
      : shoulderHeight;

    return Object.freeze({
      worldX,
      worldZ,
      regionId,
      terrainHeight,
      baseHeightmapHeight: terrainHeight,
      terrainDetailHeight: 0,
      transition: Object.freeze({
        corridorId: "highlands-forest-river",
        fromRegionId: riverTransition.fromRegionId,
        toRegionId: riverTransition.toRegionId,
        progress: riverTransition.progress,
        lateralOffset: riverTransition.lateralOffset,
        edgeBlend: source ? edgeBlend : 0,
        endpointBlend: source ? endpointBlend : 0
      }),
      heightSource: source && edgeBlend > 0
        ? "authored-transition-cross-sections+regional-edge-blend"
        : riverTransition.heightSource
    });
  }

  const region = authoredRegion;
  if (!region) return null;

  // The Forest and Kingdom heightmaps meet at X=0 but their authored
  // ownership polygons previously left a 250 m-wide diagonal gap. The
  // Forest outline now owns that narrow connector; blend from the Forest
  // edge into the Kingdom heightfield across X=0..150 m so the rendered
  // terrain is continuous instead of filling the gap with a flat patch.
  // The full shared Forest–Kingdom boundary runs from (150, 350) to
  // (100, 1100). Blend across the complete Forest-owned corridor from
  // its western edge (X=0) to that diagonal boundary.
  const kingdomBoundaryX = worldZ < 350
    ? 2.5 * worldZ - 725
    : 150 - (worldZ - 350) / 15;
  const forestBlendStartX = Math.max(0, worldZ > 950
    ? -350 + 3 * (worldZ - 950)
    : 0);
  const forestBlendWidth = kingdomBoundaryX - forestBlendStartX;
  if (region.id === "ancient-forest" && worldX >= forestBlendStartX &&
      worldZ > 290 && worldZ <= 1100 &&
      worldX <= kingdomBoundaryX + 1e-6) {
    // The Forest source heightmap ends at X=0. Where the authored region
    // outline narrows near its southern tip, retain that valid edge sample
    // while starting the blend at the actual polygon boundary.
    const forestEdge = sampleRegionHeight("ancient-forest", 0, worldZ);
    const kingdomSide = sampleRegionHeight("forgotten-kingdom", worldX, worldZ);
    if (!kingdomSide) return null;
    if (!forestEdge || forestBlendWidth <= 1e-6) {
      return Object.freeze({
        worldX, worldZ, regionId: region.id,
        terrainHeight: kingdomSide.terrainHeight,
        baseHeightmapHeight: kingdomSide.baseHeightmapHeight,
        terrainDetailHeight: kingdomSide.terrainDetailHeight,
        transition: Object.freeze({
          fromRegionId: "ancient-forest",
          toRegionId: "forgotten-kingdom",
          toWeight: 1
        }),
        heightSource: "authored-heightmaps+blended-landform-detail"
      });
    }
    const linear = Math.max(0, Math.min(1,
      (worldX - forestBlendStartX) / forestBlendWidth
    ));
    const blend = linear * linear * (3 - 2 * linear);
    const baseHeightmapHeight = forestEdge.baseHeightmapHeight * (1 - blend) +
      kingdomSide.baseHeightmapHeight * blend;
    const terrainDetailHeight = forestEdge.terrainDetailHeight * (1 - blend) +
      kingdomSide.terrainDetailHeight * blend;
    return Object.freeze({
      worldX,
      worldZ,
      regionId: region.id,
      terrainHeight: baseHeightmapHeight + terrainDetailHeight,
      baseHeightmapHeight,
      terrainDetailHeight,
      transition: Object.freeze({
        fromRegionId: "ancient-forest",
        toRegionId: "forgotten-kingdom",
        toWeight: blend
      }),
      heightSource: "authored-heightmaps+blended-landform-detail"
    });
  }

  const primary = sampleRegionHeight(region.id, worldX, worldZ);
  if (!primary) return null;

  const transition = getForestSanctuaryTransitionAt(worldX, worldZ);
  const regionMask = transition
    ? getRegionMaskAt(worldX, worldZ)
    : null;
  const bothRegionsOverlap = transition &&
    regionMask.matchingRegionIds.includes(transition.fromRegionId) &&
    regionMask.matchingRegionIds.includes(transition.toRegionId);

  if (bothRegionsOverlap &&
      (region.id === transition.fromRegionId ||
       region.id === transition.toRegionId)) {
    const secondaryRegionId = region.id === transition.fromRegionId
      ? transition.toRegionId
      : transition.fromRegionId;
    const secondary = sampleRegionHeight(secondaryRegionId, worldX, worldZ);

    if (secondary) {
      const fromWeight = transition.fromWeight;
      const toWeight = transition.toWeight;
      const isForestPrimary = region.id === transition.fromRegionId;
      const primaryWeight = isForestPrimary ? fromWeight : toWeight;
      const secondaryWeight = isForestPrimary ? toWeight : fromWeight;

      const baseHeightmapHeight =
        primary.baseHeightmapHeight * primaryWeight +
        secondary.baseHeightmapHeight * secondaryWeight;
      const terrainDetailHeight =
        primary.terrainDetailHeight * primaryWeight +
        secondary.terrainDetailHeight * secondaryWeight;

      return Object.freeze({
        worldX,
        worldZ,
        regionId: region.id,
        terrainHeight: baseHeightmapHeight + terrainDetailHeight,
        baseHeightmapHeight,
        terrainDetailHeight,
        transition: Object.freeze({
          fromRegionId: transition.fromRegionId,
          toRegionId: transition.toRegionId,
          fromWeight,
          toWeight
        }),
        heightSource: "authored-heightmaps+blended-landform-detail"
      });
    }
  }

  return Object.freeze({
    worldX,
    worldZ,
    regionId: region.id,
    terrainHeight: primary.terrainHeight,
    baseHeightmapHeight: primary.baseHeightmapHeight,
    terrainDetailHeight: primary.terrainDetailHeight,
    transition: null,
    heightSource: "authored-heightmap+landform-detail"
  });
}

/**
 * Samples the authored macro terrain plus a shared, deterministic secondary
 * relief field. Because the relief is evaluated in absolute world coordinates,
 * neighbouring streamed chunks and biome seams receive identical heights.
 */
const authoredSlopeCache = new Map();
const MAX_AUTHORED_SLOPE_CACHE = 32768;
function estimateAuthoredSlope(regionId, worldX, worldZ) {
  const step = 8;
  const cacheKey = regionId + ":" + Math.round(worldX / step) + ":" + Math.round(worldZ / step);
  const cached = authoredSlopeCache.get(cacheKey);
  if (cached !== undefined) return cached;
  const west = sampleAuthoredRegionTerrainAt(regionId, worldX - step, worldZ);
  const east = sampleAuthoredRegionTerrainAt(regionId, worldX + step, worldZ);
  const north = sampleAuthoredRegionTerrainAt(regionId, worldX, worldZ - step);
  const south = sampleAuthoredRegionTerrainAt(regionId, worldX, worldZ + step);
  if (!west || !east || !north || !south) return 0.35;
  const dx = (east.terrainHeight - west.terrainHeight) / (2 * step);
  const dz = (south.terrainHeight - north.terrainHeight) / (2 * step);
  const slope = Math.hypot(dx, dz);
  authoredSlopeCache.set(cacheKey, slope);
  if (authoredSlopeCache.size > MAX_AUTHORED_SLOPE_CACHE) {
    authoredSlopeCache.delete(authoredSlopeCache.keys().next().value);
  }
  return slope;
}

export function sampleFixedTerrainAt(worldX, worldZ) {
  const sample = sampleFixedTerrainAtBase(worldX, worldZ);
  if (!sample) return null;

  // Keep the measured Highlands–Forest river profile exact on its channel
  // centre and fade the added relief only across its surveyed outer shoulder.
  const reliefWeight = sample.transition?.corridorId === "highlands-forest-river"
    ? Math.max(0, Math.min(1, sample.transition.edgeBlend ?? 0))
    : 1;
  const authoredSlope = sample.regionId === "highlands"
    ? estimateAuthoredSlope(sample.regionId, worldX, worldZ)
    : 0.35;
  const fineDetailAttenuation = 0.25 + 0.75 * Math.max(0, Math.min(1,
    (authoredSlope - 0.12) / 0.68
  ));
  const microreliefHeight = sampleTerrainMicrorelief(
    worldX, worldZ, fineDetailAttenuation
  ) * reliefWeight;
  return Object.freeze({
    ...sample,
    terrainHeight: sample.terrainHeight + microreliefHeight,
    terrainDetailHeight: (sample.terrainDetailHeight ?? 0) + microreliefHeight,
    microreliefHeight
  });
}

export function sampleFixedTerrainHeight(worldX, worldZ) {
  return sampleFixedTerrainAt(worldX, worldZ)?.terrainHeight ?? null;
}


const WORLD_QUADRANT_REGIONS = Object.freeze({
  "north-west": "eclipse-sanctuary",
  "north-east": "highlands",
  "south-west": "ancient-forest",
  "south-east": "forgotten-kingdom"
});

function clampToHeightmap(regionId, worldX, worldZ) {
  const terrain = TERRAIN_BY_REGION[regionId];
  if (!terrain) return null;
  const x = Math.max(
    terrain.centerX - terrain.width / 2,
    Math.min(terrain.centerX + terrain.width / 2, worldX)
  );
  const z = Math.max(
    terrain.centerZ - terrain.depth / 2,
    Math.min(terrain.centerZ + terrain.depth / 2, worldZ)
  );
  const sample = sampleRegionHeight(regionId, x, z);
  if (!sample) return null;
  // Keep the existing elevation unchanged, but expose how far the requested
  // world point lies beyond this authored source rectangle. This distinguishes
  // source-backed terrain from an edge-held continuation without inventing
  // heights or silently treating the two as equivalent coverage.
  return {
    ...sample,
    sourceClampDistance: Math.hypot(worldX - x, worldZ - z)
  };
}

function smoothWorldEdgeBlend(value, halfWidth = 120) {
  const amount = Math.max(0, Math.min(1, (value + halfWidth) / (2 * halfWidth)));
  return amount * amount * (3 - 2 * amount);
}

/**
 * Complete playable 4 km × 4 km surface query.
 *
 * Authored biome polygons and transition corridors always take priority.
 * The remaining outer-world gaps use the matching quadrant's existing
 * authored heightmap, edge-clamped only where its source grid ends. A narrow
 * smooth blend across the two central axes joins neighbouring heightfields.
 * This is a real continuation of the four authored landforms, not a flat
 * placeholder plane or a randomly generated terrain patch.
 */
export function sampleCompleteWorldTerrainAt(worldX, worldZ) {
  if (!Number.isFinite(worldX) || !Number.isFinite(worldZ) ||
      worldX < WORLD_SIZE.minX || worldX > WORLD_SIZE.maxX ||
      worldZ < WORLD_SIZE.minZ || worldZ > WORLD_SIZE.maxZ) return null;

  const authored = sampleFixedTerrainAt(worldX, worldZ);
  if (authored) return Object.freeze({ ...authored, worldFill: false });

  const west = worldX < 0;
  const north = worldZ < 0;
  const regionId = WORLD_QUADRANT_REGIONS[
    (north ? "north-" : "south-") + (west ? "west" : "east")
  ];

  const xBlend = smoothWorldEdgeBlend(worldX);
  const zBlend = smoothWorldEdgeBlend(worldZ);

  // Only evaluate heightfields that can contribute to this interpolation.
  // Away from the central joins, the smoothstep weight is exactly 0 or 1,
  // so sampling the opposite quadrant is wasted work for every mesh vertex.
  let northWest = null;
  let northEast = null;
  let southWest = null;
  let southEast = null;
  if (zBlend < 1) {
    if (xBlend < 1) {
      northWest = clampToHeightmap(WORLD_QUADRANT_REGIONS["north-west"], worldX, worldZ);
    }
    if (xBlend > 0) {
      northEast = clampToHeightmap(WORLD_QUADRANT_REGIONS["north-east"], worldX, worldZ);
    }
  }
  if (zBlend > 0) {
    if (xBlend < 1) {
      southWest = clampToHeightmap(WORLD_QUADRANT_REGIONS["south-west"], worldX, worldZ);
    }
    if (xBlend > 0) {
      southEast = clampToHeightmap(WORLD_QUADRANT_REGIONS["south-east"], worldX, worldZ);
    }
  }

  const blendSamples = (a, b, amount) => ({
    baseHeightmapHeight: a.baseHeightmapHeight * (1 - amount) +
      b.baseHeightmapHeight * amount,
    terrainDetailHeight: a.terrainDetailHeight * (1 - amount) +
      b.terrainDetailHeight * amount,
    sourceClampDistance: Math.max(
      a.sourceClampDistance ?? 0,
      b.sourceClampDistance ?? 0
    )
  });
  const blendAxis = (westSample, eastSample, amount) => {
    if (amount <= 0) return westSample;
    if (amount >= 1) return eastSample;
    if (!westSample || !eastSample) return null;
    return blendSamples(westSample, eastSample, amount);
  };

  const northBlend = zBlend < 1
    ? blendAxis(northWest, northEast, xBlend)
    : null;
  const southBlend = zBlend > 0
    ? blendAxis(southWest, southEast, xBlend)
    : null;
  const blended = zBlend <= 0
    ? northBlend
    : zBlend >= 1
      ? southBlend
      : northBlend && southBlend
        ? blendSamples(northBlend, southBlend, zBlend)
        : null;
  if (!blended) return null;
  const microreliefHeight = sampleTerrainMicrorelief(worldX, worldZ);
  return Object.freeze({
    worldX,
    worldZ,
    regionId,
    terrainHeight: blended.baseHeightmapHeight +
      blended.terrainDetailHeight + microreliefHeight,
    baseHeightmapHeight: blended.baseHeightmapHeight,
    terrainDetailHeight: blended.terrainDetailHeight + microreliefHeight,
    microreliefHeight,
    transition: null,
    worldFill: true,
    // "native" means every contributing quadrant source covered the queried
    // coordinate. "edge-clamped" means at least one source was held at its
    // authored rectangle boundary; the distance is measured in world metres.
    sourceCoverage: (blended.sourceClampDistance ?? 0) > 1e-6
      ? "edge-clamped"
      : "native",
    sourceClampDistance: blended.sourceClampDistance ?? 0,
    heightSource: "authored-quadrant-heightmaps+smooth-world-edge-fill"
  });
}
