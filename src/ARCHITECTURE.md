# ECLIPSE source organization

## Safety rule for existing gameplay

The current working implementation in `src/main.js` is the source of truth until each subsystem is deliberately extracted and verified. Do not rewrite or replace a finished system just to reorganize files.

Approved systems to preserve include player movement, camera and mouse lock, animation selection and transitions, swimming, climbing, mining, gathering, combat, jumping, falling, landing, and collision behavior.

When the map is replaced, adapt map-specific data and connections (terrain surfaces, water zones, climbable surfaces, object locations, and collision definitions). Do not rebuild the player systems from scratch.

## Migration approach

1. Keep the game running from `src/main.js` while folders are introduced.
2. For speed, a batch may contain multiple independent, self-contained modules.
3. Do not split tightly connected systems (especially player, terrain, and collision logic) just to make a larger batch.
4. Update imports carefully and keep shared state in the existing owner module.
5. Test the complete batch before starting another batch.
6. Never leave two competing copies of a subsystem.
7. If a migration breaks behavior, revert that migration before continuing.

The first organization commit creates folders and documentation only. It intentionally does not change runtime code.

## Extracted modules

- `world/collisions/rock-footprint.js` exports `buildRockFootprint(mesh)` and `rockFootprintDistance(obstacle, x, z)`. These helpers were moved out of `main.js` without changing their implementations. `main.js` remains responsible for creating rocks and invoking the helpers.


## Additional extracted modules (2026-12-15)

- `world/environment/prototype-environment.js` exports `createPrototypeEnvironment(scene)`. It creates the temporary prototype trees and rocks and returns the same shared `environmentColliders` array used by the existing collision code. The player collision radius and all player/terrain collision functions remain in `main.js`.
- `systems/interactions/gathering-node.js` exports `createGatheringNode(scene)`. It creates only the gathering-node visual; gathering interaction behavior and the mutable `gatheringNode` reference remain in `main.js`.
- These are organization-only extractions. Existing geometry, positions, materials, collider data, and gathering behavior were moved without redesign.

- `player/animations/action-lookup.js` exports `createAnimationLookup(actions, getTrimmedRollAction)`. It contains the existing animation-name matching patterns; playback, transitions, and gameplay state remain in `main.js`.


## Organization review — current phase

The current map-independent organization pass is complete. The extracted reusable pieces are:
- `player/animations/action-lookup.js` — animation clip-name lookup only.
- `systems/interactions/gathering-node.js` — gathering-node visual factory only; interaction behavior stays in the entry point.
- `world/collisions/rock-footprint.js` — generic polygon-footprint calculations used by the current prototype environment.
  
The temporary-map environment builder in `world/environment/prototype-environment.js` already exists from an earlier pass. It is prototype-map content and is not a target for further organization now.

The remaining code in `main.js` is intentionally kept together for this phase:
- Player movement, collision response, terrain/surface queries, stair handling, and climbable-surface checks share mutable player and prototype-world state.
- Swimming, climbing, mining, gathering, and combat actions directly coordinate animation state, player state, input, and timers.
- Camera and input handlers share camera/player state and browser event lifecycles.
- Scene, renderer, lighting, and model loading form the application bootstrap.

Do not split these merely to reduce the line count. Further extraction would require designing and testing stable interfaces, and is not needed before the planned map recreation. No temporary-map code should be reorganized as part of this phase.


## Handcrafted terrain foundation (2026-12-15)

- Added `world/terrain/terrain-grid.js`.
- `buildTerrainGrid(heightmap, { width, depth, material })` builds a Three.js terrain mesh from explicit, designer-authored height samples.
- `sampleTerrainHeight(heightmap, x, z, { width, depth })` returns a bilinearly interpolated surface height, or `null` outside the terrain bounds.
- The module does not generate random terrain or choose terrain features. The shape comes entirely from the supplied heightmap.
- This is a standalone foundation only. It is not imported by `main.js`, so the current prototype map and gameplay remain unchanged. Integration will happen after the first authored region data is designed and tested.
- Keep terrain data separate from mesh construction so the world can be handcrafted, revised, and expanded without touching player mechanics.


