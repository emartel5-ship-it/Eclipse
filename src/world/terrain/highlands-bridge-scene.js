import * as THREE from "three";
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


/**
 * Creates a bounded downward ray sampler for the bridge's walkable timber deck.
 * Returns scene-space deck height, or null when the player is outside the deck.
 */
export function createHighlandsBridgeSurfaceSampler(bridge) {
  const deck = bridge?.getObjectByName?.("HighlandsBridgeTimberDeck");
  if (!deck?.isMesh || !deck.geometry) {
    throw new Error("Bridge surface sampler requires the timber deck mesh.");
  }
  deck.geometry.computeBoundingBox();
  bridge.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(deck);
  const raycaster = new THREE.Raycaster();
  const origin = new THREE.Vector3();
  const down = new THREE.Vector3(0, -1, 0);
  return (x, z) => {
    if (!Number.isFinite(x) || !Number.isFinite(z) ||
        x < bounds.min.x || x > bounds.max.x ||
        z < bounds.min.z || z > bounds.max.z) return null;
    origin.set(x, bounds.max.y + 0.5, z);
    raycaster.set(origin, down);
    raycaster.far = Math.max(0.5, bounds.max.y - bounds.min.y + 1);
    const hit = raycaster.intersectObject(deck, false)[0];
    return hit && Number.isFinite(hit.point.y) ? hit.point.y : null;
  };
}
