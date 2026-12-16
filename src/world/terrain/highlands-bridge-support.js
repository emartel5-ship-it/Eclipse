import { buildHighlandsApproachSurfaceData } from "./highlands-approach-surface.js";

/**
 * Mesh-ready structural girders beneath the Mossfall ravine bridge.
 * Geometry is renderer-independent and does not alter the live game scene.
 */
export const HIGHLANDS_BRIDGE_SUPPORT = Object.freeze({
  girderOffset: 0.9,
  girderWidth: 0.3,
  girderDepth: 0.42,
  deckClearance: 0.12,
  crossBeamWidth: 0.22,
  crossBeamDepth: 0.22,
  crossBeamSpacing: 5
});

function buildNormals(vertices, indices) {
  const normals = new Array(vertices.length).fill(0);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3;
    const b = indices[i + 1] * 3;
    const c = indices[i + 2] * 3;
    const ab = [vertices[b] - vertices[a], vertices[b + 1] - vertices[a + 1], vertices[b + 2] - vertices[a + 2]];
    const ac = [vertices[c] - vertices[a], vertices[c + 1] - vertices[a + 1], vertices[c + 2] - vertices[a + 2]];
    const n = [
      ab[1] * ac[2] - ab[2] * ac[1],
      ab[2] * ac[0] - ab[0] * ac[2],
      ab[0] * ac[1] - ab[1] * ac[0]
    ];
    for (const index of [a, b, c]) {
      normals[index] += n[0];
      normals[index + 1] += n[1];
      normals[index + 2] += n[2];
    }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const length = Math.hypot(normals[i], normals[i + 1], normals[i + 2]);
    if (length > 1e-12) {
      normals[i] /= length;
      normals[i + 1] /= length;
      normals[i + 2] /= length;
    } else {
      normals[i + 1] = 1;
    }
  }
  return Object.freeze(normals);
}

function makeBeam(points, width, depth) {
  if (!Array.isArray(points) || points.length < 2) return null;
  const vertices = [];
  const indices = [];
  for (let i = 0; i < points.length; i++) {
    const previous = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];
    const dx = next.x - previous.x;
    const dz = next.z - previous.z;
    const length = Math.hypot(dx, dz);
    if (!(length > 1e-9)) return null;
    const lateralX = -dz / length;
    const lateralZ = dx / length;
    const point = points[i];
    const halfWidth = width / 2;
    const halfDepth = depth / 2;
    vertices.push(
      point.x + lateralX * halfWidth, point.y - halfDepth, point.z + lateralZ * halfWidth,
      point.x - lateralX * halfWidth, point.y - halfDepth, point.z - lateralZ * halfWidth,
      point.x - lateralX * halfWidth, point.y + halfDepth, point.z - lateralZ * halfWidth,
      point.x + lateralX * halfWidth, point.y + halfDepth, point.z + lateralZ * halfWidth
    );
  }
  for (let i = 0; i < points.length - 1; i++) {
    const a = i * 4;
    const b = a + 4;
    for (let side = 0; side < 4; side++) {
      const next = (side + 1) % 4;
      const p = a + side;
      const q = a + next;
      const r = b + side;
      const s = b + next;
      indices.push(p, q, r, q, s, r);
    }
  }
  return Object.freeze({
    vertices: Object.freeze(vertices),
    indices: Object.freeze(indices),
    normals: buildNormals(vertices, indices),
    vertexCount: vertices.length / 3,
    triangleCount: indices.length / 3,
    width,
    depth
  });
}


