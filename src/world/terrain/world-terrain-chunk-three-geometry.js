import {
  BufferGeometry,
  Float32BufferAttribute,
  Uint32BufferAttribute
} from "three";

/**
 * Converts renderer-independent chunk data into a Three.js BufferGeometry.
 * Material IDs are exposed in a stable array; callers provide the actual
 * loaded materials separately. This adapter does not load textures or add
 * the geometry to the live scene.
 */
export function createWorldTerrainChunkBufferGeometry(meshData) {
  if (!meshData ||
      !Array.isArray(meshData.positions) ||
      !Array.isArray(meshData.uvs) ||
      !Array.isArray(meshData.indices) ||
      !Array.isArray(meshData.triangleMaterialIds) ||
      meshData.positions.length % 3 !== 0 ||
      meshData.uvs.length !== meshData.positions.length / 3 * 2 ||
      meshData.indices.length % 3 !== 0 ||
      meshData.triangleMaterialIds.length !== meshData.indices.length / 3) {
    throw new Error("Three.js terrain geometry requires valid chunk mesh data.");
  }

  const vertexCount = meshData.positions.length / 3;
  if (meshData.indices.some(index =>
    !Number.isInteger(index) || index < 0 || index >= vertexCount
  )) {
    throw new Error("Terrain geometry indices must reference existing vertices.");
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new Float32BufferAttribute(meshData.positions, 3)
  );
  geometry.setAttribute(
    "uv",
    new Float32BufferAttribute(meshData.uvs, 2)
  );
  // Three.js AO maps sample the second UV channel.
  geometry.setAttribute(
    "uv2",
    new Float32BufferAttribute(meshData.uvs, 2)
  );
  geometry.setIndex(new Uint32BufferAttribute(meshData.indices, 1));

  const materialIds = [...new Set(meshData.triangleMaterialIds)].sort();
  const materialIndexById = new Map(
    materialIds.map((materialId, index) => [materialId, index])
  );

  let runStart = 0;
  let runMaterialId = meshData.triangleMaterialIds[0];
  for (let triangleIndex = 1;
       triangleIndex <= meshData.triangleMaterialIds.length;
       triangleIndex++) {
    const nextMaterialId = meshData.triangleMaterialIds[triangleIndex];
    if (triangleIndex === meshData.triangleMaterialIds.length ||
        nextMaterialId !== runMaterialId) {
      geometry.addGroup(
        runStart * 3,
        (triangleIndex - runStart) * 3,
        materialIndexById.get(runMaterialId)
      );
      runStart = triangleIndex;
      runMaterialId = nextMaterialId;
    }
  }

  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();

  return Object.freeze({
    geometry,
    materialIds: Object.freeze(materialIds)
  });
}
