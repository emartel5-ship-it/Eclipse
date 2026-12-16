import { WORLD_LANDMARKS } from "./world-layout.js";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";

/**
 * Maps authored 4 km world coordinates into the prototype's compact scene.
 * Ranger's Clearing remains at local (0, 0, 0), so existing prototype
 * gameplay objects can stay in place while the authored world is integrated.
 */
const START_LANDMARK = WORLD_LANDMARKS.find(
  landmark => landmark.id === "ranger-clearing"
);
if (!START_LANDMARK) {
  throw new Error("ECLIPSE world layout is missing Ranger's Clearing.");
}

const startTerrain = sampleFixedTerrainAt(START_LANDMARK.x, START_LANDMARK.z);
if (!startTerrain || !Number.isFinite(startTerrain.terrainHeight)) {
  throw new Error("Ranger's Clearing must have a valid authored terrain height.");
}

export const PROTOTYPE_WORLD_ORIGIN = Object.freeze({
  worldX: START_LANDMARK.x,
  worldZ: START_LANDMARK.z,
  worldY: startTerrain.terrainHeight
});

export function worldToSceneCoordinates(worldX, worldZ) {
  if (!Number.isFinite(worldX) || !Number.isFinite(worldZ)) return null;
  return Object.freeze({
    x: worldX - PROTOTYPE_WORLD_ORIGIN.worldX,
    z: worldZ - PROTOTYPE_WORLD_ORIGIN.worldZ
  });
}

export function sceneToWorldCoordinates(sceneX, sceneZ) {
  if (!Number.isFinite(sceneX) || !Number.isFinite(sceneZ)) return null;
  return Object.freeze({
    x: sceneX + PROTOTYPE_WORLD_ORIGIN.worldX,
    z: sceneZ + PROTOTYPE_WORLD_ORIGIN.worldZ
  });
}

export function worldHeightToSceneHeight(worldY) {
  return Number.isFinite(worldY)
    ? worldY - PROTOTYPE_WORLD_ORIGIN.worldY
    : null;
}

export function sceneHeightToWorldHeight(sceneY) {
  return Number.isFinite(sceneY)
    ? sceneY + PROTOTYPE_WORLD_ORIGIN.worldY
    : null;
}
