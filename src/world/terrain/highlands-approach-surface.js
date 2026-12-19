import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";
import { findSurfaceRegionAt } from "./region-boundaries.js";
import {
  HIGHLANDS_APPROACH_ROUTE,
  getHighlandsApproachElevationProfile
} from "./highlands-approach-route.js";

/**
 * Renderer-independent cross-section and strip geometry for the Mossfall /
 * Broken Pass connection. This produces mesh-ready positions and indices,
 * but deliberately does not create Three.js objects or alter runtime terrain.
 */
export const HIGHLANDS_APPROACH_SURFACE = Object.freeze({
  trailCrossfall: 0.012,
  trailSurfaceLift: 0.09,
  bridgeCrossfall: 0.008,
  trailEdgeDrop: 0.03,
  bridgeEdgeDrop: 0.015,
  shoulderWidth: 3,
  landingBlendSections: 1,
  maximumMiterScale: 1.35
});

/**
 * Builds a bounded miter at route bends. The miter keeps neighbouring
 * cross-sections aligned while limiting how far the outside edge can flare.
 * A sharp/reversing corner falls back to a simple bisector instead of
 * producing unbounded geometry.
 */
function getPointTangent(points, index) {
  const point = points[index];
  const previous = points[Math.max(0, index - 1)];
  const next = points[Math.min(points.length - 1, index + 1)];
  const hasIncoming = index > 0;
  const hasOutgoing = index < points.length - 1;
  const incomingLength = hasIncoming
    ? Math.hypot(point.x - previous.x, point.z - previous.z)
    : 0;
  const outgoingLength = hasOutgoing
    ? Math.hypot(next.x - point.x, next.z - point.z)
    : 0;
  if ((!hasIncoming && !hasOutgoing) ||
      (hasIncoming && !(incomingLength > 0)) ||
      (hasOutgoing && !(outgoingLength > 0))) return null;

  const incoming = hasIncoming ? {
    x: (point.x - previous.x) / incomingLength,
    z: (point.z - previous.z) / incomingLength
  } : null;
  const outgoing = hasOutgoing ? {
    x: (next.x - point.x) / outgoingLength,
    z: (next.z - point.z) / outgoingLength
  } : null;
  if (!incoming) return { ...outgoing, miterScale: 1 };
  if (!outgoing) return { ...incoming, miterScale: 1 };
  const incomingNormal = { x: -incoming.z, z: incoming.x };
  const outgoingNormal = { x: -outgoing.z, z: outgoing.x };
  const normalSum = {
    x: incomingNormal.x + outgoingNormal.x,
    z: incomingNormal.z + outgoingNormal.z
  };
  const normalLength = Math.hypot(normalSum.x, normalSum.z);
  if (!(normalLength > 1e-6)) {
    return { x: outgoing.x, z: outgoing.z, miterScale: 1 };
  }

  const miterNormal = {
    x: normalSum.x / normalLength,
    z: normalSum.z / normalLength
  };
  const denominator = miterNormal.x * outgoingNormal.x +
    miterNormal.z * outgoingNormal.z;
  const rawScale = denominator > 1e-4 ? 1 / denominator : 1;
  const miterScale = Math.min(
    Math.max(1, rawScale),
    HIGHLANDS_APPROACH_SURFACE.maximumMiterScale
  );
  return {
    x: miterNormal.z,
    z: -miterNormal.x,
    miterScale
  };
}

/**
 * Computes smooth, normalized vertex normals from indexed triangle geometry.
 * The result is renderer-neutral and lets a future mesh adapter preserve
 * lighting across the densely sampled trail and shoulder surfaces.
 */
function buildVertexNormals(vertices, indices) {
  if (!Array.isArray(vertices) || vertices.length % 3 !== 0 ||
      !Array.isArray(indices) || indices.length % 3 !== 0) return null;
  const normals = new Array(vertices.length).fill(0);
  for (let i = 0; i < indices.length; i += 3) {
    const ia = indices[i] * 3;
    const ib = indices[i + 1] * 3;
    const ic = indices[i + 2] * 3;
    if (![ia, ib, ic].every(index =>
      Number.isInteger(index) && index >= 0 && index + 2 < vertices.length
    )) return null;
    const abx = vertices[ib] - vertices[ia];
    const aby = vertices[ib + 1] - vertices[ia + 1];
    const abz = vertices[ib + 2] - vertices[ia + 2];
    const acx = vertices[ic] - vertices[ia];
    const acy = vertices[ic + 1] - vertices[ia + 1];
    const acz = vertices[ic + 2] - vertices[ia + 2];
    const nx = aby * acz - abz * acy;
    const ny = abz * acx - abx * acz;
    const nz = abx * acy - aby * acx;
    for (const vertex of [ia, ib, ic]) {
      normals[vertex] += nx;
      normals[vertex + 1] += ny;
      normals[vertex + 2] += nz;
    }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const length = Math.hypot(normals[i], normals[i + 1], normals[i + 2]);
    if (length > 1e-12) {
      normals[i] /= length;
      normals[i + 1] /= length;
      normals[i + 2] /= length;
    } else {
      normals[i] = 0;
      normals[i + 1] = 1;
      normals[i + 2] = 0;
    }
  }
  return Object.freeze(normals);
}

