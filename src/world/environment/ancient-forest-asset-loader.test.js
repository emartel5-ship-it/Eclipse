import test from "node:test";
import assert from "node:assert/strict";
import { Group, Mesh, BoxGeometry, MeshBasicMaterial, Vector3 } from "three";
import {
  extractNamedModelGroup,
  loadAncientForestAssetCatalog
} from "./ancient-forest-asset-loader.js";

test("pending assets are reported without attempting fake or placeholder loads", async () => {
  let loadCount = 0;
  const result = await loadAncientForestAssetCatalog(
    ["ancient_broadleaf_a", "hero_tree", "not-a-real-slot"],
    { loadModel: async () => { loadCount++; return { scene: new Group() }; } }
  );
  assert.equal(loadCount, 0);
  assert.deepEqual(result.loadedAssetIds, []);
  assert.deepEqual(result.missingAssetIds, [
    "ancient_broadleaf_a",
    "hero_tree",
    "not-a-real-slot"
  ]);
});

test("unreviewed tree kits are excluded from normal runtime loads", async () => {
  let loadCount = 0;
  const result = await loadAncientForestAssetCatalog(
    ["freegameui_broadleaf_kit", "freegameui_conifer_kit"],
    { loadModel: async () => { loadCount++; return { scene: new Group() }; } }
  );
  assert.equal(loadCount, 0);
  assert.deepEqual(result.excludedAssetIds, [
    "freegameui_broadleaf_kit",
    "freegameui_conifer_kit"
  ]);
  assert.deepEqual(result.missingAssetIds, []);
});

test("candidate tree kits can be loaded only through explicit review override", async () => {
  let loadCount = 0;
  const scene = new Group();
  const result = await loadAncientForestAssetCatalog(
    ["freegameui_broadleaf_kit"],
    {
      allowUnreviewedCandidates: true,
      loadModel: async () => { loadCount++; return { scene }; }
    }
  );
  assert.equal(loadCount, 1);
  assert.equal(result.catalog.get("freegameui_broadleaf_kit"), scene);
  assert.deepEqual(result.excludedAssetIds, []);
});

test("loader validates its input and loader function", async () => {
  await assert.rejects(
    loadAncientForestAssetCatalog("ancient_broadleaf_a"),
    /array/
  );
  await assert.rejects(
    loadAncientForestAssetCatalog([], { loadModel: null }),
    /loader function/
  );
  await assert.rejects(
    loadAncientForestAssetCatalog([], { allowUnreviewedCandidates: 1 }),
    /boolean/
  );
  await assert.rejects(
    loadAncientForestAssetCatalog([], { maxConcurrentLoads: 0 }),
    /integer from 1 to 16/
  );
  await assert.rejects(
    loadAncientForestAssetCatalog([], { maxConcurrentLoads: 17 }),
    /integer from 1 to 16/
  );
});

test("catalog returns an isolated map and stable requested IDs", async () => {
  const result = await loadAncientForestAssetCatalog(
    ["ancient_broadleaf_a", "ancient_broadleaf_a"],
    { loadModel: async () => ({ scene: new Group() }) }
  );
  assert.deepEqual(result.requestedAssetIds, ["ancient_broadleaf_a"]);
  assert.equal(result.catalog.size, 0);
  assert.ok(Object.isFrozen(result));
});

test("successful GLTF scenes are reused across chunk catalog requests", async () => {
  let loadCount = 0;
  const scene = new Group();
  const loadModel = async () => { loadCount++; return { scene }; };
  const first = await loadAncientForestAssetCatalog(
    ["fern_cluster"], { loadModel }
  );
  const second = await loadAncientForestAssetCatalog(
    ["fern_cluster"], { loadModel }
  );
  assert.equal(loadCount, 1);
  assert.equal(first.catalog.get("fern_cluster"), scene);
  assert.equal(second.catalog.get("fern_cluster"), scene);
});

test("failed GLTF loads are not cached and can be retried", async () => {
  let loadCount = 0;
  const loadModel = async () => {
    loadCount++;
    if (loadCount === 1) throw new Error("temporary network failure");
    return { scene: new Group() };
  };
  const first = await loadAncientForestAssetCatalog(
    ["fern_cluster"], { loadModel }
  );
  const second = await loadAncientForestAssetCatalog(
    ["fern_cluster"], { loadModel }
  );
  assert.equal(first.failedAssets.length, 1);
  assert.equal(second.loadedAssetIds[0], "fern_cluster");
  assert.equal(loadCount, 2);
});

