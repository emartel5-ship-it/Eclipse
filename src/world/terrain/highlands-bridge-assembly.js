import * as THREE from "three";
import { buildHighlandsApproachSurfaceData } from "./highlands-approach-surface.js";
import { buildHighlandsBridgeDeckData } from "./highlands-bridge-deck.js";
import { buildHighlandsBridgeSupportData } from "./highlands-bridge-support.js";
import { buildHighlandsBridgeDeckMesh } from "./highlands-bridge-mesh.js";
import { buildHighlandsBridgeSupportMesh } from "./highlands-bridge-support-mesh.js";
import { buildHighlandsBridgeGuardrailMeshes } from "./highlands-bridge-guardrail-mesh.js";

/**
 * Creates the complete renderable ravine bridge as a compact group.
 * The route and its terrain-aware landings remain authored elsewhere.
 */
export function buildHighlandsBridgeAssembly({
  surfaceData = null,
  woodMaterial = null,
  fastenerMaterial = null,
  supportMaterial = null,
  guardrailMaterials = {},
  castShadow = true,
  receiveShadow = true
} = {}) {
  const surface = surfaceData ?? buildHighlandsApproachSurfaceData();
  if (!surface) throw new Error("Highlands bridge assembly requires valid approach surface data.");

  const deckData = buildHighlandsBridgeDeckData(surface);
  const supportData = buildHighlandsBridgeSupportData(surface);
  if (!deckData || !supportData) {
    throw new Error("Highlands bridge assembly could not build deck or support geometry.");
  }

  const deck = buildHighlandsBridgeDeckMesh(deckData, {
    woodMaterial, fastenerMaterial, castShadow, receiveShadow
  });
  const supports = buildHighlandsBridgeSupportMesh(supportData, {
    material: supportMaterial, castShadow, receiveShadow
  });
  const guardrails = buildHighlandsBridgeGuardrailMeshes(surface, {
    ...guardrailMaterials, castShadow, receiveShadow
  });

  const group = new THREE.Group();
  group.name = "ECLIPSEHighlandsRavineBridge";
  group.add(deck, supports, guardrails);
  group.userData.routeId = surface.routeId ?? null;
  group.userData.plankCount = deckData.plankCount;
  group.userData.supportBeamCount = supports.userData.beamCount;
  group.userData.guardrailRunCount = guardrails.userData.guardrailRunCount;
  group.userData.renderMeshCount = deck.children.length +
    1 + guardrails.children.length;
  return group;
}
