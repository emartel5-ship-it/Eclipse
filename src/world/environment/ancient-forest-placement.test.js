import test from "node:test";
import assert from "node:assert/strict";
import {
  ANCIENT_FOREST_HERO_SITES,
  ANCIENT_FOREST_PLACEMENT_ZONES,
  FOREST_ASSET_ROLES,
  getAncientForestPlacementPlan,
  isAncientForestWorldPoint
} from "./ancient-forest-placement.js";
import { ANCIENT_FOREST_ASSET_MANIFEST, getAncientForestAssetDefinition } from "./ancient-forest-asset-manifest.js";
import { getAncientForestRoleSpacing } from "./ancient-forest-instance-plan.js";

const forestBounds = { minX: -1950, maxX: -100, minZ: -720, maxZ: 1450 };

test("forest placement is authored, deterministic, and has distinct ecological roles", () => {
  const first = getAncientForestPlacementPlan(forestBounds);
  const second = getAncientForestPlacementPlan(forestBounds);
  assert.deepEqual(first, second);
  assert.ok(first.zones.length >= 8);
  assert.ok(first.zones.some(zone => zone.biome === "wetland"));
  assert.ok(first.zones.some(zone => zone.biome === "riverbank"));
  assert.ok(first.zones.some(zone => zone.biome === "ancient-grove"));
  assert.ok(first.zones.some(zone => zone.biome === "clearing"));
  assert.ok(first.heroSites.length >= 3);
  assert.ok(FOREST_ASSET_ROLES.canopy.includes("ancient_broadleaf_a"));
  assert.equal(Object.hasOwn(FOREST_ASSET_ROLES, "accent"), false,
    "the isolated stylized asset library must not be exposed as a main-forest placement role");
  const rangerZone = ANCIENT_FOREST_PLACEMENT_ZONES.find(zone => zone.id === "ranger-clearing");
  for (const assetId of ["fern_cluster", "shrub_03", "tree_stump_01"]) {
    assert.ok(rangerZone.species.includes(assetId), `Ranger's Clearing should use imported model ${assetId}`);
  }
});

test("chunk queries include intersecting envelopes and exclude distant zones and hero sites", () => {
  const plan = getAncientForestPlacementPlan({ minX: -1450, maxX: -1390, minZ: 50, maxZ: 110 });
  assert.ok(plan.zones.some(zone => zone.id === "elder-grove"));
  assert.ok(plan.heroSites.some(site => site.id === "elder-tree-site"));
  assert.ok(!plan.zones.some(zone => zone.id === "whispering-marsh"));
});

test("instance budgets are capped globally and each zone retains its authored cap", () => {
  for (const cap of [0, 1, 25, 100, 400]) {
    const plan = getAncientForestPlacementPlan(forestBounds, { maxInstances: cap });
    assert.ok(plan.instanceBudget <= cap);
    assert.equal(plan.instanceBudget, plan.zones.reduce((sum, zone) => sum + zone.budget, 0));
    assert.ok(plan.zones.every(zone => zone.budget <= zone.targetInstances));
  }
});

test("major hero sites are deliberately separated and have explicit vegetation keep-clear radii", () => {
  assert.ok(ANCIENT_FOREST_HERO_SITES.every(site => site.keepClearRadius >= 20));
  for (let i = 0; i < ANCIENT_FOREST_HERO_SITES.length; i++) {
    for (let j = i + 1; j < ANCIENT_FOREST_HERO_SITES.length; j++) {
      const a = ANCIENT_FOREST_HERO_SITES[i];
      const b = ANCIENT_FOREST_HERO_SITES[j];
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 80);
    }
  }
  assert.ok(ANCIENT_FOREST_PLACEMENT_ZONES.every(zone => zone.minSpacing >= 8));
});

test("forest boundary checks reject non-finite and outside points", () => {
  assert.equal(isAncientForestWorldPoint(-1420, 80), true);
  assert.equal(isAncientForestWorldPoint(1500, 1300), false);
  assert.equal(isAncientForestWorldPoint(NaN, 0), false);
});

test("invalid chunk bounds and budgets return an empty safe plan", () => {
  assert.equal(getAncientForestPlacementPlan(null).instanceBudget, 0);
  assert.equal(getAncientForestPlacementPlan({ minX: 5, maxX: 1, minZ: 0, maxZ: 1 }).zones.length, 0);
  assert.equal(getAncientForestPlacementPlan(forestBounds, { maxInstances: -1 }).instanceBudget, 0);
});


test("chunk-local budgets are prorated instead of repeating each zone's full cap", () => {
  const zone = ANCIENT_FOREST_PLACEMENT_ZONES.find(item => item.id === "elder-grove");
  const full = getAncientForestPlacementPlan({
    minX: zone.center[0] - zone.radius,
    maxX: zone.center[0] + zone.radius,
    minZ: zone.center[1] - zone.radius,
    maxZ: zone.center[1] + zone.radius
  });
  const west = getAncientForestPlacementPlan({
    minX: zone.center[0] - zone.radius,
    maxX: zone.center[0],
    minZ: zone.center[1] - zone.radius,
    maxZ: zone.center[1] + zone.radius
  });
  const east = getAncientForestPlacementPlan({
    minX: zone.center[0],
    maxX: zone.center[0] + zone.radius,
    minZ: zone.center[1] - zone.radius,
    maxZ: zone.center[1] + zone.radius
  });
  const fullZone = full.zones.find(item => item.id === zone.id);
  const splitBudget = west.zones.find(item => item.id === zone.id).budget +
    east.zones.find(item => item.id === zone.id).budget;
  assert.equal(fullZone.budget, Math.floor(zone.maxInstances * zone.density));
  assert.ok(west.zones.every(item => item.budget <= item.targetInstances));
  assert.ok(east.zones.every(item => item.budget <= item.targetInstances));
  assert.ok(splitBudget <= fullZone.budget);
  assert.ok(west.zones.find(item => item.id === zone.id).coverage <= 0.5);
  assert.ok(east.zones.find(item => item.id === zone.id).coverage <= 0.5);
});

