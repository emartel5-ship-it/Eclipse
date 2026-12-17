import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import {
  ANCIENT_FOREST_ASSET_MANIFEST,
  getAncientForestAssetDefinition
} from "./ancient-forest-asset-manifest.js";

function normalizeAssetIds(assetIds) {
  if (!Array.isArray(assetIds)) throw new Error("Forest asset IDs must be an array.");
  return [...new Set(assetIds)];
}

/**
 * Loads only manifest entries explicitly marked imported.
 * A pending asset is reported as missing; no proxy model is fabricated.
 * Successful GLTF scenes are cached for the lifetime of this catalog.
 */
export async function loadAncientForestAssetCatalog(
  assetIds,
  { loader = new GLTFLoader(), loadModel = path => loader.loadAsync(path) } = {}
) {
  if (typeof loadModel !== "function") {
    throw new Error("A GLTF model loader function is required.");
  }

  const requested = normalizeAssetIds(assetIds);
  const catalog = new Map();
  const missingAssetIds = [];
  const failedAssets = [];

  const results = await Promise.all(requested.map(async assetId => {
    const definition = getAncientForestAssetDefinition(assetId);
    if (!definition || definition.status !== "imported") {
      return { assetId, status: "missing", reason: "asset-not-imported" };
    }
    try {
      const gltf = await loadModel(definition.path);
      if (!gltf?.scene?.isObject3D) {
        return { assetId, status: "failed", reason: "invalid-gltf-scene" };
      }
      return { assetId, status: "loaded", scene: gltf.scene };
    } catch (error) {
      return {
        assetId,
        status: "failed",
        reason: error instanceof Error ? error.message : "model-load-failed"
      };
    }
  }));

  for (const result of results) {
    if (result.status === "loaded") catalog.set(result.assetId, result.scene);
    else if (result.status === "missing") missingAssetIds.push(result.assetId);
    else failedAssets.push(Object.freeze({
      assetId: result.assetId,
      reason: result.reason
    }));
  }

  return Object.freeze({
    catalog,
    requestedAssetIds: Object.freeze(requested),
    loadedAssetIds: Object.freeze([...catalog.keys()].sort()),
    missingAssetIds: Object.freeze(missingAssetIds.sort()),
    failedAssets: Object.freeze(failedAssets)
  });
}

export function getAllAncientForestAssetIds() {
  return Object.keys(ANCIENT_FOREST_ASSET_MANIFEST);
}