## Fixed ECLIPSE world layout (2026-12-15)

- Added `world/terrain/world-layout.js` with explicit 4,000 m × 4,000 m world bounds and fixed coordinates.
- Authored five region definitions: Ancient Forest, Highlands, Forgotten Kingdom, Eclipse Sanctuary, and the underground Deep Below.
- Added fixed landmark positions, a river centreline, a mountain-ridge centreline, and intended overland route connections.
- This file is design data only. It does not create meshes, scatter props, generate terrain, or change `main.js`. All coordinates are fixed source data, not random or procedurally generated.
- Next step: author the first terrain elevation samples to fit this layout, then integrate the terrain with the existing player surface/collision logic in a separately testable change.


## First authored elevation data (2026-12-15)

- Added `world/terrain/ancient-forest-heightmap.js` with a fixed 17 × 17 elevation grid covering a 2,000 m × 2,500 m Ancient Forest design section.
- The samples are literal source data. They are not randomly generated and are not created at runtime.
- The data includes world-to-local coordinate conversion for the existing terrain mesh/query helpers.
- This is broad landform/blockout elevation data, not final detailed terrain. Fine local relief, paths, riverbed shaping, cliffs and authored prop placement will need further passes.
- The module is not imported by `main.js`; no playable map or approved gameplay behavior has changed.


## Ancient Forest terrain refinement (2026-12-15)

- Refined the fixed 17 × 17 Ancient Forest elevation samples to create more varied broad uplands and a lower diagonal valley aligned with the authored main river.
- Added a secondary broad valley toward the Mossfall Waterfall landmark.
- This remains fixed source data, not runtime or random terrain generation. The grid is still a coarse blockout; detailed riverbeds, paths, cliffs, local slopes, and prop placement remain future work.
- The heightmap remains disconnected from `main.js`; the playable prototype and approved gameplay systems are unchanged.


## Highlands authored elevation data (2026-12-15)

- Added `world/terrain/highlands-heightmap.js` with a fixed 17 × 17 elevation grid covering X [-250, 2000] and Z [-2000, -100] metres.
- The broad elevation design follows the fixed northern mountain-ridge route, places the high spine around Northwatch Peak, and leaves a lower corridor near Broken Pass.
- All samples are explicit fixed source values; no random or runtime procedural generation is used.
- This is broad landform blockout data. Detailed cliffs, paths, waterfalls, rock formations, and local terrain refinement remain future work.
- The module is not imported by `main.js`; no playable map or approved gameplay system has changed.


## Remaining surface-region elevation blockouts (2026-12-15)

- Added `world/terrain/forgotten-kingdom-heightmap.js` with a fixed 17 × 17 grid covering X [0, 2000], Z [0, 2000] metres. The broad shape includes a raised eastern Crownkeep ridge and a lower Sunken Courtyard basin.
- Added `world/terrain/eclipse-sanctuary-heightmap.js` with a fixed 17 × 17 grid covering X [-1750, 0], Z [-2000, 0] metres. The broad shape includes an elevated sanctuary shelf and a sheltered lower hollow around the Moonwell.
- Both files contain literal authored elevation values and local-coordinate helpers. No runtime generation or random terrain is used.
- These are coarse landform blockouts only. Region edge heights still need a dedicated seam/transition review before meshes are connected; detailed cliffs, paths, riverbeds, and local terrain remain future work.
- Neither module is imported by `main.js`; the playable prototype and approved gameplay systems remain unchanged.


## Terrain overlap audit (2026-12-15)

