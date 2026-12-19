import test from "node:test";
import assert from "node:assert/strict";
import {
  HIGHLANDS_APPROACH_ROUTE,
  getHighlandsApproachElevationProfile
} from "./highlands-approach-route.js";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";
import {
  HIGHLANDS_APPROACH_SURFACE,
  HIGHLANDS_APPROACH_SAMPLE_SPACING,
  HIGHLANDS_APPROACH_SHOULDER_SAMPLE_SPACING,
  HIGHLANDS_APPROACH_GUARDRAIL,
  densifyHighlandsApproachRoute,
  buildHighlandsApproachCrossSections,
  buildHighlandsApproachSurfaceData
} from "./highlands-approach-surface.js";

test("Highlands route cross-sections use trail and bridge widths", () => {
  const sections = buildHighlandsApproachCrossSections();
  assert.ok(sections);
  assert.equal(sections.length, HIGHLANDS_APPROACH_ROUTE.points.length);
  assert.equal(sections[0].width, HIGHLANDS_APPROACH_ROUTE.trailWidth);
  assert.equal(sections[3].width, HIGHLANDS_APPROACH_ROUTE.bridgeWidth);
  assert.equal(sections[5].width, HIGHLANDS_APPROACH_ROUTE.trailWidth);
  assert.ok(sections.every(section =>
    Number.isFinite(section.left.x) &&
    Number.isFinite(section.left.y) &&
    Number.isFinite(section.right.z)
  ));
  assert.ok(sections.every(Object.isFrozen));
});

test("bridge deck has a gentler crossfall and edge treatment", () => {
  assert.ok(
    HIGHLANDS_APPROACH_SURFACE.bridgeCrossfall <
    HIGHLANDS_APPROACH_SURFACE.trailCrossfall
  );
  assert.ok(
    HIGHLANDS_APPROACH_SURFACE.bridgeEdgeDrop <
    HIGHLANDS_APPROACH_SURFACE.trailEdgeDrop
  );
});

test("mesh-ready data separates trail and bridge material strips", () => {
  const data = buildHighlandsApproachSurfaceData();
  assert.ok(data);
  assert.ok(data.sections.length > HIGHLANDS_APPROACH_ROUTE.points.length);
  assert.equal(data.strips.length, 3);
  assert.deepEqual(data.strips.map(strip => strip.surface), [
    "forest-trail", "bridge", "highland-trail"
  ]);
  for (const strip of data.strips) {
    assert.equal(strip.vertexCount, (strip.indices.length / 6 + 1) * 2);
    assert.ok(strip.indices.every(index => index >= 0 && index < strip.vertexCount));
    assert.ok(strip.vertices.every(Number.isFinite));
    assert.ok(Object.isFrozen(strip.vertices));
    assert.ok(Object.isFrozen(strip.indices));
  }
});

test("invalid route profile is rejected without producing partial geometry", () => {
  const profile = getHighlandsApproachElevationProfile();
  assert.equal(buildHighlandsApproachCrossSections(null, profile), null);
  assert.equal(buildHighlandsApproachCrossSections(
    HIGHLANDS_APPROACH_ROUTE,
    profile.slice(1)
  ), null);
  assert.equal(buildHighlandsApproachSurfaceData(null, profile), null);
});


test("trail shoulders sample real terrain while bridge shoulders stay unresolved", () => {
  const sections = buildHighlandsApproachCrossSections();
  const trailSections = sections.filter(section => section.surface !== "bridge");
  const bridgeSections = sections.filter(section => section.surface === "bridge");
  assert.ok(trailSections.some(section => section.shoulders.left.resolved));
  assert.ok(trailSections.some(section => section.shoulders.right.resolved));
  for (const section of bridgeSections) {
    assert.equal(section.shoulders.left.resolved, false);
    assert.equal(section.shoulders.right.resolved, false);
    assert.equal(section.shoulders.left.terrainHeight, null);
    assert.equal(section.shoulders.right.terrainHeight, null);
  }
});

test("bridge landings meet the sampled terrain anchors without a height step", () => {
  const sections = buildHighlandsApproachCrossSections();
  const landings = sections.filter(section => section.landing);
  assert.equal(landings.length, 2);
  for (const landing of landings) {
    assert.equal(landing.landing.type, "bridge-to-terrain");
    assert.equal(landing.landing.heightDelta, 0);
    assert.equal(landing.landing.deckHeight, landing.center.y);
    assert.equal(landing.landing.terrainHeight, landing.center.y);
  }
});

