# ECLIPSE Project Memory

Last updated: 2026-12-24
Repository: https://github.com/emartel5-ship-it/Eclipse
Primary branch: `main`
Primary runtime file: `src/main.js`

This file is the durable project handoff. Read it before making substantial ECLIPSE changes and update it when important systems are approved, changed, or completed.

## Highest-priority development rule

**Preserve completed and user-approved systems. Do not rebuild, replace, or casually refactor them when working on another feature.**

When the map is eventually replaced, preserve the player/gameplay systems and adapt only the map-specific connections and data that need to change. Examples include terrain height queries, water-zone boundaries, climbable-surface definitions, object locations, and world collision definitions.

If a finished system needs an adjustment because of a real bug or new requirement, make the smallest targeted change, explain why it is needed, and have the user test it. Do not silently redo the system.

## Working workflow

1. Fetch the latest version of the affected file from `main` before editing.
2. Make small, targeted changes. Never make parallel writes to the same file.
3. Preserve unrelated approved systems.
4. Commit changes to GitHub with a clear message.
5. Tell the user the commit SHA and exactly what to test in StackBlitz.
6. Be honest: the assistant cannot claim the StackBlitz/browser build was tested unless an actual test was performed or the user confirms it.
7. If a change breaks something, revert or repair that change before continuing.
8. Consider Chromebook performance; avoid unnecessarily expensive rendering or processing.

The user prefers real changes in the connected GitHub repository and tests them by refreshing the StackBlitz preview. Avoid presenting mockups or uncommitted snippets as completed project work.

## Approved systems and behavior to preserve

The following systems have been worked on and approved by the user. Treat them as protected unless the user explicitly requests a change:

- Player movement and directional controls.
- Third-person shoulder camera and mouse-look / pointer-lock behavior.
- Animation selection and transitions.
- Jump, fall, and landing behavior.
- Roll animation and its existing trim/finish behavior.
- Climbing: the Meshy clip named `Climbing`, vertical W/S movement, reversed animation when descending, pause on release, and the top transition to the far-side landing platform. Space detaches/jumps away while climbing.
- Mining: holding M repeats complete mining strokes; releasing M lets the current stroke finish.
- Swimming: automatic swimming in the configured water zone; camera-relative W/S/A/D and arrow-key movement (forward, backward, sideways); swimming animation while moving; swim depth and slight backward lean; transition back to land movement when leaving the water; Space jumping is disabled while swimming.
- Gathering interaction and its existing aiming/animation behavior.
- Combat actions, including Attack, Triple Combo, hit reaction, death test, projectiles, and approved combat root-motion/collision behavior.

Important: the above is a preservation list, not permission to change these systems. If the current source code and this document differ, inspect the current source and recent commits; do not guess.

## Current controls (prototype)

- WASD / arrow keys: move; movement is camera-relative.
- Shift: run on land.
- Space: jump; disabled while swimming; detaches from a climbable wall while climbing.
- C: Roll.
- F: Attack.
- G: Triple Combo (kept as the original full combo, not split into three separate actions).
- T: orange projectile / hit-reaction test.
- E: Gather.
- Y: purple projectile / death test.
- M: Mine (hold to repeat).
- Click the game to lock the pointer; Esc unlocks it; mouse controls the camera.

## Current map status

The current environment is a temporary prototype/test map, not the final world. It includes a clearing, temporary trees and rocks, a test staircase, a marked climbable wall and far-side ledge, a gathering node, and a test swimming pool.

Map-specific details currently live in `src/main.js`, including terrain/surface calculations, collision data, the climbable-surface definition, and the swimming-zone bounds. These are expected to change when the map is rebuilt.

The current swimming-zone values in the source at the last documented review were:
- X range: 5 to 13
- Z range: -13 to -5
- Water surface Y: 0.08
- Player swim Y: -1.05

These are prototype-map coordinates, not permanent game-wide values.

## Repository organization

The repository has begun receiving folders for a future modular structure. The current game logic remains in `src/main.js`; creating folders did not mean the code was extracted into modules.

Planned organization:
- `src/player/animations/` — animation setup and action handling.
- `src/player/controllers/` — player movement and controller behavior.
- `src/world/terrain/` — terrain and surface data.
- `src/world/environment/` — trees, rocks, vegetation, and world objects.
- `src/world/water/` — water bodies and swimming-zone configuration.
- `src/world/collisions/` — world collision definitions and helpers.
- `src/systems/combat/` — combat behavior.
- `src/systems/interactions/` — gathering, mining, and other interactions.
- `src/assets/` — game assets.
- `src/main.js` — entry point that connects modules.
- `src/ARCHITECTURE.md` — source organization and safe migration rules.

Only extract code when ready to do it safely. Move one self-contained subsystem at a time, preserve behavior, update imports carefully, and verify the game after each step. Do not leave duplicate competing implementations.

## Recent known project state

As of 2026-12-15:
- Latest known gameplay commit: `2fa50a8f8f9f481f2c8aa9a8951eba81e0effee6` — `Finish swim fade before land animation takes over`.
- Latest known `src/main.js` blob SHA at that point: `4a2701db4c891bb4b702cd27041ba37ae64932c2`.
- That work addressed the swim-to-land animation fade, preserved the slight swimming lean, and disabled jumping while swimming.
- The user should test changes in StackBlitz; assistant-side browser verification was not performed.
- A folder/architecture-only commit was reported as `34b2eb7`; it was intended not to alter runtime code. Verify repository history if the exact commit details are needed.

Always fetch the current branch/file before relying on these hashes; they are historical reference points, not substitutes for checking GitHub.

## Future map rebuild principle

Build the new world around the working player and gameplay systems. Replace the temporary map and update map-specific data/interfaces, but do not recreate the animations, controls, or mechanics from scratch. Keep approved systems stable while adapting only what the new world requires.

## Completed safe code extraction (2026-12-15)

- Extracted the rock-footprint geometry/collision helper functions into `src/world/collisions/rock-footprint.js`.
- `src/main.js` imports `buildRockFootprint` and `rockFootprintDistance` from that module; the existing rock collision call sites remain in place.
- This is a code-organization change only. It is intended to preserve the existing rock footprint calculations and collision behavior.
- GitHub commits: helper module `131669e9f3f8cbcf97a3a31ea7c1ff411fe9edf3`; main entry import/update `a4262971cb43adfe82c98318203d7cd7a5b57b1c`.
- StackBlitz/browser runtime has not been tested by the assistant. User should refresh and test ordinary movement around rocks, walking onto rock surfaces, and moving away from rock edges before further extraction.


## Rock collision module import fix (2026-12-15)
- After the first extraction, the game entry point could not import the helper functions because their declarations were missing `export`.
- Added named exports to `buildRockFootprint` and `rockFootprintDistance` in `src/world/collisions/rock-footprint.js`; function bodies and collision logic were not changed.
- Fix commit: `9de52a670243d81e06029364ca06797d13cfe9aa`.
- The module exports were verified in GitHub. StackBlitz/browser runtime still needs user confirmation.


