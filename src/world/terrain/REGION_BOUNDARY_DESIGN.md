# ECLIPSE region polygon relationship audit

Date: 2026-12-15

## Scope

This review uses the actual authored X/Z region outlines in `world-layout.js`, not the rectangular heightmap extents. It is a design/data audit only. It does not edit region coordinates, create terrain, or change the running game.

The polygon intersection and nearest-distance measurements were calculated from the current authored polygon vertices in world metres.

## Actual polygon relationships

| Region pair | Polygon relationship | Measured result |
|---|---|---:|
| Ancient Forest / Highlands | Separate | 511.2 m nearest gap |
| Ancient Forest / Forgotten Kingdom | Separate | 269.1 m nearest gap |
| Ancient Forest / Eclipse Sanctuary | Overlap | 137,791.5 m² overlap |
| Highlands / Forgotten Kingdom | Separate | 317.8 m nearest gap |
| Highlands / Eclipse Sanctuary | Separate | 138.6 m nearest gap |
| Forgotten Kingdom / Eclipse Sanctuary | Separate | 1,000.0 m nearest gap |

Only the Forest / Sanctuary pair overlaps. The other five pairs do not share a border; they are separated by unassigned world space.

### Forest / Sanctuary overlap

The overlap polygon is approximately bounded by:
- X: -1312.7 m to -410.8 m
- Z: -720 m to -450 m

Its approximate centroid is (-867.6 m, -580.5 m). Area is about 0.138 km².

The overlap is deliberately resolved in favour of the Sanctuary, while a fixed transition corridor follows the existing Ranger's Clearing → Eclipse Sanctum route through the shared polygon. The corridor centerline runs from approximately (-978, -500) through (-964, -590) to (-950, -680), with a 170 m half-width. Within it, a smooth Forest-to-Sanctuary blend is calculated along the route; the ownership helper selects Forest before the midpoint and Sanctuary after it. The rest of the overlap belongs to the Sanctuary. This keeps the Sanctuary's identity clear without letting WORLD_REGIONS array order decide the boundary.

## Recommended connection plan

The world should be traversable as one connected landmass, but not every pair of regions needs a direct connection. Use narrow, deliberately authored transition corridors at selected travel routes; leave the remaining gaps as intentional unclaimed terrain, cliffs, water, or inaccessible boundaries only if the final world design calls for them.

| Connection | Geometry to solve | Recommended treatment |
|---|---|---|
| Ancient Forest ↔ Highlands | 511.2 m gap; closest polygon points near (-250, -420) and (128.3, -763.9) | Main mountain-pass approach. Use a broad, winding valley/pass corridor rather than a straight flat bridge. Align it with the existing Mossfall → Broken Pass route. |
| Ancient Forest ↔ Forgotten Kingdom | 269.1 m gap; closest points near (-103.4, 259.5) and (150, 350) | Main overland road/woodland-edge corridor. A gradual rise from forest terrain toward the kingdom outskirts fits the existing Ranger's Clearing → Old Village route. |
| Ancient Forest ↔ Eclipse Sanctuary | Existing 0.138 km² overlap | Resolve as a designed forest-to-sacred-basin transition. Retain a clear Sanctuary boundary/identity; do not let arbitrary region-array order define the art. Existing Ranger's Clearing → Eclipse Sanctum route provides the intended travel link. |
| Highlands ↔ Forgotten Kingdom | 317.8 m gap; closest points near (1200, -150) and (1133.4, 160.7) | No direct route is currently authored. Keep this as a secondary option, not a required direct corridor; the connected world can route through the Forest hub unless later level design calls for a direct pass. |
| Highlands ↔ Eclipse Sanctuary | 138.6 m gap; closest points near (36.4, -924.8) and (-100, -900) | Good candidate for a narrow high-altitude saddle or rocky approach. Optional direct connection; do not make it a broad flat opening. |
| Forgotten Kingdom ↔ Eclipse Sanctuary | 1,000 m gap; closest points near (150, 350) and (-450, -450) | Do not connect directly in the first pass. Preserve separation and use the Forest as the intended route hub; a direct connection would consume a large area and change the region layout substantially. |

## Recommended transition principles

1. Keep each region's main landform identity. A transition corridor is a narrow authored strip, not a blend across the entire region.
2. For every approved connection, author shared world-space transition control points and matching edge elevations. Both neighbouring terrain meshes must use the same boundary heights.
3. Keep the visual mesh mask and player ground-height sampler on the exact same ownership/transition rules.
4. Avoid averaging whole overlapping heightmaps. In particular, preserve the Highlands ridge and Sanctuary shelf; only reconcile elevations inside deliberately chosen transition strips.
5. Use the authored Forest / Sanctuary transition corridor and explicit Sanctuary ownership outside it; do not fall back to array order for this overlap.
6. Keep Deep Below separate from surface ownership. Its three entrances remain vertical gameplay connections, not surface-region polygons.

## Suggested order

1. Approve/resolve the Forest / Sanctuary overlap.
2. Design the Forest ↔ Kingdom road corridor.
3. Design the Forest ↔ Highlands mountain-pass corridor.
4. Design the Forest ↔ Sanctuary transition.
5. Add the optional Highlands ↔ Sanctuary saddle only if exploration flow benefits from it.
6. Re-check all transition heights against the four fixed heightmaps before writing mesh clipping or runtime ground sampling.

## Current implementation status

- Added `region-transitions.js` with the fixed Forest / Sanctuary corridor and a smooth `fromWeight` / `toWeight` blend query. The corridor is authored design data, not generated terrain.
- Updated `region-boundaries.js` so the Forest owns the Forest-side half of the corridor, the Sanctuary owns the Sanctuary-side half, and the remaining shared polygon belongs to the Sanctuary. Other region overlaps retain their existing deterministic order rule.
- Added regression cases for both sides of the corridor and the Sanctuary-owned overlap outside it.
- This remains standalone design logic: no terrain meshes or ground-height sampling use it yet. Before terrain integration, both must consume the same transition result so visuals and player surface queries cannot disagree.
- This document also records the polygon relationships and the broader proposed connection plan.
- No `world-layout.js` outlines or landmark coordinates were changed.
- No heightmap values were changed.
- No runtime terrain, `main.js`, player movement, collision, camera, animation, combat, swimming, climbing, mining, or gathering code was changed.
- The deterministic region-boundary utility now applies the authored Forest / Sanctuary corridor and explicit Sanctuary ownership outside it. Other overlaps retain first-match priority.
