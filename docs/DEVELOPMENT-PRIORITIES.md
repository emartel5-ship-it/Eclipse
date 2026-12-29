# ECLIPSE development priorities

This file is the durable work queue for the project. Keep it updated as work is completed so map-quality improvements and smaller technical fixes are not lost between sessions.

## Primary milestone: a complete, inspectable world map

The map is the immediate priority. The game does not need to be content-complete before the player can explore a substantial world.

- [x] Implement an isolated full-world 3D view of the 4 km × 4 km authored surface, with orbit and overhead inspection cameras.
- [x] Add one-click camera focus presets for all four surface regions so the preview can inspect each major landmass without manual panning.
- [ ] Open and visually inspect the rendered preview on a real browser; implementation and CI success do not count as visual inspection.
- [ ] Inspect the rendered terrain visually; numerical tests alone do not establish visual quality.
- [x] Establish a repeatable in-game visual QA checklist covering all four biomes, region connections, chunk boundaries, materials, water and realism criteria. Actual screenshot-based sign-off remains outstanding.
- [ ] Refine large-scale mountain systems into connected, naturally rounded ranges, massifs, foothills, passes and cirques.
- [x] Add a second western cirque above the main glacial trough, with a raised broken rim and a connected outlet.
- [x] Widen the western cirque outlet into a shallow confluence hollow where it joins the main glacial trough; guard the live relief with a regression test.
- [x] Extend eastern cirque drainage through the lower southern Highlands foothills.
- [x] Broaden the eastern outlet's lower junction into a shallow foothill confluence hollow, protected by an authoritative-sampler regression.
- [x] Add a second broad north-east shoulder ridge parallel to the hanging-valley wall, strengthening the connected outer massif.
- [x] Broaden the Highlands northern spur into a low outer shoulder; a live-sampler regression checks its crest-to-flank taper.
- [x] Broaden the Highlands eastern spur into a low outer shoulder, preserving its crest-to-flank transition on the authoritative live surface.
- [x] Broaden both the western and eastern Highlands buttresses into wider mountain shoulders; each has authored and live-sampler relief checks.
- [x] Audit the live Northwatch summit against the western gateway foothills so mountain scale is checked in the authoritative sampler, not inferred from the base heightmap alone.
- [x] Shape the Broken Pass outlet as a connected ravine and lower fan into the western Highlands foothills.
- [ ] Refine broad valleys, basins, drainage corridors and transitions between the four surface regions.
- [x] Add a lower southwest entry saddle and a raised inner-wall bench to the Eclipse Sanctuary caldera while preserving the southern rim summit.
- [x] Carry runoff from the Sanctuary southern gate and caldera rim down into the lower inner basin; protect its live-surface incision with a regression test.
- [x] Carve a shallow, connected western gate approach through the Forgotten Kingdom escarpment foot to the outskirts of the Old Village terrace while preserving the settlement rise.
- [x] Connect Crownkeep's rounded eastern shoulder into the southern ridge with a broad spur.
- [x] Widen the Crownkeep spur into a low outer hill shoulder, with authored and live-sampler crest-to-flank regression coverage.
- [x] Cross-biome ridge-shoulder batch complete in the authored surface sampler: Forest north/south ridges, both Highlands buttresses, Sanctuary outer rim and Crownkeep spur. Each feature has focused relief regression coverage; the live-sampler checks confirm integration where the regional ownership geometry permits direct comparison.
- [x] Broaden the Forgotten Kingdom southern ridge into a low outer shoulder; test the crest-to-foothill taper on the live surface.
- [x] Broaden the Sanctuary southern caldera rim into a low outer shoulder, with authored/live sampler regression coverage.
- [x] Broaden the Sanctuary's northern and western outer caldera rim into a low connected shoulder, protected by authored and live-sampler checks.
- [x] Shape the Sunken Courtyard as an asymmetric basin with a broken rim, a southern outlet notch and a shallow approach from the Old Village.
- [x] Broaden the Ancient Forest river into a low floodplain with a softer inner terrace around the channel.
- [x] Broaden the Ancient Forest eastern ridge with a rounded low-amplitude shoulder; the live sampler regression protects the crest-to-flank relief.
- [x] Broaden the Ancient Forest western spine into a low connected upland shoulder; a live-sampler regression protects the ridge-to-outer-slope transition.
- [x] Broaden the northern Rootwood ridge into a connected upland shoulder, checked against the authoritative live terrain sampler.
- [x] Broaden the Ancient Forest southern ridge into a low foothill shoulder, with a live-sampler crest-to-flank regression.
- [x] Connect the main river's Highlands–Forest gorge profile to a live, terrain-sampled animated water ribbon; it joins the existing Forest river at the transition outlet. A measured-grade pass identifies the steep middle reach as rapids and adds separated, terrain-following foam streaks there. The gorge and Forest ribbons now share the same outlet water elevation, protected by a regression test. No waterfall is fabricated because the authored profile has no verified vertical break. Visual water/bank fit still needs screenshot-based inspection.
- [x] Continue the Sunken Courtyard outlet as a broader, graded foothill swale; live-sampler tests protect its upper fan and downstream corridor.
- [x] Add full-length river elevation sampling and uphill/downhill diagnostics to the map preview.
- [ ] Check that region boundaries do not create cliffs, shelves, holes or abrupt material/height changes.
- [x] Generalize transition-corridor geometry into a reusable deterministic helper and authored cross-section sampler. The Highlands–Forest gorge now uses measured endpoint profiles, an active four-station cross-section landform, and a progress-faded bank-relief pass. Synthetic and live-sampler regressions protect rounded shoulders and exact endpoint preservation.
- [x] Replace piecewise-linear gorge station and bank interpolation with shape-preserving cubic interpolation. This removes grade kinks at measured stations while preventing overshoot beyond the authored elevation/profile samples; synthetic tests cover derivative continuity, monotonic descent and bank bounds.
- [x] Cache prepared longitudinal interpolation curves for deeply immutable transition definitions, avoiding repeated station-profile setup during chunk sampling. Mutable test/design definitions deliberately bypass the cache so edits cannot return stale heights.
- [ ] Compare any procedural-geology replacement against the authored map before considering integration.
- [x] Add an isolated multi-flow, priority-flood and stream-power terrain experiment; compare its output against the droplet baseline before any live integration.
- [ ] Preserve the existing live terrain until a replacement has passed visual and technical review.

## Small terrain and engineering improvements to keep progressing alongside the map

- [ ] Keep chunk-edge heights and normals continuous across neighboring chunks.
- [x] Test region ownership and triangle coverage at polygon boundaries; the preview now reports adjacent terrain grades and region-seam height deltas.
- [x] Add a live fixed-sampler regression that samples both sides of the Forest–Kingdom shared boundary every 5 m and checks for a cross-seam height discontinuity; The denser 150-station audit is awaiting CI verification.
- [ ] Measure full-world preview coverage and identify gaps rather than silently filling them.
- [x] Historical coverage investigation identified missing main-river samples around the central Highlands-to-Forest connector. The active authored gorge transition and Forest outlet apron now resolve the river route: the latest 16 m audit reports 261/261 centreline samples covered, and the 42-station ×7-offset gorge survey reports 294/294 cross-section samples covered. This does **not** mean the surrounding 4 km surface is fully covered; broad unowned areas still need a world-wide coverage map and deliberate four-biome landform/ownership design.
- [x] Keep preview sampling deterministic and reduce temporary memory overhead for Chromebook-class hardware.
- [x] Share a bounded LRU terrain-sample cache across live chunk builds so adjacent chunks reuse common edge and derivative samples; cache capacity is configurable and clears on runtime disposal.
- [x] Add a repeatable four-biome terrain mesh benchmark command (`npm run benchmark:terrain`) with multiple distinct landmark-adjacent chunks per biome, a shared per-biome cache, per-chunk timings, geometry counters and cache-reuse statistics. This avoids the misleading same-chunk warm-loop measurement; timings remain diagnostic, not CI pass/fail thresholds.
- [ ] Profile chunk generation, memory use and draw cost on Chromebook-class hardware; run the benchmark on the target Chromebook and retain a baseline report.
- [x] Add browser-based visual smoke captures of the actual streamed game scene to CI, so terrain/river/road screenshots can be reviewed alongside numeric reports. Keep this separate from the isolated map preview and treat screenshots as evidence for human/model inspection, not automatic realism sign-off.
- [x] Expose per-chunk build duration (last, average and maximum) in live runtime diagnostics; retain the one-chunk-per-update cap so terrain generation cannot burst-build the entire desired window in one frame. Use these timings for device-specific profiling before changing chunk density or concurrency.
- [ ] Verify river and waterfall geometry sits on the terrain surface and does not float or cut through banks; the gorge now has authored rounded bank shoulders while preserving the measured river bed, but visual bank clearance is not yet inspected.
- [ ] Check landmark anchor heights and route grades against the actual terrain.
- [x] Maintain regression tests for the Highlands hanging valley, bench, wall and Broken Pass outlet corridor.
- [ ] Expand regression coverage for ridge, cirque and cross-region pass continuity.
- [ ] Keep preview-only tooling isolated from the live game scene.

## Later environmental detail pass

Do these after the broad map forms and region layout are stable:

- [ ] Natural road shoulders, uneven trail edges and terrain blending.
- [ ] Small rock formations, scree, boulders and cliff breakup.
- [ ] Vegetation distribution by elevation, slope, moisture and region.
- [ ] Forest floor variation, clearings, marsh edges and stream banks.
- [ ] Local landmark dressing and environmental storytelling.
- [ ] Material and lighting polish. Shader work remains postponed until the map is ready.

## Later game-content work

- [ ] Expand traversal, abilities, enemies, encounters, story, audio and progression after a substantial playable map exists.

## Current progress

- Full-world preview page and mesh-data builder are implemented in `world-map-preview.html` and `src/world/terrain/world-map-preview.js`. The preview now has 3D orbit, overhead map inspection, and one-click focus controls for the Forest, Highlands, Kingdom and Sanctuary.
- Preview samples the authored surface at 16 m spacing, shows region labels, landmark anchors and the main river, and reports terrain coverage/elevation diagnostics.
- Preview is a separate Vite build entry and does not modify the live streamed terrain.
- Preview region sample counting uses linear-time accumulation. The preview also stores compact region IDs instead of retaining every full sample object, reducing Chromebook-side memory overhead.
- The overview now reports maximum adjacent grade, region-boundary edge count and maximum height delta across region seams; the scan checks each grid edge once without allocating per-sample temporary arrays.
- The preview now offers an overhead camera for map reading and reports the authored river's net elevation drop, cumulative uphill sections and maximum grade. These measurements identify where the actual river/terrain needs refinement.
- Automated tests cover preview grid dimensions, valid mesh data, region membership totals, landmarks and spacing validation.
- CI run #562 passed all 356 automated tests and the Vite build after the landscape solver's double-precision correction (commit `c3c11a74047279f5a2ca0783522a0f1ff5801ea9`). CI run #569 also passed all tests and the Vite build with the river-profile diagnostics and overhead camera (commit `08013d4b90b83de16aafa2f86422e41ec77f5f08`). A small follow-up removes distance fog in overhead mode.
- CI run #579 passed the corrected Highlands landform regression tests and Vite build (commit `af379f9513b7cd81e2efe4757b896391496c8a38`).
- CI run #585 passed all automated tests and the Vite build for the Broken Pass outlet and Ancient Forest floodplain changes.