function makeSegmentBeam(start, end, width, depth) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const dz = end.z - start.z;
  const length = Math.hypot(dx, dy, dz);
  if (!(length > 1e-9)) return null;
  const axis = { x: dx / length, y: dy / length, z: dz / length };
  const reference = Math.abs(axis.y) < 0.9
    ? { x: 0, y: 1, z: 0 }
    : { x: 1, y: 0, z: 0 };
  const sideA = {
    x: axis.y * reference.z - axis.z * reference.y,
    y: axis.z * reference.x - axis.x * reference.z,
    z: axis.x * reference.y - axis.y * reference.x
  };
  const sideLength = Math.hypot(sideA.x, sideA.y, sideA.z);
  sideA.x /= sideLength;
  sideA.y /= sideLength;
  sideA.z /= sideLength;
  const sideB = {
    x: axis.y * sideA.z - axis.z * sideA.y,
    y: axis.z * sideA.x - axis.x * sideA.z,
    z: axis.x * sideA.y - axis.y * sideA.x
  };
  const vertices = [];
  for (const point of [start, end]) {
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        vertices.push(
          point.x + sideA.x * width * 0.5 * a + sideB.x * depth * 0.5 * b,
          point.y + sideA.y * width * 0.5 * a + sideB.y * depth * 0.5 * b,
          point.z + sideA.z * width * 0.5 * a + sideB.z * depth * 0.5 * b
        );
      }
    }
  }
  const indices = [];
  for (let side = 0; side < 4; side++) {
    const next = (side + 1) % 4;
    indices.push(side, next, side + 4, next, next + 4, side + 4);
  }
  return Object.freeze({
    vertices: Object.freeze(vertices),
    indices: Object.freeze(indices),
    normals: buildNormals(vertices, indices),
    vertexCount: 8,
    triangleCount: 8,
    length,
    width,
    depth
  });
}
\n/** Builds two lengthwise girders and regularly spaced cross-beams. */
export function buildHighlandsBridgeSupportData(surfaceData = buildHighlandsApproachSurfaceData()) {
  if (!surfaceData || !Array.isArray(surfaceData.sections)) return null;
  const bridgeSections = surfaceData.sections.filter(section => section.surface === "bridge");
  if (bridgeSections.length < 2) return null;

  const config = HIGHLANDS_BRIDGE_SUPPORT;
  const tangentAt = index => {
    const previous = bridgeSections[Math.max(0, index - 1)].center;
    const next = bridgeSections[Math.min(bridgeSections.length - 1, index + 1)].center;
    const dx = next.x - previous.x;
    const dz = next.z - previous.z;
    const length = Math.hypot(dx, dz);
    return length > 1e-9 ? { x: dx / length, z: dz / length } : null;
  };

  const girderRuns = [-1, 1].map(side => {
    const points = bridgeSections.map((section, index) => {
      const tangent = tangentAt(index);
      if (!tangent) return null;
      const lateralX = -tangent.z;
      const lateralZ = tangent.x;
      return Object.freeze({
        x: section.center.x + lateralX * config.girderOffset * side,
        y: section.center.y - config.deckClearance - config.girderDepth / 2,
        z: section.center.z + lateralZ * config.girderOffset * side
      });
    });
    if (points.some(point => !point)) return null;
    return makeBeam(points, config.girderWidth, config.girderDepth);
  });
  if (girderRuns.some(run => !run)) return null;

  const crossBeamPoints = [];
  let distanceSinceLast = config.crossBeamSpacing;
  for (let i = 0; i < bridgeSections.length; i++) {
    if (i > 0) {
      const a = bridgeSections[i - 1].center;
      const b = bridgeSections[i].center;
      distanceSinceLast += Math.hypot(b.x - a.x, b.z - a.z);
    }
    if (distanceSinceLast + 1e-9 < config.crossBeamSpacing) continue;
    const tangent = tangentAt(i);
    if (!tangent) return null;
    const lateralX = -tangent.z;
    const lateralZ = tangent.x;
    const center = bridgeSections[i].center;
    const y = center.y - config.deckClearance - config.girderDepth + config.crossBeamDepth / 2;
    crossBeamPoints.push(Object.freeze({
      center: Object.freeze({ x: center.x, y, z: center.z }),
      start: Object.freeze({
        x: center.x - lateralX * (config.girderOffset - config.girderWidth / 2),
        y,
        z: center.z - lateralZ * (config.girderOffset - config.girderWidth / 2)
      }),
      end: Object.freeze({
        x: center.x + lateralX * (config.girderOffset - config.girderWidth / 2),
        y,
        z: center.z + lateralZ * (config.girderOffset - config.girderWidth / 2)
      })
    }));
    distanceSinceLast = 0;
  }

  const crossBeams = crossBeamPoints.map(({ start, end }) =>
    makeBeam([start, end], config.crossBeamWidth, config.crossBeamDepth)
  );
  if (crossBeams.some(beam => !beam)) return null;

  const braceNodes = bridgeSections.map((section, index) => {
    const tangent = tangentAt(index);
    if (!tangent) return null;
    const lateralX = -tangent.z;
    const lateralZ = tangent.x;
    const y = section.center.y - config.deckClearance - config.girderDepth / 2;
    return Object.freeze({
      left: Object.freeze({
        x: section.center.x - lateralX * config.girderOffset,
        y,
        z: section.center.z - lateralZ * config.girderOffset
      }),
      right: Object.freeze({
        x: section.center.x + lateralX * config.girderOffset,
        y,
        z: section.center.z + lateralZ * config.girderOffset
      })
    });
  });
  if (braceNodes.some(node => !node)) return null;
  const diagonalBraces = [];
  for (let i = 0; i < braceNodes.length - 1; i++) {
    diagonalBraces.push(
      makeSegmentBeam(braceNodes[i].left, braceNodes[i + 1].right, 0.14, 0.14),
      makeSegmentBeam(braceNodes[i].right, braceNodes[i + 1].left, 0.14, 0.14)
    );
  }
  if (diagonalBraces.some(beam => !beam)) return null;

  return Object.freeze({
    routeId: surfaceData.routeId,
    girders: Object.freeze(girderRuns),
    crossBeams: Object.freeze(crossBeams),
    crossBeamStations: Object.freeze(crossBeamPoints),
    diagonalBraces: Object.freeze(diagonalBraces),
    bridgeSectionCount: bridgeSections.length
  });
}
