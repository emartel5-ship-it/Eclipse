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


## Connection-point height comparison (2026-12-15)

The following values are bilinearly interpolated from the four fixed 17 × 17 heightmaps at the nearest polygon points documented in `REGION_BOUNDARY_DESIGN.md`. These are first-pass endpoint comparisons, not finished route profiles.

| Planned connection | First region sample | Second region sample | Absolute height difference | Assessment |
|---|---:|---:|---:|---|
| Ancient Forest ↔ Forgotten Kingdom | 24.80 m | 22.20 m | 2.60 m | Good starting match; still needs a continuous road/terrain corridor through the 269 m polygon gap. |
| Ancient Forest ↔ Highlands | 44.22 m | 176.34 m | 132.12 m | Major mismatch. Requires a deliberately authored climbing mountain pass with intermediate shelves/landings; do not average the whole regions. |
| Ancient Forest ↔ Eclipse Sanctuary | 28.59 m | 43.82 m | 15.23 m | Manageable, but elevations must be reconciled along the approved Forest-to-Sanctuary corridor. |
| Highlands ↔ Eclipse Sanctuary (optional) | 151.72 m | 57.77 m | 93.95 m | Large mismatch. Keep optional; if later approved, design a distinct high-altitude saddle with a controlled descent. |

### Recommended implementation order

1. **Forest ↔ Kingdom first:** preserve the good endpoint match and author a continuous, gently graded road/woodland corridor through the 269 m polygon gap.
2. **Forest ↔ Sanctuary second:** keep the approved 170 m half-width transition corridor; design matching elevations along its centerline and edges.
3. **Forest ↔ Highlands third:** design Broken Pass as a long, winding climb with intermediate terrain shelves. Preserve the Highlands ridge and avoid flattening Northwatch Peak.
4. **Highlands ↔ Sanctuary:** leave optional and unbuilt for now.
5. Only after control points and elevation profiles are approved, update fixed heightmap samples and build clipped terrain meshes. The renderer and player ground-height sampler must use identical region and transition ownership.

### Limits and safety checks

- These are point comparisons against coarse 17 × 17 blockout maps. They do not describe final slope, road width, cliff shape, or fine terrain.
- The rectangular heightmap extents are not the same as polygon-clipped playable regions. Out-of-region portions must not accidentally become visible or sampleable.
- No procedural/random terrain is proposed. Transition control points and revised elevations remain fixed, authored data.
- No heightmap samples, world-layout polygons, runtime meshes, ground sampling, main.js, prototype map, or approved gameplay systems were changed.
- No tests or StackBlitz preview were run as part of this audit.


## Forest ↔ Kingdom road corridor authored (2026-12-15)

Added `world/terrain/region-routes.js` with a fixed 13-point centerline from Ranger's Clearing to the Old Village. The route follows the existing `WORLD_ROUTES` connection and passes through the measured nearest boundary area.

- Approximate centerline length from the control points: **2,186 m**.
- Planned road width: **12 m**, with a **24 m** shoulder/terrain grading zone.
- Forest and Kingdom control-point elevations are bilinearly sampled from their current fixed heightmaps.
- The 150 m unassigned gap is bridged with one explicit authored midpoint at (23.3, 304.75), elevation 23.50 m. The boundary endpoint samples are 24.80 m and 22.20 m.
- The upper Old Village approach now winds through three switchback controls rather than using one direct climb. The largest segment grade in this coarse control-point profile is approximately **8%**.
- Route style: overgrown woodland road transitioning into an old stone approach near the village.

The route module also exports a small distance sampler for querying the fixed centerline and its interpolated reference elevation. This is design/query data only; it does not deform terrain, create a road mesh, or affect player movement or collisions.

### Next route/terrain work

1. Refine the road's local terrain shoulder and cross-section using the same fixed elevation source data.
2. Define the road corridor as a deterministic world-space mask so future terrain mesh clipping can preserve the road opening.
3. Keep the current prototype map and all approved gameplay systems unchanged until the complete replacement terrain is ready.

The route data is committed, but Node tests and the StackBlitz preview have not been run.


## Forest–Kingdom road corridor mask (2026-12-15)

Extended `world/terrain/region-routes.js` with `getAuthoredRouteCorridorAt(x, z)`, a deterministic world-space query against the fixed Ranger's Clearing → Old Village centerline.

- The drivable road is **12 m wide** (6 m half-width).
- The combined shoulder width is **24 m**, interpreted as 12 m on each side beyond the road edge.
- The outer terrain-grading radius is therefore **18 m from the centerline**.
- The helper returns the nearest centerline point, segment index/progress, along-route distance, interpolated reference height, signed lateral offset, zone (`road`, `shoulder`, or `outside`), and weights for future terrain/mesh use.
- The shoulder weight smoothly fades from 1 at the road edge to 0 at the outer grading edge. A small boundary epsilon keeps exact edge classification stable under floating-point rounding.
- Endpoint handling uses clamped segment projections. Invalid coordinates or malformed route data return `null`.

This is a reusable design/query mask only. It does **not** create a road mesh, modify either heightmap, clip terrain, change the current prototype map, or affect player movement/collision. Future terrain rendering and ground-height sampling can consume this same result so their road boundaries agree.

Added regression tests for centerline, road edge, shoulder interior/outer edge, outside area, both endpoints, and invalid input. Tests have been committed but have **not** been executed in this environment; StackBlitz has not been tested.



## Forest–Kingdom road cross-section (2026-12-15)

A fixed first-pass cross-section query now accompanies the authored route corridor.

- Road crown profile: 2% crossfall from the centerline to either edge (0.12 m drop across the 6 m half-width).
- Road surface uses the authored route centerline elevation.
- The shoulder eases from the road-edge elevation to the surrounding base-terrain elevation with a smoothstep blend over the 12 m shoulder on each side.
- The base-terrain height must be supplied by the future shared terrain sampler. Without it, shoulder surface elevation is deliberately unresolved rather than guessed.
- Added `region-route-cross-section.js` and a Node test file for the profile behavior.

This is still design/query data. It does not alter heightmaps, create a road mesh, modify the prototype map, or connect to player ground sampling. Node tests and StackBlitz preview have not been run.


## Shared fixed-terrain sampler added (2026-12-15)

A standalone shared base-height query now connects the four authored heightmaps to the deterministic polygon ownership rules.

- `fixed-terrain-sampler.js` resolves the surface owner first, then samples only that region's heightmap using world-to-local coordinate conversion and bilinear interpolation.
- The Forest / Sanctuary overlap uses the authored transition ownership helper; the sampler does not average the two heightmaps.
- Unassigned locations and invalid samples return `null`. The result identifies the owning region and reports the base terrain elevation.
- Added a focused Node test file covering landmarks, coordinate conversion, transition ownership, invalid inputs, and unassigned locations.

This is not yet a terrain renderer or gameplay ground query. It does not create clipped meshes, roads, or transitions through the unassigned gaps. It is not connected to `main.js`; the temporary prototype map and approved gameplay systems remain unchanged. Tests and StackBlitz preview have not been run.