## Runtime confirmation after import fix (2026-12-15)
- User refreshed the project and confirmed: the game works and the 3D scene loads after commit `9de52a670243d81e06029364ca06797d13cfe9aa`.
- This confirms the module import issue is resolved in the user's StackBlitz preview. Rock-specific collision behavior has not yet been separately confirmed.
- Do not extract the tightly connected terrain/collision functions (`canOccupyPosition`, `rockSurfaceAt`, `canClimbRockTo`, `surfaceAt`, `movePlayerWithCollisions`) as a casual next step; they depend on shared map/player state and should remain intact until a carefully designed interface is ready.


## Batch organization update (2026-12-15)
- User asked to speed up organization by handling more work per batch. Safe approach: batch multiple independent modules together, but do not split tightly coupled player/terrain/collision systems.
- Added `src/world/environment/prototype-environment.js`: `createPrototypeEnvironment(scene)` creates the same temporary trees/rocks and returns the existing shared `environmentColliders` array. The player collision radius remains in `main.js`; all player/terrain collision behavior remains unchanged.
- Added `src/systems/interactions/gathering-node.js`: `createGatheringNode(scene)` creates the gathering visual. Gathering behavior and the mutable `gatheringNode` reference remain in `main.js`.
- Main entry imports both modules. These were moved as-is; no approved animation, movement, swimming, climbing, mining, gathering, or combat behavior was intentionally changed.
- GitHub commits: environment module `f4e2f9d04f908c851783974dfe7bcf365460e9a4`; main connection `4f29dabe2bb6e6d13bc0a3fe4bfe4b00cac06fb5`; dependency-boundary correction `91c8698aeb8e44288d71cb32e0566fed45aabbb5` and `0d9fbea4e270b5c436bd9583bcb5c169f7a16de1`; gathering visual module `3218ca4f7d6910ce1bfd85edb0a25c0395cf3ef9`; main connection `32686120fc306d3155e65f416fb384041dc54831`.
- User has not yet tested this new batch in StackBlitz. Ask them to refresh and verify scene loading, tree/rock collisions, and gathering-node visibility/interaction before any further extraction.


## Additional map-independent organization batch (2026-12-15)
- Extracted the authored animation clip-name lookup helpers into `src/player/animations/action-lookup.js`.
- Matching patterns and selection order were preserved. `main.js` still owns animation playback, blending, action state, and all gameplay behavior.
- This does not organize or redesign the temporary map. The lookup module is independent of map geometry and can remain when the map is replaced.
- Commits: module `8f89acc7a6628f4bac0c5dd607f0a181e8ca6c3f`; main connection `7c4c44503be8914af13fd989608eb88ed179615c`; architecture documentation `cd32afb9952a335ff8cda38f6429eb18061d8813`.
- StackBlitz runtime verification is pending; user should refresh and test the scene and a few key animation states before more changes.


## Organization review completion (2026-12-15)
- Reviewed the current entry point and existing extracted modules after the user confirmed the latest animation organization batch works.
- Current-phase map-independent organization is complete: reusable animation clip lookup is in `src/player/animations/action-lookup.js`; gathering visual creation is in `src/systems/interactions/gathering-node.js`; rock footprint math is in `src/world/collisions/rock-footprint.js`.
- `src/world/environment/prototype-environment.js` is an earlier extraction containing temporary-map trees/rocks. Do not continue organizing or redesigning that temporary map; it will be recreated.
- No further extraction was made from the remaining `main.js` logic because the remaining player movement/collision/surface code, camera/input handlers, and gameplay systems share live state and are tightly coupled. Splitting them now just to reduce line count would add risk without helping the upcoming map replacement.
- The current entry point intentionally remains the composition/bootstrap hub. This is a deliberate stopping point, not unfinished work that must be completed before rebuilding the map.
- Documentation-only commits: architecture `9054e72f1d8ff2ed6e33d3c2361957de43d957a3`; project memory update follows.
- No runtime code was changed in this final organization review.


## Handcrafted world foundation started (2026-12-15)

- The planned world target is approximately 4 km × 4 km (16 km²), built as one connected handcrafted world in carefully optimized regions. This is a long-term design target, not a claim about the current playable map or measured performance.
- User explicitly wants a fixed, deliberately designed world, not random or procedurally generated landscapes.
- Added `src/world/terrain/terrain-grid.js` with:
  - `buildTerrainGrid(heightmap, { width, depth, material })` to build a mesh from explicit authored height samples.
  - `sampleTerrainHeight(heightmap, x, z, { width, depth })` to query terrain elevation.
- This first commit is only a reusable terrain foundation. It is deliberately not connected to `main.js` yet; the current game remains unchanged. Next: design and add the first fixed authored terrain data, then integrate the terrain with the existing ground/surface query carefully. Preserve all approved gameplay systems.
- Terrain module commit: `118a458689a75319998ff816caf2d8b7a42fa477`.


## Fixed world layout milestone (2026-12-15)

- Added `src/world/terrain/world-layout.js`.
- The long-term map boundary is explicitly 4,000 m × 4,000 m, with X and Z coordinates from -2,000 m to +2,000 m.
- The fixed layout defines the Ancient Forest, Highlands, Forgotten Kingdom, Eclipse Sanctuary, and underground Deep Below, plus authored landmarks, river and ridge paths, cave entrances, and main overland route links.
- User's requirement is a large handcrafted world, not random or procedural generation. The layout is fixed source data.
- This remains design data only; it does not yet create terrain or change the running game. The current prototype remains unchanged.
- Layout commit: `24cb319b810e97651098120c61c5ec4e0a74ecaf`.
- Next: create fixed elevation samples that fit this layout, then integrate carefully with the existing surface/collision system without rebuilding approved player mechanics.


## First authored terrain data milestone (2026-12-15)

- Added `src/world/terrain/ancient-forest-heightmap.js`.
- It contains a fixed literal 17 × 17 elevation grid for a 2,000 m × 2,500 m Ancient Forest section, plus a world-to-local coordinate helper.
- This is a broad landform blockout, not detailed final terrain. Additional authored local detail, riverbed shaping, cliffs, paths and object placement are still required.
- It is not connected to `main.js`; the current playable prototype and approved gameplay systems remain unchanged.
- Commit: `42e9694a4fea0e0f7da13dad85d5b7eb712d319c`.
- Next: review/refine this heightmap against the planned river and landmarks, then create further authored region elevation data before integrating terrain and adapting surface/collision queries.


## Ancient Forest terrain refinement (2026-12-15)

