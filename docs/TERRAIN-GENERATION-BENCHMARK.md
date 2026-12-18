# Terrain-generation benchmark: Normal Height and ECLIPSE

## Why this comparison exists

Normal Height is a useful technical benchmark for ECLIPSE's experimental terrain pipeline. The goal is not to copy its application or replace ECLIPSE's authored world with a generic generated landscape. The goal is to identify the strongest terrain methods, implement an ECLIPSE-specific pipeline, and compare actual outputs before any live-map integration.

Reference project: https://github.com/dovvnloading/Normal-Height

## What the inspected Normal Height implementation does

The inspected source includes several distinct erosion approaches:

- **Landscape evolution:** priority-flood drainage conditioning, multiple-flow-direction (MFD) runoff accumulation, stream-power incision, sediment routing/deposition, and conservative hillslope relaxation.
- **Hydraulic grid transport:** an eight-neighbour virtual-pipe approximation with water, suspended sediment, persistent link fluxes, erosion/deposition, bank slippage and water/sediment accounting.
- **Droplet and watershed solvers:** retained as selectable alternatives for comparison.
- **Multi-resolution processing:** coarse-to-fine simulation with physical cell spacing and reconstruction of terrain/material changes.
- **Diagnostics and delivery:** flow, wear, deposition, slope, geology fields, reproducible manifests, tile exports and numerical qualification.

Its documentation is careful about limitations: these are artistic landscape models, not calibrated geological time or a complete Navier–Stokes solver. Its reported benchmark timings and memory figures belong to its documented test machines and must not be assumed for a Chromebook.

Useful source references:
- `src/engine/landscape.ts`
- `src/engine/hydrology.ts`
- `src/engine/landscapeFlow.ts`
- `src/engine/fluid.ts`
- `src/engine/hillslope.ts`
- `docs/WORLD_GENESIS.md`
- `docs/WORLD_GENESIS_QUALIFICATION.md`

## ECLIPSE's current experimental baseline

ECLIPSE already has:
- A deterministic, standalone 4 km × 4 km procedural base with broad noise forms and authored mountain/landform ingredients.
- A particle-droplet hydraulic pass and a simultaneous thermal relaxation pass.
- A drainage diagnostic that originally selected only one steepest lower neighbour (D8).
- An isolated full-world preview of the authored map, separate from the live streamed terrain.

The existing generator remains an experiment. It is not connected to or replacing the live fixed-world sampler.

## New ECLIPSE experiment

`src/world/terrain/landscape-evolution.js` adds an independently written alternative:

1. A priority-flood pass creates a routing-only filled surface and a parent tree, so enclosed depressions and flats can drain toward an open boundary without flattening the displayed source terrain.
2. MFD runoff distributes contributing area across downhill neighbours instead of forcing every sample into one D8 path.
3. A bounded stream-power pass incises the terrain and routes a sediment load downstream, depositing excess load and exporting material at open outlets.
4. Sediment removal, deposition and export are tracked in equal-area height-volume units.
5. A drainage-only analysis can inspect the same routing model without changing the input heightfield.

The procedural generator can opt into this solver with `erosionMethod: "landscape"`. The existing droplet method remains the default comparison path. The solver is not used by the live map.

## Honest capability comparison

| Area | Normal Height inspected source | ECLIPSE experiment |
| --- | --- | --- |
| Depression handling | Priority flood and drainage workspaces | Priority flood with deterministic parent routing |
| Runoff | MFD accumulation | MFD accumulation |
| Channel incision | Stream-power landscape evolution | Simplified stream-power incision |
| Sediment | Routed load, deposition and export | Routed load, deposition and export with a budget |
| Hillslope | Layered, conservative hillslope relaxation | Existing separate thermal relaxation only |
| Hydraulic water | Eight-neighbour virtual-pipe model | Not implemented in this new solver |
| Resolution | Coarse-to-fine physical-scale stages | Single bounded simulation grid |
| Compute architecture | Persistent incremental worker/cache and CPU/WebGPU options | Synchronous isolated prototype; worker integration remains future work |
| Qualification | Extensive numerical, export and browser evidence | Initial deterministic and conservation tests; visual comparison still required |

This first ECLIPSE solver is **not yet equivalent to Normal Height**. Its value is that it establishes a tested, independently authored MFD/stream-power foundation that can be improved specifically for ECLIPSE's regions and Chromebook target.

## Next comparison gates

- [ ] Run both ECLIPSE erosion methods on identical seeded source terrain and dimensions.
- [ ] Inspect actual 3D outputs for channel continuity, valley width, mountain preservation, unnatural striping and boundary artifacts.
- [ ] Measure drainage concentration, relief change, sediment budget residual and runtime/memory.
- [ ] Add multiscale refinement only if the single-grid result demonstrates a clear quality need.
- [ ] Consider a worker only after profiling shows the authoring pass blocks the browser; never run geological simulation in the gameplay render loop.
- [ ] Preserve authored ECLIPSE region masks, landmark elevations, route grades and the existing live map until a replacement passes visual and technical review.

## Reuse and licensing note

The implementation in ECLIPSE is independently authored. This document records architectural observations and general algorithmic ideas from public technical material; it does not copy Normal Height source files. Any direct source-code reuse remains subject to confirming a licence or written permission that covers the intended use.