- Added world/terrain/TERRAIN_SEAM_AUDIT.md before runtime integration.
- The four heightmap rectangles overlap substantially, and their sampled elevations can differ by up to 115.1 m in shared rectangular coverage.
- These comparisons are not necessarily real region-boundary seams: world-layout.js defines irregular region polygons, but buildTerrainGrid currently builds unrestricted rectangles.
- Do not add all four rectangular meshes directly to the scene. First implement deterministic region masking/ownership, then author explicit transition corridors and matching edge elevations. The visual terrain and player ground sampler must use the same rules.
- This audit is documentation only; no runtime or approved gameplay code changed.


## Deterministic surface region boundaries (2026-12-15)

- Added `world/terrain/region-boundaries.js`, a standalone helper built directly on `WORLD_REGIONS`.
- Exports `isPointInRegionPolygon` (edge-inclusive point-in-polygon), `findSurfaceRegionAt` (one deterministic owner or null), `getRegionMaskAt` (all matching region IDs plus owner/overlap status), and `distanceToRegionBoundary` (nearest edge distance in world metres).
- Underground regions are excluded from surface ownership. When authored surface polygons overlap, the first matching surface region in `WORLD_REGIONS` wins. The helper also reports every match so overlaps are visible to later map-design work.
- Added `world/terrain/region-boundaries.test.js` using Node's built-in test runner. Run with `node --test src/world/terrain/region-boundaries.test.js`; no dependency or package-script change is required.
- This module is not imported by `main.js`. It does not clip meshes, blend elevations, or change gameplay. Terrain rendering and ground sampling still need a shared integration design before runtime connection.


## Authored region polygon relationship audit (2026-12-15)

- Added `world/terrain/REGION_BOUNDARY_DESIGN.md` after measuring the actual region polygons, not just the rectangular heightmap bounds.
- Only Ancient Forest / Eclipse Sanctuary overlap: approximately 137,791.5 m² (0.138 km²). The other five region pairs are separated by gaps ranging from 138.6 m to 1,000.0 m.
- Proposed a connected-world route network using the Forest as the hub: Forest ↔ Kingdom road, Forest ↔ Highlands mountain pass, and Forest ↔ Sanctuary transition. Optional direct Highlands ↔ Sanctuary saddle; no first-pass direct Kingdom ↔ Sanctuary connection.
- The Forest / Sanctuary overlap is currently assigned to Forest by array order in the boundary helper. This is deterministic but not an approved artistic decision; resolve that overlap deliberately before clipping terrain.
- Design/documentation only. No polygon coordinates, heightmaps, runtime code, or gameplay systems changed.


## Authored Forest / Sanctuary transition (2026-12-15)

- Added `world/terrain/region-transitions.js` with a fixed world-space corridor following the existing Ranger's Clearing → Eclipse Sanctum route through the actual Ancient Forest / Eclipse Sanctuary polygon overlap.
- The corridor has an authored centerline and 170 m half-width. `getForestSanctuaryTransitionAt(x, z)` returns smooth Forest/Sanctuary blend weights and distance to the centerline for points inside the corridor.
- Updated `world/terrain/region-boundaries.js`: within the overlap, Forest owns the Forest-side half of the corridor, Sanctuary owns the Sanctuary-side half, and the remaining overlap belongs to Sanctuary. Other overlaps retain the previous deterministic source order.
- Added regression tests for both sides of the corridor and the Sanctuary-owned overlap outside it.
- These helpers remain disconnected from terrain meshes and player ground-height sampling. When terrain is integrated, rendering and surface queries must use the same transition result. No `main.js`, prototype map, or approved gameplay system changed.


## Heightmap connection-point audit (2026-12-15)

- Extended `world/terrain/TERRAIN_SEAM_AUDIT.md` with bilinearly sampled heights at the documented nearest polygon connection points.
- First-pass absolute endpoint differences: Forest/Kingdom 2.60 m; Forest/Highlands 132.12 m; Forest/Sanctuary 15.23 m; optional Highlands/Sanctuary 93.95 m.
- Recommended order: author the Forest/Kingdom road corridor; reconcile the approved Forest/Sanctuary transition; design Broken Pass as a long climbing pass with intermediate shelves; defer the optional Highlands/Sanctuary saddle.
- Documentation only. Heightmaps, world layout, runtime meshes, ground sampling, and gameplay systems remain unchanged.