function getSurfaceWidth(point, route) {
  return point.surface === "bridge" ? route.bridgeWidth : route.trailWidth;
}

/**
 * Maximum horizontal spacing between generated route cross-sections.
 * Densification is linear between authored controls: it follows the exact
 * approved route line without spline overshoot or un-authored detours.
 */
export const HIGHLANDS_APPROACH_SAMPLE_SPACING = 20;

/** Adds deterministic intermediate points while preserving every control. */
export function densifyHighlandsApproachRoute(
  route = HIGHLANDS_APPROACH_ROUTE,
  maximumSpacing = HIGHLANDS_APPROACH_SAMPLE_SPACING
) {
  if (!route || !Array.isArray(route.points) || route.points.length < 2 ||
      !Number.isFinite(maximumSpacing) || maximumSpacing <= 0) return null;

  const points = [];
  for (let i = 0; i < route.points.length - 1; i++) {
    const a = route.points[i];
    const b = route.points[i + 1];
    if (![a?.x, a?.z, b?.x, b?.z].every(Number.isFinite)) return null;
    points.push(a);
    const distance = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.ceil(distance / maximumSpacing);
    for (let step = 1; step < steps; step++) {
      const t = step / steps;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      const owner = findSurfaceRegionAt(x, z);
      const regionId = owner?.id ?? null;
      const surface = regionId === "ancient-forest"
        ? "forest-trail"
        : regionId === "highlands"
          ? "highland-trail"
          : "bridge";
      points.push(Object.freeze({
        id: `${a.id}--${b.id}--${step}-of-${steps}`,
        x,
        z,
        surface,
        regionId
      }));
    }
  }
  points.push(route.points[route.points.length - 1]);
  return Object.freeze({ ...route, points: Object.freeze(points) });
}

/**
 * Returns a three-vertex cross-section for every route control point:
 * left edge, centre, right edge. Left/right are perpendicular to travel.
 * Crossfall drains away from the centre. Trail shoulders sample actual terrain
 * at their outer edges; bridge shoulders remain unresolved over the ravine.
 */
