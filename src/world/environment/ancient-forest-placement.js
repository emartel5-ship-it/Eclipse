import { WORLD_REGIONS, WORLD_LANDMARKS } from "../terrain/world-layout.js";
import { TEMPERATE_FOREST_ASSET_ROLES } from "./temperate-forest-model-catalog.js";
import { STYLIZED_FOREST_ASSET_ROLES } from "./stylized-forest-accent-catalog.js";

/**
 * Authored Ancient Forest ecology plan. Coordinates are world-space metres.
 * These are placement envelopes and asset-role budgets, not rendered meshes.
 * The runtime can query them per chunk without generating the whole forest.
 */
export const FOREST_ASSET_ROLES = Object.freeze({
  canopy: Object.freeze(["ancient_broadleaf_a", "ancient_broadleaf_b", "old_growth_conifer", "river_willow", ...TEMPERATE_FOREST_ASSET_ROLES.canopy]),
  understory: Object.freeze(["fern_cluster", "moss_boulder", "fallen_log", "fern_patch", "mushroom_cluster", "shrub_02", "shrub_03", "shrub_04", "tree_stump_01", "tree_stump_02", "single_root", "nettle_plant", "periwinkle_plant", ...TEMPERATE_FOREST_ASSET_ROLES.understory]),
  wetland: Object.freeze(["marsh_reed", "bog_shrub", "waterlogged_log", "shrub_04", "single_root", "tree_stump_02", ...TEMPERATE_FOREST_ASSET_ROLES.wetland]),
  groundcover: TEMPERATE_FOREST_ASSET_ROLES.groundcover,
  deadwood: TEMPERATE_FOREST_ASSET_ROLES.deadwood,
  rock: TEMPERATE_FOREST_ASSET_ROLES.rock,
  habitat: TEMPERATE_FOREST_ASSET_ROLES.habitat,
  accent: Object.freeze(Object.values(STYLIZED_FOREST_ASSET_ROLES).flat()),
  landmark: Object.freeze(["hero_tree", "waterfall_rockwork", "ruin_set", "cave_dressing"])
});