## Authored Forest–Kingdom route (2026-12-15)

- Added `world/terrain/region-routes.js` with a fixed 13-point Ranger's Clearing → Old Village centerline and a deterministic distance sampler.
- The reference route is approximately 2,186 m long, with a 12 m road width and 24 m shoulder zone. Control-point elevations use the current fixed heightmaps; the unassigned region gap uses one explicit authored midpoint.
- The upper village approach uses a winding switchback profile; the largest coarse segment grade is approximately 8%.
- Added `world/terrain/region-routes.test.js` for route data, endpoints, and invalid-distance behavior.
- This is design/query data only. It does not create meshes, deform terrain, alter `main.js`, or change player/gameplay systems. Tests and StackBlitz preview have not been run.


## Fixed road corridor query (2026-12-15)

- Extended `world/terrain/region-routes.js` with `getAuthoredRouteCorridorAt(x, z)` for the Forest–Kingdom route.
- It returns nearest centerline coordinates and reference height, segment/progress information, signed lateral offset, and a road/shoulder/outside classification.
- Road width is 12 m. The combined shoulder width is 24 m (12 m on either side), giving an 18 m outer grading radius from the route centerline. The shoulder weight smoothly fades to zero at that outer edge.
- Added tests to `world/terrain/region-routes.test.js` for road and shoulder boundaries, outside points, endpoints, and malformed inputs.
- This helper is not connected to terrain mesh construction, heightmap deformation, `main.js`, or player ground sampling. It does not alter the prototype map or any approved gameplay system. Test execution and StackBlitz verification remain pending.



## Forest–Kingdom road cross-section (2026-12-15)

- Added `world/terrain/region-route-cross-section.js` with a fixed first-pass road profile: 2% crossfall from the centerline toward either road edge, then a smooth shoulder blend toward a caller-supplied base-terrain elevation.
- The helper reuses `getAuthoredRouteCorridorAt`; it does not duplicate corridor geometry or width rules.
- Shoulder elevation deliberately remains unresolved unless the future shared terrain sampler supplies a finite base height. This avoids inventing terrain elevations or creating a hidden seam.
- Added `world/terrain/region-route-cross-section.test.js` for crossfall, shoulder blending, unresolved-base behavior, and invalid/outside inputs.
- Design/query code only: no heightmaps, meshes, `main.js`, prototype map, or approved player/gameplay systems changed. Tests and StackBlitz preview have not been run.


## Shared fixed-terrain sampler (2026-12-15)

- Added `world/terrain/fixed-terrain-sampler.js` as the first shared world-space height query for the four authored surface heightmaps.
- `sampleFixedTerrainAt(worldX, worldZ)` first asks `region-boundaries.js` for the authoritative surface owner, then converts world coordinates to that heightmap's local centered coordinates and reuses `sampleTerrainHeight` for bilinear interpolation.
- The query returns the selected region ID, world position, base terrain height, and source label. Invalid coordinates, unassigned world space, missing terrain data, or out-of-rectangle samples return `null`; it never averages overlapping heightmaps or invents terrain.
- `sampleFixedTerrainHeight` is a convenience wrapper for callers needing only the numeric base elevation.
- Added `world/terrain/fixed-terrain-sampler.test.js` for all surface landmarks, world-to-local conversion, Forest/Sanctuary ownership, outside-world behavior, invalid inputs, and the height-only wrapper.
- This is a standalone query foundation. It is not imported by `main.js`, does not render terrain or roads, and does not change the temporary map or any approved player/gameplay systems.
- Tests and StackBlitz preview have not been run in this environment. Run `node --test src/world/terrain/fixed-terrain-sampler.test.js` when a Node-capable terminal is available.


