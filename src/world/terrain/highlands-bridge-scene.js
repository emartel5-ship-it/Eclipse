import { buildHighlandsBridgeAssembly } from "./highlands-bridge-assembly.js";
import { PROTOTYPE_WORLD_ORIGIN } from "./prototype-world-transform.js";

/**
 * Builds the Mossfall bridge as a live-scene object, translating its
 * world-authored geometry into the prototype's Ranger's Clearing origin.
 */
export function buildHighlandsBridgeSceneObject(options = {}) {
  const bridge = buildHighlandsBridgeAssembly(options);
  bridge.position.set(
    -PROTOTYPE_WORLD_ORIGIN.worldX,
    -PROTOTYPE_WORLD_ORIGIN.worldY,
    -PROTOTYPE_WORLD_ORIGIN.worldZ
  );
  bridge.updateMatrixWorld(true);
  bridge.userData.worldOrigin = PROTOTYPE_WORLD_ORIGIN;
  bridge.userData.sceneIntegrated = true;
  return bridge;
}