- Refined `src/world/terrain/ancient-forest-heightmap.js` with fixed elevation samples for more varied broad uplands, a lower diagonal main-river valley, and a secondary valley leading toward Mossfall Waterfall.
- All values remain explicit, fixed source data. No random or runtime terrain generation was added.
- This is still a coarse 17 × 17 blockout, not detailed final terrain. Riverbeds, paths, cliffs, local slopes, and prop placement remain future work.
- No runtime integration or changes to `main.js) were made. The current prototype and approved gameplay systems remain untouched.
- Commit: 475ad0a0d333d4ca1707f4bdec1b7b3c1be53cc7.


## Highlands authored elevation data (2026-12-15)

- Added `src/world/terrain/highlands-heightmap.js` with a fixed 17 × 17 elevation grid for the Highlands region (X [-250, 2000], Z [-2000, -100] metres).
- The authored broad landforms follow the northern ridge, include the high spine around Northwatch Peak, and leave a lower pass corridor near Broken Pass.
- All samples are explicit fixed values; no random or runtime procedural generation was introduced.
- This is blockout elevation data only. Cliffs, detailed paths, waterfalls, rock formations, and local refinement remain future work.
- The file is not connected to `main.js); current gameplay and approved systems remain untouched.
- Terrain commit: a6c6093cb2fb681bf7b458333f53b2e47d74956b.


## Remaining surface-region elevation blockouts (2026-12-15)

- Added fixed 17 × 17 authored elevation data for The Forgotten Kingdom (`forgotten-kingdom-heightmap.js`) and The Eclipse Sanctuary (`eclipse-sanctuary-heightmap.js`).
- Forgotten Kingdom covers X [0, 2000], Z [0, 2000] metres, with broad rolling terrain, a raised eastern Crownkeep ridge, and a lower Sunken Courtyard basin.
- Eclipse Sanctuary covers X [-1750, 0], Z [-2000, 0] metres, with an elevated sanctuary shelf and a sheltered lower hollow around the Moonwell.
- All elevation samples are explicit fixed source values. No procedural/random generation was added.
- All four surface regions now have coarse authored heightmap data. These grids are not yet stitched, detailed, or connected to the running game. A seam/transition review is required before terrain integration. Deep Below remains a separate underground design.
- No runtime code or approved player/gameplay system was changed.


## Terrain overlap audit (2026-12-15)

- Reviewed all four fixed region heightmaps against their world-space rectangular coverage.
- Added src/world/terrain/TERRAIN_SEAM_AUDIT.md with measured overlap differences and safe integration requirements.
- The grids' rectangular extents overlap; the region outlines are irregular polygons, but the current mesh builder does not clip to them. Directly rendering all four full rectangles would create overlapping surfaces and ambiguous ground queries.
- Next: implement deterministic region masking/ownership and explicit transition corridors before terrain runtime integration. Visual meshes and player ground-height sampling must share the same region/transition rules.
- No runtime code or approved gameplay system changed.


## Deterministic surface region boundaries (2026-12-15)

- Added `src/world/terrain/region-boundaries.js` with edge-inclusive point-in-polygon checks, deterministic surface-region ownership, overlap reporting, and distance-to-boundary queries.
- Uses the existing `WORLD_REGIONS` outlines. Underground regions are excluded from surface ownership.
- Some authored surface polygons overlap. The stable rule is: first matching surface region in the existing `WORLD_REGIONS` array wins. `getRegionMaskAt` still returns all matching IDs and indicates overlap; no polygons were modified.
- Added `src/world/terrain/region-boundaries.test.js` using Node's built-in test runner. Command: `node --test src/world/terrain/region-boundaries.test.js`. No new dependency.
- Commits: helper `f893158b1dd7988ae2a6083f65bb0b00f4b86388`; tests `bc7423d4b7caaf99044cebb7f8d67f2cb5345a5a`; architecture update follows in GitHub history.
- This is an isolated design utility and test file only. It is not imported by `main.js`; no map rendering, player ground sampling, or approved gameplay systems changed.
- The assistant has not run the Node tests or StackBlitz preview. The tests are committed and can be run with the command above. Next: inspect/resolve authored polygon overlaps and define intentional transition corridors before mesh clipping or runtime integration.


## Authored region polygon relationship audit (2026-12-15)

- Added `src/world/terrain/REGION_BOUNDARY_DESIGN.md` with polygon-intersection and nearest-gap measurements from the fixed `WORLD_REGIONS` outlines.
- Only Ancient Forest / Eclipse Sanctuary overlap (about 137,791.5 m²). The other region pairs have unassigned gaps: Forest / Highlands 511.2 m; Forest / Kingdom 269.1 m; Highlands / Kingdom 317.8 m; Highlands / Sanctuary 138.6 m; Kingdom / Sanctuary 1,000.0 m.
- Proposed Forest as the route hub: connect it to Kingdom with a gradual road/woodland-edge corridor, to Highlands with a winding mountain-pass corridor, and to Sanctuary with a designed forest-to-sacred-basin transition. A Highlands / Sanctuary saddle is optional; direct Kingdom / Sanctuary connection is not recommended for the first pass.
- The existing Forest / Sanctuary overlap is currently assigned to Forest by the boundary helper's array-order tie-break. This is technical behavior only, not approved art direction. Resolve the visible boundary deliberately before terrain clipping.
- This audit is design documentation only. No region outlines, heightmap values, runtime code, or approved gameplay systems changed.
- Audit commit: `969767f8074440e1dabff5712b407e0005377212`; architecture update follows in GitHub history.
- Next: choose the Forest / Sanctuary overlap treatment, then author fixed transition corridor polygons and shared edge-elevation control points. Do not connect the heightmaps to `main.js` until those are ready.


## Forest / Sanctuary overlap decision and transition (2026-12-15)

- User approved proceeding with the recommended design: preserve the Eclipse Sanctuary's identity and use a gradual transition from the Ancient Forest along the existing Ranger's Clearing → Eclipse Sanctum route.
- Added `src/world/terrain/region-transitions.js` with an explicit fixed corridor through the actual polygon overlap. Centerline: (-978, -500) → (-964, -590) → (-950, -680); half-width: 170 m. The helper returns smooth Forest/Sanctuary blend weights for points inside the corridor.
- Updated `src/world/terrain/region-boundaries.js`: Forest owns the Forest-side half of this corridor; Sanctuary owns the Sanctuary-side half and the rest of the overlap. Other region pairs keep the existing deterministic rule.
- Updated `region-boundaries.test.js` with regression checks for both corridor sides and the Sanctuary-owned overlap outside the corridor.
- Updated `REGION_BOUNDARY_DESIGN.md` and `ARCHITECTURE.md` with the decision and integration requirements.
- This is still standalone design/ownership logic. No terrain mesh or player ground-height sampler uses it yet. When terrain integration begins, both must use the same transition helper. No `main.js`, temporary prototype map, character, animation, controls, collision, swimming, climbing, mining, gathering, or combat behavior changed.
- Assistant has not run the Node tests or StackBlitz preview. User should run `node --test src/world/terrain/region-boundaries.test.js` when a Node-capable terminal is available; then the next map task is to design matching transition elevations before terrain mesh integration.


## Terrain connection-point audit (2026-12-15)

