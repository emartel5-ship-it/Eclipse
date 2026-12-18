# World water

World water modules define river and lake surface geometry, water elevations, swimming-zone data and map-specific water boundaries. Swimming movement and animation remain in the player systems; map additions provide new water geometry and zone data rather than replacing player behavior.

## Authored river surfaces

- `ancient-forest-river-surface.js` builds the Forest section of the main river from the fixed terrain sampler.
- `highlands-forest-river-surface.js` builds the upper main-river section along the active Highlands–Forest gorge. Its centerline, elevation and lateral profile come from the same active transition used by the streamed terrain. It classifies rapids from sampled downhill grade and emits separated foam streaks only in the steep middle reach. The current authored profile does not contain a verified vertical break, so it deliberately does not create a gorge waterfall.
- `mossfall-waterfall.js` only emits a waterfall sheet when the authored tributary contains a measured downhill break.

The gorge river uses a 6 m default sampling interval and a narrow, terrain-following ribbon. Numerical coverage and geometry are tested in CI; actual rendered bank clearance, surface appearance and any future cascade/foam treatment still require browser visual QA.
