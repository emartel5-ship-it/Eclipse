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
  bridgeCrossfall: 0.008,
  trailEdgeDrop: 0.03,
  bridgeEdgeDrop: 0.015,
  shoulderWidth: 3,
  landingBlendSections: 1
});

function getPointTangent(points, index) {
  const previous = points[Math.max(0, index - 1)];
  const next = points[Math.min(points.length - 1, index + 1)];
  const dx = next.x - previous.x;
  const dz = next.z - previous.z;
  const length = Math.hypot(dx, dz);
  if (!(length > 0)) return null;
  return { x: dx / length, z: dz / length };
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
    const segmentSurface = a.surface;
    const regionId = a.regionId;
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
        id: \${a.id}--\${b.id}--\${step}-of-\${steps},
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

    const halfWidth = getSurfaceWidth(point, route) / 2;
    const leftX = -tangent.z;
    const leftZ = tangent.x;
    const crossfall = point.surface === "bridge"
      ? HIGHLANDS_APPROACH_SURFACE.bridgeCrossfall
      : HIGHLANDS_APPROACH_SURFACE.trailCrossfall;
    const edgeDrop = point.surface === "bridge"
      ? HIGHLANDS_APPROACH_SURFACE.bridgeEdgeDrop
      : HIGHLANDS_APPROACH_SURFACE.trailEdgeDrop;

    const leftHeight = elevation.height - halfWidth * crossfall - edgeDrop;
    const rightHeight = elevation.height - halfWidth * crossfall - edgeDrop;
    const leftShoulderX = point.x + leftX * (halfWidth + HIGHLANDS_APPROACH_SURFACE.shoulderWidth);
    const leftShoulderZ = point.z + leftZ * (halfWidth + HIGHLANDS_APPROACH_SURFACE.shoulderWidth);
    const rightShoulderX = point.x - leftX * (halfWidth + HIGHLANDS_APPROACH_SURFACE.shoulderWidth);
    const rightShoulderZ = point.z - leftZ * (halfWidth + HIGHLANDS_APPROACH_SURFACE.shoulderWidth);
    const isBridge = point.surface === "bridge";
    const leftGround = isBridge ? null : sampleFixedTerrainAt(leftShoulderX, leftShoulderZ);
    const rightGround = isBridge ? null : sampleFixedTerrainAt(rightShoulderX, rightShoulderZ);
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
      width: halfWidth * 2,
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
 * Converts cross-sections into two mesh-ready strips, preserving the trail /
 * bridge material boundary. Vertices are [x,y,z] triples; indices are local
 * to each strip. Adjacent strip endpoints coincide at the bridge landings.
 */
export function buildHighlandsApproachSurfaceData(
  route = HIGHLANDS_APPROACH_ROUTE,
  profile = getHighlandsApproachElevationProfile(route)
) {
  const denseRoute = densifyHighlandsApproachRoute(route);
  if (!denseRoute) return null;
  const denseProfile = getHighlandsApproachElevationProfile(denseRoute);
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
      vertexCount: vertices.length / 3,
      triangleCount: indices.length / 3
    }));
    start = end;
  }

  return Object.freeze({
    routeId: route.id,
    sections,
    strips: Object.freeze(strips)
  });
}
