import * as THREE from "three";

/**
 * Converts validated fixed-world surface grid data into a Three.js mesh.
 *
 * This adapter does not decide terrain ownership or sample elevations; it
 * consumes the same indexed grid produced by the shared surface sampler.
 * It remains disconnected from the live prototype until world integration.
 */
export function buildSurfaceTerrainMesh(gridData, {
  material = null,
  castShadow = false,
  receiveShadow = true
} = {}) {
  if (!gridData || !Array.isArray(gridData.positions) ||
      !Array.isArray(gridData.indices) ||
      gridData.positions.length < 9 ||
      gridData.positions.length % 3 !== 0 ||
      gridData.indices.length < 3 ||
      gridData.indices.length % 3 !== 0) {
    throw new Error("Terrain mesh requires non-empty indexed position data.");
  }

  const vertexCount = gridData.positions.length / 3;
  if (!gridData.positions.every(Number.isFinite) ||
      !gridData.indices.every(index =>
        Number.isInteger(index) && index >= 0 && index < vertexCount
      )) {
    throw new Error("Terrain mesh positions or indices are invalid.");
  }

  const hasNormals = Array.isArray(gridData.normals);
  if (hasNormals && (
    gridData.normals.length !== gridData.positions.length ||
    !gridData.normals.every(Number.isFinite)
  )) {
    throw new Error("Terrain mesh normals must be finite XYZ values per vertex.");
  }
  if (gridData.normals !== null && gridData.normals !== undefined && !hasNormals) {
    throw new Error("Terrain mesh normals must be an array or null.");
  }

  const hasColors = Array.isArray(gridData.colors);
  if (hasColors && (
    gridData.colors.length !== gridData.positions.length ||
    !gridData.colors.every(channel =>
      Number.isFinite(channel) && channel >= 0 && channel <= 1
    )
  )) {
    throw new Error("Terrain mesh colors must be valid linear RGB per vertex.");
  }
  if (gridData.colors !== null && gridData.colors !== undefined && !hasColors) {
    throw new Error("Terrain mesh colors must be an array or null.");
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(gridData.positions, 3)
  );
  geometry.setIndex(gridData.indices);
  if (hasColors) {
    geometry.setAttribute(
      "color",
      new THREE.Float32BufferAttribute(gridData.colors, 3)
    );
  }
  if (hasNormals) {
    geometry.setAttribute(
      "normal",
      new THREE.Float32BufferAttribute(gridData.normals, 3)
    );
  } else {
    geometry.computeVertexNormals();
  }
  geometry.computeBoundingSphere();

  const terrainMaterial = material ?? new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: hasColors,
    roughness: 0.96,
    metalness: 0
  });
  const mesh = new THREE.Mesh(geometry, terrainMaterial);
  mesh.castShadow = Boolean(castShadow);
  mesh.receiveShadow = Boolean(receiveShadow);
  mesh.userData.terrainSurfaceGrid = true;
  mesh.userData.acceptedCells = gridData.acceptedCells ?? null;
  mesh.userData.rejectedCells = gridData.rejectedCells ?? null;
  mesh.userData.emittedDomains = gridData.emittedDomains ?? null;
  return mesh;
}
