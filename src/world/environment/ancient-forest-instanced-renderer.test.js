import test from "node:test";
import assert from "node:assert/strict";
import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from "three";
import { createAncientForestInstancedGroup } from "./ancient-forest-instanced-renderer.js";

function makeTreeTemplate() {
  const root = new Group();
  const trunk = new Mesh(new BoxGeometry(1, 4, 1), new MeshStandardMaterial());
  trunk.name = "trunk";
  trunk.position.y = 2;
  root.add(trunk);
  return root;
}

test("renderer batches repeated model slots into instanced meshes", () => {
  const template = makeTreeTemplate();
  const result = createAncientForestInstancedGroup({
    instances: [
      { assetId: "oak", x: 10, y: 6.5, z: 20, rotationY: 0.5, scale: 1 },
      { assetId: "oak", x: 30, z: 40, rotationY: 1, scale: 0.9 }
    ]
  }, { oak: template });

  assert.equal(result.renderedInstanceCount, 2);
  assert.equal(result.meshCount, 1);
  assert.equal(result.group.children.length, 1);
  assert.equal(result.group.children[0].isInstancedMesh, true);
  assert.equal(result.group.children[0].count, 2);
  assert.equal(result.group.children[0].instanceMatrix.array[13], 8.5);
  assert.deepEqual(result.missingAssetIds, []);
});

test("renderer preserves model child offsets and reports missing model files", () => {
  const result = createAncientForestInstancedGroup({
    instances: [
      { assetId: "oak", x: 5, z: 7, rotationY: 0, scale: 2 },
      { assetId: "fern", x: 8, z: 9, rotationY: 0, scale: 1 }
    ]
  }, { oak: makeTreeTemplate() });

  assert.equal(result.renderedInstanceCount, 1);
  assert.equal(result.meshCount, 1);
  assert.deepEqual(result.missingAssetIds, ["fern"]);
  const matrix = result.group.children[0].instanceMatrix;
  assert.ok(matrix.array.every(Number.isFinite));
});

test("renderer rejects malformed plans and invalid transforms", () => {
  assert.throws(() => createAncientForestInstancedGroup(null, {}), /instance plan/);
  assert.throws(() => createAncientForestInstancedGroup({
    instances: [{ assetId: "oak", x: NaN, z: 0, rotationY: 0, scale: 1 }]
  }, { oak: makeTreeTemplate() }), /invalid instance/);
});

test("renderer leaves scene insertion and shared asset ownership to the caller", () => {
  const template = makeTreeTemplate();
  const geometry = template.children[0].geometry;
  const material = template.children[0].material;
  const result = createAncientForestInstancedGroup({
    instances: [{ assetId: "oak", x: 0, z: 0, rotationY: 0, scale: 1 }]
  }, { oak: template });

  assert.equal(result.group.parent, null);
  assert.equal(result.group.children[0].geometry, geometry);
  assert.equal(result.group.children[0].material, material);
});

test("renderer does not instance meshes hidden by an invisible parent", () => {
  const template = new Group();
  const hiddenBranch = new Group();
  hiddenBranch.visible = false;
  hiddenBranch.add(new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial()));
  template.add(hiddenBranch);
  template.add(new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial()));

  const result = createAncientForestInstancedGroup({
    instances: [{ assetId: "oak", x: 0, z: 0, rotationY: 0, scale: 1 }]
  }, { oak: template });

  assert.equal(result.meshCount, 1);
  assert.equal(result.group.children.length, 1);
  assert.equal(result.renderedInstanceCount, 1);
});
