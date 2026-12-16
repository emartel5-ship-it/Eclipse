import * as THREE from "three";

export function buildRockFootprint(mesh) {
  const position = mesh.geometry.attributes.position;
  const points = [];
  const vertex = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    vertex.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    points.push({ x: vertex.x, z: vertex.z });
  }
  points.sort((a, b) => a.x - b.x || a.z - b.z);
  const cross = (o, a, b) => (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);
  const lower = [];
  for (const p of points) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper = [];
  for (let i = points.length - 1; i >= 0; i--) {
    const p = points[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

export function rockFootprintDistance(obstacle, x, z) {
  const polygon = obstacle.footprint;
  let inside = false;
  let minDistance = Infinity;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[j];
    const b = polygon[i];
    const edgeX = b.x - a.x;
    const edgeZ = b.z - a.z;
    const lengthSq = edgeX * edgeX + edgeZ * edgeZ;
    const t = lengthSq > 0
      ? THREE.MathUtils.clamp(((x - a.x) * edgeX + (z - a.z) * edgeZ) / lengthSq, 0, 1)
      : 0;
    const nearX = a.x + edgeX * t;
    const nearZ = a.z + edgeZ * t;
    minDistance = Math.min(minDistance, Math.hypot(x - nearX, z - nearZ));
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside ? -minDistance : minDistance;
}
