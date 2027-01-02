import { WORLD_REGIONS, WORLD_LANDMARKS } from "../terrain/world-layout.js";
import { TEMPERATE_FOREST_ASSET_ROLES } from "./temperate-forest-model-catalog.js";

/**
 * Authored Ancient Forest ecology plan. Coordinates are world-space metres.
 * These are placement envelopes and asset-role budgets, not rendered meshes.
 * The runtime can query them per chunk without generating the whole forest.
 */
export const FOREST_ASSET_ROLES = Object.freeze({
  canopy: Object.freeze(["tevy_plane_tree", "tevy_sugar_maple", "tevy_aspen", "tevy_european_beech", "tevy_scots_pine", "tevy_norway_spruce", "ancient_broadleaf_a", "ancient_broadleaf_b", "old_growth_conifer", "river_willow", ...TEMPERATE_FOREST_ASSET_ROLES.canopy]),
  understory: Object.freeze(["fern_cluster", "moss_boulder", "fallen_log", "fern_patch", "mushroom_cluster", "shrub_02", "shrub_03", "shrub_04", "tree_stump_01", "tree_stump_02", "single_root", "nettle_plant", "periwinkle_plant", "shrub_sorrel_01", ...TEMPERATE_FOREST_ASSET_ROLES.understory]),
  wetland: Object.freeze(["marsh_reed", "bog_shrub", "waterlogged_log", "shrub_04", "single_root", "tree_stump_02", ...TEMPERATE_FOREST_ASSET_ROLES.wetland]),
  groundcover: Object.freeze([...TEMPERATE_FOREST_ASSET_ROLES.groundcover, "weed_plant_02", "dandelion_01"]),
  deadwood: TEMPERATE_FOREST_ASSET_ROLES.deadwood,
  rock: TEMPERATE_FOREST_ASSET_ROLES.rock,
  habitat: TEMPERATE_FOREST_ASSET_ROLES.habitat,
  landmark: Object.freeze(["hero_tree", "waterfall_rockwork", "ruin_set", "cave_dressing"])
});