const zones = [
  { id: "elder-grove", biome: "ancient-grove", center: [-1420, 80], radius: 230, roles: ["canopy", "understory"], species: ["ancient_broadleaf_a", "ancient_broadleaf_b", "old_growth_conifer", "fern_cluster", "shrub_03", "single_root", "nettle_plant", "periwinkle_plant", ...TEMPERATE_FOREST_ASSET_ROLES.canopy, ...TEMPERATE_FOREST_ASSET_ROLES.understory, ...TEMPERATE_FOREST_ASSET_ROLES.groundcover, ...TEMPERATE_FOREST_ASSET_ROLES.deadwood, ...TEMPERATE_FOREST_ASSET_ROLES.habitat], density: 0.72, maxInstances: 190, minSpacing: 13, priority: 10 },
  { id: "north-rootwood", biome: "rootwood", center: [-1570, 760], radius: 210, roles: ["canopy", "understory"], species: ["ancient_broadleaf_a", "old_growth_conifer", "fern_cluster", "shrub_02", "tree_stump_01", ...TEMPERATE_FOREST_ASSET_ROLES.canopy, ...TEMPERATE_FOREST_ASSET_ROLES.understory, ...TEMPERATE_FOREST_ASSET_ROLES.deadwood], density: 0.62, maxInstances: 145, minSpacing: 16, priority: 6 },
  { id: "western-mosswood", biome: "mosswood", center: [-1770, 180], radius: 190, roles: ["canopy", "understory"], species: ["ancient_broadleaf_b", "old_growth_conifer", "shrub_04", "fern_cluster", "tree_stump_02", ...TEMPERATE_FOREST_ASSET_ROLES.canopy, ...TEMPERATE_FOREST_ASSET_ROLES.understory, ...TEMPERATE_FOREST_ASSET_ROLES.groundcover, ...TEMPERATE_FOREST_ASSET_ROLES.rock], density: 0.58, maxInstances: 120, minSpacing: 17, priority: 5 },
  { id: "ranger-clearing", biome: "clearing", center: [-1120, 520], radius: 115, roles: ["understory"], species: ["fern_patch", "mushroom_cluster", "moss_boulder", "fern_cluster", "shrub_02", "shrub_03", "shrub_04", "tree_stump_01", "tree_stump_02", "single_root", "nettle_plant", "periwinkle_plant", ...TEMPERATE_FOREST_ASSET_ROLES.understory, ...TEMPERATE_FOREST_ASSET_ROLES.groundcover, ...TEMPERATE_FOREST_ASSET_ROLES.deadwood, ...TEMPERATE_FOREST_ASSET_ROLES.rock], density: 0.22, maxInstances: 38, minSpacing: 9, priority: 9, landmarkId: "ranger-clearing" },
  { id: "mossfall-basin", biome: "waterfall-basin", center: [-520, 80], radius: 155, roles: ["canopy", "understory", "landmark"], species: ["river_willow", "ancient_broadleaf_b", "fern_cluster", "shrub_02", "tree_stump_01", ...TEMPERATE_FOREST_ASSET_ROLES.canopy, ...TEMPERATE_FOREST_ASSET_ROLES.wetland, ...TEMPERATE_FOREST_ASSET_ROLES.groundcover, ...TEMPERATE_FOREST_ASSET_ROLES.rock], density: 0.48, maxInstances: 92, minSpacing: 12, priority: 9, landmarkId: "mossfall" },
  { id: "whispering-marsh", biome: "wetland", center: [-360, 760], radius: 175, roles: ["wetland", "understory"], species: ["marsh_reed", "bog_shrub", "waterlogged_log", ...TEMPERATE_FOREST_ASSET_ROLES.wetland, ...TEMPERATE_FOREST_ASSET_ROLES.groundcover, ...TEMPERATE_FOREST_ASSET_ROLES.deadwood, ...TEMPERATE_FOREST_ASSET_ROLES.habitat], density: 0.56, maxInstances: 105, minSpacing: 8, priority: 10, landmarkId: "whispering-marsh" },
  { id: "river-north-bank", biome: "riverbank", center: [-760, 1120], radius: 145, roles: ["canopy", "understory"], species: ["river_willow", "ancient_broadleaf_a", "fern_cluster", "shrub_03", "single_root", ...TEMPERATE_FOREST_ASSET_ROLES.wetland, ...TEMPERATE_FOREST_ASSET_ROLES.canopy, ...TEMPERATE_FOREST_ASSET_ROLES.groundcover], density: 0.42, maxInstances: 78, minSpacing: 11, priority: 7 },
  { id: "river-central-bank", biome: "riverbank", center: [-260, 520], radius: 115, roles: ["understory"], species: ["river_willow", "fern_cluster", "moss_boulder", "shrub_02", "tree_stump_01", ...TEMPERATE_FOREST_ASSET_ROLES.wetland, ...TEMPERATE_FOREST_ASSET_ROLES.groundcover, ...TEMPERATE_FOREST_ASSET_ROLES.deadwood], density: 0.34, maxInstances: 48, minSpacing: 10, priority: 6 },
  { id: "sunken-cavern-approach", biome: "cave-fringe", center: [-260, 520], radius: 72, roles: ["understory", "landmark"], species: ["moss_boulder", "fallen_log", "single_root", "tree_stump_01", ...TEMPERATE_FOREST_ASSET_ROLES.deadwood, ...TEMPERATE_FOREST_ASSET_ROLES.rock, ...TEMPERATE_FOREST_ASSET_ROLES.groundcover], density: 0.18, maxInstances: 22, minSpacing: 14, priority: 8 },
  { id: "old-stone-ridge", biome: "ruin-fringe", center: [-760, 310], radius: 95, roles: ["understory", "landmark"], species: ["moss_boulder", "fern_patch", "shrub_03", "shrub_04", ...TEMPERATE_FOREST_ASSET_ROLES.rock, ...TEMPERATE_FOREST_ASSET_ROLES.groundcover, ...TEMPERATE_FOREST_ASSET_ROLES.understory, ...TEMPERATE_FOREST_ASSET_ROLES.habitat], density: 0.2, maxInstances: 26, minSpacing: 12, priority: 7 },
  { id: "southern-canopy", biome: "deep-canopy", center: [-980, 1120], radius: 245, roles: ["canopy", "understory"], species: ["ancient_broadleaf_a", "old_growth_conifer", "ancient_broadleaf_b", "fern_cluster", "shrub_02", "single_root", ...TEMPERATE_FOREST_ASSET_ROLES.canopy, ...TEMPERATE_FOREST_ASSET_ROLES.understory, ...TEMPERATE_FOREST_ASSET_ROLES.groundcover], density: 0.66, maxInstances: 175, minSpacing: 15, priority: 5 }
];

export const ANCIENT_FOREST_PLACEMENT_ZONES = Object.freeze(zones.map(zone =>
  Object.freeze({ ...zone, center: Object.freeze([...zone.center]), roles: Object.freeze([...zone.roles]), species: Object.freeze([...zone.species]) })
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
  for (const zone of ANCIENT_FOREST_PLACEMENT_ZONES) {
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
    const chunkShare = coverage > 0 ? Math.max(1, Math.floor(zone.maxInstances * coverage)) : 0;
    const budget = Math.min(zone.maxInstances, chunkShare, remaining);
    if (budget <= 0) continue;
    selected.push(Object.freeze({ ...zone, budget, coverage }));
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
