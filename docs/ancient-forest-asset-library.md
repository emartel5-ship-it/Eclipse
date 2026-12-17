# Ancient Forest asset library

## Art target

Build a library of **at least 120 distinct source models** for the Ancient Forest. The target is intentionally much larger than the first import batch.

| Asset family | Target |
|---|---:|
| Mature canopy trees, saplings, dead trees and wetland trees | 24 |
| Shrubs and understory plants | 22 |
| Ferns and broad-leaf herbaceous plants | 20 |
| Flowers, grasses and low groundcover | 16 |
| Mosses, lichens and fungi | 12 |
| Fallen trunks, roots and stumps | 12 |
| Wetland and river-edge plants | 8 |
| Distinctive natural rocks and forest-floor set dressing | 6 |
| **Total** | **120** |

## What counts as a distinct model

- Each count must be a genuinely different source model with its own geometry.
- A colour change, scale change, material swap, LOD, or repeated instance does **not** count as another model.
- A multi-part source asset counts as one model asset unless its parts are independently authored and imported as separate models.
- Hero trees and major landmarks should be selected for their silhouette and identity, not just to fill the count.

## Performance rules

- The asset library is not loaded all at once. Models are requested by terrain chunk and ecological zone.
- Repeated small plants use instancing and sensible distance-based LODs.
- Very dense source meshes must be simplified or reserved for rare close-up landmarks before broad placement.
- Keep texture resolution appropriate to screen coverage; do not ship 8K maps for tiny ground plants.
- Never mark a manifest entry as imported until the model file, dependencies and license have been checked.

## First verified batch

The first import batches are adding distinct Poly Haven CC0 models for ferns, shrubs, flowering groundcover, nettles, roots and deadwood. These are useful understory and forest-floor assets, not a finished canopy collection. The next major asset milestone is a varied set of real canopy trees, followed by wetland plants, fungi, flowers and additional forest-floor species.

See [ASSET_CREDITS.md](../ASSET_CREDITS.md) for source records.


## Additional candidate library

A second, cohesive collection is being added: 112 separate GLB models from the 3DAssets.dev "Forest Trees and Woodland Plants" pack. Its published inventory reports 237,837 triangles and approximately 11.9 MB total, making it a practical low-poly candidate for a Chromebook-friendly forest. The source explicitly discloses AI generation for all 112 models. Keep that provenance visible and review the silhouettes/material palette before treating the pack as final art direction.

The collection is stored as separate GLB files and grouped by ecological role. The runtime should select a small subset of species per terrain chunk; it must never load all 112 models into one scene at once.


## Separate stylized accent library

A second 48-model CC0 nature kit is imported separately: 20 tree/stump forms, 8 shrubs/bushes, 10 ground plants and 10 rocks. Its separate assembled starter scene is not counted as an individual model. Its style is intentionally more rounded and saturated than the main temperate-ecology collection. It is available as an accent palette, but the main forest placement system does not scatter it into the core biomes automatically. A dedicated clearing or magical sub-area can use it after the look is reviewed in context.


## Current verified inventory

- **108** individual models in the main temperate-ecology collection: 76 currently classified as canopy, understory, wetland or groundcover, with the remainder assigned to deadwood, rock or habitat dressing.
- **48** individual models in the separate stylized accent collection: 33 currently classified as canopy, understory or groundcover; the rest are deadwood, rocks or habitat details.
- **12** Poly Haven models: 9 vegetation models and 3 deadwood/root models.

That gives **168 imported source models in total**, including **118 distinct models assigned to vegetation roles**. The 48-model accent collection remains separate from the main ecology palette so its chunkier, more saturated look is not scattered randomly through the primary biomes.


## Additional groundcover batch

A further three Poly Haven CC0 models are queued for verified import: Shrub Sorrel 01, Weed Plant 02 and Dandelion 01. They add distinct leaf silhouettes and flowering groundcover rather than more near-identical canopy trees. The importer now prefers 1K glTF exports for new Poly Haven models to limit transfer size and runtime texture cost. They are added to selected temperate woodland and clearing palettes only; the full source inventory is not loaded into every chunk.


## Realism review and Poly Haven tree audit

The 108-model 3DAssets.dev collection is now explicitly tagged in the generated catalog as **candidate / unreviewed**. Its AI-generated provenance remains visible. These models may support early ecology prototyping, but none is counted as visually approved final art until its actual silhouette, materials and textures have been inspected in context.

A first source audit of Poly Haven's temperate conifers found six promising candidates: Fir Tree 01, Pine Tree 01, Fir Sapling, Pine Sapling Small, Pine Sapling Medium and Fir Sapling Medium. Their models are handcrafted and CC0, but several are extremely dense and their full source downloads are large. They are recorded separately in `polyhaven-forest-tree-candidates.js`; none is marked runtime-ready or inserted into the live forest placement system.

The next technical gate is to obtain the glTF exports, inspect their lower LODs and texture dependencies, generate browser-friendly variants where the license and source structure permit, and measure draw calls, memory and frame time before approving any broad placement. High-detail originals should be reserved for close-up/hero use only if profiling supports them.

Poly Haven tree source pages:
- https://polyhaven.com/a/fir_tree_01
- https://polyhaven.com/a/pine_tree_01
- https://polyhaven.com/a/fir_sapling
- https://polyhaven.com/a/pine_sapling_small
- https://polyhaven.com/a/pine_sapling_medium
- https://polyhaven.com/a/fir_sapling_medium

