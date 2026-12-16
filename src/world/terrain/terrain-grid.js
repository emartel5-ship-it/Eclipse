import * as THREE from "three";

/**
 * Builds a fixed terrain mesh from hand-authored height samples.
 *
 * The height data is supplied by the world designer; this module does not
 * generate random terrain or choose landscape features.
 *
 * heightmap is a rectangular array of rows, each containing numeric heights.
 * Rows run from the north edge (negative Z) to the south edge (positive Z).
 */
export function buildTerrainGrid(heightmap, {
  width,
  depth,
  material = new THREE.MeshStandardMaterial({
    color: 0x627653,
    roughness: 1,
    metalness: 0
  })
} = {}) {
  if (!Array.isArray(heightmap) || heightmap.length < 2) {
    throw new Error("Terrain heightmap must contain at least two rows.");
  }

  const rows = heightmap.length;
  const columns = heightmap[0]?.length ?? 0;
  if (columns < 2 || heightmap.some(row =>
    !Array.isArray(row) || row.length !== columns ||
    row.some(height => !Number.isFinite(height))
  )) {
    throw new Error("Terrain heightmap must be rectangular and contain only finite numbers.");
  }
  if (!(Number.isFinite(width) && width > 0 &&
        Number.isFinite(depth) && depth > 0)) {
    throw new Error("Terrain width and depth must be positive numbers.");
  }

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let row = 0; row < rows; row++) {
    const v = row / (rows - 1);
    const z = (v - 0.5) * depth;
    for (let column = 0; column < columns; column++) {
      const u = column / (columns - 1);
      const x = (u - 0.5) * width;
      positions.push(x, heightmap[row][column], z);
      uvs.push(u, 1 - v);
    }
  }

  for (let row = 0; row < rows - 1; row++) {
    for (let column = 0; column < columns - 1; column++) {
      const a = row * columns + column;
      const b = a + 1;
      const c = a + columns;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.userData.terrainHeightmap = heightmap;
  mesh.userData.terrainWidth = width;
  mesh.userData.terrainDepth = depth;
  return mesh;
}

/**
 * Returns the terrain height at world-space X/Z using bilinear interpolation.
 * Returns null for invalid data or when the position is outside the rectangle.
 */
export function sampleTerrainHeight(heightmap, x, z, {
  width,
  depth
} = {}) {
  if (!Array.isArray(heightmap) || heightmap.length < 2 ||
      !Number.isFinite(x) || !Number.isFinite(z) ||
      !(Number.isFinite(width) && width > 0 &&
        Number.isFinite(depth) && depth > 0)) {
    return null;
  }

  const rows = heightmap.length;
  const columns = heightmap[0]?.length ?? 0;
  if (columns < 2 || heightmap.some(row =>
    !Array.isArray(row) || row.length !== columns ||
    row.some(height => !Number.isFinite(height))
  )) return null;

  const u = x / width + 0.5;
  const v = z / depth + 0.5;
  if (u < 0 || u > 1 || v < 0 || v > 1) return null;

  const gridX = u * (columns - 1);
  const gridZ = v * (rows - 1);
  const x0 = Math.min(columns - 2, Math.floor(gridX));
  const z0 = Math.min(rows - 2, Math.floor(gridZ));
  const tx = gridX - x0;
  const tz = gridZ - z0;

  const northWest = heightmap[z0][x0];
  const northEast = heightmap[z0][x0 + 1];
  const southWest = heightmap[z0 + 1][x0];
  const southEast = heightmap[z0 + 1][x0 + 1];

  const north = THREE.MathUtils.lerp(northWest, northEast, tx);
  const south = THREE.MathUtils.lerp(southWest, southEast, tx);
  return THREE.MathUtils.lerp(north, south, tz);
}