const zones = [
  { id: "elder-grove", biome: "ancient-grove", center: [-1420, 80], radius: 230, roles: ["canopy","understory","groundcover"], species: ["ecology_temperate_forest_ecology_english_oak_veteran_895182f9","ecology_temperate_forest_ecology_beech_mature_1df9a3cf","ecology_temperate_forest_ecology_hazel_shrub_young_2aa5af26","ecology_temperate_forest_ecology_holly_mature_128f3ca9","ecology_temperate_forest_ecology_bluebell_carpet_89700229","ecology_temperate_forest_ecology_moss_mound_98189798","fern_cluster","shrub_sorrel_01"], density: 0.72, maxInstances: 190, minSpacing: 13, priority: 10 },
  { id: "north-rootwood", biome: "rootwood", center: [-1570, 760], radius: 210, roles: ["canopy","understory","groundcover","deadwood"], species: ["ecology_temperate_forest_ecology_silver_birch_mature_c3711d50","ecology_temperate_forest_ecology_norway_spruce_mature_770657d8","ecology_temperate_forest_ecology_beech_mature_1df9a3cf","ecology_temperate_forest_ecology_birch_sapling_group_6b8742c1","ecology_temperate_forest_ecology_spruce_seedling_group_ec5eb655","ecology_temperate_forest_ecology_bilberry_mound_ecaa338c","ecology_temperate_forest_ecology_fallen_birch_log_mossy_b18dee7a","weed_plant_02"], density: 0.62, maxInstances: 145, minSpacing: 16, priority: 6 },
  { id: "western-mosswood", biome: "mosswood", center: [-1770, 180], radius: 190, roles: ["canopy","understory","groundcover","deadwood","rock"], species: ["ecology_temperate_forest_ecology_scots_pine_veteran_b5e9e504","ecology_temperate_forest_ecology_english_oak_veteran_895182f9","ecology_temperate_forest_ecology_silver_birch_mature_c3711d50","ecology_temperate_forest_ecology_heather_clump_d5cb5570","ecology_temperate_forest_ecology_bilberry_mound_ecaa338c","ecology_temperate_forest_ecology_moss_mound_98189798","ecology_temperate_forest_ecology_granite_boulder_mossy_4f320faf","ecology_temperate_forest_ecology_fallen_birch_log_mossy_b18dee7a"], density: 0.58, maxInstances: 120, minSpacing: 17, priority: 5 },
  { id: "ranger-clearing", biome: "clearing", center: [-1120, 520], radius: 115, roles: ["understory","groundcover","deadwood"], species: ["ecology_temperate_forest_ecology_bluebell_carpet_89700229","ecology_temperate_forest_ecology_foxglove_group_2306d84d","ecology_temperate_forest_ecology_wood_anemone_carpet_b59e5c2d","ecology_temperate_forest_ecology_moss_mound_98189798","fern_cluster","shrub_03","tree_stump_01","dandelion_01"], density: 0.78, maxInstances: 72, minSpacing: 8, priority: 17, landmarkId: "ranger-clearing" },
  // A separate canopy/understory ring frames the clearing without planting
  // mature trees through its open central meadow.
  { id: "ranger-clearing-canopy-ring", biome: "ancient-grove-edge", center: [-1120, 520], radius: 180, innerRadius: 26, roles: ["canopy"], species: ["tevy_plane_tree","tevy_sugar_maple","tevy_aspen","tevy_european_beech","tevy_scots_pine","tevy_norway_spruce"], density: 1, maxInstances: 360, minSpacing: 8, radialBias: 4, roleSpacingOverrides: { canopy: 6.5 }, priority: 16, landmarkId: "ranger-clearing" },
  { id: "ranger-clearing-understory-ring", biome: "ancient-grove-edge", center: [-1120, 520], radius: 118, innerRadius: 22, roles: ["understory","groundcover"], species: ["fern_02_b","fern_02_c","shrub_03_a","shrub_sorrel_01","dandelion_01","weed_plant_02"], density: 1, maxInstances: 240, minSpacing: 8, radialBias: 1.15, priority: 14, roleWeights: { understory: 2.4, groundcover: 1.2 }, landmarkId: "ranger-clearing" },
  { id: "mossfall-basin", biome: "waterfall-basin", center: [-520, 80], radius: 155, roles: ["canopy","wetland","understory","groundcover","rock"], species: ["ecology_temperate_forest_ecology_common_alder_mature_9ee793ad","ecology_temperate_forest_ecology_white_willow_mature_7dfd213b","ecology_temperate_forest_ecology_wood_sedge_clump_9f0b2abd","ecology_temperate_forest_ecology_stream_cobble_bed_89a5b491","ecology_temperate_forest_ecology_granite_boulder_mossy_4f320faf","ecology_temperate_forest_ecology_moss_mound_98189798","shrub_03","fern_cluster"], density: 0.48, maxInstances: 92, minSpacing: 12, priority: 9, landmarkId: "mossfall" },
  { id: "whispering-marsh", biome: "wetland", center: [-360, 760], radius: 175, roles: ["wetland","understory","groundcover","deadwood","habitat"], species: ["ecology_temperate_forest_ecology_common_alder_mature_9ee793ad","ecology_temperate_forest_ecology_white_willow_mature_7dfd213b","ecology_temperate_forest_ecology_goat_willow_shrub_tree_c0a3f369","ecology_temperate_forest_ecology_wood_sedge_clump_9f0b2abd","ecology_temperate_forest_ecology_rosebay_willowherb_group_79db88cf","ecology_temperate_forest_ecology_woodland_pool_34916ba2","ecology_temperate_forest_ecology_fallen_birch_log_mossy_b18dee7a","shrub_04"], density: 0.56, maxInstances: 105, minSpacing: 8, priority: 10, landmarkId: "whispering-marsh" },
  { id: "river-north-bank", biome: "riverbank", center: [-760, 1120], radius: 145, roles: ["canopy","wetland","understory","groundcover","rock"], species: ["ecology_temperate_forest_ecology_white_willow_mature_7dfd213b","ecology_temperate_forest_ecology_common_alder_mature_9ee793ad","ecology_temperate_forest_ecology_crack_willow_pollard_41b030b4","ecology_temperate_forest_ecology_wood_sedge_clump_9f0b2abd","ecology_temperate_forest_ecology_stream_cobble_bed_89a5b491","ecology_temperate_forest_ecology_bracken_clump_15ed29ef","shrub_03","fern_cluster"], density: 0.42, maxInstances: 78, minSpacing: 11, priority: 7 },
  { id: "river-central-bank", biome: "riverbank", center: [-260, 520], radius: 115, roles: ["wetland","understory","groundcover","rock","deadwood"], species: ["ecology_temperate_forest_ecology_goat_willow_shrub_tree_c0a3f369","ecology_temperate_forest_ecology_wood_sedge_clump_9f0b2abd","ecology_temperate_forest_ecology_stream_cobble_bed_89a5b491","ecology_temperate_forest_ecology_moss_mound_98189798","ecology_temperate_forest_ecology_fallen_oak_trunk_075cb5b3","ecology_temperate_forest_ecology_bracken_clump_15ed29ef","shrub_02","fern_cluster"], density: 0.34, maxInstances: 48, minSpacing: 10, priority: 6 },
  { id: "sunken-cavern-approach", biome: "cave-fringe", center: [-260, 520], radius: 72, roles: ["understory","deadwood","rock","groundcover"], species: ["ecology_temperate_forest_ecology_fallen_oak_trunk_075cb5b3","ecology_temperate_forest_ecology_fallen_birch_log_mossy_b18dee7a","ecology_temperate_forest_ecology_granite_boulder_mossy_4f320faf","ecology_temperate_forest_ecology_moss_mound_98189798","ecology_temperate_forest_ecology_ivy_clad_stem_28ae1e59","ecology_temperate_forest_ecology_stream_cobble_bed_89a5b491","single_root","tree_stump_01"], density: 0.18, maxInstances: 22, minSpacing: 14, priority: 8 },
  { id: "old-stone-ridge", biome: "ruin-fringe", center: [-760, 310], radius: 95, roles: ["understory","groundcover","rock","deadwood"], species: ["ecology_temperate_forest_ecology_granite_boulder_mossy_4f320faf","ecology_temperate_forest_ecology_stream_cobble_bed_89a5b491","ecology_temperate_forest_ecology_moss_mound_98189798","ecology_temperate_forest_ecology_ivy_clad_stem_28ae1e59","ecology_temperate_forest_ecology_fallen_oak_trunk_075cb5b3","ecology_temperate_forest_ecology_bilberry_mound_ecaa338c","shrub_03","fern_cluster"], density: 0.2, maxInstances: 26, minSpacing: 12, priority: 7 },
  { id: "southern-canopy", biome: "deep-canopy", center: [-980, 1120], radius: 245, roles: ["canopy","understory","groundcover"], species: ["ecology_temperate_forest_ecology_beech_mature_1df9a3cf","ecology_temperate_forest_ecology_common_ash_mature_0ef032d4","ecology_temperate_forest_ecology_hornbeam_mature_6e37a40c","ecology_temperate_forest_ecology_sweet_chestnut_mature_658d33fe","ecology_temperate_forest_ecology_holly_sapling_clump_680f5dfe","ecology_temperate_forest_ecology_oak_sapling_18213f91","ecology_temperate_forest_ecology_wood_anemone_carpet_b59e5c2d","ecology_temperate_forest_ecology_bracken_clump_15ed29ef"], density: 0.66, maxInstances: 175, minSpacing: 15, priority: 5 },

  // Western and northern expansion: these authored sectors fill the large
  // gaps between the original landmark-focused ecology envelopes.
  { id: "western-pine-slope", biome: "pine-slope", center: [-1740, -120], radius: 175, roles: ["canopy","understory","groundcover","rock","deadwood"], species: ["ecology_temperate_forest_ecology_scots_pine_veteran_b5e9e504","ecology_temperate_forest_ecology_silver_birch_mature_c3711d50","ecology_temperate_forest_ecology_heather_clump_d5cb5570","ecology_temperate_forest_ecology_bilberry_mound_ecaa338c","ecology_temperate_forest_ecology_granite_boulder_mossy_4f320faf","ecology_temperate_forest_ecology_fallen_birch_log_mossy_b18dee7a","fern_cluster"], density: 0.64, maxInstances: 132, minSpacing: 15, priority: 5 },
  // Talus is placed on the gentler apron immediately below nearby steep ground.
  { id: "western-cliff-talus", biome: "highland-foothill", center: [-1655, -85], radius: 92, roles: ["rock"], species: ["ecology_temperate_forest_ecology_granite_boulder_mossy_4f320faf"], density: 0.82, maxInstances: 54, minSpacing: 8, priority: 8 },
  // Stream cobbles and mossy boulders use reviewed imported assets at the Mossfall water edge.
  { id: "mossfall-shoreline-stones", biome: "riverbank", center: [-520, 80], radius: 118, roles: ["rock"], species: ["ecology_temperate_forest_ecology_stream_cobble_bed_89a5b491","ecology_temperate_forest_ecology_granite_boulder_mossy_4f320faf"], density: 0.74, maxInstances: 68, minSpacing: 7, priority: 11 },
  { id: "north-birch-hollow", biome: "birch-hollow", center: [-1260, -500], radius: 185, roles: ["canopy","understory","groundcover","deadwood"], species: ["ecology_temperate_forest_ecology_silver_birch_mature_c3711d50","ecology_temperate_forest_ecology_beech_mature_1df9a3cf","ecology_temperate_forest_ecology_birch_sapling_group_6b8742c1","ecology_temperate_forest_ecology_spruce_seedling_group_ec5eb655","ecology_temperate_forest_ecology_bilberry_mound_ecaa338c","ecology_temperate_forest_ecology_moss_mound_98189798","ecology_temperate_forest_ecology_fallen_birch_log_mossy_b18dee7a"], density: 0.66, maxInstances: 142, minSpacing: 14, priority: 6 },
  { id: "north-east-root-canopy", biome: "root-canopy", center: [-650, -470], radius: 170, roles: ["canopy","understory","groundcover","rock"], species: ["ecology_temperate_forest_ecology_english_oak_veteran_895182f9","ecology_temperate_forest_ecology_common_ash_mature_0ef032d4","ecology_temperate_forest_ecology_hornbeam_mature_6e37a40c","ecology_temperate_forest_ecology_holly_sapling_clump_680f5dfe","ecology_temperate_forest_ecology_bracken_clump_15ed29ef","ecology_temperate_forest_ecology_moss_mound_98189798","ecology_temperate_forest_ecology_granite_boulder_mossy_4f320faf"], density: 0.68, maxInstances: 138, minSpacing: 14, priority: 6 },
  { id: "eastern-river-wood", biome: "river-wood", center: [-185, 430], radius: 135, roles: ["canopy","wetland","understory","groundcover","rock"], species: ["ecology_temperate_forest_ecology_common_alder_mature_9ee793ad","ecology_temperate_forest_ecology_white_willow_mature_7dfd213b","ecology_temperate_forest_ecology_goat_willow_shrub_tree_c0a3f369","ecology_temperate_forest_ecology_wood_sedge_clump_9f0b2abd","ecology_temperate_forest_ecology_stream_cobble_bed_89a5b491","ecology_temperate_forest_ecology_bracken_clump_15ed29ef","fern_cluster"], density: 0.52, maxInstances: 96, minSpacing: 10, priority: 7 },
  { id: "south-west-oldwood", biome: "oldwood", center: [-1740, 1030], radius: 165, roles: ["canopy","understory","groundcover","deadwood"], species: ["ecology_temperate_forest_ecology_english_oak_veteran_895182f9","ecology_temperate_forest_ecology_beech_mature_1df9a3cf","ecology_temperate_forest_ecology_hazel_shrub_young_2aa5af26","ecology_temperate_forest_ecology_holly_mature_128f3ca9","ecology_temperate_forest_ecology_bluebell_carpet_89700229","ecology_temperate_forest_ecology_fallen_oak_trunk_075cb5b3","ecology_temperate_forest_ecology_moss_mound_98189798"], density: 0.66, maxInstances: 128, minSpacing: 14, priority: 6 },
  { id: "southern-beechwood", biome: "beechwood", center: [-1320, 1190], radius: 175, roles: ["canopy","understory","groundcover","habitat"], species: ["ecology_temperate_forest_ecology_beech_mature_1df9a3cf","ecology_temperate_forest_ecology_common_ash_mature_0ef032d4","ecology_temperate_forest_ecology_sweet_chestnut_mature_658d33fe","ecology_temperate_forest_ecology_holly_sapling_clump_680f5dfe","ecology_temperate_forest_ecology_oak_sapling_18213f91","ecology_temperate_forest_ecology_wood_anemone_carpet_b59e5c2d","ecology_temperate_forest_ecology_bracken_clump_15ed29ef","dandelion_01"], density: 0.7, maxInstances: 145, minSpacing: 14, priority: 6 },
  { id: "south-river-wetwood", biome: "wetwood", center: [-620, 1190], radius: 155, roles: ["canopy","wetland","understory","groundcover","deadwood"], species: ["ecology_temperate_forest_ecology_white_willow_mature_7dfd213b","ecology_temperate_forest_ecology_common_alder_mature_9ee793ad","ecology_temperate_forest_ecology_crack_willow_pollard_41b030b4","ecology_temperate_forest_ecology_wood_sedge_clump_9f0b2abd","ecology_temperate_forest_ecology_rosebay_willowherb_group_79db88cf","ecology_temperate_forest_ecology_fallen_birch_log_mossy_b18dee7a","shrub_04"], density: 0.62, maxInstances: 122, minSpacing: 10, priority: 7 }

];