test("shoulder samples retain finite coordinates even when terrain is unavailable", () => {
  const sections = buildHighlandsApproachCrossSections();
  for (const section of sections) {
    assert.ok(Number.isFinite(section.shoulders.left.x));
    assert.ok(Number.isFinite(section.shoulders.left.z));
    assert.ok(Number.isFinite(section.shoulders.right.x));
    assert.ok(Number.isFinite(section.shoulders.right.z));
  }
});


test("route densification retains authored controls and limits section spacing", () => {
  const dense = densifyHighlandsApproachRoute();
  assert.ok(dense);
  assert.ok(dense.points.length > HIGHLANDS_APPROACH_ROUTE.points.length);
  for (const control of HIGHLANDS_APPROACH_ROUTE.points) {
    assert.ok(dense.points.some(point =>
      point.id === control.id && point.x === control.x && point.z === control.z
    ));
  }
  for (let i = 1; i < dense.points.length; i++) {
    const a = dense.points[i - 1];
    const b = dense.points[i];
    assert.ok(Math.hypot(b.x - a.x, b.z - a.z) <= HIGHLANDS_APPROACH_SAMPLE_SPACING + 1e-9);
  }
});

test("densified surface samples terrain on trail and interpolates bridge deck", () => {
  const data = buildHighlandsApproachSurfaceData();
  assert.ok(data);
  assert.ok(data.sections.length > 30);
  assert.ok(data.sections.some(section =>
    section.surface === "forest-trail" && section.source === "authored-heightmap+landform-detail"
  ));
  assert.ok(data.sections.some(section =>
    section.surface === "bridge" && section.source === "interpolated-bridge-deck"
  ));
  assert.deepEqual(data.strips.map(strip => strip.surface), [
    "forest-trail", "bridge", "highland-trail"
  ]);
});

test("terrain-conforming shoulder meshes only span resolved trail sections", () => {
  const data = buildHighlandsApproachSurfaceData();
  assert.ok(data);
  assert.ok(data.shoulderStrips.length > 0);
  for (const strip of data.shoulderStrips) {
    assert.ok(strip.surface === "forest-trail" || strip.surface === "highland-trail");
    assert.ok(strip.vertexCount >= 4);
    assert.equal(strip.indices.length % 6, 0);
    assert.equal(strip.triangleCount, strip.indices.length / 3);
    assert.ok(strip.vertices.every(Number.isFinite));
    assert.ok(strip.indices.every(index => index >= 0 && index < strip.vertexCount));
    assert.ok(Object.isFrozen(strip.vertices));
    assert.ok(Object.isFrozen(strip.indices));
  }
});

test("bridge sections never generate terrain shoulder geometry", () => {
  const data = buildHighlandsApproachSurfaceData();
  for (const strip of data.shoulderStrips) {
    assert.notEqual(strip.surface, "bridge");
  }
});


test("miter joins preserve nominal trail width and cap bend expansion", () => {
  const sections = buildHighlandsApproachCrossSections();
  assert.ok(sections);
  for (const section of sections) {
    assert.equal(section.width, section.surface === "bridge"
      ? HIGHLANDS_APPROACH_ROUTE.bridgeWidth
      : HIGHLANDS_APPROACH_ROUTE.trailWidth);
    assert.ok(section.joinScale >= 1);
    assert.ok(section.joinScale <= HIGHLANDS_APPROACH_SURFACE.maximumMiterScale);
    assert.ok(section.effectiveWidth >= section.width);
    assert.ok(section.effectiveWidth <=
      section.width * HIGHLANDS_APPROACH_SURFACE.maximumMiterScale + 1e-9);
    assert.ok(Number.isFinite(section.left.x) && Number.isFinite(section.right.z));
  }
});

test("straight route samples do not introduce miter expansion", () => {
  const straight = {
    id: "straight-test",
    trailWidth: 6,
    bridgeWidth: 4,
    points: [
      { id: "a", x: 0, z: 0, surface: "forest-trail" },
      { id: "b", x: 10, z: 0, surface: "forest-trail" },
      { id: "c", x: 20, z: 0, surface: "forest-trail" }
    ]
  };
  const profile = straight.points.map((point, index) => ({
    height: 10,
    source: "test"
  }));
  const sections = buildHighlandsApproachCrossSections(straight, profile);
  assert.ok(sections);
  assert.ok(sections.every(section => section.joinScale === 1));
  assert.ok(sections.every(section => section.effectiveWidth === section.width));
});


