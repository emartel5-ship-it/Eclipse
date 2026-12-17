import * as THREE from "three";
import { buildHighlandsBridgeSupportData } from "./highlands-bridge-support.js";

/** Converts all bridge girders, cross-beams and braces into one batched mesh. */
export function buildHighlandsBridgeSupportMesh(supportData = buildHighlandsBridgeSupportData(), {
  material = null,
  castShadow = true,
  receiveShadow = true
} = {}) {
  if (!supportData || !Array.isArray(supportData.girders) ||
      !Array.isArray(supportData.crossBeams) ||
      !Array.isArray(supportData.diagonalBraces)) {
    throw new Error("Bridge support mesh requires valid support data.");
  }
  const beams = [
    ...supportData.girders,
    ...supportData.crossBeams,
    ...supportData.diagonalBraces
  ];
  if (beams.length === 0) throw new Error("Bridge support mesh requires beam geometry.");

  const positions = [];
  const normals = [];
  const indices = [];
  for (const beam of beams) {
    if (!beam || !Array.isArray(beam.vertices) ||
        !Array.isArray(beam.indices) || !Array.isArray(beam.normals) ||
        beam.vertices.length < 24 || beam.vertices.length % 3 !== 0 ||
        beam.normals.length !== beam.vertices.length ||
        !beam.vertices.every(Number.isFinite) ||
        !beam.normals.every(Number.isFinite) ||
        !beam.indices.every(index => Number.isInteger(index) &&
          index >= 0 && index < beam.vertices.length / 3)) {
      throw new Error("Bridge support contains invalid beam geometry.");
    }
    const offset = positions.length / 3;
    positions.push(...beam.vertices);
    normals.push(...beam.normals);
    for (const index of beam.indices) indices.push(offset + index);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(
    geometry,
    material ?? new THREE.MeshStandardMaterial({
      color: 0x454b4d,
      metalness: 0.68,
      roughness: 0.62
    })
  );
  mesh.name = "HighlandsBridgeStructuralSupports";
  mesh.castShadow = Boolean(castShadow);
  mesh.receiveShadow = Boolean(receiveShadow);
  mesh.userData.beamCount = beams.length;
  mesh.userData.routeId = supportData.routeId ?? null;
  mesh.userData.bridgeSectionCount = supportData.bridgeSectionCount ?? null;
  return mesh;
}