export function buildHighlandsApproachCrossSections(
  route = HIGHLANDS_APPROACH_ROUTE,
  profile = getHighlandsApproachElevationProfile(route)
) {
  if (!route || !Array.isArray(route.points) ||
      route.points.length < 2 || !Array.isArray(profile) ||
      profile.length !== route.points.length ||
      !Number.isFinite(route.trailWidth) || route.trailWidth <= 0 ||
      !Number.isFinite(route.bridgeWidth) || route.bridgeWidth <= 0) {
    return null;
  }

  const sections = [];
  for (let i = 0; i < route.points.length; i++) {
    const point = route.points[i];
    const elevation = profile[i];
    const tangent = getPointTangent(route.points, i);
    if (!tangent || !Number.isFinite(elevation?.height)) return null;

    const nominalHalfWidth = getSurfaceWidth(point, route) / 2;
    const joinScale = Math.min(
      HIGHLANDS_APPROACH_SURFACE.maximumMiterScale,
      Math.max(1, tangent.miterScale ?? 1)
    );
    const halfWidth = nominalHalfWidth * joinScale;
    const leftX = -tangent.z;
    const leftZ = tangent.x;
    const crossfall = point.surface === "bridge"
      ? HIGHLANDS_APPROACH_SURFACE.bridgeCrossfall
      : HIGHLANDS_APPROACH_SURFACE.trailCrossfall;
    const edgeDrop = point.surface === "bridge"
      ? HIGHLANDS_APPROACH_SURFACE.bridgeEdgeDrop
      : HIGHLANDS_APPROACH_SURFACE.trailEdgeDrop;

    const leftShoulderX = point.x + leftX * (halfWidth + HIGHLANDS_APPROACH_SURFACE.shoulderWidth);
    const leftShoulderZ = point.z + leftZ * (halfWidth + HIGHLANDS_APPROACH_SURFACE.shoulderWidth);
    const rightShoulderX = point.x - leftX * (halfWidth + HIGHLANDS_APPROACH_SURFACE.shoulderWidth);
    const rightShoulderZ = point.z - leftZ * (halfWidth + HIGHLANDS_APPROACH_SURFACE.shoulderWidth);
    const isBridge = point.surface === "bridge";
    const leftTrailGround = isBridge
      ? null
      : sampleFixedTerrainAt(point.x + leftX * halfWidth, point.z + leftZ * halfWidth);
    const rightTrailGround = isBridge
      ? null
      : sampleFixedTerrainAt(point.x - leftX * halfWidth, point.z - leftZ * halfWidth);
    const leftGround = isBridge ? null : sampleFixedTerrainAt(leftShoulderX, leftShoulderZ);
    const rightGround = isBridge ? null : sampleFixedTerrainAt(rightShoulderX, rightShoulderZ);
    // Trail edges follow their own sampled heightfield positions and sit just
    // above the terrain, matching the raised Forest–Kingdom road convention.
    // Bridge edges retain the deck's deliberately shallow crossfall.
    const leftHeight = isBridge
      ? elevation.height - halfWidth * crossfall - edgeDrop
      : (Number.isFinite(leftTrailGround?.terrainHeight)
          ? leftTrailGround.terrainHeight
          : elevation.height) + HIGHLANDS_APPROACH_SURFACE.trailSurfaceLift;
    const rightHeight = isBridge
      ? elevation.height - halfWidth * crossfall - edgeDrop
      : (Number.isFinite(rightTrailGround?.terrainHeight)
          ? rightTrailGround.terrainHeight
          : elevation.height) + HIGHLANDS_APPROACH_SURFACE.trailSurfaceLift;
    const isLanding = !isBridge && (
      route.points[i - 1]?.surface === "bridge" ||
      route.points[i + 1]?.surface === "bridge"
    );

    sections.push(Object.freeze({
      id: point.id,
      surface: point.surface,
      center: Object.freeze({ x: point.x, y: elevation.height, z: point.z }),
      left: Object.freeze({
        x: point.x + leftX * halfWidth,
        y: leftHeight,
        z: point.z + leftZ * halfWidth
      }),
      right: Object.freeze({
        x: point.x - leftX * halfWidth,
        y: rightHeight,
        z: point.z - leftZ * halfWidth
      }),
      width: nominalHalfWidth * 2,
      joinScale,
      effectiveWidth: halfWidth * 2,
      shoulders: Object.freeze({
        left: Object.freeze({
          x: leftShoulderX,
          z: leftShoulderZ,
          terrainHeight: Number.isFinite(leftGround?.terrainHeight)
            ? leftGround.terrainHeight
            : null,
          resolved: Number.isFinite(leftGround?.terrainHeight)
        }),
        right: Object.freeze({
          x: rightShoulderX,
          z: rightShoulderZ,
          terrainHeight: Number.isFinite(rightGround?.terrainHeight)
            ? rightGround.terrainHeight
            : null,
          resolved: Number.isFinite(rightGround?.terrainHeight)
        }),
        width: HIGHLANDS_APPROACH_SURFACE.shoulderWidth
      }),
      landing: isLanding ? Object.freeze({
        type: "bridge-to-terrain",
        deckHeight: elevation.height,
        terrainHeight: elevation.height,
        heightDelta: 0
      }) : null,
      source: elevation.source
    }));
  }
  return Object.freeze(sections);
}


/**
 * Expands a profile authored for the original route onto its densified route.
 * Heights are linearly interpolated along each original straight segment.
 */
