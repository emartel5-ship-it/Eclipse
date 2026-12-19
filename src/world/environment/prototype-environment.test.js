import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createPrototypeEnvironment } from "./prototype-environment.js";

test("normal world setup does not add placeholder tree and rock props", () => {
  const scene = new THREE.Group();
  const colliders = createPrototypeEnvironment(scene);
  assert.equal(scene.children.length, 0);
  assert.equal(colliders.length, 0);
});

test("traversal test mode retains the temporary tree and rock fixtures", () => {
  const scene = new THREE.Group();
  const colliders = createPrototypeEnvironment(scene, { includeTraversalTestProps: true });
  assert.equal(scene.children.length, 54);
  assert.equal(colliders.filter(collider => collider.type === "tree").length, 34);
  assert.equal(colliders.filter(collider => collider.type === "rock").length, 20);
  assert.equal(colliders.some(collider => collider.type === "climbable"), true);
});