## Unified fixed-world surface query (2026-12-15)

- Added `world/terrain/fixed-world-surface-sampler.js` as a shared query layer over the authoritative fixed-terrain sampler and the authored Forest–Kingdom road corridor/cross-section.
- `sampleFixedWorldSurfaceAt(x,z)` gives road overlays priority, returns base terrain elsewhere, and uses the same base height for shoulder blending. It preserves a null shoulder elevation when the surrounding base terrain is unavailable, including the polygon gap bridged by the authored road.
- `sampleFixedWorldSurfaceHeight(x,z)` provides a numeric-only interface suitable for future mesh and player ground-sampling callers. This is not yet connected to either runtime path.
- Added `world/terrain/fixed-world-surface-sampler.test.js` for base-terrain passthrough, road overlay precedence, shoulder blending, missing-base gap behavior, invalid coordinates, and numeric-query consistency.
- Commits: implementation `8a895ed3b0485867676a588fbdabda968c27423d`; initial tests `98b030bc6df744281f4ccc73c958896d4a0b7478`; strengthened gap regression `b7d4d98e338dcfc96d3a3e8d1699f37db46ae2e7`.
- Node tests were not executable through the available GitHub connector in this session; no test pass is claimed. StackBlitz/browser preview was not run. The existing prototype and all player/gameplay systems remain untouched.
- Next: run the terrain-focused Node test files in a Node-capable checkout, correct any failures, then design a clipped/region-owned mesh builder that consumes this exact surface sampler rather than a separate height calculation.


### Shared road and terrain surface query — control-point coverage

- `world/terrain/fixed-world-surface-sampler.js` is now the single query entry point for future terrain mesh vertices and player ground sampling: authored road surfaces take priority, road shoulders blend only toward an authoritative base-terrain sample, and ordinary locations use the fixed region-owned terrain sampler.
- Added regression coverage that samples every fixed Forest–Kingdom route control point through this shared entry point and checks that the returned road height matches the authored control-point height.
- Added an explicit regression for the `gap-center` bridge control: its road remains grounded from authored road data while base terrain and region ownership correctly remain absent. This protects against accidentally fabricating a terrain fill beneath the road.
- This is still query infrastructure only. No terrain mesh, clipping, player ground sampler, `main.js`, prototype map, or approved gameplay system has been connected or changed.
- Test command: `node --test src/world/terrain/fixed-world-surface-sampler.test.js`. It was not executable in this session because a repository checkout/runtime was unavailable; no test pass is claimed. StackBlitz was not tested.
- Next: design a region-clipped terrain mesh strategy that samples this exact surface query and handles polygon edges without drawing across unassigned gaps or creating cracks at region transitions.


## Conservative fixed-world surface grid foundation (2026-12-16)

- Added `world/terrain/surface-grid-data.js`, a renderer-independent grid-to-triangle data builder. It samples the supplied authoritative surface query at each cell's four corners, four edge midpoints, and centre.
- A cell is emitted only when all nine probes have finite heights and share one ownership domain: a single terrain region or a single authored route. This rejects cells crossing detected region boundaries, cells with unresolved shoulder heights, and terrain/road transition cells. Explicit route surfaces can remain continuous across an unassigned base-terrain gap without creating underlying terrain.
- The builder has a 40,000-cell safety cap and emits plain position/index arrays; it does not import Three.js or allocate GPU resources.
- Added `world/terrain/fixed-world-surface-grid.js` as the adapter that supplies `sampleFixedWorldSurfaceAt`, ensuring future grid vertices use the same query intended for player ground sampling.
- Added `world/terrain/surface-grid-data.test.js` for accepted terrain cells, region-boundary rejection, authored road bridge handling, unresolved shoulder rejection, bounds subdivision, invalid input, and the safety cap.
- Validation: ran a local Node test harness for the six grid-data cases; 6 passed, 0 failed. This was not a full repository checkout/test run. Existing terrain sampler tests and StackBlitz/browser preview were not run.
- Limitation: this is conservative nine-point masking, not mathematically exact polygon clipping. It can leave visible gaps at coarse boundaries and must not yet be treated as final terrain integration. Tune grid resolution and/or implement exact polygon clipping before connecting a renderer.
- No `main.js`, live terrain rendering, player ground sampling, temporary prototype map, character system, or approved gameplay system was changed.
- Commits: grid data `15c8755898c5f68a97803aefb27d9ffc628127df`; tests `a78132388cf2570da31b955cc835d57e8beca2bc`; shared sampler adapter `af833ecb2fdad7a3a3e1c291d5e8bc56ca11b596`; Chromebook cap `feb88289b3b8d0156121dea492789b55172790ef`; architecture `49ad848c9218c047f779dd4ec5251c52f225dded`; cap documentation `30e2e6d055299c7c5837beec8402457b6311662b`.
- Next: test the adapter against real authored region interiors, boundaries, Forest/Sanctuary transition and the Forest–Kingdom bridge; then decide between exact polygon clipping and a finer adaptive grid before any runtime mesh integration.