test("chunk-local instance caps remain hard limits after coverage allocation", () => {
  const plan = getAncientForestPlacementPlan(forestBounds, { maxInstances: 17 });
  assert.ok(plan.instanceBudget <= 17);
  assert.ok(plan.zones.every(zone => zone.budget <= 17));
});


test("every authored forest placement and hero site references a canonical model slot", () => {
  const assetIds = new Set(Object.keys(ANCIENT_FOREST_ASSET_MANIFEST));
  for (const assets of Object.values(FOREST_ASSET_ROLES)) {
    for (const assetId of assets) assert.ok(assetIds.has(assetId), `Missing model slot: ${assetId}`);
  }
  for (const zone of ANCIENT_FOREST_PLACEMENT_ZONES) {
    for (const assetId of zone.species) assert.ok(assetIds.has(assetId), `Missing zone model slot: ${assetId}`);
  }
  for (const site of ANCIENT_FOREST_HERO_SITES) {
    assert.ok(assetIds.has(site.asset), `Missing hero-site model slot: ${site.asset}`);
  }
});


test("each forest zone uses a curated, imported ecology palette", () => {
  assert.equal(ANCIENT_FOREST_PLACEMENT_ZONES.length, 20);
  for (const zone of ANCIENT_FOREST_PLACEMENT_ZONES) {
    assert.ok(zone.species.length >= 6 && zone.species.length <= 12, zone.id + " should have a focused species palette");
    assert.equal(new Set(zone.species).size, zone.species.length, zone.id + " must not repeat species");
    for (const assetId of zone.species) {
      const definition = getAncientForestAssetDefinition(assetId);
      assert.equal(definition?.status, "imported", zone.id + " contains an unavailable model: " + assetId);
      assert.ok(zone.roles.includes(definition.role), zone.id + " does not declare the role for " + assetId);
    }
  }
  assert.ok(ANCIENT_FOREST_PLACEMENT_ZONES.every(zone => zone.species.every(id => !id.startsWith("accent_"))),
    "the stylized accent library must stay out of the main temperate forest palettes");
});


test("expanded forest sectors cover previously underserved western, northern and southern areas", () => {
  const ids = new Set(ANCIENT_FOREST_PLACEMENT_ZONES.map(zone => zone.id));
  for (const id of [
    "western-pine-slope",
    "north-birch-hollow",
    "north-east-root-canopy",
    "eastern-river-wood",
    "south-west-oldwood",
    "southern-beechwood",
    "south-river-wetwood"
  ]) assert.ok(ids.has(id), `missing authored sector: ${id}`);

  const added = ANCIENT_FOREST_PLACEMENT_ZONES.filter(zone => [
    "western-pine-slope","north-birch-hollow","north-east-root-canopy",
    "eastern-river-wood","south-west-oldwood","southern-beechwood","south-river-wetwood"
  ].includes(zone.id));
  assert.equal(added.length, 7);
  assert.ok(added.every(zone => zone.maxInstances >= 90 && zone.species.length >= 6));
  assert.ok(added.every(zone => zone.radius >= 130 && zone.radius <= 185));
});


test("authored zone density controls the intended population while maxInstances remains a hard ceiling", () => {
  for (const zone of ANCIENT_FOREST_PLACEMENT_ZONES) {
    const plan = getAncientForestPlacementPlan({
      minX: zone.center[0] - zone.radius,
      maxX: zone.center[0] + zone.radius,
      minZ: zone.center[1] - zone.radius,
      maxZ: zone.center[1] + zone.radius
    });
    const selected = plan.zones.find(item => item.id === zone.id);
    assert.ok(selected);
    assert.equal(selected.targetInstances, Math.max(1, Math.floor(zone.maxInstances * zone.density)));
    assert.equal(selected.budget, selected.targetInstances);
    assert.ok(selected.targetInstances <= zone.maxInstances);
    assert.ok(selected.density >= 0 && selected.density <= 1);
  }
});


test("mature canopy spacing allows the clearing's near-frame ring to fill without collapsing tree separation", () => {
  // Ranger's Clearing uses a 9 m zone spacing. Its mature canopy therefore
  // retains 10.8 m separation; larger authored zones retain proportionally
  // wider spacing.
  assert.ok(Math.abs(getAncientForestRoleSpacing("canopy", 9) - 10.8) < 1e-9);
  assert.ok(Math.abs(getAncientForestRoleSpacing("canopy", 16) - 19.2) < 1e-9);
  assert.equal(getAncientForestRoleSpacing("groundcover", 9), 1.6);
});
