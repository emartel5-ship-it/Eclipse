import {
  Group,
  InstancedMesh,
  Matrix4,
  Object3D
} from "three";

function isValidInstance(instance) {
  return instance &&
    Number.isFinite(instance.x) &&
    Number.isFinite(instance.z) &&
    (instance.y === undefined || Number.isFinite(instance.y)) &&
    Number.isFinite(instance.rotationY) &&
    Number.isFinite(instance.scale) &&
    instance.scale > 0 &&
    typeof instance.assetId === "string" &&
    instance.assetId.length > 0;
}

function getAssetTemplate(catalog, assetId) {
  if (catalog instanceof Map) return catalog.get(assetId) ?? null;
  return catalog && typeof catalog === "object" ? catalog[assetId] ?? null : null;
}

/**
 * Builds a detached, chunk-local Three.js group from an Ancient Forest plan.
 *
 * Each catalog entry is a loaded static Object3D model (for example a GLTF
 * scene). Its geometries and materials are shared, not cloned or disposed.
 * Missing model slots are reported rather than replaced with fake geometry.
 * The caller owns scene insertion, chunk lifetime, and asset disposal.
 */
export function createAncientForestInstancedGroup(
  instancePlan,
  assetCatalog,
  { castShadow = true, receiveShadow = true } = {}
) {
  if (!instancePlan || !Array.isArray(instancePlan.instances)) {
    throw new Error("An Ancient Forest instance plan is required.");
  }
  if (typeof castShadow !== "boolean" || typeof receiveShadow !== "boolean") {
    throw new Error("Forest shadow options must be booleans.");
  }

  const group = new Group();
  group.name = "ECLIPSE Ancient Forest instances";
  const instancesByAsset = new Map();
  const missingAssetIds = new Set();

  for (const instance of instancePlan.instances) {
    if (!isValidInstance(instance)) {
      throw new Error("Ancient Forest plan contains an invalid instance.");
    }
    const list = instancesByAsset.get(instance.assetId) ?? [];
    list.push(instance);
    instancesByAsset.set(instance.assetId, list);
  }

  const rootInverse = new Matrix4();
  const instanceTransform = new Object3D();
  const combinedMatrix = new Matrix4();
  let renderedInstanceCount = 0;
  let meshCount = 0;

  for (const [assetId, instances] of instancesByAsset) {
    const template = getAssetTemplate(assetCatalog, assetId);
    if (!template || !template.isObject3D) {
      missingAssetIds.add(assetId);
      continue;
    }

    template.updateMatrixWorld(true);
    rootInverse.copy(template.matrixWorld).invert();
    const sourceMeshes = [];
    const collectVisibleMeshes = (node, ancestorsVisible) => {
      const effectivelyVisible = ancestorsVisible && node.visible !== false;
      if (!effectivelyVisible) return;
      if (node.isMesh && node.geometry && !node.isSkinnedMesh) {
        sourceMeshes.push(node);
      }
      for (const child of node.children) collectVisibleMeshes(child, effectivelyVisible);
    };
    collectVisibleMeshes(template, true);

    if (sourceMeshes.length === 0) {
      missingAssetIds.add(assetId);
      continue;
    }

    for (const source of sourceMeshes) {
      const relativeMatrix = new Matrix4()
        .multiplyMatrices(rootInverse, source.matrixWorld);
      const instanced = new InstancedMesh(
        source.geometry,
        source.material,
        instances.length
      );
      instanced.name = assetId + ":" + (source.name || "mesh");
      instanced.castShadow = castShadow && source.castShadow !== false;
      instanced.receiveShadow = receiveShadow && source.receiveShadow !== false;
      instanced.userData.assetId = assetId;
      instanced.userData.instanceCount = instances.length;

      for (let index = 0; index < instances.length; index++) {
        const item = instances[index];
        instanceTransform.position.set(item.x, item.y ?? 0, item.z);
        instanceTransform.rotation.set(0, item.rotationY, 0);
        instanceTransform.scale.setScalar(item.scale);
        instanceTransform.updateMatrix();
        combinedMatrix.multiplyMatrices(instanceTransform.matrix, relativeMatrix);
        instanced.setMatrixAt(index, combinedMatrix);
      }

      instanced.instanceMatrix.needsUpdate = true;
      instanced.computeBoundingBox();
      instanced.computeBoundingSphere();
      group.add(instanced);
      meshCount++;
    }

    renderedInstanceCount += instances.length;
  }

  group.userData.renderedInstanceCount = renderedInstanceCount;
  group.userData.meshCount = meshCount;
  group.userData.missingAssetIds = [...missingAssetIds].sort();

  return {
    group,
    renderedInstanceCount,
    meshCount,
    missingAssetIds: Object.freeze([...missingAssetIds].sort())
  };
}