test("surface builder uses the supplied profile when densifying the route", () => {
  const sourceProfile = HIGHLANDS_APPROACH_ROUTE.points.map((point, index) => ({
    id: point.id,
    x: point.x,
    z: point.z,
    height: 200 + index * 10,
    source: "test-authored-profile"
  }));
  const data = buildHighlandsApproachSurfaceData(
    HIGHLANDS_APPROACH_ROUTE,
    sourceProfile
  );
  assert.ok(data);
  assert.equal(data.sections[0].center.y, 200);
  assert.equal(data.sections[data.sections.length - 1].center.y, 270);
  const middle = data.sections.find(section =>
    section.id.includes("mossfall-departure--upper-river-trail")
  );
  assert.ok(middle);
  assert.ok(middle.center.y > 200 && middle.center.y < 210);
  assert.equal(middle.source, "test-authored-profile");
});

test("surface builder rejects malformed supplied elevation profiles", () => {
  assert.equal(buildHighlandsApproachSurfaceData(
    HIGHLANDS_APPROACH_ROUTE,
    [{ height: 1 }]
  ), null);
});


test("default dense trail sections conform to the authoritative terrain sampler", () => {
  const data = buildHighlandsApproachSurfaceData();
  assert.ok(data);
  const trailSections = data.sections.filter(section => section.surface !== "bridge");
  assert.ok(trailSections.length > 20);
  for (const section of trailSections) {
    const terrain = sampleFixedTerrainAt(section.center.x, section.center.z);
    assert.ok(terrain);
    assert.ok(Math.abs(section.center.y - terrain.terrainHeight) < 1e-9,
      `section ${section.id} should use its exact terrain sample`);
  }
});

test("trail edge meshes sit above their own sampled terrain instead of being buried", () => {
  const data = buildHighlandsApproachSurfaceData();
  assert.ok(data);
  const trailSections = data.sections.filter(section => section.surface !== "bridge");
  assert.ok(trailSections.length > 20);
  for (const section of trailSections) {
    const terrainLeft = sampleFixedTerrainAt(section.left.x, section.left.z);
    const terrainRight = sampleFixedTerrainAt(section.right.x, section.right.z);
    assert.ok(terrainLeft && terrainRight);
    assert.ok(Math.abs(section.left.y -
      (terrainLeft.terrainHeight + HIGHLANDS_APPROACH_SURFACE.trailSurfaceLift)) < 1e-8);
    assert.ok(Math.abs(section.right.y -
      (terrainRight.terrainHeight + HIGHLANDS_APPROACH_SURFACE.trailSurfaceLift)) < 1e-8);
  }
});


test("adjacent trail and bridge material strips share exact landing vertices", () => {
  const data = buildHighlandsApproachSurfaceData();
  assert.ok(data);
  assert.equal(data.strips.length, 3);

  for (let i = 0; i < data.strips.length - 1; i++) {
    const current = data.strips[i];
    const next = data.strips[i + 1];
    assert.equal(current.endPointId, next.startPointId,
      "material strips must share the same boundary section");

    const currentStart = current.vertices.length - 6;
    assert.deepEqual(
      current.vertices.slice(currentStart),
      next.vertices.slice(0, 6),
      "both material strips must use identical left/right landing vertices"
    );
  }
});

