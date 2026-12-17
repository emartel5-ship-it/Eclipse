import test from "node:test";
import assert from "node:assert/strict";
import { WORLD_REGIONS } from "./world-layout.js";
import { buildWorldProgressPreviewData } from "./world-progress-preview.js";

test("world progress preview samples the authored 4 km surface and preserves unassigned gaps", () => {
  const preview = buildWorldProgressPreviewData({ resolution: 40 });
  assert.equal(preview.width, 4000);
  assert.equal(preview.depth, 4000);
  assert.equal(preview.samples.length, 1600);
  assert.ok(preview.samples.some(sample => sample === null));
  for (const region of WORLD_REGIONS.filter(item => !item.underground)) {
    assert.ok(preview.ranges[region.id].count > 0, region.id + " has no sampled terrain");
    assert.ok(Number.isFinite(preview.ranges[region.id].min));
    assert.ok(Number.isFinite(preview.ranges[region.id].max));
    assert.ok(preview.ranges[region.id].max >= preview.ranges[region.id].min);
  }
});

test("world progress preview rejects unsafe sampling resolutions", () => {
  assert.throws(() => buildWorldProgressPreviewData({ resolution: 8 }), /resolution/);
  assert.throws(() => buildWorldProgressPreviewData({ resolution: 512 }), /resolution/);
});
