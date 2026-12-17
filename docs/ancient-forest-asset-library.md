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
