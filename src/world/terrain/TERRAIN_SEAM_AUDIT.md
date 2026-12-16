# ECLIPSE terrain coverage and seam audit

Date: 2026-12-15

## Purpose

Review the four fixed elevation grids before connecting them to the game. This is a data/design audit only. It does not alter runtime terrain or player systems.

## Important finding

The four heightmaps are rectangular sampling blocks, while the world layout defines irregular region polygons. The rectangles overlap in several places. If all four rectangular meshes were simply added to the scene, multiple surfaces would occupy the same X/Z positions at different elevations. That would create overlapping terrain, ambiguous ground-height queries, and possible visible intersections.

The current terrain-grid builder creates complete rectangular meshes and does not clip them to the region polygons. Therefore, the heightmaps must not yet be connected directly to the scene.

## Measured overlap comparison

The following values compare bilinearly sampled elevations inside the rectangular coverage intersections, on a 25 m sampling interval. Differences are absolute vertical differences between the two grids.

| Pair | Shared rectangle | Minimum difference | Average difference | Maximum difference |
|---|---|---:|---:|---:|
| Ancient Forest / Highlands | X [-250, 0], Z [-900, -100] | 26.6 m | 73.8 m | 115.1 m |
| Ancient Forest / Forgotten Kingdom | X = 0, Z [0, 1600] | 6.6 m | 13.1 m | 15.0 m |
| Ancient Forest / Eclipse Sanctuary | X [-1750, 0], Z [-900, 0] | 0.7 m | 34.0 m | 75.5 m |
| Highlands / Eclipse Sanctuary | X [-250, 0], Z [-2000, -100] | 0.1 m | 39.0 m | 94.0 m |
| Forgotten Kingdom / Eclipse Sanctuary | single corner at (0, 0) | 18.0 m | 18.0 m | 18.0 m |

These are rectangular-grid comparisons, not proof that the corresponding region polygons overlap everywhere in those rectangles. The authored region outlines must be used to determine where each region actually owns terrain.

## Required integration design

1. Treat each region polygon in world-layout.js as the authoritative surface ownership boundary.
2. Clip or mask each terrain grid to its own region polygon; do not render the full rectangular sampling blocks as four unrestricted meshes.
3. Define explicit transition corridors only where the world design intends regions to connect. Do not average all overlapping grids together: that would flatten or distort authored mountain features.
4. Author transition elevations at shared borders so adjacent surfaces meet continuously, with special attention to the Ancient Forest / Highlands and Forest / Sanctuary junctions.
5. Add a deterministic world-space terrain sampler that uses the same region ownership and transition rules as the rendered meshes. Player ground collision and visual terrain must never disagree.
6. Validate region edges and the central junction visually before connecting the terrain to main.js.

## Current status

- Four fixed 17 × 17 region elevation grids exist.
- The rectangular extents and overlap comparisons have been reviewed.
- Terrain meshes are not yet imported into main.js.
- No player movement, camera, animation, collision, water, climbing, combat, or interaction systems were changed.
- No runtime testing is applicable to this documentation-only audit.

## Next implementation step

Create a small deterministic terrain-boundary/region-mask module and test it against the existing region polygons. Then design transition corridors and matching edge elevations before any terrain is added to the running game.