- Extended `src/world/terrain/TERRAIN_SEAM_AUDIT.md` with bilinear height samples at the planned nearest region connection points.
- Endpoint differences: Forest/Kingdom 2.60 m; Forest/Highlands 132.12 m; Forest/Sanctuary 15.23 m; optional Highlands/Sanctuary 93.95 m.
- Recommended order: design the Forest/Kingdom road corridor first (best current height match); then solve matching elevations for the approved Forest/Sanctuary corridor; then design Broken Pass as a long climbing mountain route with intermediate shelves; defer the optional Highlands/Sanctuary saddle.
- These endpoint values are a first-pass comparison, not complete route profiles. Earlier rectangular-overlap differences remain relevant warnings, but rectangular extents are not the same as polygon-clipped playable regions.
- Audit is documentation only. No heightmap samples, world-layout polygons, runtime terrain, player ground sampler, main.js, prototype map, or approved gameplay systems were changed. No Node tests or StackBlitz preview were run.


## Forest–Kingdom road corridor (2026-12-15)

- Added `src/world/terrain/region-routes.js` with a fixed 13-point centerline from Ranger's Clearing to the Old Village, matching the existing authored route connection.
- Approximate centerline length: 2,186 m. Design width: 12 m road plus 24 m shoulder zone.
- Forest/Kingdom endpoint heights are sampled from their existing fixed heightmaps; the unassigned gap is crossed using an explicit authored midpoint at (23.3, 304.75), height 23.50 m. Boundary samples are 24.80 m and 22.20 m.
- The upper village approach is a winding switchback; maximum segment grade in this coarse control-point profile is approximately 8%.
- Added `src/world/terrain/region-routes.test.js` for the route data and distance sampler.
- This is not runtime terrain: no mesh, terrain deformation, `main.js`, prototype map, or approved gameplay system changed. Node tests and StackBlitz preview have not been run.
- Next: define/refine the corridor mask and terrain shoulder/cross-section before any mesh integration.


## Forest–Kingdom road corridor mask (2026-12-15)

- Extended `src/world/terrain/region-routes.js` with `getAuthoredRouteCorridorAt(x, z)`, a deterministic query against the fixed 13-point Forest → Old Village route.
- Road width: 12 m total (6 m half-width). Combined shoulder width: 24 m total (12 m on each side). Outer grading radius: 18 m from centerline.
- Query result includes nearest centerline point, reference height, segment index/progress, distance along route, signed lateral offset, zone (`road`, `shoulder`, `outside`), road weight, and smooth shoulder weight.
- Endpoint projections are clamped; exact width boundaries use a small epsilon; invalid coordinates/malformed route data return null.
- Added regression cases to `src/world/terrain/region-routes.test.js` covering centerline, road edge, shoulder interior/outer edge, outside points, endpoints, and invalid data.
- Commits: route helper `16b162d97c827e3b77a21219d411a762cc16b2e2`; boundary precision correction `a1720d3396acff21588f25f28b8c59189eb3583a`; tests `c52ef3e3268270d40f0490167aadabefb532e707`.
- This remains fixed design/query data only. No heightmaps, terrain meshes, `main.js`, current prototype map, or approved gameplay systems changed. Node tests and StackBlitz preview have not been run.
- Next: review the authored route profile and corridor behavior, then design the terrain-height adjustment across the road/shoulder cross-section before integrating a terrain renderer or player ground sampler.



## Forest–Kingdom road cross-section (2026-12-15)

- Added `src/world/terrain/region-route-cross-section.js`.
- First-pass road profile uses a subtle fixed 2% crossfall from centerline to each edge for drainage. The road elevation is based on the route's authored centerline height.
- The 12 m road transitions across the 12 m shoulder on each side using a smoothstep blend to a base-terrain height supplied by the future authoritative terrain sampler.
- If no base-terrain height is supplied, the shoulder result is explicitly unresolved (`surfaceHeight: null`); the module does not guess or silently flatten the shoulder.
- The helper reuses the existing road corridor mask and adds no rendering or runtime integration.
- Added `src/world/terrain/region-route-cross-section.test.js` covering road crossfall, shoulder blend, missing base height, and invalid/outside input.
- Commits: module `8228cac32fa75bd6cc5abbcd81ead70568b35e85`; tests `c42aa3689c19d103b70bfc878a31c520f2a89874`.
- No heightmaps, terrain meshes, `main.js`, prototype map, or approved gameplay systems were changed. Tests and StackBlitz preview have not been run.
- Next: define a shared fixed-terrain sampling layer that resolves region ownership and returns base height, so the road shoulder can be evaluated consistently by future terrain rendering and player ground sampling.


## Shared fixed-terrain sampler milestone (2026-12-15)

- Added `src/world/terrain/fixed-terrain-sampler.js`, the first common world-space base-height query for all four fixed authored surface heightmaps.
- It uses `findSurfaceRegionAt` first, so polygon ownership (including the approved Forest/Sanctuary corridor) selects exactly one heightmap before bilinear interpolation.
- World coordinates are converted to each heightmap's local centered coordinates by subtracting its `centerX` and `centerZ`; the existing `sampleTerrainHeight` implementation is reused.
- The structured result includes world X/Z, region ID, base terrain elevation, and source. Invalid positions, unassigned locations, or unavailable samples return `null`. No heightmaps are averaged and no missing elevation is fabricated.
- Added `src/world/terrain/fixed-terrain-sampler.test.js` for landmark coverage across all four regions, coordinate conversion, Forest/Sanctuary ownership, outside locations, invalid coordinates, and the height-only wrapper.
- Commits: sampler `ec6d70f33e5b16dd2334d3905222abe58a7e51c6`; initial tests `8c4d11887983fd12ab02d22556f907ecff0dcb77`; boundary-test correction `52ef5eb5eb9b55e93d36118ffd6241baee433dfc`.
- This remains a standalone foundation. It is not connected to `main.js`, terrain mesh construction, the road cross-section, or player ground sampling. The temporary playable map and all approved character/gameplay systems remain unchanged.
- Tests and StackBlitz preview have not been run in this environment. Run `node --test src/world/terrain/fixed-terrain-sampler.test.js` when a Node-capable terminal is available.
- Next: use the sampler as the one base-height source for road shoulder queries and plan a clipped terrain mesh that follows the same polygon ownership. Do not integrate into the running prototype until mesh masking and player ground sampling can share these exact rules.


## Unified fixed-world surface query (2026-12-15)

- Added `world/terrain/fixed-world-surface-sampler.js` as a shared query layer over the authoritative fixed-terrain sampler and the authored Forest–Kingdom road corridor/cross-section.
- `sampleFixedWorldSurfaceAt(x,z)` gives road overlays priority, returns base terrain elsewhere, and uses the same base height for shoulder blending. It preserves a null shoulder elevation when the surrounding base terrain is unavailable, including the polygon gap bridged by the authored road.
- `sampleFixedWorldSurfaceHeight(x,z)` provides a numeric-only interface suitable for future mesh and player ground-sampling callers. This is not yet connected to either runtime path.
- Added `world/terrain/fixed-world-surface-sampler.test.js` for base-terrain passthrough, road overlay precedence, shoulder blending, missing-base gap behavior, invalid coordinates, and numeric-query consistency.
- Commits: implementation `8a895ed3b0485867676a588fbdabda968c27423d`; initial tests `98b030bc6df744281f4ccc73c958896d4a0b7478`; strengthened gap regression `b7d4d98e338dcfc96d3a3e8d1699f37db46ae2e7`.
- Node tests were not executable through the available GitHub connector in this session; no test pass is claimed. StackBlitz/browser preview was not run. The existing prototype and all player/gameplay systems remain untouched.
- Next: run the terrain-focused Node test files in a Node-capable checkout, correct any failures, then design a clipped/region-owned mesh builder that consumes this exact surface sampler rather than a separate height calculation.


