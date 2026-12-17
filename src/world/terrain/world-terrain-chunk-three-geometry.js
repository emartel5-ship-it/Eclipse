import {
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  Uint32BufferAttribute
} from "three";

/**
 * Converts renderer-independent chunk data into a welded Three.js geometry.
 * Coincident vertices with matching UVs are shared so normals can be averaged
 * across triangle boundaries instead of producing a faceted surface.
 * Material IDs are exposed in a stable array; callers provide loaded
 * materials separately. This adapter never adds geometry to the live scene.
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

  const sourceVertexCount = meshData.positions.length / 3;
  if (meshData.positions.some(value => !Number.isFinite(value)) ||
      meshData.uvs.some(value => !Number.isFinite(value))) {
    throw new Error("Terrain geometry positions and UVs must be finite.");
  }
  if (meshData.indices.some(index =>
    !Number.isInteger(index) || index < 0 || index >= sourceVertexCount
  )) {
    throw new Error("Terrain geometry indices must reference existing vertices.");
  }
  if (meshData.triangleMaterialIds.some(id =>
    typeof id !== "string" || id.length === 0
  )) {
    throw new Error("Terrain triangle material IDs must be non-empty strings.");
  }

  const weldedPositions = [];
  const weldedUvs = [];
  const weldedIndices = [];
  const vertexByKey = new Map();

  for (const sourceIndex of meshData.indices) {
    const p = sourceIndex * 3;
    const t = sourceIndex * 2;
    const x = meshData.positions[p];
    const y = meshData.positions[p + 1];
    const z = meshData.positions[p + 2];
    const u = meshData.uvs[t];
    const v = meshData.uvs[t + 1];
    const key = [x, y, z, u, v].join("|");

    let targetIndex = vertexByKey.get(key);
    if (targetIndex === undefined) {
      targetIndex = weldedPositions.length / 3;
      vertexByKey.set(key, targetIndex);
      weldedPositions.push(x, y, z);
      weldedUvs.push(u, v);
    }
    weldedIndices.push(targetIndex);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new Float32BufferAttribute(weldedPositions, 3)
  );
  geometry.setAttribute(
    "uv",
    new Float32BufferAttribute(weldedUvs, 2)
  );
  // Three.js AO maps sample the second UV channel.
  geometry.setAttribute(
    "uv2",
    new Float32BufferAttribute(weldedUvs, 2)
  );
  geometry.setIndex(new Uint32BufferAttribute(weldedIndices, 1));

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

/**
 * Combines chunk geometry with matching loaded terrain materials.
 * The returned Mesh remains detached; world streaming owns scene insertion.
 */
export function createWorldTerrainChunkMesh(meshData, materialSet) {
  if (!materialSet ||
      !Array.isArray(materialSet.materials) ||
      !materialSet.materialIndexById) {
    throw new Error("A loaded terrain material set is required.");
  }

  const { geometry, materialIds } =
    createWorldTerrainChunkBufferGeometry(meshData);
  const materials = materialIds.map(materialId => {
    const materialIndex = materialSet.materialIndexById[materialId];
    const material = Number.isInteger(materialIndex)
      ? materialSet.materials[materialIndex]
      : null;
    if (!material) {
      geometry.dispose();
      throw new Error("Missing loaded terrain material: " + materialId);
    }
    return material;
  });

  return new Mesh(geometry, materials);
}
