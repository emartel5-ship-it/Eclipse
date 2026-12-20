import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { REVISION } from "three";
import { loadAncientForestAssetCatalog } from "./ancient-forest-asset-loader.js";
import { getAncientForestInstancePlan } from "./ancient-forest-instance-plan.js";
import { createAncientForestInstancedGroup } from "./ancient-forest-instanced-renderer.js";
import {
  worldToSceneCoordinates,
  worldHeightToSceneHeight
} from "../terrain/prototype-world-transform.js";

/**
 * Adds the authored forest's vegetation to the bounded live prototype patch.
 * World-space placements are translated into the Ranger's Clearing scene
 * origin. Only imported GLTF models are rendered; pending slots stay absent.
 */
export async function addAncientForestPrototypeVegetation(
  scene,
  worldBounds,
  {
    maxInstances = 64,
    maxUniqueAssets = 8,
    maxSpeciesPerZone = 8,
    castShadow = false,
    receiveShadow = false,
    loadCatalog = loadAncientForestAssetCatalog,
    renderer,
    signal
  } = {}
) {
  if (signal !== undefined && (!signal || typeof signal.aborted !== "boolean")) {
    throw new Error("Forest prototype signal must be an AbortSignal.");
  }
  const throwIfAborted = () => {
    if (signal?.aborted) {
      const error = new Error("Ancient Forest prototype loading was aborted.");
      error.name = "AbortError";
      throw error;
    }
  };
  throwIfAborted();

  if (!scene?.isObject3D) throw new Error("A Three.js scene or group is required.");
  if (!Number.isInteger(maxInstances) || maxInstances < 0) {
    throw new Error("Forest prototype maxInstances must be a non-negative integer.");
  }
  if (!Number.isInteger(maxUniqueAssets) || maxUniqueAssets < 0 ||
      !Number.isInteger(maxSpeciesPerZone) || maxSpeciesPerZone < 1) {
    throw new Error("Forest prototype species limits must be valid non-negative/positive integers.");
  }
  if (typeof loadCatalog !== "function") {
    throw new Error("A forest asset catalog loader is required.");
  }

  const worldPlan = getAncientForestInstancePlan(worldBounds, { maxInstances, maxUniqueAssets, maxSpeciesPerZone });
  const localInstances = worldPlan.instances.map(instance => {
    const local = worldToSceneCoordinates(instance.x, instance.z);
    const localY = worldHeightToSceneHeight(instance.y);
    if (!local || !Number.isFinite(localY)) {
      throw new Error("Forest instance could not be transformed into prototype scene space.");
    }
    return Object.freeze({
      ...instance,
      x: local.x,
      y: localY,
      z: local.z
    });
  });
  const localPlan = Object.freeze({
    ...worldPlan,
    instances: Object.freeze(localInstances)
  });

  const roleCounts = {};
  for (const instance of worldPlan.instances) {
    roleCounts[instance.role] = (roleCounts[instance.role] ?? 0) + 1;
  }

  const requestedAssetIds = [...new Set(localInstances.map(instance => instance.assetId))];
  let assetLoader;
  if (renderer) {
    const ktx2Loader = new KTX2Loader();
    ktx2Loader
      .setTranscoderPath(`https://cdn.jsdelivr.net/npm/three@0.${REVISION}.0/examples/jsm/libs/basis/`)
      .detectSupport(renderer);
    assetLoader = new GLTFLoader();
    assetLoader.setKTX2Loader(ktx2Loader);
    assetLoader.setMeshoptDecoder(MeshoptDecoder);
  }
  const assetResult = await loadCatalog(requestedAssetIds, assetLoader ? { loader: assetLoader } : undefined);
  // A chunk may leave the active area while its GLTF files are still loading.
  // Never attach stale vegetation after the caller has cancelled that request.
  throwIfAborted();
  if (!assetResult?.catalog) {
    throw new Error("Forest asset loader returned no model catalog.");
  }

  const rendered = createAncientForestInstancedGroup(localPlan, assetResult.catalog, {
    castShadow,
    receiveShadow
  });
  scene.add(rendered.group);
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    scene.remove(rendered.group);
    // Instanced meshes reference geometry/materials owned by the shared
    // loader cache. Detach them, but do not dispose those shared GPU resources.
    rendered.group.clear();
  };

  const missingAssetIds = [...new Set([
    ...(assetResult.missingAssetIds ?? []),
    ...rendered.missingAssetIds
  ])].sort();

  return Object.freeze({
    group: rendered.group,
    plannedInstanceCount: worldPlan.instanceCount,
    renderedInstanceCount: rendered.renderedInstanceCount,
    meshCount: rendered.meshCount,
    roleCounts: Object.freeze({ ...roleCounts }),
    loadedAssetIds: Object.freeze([...(assetResult.loadedAssetIds ?? [])]),
    excludedAssetIds: Object.freeze([...(assetResult.excludedAssetIds ?? [])]),
    failedAssets: Object.freeze([...(assetResult.failedAssets ?? [])]),
    missingAssetIds: Object.freeze(missingAssetIds),
    localInstancePlan: localPlan,
    dispose,
    isDisposed: () => disposed
  });
}