## Working rules

1. Map progress is the main milestone; do not wait for the entire game to be finished before exposing a playable map.
2. Small improvements remain tracked and may be completed alongside map work.
3. Do not call a terrain change visually successful without inspecting an actual render.
4. Keep experimental terrain separate from the live map until comparison and regression checks pass.
5. Avoid adding decorative props before the large-scale landforms and region layout are stable.
6. Do not start shader work ahead of the map milestone.


## External terrain benchmark

- Normal Height source inspection and the ECLIPSE comparison are documented in `docs/TERRAIN-GENERATION-BENCHMARK.md`.
- ECLIPSE now has an optional independent priority-flood/MFD/stream-power solver in `src/world/terrain/landscape-evolution.js`; it remains isolated and is not connected to live terrain.
- The existing droplet solver remains the default so both methods can be compared on identical seeds and dimensions.
- The live chunk runtime now shares a bounded 16,384-entry terrain sample cache across chunk builds by default; adjacent chunk builds reuse common world-space samples while Chromebook memory remains capped. Cache capacity is configurable, cache statistics are exposed in runtime diagnostics, and disposal clears retained samples.
- Live chunk generation now reports last, average and peak build duration plus the number of chunks built. The runtime intentionally builds at most one chunk per update (called from the animation loop), spreading the initial terrain queue across frames; deterministic tests verify this cap and timing diagnostics. Real Chromebook timing, GPU memory and draw-call profiling remain outstanding.
- The live Highlands heightfield now includes a shallow Broken Pass outlet ravine and foothill fan; regression tests verify the lower corridor through both the authored detail sampler and authoritative live terrain sampler.
- The live Ancient Forest heightfield now widens the main river's valley into a broad floodplain with a gentle inner terrace; tests compare the channel and bank through both the authored detail and authoritative live samplers.
- The live Forgotten Kingdom heightfield now has a shallow western gate cut connecting the escarpment foot to the outskirts of the village approach while preserving the settlement rise; regression coverage checks that the live approach floor remains below its adjacent shoulder.
- Crownkeep now has a rounded terrain spur joining its eastern shoulder to the southern ridge; a regression test checks that the spur stands above its adjacent flank.
- The Sunken Courtyard now has an asymmetric raised rim, a shallow southern drainage notch and a lower approach from the Old Village. Regression tests cover the basin/rim relationship, outlet relief and live-sampler approach corridor.
- The Eclipse Sanctuary now has a southwest entry saddle through its caldera rim and a broad bench on the northern/eastern inner wall; the gate was shifted away from the southern rim summit to preserve the main caldera silhouette. Tests cover both local relief relationships.
- The Highlands now include a second western cirque above the main glacial trough, with a raised rim, deeper sheltered hollow and incised outlet joining the main valley. The eastern cirque's drainage corridor also continues through the southern foothills; its lower outlet is routed south of the eastern ridge buttress so the drainage does not notch the mountain crest. Regression tests check authored relief and live-sampler continuity. A new live-height audit compares Northwatch Peak with the western gateway foothills and requires the summit to exceed 700 terrain-height units and stand more than 450 units above the approach.
- Initial tests cover drainage routing, deterministic output, input immutability, finite results and sediment accounting. CI #555 passed before the final routing refinements; those refinements still need a fresh run. Actual 3D comparison is outstanding.

- The north-east Highlands massif now has a second broad outer shoulder ridge running parallel to the hanging-valley wall; a focused relief regression test protects the crest against flattening.

- The Ancient Forest now has a lower Mossfall drainage feeder continuing south-east into Whispering Marsh, joining the stream valley to the marsh basin in the live height sampler.
- The Forgotten Kingdom's western escarpment now has a wider, low-amplitude foothill shoulder beneath its crest; a live-sampler regression guards the broader slope. A second, softer toe extends the slope into the outer foothills; the regression also checks that its authored and live samples remain finite.
- Whispering Marsh now spreads into an elongated east-west wetland lowland instead of a circular depression; live terrain checks compare its floor against the northern and western banks.
- Mossfall's lower feeder now broadens into a soft confluence hollow where it reaches the main Ancient Forest river; regression coverage compares the confluence against both banks in the live terrain sampler.
- The Ancient Forest's southern river exit now widens into a subtle low alluvial apron; regression coverage checks the outlet against its northern bank in the live terrain sampler.
- The western Ancient Forest tributary now joins the main river through a broad, shallow confluence shelf; live-sampler regression coverage compares the joined floor with both banks. The southern outlet's live-sampler checks use interior Forest points because the authored river endpoint lies on the region polygon edge.
- The Sunken Courtyard's southern notch now continues into a low foothill swale north of the Kingdom's southern ridge, extending the basin's drainage beyond its immediate rim; regression coverage checks authored and live terrain against the adjacent shoulder.
- The western Ancient Forest tributary now joins the main river through a broad, shallow confluence shelf; live-sampler regression coverage compares the joined floor with both banks. The southern outlet's live-sampler checks use interior Forest points because the authored river endpoint lies on the region polygon edge.

- The Sunken Courtyard outlet fan now forms a broader, graded swale across the rising southern foothill shelf. Regression coverage checks two positions against adjacent banks in the authoritative live sampler; this is a numerical terrain check, not visual verification.

- The Eclipse Sanctuary's western inner basin now drains toward the southern gate through a broad, shallow gully. Authored-detail and live-sampler tests compare its floor against the adjacent bank; visual inspection remains outstanding.
- The Sanctuary gate gully now opens into an elongated low apron on the inner basin floor, softening the transition from the caldera descent; authored-detail and live-sampler regression checks compare the apron against the outer basin floor.

- The Highlands southern spur now has a continuous low-amplitude shoulder along its length, broadening the connection between the central massif and eastern foothills; regression coverage checks its crest against the outer flank and confirms both samples are on the live Highlands surface. Rendered appearance still requires in-game inspection.


## Central river connector: design gate

The midnight coverage investigation confirms this is not merely a polygon-edge sampling defect:

- The river centreline is authored continuously, but the Highlands ownership polygon ends before the Forest ownership polygon begins along part of the central route.
- The Highlands heightmap covers X [-250, 2000], Z [-2000, -100]; the Ancient Forest heightmap covers X [-2000, 0], Z [-900, 1600]. Neither source supplies valid elevations throughout the central diagonal connector.
- The existing four surface biome polygons therefore leave real unowned intervals, and parts of the authored river also pass outside the available source-height domains.
- A new fifth surface biome is not justified by the current world design. Extending either existing biome would require authored terrain elevations and a deliberate boundary/transition shape, not extrapolated edge values or a flat bridge patch.

The main river is now connected through an authored Highlands–Forest gorge. The active cross-section definition lives in `HIGHLANDS_FOREST_TRANSITION_DESIGN`; its four longitudinal stations follow (610, -420) → (280, -120) → (-40, 180) → (-260, 520). The entrance and Forest outlet are anchored to measured regional source heights. The intermediate stations use a mirrored bank profile where only one side of the source heightfield exists. The corridor is 180 m half-width upstream, tapering smoothly to 120 m by progress 0.755, where surface ownership changes in alignment with the existing Forest boundary. It remains part of the existing four-biome world, not a fifth biome. The live water scene now also renders the missing upper-river ribbon from these same terrain samples, joining the existing Ancient Forest water ribbon at the Forest outlet; it uses the shared animated water material and a modest 6 m sampling interval. The transition sampler adds two rounded, asymmetric rock shoulders through the middle of the gorge, fading that relief to zero at the measured endpoint cross-sections.

The fixed terrain sampler now evaluates this transition before regional ownership lookup. The streamed chunk plan emits two transition-only mesh strips, and the mesh builder prevents overlapping ordinary biome chunks from drawing over them. The Forest southern outlet apron was extended to cover the final two previously missing river samples. The Forest–Kingdom road crossing is marked with bridge abutment/deck controls so its route surface remains continuous over the gorge; the physical bridge asset is still a later world-detail task.

Visual sign-off is still outstanding: CI proves numeric coverage, deterministic terrain sampling, mesh generation and build success, but it does not replace inspection of the rendered game in a browser.


## Main-river coverage audit

- `npm run audit:main-river` samples the complete authored river centreline against the authoritative fixed terrain sampler and reports per-segment coverage, first/last missing positions and biome ownership counts. It deliberately preserves null gaps instead of interpolating or hiding them. Set `ECLIPSE_RIVER_AUDIT_SPACING` to change sampling density and `ECLIPSE_RIVER_AUDIT_OUTPUT` to write a JSON report.
- Verified baseline after the connector work at 16 m spacing: **261/261 centreline samples covered (100%)**, with zero missing samples across every segment.
- The expanded Highlands–Forest cross-section survey samples seven lateral offsets at 42 longitudinal stations: **294/294 samples covered (100%)**. The outlet cross-section at (-260, 520) matches the measured Ancient Forest heightfield at all tested bank offsets.
- Keep the audit in CI. Any future change to river geometry, region ownership or heightmaps must preserve full centreline coverage and cross-section coverage; do not restore the old behavior of treating unowned points as valid.

## Full-world surface coverage audit

- Added `npm run audit:surface-coverage` and `src/world/terrain/world-surface-coverage-audit.js`. It samples the complete 4 km × 4 km world grid without fallback heights, groups missing samples into four-connected components, reports their bounds/centroids, and flags missing samples within 240 m of the main river. River-adjacent gaps are separately grouped and attributed to the nearest authored route segment so the large connected unowned exterior does not obscure the connector's actual weak points.
- The default 32 m grid contains 126 × 126 sample positions. The first report found 10,203/15,876 valid samples (64.3%) and 325 missing samples within 240 m of the river. All missing world samples belong to one large component that reaches the world edges, so the global component is not a useful defect classification. The refined report now isolates near-river components and reports bounds/centroids by nearest river segment. The audit is diagnostic: unowned areas may be intentional outside the four authored surface biomes, so proximity and local component geometry guide review rather than treating every missing sample as a defect.
- GitHub Actions now uploads the full-world report as a 14-day artifact alongside the river and transition surveys. The first report is pending CI verification; do not use its component counts as a final landform design without checking the map context.

## Production workflow improvements

- A four-biome terrain benchmark is available through `npm run benchmark:terrain`. Version 2 builds three distinct landmark-adjacent chunks per surface biome through one shared per-biome cache, reporting per-chunk timing, aggregate median/mean/max, vertex/triangle counts, covered/rejected area and cache reuse. GitHub Actions runs it after tests and uploads a 14-day JSON artifact for cross-commit trend checks. Run it on the same device/browser for meaningful comparisons; CI timing is not a Chromebook performance guarantee. The previous repeated-same-chunk benchmark overstated warm-cache benefit and has been replaced.
- `docs/TRANSITION-LANDFORM-SYSTEM.md` defines the source-height, cross-section, ownership and drainage requirements for reusable valley/lowland connections. `region-transitions.js` exposes the generic corridor-progress helper; the Highlands–Forest corridor is now active in the fixed sampler and streamed chunk mesh, and its upper-river water ribbon is rendered in the live scene. Other transition corridors still require their own source-height and ownership validation.
- `docs/VISUAL-QA-CHECKLIST.md` defines repeatable in-game capture locations and realism checks. The current GitHub automation can run tests/builds but cannot itself inspect the rendered game; visual sign-off needs an actual browser session and screenshots.