## Forest–Kingdom shared-surface route validation (2026-12-16)

- The unified `src/world/terrain/fixed-world-surface-sampler.js` already exists on `main` and composes region-owned base terrain, the authored route corridor, and the road cross-section. It is the intended common query for future terrain mesh vertices and player ground sampling; it is not yet connected to either runtime path.
- Added tests in `src/world/terrain/fixed-world-surface-sampler.test.js` for every one of the 13 authored Forest–Kingdom route control points. Each must resolve as a road and return its exact authored control-point height through the unified sampler.
- Added a specific gap-bridge regression: the `gap-center` point must return its authored road height while base terrain, region ID, and base height remain null. The road is allowed to cross the polygon gap; no underlying terrain is fabricated.
- Test update commit: `9ea71d97ae452b6bd4330d48e2ebffe6a5129739`. Architecture update commit: `347d1ed24f26f10ab2ac2221d93a36554db3f9ce`.
- Tests were not run: the available GitHub connector can edit/fetch repository files, but this session had no checkout or Node runtime attached, and network cloning was unavailable. No test pass or StackBlitz verification is claimed.
- No runtime code, heightmap, terrain mesh, `main.js`, temporary prototype map, or approved player/gameplay system was changed.
- Next concrete task: design and test a polygon-clipped region terrain mesh builder that consumes the unified surface sampler and cannot render over unassigned gaps. Pay particular attention to exact region boundaries and the Forest/Sanctuary transition so mesh ownership and player sampling remain consistent.


## Conservative fixed-world surface grid foundation (2026-12-16)

- Added `src/world/terrain/surface-grid-data.js`, a renderer-independent grid-to-triangle data builder driven by a supplied authoritative surface sampler.
- Each grid cell is sampled at 9 positions (four corners, four edge midpoints, centre). It is emitted only when every probe has a finite elevation and belongs to one domain: one terrain region or one authored route. Mixed ownership, unresolved shoulder samples, and ungrounded samples reject the cell.
- Explicit road-route cells can bridge an unassigned polygon gap using the authored road elevation only; the builder does not create terrain beneath that road. A 40,000-cell cap prevents accidental oversized allocations.
- Added `src/world/terrain/fixed-world-surface-grid.js` adapter wired to `sampleFixedWorldSurfaceAt`. This is the intended common source for future terrain grid vertices; player ground sampling is still not connected.
- Added `src/world/terrain/surface-grid-data.test.js` with six cases: region terrain, ownership boundary rejection, road bridge across absent base terrain, unresolved shoulder rejection, bounds subdivision, and invalid/oversized inputs.
- A local Node test harness ran the six grid-data cases: 6 passed, 0 failed. This was not a full repository checkout/test run; other terrain tests and StackBlitz were not run.
- Important limitation: nine-point cell masking is conservative sampling, not exact polygon clipping. It can leave coarse gaps and cannot guarantee mathematically exact polygon containment for every concave edge. Do not connect it to the live renderer yet.
- No `main.js`, prototype map, runtime mesh, player ground sampler, character model, animations, movement, camera, combat, swimming, climbing, mining, gathering, or other approved gameplay system changed.
- Commits: implementation `15c8755898c5f68a97803aefb27d9ffc628127df`; tests `a78132388cf2570da31b955cc835d57e8beca2bc`; adapter `af833ecb2fdad7a3a3e1c291d5e8bc56ca11b596`; Chromebook cap `feb88289b3b8d0156121dea492789b55172790ef`; architecture `49ad848c9218c047f779dd4ec5251c52f225dded`; cap documentation `30e2e6d055299c7c5837beec8402457b6311662b`; memory `c9d40fbe4850aff748029486d22704e490b52f1f`; final memory update `447206c8d585bd0bcb182633dc502c19a17da7b0`.
- Next task: validate the adapter against real authored terrain and road samples at several resolutions, especially region boundaries, Forest/Sanctuary transition and the Forest–Kingdom bridge. Then implement exact polygon clipping or an adaptive boundary mesh before renderer/player integration.


## Fixed-world grid integration audit tests (2026-12-16)

- Added `src/world/terrain/fixed-world-surface-grid.integration.test.js` to exercise the real authored heightmaps, region ownership, unified surface sampler, and fixed-world grid adapter together.
- The integration tests cover five authored landmarks, full-world grid generation at 100 m and 50 m cell sizes, finite/index-valid geometry data, vertex-height agreement with the shared surface sampler, and the explicit Forest–Kingdom road bridge across the unassigned polygon gap.
- Added `npm test` (`node --test`) to `package.json` so the repository's Node test suite has a standard command.
- Commits: integration tests `f9d81e94394e192a7206fde46377237a52a68f22`; test command `f49a0623c7ed045bf7520552f21192999009f524`.
- These tests have been committed but have NOT yet been executed in a real repository checkout. No test pass is claimed. StackBlitz/browser preview was not run. The visible prototype, `main.js`, character, and gameplay systems remain unchanged.
- Next: run `npm test` and `npm run build` in StackBlitz or a Node-capable checkout, fix any failures, then inspect grid topology/boundary gaps before any live renderer or player-ground integration.


## First full automated test and build verification (2026-12-16)

- Added a GitHub Actions workflow at `.github/workflows/eclipse-checks.yml` so tests and production builds can run remotely without requiring the user's Chromebook terminal.
- The first CI run exposed two existing test-fixture assumptions: one ordinary terrain test point was actually on the authored road, and the shoulder test assumed a particular direction of terrain blending rather than verifying the interpolation formula.
- Corrected the ordinary terrain sample to use The Elder Tree area, away from the road corridor. Updated the shoulder test to assert the actual smooth interpolation equation.
- Latest GitHub Actions run for commit `0fd371b1726e336bf856ce80d60e112ba0dfb35c` completed successfully: all 41 Node tests passed and `npm run build` passed.
- This verifies automated data/helper tests and the Vite production build. It does NOT verify StackBlitz preview behavior, visual terrain quality, or in-game play. The new terrain mesh remains disconnected from `main.js`; approved character and gameplay systems remain untouched.
- Next: inspect and improve mesh boundary topology (the current conservative probe-based grid can leave gaps around irregular polygon edges) before considering renderer integration.


## Adaptive terrain-boundary mesh refinement (2026-12-16)