test("shoulder strips use smooth intermediate terrain samples at one-metre spacing", () => {
  const data = buildHighlandsApproachSurfaceData();
  assert.ok(data);
  const expectedColumns = Math.ceil(
    HIGHLANDS_APPROACH_SURFACE.shoulderWidth /
    HIGHLANDS_APPROACH_SHOULDER_SAMPLE_SPACING
  ) + 1;
  for (const strip of data.shoulderStrips) {
    assert.equal(strip.columns, expectedColumns);
    assert.equal(
      strip.triangleCount,
      (strip.vertexCount / strip.columns - 1) *
      (strip.columns - 1) * 2
    );
    const firstSectionIndex = data.sections.findIndex(section =>
      section.id === strip.startPointId
    );
    const lastSectionIndex = data.sections.findIndex(section =>
      section.id === strip.endPointId
    );
    assert.ok(firstSectionIndex >= 0 && lastSectionIndex > firstSectionIndex);
    for (let row = 0; row <= lastSectionIndex - firstSectionIndex; row++) {
      const section = data.sections[firstSectionIndex + row];
      const shoulder = section.shoulders[strip.side];
      const rowOffset = row * strip.columns * 3;
      const first = strip.vertices.slice(rowOffset, rowOffset + 3);
      const lastOffset = rowOffset + (strip.columns - 1) * 3;
      const last = strip.vertices.slice(lastOffset, lastOffset + 3);
      assert.deepEqual(first, [
        section[strip.side].x,
        section[strip.side].y,
        section[strip.side].z
      ]);
      assert.deepEqual(last, [
        shoulder.x,
        shoulder.terrainHeight,
        shoulder.z
      ]);
      for (let column = 1; column < strip.columns; column++) {
        const previous = rowOffset + (column - 1) * 3;
        const current = rowOffset + column * 3;
        const dx = strip.vertices[current] - strip.vertices[previous];
        const dz = strip.vertices[current + 2] - strip.vertices[previous + 2];
        assert.ok(Math.hypot(dx, dz) <=
          HIGHLANDS_APPROACH_SHOULDER_SAMPLE_SPACING + 1e-9);
        const t = column / (strip.columns - 1);
        const x = strip.vertices[current];
        const z = strip.vertices[current + 2];
        const sampledTerrain = sampleFixedTerrainAt(x, z);
        assert.ok(sampledTerrain);
        const edgeHeight = section[strip.side].y;
        const blend = t * t * (3 - 2 * t);
        const expectedHeight = edgeHeight +
          (sampledTerrain.terrainHeight - edgeHeight) * blend;
        assert.ok(Math.abs(strip.vertices[current + 1] - expectedHeight) < 1e-9);
      }
    }
  }
});

test("trail and shoulder meshes include finite normalized vertex normals", () => {
  const data = buildHighlandsApproachSurfaceData();
  assert.ok(data);
  for (const strip of [...data.strips, ...data.shoulderStrips]) {
    assert.ok(Array.isArray(strip.normals));
    assert.equal(strip.normals.length, strip.vertices.length);
    assert.ok(Object.isFrozen(strip.normals));
    assert.ok(strip.normals.every(Number.isFinite));
    for (let i = 0; i < strip.normals.length; i += 3) {
      const length = Math.hypot(
        strip.normals[i],
        strip.normals[i + 1],
        strip.normals[i + 2]
      );
      assert.ok(Math.abs(length - 1) < 1e-9);
    }
  }
});


test("all route and shoulder triangles have upward-facing winding", () => {
  const data = buildHighlandsApproachSurfaceData();
  assert.ok(data);
  for (const strip of [...data.strips, ...data.shoulderStrips]) {
    for (let i = 0; i < strip.indices.length; i += 3) {
      const ia = strip.indices[i] * 3;
      const ib = strip.indices[i + 1] * 3;
      const ic = strip.indices[i + 2] * 3;
      const abx = strip.vertices[ib] - strip.vertices[ia];
      const abz = strip.vertices[ib + 2] - strip.vertices[ia + 2];
      const acx = strip.vertices[ic] - strip.vertices[ia];
      const acz = strip.vertices[ic + 2] - strip.vertices[ia + 2];
      const normalY = abz * acx - abx * acz;
      assert.ok(normalY > 0,
        `${strip.surface} ${strip.side ?? "route"} triangle ${i / 3} must face upward`);
    }
  }
});