function expandHighlandsApproachProfile(route, denseRoute, profile) {
  if (!Array.isArray(profile)) return null;
  if (profile.length === denseRoute.points.length) return profile;
  if (profile.length !== route.points.length) return null;

  const expanded = [];
  let segmentIndex = 0;
  for (const point of denseRoute.points) {
    while (segmentIndex < route.points.length - 2) {
      const end = route.points[segmentIndex + 1];
      const dx = end.x - route.points[segmentIndex].x;
      const dz = end.z - route.points[segmentIndex].z;
      const lengthSquared = dx * dx + dz * dz;
      const projection = lengthSquared > 0
        ? ((point.x - route.points[segmentIndex].x) * dx +
           (point.z - route.points[segmentIndex].z) * dz) / lengthSquared
        : 0;
      if (projection <= 1 + 1e-9) break;
      segmentIndex++;
    }

    const a = route.points[segmentIndex];
    const b = route.points[segmentIndex + 1];
    const pa = profile[segmentIndex];
    const pb = profile[segmentIndex + 1];
    if (!Number.isFinite(pa?.height) || !Number.isFinite(pb?.height)) return null;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lengthSquared = dx * dx + dz * dz;
    const t = lengthSquared > 0
      ? Math.max(0, Math.min(1,
          ((point.x - a.x) * dx + (point.z - a.z) * dz) / lengthSquared))
      : 0;
    expanded.push(Object.freeze({
      id: point.id,
      x: point.x,
      z: point.z,
      height: pa.height + (pb.height - pa.height) * t,
      source: pa.source === pb.source ? pa.source : point.surface,
      surface: point.surface
    }));
  }
  return Object.freeze(expanded);
}

/**
 * Builds terrain-conforming shoulder strips on each side of the trail.
 * A strip is emitted only for consecutive, resolved, non-bridge sections;
 * unresolved terrain and ravine spans are left open rather than inventing
 * heights or stretching a shoulder across the bridge.
 */
export const HIGHLANDS_APPROACH_SHOULDER_SAMPLE_SPACING = 1;

/**
 * Samples a shoulder from the trail edge to the exact outer terrain anchor.
 * The smooth blend avoids a single steep quad while retaining the authored
 * road-edge height and the real terrain height at the outside edge.
 */
function sampleShoulderSection(section, side) {
  const edge = section[side];
  const outer = section.shoulders[side];
  const steps = Math.ceil(section.shoulders.width /
    HIGHLANDS_APPROACH_SHOULDER_SAMPLE_SPACING);
  const samples = [];
  for (let step = 0; step <= steps; step++) {
    const t = step / steps;
    const x = edge.x + (outer.x - edge.x) * t;
    const z = edge.z + (outer.z - edge.z) * t;
    const terrain = step === steps
      ? { terrainHeight: outer.terrainHeight }
      : sampleFixedTerrainAt(x, z);
    if (!Number.isFinite(terrain?.terrainHeight)) return null;
    const blend = t * t * (3 - 2 * t);
    const y = step === 0
      ? edge.y
      : edge.y + (terrain.terrainHeight - edge.y) * blend;
    samples.push(Object.freeze({ x, y, z }));
  }
  return samples;
}

/**
 * Builds terrain-conforming shoulder strips on each side of the trail.
 * Each shoulder has intermediate terrain samples at <=1m spacing. A strip is
 * emitted only for consecutive, resolved, non-bridge sections; unresolved
 * terrain and ravine spans are left open rather than inventing heights.
 */
function buildResolvedShoulderStrips(sections) {
  const strips = [];
  for (const side of ["left", "right"]) {
    let run = [];
    let runSurface = null;
    const flush = () => {
      if (run.length < 2) {
        run = [];
        runSurface = null;
        return;
      }
      const columns = run[0].samples.length;
      const vertices = [];
      const indices = [];
      for (const section of run) {
        for (const point of section.samples) {
          vertices.push(point.x, point.y, point.z);
        }
      }
      for (let i = 0; i < run.length - 1; i++) {
        for (let j = 0; j < columns - 1; j++) {
          const a = i * columns + j;
          const b = (i + 1) * columns + j;
          const c = a + 1;
          const d = b + 1;
          // Left shoulders extend opposite the route's left-hand normal;
          // reverse their winding so both sides face upward consistently.
          if (side === "left") indices.push(a, c, b, b, c, d);
          else indices.push(a, b, c, c, b, d);
        }
      }
      strips.push(Object.freeze({
        side,
        surface: runSurface,
        startPointId: run[0].id,
        endPointId: run[run.length - 1].id,
        vertices: Object.freeze(vertices),
        indices: Object.freeze(indices),
        normals: buildVertexNormals(vertices, indices),
        columns,
        vertexCount: vertices.length / 3,
        triangleCount: indices.length / 3
      }));
      run = [];
      runSurface = null;
    };

    for (const section of sections) {
      const shoulder = section.shoulders[side];
      const valid = section.surface !== "bridge" &&
        shoulder.resolved &&
        Number.isFinite(shoulder.terrainHeight);
      const samples = valid ? sampleShoulderSection(section, side) : null;
      if (!samples || (run.length && section.surface !== runSurface)) flush();
      if (samples) {
        runSurface = section.surface;
        run.push({ ...section, samples });
      }
    }
    flush();
  }
  return Object.freeze(strips);
}