- Updated `surface-grid-data.js` so mixed-ownership cells are subdivided once by default into four smaller cells before being rejected. Uniform interior cells are still emitted directly.
- Added explicit bounded `maxSubdivisionDepth` (0–2), an 80,000 visited-cell work budget, and output diagnostics: `subdividedCells` and `visitedCells`. This bounds work for Chromebook use.
- Added tests for adaptive refinement, mixed ownership rejection at the refined edge, and depth validation.
- Commits: implementation `dd7534c35d0984f878316981a90b34ab393f2515`; tests `e9fe8886bd551540a0ceb369e4cf99e34eb07cc4`.
- This reduces coarse boundary gaps but is not exact polygon clipping. It does not guarantee watertight topology or remove every edge gap. Keep disconnected from the live renderer/player until CI and visual topology review pass.


## Adaptive terrain refinement regression verified (2026-12-16)

- Corrected the adaptive-grid test to reflect its intended behavior: when one parent shoulder probe is unresolved but all four child cells are fully grounded, refinement recovers four valid child cells rather than rejecting the whole parent.
- Renamed the boundary test to accurately describe its conservative behavior: homogeneous children are retained while children touching a detected ownership boundary are rejected. This does not mean both region sides are always emitted.
- GitHub Actions run `49804320081` for commit `ab64e03e829516f053cddaac1ec07945c5b7c7b4` completed successfully: all 43 Node tests passed and the Vite production build passed.
- This is automated test/build verification only. The terrain grid is still not connected to the visible game; browser preview, visual seams, and gameplay have not been tested.


## Simple polygon triangulation foundation (2026-12-16)

- Added `world/terrain/polygon-triangulation.js`, a deterministic ear-clipping triangulator for finite, simple X/Z polygons. It validates adjacent duplicate vertices, zero-area outlines, and self-intersections, and returns immutable triangle indices referencing the original outline.
- Added tests for convex and concave polygons, both winding directions, area preservation, and malformed/degenerate outlines.
- This is a geometry foundation only. It does not clip overlapping region ownership, split polygons at route corridors, create terrain meshes, or connect to the runtime. Do not treat it as complete boundary clipping.
- GitHub Actions run `49804596731` passed the full Node test suite and Vite production build for the triangulation source/tests (`4bb4dcb` / `dbe4b1b`).
- Next: audit triangulation against each actual authored `WORLD_REGIONS` outline, then design clipping/ownership subtraction separately before emitting terrain triangles.


## Authored region triangulation audit tests (2026-12-16)

- Extended `src/world/terrain/polygon-triangulation.test.js` to run the ear-clipping triangulator against all four actual authored surface-region outlines from `WORLD_REGIONS`.
- The regression test checks expected triangle count, signed-area agreement, summed triangle area, and that each triangle centroid and edge midpoint remain inside its source polygon using the existing point-in-polygon rule.
- Commits: authored-region test `d1e9984acbb459ce12a314d267a034c0bc82e9f1`; additional interior-probe assertions `ff4890e528402b14259d557393395fbb1ff10372`.
- GitHub Actions status for the latest test commit was not yet visible through the available status lookup at the time of this update. Do not claim these new tests have passed until a completed CI run is confirmed.
- This validates each region outline individually only. It does not resolve the overlaps between region polygons, clip the route corridor, or create a watertight shared world mesh. Keep all terrain output disconnected from the running game until ownership clipping and player ground sampling share the same rules.


## Convex polygon intersection foundation (2026-12-16)

- Added `src/world/terrain/polygon-intersection.js`: convex polygon clipping and simple-polygon intersection decomposition using the existing ear-clipping triangulator.
- The simple-polygon intersection is represented as convex triangle-pair pieces. Their interiors are disjoint; shared edges are possible. This can support future ownership subtraction, but it is not itself a polygon-difference operation.
- Added regression tests for clockwise/counter-clockwise clip outlines, edge-only contact, disjoint polygons, concave intersections, malformed inputs, and pairwise overlap audit of all four authored surface regions.
- The exact geometry audit identifies one positive-area region overlap: Ancient Forest / Eclipse Sanctuary. Other authored surface-region pairs do not overlap in positive area.
- Commit sequence: implementation `e53a76a03193add0e2c0d8e63e130b2fab7461b8`; tests `a1b67aacadc8d462fe06b4f47cfd1249fefa2c42`; corrected test fixture `2e476cfe0ee4551818738ebe55ffff2d8eb59c3a`.
- GitHub Actions run `49817472534` passed all 58 Node tests and the Vite production build.
- No terrain mesh, player sampler, or live gameplay system was changed. Next: use the intersection pieces to design and test a proper polygon-difference/ownership partition, including the Forest/Sanctuary blend corridor, before any runtime integration.


## Exact polygon difference foundation (2026-12-16)

- Extended `src/world/terrain/polygon-intersection.js` with convex subtraction and simple-polygon difference. Both simple outlines are ear-clipped; clip triangles are subtracted sequentially from convex subject pieces using half-plane splitting.
- Output pieces are convex with disjoint interiors (shared edges may remain). The result includes total remaining area. A configurable `maxPieces` guard defaults to 50,000.
- Added tests for square-minus-inner-square, concave difference, disjoint/covering polygons, piece-limit protection, and Forest remainder + Forest/Sanctuary overlap area reconstruction.
- GitHub Actions run `49817860465` for commit `cef4c7a2c49aa7d8e604f41473c9f386912aa0d1` passed all 63 Node tests and the Vite production build.
- This is still a geometry primitive, not final terrain ownership. The Forest/Sanctuary corridor requires a precise partition consistent with the current 50% transition-progress ownership threshold. No runtime or player systems were changed.
- Next: define and test the exact transition ownership polygon, then assemble region-specific non-overlapping polygon pieces while retaining the explicit Forest–Kingdom road bridge.


- Added further regression coverage for clockwise/counter-clockwise convex subtraction and convexity of emitted pieces. GitHub Actions run `49818137776` for commit `73298f3c1dde564cf59de0639d0866bb1ad7e83e` passed all 64 Node tests and the Vite production build.


## Forest / Sanctuary transition regression coverage (2026-12-16)

- Added tests for transition centerline weights, corridor edge inclusion, points outside the corridor, malformed input, and the surface ownership switch immediately before/at/after 50% path progress.
- GitHub Actions run `49818417790` for commit `f87ed9cae4b14971115e7b42d147dfb979504a4c` passed all 68 Node tests and the Vite production build.
- Current transition logic is now better characterized by tests, but no exact buffered-corridor polygon or ownership-clipped terrain mesh has been produced. Keep the new geometry disconnected from the live game.


## Exact exclusive region geometry foundation (2026-12-16)

