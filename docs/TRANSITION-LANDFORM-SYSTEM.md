# Four-biome transition-landform system

## Goal

Create reusable, authored lowland and valley corridors that connect existing surface biomes without introducing an unplanned fifth biome or inventing elevations outside the source heightfields.

A transition is a landform and sampling contract, not merely a wider ownership polygon.

## Required data

Each transition definition must specify:
- Stable ID and the two existing biome IDs it connects.
- Authored centreline and corridor width, with optional width variation.
- Longitudinal elevation control stations tied to valid source samples at both ends.
- Cross-section controls for channel/floor, inner banks, valley shoulders and outer tie-in.
- A deterministic interpolation rule with bounded slopes and no extrapolation beyond authored stations.
- Surface ownership on both sides and an explicit ownership-switch rule.
- River/water alignment and downstream direction where the transition carries drainage.

## Safety rules

1. Never use a flat fallback patch to hide missing source heights.
2. Never extend a biome outline before the transition sampler can return finite, authored heights throughout the proposed footprint.
3. Do not average unrelated heightfields unless their overlap and blending semantics are explicitly defined.
4. The transition must meet both source terrains in height and grade, not only at one endpoint.
5. Keep the two existing biome identities; transition material blending is separate from region ownership.
6. Validate the entire footprint on a deterministic grid, then test mesh clipping, chunk edges, normals and water geometry.
7. Keep design-only corridor definitions out of the live sampler until all source-height and ownership checks pass.

## Current Highlands–Forest river connector

The authored river centreline crosses the central gap through these stations:
- Highlands approach: (610, -420)
- Central corridor: (280, -120)
- Forest approach: (-40, 180)

The river data continues from there toward (-260, 520) and the Ancient Forest river system. The Highlands source heightmap ends at Z = -100; the Forest source heightmap ends at X = 0 and begins at Z = -900. The existing source domains therefore do not provide valid heights across the whole diagonal corridor.

The first implementation milestone is to survey valid source heights around both ends and author a broad, asymmetric valley cross-section between them. The transition should descend naturally from the Highlands foothills into the Forest river valley, with a floodplain that widens toward the Forest. Do not choose final station elevations from a straight linear interpolation alone; inspect the adjacent landform profiles and drainage grade first.

## Reusable transition corridor and height sampler

- `region-transitions.js` provides deterministic closest-point projection, along-corridor progress, signed cross-valley offset and smoothstep biome weights.
- `transition-landform-sampler.js` samples authored longitudinal stations and matching lateral cross-sections. It rejects malformed profiles and points outside the corridor; it never extrapolates or invents fallback elevations.
- Synthetic regression tests verify downhill interpolation and raised valley banks. These tests validate the reusable math, not the actual Highlands–Forest terrain.

The new Highlands–Forest route is registered as design-only until real elevation stations and ownership polygons are authored together. The sampler is not connected to the live fixed-terrain source yet. This prevents a corridor whose blend weights exist but whose source heights do not from becoming visible terrain.
