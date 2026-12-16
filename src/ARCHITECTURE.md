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