- Added `src/world/terrain/region-ownership-geometry.js` exporting `buildExclusiveRegionGeometry()`. It computes each surface region's exclusive pieces by subtracting all other authored surface regions, and records every positive-area overlap as a separate unresolved pair.
- The builder guards per-region fragment counts, validates options, and explicitly rejects triple overlaps until a full multi-region planar arrangement exists.
- For the current authored world, the intended result is four exclusive region records plus one unresolved Ancient Forest / Eclipse Sanctuary overlap. The overlap is preserved as geometry instead of guessed into either region. The existing nearest-centreline/50%-progress transition still needs an exact geometric representation before the overlap can be assigned and meshed.
- Added `region-ownership-geometry.test.js` covering total area reconstruction, exclusive-piece containment, overlap preservation, invalid limits, and triple-overlap rejection.
- Commits: implementation `6afc25c16cdb148864ac429506724ebb600a1a5f`; tests `010444303227824620b0f986f5edf34b1588540e`.
- GitHub Actions run `49821323532` passed for the implementation commit (test and build steps succeeded). The follow-up test commit run `49821375057` was still in progress at the time of this note; do not claim its final status until checked.
- No runtime mesh, player ground sampler, `main.js`, temporary prototype map, or approved gameplay system was changed. Keep this helper disconnected from the live renderer until transition ownership is resolved exactly and mesh/player sampling share the same ownership rules.


## Exclusive region geometry verification and area-accounting correction (2026-12-16)

- The first partition test correctly caught a bookkeeping error: summing the original region polygon areas counts shared overlap twice. The geometry result now reports `sourceAreaSum` separately and exposes `unionArea = exclusiveArea + unresolvedOverlapArea`; tests compare this to `sourceAreaSum - unresolvedOverlapArea` for the current single-overlap world.
- Added a stronger regression test that checks every pair of exclusive pieces from different regions has zero positive-area intersection.
- Final GitHub Actions run `49821774078` for commit `2378444bc294c456b763a8605f18f4fb08a010b7` passed all 68 Node tests and the Vite production build.
- The implementation is verified as geometry data only. The Forest/Sanctuary overlap remains deliberately unresolved, because a polygonized corridor must not silently diverge from the existing nearest-centreline and 50%-progress owner rule. No runtime mesh, player sampler, `main.js`, temporary map, or approved gameplay system was changed.


## Authored secondary terrain detail and sampler integration (2026-12-16)

- Added `src/world/terrain/terrain-detail.js` with fixed deterministic secondary landforms:
  - Ancient Forest: subtle rolling relief, Elder Tree hummock, Mossfall stream cut.
  - Highlands: stronger ridge along `WORLD_MOUNTAIN_RIDGE`, Northwatch shoulder, Broken Pass saddle.
  - Forgotten Kingdom: Crownkeep crest, Sunken Courtyard hollow, slight Old Village rise.
  - Eclipse Sanctuary: raised sanctum shelf, deeper Moonwell hollow, outer rim.
- Added `terrain-detail.test.js` covering deterministic behavior, region-specific feature signs/magnitudes, unknown/invalid input handling, and small-step smoothness. One first test run caught the Moonwell depression being too shallow after nearby features were included; deepened its authored amplitude from -10m to -13.5m and retained the intended threshold.
- Integrated `sampleAuthoredTerrainDetail()` into `fixed-terrain-sampler.js`. Returned samples now expose `baseHeightmapHeight`, `terrainDetailHeight`, and combined `terrainHeight`, with source `authored-heightmap+landform-detail`.
- Updated fixed-terrain and shared-surface tests for the combined source. The surface grid still samples the same authoritative sampler, so future mesh vertices and future ground queries can share the refined elevation.
- GitHub Actions run `49823834582` passed all 80 Node tests and the Vite production build.
- Commits: detail module `bb241d8b4b8fb50820694f6785d91c5bce3d7063`; clean-up `9b74b0b7d9f5a4fd88c4c1dffddec5bc9867d038`; detail tests `ec90f049333ca2b350e0fed2ce0fc9ae62261afb`; Moonwell refinement `c2c3b31294a0d3814536be6e527336f3b6302abe`; sampler integration `20270698c98d781dcdb0f592c56583c31f17ab9b`; sampler regression tests `7380063062385bfa021e2e26f7a345b23a8e7eff`, `23bbcc3e0736c80de173a52435a43bc347b1c797`, `c3bdc01fbb8273d694e6857fa460fb1afd1a28e9`.
- Still not connected to the visible prototype map or player runtime. Preserve all current gameplay systems.


## Region-aware terrain surface style and grid color data (2026-12-16)

- Added `src/world/terrain/terrain-surface-style.js` with immutable fixed palettes and classifiers:
  - Forest: forest floor, moss, riverbank, exposed rock.
  - Highlands: grass, mountain meadow, high alpine stone, cliff.
  - Forgotten Kingdom: grass, damp earth, ruin stone, weathered rock.
  - Eclipse Sanctuary: sacred ground, sanctuary stone, Moonwell stone.
  - Shared Forest–Kingdom route: gravel road and shoulder.
- `sampleTerrainSurfaceStyle()` classifies by region, elevation, slope (rise/run), and world position. `sampleFixedWorldSurfaceStyle()` adds road/shoulder handling.
- Extended `buildConservativeSurfaceGridData()` with optional `sampleStyle`. It estimates local slope from the four cell-corner heights and emits a linear-RGB `colors` array aligned one-to-one with position components. Without a callback, `colors` remains null for backward compatibility.
- `buildFixedWorldSurfaceGridData()` now supplies the style sampler. Its future terrain mesh data carries surface colors without changing the live prototype renderer.
- Tests cover all region material classes, steep-slope and elevation bands, palette validity/immutability, invalid inputs, slope calculation, color alignment/range, varied regional colors, and the gravel bridge material.
- GitHub Actions run `49824635751` passed all 89 Node tests and the Vite production build.
- Commits for this step: palettes `540c9e40fe08233525bdbbbbb272e377e5072055`; grid color data `ec04628a8628855cc17613a60cf7ebf4651df822`; fixed-grid adapter `95f813e7f38c7f497ba3c082ccbddf8cfce80d19`; slope/color tests `f7f96bb4463463deada5a0e25c66f6bbb84fbddf`; integration tests `b88c44118064e013be031da6ab9fed2909e412d3`; slope variable correction `8ee183a125919adfacd6df068d035e5613823cf7`.
- Keep this disconnected from `main.js` until the final terrain mesh, boundary topology, and player ground sampler can all be integrated against one shared surface query. Preserve the temporary playable map and all approved player/gameplay systems.


## Slope-aware terrain grid colors (2026-12-16)

- Extended `src/world/terrain/surface-grid-data.js` to accept an optional `sampleStyle` callback. For each accepted cell it estimates slope from the four corner elevations and emits linear-RGB colors aligned to the grid's vertex positions.
- The fixed-world adapter now passes `sampleFixedWorldSurfaceStyle()`, so generated fixed-world grid data carries region-specific material colors and dedicated gravel/shoulder colors for the authored Forest–Kingdom road.
- Generic callers remain backward-compatible with `colors: null` when no style callback is provided. Malformed callbacks/colors are rejected.
- Added tests for slope calculation, RGB validation, palette coverage, color/position alignment, variation across world regions, and the road bridge palette.
- GitHub Actions run `49824832437` passed all 89 Node tests and the Vite production build.
- Commits: palette addition `691e6d2ece05251cef2c8f5815fbea20a92f73f4`; grid color support `ec04628a8628855cc17613a60cf7ebf4651df822`; fixed-grid adapter `95f813e7f38c7f497ba3c082ccbddf8cfce80d19`; tests `f7f96bb4463463deada5a0e25c66f6bbb84fbddf`, `b88c44118064e013be031da6ab9fed2909e412d3`; naming fix `8ee183a125919adfacd6df068d035e5613823cf7`.
- Still no renderer/runtime connection. The next terrain stage should convert the grid's position/index/color data into a reviewed terrain mesh, while preserving a shared height source for the eventual player ground sampler.


