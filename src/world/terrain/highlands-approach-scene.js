import * as THREE from "three";
import { buildHighlandsApproachSurfaceData } from "./highlands-approach-surface.js";
import { PROTOTYPE_WORLD_ORIGIN } from "./prototype-world-transform.js";

function buildStripGeometry(strip, columns) {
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
      uvs.push(distanceAlong / 4, across / 3.5);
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
 * Converts the authored Mossfall-to-Broken-Pass route and terrain-conforming
 * verges into live Three.js meshes. The bridge deck itself remains the
 * individually modeled timber assembly and is deliberately not overdrawn.
 */
export function buildHighlandsApproachSceneObject({
  forestTrailMaterial = null,
  highlandTrailMaterial = null,
  forestShoulderMaterial = null,
  highlandShoulderMaterial = null,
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
  const fallbackForestShoulder = new THREE.MeshStandardMaterial({
    color: 0x68704f, roughness: 1, side: THREE.DoubleSide
  });
  const fallbackHighlandShoulder = new THREE.MeshStandardMaterial({
    color: 0x696d6b, roughness: 1, side: THREE.DoubleSide
  });
  const trailMaterials = {
    "forest-trail": forestTrailMaterial ?? fallbackForest,
    "highland-trail": highlandTrailMaterial ?? fallbackHighland
  };
  const shoulderMaterials = {
    "forest-trail": forestShoulderMaterial ?? fallbackForestShoulder,
    "highland-trail": highlandShoulderMaterial ?? fallbackHighlandShoulder
  };

  for (const strip of data.strips) {
    if (strip.surface === "bridge") continue;
    const mesh = new THREE.Mesh(
      buildStripGeometry(strip, 2),
      trailMaterials[strip.surface]
    );
    mesh.name = `ECLIPSE ${strip.surface} route ${strip.startPointId} to ${strip.endPointId}`;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    mesh.userData.surface = strip.surface;
    mesh.userData.startPointId = strip.startPointId;
    mesh.userData.endPointId = strip.endPointId;
    group.add(mesh);
  }

  for (const strip of data.shoulderStrips) {
    const mesh = new THREE.Mesh(
      buildStripGeometry(strip, strip.columns),
      shoulderMaterials[strip.surface]
    );
    mesh.name = `ECLIPSE ${strip.surface} natural verge ${strip.side}`;
    mesh.castShadow = false;
    mesh.receiveShadow = receiveShadow;
    mesh.userData.surface = strip.surface;
    mesh.userData.side = strip.side;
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
  group.userData.vergeMeshCount = data.shoulderStrips.length;
  group.userData.sceneIntegrated = true;
  return group;
}