export const ANCIENT_FOREST_PLACEMENT_ZONES = Object.freeze(zones.map(zone =>
  Object.freeze({ ...zone, center: Object.freeze([...zone.center]), roles: Object.freeze([...zone.roles]), species: Object.freeze([...zone.species]), ...(zone.roleWeights ? { roleWeights: Object.freeze({ ...zone.roleWeights }) } : {}) })
));

export const ANCIENT_FOREST_HERO_SITES = Object.freeze([
  Object.freeze({ id: "elder-tree-site", asset: "hero_tree", x: -1420, z: 80, landmarkId: "elder-tree", keepClearRadius: 34 }),
  Object.freeze({ id: "ranger-camp-site", asset: "ruin_set", x: -1120, z: 520, landmarkId: "ranger-clearing", keepClearRadius: 22 }),
  Object.freeze({ id: "mossfall-rockwork-site", asset: "waterfall_rockwork", x: -520, z: 80, landmarkId: "mossfall", keepClearRadius: 28 }),
  Object.freeze({ id: "marsh-heart-site", asset: "marsh_heart", x: -360, z: 760, landmarkId: "whispering-marsh", keepClearRadius: 24 })
]);

const forestRegion = WORLD_REGIONS.find(region => region.id === "ancient-forest");

/** Inclusive AABB query; output order and budgets are stable across calls. */
export function getAncientForestPlacementPlan(bounds, { maxInstances = Infinity } = {}) {
  if (!bounds || !["minX", "maxX", "minZ", "maxZ"].every(key => Number.isFinite(bounds[key])) ||
      bounds.minX > bounds.maxX || bounds.minZ > bounds.maxZ ||
      !(maxInstances === Infinity || (Number.isInteger(maxInstances) && maxInstances >= 0))) {
    return { zones: [], heroSites: [], instanceBudget: 0 };
  }

  let remaining = maxInstances;
  const selected = [];
  // Allocate constrained chunk budgets to the most important authored sites
  // first. This also ensures hero landmark framing is not starved by broad,
  // lower-priority ecology zones that happen to appear earlier in the catalog.
  const prioritizedZones = ANCIENT_FOREST_PLACEMENT_ZONES
    .map((zone, index) => ({ zone, index }))
    .sort((a, b) => (b.zone.priority ?? 0) - (a.zone.priority ?? 0) || a.index - b.index);
  for (const { zone } of prioritizedZones) {
    const [x, z] = zone.center;
    const intersects = x + zone.radius >= bounds.minX && x - zone.radius <= bounds.maxX &&
      z + zone.radius >= bounds.minZ && z - zone.radius <= bounds.maxZ;
    if (!intersects || remaining <= 0) continue;
    // Allocate this zone's authored budget to the portion of its bounding
    // envelope covered by this chunk. Returning the full zone cap from every
    // intersecting chunk would multiply the forest's intended instance count.
    const overlapWidth = Math.max(0, Math.min(x + zone.radius, bounds.maxX) - Math.max(x - zone.radius, bounds.minX));
    const overlapDepth = Math.max(0, Math.min(z + zone.radius, bounds.maxZ) - Math.max(z - zone.radius, bounds.minZ));
    const envelopeArea = (zone.radius * 2) ** 2;
    const coverage = (overlapWidth * overlapDepth) / envelopeArea;
    // Density is an authored ecology control, not decorative metadata.
    // maxInstances remains a hard ceiling; density sets the intended full-zone
    // population before this chunk receives its proportional share.
    const density = Number.isFinite(zone.density) ? Math.min(1, Math.max(0, zone.density)) : 1;
    const targetInstances = Math.max(1, Math.floor(zone.maxInstances * density));
    const chunkShare = coverage > 0 ? Math.max(1, Math.floor(targetInstances * coverage)) : 0;
    const budget = Math.min(targetInstances, chunkShare, remaining);
    if (budget <= 0) continue;
    selected.push(Object.freeze({ ...zone, density, targetInstances, budget, coverage }));
    remaining -= budget;
  }

  const heroSites = ANCIENT_FOREST_HERO_SITES.filter(site =>
    site.x >= bounds.minX && site.x <= bounds.maxX && site.z >= bounds.minZ && site.z <= bounds.maxZ
  );

  return Object.freeze({
    zones: Object.freeze(selected),
    heroSites: Object.freeze(heroSites),
    instanceBudget: selected.reduce((sum, zone) => sum + zone.budget, 0)
  });
}

export function isAncientForestWorldPoint(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z) || !forestRegion) return false;
  const points = forestRegion.outline;
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, zi] = points[i];
    const [xj, zj] = points[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside || WORLD_LANDMARKS.some(mark => mark.region === "ancient-forest" && Math.hypot(x - mark.x, z - mark.z) < 0.001);
}
