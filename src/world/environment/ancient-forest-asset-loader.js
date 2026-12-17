import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Group, Matrix4 } from "three";

const DEFAULT_LOADER = new GLTFLoader();
const DEFAULT_LOAD_MODEL = path => DEFAULT_LOADER.loadAsync(path);
const LOAD_CACHE_BY_OWNER = new WeakMap();

function getLoadCache(owner) {
  let cache = LOAD_CACHE_BY_OWNER.get(owner);
  if (!cache) {
    cache = new Map();
    LOAD_CACHE_BY_OWNER.set(owner, cache);
  }
  return cache;
}

async function loadCachedModel(assetId, path, loadModel, cache) {
  let pending = cache.get(assetId);
  if (!pending) {
    pending = Promise.resolve().then(() => loadModel(path));
    cache.set(assetId, pending);
  }
  try {
    const gltf = await pending;
    if (!gltf?.scene?.isObject3D) {
      cache.delete(assetId);
      return { assetId, status: "failed", reason: "invalid-gltf-scene" };
    }
    return { assetId, status: "loaded", scene: gltf.scene };
  } catch (error) {
    cache.delete(assetId);
    return {
      assetId,
      status: "failed",
      reason: error instanceof Error ? error.message : "model-load-failed"
    };
  }
}

import {
  ANCIENT_FOREST_ASSET_MANIFEST,
  getAncientForestAssetDefinition
} from "./ancient-forest-asset-manifest.js";

function normalizeAssetIds(assetIds) {
  if (!Array.isArray(assetIds)) throw new Error("Forest asset IDs must be an array.");
  return [...new Set(assetIds)];
}

/**
 * Extracts one independently selectable tree form from a bundled kit scene.
 * Matching mesh nodes are cloned with their world transforms; geometry and
 * materials remain shared with the source scene to avoid duplicating GPU data.
 * Prefixes are neutral source identifiers, not asserted species names.
 */
export function extractNamedModelGroup(scene, prefix) {
  if (!scene?.isObject3D || typeof prefix !== "string" || !/^[A-Z0-9]+$/.test(prefix)) {
    return null;
  }
  scene.updateMatrixWorld(true);
  const result = new Group();
  result.name = prefix;
  const worldMatrix = new Matrix4();
  scene.traverse(node => {
    if (!node.isMesh || !node.name.startsWith(prefix + "_")) return;
    const clone = node.clone(false);
    node.updateWorldMatrix(true, false);
    worldMatrix.copy(node.matrixWorld);
    worldMatrix.decompose(clone.position, clone.quaternion, clone.scale);
    clone.matrixAutoUpdate = true;
    clone.matrixWorld.copy(worldMatrix);
    result.add(clone);
  });
  return result.children.length ? result : null;
}

/**
 * Loads approved manifest entries by default. Candidate assets require an
 * explicit development-only override until their art direction is reviewed.
 */
export async function loadAncientForestAssetCatalog(
  assetIds,
  { loader, loadModel, allowUnreviewedCandidates = false } = {}
) {
  if (loadModel !== undefined && typeof loadModel !== "function") {
    throw new Error("A GLTF model loader function is required.");
  }
  if (loader !== undefined && typeof loader?.loadAsync !== "function") {
    throw new Error("A GLTF loader with loadAsync is required.");
  }
  if (typeof allowUnreviewedCandidates !== "boolean") {
    throw new Error("Candidate override must be a boolean.");
  }
  const effectiveLoadModel = loadModel ?? (loader
    ? path => loader.loadAsync(path)
    : DEFAULT_LOAD_MODEL);
  if (typeof effectiveLoadModel !== "function") {
    throw new Error("A GLTF model loader function is required.");
  }

  const cacheOwner = loadModel ? effectiveLoadModel : (loader ?? DEFAULT_LOADER);
  const cache = getLoadCache(cacheOwner);
  const requested = normalizeAssetIds(assetIds);
  const catalog = new Map();
  const missingAssetIds = [];
  const excludedAssetIds = [];
  const failedAssets = [];

  const results = await Promise.all(requested.map(async assetId => {
    const definition = getAncientForestAssetDefinition(assetId);
    if (!definition || definition.status !== "imported") {
      return { assetId, status: "missing", reason: "asset-not-imported" };
    }
    if (definition.artDirectionReview === "unreviewed" && !allowUnreviewedCandidates) {
      return { assetId, status: "excluded", reason: "art-direction-review-required" };
    }
    return loadCachedModel(assetId, definition.path, effectiveLoadModel, cache);
  }));

  for (const result of results) {
    if (result.status === "loaded") catalog.set(result.assetId, result.scene);
    else if (result.status === "missing") missingAssetIds.push(result.assetId);
    else if (result.status === "excluded") excludedAssetIds.push(result.assetId);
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
    excludedAssetIds: Object.freeze(excludedAssetIds.sort()),
    failedAssets: Object.freeze(failedAssets)
  });
}

export function getAllAncientForestAssetIds() {
  return Object.keys(ANCIENT_FOREST_ASSET_MANIFEST);
}
