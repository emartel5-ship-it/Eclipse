import * as THREE from "three";

// Main-world heightmaps are deeply frozen design data. Validate those grids
// once, not once per vertex sample: chunk construction can request tens of
// thousands of samples from the same 17 × 17 source. Mutable caller-supplied
// grids deliberately bypass this cache so edits and newly-invalid values are
// still detected immediately.
const validatedHeightmaps = new WeakMap();

function getHeightmapDimensions(heightmap) {
  if (!Array.isArray(heightmap) || heightmap.length < 2) return null;

  const immutable = Object.isFrozen(heightmap);
  if (immutable) {
    const cached = validatedHeightmaps.get(heightmap);
    if (cached) return cached;
  }

  const rows = heightmap.length;
  const columns = Array.isArray(heightmap[0]) ? heightmap[0].length : 0;
  if (columns < 2) return null;

  let deeplyImmutable = immutable;
  for (let rowIndex = 0; rowIndex < rows; rowIndex++) {
    const row = heightmap[rowIndex];
    if (!Array.isArray(row) || row.length !== columns) return null;
    if (!Object.isFrozen(row)) deeplyImmutable = false;
    for (let column = 0; column < columns; column++) {
      if (!Number.isFinite(row[column])) return null;
    }
  }

  const dimensions = Object.freeze({ rows, columns });
  if (deeplyImmutable) validatedHeightmaps.set(heightmap, dimensions);
  return dimensions;
}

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
  const dimensions = getHeightmapDimensions(heightmap);
  if (!dimensions) {
    throw new Error("Terrain heightmap must be rectangular and contain at least two rows and columns of finite numbers.");
  }
  const { rows, columns } = dimensions;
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
 * Shape-preserving cubic interpolation between adjacent height samples.
 *
 * The harmonic-mean tangents follow the monotone PCHIP rule: they preserve
 * authored sample values and avoid the overshoot that ordinary cubic splines
 * can introduce around sharp ridges, saddles, and basin floors.
 */
function monotoneCubic(previous, start, end, next, t, {
  hasPrevious = true,
  hasNext = true
} = {}) {
  const delta = end - start;
  const tangent = (a, b) => {
    if (a === 0 || b === 0 || Math.sign(a) !== Math.sign(b)) return 0;
    return 2 * a * b / (a + b);
  };
  const startTangent = hasPrevious
    ? tangent(start - previous, delta)
    : delta;
  const endTangent = hasNext
    ? tangent(delta, next - end)
    : delta;
  const t2 = t * t;
  const t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;
  return h00 * start + h10 * startTangent +
    h01 * end + h11 * endTangent;
}

function sampleHeightRow(row, x0, tx) {
  const last = row.length - 1;
  return monotoneCubic(
    row[Math.max(0, x0 - 1)],
    row[x0],
    row[x0 + 1],
    row[Math.min(last, x0 + 2)],
    tx,
    { hasPrevious: x0 > 0, hasNext: x0 + 1 < last }
  );
}

/**
 * Returns the terrain height at world-space X/Z using shape-preserving
 * bicubic interpolation. The interpolation passes exactly through every
 * authored height sample while smoothing slope changes between grid cells.
 * It does not invent new peaks or valleys, and returns null outside the grid.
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

  const dimensions = getHeightmapDimensions(heightmap);
  if (!dimensions) return null;
  const { rows, columns } = dimensions;

  const u = x / width + 0.5;
  const v = z / depth + 0.5;
  if (u < 0 || u > 1 || v < 0 || v > 1) return null;

  const gridX = u * (columns - 1);
  const gridZ = v * (rows - 1);
  const x0 = Math.min(columns - 2, Math.floor(gridX));
  const z0 = Math.min(rows - 2, Math.floor(gridZ));
  const tx = gridX - x0;
  const tz = gridZ - z0;

  const rowAt = rowIndex => sampleHeightRow(heightmap[rowIndex], x0, tx);
  const north = rowAt(z0);
  const south = rowAt(z0 + 1);
  const previous = rowAt(Math.max(0, z0 - 1));
  const next = rowAt(Math.min(rows - 1, z0 + 2));

  return monotoneCubic(previous, north, south, next, tz, {
    hasPrevious: z0 > 0,
    hasNext: z0 + 1 < rows - 1
  });
}
