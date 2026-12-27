import test from "node:test";
import assert from "node:assert/strict";
import {
  HIGHLANDS_SANCTUARY_TRANSITION_DESIGN,
  getTransitionCorridorAt
} from "./region-transitions.js";
import {
  sampleAuthoredRegionTerrainAt,
  sampleFixedTerrainAt
} from "./fixed-terrain-sampler.js";
import { sampleTerrainMicrorelief } from "./terrain-microrelief.js";

const design = HIGHLANDS_SANCTUARY_TRANSITION_DESIGN;

test("Highlands–Sanctuary saddle stays inside both authored source heightfields", () => {
  for (const [x, z] of design.centerline) {
    const corridor = getTransitionCorridorAt(x, z, design);
    assert.ok(corridor, `centerline point (${x}, ${z}) must be inside saddle`);
    assert.ok(sampleAuthoredRegionTerrainAt("eclipse-sanctuary", x, z));
    assert.ok(sampleAuthoredRegionTerrainAt("highlands", x, z));
    assert.ok(sampleFixedTerrainAt(x, z));
  }
});

test("saddle corridor edges preserve regional sources plus shared world-space microrelief", () => {
  for (let segment = 0; segment < design.centerline.length - 1; segment++) {
    const a = design.centerline[segment];
    const b = design.centerline[segment + 1];
    const x = (a[0] + b[0]) / 2;
    const z = (a[1] + b[1]) / 2;
    const corridor = getTransitionCorridorAt(x, z, design);
    assert.ok(corridor);

    for (const { offset, regionId } of [
      { offset: -corridor.corridorHalfWidth, regionId: "eclipse-sanctuary" },
      { offset: corridor.corridorHalfWidth, regionId: "highlands" }
    ]) {
      const point = getOffsetPoint(x, z, a, b, offset);
      const source = sampleAuthoredRegionTerrainAt(regionId, point.x, point.z);
      const live = sampleFixedTerrainAt(point.x, point.z);
      assert.ok(source && live, `${regionId} edge sample must remain covered`);
      const expected = source.terrainHeight +
        sampleTerrainMicrorelief(point.x, point.z);
      assert.ok(Math.abs(live.terrainHeight - expected) < 1e-6,
        `${regionId} corridor edge must preserve its source and shared microrelief`);
    }
  }
});

test("saddle creates a restrained central lowland without changing the source edges", () => {
  const a = design.centerline[1];
  const b = design.centerline[2];
  const x = (a[0] + b[0]) / 2;
  const z = (a[1] + b[1]) / 2;
  const sanctuary = sampleAuthoredRegionTerrainAt("eclipse-sanctuary", x, z);
  const highlands = sampleAuthoredRegionTerrainAt("highlands", x, z);
  const live = sampleFixedTerrainAt(x, z);
  const sourceBlend = (sanctuary.terrainHeight + highlands.terrainHeight) / 2;

  assert.ok(live.transition.saddleRelief < -4.5);
  assert.ok(Math.abs(live.terrainHeight - sourceBlend) < 6);
  assert.equal(live.transition.corridorId, design.id);
  assert.equal(live.heightSource,
    "authored-highlands-sanctuary-sources+carved-saddle");
});

function getOffsetPoint(x, z, a, b, offset) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const length = Math.hypot(dx, dz);
  return {
    x: x - dz / length * offset,
    z: z + dx / length * offset
  };
}
