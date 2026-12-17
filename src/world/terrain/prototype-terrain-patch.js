import * as THREE from "three";
import { buildFixedWorldSurfaceGridData } from "./fixed-world-surface-grid.js";
import { buildSurfaceTerrainMesh } from "./surface-terrain-mesh.js";
import {
  PROTOTYPE_WORLD_ORIGIN,
  worldHeightToSceneHeight
} from "./prototype-world-transform.js";

/**
 * Builds a bounded, renderable terrain patch around Ranger's Clearing.
 * Geometry is generated in authored world space, then translated into the
 * prototype's local coordinate frame. The live scene uses this patch.
 */
export function buildPrototypeTerrainPatchMesh({
  halfExtent = 256,
  cellSize = 8,
  maxSubdivisionDepth = 1,
  material = null,
  castShadow = false,
  receiveShadow = true
} = {}) {
  if (!Number.isFinite(halfExtent) || halfExtent <= 0) {
    throw new Error("Prototype terrain patch halfExtent must be positive and finite.");
  }
  if (!Number.isFinite(cellSize) || cellSize <= 0) {
    throw new Error("Prototype terrain patch cellSize must be positive and finite.");
  }

  const bounds = {
    minX: PROTOTYPE_WORLD_ORIGIN.worldX - halfExtent,
    maxX: PROTOTYPE_WORLD_ORIGIN.worldX + halfExtent,
    minZ: PROTOTYPE_WORLD_ORIGIN.worldZ - halfExtent,
    maxZ: PROTOTYPE_WORLD_ORIGIN.worldZ + halfExtent
  };
  const worldGrid = buildFixedWorldSurfaceGridData({
    bounds,
    cellSize,
    maxSubdivisionDepth
  });

  if (worldGrid.positions.length === 0 || worldGrid.indices.length === 0) {
    throw new Error("Prototype terrain patch contains no valid authored surface cells.");
  }

  const positions = worldGrid.positions.slice();
  for (let vertex = 0; vertex < positions.length; vertex += 3) {
    positions[vertex] -= PROTOTYPE_WORLD_ORIGIN.worldX;
    positions[vertex + 1] = worldHeightToSceneHeight(positions[vertex + 1]);
    positions[vertex + 2] -= PROTOTYPE_WORLD_ORIGIN.worldZ;
  }

  const localGrid = {
    ...worldGrid,
    positions
  };
  const terrainMaterial = material ?? new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.96,
    metalness: 0
  });
  const mesh = buildSurfaceTerrainMesh(localGrid, {
    material: terrainMaterial,
    castShadow,
    receiveShadow
  });
  mesh.name = "ECLIPSEPrototypeTerrainPatch";
  mesh.userData.worldBounds = Object.freeze(bounds);
  mesh.userData.localOrigin = Object.freeze({ x: 0, z: 0 });
  mesh.userData.cellSize = cellSize;
  mesh.userData.halfExtent = halfExtent;
  mesh.userData.worldWidth = halfExtent * 2;
  mesh.userData.worldDepth = halfExtent * 2;
  mesh.userData.acceptedCells = worldGrid.acceptedCells;
  mesh.userData.rejectedCells = worldGrid.rejectedCells;
  mesh.userData.emittedDomains = worldGrid.emittedDomains;
  return mesh;
}
