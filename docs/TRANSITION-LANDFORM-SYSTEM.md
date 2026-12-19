# Four-biome transition-landform system

## Goal

Create reusable, authored lowland and valley corridors that connect the four existing surface biomes without introducing an unplanned fifth biome or inventing elevations outside validated source terrain.

A transition is a landform and sampling contract, not merely a wider ownership polygon.

## Required data

Each transition definition must specify:
- Stable ID and the two existing biome IDs it connects.
- Authored centreline and corridor width, with optional width variation.
- Longitudinal elevation control stations tied to valid source samples at both ends.
- Cross-section controls for channel/floor, inner banks, valley shoulders and outer tie-in.
- Deterministic interpolation with bounded slopes and no extrapolation beyond authored stations.
- Surface ownership on both sides and an explicit ownership-switch rule.
- River/water alignment and downstream direction where the transition carries drainage.

## Safety rules

1. Never use a flat fallback patch to hide missing source heights.
2. Never extend a biome outline before the transition sampler can return finite, authored heights throughout the proposed footprint.
3. Do not average unrelated heightfields unless their overlap and blending semantics are explicitly defined.
4. The transition must meet both source terrains in height and grade, not only at one endpoint.
5. Keep the two existing biome identities; transition material blending is separate from region ownership.
6. Validate the complete footprint on a deterministic grid, then test mesh clipping, chunk edges, normals and water geometry.
7. Keep design-only corridor definitions out of the live sampler until all source-height and ownership checks pass.

## Highlands–Forest river connector

The active authored gorge follows the central gap through:
- Highlands approach: (610, -420)
- Central corridor: (280, -120)
- Forest approach: (-40, 180)
- Forest outlet: (-260, 520)

The Highlands and Ancient Forest source heightmaps do not independently cover the complete diagonal corridor. The live corridor therefore uses authored longitudinal stations and seven-point lateral cross-sections. The measured river bed and endpoint bank profiles are preserved; a progress-faded, asymmetric shoulder-relief pass adds rounded rock-bank shape between the measured stations.

The active ownership half-width is 120 m. The source survey extends to ±180 m for diagnostics, but the wider survey is not permission to expand live ownership: doing so caused conflicts with the adjacent Forest–Kingdom connector.

## Sampling and continuity

- `region-transitions.js` provides deterministic closest-point projection, along-corridor progress, signed cross-valley offset and smoothstep biome weights.
- `transition-landform-sampler.js` uses shape-preserving cubic Hermite (PCHIP-style) interpolation along the authored stations and laterally across each sampled profile. The interpolation is designed to preserve measured values without overshoot and avoid grade kinks at station boundaries.
- Immutable, deeply frozen transition definitions cache prepared longitudinal curves. Mutable definitions bypass that cache so edits cannot return stale profile data.
- The outer 96–120 m of the live gorge shoulders smoothly blends back to the source terrain of the owning region. This is a local edge tie-in; it does not widen the corridor or change the measured centreline/inner bank profile. If the regional source is unavailable, the authored transition sample remains the fallback.
- The Highlands–Forest corridor is registered in the fixed terrain sampler and streamed chunk mesh. Its upper-river water ribbon is rendered in the live scene.
- The Forest–Sanctuary and Forest–Kingdom connectors have separate ownership and source-height contracts. Do not let the Highlands–Forest corridor claim their terrain.

## Validation and current status

The live fixed sampler and regression suite validate the authored corridor, ownership, endpoint elevations, edge fade, and the Forest–Kingdom road route. The CI run for commit `2eac4132b3761ed2ed6a5aefc13d81ce218342fc` completed successfully with 435 tests passing, zero failures, main-river coverage audit, Highlands–Forest source survey, four-biome terrain benchmark, and production build.

The numeric checks do not replace rendered-game visual review. No browser screenshot or Chromebook visual sign-off has been completed for the current gorge edge blend.

## Next validation work

1. Capture the actual gorge, river, road approach and adjacent biome boundary in the running game at the locations in `docs/VISUAL-QA-CHECKLIST.md`.
2. Inspect chunk seams and surface normals through the full corridor, including the 96–120 m edge fade.
3. Verify that the rendered water ribbon follows the terrain grade and does not visibly float, clip or flatten the rapids.
4. Only after visual review, reuse this system for another transition; first survey source coverage and ownership independently. Do not copy the current corridor's elevations or width blindly.
