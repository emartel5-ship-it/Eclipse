import { TEMPERATE_FOREST_MODEL_CATALOG } from "./temperate-forest-model-catalog.js";
import { STYLIZED_FOREST_MODEL_CATALOG } from "./stylized-forest-accent-catalog.js";

/**
 * Canonical model-file slots for the Ancient Forest.
 *
 * Imported entries point to verified source models and their local texture
 * dependencies. Pending entries remain unavailable to the runtime loader.
 * Poly Haven models in this manifest are CC0.
 */
export const ANCIENT_FOREST_ASSET_MANIFEST = Object.freeze({
  ...TEMPERATE_FOREST_MODEL_CATALOG,
  ...STYLIZED_FOREST_MODEL_CATALOG,
  ancient_broadleaf_a: Object.freeze({ path: "/assets/models/forest/ancient-broadleaf-a.glb", role: "canopy", status: "pending" }),
  ancient_broadleaf_b: Object.freeze({ path: "/assets/models/forest/ancient-broadleaf-b.glb", role: "canopy", status: "pending" }),
  old_growth_conifer: Object.freeze({ path: "/assets/models/forest/old-growth-conifer.glb", role: "canopy", status: "pending" }),
  river_willow: Object.freeze({ path: "/assets/models/forest/river-willow.glb", role: "canopy", status: "pending" }),
  fern_cluster: Object.freeze({ path: "/assets/models/forest/polyhaven/fern_02/scene.gltf", role: "understory", status: "imported", sourceOnly: true, variants: ["fern_02_a", "fern_02_b", "fern_02_c", "fern_02_d"] }),
  fern_02_a: Object.freeze({ path: "/assets/models/forest/polyhaven/fern_02/scene.gltf", role: "understory", status: "imported", sourceAssetId: "fern_cluster", nodeName: "fern_02_a" }),
  fern_02_b: Object.freeze({ path: "/assets/models/forest/polyhaven/fern_02/scene.gltf", role: "understory", status: "imported", sourceAssetId: "fern_cluster", nodeName: "fern_02_b" }),
  fern_02_c: Object.freeze({ path: "/assets/models/forest/polyhaven/fern_02/scene.gltf", role: "understory", status: "imported", sourceAssetId: "fern_cluster", nodeName: "fern_02_c" }),
  fern_02_d: Object.freeze({ path: "/assets/models/forest/polyhaven/fern_02/scene.gltf", role: "understory", status: "imported", sourceAssetId: "fern_cluster", nodeName: "fern_02_d" }),
  moss_boulder: Object.freeze({ path: "/assets/models/forest/moss-boulder.glb", role: "understory", status: "pending" }),
  fallen_log: Object.freeze({ path: "/assets/models/forest/fallen-log.glb", role: "understory", status: "pending" }),
  fern_patch: Object.freeze({ path: "/assets/models/forest/fern-patch.glb", role: "understory", status: "pending" }),
  mushroom_cluster: Object.freeze({ path: "/assets/models/forest/mushroom-cluster.glb", role: "understory", status: "pending" }),
  shrub_02: Object.freeze({ path: "/assets/models/forest/polyhaven/shrub_02/scene.gltf", role: "understory", status: "imported", sourceOnly: true, variants: ["shrub_02_a", "shrub_02_b", "shrub_02_c", "shrub_02_d"] }),
  shrub_02_a: Object.freeze({ path: "/assets/models/forest/polyhaven/shrub_02/scene.gltf", role: "understory", status: "imported", sourceAssetId: "shrub_02", nodeName: "shrub_02_a" }),
  shrub_02_b: Object.freeze({ path: "/assets/models/forest/polyhaven/shrub_02/scene.gltf", role: "understory", status: "imported", sourceAssetId: "shrub_02", nodeName: "shrub_02_b" }),
  shrub_02_c: Object.freeze({ path: "/assets/models/forest/polyhaven/shrub_02/scene.gltf", role: "understory", status: "imported", sourceAssetId: "shrub_02", nodeName: "shrub_02_c" }),
  shrub_02_d: Object.freeze({ path: "/assets/models/forest/polyhaven/shrub_02/scene.gltf", role: "understory", status: "imported", sourceAssetId: "shrub_02", nodeName: "shrub_02_d" }),
  shrub_03: Object.freeze({ path: "/assets/models/forest/polyhaven/shrub_03/scene.gltf", role: "understory", status: "imported", sourceOnly: true, variants: ["shrub_03_a", "shrub_03_b", "shrub_03_c", "shrub_03_d"] }),
  shrub_03_a: Object.freeze({ path: "/assets/models/forest/polyhaven/shrub_03/scene.gltf", role: "understory", status: "imported", sourceAssetId: "shrub_03", nodeName: "shrub_03_a" }),
  shrub_03_b: Object.freeze({ path: "/assets/models/forest/polyhaven/shrub_03/scene.gltf", role: "understory", status: "imported", sourceAssetId: "shrub_03", nodeName: "shrub_03_b" }),
  shrub_03_c: Object.freeze({ path: "/assets/models/forest/polyhaven/shrub_03/scene.gltf", role: "understory", status: "imported", sourceAssetId: "shrub_03", nodeName: "shrub_03_c" }),
  shrub_03_d: Object.freeze({ path: "/assets/models/forest/polyhaven/shrub_03/scene.gltf", role: "understory", status: "imported", sourceAssetId: "shrub_03", nodeName: "shrub_03_d" }),
  shrub_04: Object.freeze({ path: "/assets/models/forest/polyhaven/shrub_04/scene.gltf", role: "understory", status: "imported" }),
  tree_stump_01: Object.freeze({ path: "/assets/models/forest/polyhaven/tree_stump_01/scene.gltf", role: "understory", status: "imported" }),
  tree_stump_02: Object.freeze({ path: "/assets/models/forest/polyhaven/tree_stump_02/scene.gltf", role: "understory", status: "imported" }),
  single_root: Object.freeze({ path: "/assets/models/forest/polyhaven/single_root/scene.gltf", role: "understory", status: "imported" }),
  nettle_plant: Object.freeze({ path: "/assets/models/forest/polyhaven/nettle_plant/scene.gltf", role: "understory", status: "imported" }),
  periwinkle_plant: Object.freeze({ path: "/assets/models/forest/polyhaven/periwinkle_plant/scene.gltf", role: "understory", status: "imported" }),
  shrub_sorrel_01: Object.freeze({ path: "/assets/models/forest/polyhaven/shrub_sorrel_01/scene.gltf", role: "understory", status: "imported" }),
  weed_plant_02: Object.freeze({ path: "/assets/models/forest/polyhaven/weed_plant_02/scene.gltf", role: "groundcover", status: "imported" }),
  dandelion_01: Object.freeze({ path: "/assets/models/forest/polyhaven/dandelion_01/scene.gltf", role: "groundcover", status: "imported" }),
  // Tevy mature broadleaf models: pinned CC0 GLBs, using LOD1 for browser streaming.
  tevy_plane_tree: Object.freeze({
    path: "https://tevy.dev/models/plane-tree/v1/lod1.glb",
    role: "canopy",
    status: "imported",
    title: "Mature plane tree",
    source: "Tevy",
    sourceUrl: "https://tevy.dev/models/plane-tree",
    license: "CC0-1.0",
    triangles: 20272,
    nominalHeightMeters: 22.46,
    artDirectionReview: "approved"
  }),
  tevy_sugar_maple: Object.freeze({
    path: "https://tevy.dev/models/sugar-maple/v1/lod1.glb",
    role: "canopy",
    status: "imported",
    title: "Mature sugar maple",
    source: "Tevy",
    sourceUrl: "https://tevy.dev/models/sugar-maple",
    license: "CC0-1.0",
    triangles: 18144,
    nominalHeightMeters: 17.57,
    artDirectionReview: "approved"
  }),
  tevy_aspen: Object.freeze({
    path: "https://tevy.dev/models/aspen/v1/lod1.glb",
    role: "canopy",
    status: "imported",
    title: "Mature aspen",
    source: "Tevy",
    sourceUrl: "https://tevy.dev/models/aspen",
    license: "CC0-1.0",
    triangles: 6126,
    nominalHeightMeters: 15.61,
    artDirectionReview: "approved"
  }),
  // Additional mature CC0 temperate canopy models. LOD1 keeps their
  // detailed geometry practical for the browser while preserving full trees.
  tevy_european_beech: Object.freeze({
    path: "https://tevy.dev/models/european-beech/v1/lod1.glb",
    role: "canopy",
    status: "imported",
    title: "Mature European beech",
    source: "Tevy",
    sourceUrl: "https://tevy.dev/models/european-beech",
    license: "CC0-1.0",
    triangles: 17674,
    nominalHeightMeters: 25.01,
    artDirectionReview: "approved"
  }),
  tevy_scots_pine: Object.freeze({
    path: "https://tevy.dev/models/scots-pine/v1/lod1.glb",
    role: "canopy",
    status: "imported",
    title: "Mature Scots pine",
    source: "Tevy",
    sourceUrl: "https://tevy.dev/models/scots-pine",
    license: "CC0-1.0",
    triangles: 11450,
    nominalHeightMeters: 20.9,
    artDirectionReview: "approved"
  }),
  tevy_norway_spruce: Object.freeze({
    path: "https://tevy.dev/models/norway-spruce/v1/lod1.glb",
    role: "canopy",
    status: "imported",
    title: "Mature Norway spruce",
    source: "Tevy",
    sourceUrl: "https://tevy.dev/models/norway-spruce",
    license: "CC0-1.0",
    triangles: 14282,
    nominalHeightMeters: 20.59,
    artDirectionReview: "approved"
  }),
  marsh_reed: Object.freeze({ path: "/assets/models/forest/marsh-reed.glb", role: "wetland", status: "pending" }),
  bog_shrub: Object.freeze({ path: "/assets/models/forest/bog-shrub.glb", role: "wetland", status: "pending" }),
  waterlogged_log: Object.freeze({ path: "/assets/models/forest/waterlogged-log.glb", role: "wetland", status: "pending" }),
  hero_tree: Object.freeze({ path: "/assets/models/forest/hero-tree.glb", role: "landmark", status: "pending" }),
  waterfall_rockwork: Object.freeze({ path: "/assets/models/forest/waterfall-rockwork.glb", role: "landmark", status: "pending" }),
  ruin_set: Object.freeze({ path: "/assets/models/forest/ruin-set.glb", role: "landmark", status: "pending" }),
  cave_dressing: Object.freeze({ path: "/assets/models/forest/cave-dressing.glb", role: "landmark", status: "pending" }),
  marsh_heart: Object.freeze({ path: "/assets/models/forest/marsh-heart.glb", role: "landmark", status: "pending" }),
  innerscene_mature_scots_pine: Object.freeze({
    path: "/assets/models/forest/candidates/innerscene-mature-scots-pine.glb",
    role: "canopy",
    status: "pending",
    title: "Mature Scots pine tree",
    source: "Innerscene — original model",
    sourceUrl: "https://www.innerscene.com/tools/library/3d-parts/mature-scots-pine-tree-280307e1",
    license: "CC0-1.0",
    nominalHeightMeters: 18,
    reportedFileSize: "2.0 MB",
    artDirectionReview: "unreviewed"
  }),
  innerscene_mature_norway_spruce: Object.freeze({
    path: "/assets/models/forest/candidates/innerscene-mature-norway-spruce.glb",
    role: "canopy",
    status: "pending",
    title: "Mature Norway spruce tree",
    source: "Innerscene — original model",
    sourceUrl: "https://www.innerscene.com/tools/library/3d-parts/mature-norway-spruce-tree-48c2566f",
    license: "CC0-1.0",
    nominalHeightMeters: 16,
    reportedFileSize: "2.0 MB",
    artDirectionReview: "unreviewed"
  }),
  innerscene_detailed_oak: Object.freeze({
    path: "/assets/models/forest/candidates/innerscene-detailed-oak.glb",
    role: "canopy",
    status: "pending",
    title: "Oak street tree — detailed leaves",
    source: "Innerscene — original model",
    sourceUrl: "https://www.innerscene.com/tools/library/3d-parts/oak-street-tree-detailed-leaves-a273fef9",
    license: "CC0-1.0",
    nominalHeightMeters: 8.6,
    reportedFileSize: "5.9 MB",
    foliageGeometry: "native mesh leaves; no alpha cards",
    artDirectionReview: "unreviewed"
  }),
  innerscene_detailed_maple: Object.freeze({
    path: "/assets/models/forest/candidates/innerscene-detailed-maple.glb",
    role: "canopy",
    status: "pending",
    title: "Maple street tree — detailed leaves",
    source: "Innerscene — original model",
    sourceUrl: "https://www.innerscene.com/tools/library/3d-parts/maple-street-tree-detailed-leaves-006cddf4",
    license: "CC0-1.0",
    nominalHeightMeters: 9.5,
    reportedFileSize: "4.6 MB",
    foliageGeometry: "native mesh leaves; no alpha cards",
    artDirectionReview: "unreviewed"
  }),
  freegameui_broadleaf_kit: Object.freeze({
    path: "/assets/models/forest/candidates/freegameui-broadleaf-tree-kit.glb",
    role: "canopy",
    status: "imported",
    title: "Nature Tree Broadleaf Kit (oak, beech, linden, birch forms)",
    source: "Free Game 3D Assets",
    sourceUrl: "https://3d.freegameui.net/en/models/nature-tree-broadleaf-kit",
    license: "CC0-1.0",
    artDirectionTier: "candidate",
    artDirectionReview: "unreviewed",
    triangles: 9201,
    bundledSourceModels: 1
  }),
  freegameui_conifer_kit: Object.freeze({
    path: "/assets/models/forest/candidates/freegameui-conifer-tree-kit.glb",
    role: "canopy",
    status: "imported",
    title: "Nature Tree Conifer Kit (spruce, Scots pine, fir forms)",
    source: "Free Game 3D Assets",
    sourceUrl: "https://3d.freegameui.net/en/models/nature-tree-conifer-kit",
    license: "CC0-1.0",
    artDirectionTier: "candidate",
    artDirectionReview: "unreviewed",
    triangles: 7018,
    bundledSourceModels: 1
  }),
  freegameui_cherry_kit: Object.freeze({
    path: "/assets/models/forest/candidates/freegameui-cherry-tree-kit.glb",
    role: "canopy",
    status: "imported",
    title: "Nature Tree Cherry Kit (four cherry forms)",
    source: "Free Game 3D Assets",
    sourceUrl: "https://3d.freegameui.net/en/models/nature-tree-cherry-kit",
    license: "CC0-1.0",
    artDirectionTier: "candidate",
    artDirectionReview: "unreviewed",
    triangles: 20617,
    bundledSourceModels: 1
  }),
  freegameui_seasonal_kit: Object.freeze({
    path: "/assets/models/forest/candidates/freegameui-seasonal-tree-kit.glb",
    role: "canopy",
    status: "imported",
    title: "Nature Tree Seasonal Kit (cherry, maple, ginkgo, willow forms)",
    source: "Free Game 3D Assets",
    sourceUrl: "https://3d.freegameui.net/en/models/nature-tree-seasonal-kit",
    license: "CC0-1.0",
    artDirectionTier: "candidate",
    artDirectionReview: "unreviewed",
    triangles: 9321,
    bundledSourceModels: 1
  })
});

export function getAncientForestAssetDefinition(assetId) {
  return ANCIENT_FOREST_ASSET_MANIFEST[assetId] ?? null;
}

export function getAncientForestAssetPath(assetId) {
  const definition = getAncientForestAssetDefinition(assetId);
  return definition?.status === "imported" ? definition.path : null;
}
