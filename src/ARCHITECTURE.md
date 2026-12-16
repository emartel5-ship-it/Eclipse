# ECLIPSE source organization

## Safety rule for existing gameplay

The current working implementation in `src/main.js` is the source of truth until each subsystem is deliberately extracted and verified. Do not rewrite or replace a finished system just to reorganize files.

Approved systems to preserve include player movement, camera and mouse lock, animation selection and transitions, swimming, climbing, mining, gathering, combat, jumping, falling, landing, and collision behavior.

When the map is replaced, adapt map-specific data and connections (terrain surfaces, water zones, climbable surfaces, object locations, and collision definitions). Do not rebuild the player systems from scratch.

## Migration approach

1. Keep the game running from `src/main.js` while folders are introduced.
2. Extract one self-contained subsystem at a time.
3. Update imports only for that subsystem.
4. Build and test before moving to the next subsystem.
5. Never leave two competing copies of a subsystem.
6. If a migration breaks behavior, revert that migration before continuing.

The first organization commit creates folders and documentation only. It intentionally does not change runtime code.

## Extracted modules

- `world/collisions/rock-footprint.js` exports `buildRockFootprint(mesh)` and `rockFootprintDistance(obstacle, x, z)`. These helpers were moved out of `main.js` without changing their implementations. `main.js` remains responsible for creating rocks and invoking the helpers.