## Fixed-world grid integration checks (2026-12-16)

- `world/terrain/fixed-world-surface-grid.integration.test.js` exercises the authored heightmaps, deterministic region ownership, unified terrain/road sampler, and fixed-world grid adapter together.
- It checks authored landmark coverage, 100 m and 50 m full-world grid builds, finite geometry/index data, vertex height consistency with the shared surface sampler, and the Forest–Kingdom road bridge over the unassigned polygon gap.
- Run the repository suite with `npm test` (`node --test`). These checks are committed but must be run in a Node-capable checkout before runtime integration.
- This remains test-only infrastructure. Do not connect the grid to the visible renderer or player ground sampler until tests pass and polygon-boundary topology is reviewed.


## Automated CI verification (2026-12-16)

- GitHub Actions now runs `npm test` and `npm run build` on pushes to `main` and pull requests.
- First successful full CI run: commit `0fd371b1726e336bf856ce80d60e112ba0dfb35c`; all 41 tests passed and the Vite production build passed.
- The test suite is now remotely verifiable without relying on a local StackBlitz terminal. CI success does not establish that the browser preview or rendered terrain was visually tested.
- Continue to keep the fixed-world mesh disconnected from the live prototype until irregular region boundaries and mesh topology are reviewed.


## Adaptive boundary refinement

- The renderer-independent surface-grid builder now subdivides mixed-ownership cells once by default, retaining grounded child cells while rejecting unresolved children. Optional depth is bounded to 0–2 and total visited cells to 80,000.
- Diagnostics expose accepted/rejected/subdivided/visited cell counts. This is a conservative improvement only; it is not exact polygon clipping and does not guarantee watertight region seams.
- Automated CI must pass before further integration. The mesh remains disconnected from the live game.


## Adaptive refinement test behavior and verification (2026-12-16)

- Mixed-domain cells are subdivided into four children up to the configured depth. A parent probe that is unresolved does not automatically make all child cells invalid: if each child independently has nine finite, same-domain probes, it can be emitted safely.
- Regression coverage now verifies recovery of four grounded child cells from one unresolved parent shoulder probe, and verifies that ownership-boundary children remain conservatively rejected.
- GitHub Actions run `49804320081` passed all 43 Node tests and the Vite production build for source commit `ab64e03e829516f053cddaac1ec07945c5b7c7b4`.
- This does not prove exact polygon clipping, watertight seams, visual quality, or runtime behavior. Keep the terrain grid disconnected from `main.js` until topology is reviewed.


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