test("ravine bridge includes paired guardrails with regularly spaced supports", () => {
  const data = buildHighlandsApproachSurfaceData();
  assert.ok(data);
  assert.equal(data.guardrails.length, 2);
  assert.deepEqual(data.guardrails.map(rail => rail.side), ["left", "right"]);
  for (const rail of data.guardrails) {
    assert.ok(rail.vertexCount >= 4);
    assert.equal(rail.triangleCount, rail.indices.length / 3);
    assert.ok(rail.vertices.every(Number.isFinite));
    assert.ok(rail.indices.every(index => index >= 0 && index < rail.vertexCount));
    assert.ok(Object.isFrozen(rail.vertices));
    assert.ok(Object.isFrozen(rail.indices));
    assert.ok(rail.posts.length >= 2);
    assert.equal(rail.postMesh.vertexCount, rail.posts.length * 8);
    assert.equal(rail.postMesh.triangleCount, rail.posts.length * 12);
    assert.equal(rail.postMesh.indices.length, rail.posts.length * 36);
    assert.equal(rail.postMesh.normals.length, rail.postMesh.vertices.length);
    assert.ok(rail.postMesh.vertices.every(Number.isFinite));
    assert.ok(rail.postMesh.indices.every(index =>
      index >= 0 && index < rail.postMesh.vertexCount
    ));
    assert.ok(rail.postMesh.normals.every(Number.isFinite));
    assert.equal(rail.topRailMesh.vertexCount, rail.vertexCount * 2);
    assert.equal(rail.topRailMesh.triangleCount, (rail.vertexCount / 2 - 1) * 8);
    assert.equal(rail.topRailMesh.indices.length, (rail.vertexCount / 2 - 1) * 24);
    assert.equal(rail.topRailMesh.normals.length, rail.topRailMesh.vertices.length);
    assert.ok(rail.topRailMesh.vertices.every(Number.isFinite));
    assert.ok(rail.topRailMesh.indices.every(index =>
      index >= 0 && index < rail.topRailMesh.vertexCount
    ));
    assert.ok(rail.topRailMesh.normals.every(Number.isFinite));
    assert.ok(Object.isFrozen(rail.topRailMesh.vertices));
    assert.ok(Object.isFrozen(rail.topRailMesh.indices));
    assert.ok(Object.isFrozen(rail.topRailMesh.normals));
    for (let i = 0; i < rail.topRailMesh.normals.length; i += 3) {
      const length = Math.hypot(
        rail.topRailMesh.normals[i],
        rail.topRailMesh.normals[i + 1],
        rail.topRailMesh.normals[i + 2]
      );
      assert.ok(Math.abs(length - 1) < 1e-9);
    }
    assert.ok(Object.isFrozen(rail.postMesh.vertices));
    assert.ok(Object.isFrozen(rail.postMesh.indices));
    assert.ok(Object.isFrozen(rail.postMesh.normals));
    for (let i = 0; i < rail.postMesh.normals.length; i += 3) {
      const length = Math.hypot(
        rail.postMesh.normals[i],
        rail.postMesh.normals[i + 1],
        rail.postMesh.normals[i + 2]
      );
      assert.ok(Math.abs(length - 1) < 1e-9);
    }
    for (const post of rail.posts) {
      assert.ok(Number.isFinite(post.x) && Number.isFinite(post.y) && Number.isFinite(post.z));
      assert.equal(post.height, HIGHLANDS_APPROACH_GUARDRAIL.height);
      assert.equal(post.width, HIGHLANDS_APPROACH_GUARDRAIL.postWidth);
    }
    for (let i = 1; i < rail.posts.length; i++) {
      const distance = Math.hypot(
        rail.posts[i].x - rail.posts[i - 1].x,
        rail.posts[i].z - rail.posts[i - 1].z
      );
      assert.ok(distance <= HIGHLANDS_APPROACH_GUARDRAIL.postSpacing + 1e-6);
    }
  }
});


test("the full terrain-conforming Mossfall-to-Broken-Pass mesh stays within the route grade limit", () => {
  const data = buildHighlandsApproachSurfaceData();
  assert.ok(data);
  let maximumGrade = 0;
  let maximumSegment = null;
  for (let i = 1; i < data.sections.length; i++) {
    const before = data.sections[i - 1];
    const after = data.sections[i];
    const horizontalDistance = Math.hypot(
      after.center.x - before.center.x,
      after.center.z - before.center.z
    );
    assert.ok(horizontalDistance > 0, "adjacent route sections must advance");
    const grade = Math.abs(after.center.y - before.center.y) / horizontalDistance;
    if (grade > maximumGrade) {
      maximumGrade = grade;
      maximumSegment = [before.id, after.id];
    }
  }
  assert.ok(Number.isFinite(maximumGrade));
  assert.ok(maximumGrade < 0.65,
    `terrain-conforming route grade reached ${(maximumGrade * 100).toFixed(1)}% between ${maximumSegment?.join(" → ")}`);
});

test("trail cross-sections remain finite and preserve the intended five-metre tread", () => {
  const data = buildHighlandsApproachSurfaceData();
  assert.ok(data);
  for (const section of data.sections.filter(section => section.surface !== "bridge")) {
    const width = Math.hypot(
      section.left.x - section.right.x,
      section.left.z - section.right.z
    );
    assert.ok(Number.isFinite(section.left.y) && Number.isFinite(section.right.y));
    assert.ok(width >= HIGHLANDS_APPROACH_ROUTE.trailWidth - 1e-6);
    assert.ok(width <= HIGHLANDS_APPROACH_ROUTE.trailWidth *
      HIGHLANDS_APPROACH_SURFACE.maximumMiterScale + 1e-6);
  }
});
