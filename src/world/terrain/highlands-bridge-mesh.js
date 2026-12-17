import * as THREE from "three";
import { buildHighlandsBridgeDeckData } from "./highlands-bridge-deck.js";

/**
 * Converts renderer-independent bridge plank/fastener data into two batched
 * Three.js meshes. Batching keeps the repeated timber and metal details light.
 */
export function buildHighlandsBridgeDeckMesh(deckData = buildHighlandsBridgeDeckData(), {
  woodMaterial = null,
  fastenerMaterial = null,
  castShadow = true,
  receiveShadow = true
} = {}) {
  if (!deckData || !Array.isArray(deckData.planks) || deckData.planks.length === 0) {
    throw new Error("Bridge deck mesh requires non-empty plank data.");
  }

  const woodPositions = [];
  const woodNormals = [];
  const woodUvs = [];
  const woodColors = [];
  const woodIndices = [];
  const metalPositions = [];
  const metalNormals = [];
  const metalIndices = [];

  for (const plank of deckData.planks) {
    if (!plank || !Array.isArray(plank.vertices) ||
        !Array.isArray(plank.indices) || !Array.isArray(plank.normals) ||
        !Array.isArray(plank.uvs) || !plank.material ||
        plank.vertices.length % 3 !== 0 ||
        plank.normals.length !== plank.vertices.length ||
        plank.uvs.length !== plank.vertices.length / 3 * 2 ||
        !plank.vertices.every(Number.isFinite) ||
        !plank.normals.every(Number.isFinite) ||
        !plank.uvs.every(Number.isFinite) ||
        !plank.indices.every(index => Number.isInteger(index) &&
          index >= 0 && index < plank.vertices.length / 3)) {
      throw new Error("Bridge deck contains invalid plank geometry.");
    }

    const vertexOffset = woodPositions.length / 3;
    woodPositions.push(...plank.vertices);
    woodNormals.push(...plank.normals);
    woodUvs.push(...plank.uvs);
    for (let i = 0; i < plank.vertices.length / 3; i++) {
      woodColors.push(...plank.material.color);
    }
    for (const index of plank.indices) woodIndices.push(vertexOffset + index);

    for (const fastener of plank.fasteners ?? []) {
      if (!fastener || !Array.isArray(fastener.vertices) ||
          !Array.isArray(fastener.indices) || !Array.isArray(fastener.normals) ||
          fastener.normals.length !== fastener.vertices.length ||
          !fastener.vertices.every(Number.isFinite) ||
          !fastener.normals.every(Number.isFinite) ||
          !fastener.indices.every(index => Number.isInteger(index) &&
            index >= 0 && index < fastener.vertices.length / 3)) {
        throw new Error("Bridge deck contains invalid metal fastener geometry.");
      }
      const metalOffset = metalPositions.length / 3;
      metalPositions.push(...fastener.vertices);
      metalNormals.push(...fastener.normals);
      for (const index of fastener.indices) metalIndices.push(metalOffset + index);
    }
  }

  const woodGeometry = new THREE.BufferGeometry();
  woodGeometry.setAttribute("position", new THREE.Float32BufferAttribute(woodPositions, 3));
  woodGeometry.setAttribute("normal", new THREE.Float32BufferAttribute(woodNormals, 3));
  woodGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(woodUvs, 2));
  woodGeometry.setAttribute("color", new THREE.Float32BufferAttribute(woodColors, 3));
  woodGeometry.setIndex(woodIndices);
  woodGeometry.computeBoundingSphere();

  const metalGeometry = new THREE.BufferGeometry();
  metalGeometry.setAttribute("position", new THREE.Float32BufferAttribute(metalPositions, 3));
  metalGeometry.setAttribute("normal", new THREE.Float32BufferAttribute(metalNormals, 3));
  metalGeometry.setIndex(metalIndices);
  if (metalPositions.length > 0) metalGeometry.computeBoundingSphere();

  const group = new THREE.Group();
  const timber = new THREE.Mesh(
    woodGeometry,
    woodMaterial ?? new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.9,
      metalness: 0
    })
  );
  timber.name = "HighlandsBridgeTimberDeck";
  timber.castShadow = castShadow;
  timber.receiveShadow = receiveShadow;
  timber.userData.materialId = "weathered-bridge-oak";
  group.add(timber);

  if (metalPositions.length > 0) {
    const fasteners = new THREE.Mesh(
      metalGeometry,
      fastenerMaterial ?? new THREE.MeshStandardMaterial({
        color: 0x626b70,
        metalness: 0.72,
        roughness: 0.48
      })
    );
    fasteners.name = "HighlandsBridgeMetalFasteners";
    fasteners.castShadow = castShadow;
    fasteners.receiveShadow = receiveShadow;
    group.add(fasteners);
  }

  group.name = "HighlandsRavineBridgeDeck";
  group.userData.routeId = deckData.routeId ?? null;
  group.userData.plankCount = deckData.plankCount;
  group.userData.batchedMeshCount = group.children.length;
  return group;
}