- Added `world/terrain/polygon-intersection.js` with Sutherland–Hodgman clipping for convex polygons and a simple-polygon intersection routine that ear-clips each input, then intersects every triangle pair.
- The returned convex pieces have disjoint interiors because each source triangulation has disjoint triangle interiors. Shared edges may remain.
- Added tests for both clip windings, edge-only contact, separated polygons, concave intersection decomposition, invalid inputs, and all authored surface-region pairs.
- The authored outline audit finds one positive-area overlap: Ancient Forest / Eclipse Sanctuary. The other surface-region pairs have no positive-area overlap.
- GitHub Actions run `49817472534` for commit `2e476cfe0ee4551818738ebe55ffff2d8eb59c3a` passed all 58 Node tests and the Vite production build.
- This is an intersection/audit primitive, not polygon difference or final ownership clipping. It does not yet subtract the Sanctuary-owned area from Forest triangles or partition the transition corridor. Keep it disconnected from the runtime.


## Exact simple-polygon difference foundation (2026-12-16)

- Extended `world/terrain/polygon-intersection.js` with `subtractConvexPolygon` and `subtractSimplePolygons`.
- The difference routine triangulates both simple polygons, then subtracts each clip triangle from the current convex subject pieces using half-plane splitting. It returns convex pieces with disjoint interiors and a summed area; shared edges may remain.
- Added a configurable `maxPieces` guard (default 50,000) to prevent unbounded fragment growth.
- Regression tests cover inner-rectangle subtraction, concave polygon difference, disjoint and fully covering cases, fragment-limit enforcement, and area reconstruction for the actual Forest/Sanctuary outlines.
- GitHub Actions run `49817860465` for commit `cef4c7a2c49aa7d8e604f41473c9f386912aa0d1` passed all 63 Node tests and the Vite production build.
- This still does not create the final world ownership partition. In particular, the Forest/Sanctuary transition corridor must be clipped and split according to the same progress threshold used by `findSurfaceRegionAt`. Do not connect these pieces to the live renderer or player ground sampler yet.


- Additional winding/convexity regression coverage was added for convex subtraction. GitHub Actions run `49818137776` for commit `73298f3c1dde564cf59de0639d0866bb1ad7e83e` passed all 64 Node tests and the Vite production build.


## Forest / Sanctuary transition regression coverage (2026-12-16)

- Added `region-transitions.test.js` to verify authored centreline progress (0, 0.5, 1), inclusive corridor half-width, outside-corridor rejection, invalid input handling, and the surface-owner switch at the 50% progress threshold.
- GitHub Actions run `49818417790` for commit `f87ed9cae4b14971115e7b42d147dfb979504a4c` passed all 68 Node tests and the Vite production build.
- The tests confirm the current transition rule but do not turn its curved buffer and progress boundary into a clipped mesh polygon. Keep runtime integration deferred until that geometry is represented without changing ownership semantics.


## Exact exclusive region geometry foundation (2026-12-16)

- Added `world/terrain/region-ownership-geometry.js` with `buildExclusiveRegionGeometry()`. It computes exact exclusive pieces for each authored surface polygon by subtracting every other surface region, and records positive-area overlaps separately.
- The builder rejects triple-region overlaps until a dedicated multi-region arrangement is implemented. It has per-region fragment limits and validates its options.
- The current authored world produces four exclusive-region records and one unresolved overlap pair: Ancient Forest / Eclipse Sanctuary. That overlap is deliberately withheld rather than assigned incorrectly; the existing corridor uses nearest-centreline distance and a 50% progress threshold, which still needs a geometrically equivalent clipping representation.
- Added tests for area reconstruction, exclusive-piece containment, overlap preservation, invalid limits, and explicit rejection of triple overlaps.
- This is design/geometry data only. It does not create Three.js meshes, change the shared terrain sampler, or connect to `main.js`. Keep it disconnected until the transition overlap is resolved with geometry that exactly matches `findSurfaceRegionAt()`.

- The exclusive-region geometry foundation has passed all 68 repository Node tests and the Vite production build (GitHub Actions run `49821774078`, commit `2378444bc294c456b763a8605f18f4fb08a010b7`). The result exposes union area separately from the sum of source polygon areas, since the latter double-counts shared overlap.