/** Builds simple mesh-ready side rails and regularly spaced support posts. */
export const HIGHLANDS_APPROACH_GUARDRAIL = Object.freeze({
  height: 1.05,
  postSpacing: 2.5,
  postWidth: 0.12,
  topRailThickness: 0.16
});

function buildGuardrailPostMesh(posts) {
  const vertices = [];
  const indices = [];
  const half = HIGHLANDS_APPROACH_GUARDRAIL.postWidth / 2;
  for (const post of posts) {
    const x0 = post.x - half;
    const x1 = post.x + half;
    const z0 = post.z - half;
    const z1 = post.z + half;
    const y0 = post.y;
    const y1 = post.y + post.height;
    const base = vertices.length / 3;
    vertices.push(
      x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1,
      x0, y1, z0, x1, y1, z0, x1, y1, z1, x0, y1, z1
    );
    // Six outward-facing faces of each square support post.
    indices.push(
      base, base + 2, base + 1, base, base + 3, base + 2,
      base + 4, base + 5, base + 6, base + 4, base + 6, base + 7,
      base, base + 1, base + 5, base, base + 5, base + 4,
      base + 3, base + 7, base + 6, base + 3, base + 6, base + 2,
      base, base + 4, base + 7, base, base + 7, base + 3,
      base + 1, base + 2, base + 6, base + 1, base + 6, base + 5
    );
  }
  return Object.freeze({
    vertices: Object.freeze(vertices),
    indices: Object.freeze(indices),
    normals: buildVertexNormals(vertices, indices),
    vertexCount: vertices.length / 3,
    triangleCount: indices.length / 3
  });
}

function buildGuardrailTopRailMesh(run, side) {
  const vertices = [];
  const indices = [];
  const half = HIGHLANDS_APPROACH_GUARDRAIL.topRailThickness / 2;
  const edgePoints = run.map(section => section[side]);

  for (let i = 0; i < edgePoints.length; i++) {
    const previous = edgePoints[Math.max(0, i - 1)];
    const next = edgePoints[Math.min(edgePoints.length - 1, i + 1)];
    const dx = next.x - previous.x;
    const dz = next.z - previous.z;
    const length = Math.hypot(dx, dz);
    if (!(length > 1e-9)) return null;
    const lateralX = -dz / length;
    const lateralZ = dx / length;
    const point = edgePoints[i];
    const centerY = point.y + HIGHLANDS_APPROACH_GUARDRAIL.height - half;
    // Four corners form a closed rectangular beam cross-section.
    vertices.push(
      point.x + lateralX * half, centerY - half, point.z + lateralZ * half,
      point.x - lateralX * half, centerY - half, point.z - lateralZ * half,
      point.x - lateralX * half, centerY + half, point.z - lateralZ * half,
      point.x + lateralX * half, centerY + half, point.z + lateralZ * half
    );
  }

  for (let i = 0; i < edgePoints.length - 1; i++) {
    const a = i * 4;
    const b = a + 4;
    for (let sideIndex = 0; sideIndex < 4; sideIndex++) {
      const nextIndex = (sideIndex + 1) % 4;
      const p = a + sideIndex;
      const q = a + nextIndex;
      const r = b + sideIndex;
      const s = b + nextIndex;
      indices.push(p, r, q, q, r, s);
    }
  }

  return Object.freeze({
    vertices: Object.freeze(vertices),
    indices: Object.freeze(indices),
    normals: buildVertexNormals(vertices, indices),
    vertexCount: vertices.length / 3,
    triangleCount: indices.length / 3
  });
}

