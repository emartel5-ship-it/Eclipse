import test from "node:test";
import assert from "node:assert/strict";
import {
  HIGHLANDS_BRIDGE_SUPPORT,
  buildHighlandsBridgeSupportData
} from "./highlands-bridge-support.js";
import { buildHighlandsApproachSurfaceData } from "./highlands-approach-surface.js";

test("ravine bridge has paired mesh-ready underside girders", () => {
  const support = buildHighlandsBridgeSupportData();
  assert.ok(support);
  assert.equal(support.girders.length, 2);
  assert.ok(support.bridgeSectionCount >= 2);
  for (const girder of support.girders) {
    assert.equal(girder.vertexCount, support.bridgeSectionCount * 4);
    assert.ok(girder.triangleCount > 0);
    assert.equal(girder.normals.length, girder.vertices.length);
    assert.ok(girder.vertices.every(Number.isFinite));
    assert.ok(girder.indices.every(index => index >= 0 && index < girder.vertexCount));
    assert.ok(girder.normals.every(Number.isFinite));
    assert.ok(Object.isFrozen(girder.vertices));
    assert.ok(Object.isFrozen(girder.indices));
    assert.ok(Object.isFrozen(girder.normals));
    assert.equal(girder.width, HIGHLANDS_BRIDGE_SUPPORT.girderWidth);
    assert.equal(girder.depth, HIGHLANDS_BRIDGE_SUPPORT.girderDepth);
  }
});

test("bridge cross-beams connect the paired girders at bounded intervals", () => {
  const support = buildHighlandsBridgeSupportData();
  assert.ok(support.crossBeams.length >= 2);
  assert.equal(support.crossBeams.length, support.crossBeamStations.length);
  for (const beam of support.crossBeams) {
    assert.ok(beam);
    assert.equal(beam.vertexCount, 8);
    assert.equal(beam.triangleCount, 8);
    assert.ok(beam.vertices.every(Number.isFinite));
    assert.ok(beam.indices.every(index => index >= 0 && index < beam.vertexCount));
    assert.equal(beam.normals.length, beam.vertices.length);
  }
  for (let i = 1; i < support.crossBeamStations.length; i++) {
    const a = support.crossBeamStations[i - 1].center;
    const b = support.crossBeamStations[i].center;
    assert.ok(Math.hypot(b.x - a.x, b.z - a.z) >=
      HIGHLANDS_BRIDGE_SUPPORT.crossBeamSpacing - 1e-6);
  }
});

test("support geometry only builds from valid bridge surface sections", () => {
  assert.equal(buildHighlandsBridgeSupportData(null), null);
  const surface = buildHighlandsApproachSurfaceData();
  const withoutBridge = { ...surface, sections: surface.sections.filter(section => section.surface !== "bridge") };
  assert.equal(buildHighlandsBridgeSupportData(withoutBridge), null);
});


test("bridge underside has paired diagonal X-braces between adjacent sections", () => {
  const support = buildHighlandsBridgeSupportData();
  assert.equal(
    support.diagonalBraces.length,
    (support.bridgeSectionCount - 1) * 2
  );
  for (const brace of support.diagonalBraces) {
    assert.equal(brace.vertexCount, 8);
    assert.equal(brace.triangleCount, 8);
    assert.ok(brace.length > 0);
    assert.ok(brace.vertices.every(Number.isFinite));
    assert.ok(brace.indices.every(index => index >= 0 && index < brace.vertexCount));
    assert.ok(brace.normals.every(Number.isFinite));
    assert.equal(brace.normals.length, brace.vertices.length);
    assert.ok(Object.isFrozen(brace.vertices));
    assert.ok(Object.isFrozen(brace.indices));
    assert.ok(Object.isFrozen(brace.normals));
  }
});