## Authored secondary landform detail (2026-12-16)

- Added `world/terrain/terrain-detail.js` with deterministic, region-specific secondary sculpting: rolling forest relief and local hummocks/cuts; a sharper Highlands ridge spine, Northwatch shoulder, and Broken Pass saddle; a Crownkeep crest and Sunken Courtyard depression; and the Sanctuary shelf, Moonwell hollow, and outer rim.
- Detail is explicit mathematical shaping over the fixed broad heightmaps, not random generation. The profiles are smooth radial/line-distance features with small rolling relief.
- Integrated the detail layer into `fixed-terrain-sampler.js`. Each sample now reports `baseHeightmapHeight`, `terrainDetailHeight`, and their combined `terrainHeight`. The shared surface sampler and future mesh-grid adapter therefore consume the same refined elevation query.
- No runtime renderer, `main.js`, temporary prototype map, player ground sampler integration, or approved gameplay system was changed. This remains future-world terrain data and shared query infrastructure.
- GitHub Actions run `49823834582` passed all 80 Node tests and the Vite production build.


## Region-aware terrain surface style and grid colors (2026-12-16)

- Added `world/terrain/terrain-surface-style.js` with fixed linear-RGB palettes for forest floor/moss/riverbank/rock, highland grass/meadow/alpine stone/cliff, kingdom grass/damp earth/ruin stone/weathered rock, Sanctuary ground/stone/Moonwell stone, and road gravel/shoulder.
- `sampleTerrainSurfaceStyle()` classifies terrain from region, elevation, slope, and world position. `sampleFixedWorldSurfaceStyle()` also assigns the road and shoulder palettes.
- Extended `buildConservativeSurfaceGridData()` with an optional `sampleStyle` callback. When supplied, it estimates per-cell slope from corner heights and emits one linear-RGB color per emitted vertex. The fixed-world grid adapter now supplies the region-aware style sampler.
- Generic grid callers remain compatible: colors are `null` unless a style callback is provided. Invalid callbacks or colors are rejected.
- Tests cover region/material identity, slope thresholds, landmark materials, palette validity/immutability, slope estimation, vertex color count/range, and the road-bridge gravel palette.
- GitHub Actions run `49824635751` passed all 89 Node tests and the Vite production build.
- This is still disconnected from the visible prototype renderer; no `main.js`, player runtime, or approved gameplay system was changed. The fixed-world grid now contains the style data that a later renderer can turn into vertex colors/material variation.


## Slope-aware vertex color data (2026-12-16)

- Extended `surface-grid-data.js` with optional `sampleStyle` support. The builder estimates a cell's rise/run slope from the four sampled corner heights and emits one linear-RGB color per emitted terrain vertex.
- `fixed-world-surface-grid.js` supplies `sampleFixedWorldSurfaceStyle()`, so the fixed grid now includes region-specific terrain colors plus dedicated gravel-road and road-shoulder colors.
- Generic surface-grid callers remain compatible and receive `colors: null` unless they supply a style callback. Invalid callbacks and invalid RGB triplets fail explicitly.
- GitHub Actions run `49824832437` passed all 89 Node tests and the Vite production build. This grid data is still not attached to the live renderer or prototype map.


## Shared terrain grid vertices (2026-12-16)

- `buildConservativeSurfaceGridData()` now reuses vertices shared by adjacent cells in the same surface domain, keyed by domain and world X/Z. Region and route domains remain separate at their boundaries.
- Shared vertices must resolve to consistent surface heights; inconsistent samples throw rather than silently creating cracks.
- Per-vertex style colors are accumulated from adjacent cell samples and averaged, supporting smoother material transitions. Indices now reference the shared vertex buffer instead of duplicating four vertices per cell.
- This reduces geometry storage and enables smooth normal calculation by a later renderer. It does not itself create normals or connect to the runtime.
- GitHub Actions run `49825189180` passed all 90 Node tests and the Vite production build.