## Highlands–Forest transition source survey

- `npm run survey:highlands-forest` samples seven lateral offsets across the full design corridor at regular along-route intervals using only the authoritative fixed terrain sampler. It records region ownership and source heights where they genuinely exist; uncovered samples remain `null`.
- GitHub Actions uploads the full cross-section report for review. The survey does not generate terrain, extend region ownership or connect the river. Its purpose is to establish measured endpoint profiles and identify exactly where authored transition elevations are still required before live integration.


## Latest scheduled-run checkpoint — 2026-12-19

- Inspected `main` at `7ff70d5049d7ec29ed411dde2ba5630e76c17f73` and the latest Actions run (#50367660208).
- The attempted global gorge-width expansion from 120 m to 180 m is **not accepted**: it caused six existing Forest–Kingdom connector regressions by allowing the Highlands–Forest corridor to take ownership of points that belong to the Forest–Kingdom transition. The run ended with 428 passing and 6 failing tests; build and terrain audits were skipped.
- Reverted the global active half-width to 120 m while retaining the full ±180 m surveyed cross-section data. This protects the established ownership boundary instead of broadening the active corridor indiscriminately.
- Open issue: the Forest–Kingdom road/bridge continuity regression originally motivated the width experiment. The next pass must inspect its exact maximum-step diagnostic and resolve the road/gorge interaction locally (route alignment, road grade, or a tightly bounded local transition), without expanding the whole gorge corridor or weakening test thresholds.
- Verification status: the reversion commit has been created, but its CI has not yet completed. Do not treat the road continuity issue as fixed. No rendered browser visual QA was available in this run.
- Resume point: inspect the new CI result, then investigate the route sample that produces the maximum height step in `src/world/terrain/region-route-cross-section.test.js`; preserve all four biome ownership tests and the measured river profile.


## Scheduled development checkpoint — 2026-12-19 (2 AM)

- Rechecked current `main`, recent commits and Actions. The 120 m active gorge width was restored after the 180 m experiment caused six Forest–Kingdom ownership regressions.
- The remaining road continuity failure is localized to route segment 3 near `(-263.69, 318.325)`, where the road crosses the outer edge of the Highlands–Forest gorge corridor. The measured maximum adjacent route step was 8.310 m; the failing point is before the bridge deck, so widening the entire corridor is not a valid fix.
- Added a 24 m smooth regional-source blend over the outermost 96–120 m of the active gorge shoulders. This preserves the surveyed river centreline and inner bank profile while removing the hard lateral cutoff at the ownership boundary. The owning region is selected using the existing progress switch; if its source sample is unavailable, the original transition height is retained.
- Added a fixed-sampler regression that checks the edge blend reaches the regional source and limits the one-metre transect step across the corridor boundary.
- Verification is pending for this change. The latest preceding Actions run had 433/434 tests pass, with only the road continuity regression failing; build and downstream audits were skipped. No browser render or Chromebook visual inspection was available.
- Resume point: inspect CI for the edge-blend change. If the road step still fails, use its updated exact coordinate and inspect source-vs-transition height deltas before adjusting the local route or fade. Do not widen the whole gorge or relax the 5 m route threshold.


## Scheduled development checkpoint — 2026-12-19 (4 AM)

- Re-read the latest `main` state and recent commits before making changes. The active branch was `2eac4132b3761ed2ed6a5aefc13d81ce218342fc`; no later user changes were present during this review.
- Verified the Highlands–Forest outer-shoulder edge blend added in the preceding session. The active gorge remains 120 m half-width; the last 24 m (offset 96–120 m) smoothly ties the outer shoulder back to the owning regional source where that source exists.
- The Forest–Kingdom road continuity regression now passes without widening the gorge or relaxing its 5 m threshold.
- Latest Actions run [#50461193515](https://github.com/emartel5-ship-it/Eclipse/actions/runs/50461193515) completed successfully: **435 tests passed, 0 failed**; main-river audit, Highlands–Forest source survey, four-biome terrain benchmark and Vite production build all completed. CI build still emits a chunk-size advisory; it is not a failed build and should be addressed only with a quality-preserving, measured plan.
- The CI terrain benchmark is a Node/CI measurement, not a Chromebook performance guarantee. Its per-biome median chunk-build timings were approximately 65.1 ms (Ancient Forest), 93.9 ms (Highlands), 56.0 ms (Forgotten Kingdom) and 43.7 ms (Eclipse Sanctuary); compare only under matching benchmark conditions.
- Corrected `docs/TRANSITION-LANDFORM-SYSTEM.md`: it previously described the Highlands–Forest corridor as design-only even though it is active in the fixed sampler and streamed chunk mesh.
- No browser render, actual in-game screenshot, or Chromebook visual QA was available. The edge blend is numerically verified, not visually signed off.
- Resume point: capture and inspect the actual gorge/road/river in-game; check chunk seams, normals, water alignment and the regional edge fade. Then choose the next source-validated macro-landform connection from the live map, rather than adding preview UI or broadening this corridor.


## Development checkpoint — 2026-12-19 (daytime continuation)

- CI run #865 passed: **436 tests passed, 0 failed**; main-river coverage, Highlands–Forest source survey, four-biome terrain benchmark and production build all completed successfully.
- The Forest–Kingdom shared-boundary audit now checks both height continuity at 150 stations (5 m spacing) and finite-difference gradient continuity through the safe interior span. The first gradient attempt exposed invalid stencils at polygon junctions; the corrected test keeps endpoint height checks and limits gradient stencils to z=370..1080.
- Added a full-world surface coverage diagnostic and CI artifact. It reports missing-sample components and river-adjacent gaps without filling them. The first CI result is pending.
- No terrain elevations, biome ownership, water geometry or visual assets were changed in this batch. The next map-design step should use the coverage artifact to choose a broad, source-supported four-biome connector rather than widening the existing 120 m gorge or inventing a flat bridge patch.
- No browser visual QA or Chromebook performance claim is made. Nightly development sessions were not changed.


- Daytime map-development batch (2026-12-19): the CI full-world audit showed near-river missing samples concentrated around the upstream and middle portions of the Highlands–Forest connector, where the previous fixed 120 m footprint ended despite measured cross-sections extending to ±180 m. The live corridor now uses the measured 180 m upstream shoulders and tapers to 120 m exactly by the existing progress-0.755 ownership switch. The streamed transition chunk footprint follows the same taper, and the outer-source fade now tracks the actual corridor edge instead of assuming a fixed 120 m width. Added regression coverage for the widened upstream shoulder and downstream ownership-safe taper. This is a terrain footprint expansion using existing measured cross-sections, not a new biome or fabricated height source; CI and the refined coverage audit must verify it before acceptance.


- Follow-up correction (2026-12-19): the first tapered 180 m corridor CI run exposed four regressions (436/440 tests passed). The expanded transition was assigning biome ownership solely from route progress even where an existing Forest polygon already owned the road/bridge controls. The fixed sampler now preserves the existing Highlands or Ancient Forest polygon owner wherever either polygon covers the sample, using route-progress ownership only in genuinely unowned connector space. The measured cross-section footprint and streamed taper remain unchanged. The new CI run must verify both the road controls and the shoulder blend before this expansion is accepted; no thresholds were relaxed.

- Follow-up source-coverage correction (2026-12-19): after preserving existing polygon ownership, CI isolated the remaining failure to the tapered-shoulder regression point lying beyond the progress-selected Highlands heightmap edge in the unowned diagonal connector. The edge fade now uses the opposite transition region only when the preferred authored heightmap has no sample at that exact point; both sources remain strictly bounded, with no extrapolation or fabricated elevations. CI must verify this fallback and all ownership controls before acceptance.


- Follow-up coverage classification (2026-12-19): the full-world audit now distinguishes missing samples inside an authored surface-biome polygon from samples outside all four surface regions. River-adjacent segment reports also separate owned gaps from intentionally unowned exterior points. This prevents the river-proximity metric from treating every nearby exterior sample as a missing biome patch; it is diagnostic only and does not alter terrain or region ownership. Added regression tests for both classifications. Next map-design work should prioritize missing samples that are inside an existing biome polygon, while reviewing unowned river-adjacent points against the intended world boundary before extending any landform.


- Forest–Kingdom visual continuity (2026-12-19): the live terrain material sampler now fades the Forest's ground layer into the corresponding Kingdom grass/stone layer across the same authored diagonal connector used by the fixed-height sampler. The blend narrows with the connector toward its northern tip and retains Forest local material identity as the primary layer. Regression tests cover the west edge, midpoint, Kingdom-side edge, and narrowing connector. This is a material-only integration; it does not change biome ownership, elevations, terrain geometry, or the four-biome layout.


- Mossfall–Broken Pass live bridge integration (2026-12-19): the existing six-mesh timber bridge assembly is now added to the playable scene using the shared Ranger's Clearing world transform. A bounded deck ray sampler supplies scene-space ground height, and player occupancy checks allow the ravine crossing only where the actual deck mesh is hit. Bridge top-face winding is corrected so the timber deck faces upward for rendering and downward raycasts. Automated scene-transform, mesh-presence, surface-sampling, and face-orientation tests are included. This integrates the authored bridge into the live scene; a real browser traversal/visual check is still required before claiming the crossing is visually or gameplay verified.


- Mossfall–Broken Pass approach route scene integration (2026-12-19): the authored 20 m-densified trail route is now converted into live Three.js terrain-conforming meshes, including both forest and highland trail sections and their resolved natural verges. The ravine span is intentionally excluded from this surface mesh so the separately modeled timber bridge remains visible and authoritative. Trail UVs are generated from along-route and cross-route distances; existing Poly Haven forest mossy-soil, forest-floor, and forest-rock maps supply albedo/normal/roughness rather than flat placeholder materials. Automated tests cover mesh creation, material assignment, route transform, and bridge-span exclusion. Browser traversal and visual verification remain outstanding.


- Highlands trail visibility and terrain conformity (2026-12-19): trail edge elevations now sample the actual heightfield at both sides of the route and apply a 0.09 m surface lift, matching the established Forest–Kingdom road convention. Previously both trail edges were derived from the centre elevation and lowered by crossfall/edge-drop, which risked burying the rendered route under the terrain. The bridge deck keeps its separate shallow crossfall. A regression test checks both trail edges against their own terrain samples; biome ownership and source elevations are unchanged.


- Highlands approach player ground contact (2026-12-19): the live approach-route builder now exposes a bounded raycast sampler over its actual trail meshes (excluding natural verges). Player occupancy accepts these rendered trail surfaces when the underlying terrain sampler has no authored surface, and player ground height follows the raised route mesh where present. This keeps movement aligned with the visible Mossfall–Broken Pass path and its separate bridge deck. Regression coverage checks a real trail triangle hit and an out-of-bounds miss. Browser traversal is still required to verify the complete crossing in motion.


- Mossfall–Broken Pass route geometry audit (2026-12-19): automated coverage now checks grades between every adjacent terrain-conforming mesh section, not only the eight authored route control points. This catches local steep spots introduced by the detailed heightfield between controls. The audit enforces the existing 65% maximum grade target and verifies the actual rendered trail width stays within the route's authored width and capped miter expansion. No heightmap or biome ownership is changed by this audit.


- Actual-browser visual verification pipeline (2026-12-19): CI now installs headless Chromium, serves the real Vite game, waits for the GLB character and visible HUD, allows the player-centred terrain streamer to populate, and captures the actual Three.js game canvas at a Chromebook-like 1366×768 viewport. The screenshot is uploaded as a 14-day workflow artifact. The smoke test fails on browser runtime exceptions or if the real game never reaches its rendered state. This is a real application render, not a generated map preview; the first CI run must pass and its screenshot still needs visual inspection before any claim about visual quality or route traversal.


- Live-browser smoke test result (2026-12-19): the actual ECLIPSE app reached Ready state in headless Chromium at 1366×768, with a 1366×768 WebGL canvas, visible HUD, hidden loading/error overlays, 16 active animations, and zero uncaught page errors. The first screenshot attempt completed but the artifact-upload step could not find the file; the capture script now explicitly writes the returned PNG bytes to disk and verifies the file size before upload. Browser rendering is now demonstrated, but the screenshot still needs to be retrieved and visually inspected, and route traversal remains unverified.


- Live terrain top-face winding correction (2026-12-19): the first retrieved actual-browser screenshot showed that the player, structures and vegetation rendered but most of the ground appeared as the scene background. CI diagnostics confirmed 16 terrain chunks loaded, zero failed chunks and no browser exceptions. Source inspection identified a coordinate-system winding mismatch: polygon triangulation preserves counter-clockwise X/Z map winding, which becomes downward-facing when embedded in Three.js Y-up space. The terrain mesh now reverses the final two triangle indices so FrontSide faces point upward and agree with sampled normals. Regression tests check geometric face orientation against normals in representative chunks from all four surface biomes. A fresh browser screenshot is required to confirm the visual fix; this is not yet claimed as verified.


- Live terrain mesh-density pass (2026-12-19): the inspected post-winding game screenshot confirms that terrain faces now render, but the Ranger's Clearing ground still reads too smooth at gameplay distance. The live streamer now requests a 12 m sample lattice across the four surface regions (the Highlands previously received 16 m while other regions used 24 m). The active window remains capped at 16 chunks and builds at most one chunk per update; this increases local geometric detail without expanding the streamed world or introducing a fifth biome. Runtime regression coverage verifies the tighter spacing in both Highlands and Forest. CI benchmark and the next real-browser screenshot must be reviewed before treating this as a visual improvement; target-Chromebook profiling remains outstanding.

- Visual inspection of CI screenshot artifact for run #933 (2026-12-19): the ground is visibly rendered after the upward-winding correction. The current Ranger's Clearing view still has limited visible macro-relief, a short fog-limited horizon, and some pale/white foliage and blocky prototype structures. The screenshot is evidence of a rendering fix, not sign-off for the full 4 km map, vegetation art direction, or traversal. The next review should capture the full-world preview and additional regional viewpoints before those areas are called complete.


- Gameplay horizon visibility pass (2026-12-19): the live Three.js camera far plane now reaches 900 m and distance fog transitions from 240 m to 780 m. The streamed window remains bounded to a two-ring chunk neighbourhood (16 active chunks maximum), so this reveals more of the authored local landscape without loading the entire 4 km world at once. The browser smoke test now records and asserts the actual camera/fog ranges, preventing a later configuration change from silently returning to the short 320 m horizon. Visual review is still required to judge whether the extended view looks natural, and target-Chromebook performance remains to be measured.


- Higher-resolution terrain verification (2026-12-19): CI now runs a second full-world surface coverage survey at 16 m in addition to the existing 32 m diagnostic grid, preserving the same no-fallback/no-invented-ground policy while locating narrow connector gaps more precisely. CI also runs a dedicated 12 m four-biome terrain benchmark matching the live renderer's sample lattice, alongside the existing 24 m reference benchmark. Compare both benchmark artifacts before increasing active chunk counts or adding more per-vertex detail; the 16-chunk stream cap and four surface biomes remain unchanged.


- Ranger's Clearing landform pass (2026-12-19): the starting area now has a shallow, open forest hollow with a broken, gently raised wooded rim to give the clearing a stronger natural setting without closing its southern sightline or changing biome ownership, river routing, or the four-biome layout. The authored height-detail source and live fixed-terrain sampler are both covered by regression tests. The next actual-browser capture should inspect the starting area from ground level; this is a landform-source change, not yet a visual-quality sign-off.

- River outlet regression-test correction (2026-12-19): the authored outlet cross-section is asymmetric, with the Forest source anchoring its south-west shoulder. The live sampler preserves the measured gorge profile through the central bank and fades its outer 24 m into the owning regional source. The regression test now checks full cross-section coverage and exact Forest-source continuity at the completed +120 m edge fade, rather than incorrectly requiring the entire bank to equal the source heightfield. No terrain ownership or elevations were changed by this test correction; CI must confirm it.

- Ranger's Clearing screenshot review (2026-12-19): CI run #952 passed the actual Chromium render and saved a 1366×768 screenshot. The capture exposed temporary traversal-test props (a rectangular climb wall, block staircase and ledge) dominating the starting vista; these are movement-test fixtures, not authored world landmarks. They are now opt-in via `?eclipseDevTraversal=1`, while normal play starts without them. The explicit flag retains the test fixtures and their collision/surface logic for development checks. This removes prototype clutter from the normal view; it does not by itself certify the forest vegetation or macro-landform as realistic. A fresh browser screenshot is required to verify the cleaner start view.

- Follow-up to the Ranger's Clearing fixture cleanup (2026-12-19): the remaining temporary low-poly tree and dodecahedron-rock ring from `createPrototypeEnvironment` is also now restricted to `?eclipseDevTraversal=1`. Normal startup no longer inserts those placeholder trees/rocks or their test colliders; the authored GLTF vegetation path remains the normal forest rendering path. Added tests proving the normal scene receives no placeholder props and the explicit traversal-test mode retains all 34 tree and 20 rock fixtures. The cleaner view must still be confirmed by the next Chromium screenshot, and imported vegetation coverage/appearance remains a separate quality task.

- Forest render readiness gate (2026-12-19): the first clean-start screenshot showed an almost empty clearing, but the browser smoke test had waited for terrain only and could capture before asynchronous GLTF vegetation finished loading. The live scene now exposes read-only forest diagnostics (planned/rendered instance counts, loaded/excluded/missing assets, failures), and the smoke test waits for vegetation loading to settle and requires at least one real rendered instance before capture. This makes the screenshot meaningful for forest review; it does not approve any unreviewed candidate assets or certify full-biome vegetation coverage.


- Ranger's Clearing vegetation-density correction (2026-12-19): the first post-cleanup Chromium screenshot remained almost empty even after the async model loader settled. Source review showed the clearing's authored ecology zone was capped at only eight planned instances (22% density), and deliberately contained no canopy role. Increased its ground-layer target to 44 instances (62% density) while keeping the clearing open and restricting placements to its existing understory, groundcover and deadwood roles. Added a plan regression requiring at least 30 placements and strengthened browser smoke to reject a clearing with fewer than 30 planned or rendered instances. This is a ground-layer density correction only; it does not add canopy trees or certify a finished forest. The next actual screenshot must be inspected for scale, clustering, clipping and visual balance before sign-off.


- Terrain material coverage audit (2026-12-20): the latest live Chromium smoke run loaded all 16 terrain chunks with no failed texture sets, but the runtime reported only 4 PBR material maps and 13 palette-only materials. This is not a texture-loading failure: only the four Ancient Forest texture sets are currently imported in `terrain-texture-catalog.js`; the other 13 definitions are intentionally reserved/not imported. The runtime now reports the exact `fallbackMaterialIds` as well as the count, so future visual QA can distinguish deliberate palette coverage from failed downloads. Next material-quality task: source and import suitable CC0 PBR sets for the highest-impact non-Forest surfaces (especially alpine grass, meadow and stone), preserve originals, and compare actual screenshots before expanding to the remaining materials. No texture replacement or visual-quality claim is made by this diagnostics change.

## Latest development checkpoint — live-world capture reliability

- The actual-game CI smoke test reached the HUD, streamed terrain chunks and ready Ancient Forest vegetation, and passed its scene-state assertions. Its screenshot step then timed out because Playwright's element-level screenshot waits for a WebGL canvas to remain visually stable; the continuously rendered canvas never satisfies that wait.
- Updated `scripts/visual-smoke.mjs` to capture the exact in-viewport game-canvas rectangle with a page-level clipped screenshot. The capture still uses the real game's first Three.js canvas and retains the existing scene-state, vegetation, render-distance, and browser-error gates. It does not substitute the map preview.
- This is a test-harness correction, not evidence that the terrain is visually correct. Await the new CI run and inspect the generated screenshot artifact before claiming visual QA.
- Current material inventory is still a significant visual-quality gap: 4 imported PBR texture sets and 13 palette-only surface materials, with no failed texture sets reported in the documented baseline. Do not mark the terrain-material task complete from inventory counts; prioritize properly licensed high-quality texture acquisition and actual rendered comparison, beginning with the Highlands after the capture pipeline is reliable.
- Latest change: `63d1320` updates the live-world screenshot capture. CI verification is pending.
- Next: verify the screenshot-capture CI run; inspect the artifact if uploaded; then plan a license-checked Highlands PBR texture batch without altering existing source assets or accepting visible quality loss.


- Highlands PBR texture expansion (2026-12-20): expanded the license-checked Poly Haven importer from four Forest sets to seven total sets. Three additional CC0 sets cover sparse alpine grass, mixed rocky meadow ground and exposed rock; the high-alpine stone set also serves steep cliff faces pending visual comparison. Existing Forest sources remain unchanged. The importer verifies Poly Haven metadata, HTTPS download host/path, exact file size and checksums, retaining the 1K preference and bounded size budgets. Material-contract tests cover all four Highlands roles; palette-only material count is expected to fall from 13 to 10 after import. This change triggers the repository import workflow, which must complete before the binary maps exist in the game. Inspect the next actual-game screenshot before judging tiling, scale, color match or realism.
- Resume point: verify texture-import workflow and follow-up CI, then inspect actual gameplay screenshot and 12 m terrain benchmark. Replace any visibly mismatched source before expanding to Kingdom/Sanctuary.


- Import-budget correction (2026-12-20): the first Highlands texture import attempt validated the first six sets but exceeded the original 24 MiB aggregate download cap while processing the seventh. The cap is now 32 MiB, retaining the 2 MiB per-map ceiling, 1K preference, HTTPS host/path validation, exact byte-size checks and checksums. The import workflow is serialized with a concurrency group so simultaneous push-triggered runs cannot race to commit the same catalog/assets. The retry must verify the actual aggregate size and all test/build checks before the Highlands sets are considered imported.


- Highlands PBR import result (2026-12-20): the serialized import workflow completed successfully and committed all three verified Poly Haven CC0 sets. Twelve 1K JPEG maps were added across alpine grass, mountain meadow and alpine stone; combined Highlands image payload is 10,050,623 bytes. The generated catalog now marks all three sets as imported, connecting all four Highlands surface roles (cliff shares the alpine-stone set). This confirms download, metadata/license validation, byte-size and checksum checks, and repository commit—not visual suitability. The 32 MiB aggregate cap remains bounded; the per-map cap remains 2 MiB. The final CI suite must be run against the post-import catalog/assets commit, because earlier queued checks ran before the generated catalog was committed.

- Ranger's Clearing canopy-ring correction (2026-12-21): latest CI on commit `b9d52b8` exposed one failure: the mature-canopy ring produced 128 accepted trees while its regression requires at least 160 and at least 80 within 85 m. The preceding forest-density edit had narrowed the ring's outer radius from 180 m to 125 m while retaining a 26 m open centre; this reduced available authored forest area and made the canopy-density contract fail. Expanded the outer radius back to 180 m while preserving the 26 m open meadow, canopy-only role, approved mature-tree species, 9 m authored minimum spacing, radial bias and 240-instance cap. This is a targeted placement-envelope correction, not a claim of visual sign-off. Commit: `4be075e`. Await CI to verify the 465-test suite and browser capture; inspect the actual clearing screenshot for edge balance and clipping before further density changes.


- Ranger's Clearing near-canopy distribution follow-up (2026-12-21): the latest Chromium-independent CI run on `9f9c4ad` fails the mature-canopy regression: 464/465 tests pass, with only 37 accepted mature trees inside the required 85 m framing band (threshold 80). The prior radius correction restored the outer 180 m woodland envelope but left the radial candidate distribution too diffuse near the clearing. Increased the deterministic inward radial bias from 1.7 to 3.0 while preserving the 26 m open meadow, 180 m outer woodland boundary, approved mature-tree species, spacing rules, density and 240-instance cap. This targets the measured near-ring deficit without reducing the forest footprint or weakening the test. Await CI for confirmation; no visual sign-off is claimed. Next: inspect the real clearing screenshot for canopy balance and ensure the meadow remains open.


## Live screenshot review and forest-readiness follow-up — 2026-12-22

- Retrieved and inspected the actual-game screenshot artifact from CI run #1059 (commit `a4a3b77`). It is a genuine 1366×768 WebGL game capture, not the isolated world-map preview.
- The screenshot is not yet a valid forest-quality sign-off: its paired diagnostics report forest state `loading`, only 1 of 8 desired forest chunks active, 2 pending chunks, and 65 planned/rendered instances. The HUD's `Ready` label therefore does not mean the player-centred forest stream has settled. The visible image contains the player and test crystal on a broad, visually sparse ground plane; two narrow texture bands are also visible in the distance. Do not call this a finished forest or a visually complete map.
- Terrain diagnostics on that capture: 16/16 terrain chunks loaded, no failed chunks, 12 m sampling, 7 imported PBR sets, 10 palette fallbacks, and no failed texture sets. The camera/fog extension is active (far 1800 m, fog 520–1500 m), but the capture alone does not prove that the wider authored landforms are visible at this starting position.
- CI run #1059 completed the build and live-browser smoke capture, but the test suite failed: 467/468 passed. The remaining failure is Ranger's Clearing mature-canopy contract: 148 accepted canopy instances from 148 ring instances, below the test's 160-instance threshold. Keep the threshold intact; investigate placement acceptance and the distribution constraints rather than weakening the test or arbitrarily raising the cap.
- Updated `scripts/visual-smoke.mjs` to retain an early diagnostic frame separately, then wait up to 90 seconds for the forest diagnostic state to be `ready`, all pending forest chunks to finish, and rendered instances to match planned instances before writing the authoritative review screenshot. This makes a premature capture distinguishable from a settled forest view; a future CI run must verify the wait predicate matches the runtime's actual state contract.
- Latest script change: `0c90104` — `Wait for streamed forest before visual sign-off capture`. CI verification is pending.
- Resume point: run and inspect CI for the readiness-gated capture; fix the 148-versus-160 Ranger's Clearing placement regression in its source and tests without weakening ecological spacing/open-meadow constraints; then inspect the settled screenshot for actual canopy density, forest scale, horizon landforms, texture seams and water/terrain fit.


- Ranger's Clearing canopy capacity follow-up (2026-12-22): CI on commit `0c4af09` built the game and captured the actual WebGL canvas, but the test suite failed 467/468 because the mature-canopy ring generated only 148 accepted trees against its existing 160-instance contract. Source inspection found the live placement definition still had a 132 m outer radius and radial bias 1.7 (the earlier checkpoint's claimed bias of 3.0 was not present in the fetched main-branch source). Expanded the outer radius to 150 m while preserving the 26 m open meadow, approved six-species canopy list, role spacing and 240-instance cap; set the inward radial bias to 3.0 so more candidates frame the clearing at playable distance. No test threshold was weakened. Commit: `c25d34e`. Await fresh CI to confirm accepted canopy count and the 80-tree near-canopy requirement. The screenshot produced by the previous run was captured before terrain/forest readiness and is diagnostic only; no visual sign-off. Next: inspect fresh CI diagnostics and settled screenshot, then resume macro-landform coverage/connection work rather than adding decorative detail.


## Canopy distribution correction — 2026-12-23

- Re-inspected the current `main` head (`a94f9a2`) and latest CI run #1071 before editing. The run failed: 474/475 tests passed; the unchanged Ranger's Clearing contract found only 34 mature canopy trees within the 85 m playable-distance band. The live-browser capture also timed out in its readiness wait, so no authoritative settled screenshot was produced.
- The live placement definition was still radius 150 m, inner radius 26 m, 240 target trees, 9 m authored minimum spacing (13.05 m effective canopy spacing), and radial bias 3. The strong inward bias concentrates candidates too heavily in the small inner annulus, where spacing rejection removes most of them.
- Rebalanced the authored ring to a 180 m outer radius, 26 m open centre, 300-tree target, unchanged species list and spacing, and radial bias 1. This distributes candidates across a larger woodland ring rather than piling them against the meadow edge. The contract still requires at least 160 canopy trees overall and at least 80 within 85 m; neither output threshold was reduced. The implementation-detail assertion now accepts the neutral radial distribution.
- Commits: `844ed50` (placement envelope/distribution) and `bd772d3` (regression assertion wording/parameter contract). These changes are not yet CI-verified; inspect the new workflow runs before treating the clearing fix as complete.
- Separate blocker: run #1071's browser capture timed out at `page.waitForFunction` after 30 seconds even though the checked-in smoke script configures 90 seconds for forest readiness. Inspect the exact step log and the forest diagnostic payload; do not simply increase timeouts or mark the screenshot step successful without proving the streamer settles.
- Resume point: verify the new canopy run and exact accepted/near-canopy counts; fix the browser readiness timeout at its source; then retrieve and inspect the settled game screenshot. After that, return to unfinished world-wide landform coverage and four-region connection work. No visual sign-off is claimed.


## CI follow-up — canopy and live capture (2026-12-23, run #1074)

- Inspected current main head `83f2a9b`, the Ranger's Clearing source placement, the instance planner, the focused regression, and the full GitHub Actions job log before making another change.
- The new 180 m / 26 m inner-radius / 300-target canopy ring with radial bias 1 still fails the unchanged near-frame requirement: **31 mature canopy instances within 85 m**, versus the required 80. The overall test suite reports **474/475 passing**. Do not lower either acceptance threshold. This result shows that changing the radial exponent and target alone has not solved the spatial distribution; investigate the accepted candidate coordinates and the authored Ancient Forest polygon/spacing rejection before another placement edit.
- The browser capture also failed at a Playwright `waitForFunction` timeout reported as **30,000 ms**, despite the checked-in smoke script specifying 90,000 ms for the forest-ready predicate. The build and all terrain coverage/benchmark steps completed; screenshot upload was skipped. Diagnostics and the authoritative settled screenshot are therefore still unavailable. Reconcile the exact failing predicate/timeout with the workflow's executed script and runtime diagnostics; do not just increase a timeout.
- Run: [GitHub Actions #1074](https://github.com/emartel5-ship-it/Eclipse/actions/runs/51255334523). Build succeeded; visual smoke failed; tests 474/475.
- No code change is marked complete in this checkpoint. The next safe action is a measured placement-distribution investigation (including polygon eligibility, role spacing, selected assets and per-radius accepted counts), followed by a focused regression that asserts the intended near-frame distribution without weakening spacing or meadow clearance. In parallel, trace why the forest-ready wait is effectively 30 seconds and capture diagnostics even when the authoritative wait fails.


## Live browser smoke harness correction — 2026-12-23

- Inspected the current main head, commit history, durable priorities, transition-landform contract, latest CI run #1075, its complete job log, the live forest placement source, and the Ranger's Clearing regression.
- Confirmed two independent failures on #1075: the canopy regression remains at 474/475 (only 31 mature trees within 85 m, against the unchanged 80-tree requirement); the live browser smoke times out waiting for forest readiness.
- Found the browser timeout's actual cause in Playwright API usage: page.waitForFunction takes its optional argument before its options object. The smoke script passed the timeout/polling object as the argument, so Playwright silently used its default 30,000 ms timeout. Corrected both waitForFunction calls to pass undefined before the options object.
- Added a failure-path diagnostic report for the forest-ready wait. If readiness still fails, CI now preserves terrain, forest, render, HUD/loading/error state, canvas dimensions, page/console errors and failed requests in artifacts/eclipse-browser-diagnostics.json, alongside the early real-game screenshot. The authoritative settled screenshot is still withheld until the streamer satisfies the readiness predicate.
- Script change: e493bb9 — Fix Playwright wait options and preserve forest diagnostics on timeout. Await the new CI run to verify that the timeout is genuinely extended and the failure artifact is uploaded.
- Canopy placement remains unresolved. Do not lower the 160-tree total or 80-tree near-frame assertions, and do not make another unmeasured radial-bias tweak. Next investigate the actual accepted per-zone/per-radius distribution, selected imported tree variants, and cross-zone spacing rejection. The 4 km surface still has broad coverage/ownership gaps even though the river route and several authored landforms are numerically covered.
- No screenshot-based visual sign-off is claimed. The script change improves diagnostics only; it does not change terrain, tree assets, or forest density.

## Browser-render regression investigation — 2026-12-24

- Re-checked `main` at `b5c896e687c38a57f1ede03d287dcb71777390a3`, the latest commit history, the development ledger, and the four-biome transition contract. The most recent two push CI runs are #1076 and #1077; both completed with failure.
- The Playwright argument-order correction is active: #1077 now waits the intended 90 seconds (rather than silently using 30 seconds), then times out at `scripts/visual-smoke.mjs:78`. Failure diagnostics are uploaded as artifact `eclipse-webgl-diagnostics-b5c896e687c38a57f1ede03d287dcb71777390a3`.
- The captured browser console diagnostics reveal a new concrete rendering defect: Three.js fails to compile a `MeshStandardMaterial` fragment shader because the injected water-flow code references `vUv`, which is not declared for that material variant. The failing injected expression is the `eclipseFlow` sine wave using `vUv.x/y`; the compiler reports `vUv: undeclared identifier`. There are no page errors or failed network requests in the diagnostic payload. Investigate the water material's UV availability and shader injection stage; use a UV-independent coordinate varying or ensure the required UV varying is declared in the vertex stage for the exact material variant. Add a shader-source regression and verify in Chromium that the console has no shader compile errors before using the forest-ready predicate as the only blocker.
- The readiness timeout is therefore no longer attributable to the Playwright timeout option. The 90-second wait is genuinely applied. Diagnose why forest readiness remains false after correcting the shader and inspect the preserved scene-state JSON rather than increasing the timeout again.
- The independent automated test failure remains unchanged: 474/475 pass. Ranger's Clearing has only **31** accepted mature canopy instances within 85 m, below the existing 80-tree requirement. The test remains intact. The current authored ring uses radius 180 m, inner radius 26 m, target 300, minimum spacing 9 m (effective canopy spacing is role-scaled), radial bias 1. The sampler rejects points outside the Ancient Forest region, near hero sites, or too close to already accepted objects. Next gather per-radius candidate/acceptance counts and inspect polygon eligibility and cross-zone budget/asset constraints; do not make another blind radial-bias or radius change.
- All terrain audits, full-world surface coverage surveys, four-biome benchmark, 12 m live-terrain benchmark and production build steps completed successfully on #1077. This does not establish complete world coverage: the existing ledger explicitly notes broad unowned/underspecified surface areas and missing screenshot-based visual sign-off.
- No terrain or forest source change was made in this investigation. Resume with the water shader compile defect first, then forest placement distribution; after the browser render is free of shader errors, inspect the actual-game screenshot and return to broad authored four-region landform/ownership coverage.

## Fresh scheduled-run diagnostics — 2026-12-24 (CI #1078)

- Re-checked the current main head `f4debf9fef5ecda886e7cf93b199ce5f10b72cc7`, recent commits, the durable priorities, and the latest push-triggered CI run #1078.
- Run #1078 confirms the Playwright wait is now truly 90 seconds, but the player-centred forest streamer remains `loading`: 3 of 9 desired chunks active, 2 pending, 287 planned and 287 rendered instances, 16 loaded asset IDs, no missing assets, no failed assets, and no streamer failure count. This points to chunk activation/queue progression rather than missing tree downloads or planned-vs-rendered mismatch. Terrain itself is fully streamed (16/16, zero queued/failed chunks).
- The browser diagnostic confirms a real WebGL compile error: the injected water-flow fragment uses `vUv.x/y` in a `MeshStandardMaterial` variant where `vUv` is undeclared. WebGL reports error 1282 and the canvas pixel probe is transparent. This is a rendering defect and must be fixed in the water material's shader hook before treating the browser capture as valid. Preserve the water animation; use a shader coordinate source that is guaranteed for the geometry/material variant or explicitly provide a matching vertex varying and test the exact compiled variant.
- The independent suite remains 474/475. Ranger's Clearing still has only 31 mature canopy instances within 85 m (required: 80); do not weaken the test or change radial parameters without measuring candidate eligibility, rejection reasons and accepted radial bins.
- The production build and all terrain audits/benchmarks pass. The browser visual-smoke step fails after the 90-second readiness wait; the test stage fails only on Ranger's Clearing. Diagnostics artifact: `eclipse-webgl-diagnostics-f4debf9fef5ecda886e7cf93b199ce5f10b72cc7`. Run: https://github.com/emartel5-ship-it/Eclipse/actions/runs/51519414377.
- No source fix was committed in this run: the connected GitHub file-search index returned no source-file matches for the shader identifier, and the exact water material path could not be established safely from the available repository file API. Do not guess a path or overwrite a file. Next: resolve the water-material source path from the repository tree/IDE, inspect its full shader hook and tests, then fix and add an exact shader-source/Chromium regression. Separately instrument the forest chunk scheduler's queued-to-active transitions and canopy sampler's polygon/spacing rejection bins before changing density.
- Broad 4 km × 4 km coverage/ownership remains incomplete despite passing coverage audits; return to authored four-biome landform/ownership work after the renderer and forest capture blockers are addressed. No screenshot-based visual sign-off is claimed.

## Animated-water WebGL shader repair — 2026-12-24

- Retrieved the actual CI diagnostics artifact from run #1078. It confirms the forest streamer has 3/9 desired chunks active, 2 pending, 287/287 vegetation instances rendered, no missing/failed assets, and terrain fully streamed (16/16). The browser's WebGL error 1282 is independently confirmed: the fragment shader references Three.js' optional `vUv` varying even though this untextured `MeshStandardMaterial` variant does not declare it.
- Located the exact water material hook in `src/main.js`. The surface and vertical flow patterns previously depended on `vUv`; the vertex stage already uses the geometry's `uv` attribute for ripple displacement.
- Extracted the shader patch into `src/world/water/flowing-water-shader.js`. It now declares a dedicated `vEclipseWaterUv` varying in both stages, assigns it from the existing vertex `uv`, and uses it for the fragment flow pattern. The original surface/vertical flow frequencies, speed, ripple displacement, and material appearance modulation are retained.
- Added `src/world/water/flowing-water-shader.test.js` to cover surface and vertical shader variants, explicit varying propagation, absence of optional `vUv`, and required shader anchors.
- Updated `src/main.js` to use the tested helper. Commits: `c68abbe` (helper), `e41cb64` (source string correction), `ae31272` (regression tests), `795214e` (runtime integration).
- Verification is pending on GitHub Actions. Do not claim the WebGL compile is fixed until the next Chromium smoke run reports no shader compile errors and the canvas pixel probe is non-transparent.
- The forest readiness issue is still open: 3 active chunks and 2 pending after 90 seconds despite all planned instances rendered. Inspect the runtime's update cadence and chunk scheduler state transitions; do not mark the streamer ready by ignoring desired chunks.
- Ranger's Clearing remains at 31 accepted mature canopy instances within 85 m against the unchanged 80-tree requirement. Do not weaken thresholds or make another unmeasured radius/bias change.
- After renderer and streamer recovery, inspect the actual settled browser screenshot. Then resume the unfinished broad 4 km × 4 km four-biome landform/ownership coverage; numeric region audits do not prove the whole surface is visually complete.



## Scheduled development checkpoint — 2026-12-25

- Re-checked the current `main` head (`1688a4d6f9d91d77f4741df2cd46cda8c65793a7`), recent commits, the durable priority ledger, open draft PR #1, and the latest push CI for `main` (#51650875939).
- Main CI completed the production/browser capture path and uploaded actual Ranger's Clearing and Northwatch screenshots, but the test stage finished at 485/487. The two failures were:
  - Ranger's Clearing: only 31 mature canopy instances within 85 m (required 80). Keep the assertion unchanged; distribution/rejection analysis is still required.
  - Northwatch route: the coarse 9-point path measured an 85.6% maximum segment grade, above the 65% target.
- Inspected the real screenshots. The Ranger's Clearing capture confirms the test meadow and surrounding trees render, but it is not evidence of the full 4 km world. The original Northwatch follow-camera capture showed only sky and the character even though 16 Highlands terrain chunks were loaded and visible. The issue was QA framing, not missing terrain meshes.
- Ported the surveyed Northwatch contour route from the existing draft terrain-QA branch: 62 authored waypoints, with the branch's dedicated survey reporting 64.4% maximum sampled grade. Added a regression requiring at least 50 waypoints and no control-point gap over 30 m, so future edits cannot silently collapse the route back to coarse straight segments.
- Added a development-only explicit QA camera override and changed the Chromium visual-smoke capture to frame Northwatch from a sampled highland camera position toward the summit. This is QA-only; it does not alter the normal player camera or spawn. The draft-branch screenshot demonstrates the intended mountain framing, but the corresponding `main` capture must still be verified after this port.
- No claim of full-map visual sign-off: the inspected Northwatch frame shows a real mountain surface, but broad 4 km surface ownership/coverage and the other three biome regions still need deliberate inspection.
- Commits from this checkpoint are expected to trigger fresh CI. Do not mark the route or camera fix complete until the new `main` CI passes and its Northwatch artifact is inspected.
- Next priority after verification: instrument Ranger's Clearing candidate/acceptance counts by radius, region eligibility, hero-site exclusion, asset-role selection and cross-zone spacing. Fix the spatial distribution without weakening the 160-total / 80-near-frame requirements or compromising the open meadow.
- Then return to broad four-biome world completion: connected valleys/basins, drainage corridors, region ownership coverage, and actual in-game visual inspection. Keep shader work and decorative detail postponed until the broad map is stable.


## Scheduled diagnostics checkpoint — 2026-12-25

- Re-checked current main at `24ba743c18fd0d680ec2ae9b6b5724ed600ba0c7`, its latest commit, the durable development ledger, and push CI run #1166.
- The latest run completes all terrain audits, all 4 km surface surveys, the four-biome and live 12 m benchmarks, the production build, and both actual-browser screenshot uploads. The 488-test suite finishes 487/488.
- The previous Northwatch coarse-route failure is no longer present: the latest run's Northwatch QA capture and screenshot upload both succeed. The only remaining test failure is Ranger's Clearing: 31 mature canopy instances within 85 m versus the unchanged requirement of 80.
- Added opt-in, deterministic diagnostics to the Ancient Forest instance planner. Per-zone reports separate candidate generation attempts, outside-region rejection, hero-site exclusion, invalid terrain samples, within-zone spacing rejection, candidate counts intersecting the queried chunk, cross-zone spacing rejection, asset-diversity cap rejection, accepted radial bands (0–85 m, 85–130 m, 130 m+), and accepted counts by role.
- Diagnostics are returned only when `includeDiagnostics: true`; normal runtime plans retain their existing public shape and placement decisions. Added a regression checking deterministic reports and counter accounting. No canopy density, radius, spacing, species palette, meadow opening, or acceptance threshold was changed.
- Next: use the new counters to identify whether the near-frame shortage comes from authored candidate generation (region/hero/spacing) or from global cross-zone spacing and asset caps. Only then make a measured spatial-distribution correction and inspect the new Ranger screenshot.
- CI for the diagnostics change is pending. No visual improvement or full-map sign-off is claimed in this checkpoint.



## Scheduled diagnostics and visual review — 2026-12-25

- Re-checked current main and the latest commit history. The current diagnostics implementation was committed at `c88d3511a044e70bb5c950bb9a030ec2ff006b0d`; its push CI run #1170 (`51751138895`) completed with 488/489 tests passing. Terrain audits at 4 km extent and 16 m survey spacing, the live 12 m benchmark, production build, Chromium capture, and screenshot artifact uploads all succeeded.
- The only test failure remains Ranger's Clearing: 31 mature canopy instances within 85 m, below the unchanged requirement of 80. No threshold was reduced.
- Downloaded and inspected the actual screenshots from run #1170. Ranger's Clearing renders as a very broad, mostly bare grass foreground with the mature trees largely pushed to the distant frame; two conspicuous straight ground-texture strips cross the right side. This visually agrees with the near-canopy shortfall and is not an approved forest result. Northwatch now shows actual mountain geometry rather than a sky-only frame, but the capture exposes a stark, almost planar light face and a jagged stepped boundary near the summit. This is visual evidence requiring terrain/material investigation, not a sign-off.
- Browser diagnostics report 16/16 terrain chunks loaded, zero queued/failed terrain chunks, 7 PBR material sets, 10 palette fallbacks, no failed texture sets, WebGL error 0, and a transparent pixel-probe result. The screenshot itself contains rendered terrain; investigate why the separate pixel probe returns [0,0,0,0] before treating that probe as reliable.
- The opt-in forest planner diagnostics are deterministic and do not alter placement. Added a single CI log line to print the Ranger canopy-ring report so the next run exposes generation attempts, polygon/hero-site/terrain/spacing rejections, radial candidate bins, cross-zone conflicts, asset-limit rejections, and accepted radial bins. Commit: `3482b384b4abea2983b6523fcd066e8dd9c2bc1c`.
- Next: read that CI log and quantify which rejection stage starves the 0–85 m band. Make only a measured placement change that preserves the central meadow, mature-tree spacing, reviewed model palette, and all existing population thresholds. Re-capture Ranger's Clearing and inspect it before declaring success.
- After the clearing issue is measured and the mountain capture's stepped summit/material appearance is investigated, return to the highest-priority broad 4 km × 4 km four-biome surface gaps. Existing coverage reports and a bounded overview do not establish complete visual coverage or connected playability. No full-world visual sign-off is claimed.


## Scheduled forest-density correction — 2026-12-26

- Re-checked main's latest history, the current priority ledger, open draft PR #1, and push CI run #1192 (`51812522745`). The production build, four-biome/full-world terrain audits, live terrain benchmark, Chromium screenshot capture and artifact uploads passed. The automated suite failed at Ranger's Clearing (488/489).
- Retrieved the CI job log and actual screenshot artifacts. Ranger's canopy zone generated 1,674 candidates, including 688 attempts in the 0–85 m band. No candidates were rejected by forest-boundary, hero-site, terrain-sample or asset-limit checks. Within-zone spacing rejected 1,374; cross-zone spacing rejected another 56. Only 31 near-band trees survived. This isolates canopy spacing as the measured bottleneck rather than missing assets or invalid terrain.
- The previous clearing-zone canopy spacing was `max(12, 9 × 1.45) = 13.05 m`. Changed the role spacing to multiplier 1.2 and floor 10 m, yielding 10.8 m for Ranger's 9 m zone and 19.2 m in zones authored at 16 m (down from 23.2 m). Added a direct regression for these role-spacing values. The existing 80-near / 160-total population requirements remain unchanged.
- Changes committed separately on main: `245190c` (spacing adjustment) and `f00716d` (spacing regression). CI must confirm whether this reaches the unchanged population threshold; no pass is claimed yet.
- Actual Ranger screenshot still shows a broad bare foreground and two straight material strips. Northwatch screenshot shows an abrupt stepped summit boundary and a broad planar-looking face. Neither is approved visual sign-off. Browser page/console errors and failed requests were empty; terrain was 16/16 loaded. The forest diagnostic snapshot had zero active/desired chunks after the QA player had been teleported to Northwatch, so it does not establish Ranger's live streaming state.
- Latest prior main run #1192 failed only on Ranger's unchanged near-canopy assertion. A temporary Highlands–Sanctuary saddle test was accidentally added to main and then reverted; it remains in draft PR #1 and was not merged.
- Next: verify the new spacing change in CI and inspect a fresh Ranger capture. Then trace the two straight surface strips to their material/geometry source and inspect the Northwatch summit sampling boundary. Keep draft PR #1 separate; do not merge its atlas, texture and route changes wholesale.
- After these visual blockers, resume broad four-biome 4 km × 4 km surface/ownership work. Numeric surveys pass but do not prove a continuous, visually finished playable world.


## Scheduled Ranger canopy radial-distribution follow-up — 2026-12-26

- Re-checked main at `0635a67e67d940e8ea1ed56f0690d129826bde45`, the open draft PR #1 (left separate and unmerged), the priority ledger, and push CI run #1204 (`51904167746`). The full-world/river coverage audits, 16 m survey, transition survey, four-biome benchmarks, production build, Chromium capture, and screenshot uploads all succeeded. The test stage failed 3 of 490 tests.
- Read the exact CI log. The spacing change raised Ranger's accepted near-85 m canopy count from 31 to 49, but the unchanged target is 80. The canopy diagnostic for the full ring reports 736 attempts, 291 near-band attempts, 436 within-zone spacing rejections, 300 zone accepts, 43 cross-zone spacing rejections, and 49 final near-band accepts. No boundary, hero-site, invalid-terrain, or asset-cap rejection was recorded.
- Two failures are stale/fragile tests introduced by the spacing adjustment: an older test still expects canopy spacing >=21 m at zone spacing 15 m, although the deliberate multiplier/floor now gives 18 m; another uses strict floating-point equality for 10.8/19.2. Update those assertions to the new explicit contract and tolerance, without changing production spacing.
- The remaining population failure needs a targeted radial allocation, not another global spacing reduction. Adjust only Ranger's canopy-ring radial bias from 1 to 2.2 so more accepted placements are drawn toward the near woodland band while preserving the 26 m open-meadow exclusion, model palette, spacing checks, and unchanged 160-total/80-near requirements. CI must determine whether this deterministic distribution reaches the target; do not claim success until it passes.
- Browser capture succeeded, but its forest diagnostic was sampled after the QA player moved to Northwatch (forest active/desired chunks both zero). Therefore it does not validate settled Ranger streaming. Capture a dedicated Ranger-only settled frame and inspect it after the test suite passes.
- Next: verify the radial-bias change and corrected tests in CI; inspect the new Ranger screenshot for an open meadow, visible mature canopy framing, natural distribution, and absence of straight material strips. Then investigate the Northwatch summit step/planar face and return to the unfinished broad 4 km × 4 km four-biome landform/ownership work. Numeric coverage audits still do not establish complete visual/playable world coverage.


## Scheduled Ranger canopy annular-allocation correction — 2026-12-26

- Rechecked the latest main commits, the full development ledger and current Actions results. Main was at `604169251b9e7af7b0626cb15a9bea4d51f478af`; draft PR #1 remains separate and unmerged.
- Latest CI run #1208 completed its world/river coverage audits, 16 m surface survey, Highlands–Forest transition survey, four-biome benchmarks, production build, Chromium live-world capture and screenshot/diagnostic artifact uploads. The test stage failed only the Ranger mature-canopy requirement: 52 accepted canopy instances within 85 m versus the unchanged target of 80 (489/490 tests passed).
- The measured prior distribution had 291 near-band candidate attempts but only 49 accepted near trees; the global radial-bias adjustment improved this to 52 but concentrated samples unevenly and still missed the target. The issue is local spatial packing in the near band, not forest boundary, hero-site, terrain validity or asset-cap rejection.
- Replaced the Ranger ring's single global radial-bias reliance with an explicit 85 m near-band boundary and a 0.60 candidate share. Candidates are sampled uniformly by annular area within 26–85 m and 85–180 m bands, preserving the 26 m open meadow, the outer woodland belt, six approved mature tree models, and existing spacing rules. No global spacing reduction or test-threshold weakening was used.
- Added regression assertions for the explicit near-band radius and bounded share. The existing end-to-end assertion still requires at least 80 accepted mature trees within 85 m, so CI must prove the change works.
- Commits: `ca290b5` (authored radial-band controls), `642437d` (uniform annular sampling), `fe26c64` (regression contract).
- Next: verify the new CI run. If the near count still misses, use the emitted deterministic radial/spacing diagnostics to tune allocation or improve spatial sampling without reducing spacing. Then capture a dedicated settled Ranger view; the previous browser capture sampled forest streaming after the QA player had moved to Northwatch and cannot validate Ranger. After visual review, investigate the straight ground-material strips and Northwatch summit boundary, then resume broad four-biome 4 km × 4 km coverage/ownership work. No new terrain geometry was added in this batch.


## Scheduled Ranger radial-rejection diagnostics — 2026-12-27

- Re-checked the current main history and durable ledger. The latest prior head was `8f2e9abd6248a1489795fed9aa0272568186bcd7`; push CI run #1212 completed with the world/river coverage audits, four-biome benchmarks, production build, Chromium render/capture and artifact uploads successful, but the automated suite failed only Ranger's near-canopy requirement.
- The CI diagnostic reports 978 canopy candidate attempts, 678 within-zone spacing rejections, 47 cross-zone spacing rejections, 253 final ring accepts, and 60 accepted mature trees within 85 m (requirement remains 80). Candidate radial attempts were 594 near, 131 middle and 253 outer. The near-band shortage is still not solved; do not weaken the requirement, open-meadow radius or spacing contract.
- Added opt-in diagnostic breakdowns for within-zone and cross-zone spacing rejections by the same radial bands. Placement decisions, random sequence, density, spacing, candidate distribution and assets are unchanged. Added accounting assertions so each rejection is attributed to exactly one band and totals reconcile with the existing counters.
- Commits: `9fc44d4` (radial rejection diagnostics) and `b52ec27` (regression accounting assertions). Fresh CI has been triggered; its result is not yet verified.
- Next: read the new per-band rejection counts. If near-band candidates are being rejected because the near band is spatially saturated, replace purely random candidate ordering with a deterministic, well-spaced annular sampling strategy and compare the accepted coordinates while preserving the exact minimum separation. If cross-zone conflicts dominate, adjust the neighboring zone boundary/priority only after inspecting those coordinates. Then inspect the dedicated Ranger screenshot for natural canopy framing and the open meadow.
- After the forest blocker, return to broad authored 4 km × 4 km four-biome ownership and landform continuity. The existing river and full-world audits do not prove complete visually continuous surface coverage. No full-world visual sign-off is claimed.


## Scheduled Ranger canopy priority correction — 2026-12-27

- Re-checked main at 9cb24e9b3572a945b4a5fac8fc6615881d9af4f2, the durable development ledger, open draft PR #1 (left separate and unmerged), and push CI run #1254.
- CI completed all river/full-world coverage audits, 16 m world survey, Highlands–Forest transition survey, four-biome terrain benchmarks, production build, Chromium live-world capture, and screenshot/diagnostic artifact uploads. The automated suite passed 489/490; the only failure remains Ranger's Clearing at 60 mature canopy trees within 85 m versus the unchanged requirement of 80.
- New radial diagnostics isolate the remaining loss: 594 near-band candidates, 493 rejected by within-zone spacing, 101 accepted by the canopy zone, then 41 of those rejected by cross-zone spacing. The overlapping lower-priority ranger-clearing camp layer is processed earlier in the placement array than the canopy ring despite priorities 9 versus 12. This is a precedence defect, not a need to reduce minimum tree spacing or shrink the meadow.
- Updated forest chunk acceptance to process selected zones by descending authored priority. This lets the priority-12 mature canopy ring claim its valid positions before the priority-9 camp ground layer; the priority-11 clearing understory also precedes the camp layer. Added a regression asserting this overlap precedence. Candidate generation, density, radial allocation, model palette, minimum separation, 26 m meadow exclusion, and 80-near/160-total thresholds are unchanged.
- Next: verify the new CI run and the actual Ranger screenshot. If the 80-near threshold passes, review tree spacing and clearing openness visually; then return to the higher-level 4 km × 4 km four-biome terrain ownership/landform gaps. The current world coverage reports and browser capture do not constitute full-world visual sign-off.

## Scheduled forest-layer fairness correction — 2026-12-27

- Re-checked `main` at `a7e11173ccbad83bd64b191cd39ec9bf2e188a03`, its push CI run #1254, the full development ledger and open draft PR #1. PR #1 remains separate and unmerged.
- Run #1254 completed the full-world and river audits, four-biome benchmarks, production build, Chromium live-world capture and screenshot/diagnostic uploads, but failed 2 of 491 tests. The priority ordering improved the near-canopy diagnostic to 101 accepted within 85 m, above the unchanged target of 80, but starved lower forest-floor layers under a small global chunk cap.
- Changed cross-zone acceptance to deterministic round-robin passes in descending authored priority. Each overlapping zone gets an opportunity per pass; higher-priority candidates are checked first and win actual spacing conflicts, while the canopy ring cannot consume the entire chunk budget before the understory and clearing ground layer contribute.
- Updated the clearing ground-layer population test to use enough capacity to test authored population rather than the unrelated global output cap. Added a separate 64-instance regression requiring the canopy, understory and camp-ground zones all to retain representation; the general instance-cap regression remains unchanged.
- Next: verify all forest tests and CI. Inspect the new Ranger screenshot for a naturally framed open meadow and layered vegetation. Then return to broad four-biome 4 km × 4 km landform/ownership coverage and the known Northwatch summit/material boundary issues. No full-world visual sign-off is claimed.


## Scheduled visual and branch-state checkpoint — 2026-12-28

- Re-checked the repository metadata, latest main commits, durable ledger, main push CI, and open draft PR #1. Main currently ends at `09e9031797406cd2b8e2f5b17afeea5420816f4f`.
- Main CI run #1260 completed with 489/492 tests passing. Three forest-placement regressions remain: (1) Ranger's Clearing authored ground-layer population is missing; (2) a 64-instance chunk cap starves the clearing-edge understory layer; (3) the canopy ring produces only 35 mature trees within 85 m, below the unchanged 80-tree requirement. The production build, terrain audits/benchmarks, Chromium capture and artifact uploads completed successfully.
- Inspected the actual #1260 game screenshots. The Ranger capture shows a very broad, nearly uniform foreground, sparse distant tree framing, and two conspicuous straight orange/brown texture strips. The Northwatch approach capture shows a sharply faceted/flat-topped summit with a hard stepped material/geometry boundary and an otherwise empty sky-dominated frame. These are genuine visual-quality blockers; no full-world visual sign-off is justified.
- The latest main forest scheduler change uses one-candidate-per-zone round-robin passes. Its intent is sound (avoid canopy-only output under a chunk cap), but the three failures show the policy is currently too coarse: the global cap is shared across many zones without a guaranteed minimum representation for the clearing's three authored layers, and canopy near-band yield also regressed. Do not lower spacing, reduce the meadow, or weaken the 80/160 canopy assertions. Next inspect zone budgets, per-zone candidate availability and accepted counts under the exact 64/420 caps; implement a deterministic weighted/fair allocation with explicit minimum layer representation and preserve descending authored priority for genuine spatial conflicts. Add tests for exact per-zone counts and total-cap enforcement.
- Draft PR #1 remains open, unmerged and materially divergent: `terrain-qa-camera-investigation` is 154 commits ahead and 27 commits behind main (merge base `1688a4d6f9d91d77f4741df2cd46cda8c65793a7`). Its head was updated on 2026-12-28 and includes substantial separate terrain/material/landform work. Do not merge, reset, or overwrite either branch automatically. Reconcile the branch history deliberately before moving those changes to main. The latest PR CI run #1270 is failed; artifact listing returned no artifacts for that run.
- Next priorities: (1) reconcile the active draft branch with main without losing either side's work; (2) fix the forest-layer allocation on a branch with a runnable CI baseline; (3) repair the visible Ranger texture strips and Northwatch summit discontinuity using the actual screenshots as references; (4) resume broad, connected four-biome 4 km × 4 km landform and ownership coverage. The current passing numerical coverage surveys do not prove a continuous, visually complete landscape.

## Scheduled Highlands cliff-material continuity correction — 2026-12-28

- Re-checked main at 09e9031797406cd2b8e2f5b17afeea5420816f4f, the durable ledger, latest push CI run #1260, its complete test log and browser artifact inventory, and draft PR #1. PR #1 remains open, unmerged and materially divergent; no branch history was rewritten or merged.
- Run #1260 completed full-world/river coverage surveys, four-biome benchmarks, production build, Chromium live-world capture and screenshot/diagnostic artifact uploads, but failed 3 of 492 tests: Ranger's authored ground-layer population, small-cap layer representation, and mature canopy count (35 within 85 m versus the unchanged 80 target).
- The same CI log confirms the current capture pipeline is operational and produces artifacts. The prior screenshot review records straight orange/brown terrain-material strips and a sharply faceted Northwatch summit with a hard material/geometry boundary. These remain separate visual blockers.
- Ported the isolated Highlands material-pair correction from the draft-branch investigation into src/world/terrain/terrain-surface-style.js: steep Highlands surfaces now enter the cliff blend at slope 0.68, and the cliff blend uses one stable exposed-rock substrate (high-alpine-stone) across lowland, meadow and alpine elevation bands. This removes the elevation-dependent material-pair switch that can create diagonal seams on steep faces. It does not alter terrain heights or summit geometry and is not claimed to fix the flat-topped summit.
- Added a regression test that samples the cliff blend at three elevations and requires the same primary cliff material, secondary rock substrate and blend weight.
- Commits: fa3f7c9 (stable cliff material pairing) and 5c96099 (regression test). The connector did not yet expose a workflow run or status for the test commit at checkpoint time; no local test runner was available, so verification is pending.
- Next: verify CI for 5c96099; inspect the resulting Northwatch screenshot to determine whether the material seam is improved; separately trace the summit's geometry/heightfield boundary before changing its shape. Then fix Ranger's layer allocation with deterministic weighted quotas that preserve the global 64/420 caps, meadow exclusion and spacing; do not reduce spacing or weaken the 80/160 canopy requirements. Reconcile PR #1 deliberately before moving any additional work from it. Resume broad four-biome 4 km × 4 km ownership and landform continuity only after these visible blockers are addressed. No full-world visual sign-off is claimed.


## Live road/verge removal — 2026-12-29

- Re-checked repository permissions, main head, recent commits, this ledger, the open draft PR #1, and latest main push CI before editing. Main was at `d844ea2758ac43331ca73926b350f7e1f4b991b4`; PR #1 remains open and materially divergent, so no merge or history rewrite was attempted.
- Traced the two visible parallel strips to the live scene setup in `src/main.js`: it explicitly built a Forest–Kingdom road ribbon and a separate pair of 12 m-wide sampled earth-verge ribbons using a tinted forest-floor material. This was not a vague terrain-texture issue; the shoulder geometry was being added as a distinct mesh on both sides of the road.
- Removed both the Forest–Kingdom road mesh and its two verge/shoulder meshes from the live scene. Kept the shared terrain texture loader for the existing Highlands trail. The authored route/cross-section modules and their design tests remain intact but are no longer rendered by the live game; this preserves future route planning without leaving the rejected road treatment in the world.
- Added `src/world/terrain/live-road-overlay.test.js` to guard against accidentally reintroducing the road/shoulder mesh construction into `src/main.js` and to ensure the shared texture loader remains available for the Highlands trail.
- Baseline CI on the prior main head was already failing: runs #1273 and #1274 both concluded failure. The connector exposed a failed test/build job but no step details or retrievable log, so the exact baseline failure cause is not yet known. This change must not be described as CI-verified until its own run completes.
- Post-change CI run #1376 for commit `d6152db6389c400c3b555b484a6c14490f6238da` also concluded failure in the single `test-and-build` job. GitHub returned no job steps, and the job-log download failed with a missing-log response; the exact failing assertion/build diagnostic is therefore unavailable. The code change and regression test are committed, but automated verification is not passing yet. Resume by obtaining the failed job's diagnostic through GitHub Actions or a local checkout before changing implementation or tests.
- Visual status: source tracing confirms the specific live mesh responsible for the parallel verges has been removed. No post-change browser render was available in this run, so disappearance in-game remains pending screenshot inspection.
- Next: inspect the new CI run and post-change live-world screenshot. Confirm the two strips are gone without losing the underlying terrain or the later Highlands trail. Then resume the highest-priority four-biome landform/ownership work; do not re-add broad road verges as a shortcut.


## Scheduled post-road-removal CI and branch checkpoint — 2026-12-29

- Re-checked repository metadata and push permission, current main head, recent commits, the full development-priority ledger, latest Actions runs, the active draft PR, and the exact live-scene removal diff. Main is at `d94cfa6fc662bb732971bb1e40c420248be06ed1`; the preceding code change is `d6152db6389c400c3b555b484a6c14490f6238da`.
- Confirmed the road-removal diff removes the Forest–Kingdom road ribbon and both separate earth-verge ribbons from `src/main.js`, removes their imports, and retains the independent Highlands trail with a shared terrain texture loader. The route/cross-section source modules remain available as design data. The new focused regression file checks that the removed live mesh construction does not return and that the Highlands trail texture loader remains wired.
- Latest push run #1377 (run ID `52460379242`) for ledger commit `d94cfa6` is completed with failure. The immediately preceding code commit run #1376 (run ID `52460299361`) also failed. Both runs expose one failed `test-and-build` job but GitHub returns no job steps; the job-log endpoint returns a missing BlobNotFound response, and run #1377 has no artifacts. Therefore the failure stage and assertion are not established. The workflow definition confirms the pipeline performs audits, build, browser smoke capture and finally `npm test`; do not guess which stage failed or modify tests to make CI green.
- Current combined commit status endpoint returned no individual status entries; Actions run conclusion remains the authoritative visible result. No post-removal browser screenshot is available, so removal of the strips is verified at source level only, not visually.
- Draft PR #1 remains open and draft, with mergeability reported false. A fresh compare against current main reports 255 commits ahead and 33 behind, merge base `1688a4d6f9d91d77f4741df2cd46cda8c65793a7`. It contains broad terrain/material/summit work, but is too divergent for wholesale merge; do not merge or rewrite either history automatically.
- Next: obtain actionable diagnostics for the failed Actions job (the current job/log/artifact APIs provide none) or run the exact repository checks in a real checkout; then fix the underlying cause and verify a fresh browser capture. Specifically inspect that the Forest–Kingdom strips are absent and that the Highlands trail remains intact. Once CI and the screenshot are trustworthy, return to the unfinished connected four-biome 4 km × 4 km landform/ownership work. Keep the Northwatch summit discontinuity and Ranger vegetation allocation as separate known blockers. No visual sign-off or CI success is claimed.
