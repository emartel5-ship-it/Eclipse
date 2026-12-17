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

The initial import contains seven distinct Poly Haven CC0 models: Fern 02, Shrub 02, Shrub 03, Shrub 04, Tree Stump 01, Tree Stump 02 and Single Root. These are useful understory and forest-floor assets, not a finished canopy collection. The next major asset milestone is a varied set of real canopy trees, followed by wetland plants, fungi, flowers and additional forest-floor species.

See [ASSET_CREDITS.md](../ASSET_CREDITS.md) for source records.
