import { Group, InstancedMesh, Object3D, ConeGeometry, IcosahedronGeometry, MeshStandardMaterial } from "three";

function hash(x, z, salt = 0) {
  const value = Math.sin(x * 127.1 + z * 311.7 + salt * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

/**
 * Recycled 40m ground-detail carpet. Instances are regenerated only when the
 * player crosses a 4m cell; all placement remains deterministic in world space.
 */
export function createCloseRangeGroundDetail(scene, {
  sampleSurface,
  worldToScene,
  worldHeightToSceneHeight,
  radius = 40,
  spacing = 2.5,
  maxGrass = 720,
  maxPebbles = 260
} = {}) {
  if (!scene?.isObject3D || typeof sampleSurface !== "function" ||
      typeof worldToScene !== "function" || typeof worldHeightToSceneHeight !== "function" ||
      ![radius, spacing].every(Number.isFinite) || radius < 12 || spacing < 1 ||
      !Number.isInteger(maxGrass) || maxGrass < 1 ||
      !Number.isInteger(maxPebbles) || maxPebbles < 0) {
    throw new Error("Close-range ground detail requires valid scene, terrain and budget inputs.");
  }

  const group = new Group();
  group.name = "ECLIPSE recycled close-range grass and pebble carpet";
  const grassGeometry = new ConeGeometry(0.075, 0.62, 3, 1);
  grassGeometry.translate(0, 0.31, 0);
  const grassMaterial = new MeshStandardMaterial({
    color: 0x78945b, roughness: 0.96, metalness: 0
  });
  grassMaterial.onBeforeCompile = shader => {
    shader.uniforms.uEclipseGrassWindTime = { value: 0 };
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      "#include <common>\\nuniform float uEclipseGrassWindTime;"
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\\n" +
      "float eclipseBladeHeight = max(position.y, 0.0);\\n" +
      "float eclipseWindWave = sin(uEclipseGrassWindTime * 1.7 + position.x * 8.0 + position.z * 5.0);\\n" +
      "transformed.x += eclipseWindWave * 0.075 * eclipseBladeHeight;\\n" +
      "transformed.z += cos(uEclipseGrassWindTime * 1.25 + position.x * 4.0) * 0.035 * eclipseBladeHeight;"
    );
    grassMaterial.userData.eclipseGrassShader = shader;
  };
  grassMaterial.customProgramCacheKey = () => "eclipse-close-grass-wind-v1";
  const grass = new InstancedMesh(grassGeometry, grassMaterial, maxGrass);
  grass.name = "ECLIPSE close-range grass blades";
  grass.castShadow = false;
  grass.receiveShadow = false;
  const pebbleGeometry = new IcosahedronGeometry(0.19, 0);
  const pebbleMaterial = new MeshStandardMaterial({
    color: 0x777b75, roughness: 0.98, metalness: 0
  });
  const pebbles = new InstancedMesh(pebbleGeometry, pebbleMaterial, Math.max(1, maxPebbles));
  pebbles.name = "ECLIPSE close-range pebbles";
  pebbles.castShadow = false;
  pebbles.receiveShadow = false;
  group.add(grass, pebbles);
  scene.add(group);

  const transform = new Object3D();
  let lastCell = "";
  let activeGrass = 0;
  let activePebbles = 0;
  let disposed = false;

  function update(worldX, worldZ, timeSeconds = 0) {\n    if (grassMaterial.userData.eclipseGrassShader && Number.isFinite(timeSeconds)) {\n      grassMaterial.userData.eclipseGrassShader.uniforms.uEclipseGrassWindTime.value = timeSeconds;\n    }
    if (disposed || !Number.isFinite(worldX) || !Number.isFinite(worldZ)) return getStats();
    const cellX = Math.floor(worldX / 4);
    const cellZ = Math.floor(worldZ / 4);
    const cell = cellX + ":" + cellZ;
    if (cell === lastCell) return getStats();
    lastCell = cell;
    activeGrass = 0;
    activePebbles = 0;
    const minX = worldX - radius;
    const maxX = worldX + radius;
    const minZ = worldZ - radius;
    const maxZ = worldZ + radius;
    const columns = Math.ceil((maxX - minX) / spacing);
    const rows = Math.ceil((maxZ - minZ) / spacing);

    for (let row = 0; row < rows && (activeGrass < maxGrass || activePebbles < maxPebbles); row++) {
      for (let column = 0; column < columns && (activeGrass < maxGrass || activePebbles < maxPebbles); column++) {
        const gx = Math.floor(minX / spacing) + column;
        const gz = Math.floor(minZ / spacing) + row;
        const x = (gx + hash(gx, gz, 1)) * spacing;
        const z = (gz + hash(gx, gz, 2)) * spacing;
        const dx = x - worldX;
        const dz = z - worldZ;
        if (dx * dx + dz * dz > radius * radius) continue;
        const sample = sampleSurface(x, z);
        if (!sample || sample.surfaceType !== "terrain") continue;
        const height = sample.surfaceHeight;
        if (!Number.isFinite(height) || height > 590) continue;
        const scenePoint = worldToScene(x, z);
        if (!scenePoint || !Number.isFinite(scenePoint.x) || !Number.isFinite(scenePoint.z)) continue;

        const chance = hash(gx, gz, 3);
        if (chance > 0.31 && activeGrass < maxGrass && height < 560) {
          const scale = 0.55 + hash(gx, gz, 4) * 0.8;
          transform.position.set(scenePoint.x, worldHeightToSceneHeight(height), scenePoint.z);
          transform.rotation.set(0, hash(gx, gz, 5) * Math.PI * 2, (hash(gx, gz, 6) - 0.5) * 0.18);
          transform.scale.set(scale, scale, scale);
          transform.updateMatrix();
          grass.setMatrixAt(activeGrass++, transform.matrix);
        } else if (chance <= 0.31 && activePebbles < maxPebbles) {
          const scale = 0.45 + hash(gx, gz, 7) * 0.9;
          transform.position.set(scenePoint.x, worldHeightToSceneHeight(height) + 0.025, scenePoint.z);
          transform.rotation.set(hash(gx, gz, 8), hash(gx, gz, 9) * Math.PI * 2, hash(gx, gz, 10));
          transform.scale.set(scale, scale * 0.62, scale * 0.8);
          transform.updateMatrix();
          pebbles.setMatrixAt(activePebbles++, transform.matrix);
        }
      }
    }
    grass.count = activeGrass;
    pebbles.count = activePebbles;
    grass.instanceMatrix.needsUpdate = true;
    pebbles.instanceMatrix.needsUpdate = true;
    grass.computeBoundingSphere();
    pebbles.computeBoundingSphere();
    return getStats();
  }

  function getStats() {
    return Object.freeze({
      radius,
      activeGrass,
      activePebbles,
      grassBudget: maxGrass,
      pebbleBudget: maxPebbles,
      totalInstances: activeGrass + activePebbles,
      recycledCell: lastCell
    });
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    scene.remove(group);
    grassGeometry.dispose();
    grassMaterial.dispose();
    pebbleGeometry.dispose();
    pebbleMaterial.dispose();
    activeGrass = 0;
    activePebbles = 0;
  }

  return Object.freeze({ update, getStats, dispose });
}