Poly Haven license: https://polyhaven.com/license (CC0).


## Ecological density now drives placement budgets

Each authored forest zone's `density` value now scales its full-zone target population. `maxInstances` remains the strict upper ceiling, and chunk queries receive a proportional share of that density-adjusted target. The deterministic instance generator uses the same target when generating cached zone candidates. This makes the authored differences between a relatively open clearing, a wetland edge and a dense old-growth pocket affect actual placement rather than merely sitting as unused metadata. All placements remain constrained by the authored ecological zones, forest boundary, hero-site clearances and role-aware spacing.

## Canopy-tree diversity audit

The current 108-model temperate-ecology candidate catalog contains **21 models assigned to the canopy role**, representing **17 named tree species**: English oak, sycamore, sweet chestnut, field maple, wild cherry, common beech, common ash, small-leaved lime, hornbeam, silver birch, aspen, rowan, Norway spruce, Douglas fir, European larch, Scots pine and yew. The oak, wild cherry and Scots pine entries include distinct forms or life-stage/appearance variants; hornbeam also has a pollarded form.

This is a source-catalog count, **not 21 approved final tree models**. All 108 models in this collection are AI-generated candidates and remain visually unreviewed. They must be inspected for believable species silhouettes, bark, branch structure, foliage, scale and texture quality before being approved for the main forest. The separate Poly Haven tree candidates are additional possible sources, but none is runtime-ready yet. The forest's final canopy library must contain multiple visibly distinct species and forms; it must never rely on one tree model repeated at different scales.


## Runtime art-direction gate

The main Ancient Forest instance planner now excludes catalog entries explicitly tagged `artDirectionReview: "unreviewed"` by default, even when their files are imported and their source license is valid. This prevents the AI-generated 3DAssets.dev candidate pack from silently becoming final forest art before its silhouettes, materials and species accuracy have been inspected. Developers can opt into those candidates for controlled comparison with `allowUnreviewedCandidates: true`; this is an explicit development override, not the default game path.

This gate does **not** mean the final realistic canopy is complete. The current Poly Haven imports are primarily shrubs, ferns, groundcover, roots and stumps; the six Poly Haven tree sources remain candidates pending LOD and runtime optimization. A reviewed, realistic multi-species canopy library is still a major outstanding milestone.


## Mature-tree acquisition audit

Poly Haven currently lists 13 assets in its Nature / Trees category. This is a useful human-made CC0 source, but it is not enough by itself to provide the full range of temperate broadleaf, conifer, wetland and veteran-tree silhouettes required by the Ancient Forest. The list includes temperate conifers and saplings alongside island/coastal and quiver-tree forms that need ecological review before selection.

ECLIPSE now has a download-manifest audit for all 13 tree candidates. It compares every available GLTF resolution using the model archive **plus all declared dependencies**, ranks complete packages by actual byte size, and identifies options under a 50 MiB transfer budget. It does not download or approve any tree automatically. A budget-qualified package still requires visual review, geometry/LOD inspection, texture checks and in-game profiling before it can enter the forest.


## Broadleaf canopy source candidate

A separate CC0 source has been identified for a compact broadleaf kit: **Nature Tree Broadleaf Kit** from Free Game 3D Assets. Its published GLB is 8.4 MB with 9,198 triangles, 12 meshes, five materials and 15 textures up to 1K. The listing describes oak, beech, linden and birch; its preview shows four different tree forms together. The package is one bundled GLB, so it counts as **one source kit**, not four independently verified models. The GLB has now been downloaded into the project candidate directory and registered in the asset manifest. It remains unreviewed and excluded from default forest placement; the bundled tree forms still need individual visual and in-engine review.

The audit workflow downloads the public GLBs in CI, validates each GLB 2.0 container, records actual byte sizes, mesh/node/material/texture counts and triangle estimates, and rejects external file dependencies. It stores the models in a review-only candidate directory and marks their manifest entries as imported but art-unreviewed. The default placement planner continues to exclude them. A successful package audit still does not replace in-engine visual review or performance testing.

Source: https://3d.freegameui.net/en/models/nature-tree-broadleaf-kit (CC0 1.0).


## Additional Free Game 3D tree-kit candidates

Three additional CC0 1.0 kits have been identified alongside the broadleaf kit: a conifer kit (spruce, Scots pine and fir), a cherry kit, and a seasonal kit (cherry blossom, Japanese maple, ginkgo and weeping willow). The conifer kit is the most direct fit for the Ancient Forest's evergreen ecology. The cherry and seasonal kits should be considered for carefully authored ornamental groves or river edges, not scattered indiscriminately through temperate old-growth zones.

The audit downloads each GLB, validates its GLB 2.0 container, records actual bytes and mesh/node/material/texture counts, estimates triangles from accessors, and rejects external dependencies. Each bundled GLB counts as one source asset; the number of named species in its description is not treated as an equal number of independent imported models. All four kits remain unreviewed candidates and are excluded from default forest placement.

Sources:
- https://3d.freegameui.net/en/models/nature-tree-broadleaf-kit
- https://3d.freegameui.net/en/models/nature-tree-conifer-kit
- https://3d.freegameui.net/en/models/nature-tree-cherry-kit
- https://3d.freegameui.net/en/models/nature-tree-seasonal-kit