function buildBridgeGuardrails(sections) {
  const guardrails = [];
  let run = [];
  const flush = () => {
    if (run.length < 2) {
      run = [];
      return;
    }
    for (const side of ["left", "right"]) {
      const vertices = [];
      const indices = [];
      for (const section of run) {
        const edge = section[side];
        vertices.push(
          edge.x, edge.y, edge.z,
          edge.x, edge.y + HIGHLANDS_APPROACH_GUARDRAIL.height, edge.z
        );
      }
      for (let i = 0; i < run.length - 1; i++) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, c, b, b, c, d);
      }

      const posts = [];
      let distanceSincePost = 0;
      for (let i = 0; i < run.length - 1; i++) {
        const a = run[i][side];
        const b = run[i + 1][side];
        const segmentLength = Math.hypot(b.x - a.x, b.z - a.z);
        if (!(segmentLength > 0)) continue;
        let distance = i === 0 ? 0 : HIGHLANDS_APPROACH_GUARDRAIL.postSpacing - distanceSincePost;
        while (distance <= segmentLength + 1e-9) {
          const t = Math.max(0, Math.min(1, distance / segmentLength));
          posts.push(Object.freeze({
            x: a.x + (b.x - a.x) * t,
            y: a.y + (b.y - a.y) * t,
            z: a.z + (b.z - a.z) * t,
            height: HIGHLANDS_APPROACH_GUARDRAIL.height,
            width: HIGHLANDS_APPROACH_GUARDRAIL.postWidth
          }));
          distance += HIGHLANDS_APPROACH_GUARDRAIL.postSpacing;
        }
        distanceSincePost = (distanceSincePost + segmentLength) %
          HIGHLANDS_APPROACH_GUARDRAIL.postSpacing;
      }
      const last = run[run.length - 1][side];
      if (!posts.length || Math.hypot(
        posts[posts.length - 1].x - last.x,
        posts[posts.length - 1].z - last.z
      ) > 1e-6) {
        posts.push(Object.freeze({
          x: last.x, y: last.y, z: last.z,
          height: HIGHLANDS_APPROACH_GUARDRAIL.height,
          width: HIGHLANDS_APPROACH_GUARDRAIL.postWidth
        }));
      }
      guardrails.push(Object.freeze({
        side,
        startPointId: run[0].id,
        endPointId: run[run.length - 1].id,
        vertices: Object.freeze(vertices),
        indices: Object.freeze(indices),
        normals: buildVertexNormals(vertices, indices),
        posts: Object.freeze(posts),
        postMesh: buildGuardrailPostMesh(posts),
        topRailMesh: buildGuardrailTopRailMesh(run, side),
        vertexCount: vertices.length / 3,
        triangleCount: indices.length / 3
      }));
    }
    run = [];
  };

  for (const section of sections) {
    if (section.surface === "bridge") run.push(section);
    else flush();
  }
  flush();
  return Object.freeze(guardrails);
}

/**
 * Converts cross-sections into two mesh-ready strips, preserving the trail /
 * bridge material boundary. Vertices are [x,y,z] triples; indices are local
 * to each strip. Adjacent strip endpoints coincide at the bridge landings.
 */
export function buildHighlandsApproachSurfaceData(
  route = HIGHLANDS_APPROACH_ROUTE,
  profile = null
) {
  const denseRoute = densifyHighlandsApproachRoute(route);
  if (!denseRoute) return null;
  // Default geometry must follow the actual terrain at every dense sample.
  // Only caller-supplied profiles are expanded from the authored control points.
  const denseProfile = profile === null
    ? getHighlandsApproachElevationProfile(denseRoute)
    : expandHighlandsApproachProfile(route, denseRoute, profile);
  if (!denseProfile) return null;
  const sections = buildHighlandsApproachCrossSections(denseRoute, denseProfile);
  if (!sections) return null;

  const segmentSurfaces = [];
  for (let i = 0; i < sections.length - 1; i++) {
    segmentSurfaces.push(sections[i].surface);
  }

  const strips = [];
  let start = 0;
  while (start < segmentSurfaces.length) {
    const surface = segmentSurfaces[start];
    let end = start + 1;
    while (end < segmentSurfaces.length &&
           segmentSurfaces[end] === surface) end++;

    const vertices = [];
    const indices = [];
    for (let i = start; i <= end; i++) {
      const section = sections[i];
      for (const point of [section.left, section.right]) {
        vertices.push(point.x, point.y, point.z);
      }
    }
    for (let i = 0; i < end - start; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
    strips.push(Object.freeze({
      surface,
      startPointId: sections[start].id,
      endPointId: sections[end].id,
      vertices: Object.freeze(vertices),
      indices: Object.freeze(indices),
      normals: buildVertexNormals(vertices, indices),
      vertexCount: vertices.length / 3,
      triangleCount: indices.length / 3
    }));
    start = end;
  }

  return Object.freeze({
    routeId: route.id,
    sections,
    strips: Object.freeze(strips),
    shoulderStrips: buildResolvedShoulderStrips(sections),
    guardrails: buildBridgeGuardrails(sections)
  });
}
