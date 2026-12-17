const GLB_MAGIC = 0x46546c67;
const JSON_CHUNK_TYPE = 0x4e4f534a;

export function inspectGlbContainer(input, { maxBytes = 16 * 1024 * 1024 } = {}) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (!Number.isSafeInteger(maxBytes) || maxBytes <= 0) {
    throw new TypeError("maxBytes must be a positive safe integer.");
  }
  if (bytes.byteLength < 20 || bytes.byteLength > maxBytes) {
    throw new RangeError("GLB byte length is outside the permitted range.");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== GLB_MAGIC) throw new TypeError("Invalid GLB magic.");
  const version = view.getUint32(4, true);
  const declaredLength = view.getUint32(8, true);
  if (version !== 2 || declaredLength !== bytes.byteLength) {
    throw new TypeError("GLB must be version 2 with an exact declared file length.");
  }

  let offset = 12;
  let document = null;
  while (offset + 8 <= bytes.byteLength) {
    const chunkLength = view.getUint32(offset, true);
    const chunkType = view.getUint32(offset + 4, true);
    offset += 8;
    if (chunkLength > bytes.byteLength - offset) throw new TypeError("GLB chunk exceeds file bounds.");
    if (chunkType === JSON_CHUNK_TYPE) {
      if (document) throw new TypeError("GLB contains multiple JSON chunks.");
      const jsonBytes = bytes.subarray(offset, offset + chunkLength);
      const jsonText = new TextDecoder().decode(jsonBytes).replace(/[\u0000\u0020]+$/g, "");
      document = JSON.parse(jsonText);
    }
    offset += chunkLength;
  }
  if (offset !== bytes.byteLength || !document) throw new TypeError("GLB has no valid JSON chunk.");

  const externalUris = [
    ...(document.buffers ?? []).map(item => item.uri),
    ...(document.images ?? []).map(item => item.uri)
  ].filter(uri => typeof uri === "string" && !uri.startsWith("data:"));
  const meshNodeNames = (document.nodes ?? [])
    .filter(node => Number.isInteger(node.mesh))
    .map(node => node.name ?? `mesh-node-${node.mesh}`);
  const triangleCount = (document.meshes ?? []).reduce((sum, mesh) => {
    return sum + (mesh.primitives ?? []).reduce((primitiveSum, primitive) => {
      if ((primitive.mode ?? 4) !== 4) return primitiveSum;
      const accessorIndex = Number.isInteger(primitive.indices)
        ? primitive.indices
        : primitive.attributes?.POSITION;
      const count = document.accessors?.[accessorIndex]?.count ?? 0;
      return primitiveSum + Math.floor(count / 3);
    }, 0);
  }, 0);

  return Object.freeze({
    version,
    bytes: bytes.byteLength,
    meshCount: document.meshes?.length ?? 0,
    meshNodeCount: meshNodeNames.length,
    meshNodeNames,
    materialCount: document.materials?.length ?? 0,
    textureCount: document.textures?.length ?? 0,
    imageCount: document.images?.length ?? 0,
    sceneCount: document.scenes?.length ?? 0,
    triangleCount,
    externalUris
  });
}