## Shared terrain grid vertex topology (2026-12-16)

- Updated `src/world/terrain/surface-grid-data.js` to deduplicate shared vertices between adjacent cells within the same surface domain using the domain plus world X/Z coordinate key.
- Region and route domains deliberately do not share vertices across ownership boundaries. A repeated vertex must resolve to the same authoritative height within tolerance; otherwise grid generation throws.
- Cell indices now reference shared vertices. Vertex colors are averaged across adjacent accepted cells so future vertex normals and material colors can be smooth across the terrain interior.
- This reduces vertex storage relative to four independent vertices per cell and improves Chromebook memory efficiency. It does not yet calculate normals or create a Three.js mesh.
- Added regression test: four adjacent cells in one domain produce nine shared vertices and 24 indices. Updated world-grid integration checks to accept shared vertex counts.
- GitHub Actions run `49825189180` passed all 90 Node tests and the Vite production build.
- Commits: topology `8afc14510901d5c1e14ad5362fd2462d68245530`; tests `b3de13ed887f5922b5f62974688b2c774a6a3a1a`; world integration `a84c62942d7c047ed23af03afbfd4ac94a57979a`.
- Still disconnected from `main.js` and the visible prototype map. Future mesh generation should compute smooth normals from this shared indexed topology and use the existing vertex colors.


## Current handoff update (2026-12-24)

### User's active map instructions
- Continue the existing separate, handcrafted 4 km × 4 km world. Do not restart or rebuild terrain, routes, ravines, or bridge work that already exists.
- Keep the temporary Ranger's Clearing prototype strictly for gameplay testing. Do not add unfinished main-world experiments to it or treat prototype-map changes as main-world progress.
- The user prefers deliberate hand-authored landforms and route placement. Do not use procedural generation to decide the world layout or scatter its features. Smooth erosion/corrosion fields may be used only along fixed, hand-authored water paths.
- Current milestone is a genuinely playable, visible world. Detailed vegetation and later visual polish come after the continuous terrain can be explored.
- Preserve all approved player, animation, movement, camera, climbing, swimming, mining, gathering, and combat systems.

### Prior conversation work that must be preserved
- In the 2026-12-22 project conversations, the separate Highlands / Mossfall–Broken Pass map already had:
  - the authored Mossfall-to-Broken-Pass route;
  - a ravine bridge with terrain-aware approaches and shoulders;
  - guardrails, supports, girders, cross-bracing, individual deck planks and fasteners;
  - wood material variation and UV work.
- Related commits were reported as `17653f9`, `08d2f1c`, `d35d089`, and `65af370`. Bridge scene construction and approach code are referenced from `src/main.js`, but the bridge is not yet fully polished or proof of a complete playable Highlands.
- The Highlands 17 × 17 source heightmap remains a broad landform blockout. The existing authored terrain-detail fields add the Northwatch massif, shoulders, cirques, ravines, glacial valley, Broken Pass saddle, tributaries, and lower foothill drainage. Extend this work rather than replacing it.
- The player's existing 4 km world transform keeps Ranger's Clearing at local scene origin. This is an integration anchor, not permission to turn the prototype clearing into the finished world.

### Current live terrain integration
- `src/main.js` creates `createWorldTerrainRuntime` and updates it around the player's world position in the animation loop.
- Runtime settings currently use 256 m chunks, 12 m live sample spacing, radius 2, and a 16-chunk active limit.
- `world-terrain-chunk-plan.js` creates deterministic polygon-clipped region chunks and the Highlands–Forest river transition chunks. `world-terrain-chunk-mesh-data.js` creates clipped mesh geometry from the same fixed terrain sampler used by gameplay ground queries.
- The four region heightmaps, fixed sampler, terrain detail, surface-style/material pipeline, river surfaces, Forest–Highlands transition, and Mossfall bridge/approach code already exist. Do not recreate these foundations.
- The 2026-12-24 CI coverage reports show 100% coverage of samples inside the authored region/transition domain. Whole-world 4 km grid coverage is about 64.8% because 5,581 sampled positions are outside the currently authored surface domain. These are unowned gaps, not failed samples inside the region polygons; inspect planned route/transition corridors before deciding which gaps need landform connection.

### 2026-12-24 visual verification findings
- CI run `51645550019` built the game and completed the browser visual smoke test. At Ranger's Clearing, diagnostics reported 16/16 terrain chunks loaded, zero queued/failed chunks, and no browser page errors or failed requests. The captured clearing is a deliberately broad, fairly flat meadow; it is not a representative Highlands view and must not be presented as the world reveal.
- A development-only QA teleport was added to inspect the authored Highlands at world coordinate (1100, -1320) without changing the normal player spawn. The resulting screenshot showed the character against a blank beige view even though diagnostics reported 16 loaded chunks and zero failed chunks. This is an unresolved visual integration/camera/frustum issue; do not claim Highlands terrain is visibly playable until the mesh bounds and camera view are diagnosed and a real screenshot confirms ground and landforms.
- QA helper commits: `02a268c1` (development-only landmark teleport), `479a6282` (terrain mesh-bound diagnostics), `f71889bf` (capture Northwatch approach), `2a23f5d1` (include mesh bounds in browser report), and `70ff3203` (upload both clearing and Highlands captures). These are diagnostics only, not new map content.
- Latest automated test runs still fail on two known assertions: the older Ranger's Clearing canopy-ring count (31 within 85 m) and the optional Northwatch summit-trail grade (maximum 85.6%). Do not redirect current terrain work into vegetation or the optional summit trail. Keep these failures visible; do not weaken unrelated terrain tests to manufacture a green run.
- Next work: inspect the new QA report's terrain mesh bounds, player/camera coordinates, and frustum relation; resolve why the actual Highlands view lacks visible ground; then verify the already-authored Mossfall–Broken Pass connection and continuous playable terrain. Continue with the existing handcrafted map and preserve the prototype gameplay systems.


### QA bounds clarification (2026-12-24)
- The browser report from run `51646130116` resolves the earlier blank Highlands capture: all 16 Highlands terrain meshes were present and marked visible, with geometry bounds surrounding the teleported player at scene position (2220, 500.78, -1840). The player resolved to world (1100, -1320), and all 16 terrain chunks were loaded with zero queued or failed chunks.
- The blank view was captured with an unusually shallow QA camera pitch (0.08 radians, about 10° downward), unlike the normal gameplay pitch (0.22 radians). This points to a QA camera framing issue rather than proof of missing terrain geometry. The smoke test has been adjusted to use the normal gameplay pitch and needs a fresh screenshot review.
- Do not rebuild the Highlands terrain because of that earlier blank capture. Inspect the new normal-pitch screenshot first.