test("named tree-form extraction preserves world transforms and shares source geometry", () => {
  const scene = new Group();
  scene.position.set(5, 0, 2);
  const tree = new Group();
  tree.position.set(0, 3, 0);
  scene.add(tree);
  const mesh = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
  mesh.name = "TOK_Trunk";
  mesh.position.set(1, 0, 0);
  tree.add(mesh);
  const unrelated = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
  unrelated.name = "TBE_Foliage";
  scene.add(unrelated);

  const extracted = extractNamedModelGroup(scene, "TOK");
  assert.ok(extracted);
  assert.equal(extracted.name, "TOK");
  assert.equal(extracted.children.length, 1);
  assert.equal(extracted.children[0].geometry, mesh.geometry);
  assert.equal(extracted.children[0].material, mesh.material);
  assert.deepEqual(
    extracted.children[0].getWorldPosition(new Vector3()).toArray(),
    [6, 3, 2]
  );
  const lowerCaseScene = new Group();
  const fernA = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
  fernA.name = "fern_02_a";
  lowerCaseScene.add(fernA);
  const fernB = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
  fernB.name = "fern_02_b";
  lowerCaseScene.add(fernB);
  const fernVariant = extractNamedModelGroup(lowerCaseScene, "fern_02_a");
  assert.ok(fernVariant);
  assert.equal(fernVariant.children.length, 1);
  assert.equal(fernVariant.children[0].name, "fern_02_a");
  assert.equal(fernVariant.children[0].geometry, fernA.geometry);
  assert.equal(extractNamedModelGroup(scene, "MISSING"), null);
  assert.equal(extractNamedModelGroup(scene, "bad-prefix"), null);
});

test("GLTF loading is concurrency-limited for memory-constrained devices", async () => {
  let activeLoads = 0;
  let peakLoads = 0;
  const assetIds = [
    "fern_cluster", "shrub_02", "shrub_03", "shrub_04",
    "nettle_plant", "periwinkle_plant", "tree_stump_01"
  ];
  const result = await loadAncientForestAssetCatalog(assetIds, {
    maxConcurrentLoads: 2,
    loadModel: async () => {
      activeLoads++;
      peakLoads = Math.max(peakLoads, activeLoads);
      await new Promise(resolve => setTimeout(resolve, 5));
      activeLoads--;
      return { scene: new Group() };
    }
  });

  assert.equal(result.loadedAssetIds.length, assetIds.length);
  assert.equal(peakLoads, 2);
  assert.equal(activeLoads, 0);
});

test("GLTF loading accepts a single-worker mode and keeps request ordering stable", async () => {
  const loadOrder = [];
  const assetIds = ["fern_cluster", "shrub_02", "shrub_03"];
  const result = await loadAncientForestAssetCatalog(assetIds, {
    maxConcurrentLoads: 1,
    loadModel: async path => {
      loadOrder.push(path);
      return { scene: new Group() };
    }
  });

  assert.deepEqual(result.loadedAssetIds, [...assetIds].sort());
  assert.deepEqual(loadOrder, assetIds.map(id =>
    "/assets/models/forest/polyhaven/" + ({
      fern_cluster: "fern_02/scene.gltf",
      shrub_02: "shrub_02/scene.gltf",
      shrub_03: "shrub_03/scene.gltf"
    })[id]
  ));
});


test("four-plant source scenes expose separately selectable fern variants without reloading", async () => {
  const sourceScene = new Group();
  for (const suffix of ["a", "b", "c", "d"]) {
    const mesh = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
    mesh.name = "fern_02_" + suffix;
    sourceScene.add(mesh);
  }
  let loadCount = 0;
  const result = await loadAncientForestAssetCatalog(
    ["fern_02_a", "fern_02_b", "fern_02_c", "fern_02_d"],
    { loadModel: async () => { loadCount++; return { scene: sourceScene }; } }
  );
  assert.equal(loadCount, 1);
  assert.deepEqual(result.loadedAssetIds, ["fern_02_a", "fern_02_b", "fern_02_c", "fern_02_d"]);
  for (const id of result.loadedAssetIds) {
    const variant = result.catalog.get(id);
    assert.equal(variant.children.length, 1);
    assert.equal(variant.children[0].name, id);
  }
});
