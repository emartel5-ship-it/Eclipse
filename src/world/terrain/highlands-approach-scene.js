import * as THREE from "three";
import { buildHighlandsApproachSurfaceData } from "./highlands-approach-surface.js";
import { PROTOTYPE_WORLD_ORIGIN } from "./prototype-world-transform.js";

// Match the source texture contracts: mossy soil tiles at 3.2 m and
// forest rock at 3.0 m. Both UV axes are expressed in real world metres.
export const HIGHLANDS_APPROACH_TEXTURE_TILE_METERS = Object.freeze({
  "forest-trail": 3.2,
  "highland-trail": 3.0
});

function buildStripGeometry(strip, columns, textureTileMeters) {
  const geometry = new THREE.BufferGeometry();
  const positions = strip.vertices;
  const uvs = [];
  let distanceAlong = 0;
  const rows = positions.length / (columns * 3);
  for (let row = 0; row < rows; row++) {
    const rowStart = row * columns * 3;
    if (row > 0) {
      const previous = rowStart - columns * 3;
      distanceAlong += Math.hypot(
        positions[rowStart] - positions[previous],
        positions[rowStart + 2] - positions[previous + 2]
      );
    }
    const firstX = positions[rowStart];
    const firstZ = positions[rowStart + 2];
    for (let column = 0; column < columns; column++) {
      const offset = rowStart + column * 3;
      const across = Math.hypot(
        positions[offset] - firstX,
        positions[offset + 2] - firstZ
      );
      uvs.push(distanceAlong / textureTileMeters, across / textureTileMeters);
    }
  }
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(strip.normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(strip.indices);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * Converts the authored Mossfall-to-Broken-Pass trail into live Three.js
 * meshes. The surrounding ground remains the continuous streamed terrain;
 * separate verge ribbons are deliberately not rendered as detached strips.
 */
export function buildHighlandsApproachSceneObject({
  forestTrailMaterial = null,
  highlandTrailMaterial = null,
  castShadow = true,
  receiveShadow = true
} = {}) {
  const data = buildHighlandsApproachSurfaceData();
  if (!data) throw new Error("Highlands approach scene requires valid authored route data.");

  const group = new THREE.Group();
  group.name = "ECLIPSEHighlandsApproachRoute";
  const fallbackForest = new THREE.MeshStandardMaterial({
    color: 0x77785c, roughness: 0.96, side: THREE.DoubleSide
  });
  const fallbackHighland = new THREE.MeshStandardMaterial({
    color: 0x777b78, roughness: 0.98, side: THREE.DoubleSide
  });
  const trailMaterials = {
    "forest-trail": forestTrailMaterial ?? fallbackForest,
    "highland-trail": highlandTrailMaterial ?? fallbackHighland
  };
  for (const strip of data.strips) {
    if (strip.surface === "bridge") continue;
    const mesh = new THREE.Mesh(
      buildStripGeometry(strip, 2, HIGHLANDS_APPROACH_TEXTURE_TILE_METERS[strip.surface]),
      trailMaterials[strip.surface]
    );
    mesh.name = `ECLIPSE ${strip.surface} route ${strip.startPointId} to ${strip.endPointId}`;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    mesh.userData.surface = strip.surface;
    mesh.userData.kind = "trail";
    mesh.userData.startPointId = strip.startPointId;
    mesh.userData.endPointId = strip.endPointId;
    group.add(mesh);
  }

  group.position.set(
    -PROTOTYPE_WORLD_ORIGIN.worldX,
    -PROTOTYPE_WORLD_ORIGIN.worldY,
    -PROTOTYPE_WORLD_ORIGIN.worldZ
  );
  group.updateMatrixWorld(true);
  group.userData.routeId = data.routeId;
  group.userData.routeSectionCount = data.sections.length;
  group.userData.trailMeshCount = data.strips.filter(strip => strip.surface !== "bridge").length;
  group.userData.vergeMeshCount = 0;
  group.userData.sceneIntegrated = true;
  return group;
}


/**
 * Returns the rendered trail's scene-space height for player ground contact.
 * Only the narrow walkable trail ribbons participate; natural verges remain
 * visual terrain transitions rather than extra walkable platforms.
 */
export function createHighlandsApproachSurfaceSampler(route) {
  if (!route?.isGroup) {
    throw new Error("Approach surface sampler requires the live route group.");
  }
  route.updateMatrixWorld(true);
  const trailMeshes = [];
  route.traverse(object => {
    if (object.isMesh && object.userData.kind === "trail") {
      object.geometry.computeBoundingBox();
      trailMeshes.push(object);
    }
  });
  if (trailMeshes.length === 0) {
    throw new Error("Approach surface sampler requires rendered trail meshes.");
  }
  const bounds = new THREE.Box3();
  for (const mesh of trailMeshes) bounds.union(new THREE.Box3().setFromObject(mesh));
  const raycaster = new THREE.Raycaster();
  const origin = new THREE.Vector3();
  const down = new THREE.Vector3(0, -1, 0);
  const hits = [];
  return (x, z) => {
    if (!Number.isFinite(x) || !Number.isFinite(z) ||
        x < bounds.min.x || x > bounds.max.x ||
        z < bounds.min.z || z > bounds.max.z) return null;
    origin.set(x, bounds.max.y + 0.5, z);
    raycaster.set(origin, down);
    raycaster.far = Math.max(0.5, bounds.max.y - bounds.min.y + 1);
    hits.length = 0;
    raycaster.intersectObjects(trailMeshes, false, hits);
    const hit = hits[0];
    return hit && Number.isFinite(hit.point.y) ? hit.point.y : null;
  };
}
