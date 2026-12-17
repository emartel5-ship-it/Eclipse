# ECLIPSE asset credits

## Poly Haven — CC0

The following source models were imported for the Ancient Forest. Poly Haven releases its assets under CC0; attribution is optional, but the source records are retained here for provenance.

| Imported model | Source asset ID | Source |
|---|---|---|
| Fern 02 | `fern_02` | https://polyhaven.com/a/fern_02 |
| Shrub 02 | `shrub_02` | https://polyhaven.com/a/shrub_02 |
| Shrub 03 | `shrub_03` | https://polyhaven.com/a/shrub_03 |
| Shrub 04 | `shrub_04` | https://polyhaven.com/a/shrub_04 |
| Tree Stump 01 | `tree_stump_01` | https://polyhaven.com/a/tree_stump_01 |
| Tree Stump 02 | `tree_stump_02` | https://polyhaven.com/a/tree_stump_02 |
| Single Root | `single_root` | https://polyhaven.com/a/single_root |
| Nettle Plant | `nettle_plant` | https://polyhaven.com/a/nettle_plant |
| Periwinkle Plant | `periwinkle_plant` | https://polyhaven.com/a/periwinkle_plant |

License reference: https://polyhaven.com/license

This list records source provenance; it does not imply that every asset is already placed in the live game scene.


## 3DAssets.dev — Forest Trees and Woodland Plants

A separate 112-model temperate forest ecology collection is being imported as a candidate library. The pack page declares CC0 1.0 and discloses that all 112 models are AI-generated; this provenance is retained in the generated model catalog. The collection is compact (about 11.9 MB and 237,837 triangles according to its published manifest) and includes mature/young tree forms, understorey, deadwood, fungi and rock/ground details.

Source pack: https://3dassets.dev/packs/temperate-forest-ecology
Machine-readable inventory: https://3dassets.dev/api/v1/packs/temperate-forest-ecology
License: https://creativecommons.org/publicdomain/zero/1.0/

The collection is treated as an additional candidate art library. It is not automatically assumed to replace the more detailed Poly Haven assets or the authored hero landmarks.


## 3DAssets.dev — Stylized Trees and Rocks Kit

A separate accent collection adds 48 standalone CC0 GLB nature models: 20 tree/stump forms, 8 shrubs and bushes, 10 ground plants and 10 rocks. The pack also contains one assembled starter scene, which is deliberately excluded from the model count. The pack reports 32,610 triangles and about 1.6 MB across its entries. It discloses AI generation for all 49 pack entries (Muse Spark via T3 Code).

Source pack: https://3dassets.dev/packs/stylized-trees-and-rocks-kit
Machine-readable inventory: https://3dassets.dev/api/v1/packs/stylized-trees-and-rocks-kit
License: https://creativecommons.org/publicdomain/zero/1.0/

This set uses chunkier rounded silhouettes and more saturated flat colours than the main temperate-ecology library. It is kept as a separate accent collection and is not automatically mixed into the primary forest zones.


## Additional Poly Haven woodland groundcover

Three more individual CC0 models are being added to the candidate library, using the 1K glTF exports to keep the asset payload appropriate for a browser game:

| Imported model | Source asset ID | Source |
|---|---|---|
| Shrub Sorrel 01 | `shrub_sorrel_01` | https://polyhaven.com/a/shrub_sorrel_01 |
| Weed Plant 02 | `weed_plant_02` | https://polyhaven.com/a/weed_plant_02 |
| Dandelion 01 | `dandelion_01` | https://polyhaven.com/a/dandelion_01 |

All three are published by Poly Haven under CC0. The importer validates each download and its local glTF dependencies before the manifest is marked imported.

## Poly Haven — forest terrain textures (CC0)

Four 1K JPG PBR texture sets are imported for the Ancient Forest. Each set includes albedo/diffuse, OpenGL normal, roughness and ambient-occlusion maps. The local files are used at runtime; the source URLs below are retained for provenance.

| Texture set | Poly Haven asset | Author |
|---|---|---|
| Forest Floor | https://polyhaven.com/a/forest_floor | eye-candy.xyz |
| Forest Ground 01 | https://polyhaven.com/a/forrest_ground_01 | Rob Tuytel |
| Brown Mud Leaves 01 | https://polyhaven.com/a/brown_mud_leaves_01 | Rob Tuytel |
| Forest Ground 04 | https://polyhaven.com/a/forest_ground_04 | Rob Tuytel, Rico Cilliers |

License: https://polyhaven.com/license (CC0-1.0). The generated terrain texture catalogue records the exact local map paths and source metadata.



## Free Game 3D Assets — Nature Tree Broadleaf Kit

| Asset | Project ID | Source |
|---|---|---|
| Nature Tree Broadleaf Kit (one GLB containing oak, beech, linden and birch forms) | `freegameui_broadleaf_kit` | https://3d.freegameui.net/en/models/nature-tree-broadleaf-kit |

License: CC0 1.0. The model is stored as a review-only candidate. Its imported manifest entry remains marked `artDirectionReview: "unreviewed"`, so the default Ancient Forest planner must not place it until in-engine review is complete. The kit is one bundled source asset, not four independent source models.


## Free Game 3D Assets — Nature Tree Kits

The following CC0 1.0 GLB kits are staged as review-only candidates. Each bundled GLB counts as one source asset, not as the number of tree forms listed in its description.

| Asset | Project ID | Listed forms | Source |
|---|---|---|---|
| Nature Tree Broadleaf Kit | `freegameui_broadleaf_kit` | Oak, beech, linden, birch | https://3d.freegameui.net/en/models/nature-tree-broadleaf-kit |
| Nature Tree Conifer Kit | `freegameui_conifer_kit` | Spruce, Scots pine, fir | https://3d.freegameui.net/en/models/nature-tree-conifer-kit |
| Nature Tree Cherry Kit | `freegameui_cherry_kit` | Four cherry forms | https://3d.freegameui.net/en/models/nature-tree-cherry-kit |
| Nature Tree Seasonal Kit | `freegameui_seasonal_kit` | Cherry blossom, Japanese maple, ginkgo, weeping willow | https://3d.freegameui.net/en/models/nature-tree-seasonal-kit |

All four manifest entries remain `artDirectionReview: "unreviewed"`. The conifer kit is the strongest ecological fit for the Ancient Forest's evergreen zones; cherry and seasonal kits are reserved for selective ornamental, river-edge or special-grove review. None is approved for default placement until visual review and runtime profiling are complete.
