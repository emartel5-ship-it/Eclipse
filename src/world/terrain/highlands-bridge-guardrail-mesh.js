import * as THREE from "three";
import { buildHighlandsApproachSurfaceData } from "./highlands-approach-surface.js";

function mergeParts(parts, label) {
  const positions = [];
  const normals = [];
  const indices = [];
  for (const part of parts) {
    if (!part || !Array.isArray(part.vertices) ||
        !Array.isArray(part.indices) || !Array.isArray(part.normals) ||
        part.vertices.length < 9 || part.vertices.length % 3 !== 0 ||
        part.normals.length !== part.vertices.length ||
        !part.vertices.every(Number.isFinite) ||
        !part.normals.every(Number.isFinite) ||
        !part.indices.every(index => Number.isInteger(index) &&
          index >= 0 && index < part.vertices.length / 3)) {
      throw new Error(`Guardrail ${label} geometry is invalid.`);
    }
    const offset = positions.length / 3;
    positions.push(...part.vertices);
    normals.push(...part.normals);
    for (const index of part.indices) indices.push(offset + index);
  }
  if (positions.length === 0) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

/** Batches guardrail infill, upright posts and continuous top rails by material. */
export function buildHighlandsBridgeGuardrailMeshes(
  surfaceData = buildHighlandsApproachSurfaceData(),
  {
    infillMaterial = null,
    postMaterial = null,
    railMaterial = null,
    castShadow = true,
    receiveShadow = true
  } = {}
) {
  if (!surfaceData || !Array.isArray(surfaceData.guardrails)) {
    throw new Error("Guardrail renderer requires approach surface guardrail data.");
  }
  if (surfaceData.guardrails.length === 0) {
    throw new Error("Guardrail renderer requires at least one bridge guardrail.");
  }
  const infillGeometry = mergeParts(surfaceData.guardrails, "infill");
  const postGeometry = mergeParts(
    surfaceData.guardrails.map(rail => rail.postMesh), "post"
  );
  const topRailGeometry = mergeParts(
    surfaceData.guardrails.map(rail => rail.topRailMesh), "top rail"
  );

  const group = new THREE.Group();
  const entries = [
    ["HighlandsBridgeGuardrailInfill", infillGeometry,
      infillMaterial ?? new THREE.MeshStandardMaterial({
        color: 0x343b3d, metalness: 0.62, roughness: 0.68, side: THREE.DoubleSide
      })],
    ["HighlandsBridgeGuardrailPosts", postGeometry,
      postMaterial ?? new THREE.MeshStandardMaterial({
        color: 0x4c5558, metalness: 0.72, roughness: 0.56
      })],
    ["HighlandsBridgeGuardrailTopRails", topRailGeometry,
      railMaterial ?? new THREE.MeshStandardMaterial({
        color: 0x596267, metalness: 0.78, roughness: 0.46
      })]
  ];
  for (const [name, geometry, material] of entries) {
    if (!geometry) continue;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = Boolean(castShadow);
    mesh.receiveShadow = Boolean(receiveShadow);
    group.add(mesh);
  }
  group.name = "HighlandsBridgeGuardrails";
  group.userData.guardrailRunCount = surfaceData.guardrails.length;
  group.userData.batchedMeshCount = group.children.length;
  return group;
}
