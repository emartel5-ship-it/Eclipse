import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { buildHighlandsBridgeGuardrailMeshes } from "./highlands-bridge-guardrail-mesh.js";
import { buildHighlandsApproachSurfaceData } from "./highlands-approach-surface.js";

test("bridge guardrails are batched by infill, posts and top rails", () => {
  const surface = buildHighlandsApproachSurfaceData();
  const group = buildHighlandsBridgeGuardrailMeshes(surface);
  assert.ok(group instanceof THREE.Group);
  assert.equal(group.name, "HighlandsBridgeGuardrails");
  assert.equal(group.userData.guardrailRunCount, surface.guardrails.length);
  assert.equal(group.userData.batchedMeshCount, 3);
  assert.equal(group.children.length, 3);
  for (const mesh of group.children) {
    assert.ok(mesh instanceof THREE.Mesh);
    assert.ok(mesh.geometry.getAttribute("position").count > 0);
    assert.equal(mesh.geometry.getAttribute("normal").count,
      mesh.geometry.getAttribute("position").count);
    assert.ok(mesh.geometry.index.count > 0);
    assert.ok(mesh.castShadow && mesh.receiveShadow);
  }
});

test("guardrail renderer rejects missing or empty guardrails", () => {
  assert.throws(() => buildHighlandsBridgeGuardrailMeshes(null), /requires approach surface/);
  assert.throws(() => buildHighlandsBridgeGuardrailMeshes({ guardrails: [] }), /at least one/);
});

test("guardrail renderer supports custom materials and shadow settings", () => {
  const materials = [0, 1, 2].map(() => new THREE.MeshStandardMaterial());
  const group = buildHighlandsBridgeGuardrailMeshes(buildHighlandsApproachSurfaceData(), {
    infillMaterial: materials[0],
    postMaterial: materials[1],
    railMaterial: materials[2],
    castShadow: false,
    receiveShadow: false
  });
  assert.deepEqual(group.children.map(mesh => mesh.material), materials);
  assert.ok(group.children.every(mesh => !mesh.castShadow && !mesh.receiveShadow));
});
