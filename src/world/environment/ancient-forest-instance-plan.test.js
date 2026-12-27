import test from "node:test";
import assert from "node:assert/strict";
import { ANCIENT_FOREST_PLACEMENT_ZONES } from "./ancient-forest-placement.js";
import { getAncientForestAssetDefinition } from "./ancient-forest-asset-manifest.js";
import { getAncientForestInstancePlan, getAncientForestRoleSpacing } from "./ancient-forest-instance-plan.js";

const elder = ANCIENT_FOREST_PLACEMENT_ZONES.find(zone => zone.id === "elder-grove");
const elderBounds = {
  minX: elder.center[0] - elder.radius,
  maxX: elder.center[0] + elder.radius,
  minZ: elder.center[1] - elder.radius,
  maxZ: elder.center[1] + elder.radius
};

test("instance plan is deterministic and returns renderer-independent model slots", () => {
  const first = getAncientForestInstancePlan(elderBounds);
  const second = getAncientForestInstancePlan(elderBounds);
  assert.deepEqual(first, second);
  assert.ok(first.instanceCount > 0);
  assert.ok(first.instances.every(item => typeof item.assetId === "string" && item.assetId.length > 0));
  assert.ok(first.instances.every(item => Number.isFinite(item.y)));
  assert.ok(first.instances.every(item => Number.isFinite(item.rotationY) && item.scale > 0 && item.scale < 2));
});

test("unreviewed AI-generated candidates are excluded from default forest placement", () => {
  const approvedPlan = getAncientForestInstancePlan(elderBounds, {
    maxInstances: 160,
    maxUniqueAssets: 24,
    maxSpeciesPerZone: 12
  });
  assert.ok(approvedPlan.instanceCount > 0);
  assert.ok(approvedPlan.instances.every(item =>
    getAncientForestAssetDefinition(item.assetId)?.artDirectionReview !== "unreviewed"
  ));

  const developmentPlan = getAncientForestInstancePlan(elderBounds, {
    maxInstances: 160,
    maxUniqueAssets: 24,
    maxSpeciesPerZone: 12,
    allowUnreviewedCandidates: true
  });
  assert.ok(developmentPlan.instances.some(item =>
    getAncientForestAssetDefinition(item.assetId)?.artDirectionReview === "unreviewed"
  ));
});

test("instances stay inside their requested chunk and authored forest boundary", () => {
  const chunk = { minX: -1450, maxX: -1390, minZ: 50, maxZ: 110 };
  const plan = getAncientForestInstancePlan(chunk);
  assert.ok(plan.instances.every(item =>
    item.x >= chunk.minX && item.x <= chunk.maxX && item.z >= chunk.minZ && item.z <= chunk.maxZ
  ));
  for (const item of plan.instances) {
    const zone = ANCIENT_FOREST_PLACEMENT_ZONES.find(candidate => candidate.id === item.zoneId);
    assert.ok(zone);
    assert.ok(Math.hypot(item.x - zone.center[0], item.z - zone.center[1]) <= zone.radius);
  }
});

test("zone spacing and hero-site exclusion are respected", () => {
  const plan = getAncientForestInstancePlan(elderBounds);
  for (let i = 0; i < plan.instances.length; i++) {
    const a = plan.instances[i];
    assert.ok(Math.hypot(a.x - (-1420), a.z - 80) >= 34);
    for (let j = i + 1; j < plan.instances.length; j++) {
      const b = plan.instances[j];
      if (a.zoneId === b.zoneId) {
        const required = Math.max(
          getAncientForestRoleSpacing(a.role, elder.minSpacing),
          getAncientForestRoleSpacing(b.role, elder.minSpacing)
        );
        assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= required - 1e-8);
      }
    }
  }
});

test("instance caps and invalid inputs fail safely", () => {
  assert.ok(getAncientForestInstancePlan(elderBounds, { maxInstances: 7 }).instanceCount <= 7);
  assert.equal(getAncientForestInstancePlan(elderBounds, { maxInstances: 0 }).instanceCount, 0);
  assert.equal(getAncientForestInstancePlan(null).instanceCount, 0);
  assert.equal(getAncientForestInstancePlan({ minX: 5, maxX: 1, minZ: 0, maxZ: 1 }).instanceCount, 0);
});


test("chunk model diversity is capped for Chromebook-friendly loading", () => {
  const plan = getAncientForestInstancePlan(elderBounds, {
    maxInstances: 90,
    maxUniqueAssets: 5,
    maxSpeciesPerZone: 3
  });
  const uniqueIds = new Set(plan.instances.map(item => item.assetId));
  assert.ok(plan.instanceCount > 0);
  assert.ok(uniqueIds.size <= 5);
  assert.ok(plan.instances.every(item => item.assetId.startsWith("ecology_") ||
    item.assetId.startsWith("fern_02_") || item.assetId.startsWith("shrub_") ||
    item.assetId.startsWith("tree_stump_") || item.assetId === "single_root" ||
    item.assetId === "nettle_plant" || item.assetId === "periwinkle_plant"));
  assert.ok(getAncientForestInstancePlan(elderBounds, { maxUniqueAssets: 0 }).instanceCount === 0);
});


test("each planned instance reports the actual imported model role", () => {
  const plan = getAncientForestInstancePlan(elderBounds, {
    maxInstances: 120,
    maxUniqueAssets: 8,
    maxSpeciesPerZone: 8
  });
  assert.ok(plan.instanceCount > 0);
  for (const instance of plan.instances) {
    assert.equal(instance.role, getAncientForestAssetDefinition(instance.assetId)?.role,
      instance.assetId + " must retain its catalog role");
  }
});


test("forest understory and groundcover can layer much more densely than canopy trees", () => {
  assert.ok(getAncientForestRoleSpacing("groundcover", 15) < 2.5);
  assert.ok(getAncientForestRoleSpacing("understory", 15) < 7);
  assert.equal(getAncientForestRoleSpacing("canopy", 15), 18);
  assert.ok(getAncientForestRoleSpacing("deadwood", 15) < getAncientForestRoleSpacing("canopy", 15));
});


test("overlapping ecological zones use role-aware spacing across zone boundaries", () => {
  const forestBounds = { minX: -1950, maxX: -100, minZ: -720, maxZ: 1450 };
  const plan = getAncientForestInstancePlan(forestBounds, {
    maxInstances: 1000,
    maxUniqueAssets: 24,
    maxSpeciesPerZone: 8
  });
  const spacingByZone = new Map(ANCIENT_FOREST_PLACEMENT_ZONES.map(zone => [zone.id, zone.minSpacing]));
  const crossZonePairs = [];
  for (let i = 0; i < plan.instances.length; i++) {
    const a = plan.instances[i];
    for (let j = i + 1; j < plan.instances.length; j++) {
      const b = plan.instances[j];
      if (a.zoneId === b.zoneId) continue;
      const required = Math.max(
        getAncientForestRoleSpacing(a.role, spacingByZone.get(a.zoneId)),
        getAncientForestRoleSpacing(b.role, spacingByZone.get(b.zoneId))
      );
      const distance = Math.hypot(a.x - b.x, a.z - b.z);
      assert.ok(distance >= required - 1e-8,
        `${a.role}/${b.role} cross-zone pair is too close: ${distance}m < ${required}m`);
      crossZonePairs.push([a, b, distance, required]);
    }
  }
  assert.ok(crossZonePairs.length > 0, "the full forest query should include overlapping ecological zones");
});


test("instance generation respects each zone's authored density target", () => {
  const plan = getAncientForestInstancePlan(elderBounds, {
    maxInstances: 500,
    maxUniqueAssets: 20,
    maxSpeciesPerZone: 12
  });
  const elderInstances = plan.instances.filter(item => item.zoneId === "elder-grove");
  assert.ok(elderInstances.length > 0);
  assert.ok(elderInstances.length <= Math.floor(elder.maxInstances * elder.density));
});


test("zone ecology roles constrain which imported models can be placed", () => {
  const bounds = { minX: -1950, maxX: -100, minZ: -720, maxZ: 1450 };
  const plan = getAncientForestInstancePlan(bounds, {
    maxInstances: 1000,
    maxUniqueAssets: 32,
    maxSpeciesPerZone: 16
  });
  assert.ok(plan.instanceCount > 0);
  for (const instance of plan.instances) {
    const zone = ANCIENT_FOREST_PLACEMENT_ZONES.find(candidate => candidate.id === instance.zoneId);
    assert.ok(zone, "every instance must belong to an authored ecology zone");
    assert.ok(zone.roles.includes(instance.role),
      instance.assetId + " has role " + instance.role + " which is not authored for " + zone.id);
  }
});


test("authored zones preserve available ecological role diversity", () => {
  const clearing = ANCIENT_FOREST_PLACEMENT_ZONES.find(zone => zone.id === "ranger-clearing");
  const bounds = {
    minX: clearing.center[0] - clearing.radius,
    maxX: clearing.center[0] + clearing.radius,
    minZ: clearing.center[1] - clearing.radius,
    maxZ: clearing.center[1] + clearing.radius
  };
  const plan = getAncientForestInstancePlan(bounds, {
    maxInstances: 160,
    maxUniqueAssets: 16,
    maxSpeciesPerZone: 12
  });
  const roles = new Set(plan.instances.map(instance => instance.role));
  assert.ok(roles.has("understory"));
  assert.ok(roles.has("groundcover"));
  const clearingInstances = plan.instances.filter(instance => instance.zoneId === "ranger-clearing");
  assert.ok(clearingInstances.every(instance => clearing.roles.includes(instance.role)));
});


test("role-specific scale variation keeps canopy stable and forest-floor plants diverse", () => {
  const plan = getAncientForestInstancePlan(elderBounds, {
    maxInstances: 180,
    maxUniqueAssets: 24,
    maxSpeciesPerZone: 12,
    allowUnreviewedCandidates: true
  });
  const ranges = {
    canopy: [0.9, 1.1],
    understory: [0.76, 1.24],
    wetland: [0.78, 1.22],
    groundcover: [0.62, 1.38],
    deadwood: [0.82, 1.18],
    rock: [0.78, 1.22],
    habitat: [0.82, 1.18],
    landmark: [0.94, 1.06]
  };
  assert.ok(plan.instanceCount > 0);
  for (const instance of plan.instances) {
    const [min, max] = ranges[instance.role] ?? [0.8, 1.2];
    assert.ok(instance.scale >= min && instance.scale <= max,
      instance.role + " scale " + instance.scale + " is outside [" + min + ", " + max + "]");
  }
  const groundcover = plan.instances.filter(item => item.role === "groundcover");
  if (groundcover.length > 1) {
    assert.ok(new Set(groundcover.map(item => item.scale)).size > 1,
      "groundcover instances should not all share one scale");
  }
});


test("Ranger's Clearing reserves a substantial authored ground-layer population", () => {
  const clearing = ANCIENT_FOREST_PLACEMENT_ZONES.find(zone => zone.id === "ranger-clearing");
  const bounds = {
    minX: clearing.center[0] - clearing.radius,
    maxX: clearing.center[0] + clearing.radius,
    minZ: clearing.center[1] - clearing.radius,
    maxZ: clearing.center[1] + clearing.radius
  };
  const plan = getAncientForestInstancePlan(bounds, {
    maxInstances: 1000,
    maxUniqueAssets: 8,
    maxSpeciesPerZone: 8
  });
  assert.ok(plan.instanceCount >= 30,
    "the clearing should not pass as a nearly empty patch of ground");
  const clearingInstances = plan.instances.filter(instance => instance.zoneId === "ranger-clearing");
  assert.ok(clearingInstances.length >= 30,
    "the clearing should retain its own substantial authored ground-layer population");
  assert.ok(clearingInstances.every(instance =>
    instance.role === "understory" || instance.role === "groundcover" || instance.role === "deadwood"
  ));
});


test("bundled four-form source scenes are never placed as whole clusters", () => {
  const plan = getAncientForestInstancePlan({
    minX: -1950, maxX: -100, minZ: -720, maxZ: 1450
  }, {
    maxInstances: 1000,
    maxUniqueAssets: 32,
    maxSpeciesPerZone: 16
  });
  assert.ok(plan.instanceCount > 0);
  assert.ok(plan.instances.every(item =>
    !["fern_cluster", "shrub_02", "shrub_03"].includes(item.assetId)
  ));
  assert.ok(plan.instances.some(item => item.assetId.startsWith("fern_02_")));
});



test("Ranger clearing diagnostics separate candidate generation, region rejection and cross-zone limits", () => {
  const ring = ANCIENT_FOREST_PLACEMENT_ZONES.find(zone =>
    zone.id === "ranger-clearing-canopy-ring"
  );
  const bounds = {
    minX: ring.center[0] - ring.radius,
    maxX: ring.center[0] + ring.radius,
    minZ: ring.center[1] - ring.radius,
    maxZ: ring.center[1] + ring.radius
  };
  const options = {
    maxInstances: 420,
    maxUniqueAssets: 16,
    maxSpeciesPerZone: 16,
    includeDiagnostics: true
  };
  const first = getAncientForestInstancePlan(bounds, options);
  const second = getAncientForestInstancePlan(bounds, options);
  assert.deepEqual(first.diagnostics, second.diagnostics,
    "diagnostic counters must remain deterministic and must not alter placement");
  const report = first.diagnostics.find(item => item.zoneId === ring.id);
  assert.ok(report, "the canopy ring must expose a diagnostic report");
  console.log("RANGER_CLEARING_CANOPY_DIAGNOSTICS " + JSON.stringify(report));
  assert.equal(report.accepted, first.instances.filter(item => item.zoneId === ring.id).length);
  assert.equal(report.acceptedWithin85m,
    first.instances.filter(item => item.zoneId === ring.id &&
      Math.hypot(item.x - ring.center[0], item.z - ring.center[1]) <= 85).length);
  assert.equal(report.generation.accepted, report.generation.roleAccepted.canopy);
  assert.equal(report.generation.attempts,
    report.generation.outsideForest + report.generation.heroSiteExcluded +
    report.generation.invalidTerrain + report.generation.withinZoneSpacing +
    report.generation.accepted);
  assert.equal(
    Object.values(report.generation.radialAttempts).reduce((sum, value) => sum + value, 0),
    report.generation.attempts,
    "radial candidate bins must account for every generated attempt"
  );
  assert.equal(
    Object.values(report.generation.radialWithinZoneSpacing).reduce((sum, value) => sum + value, 0),
    report.generation.withinZoneSpacing,
    "within-zone spacing rejections must be attributable to a radial band"
  );
  assert.equal(
    Object.values(report.crossZoneSpacingRejectedRadial).reduce((sum, value) => sum + value, 0),
    report.crossZoneSpacingRejected,
    "cross-zone spacing rejections must be attributable to a radial band"
  );
  assert.equal(report.acceptedRadial.near85, report.acceptedWithin85m);
  assert.equal(first.diagnostics.some(item => item.crossZoneSpacingRejected > 0), true,
    "the report must distinguish cross-zone spacing pressure when it occurs");
});

test("overlapping forest zones are accepted in authored priority order", () => {
  const ring = ANCIENT_FOREST_PLACEMENT_ZONES.find(zone =>
    zone.id === "ranger-clearing-canopy-ring"
  );
  const bounds = {
    minX: ring.center[0] - ring.radius,
    maxX: ring.center[0] + ring.radius,
    minZ: ring.center[1] - ring.radius,
    maxZ: ring.center[1] + ring.radius
  };
  const plan = getAncientForestInstancePlan(bounds, {
    maxInstances: 1000,
    maxUniqueAssets: 24,
    maxSpeciesPerZone: 16,
    includeDiagnostics: true
  });
  const ids = plan.diagnostics.map(report => report.zoneId);
  assert.ok(ids.indexOf("ranger-clearing-canopy-ring") < ids.indexOf("ranger-clearing"),
    "the high-priority mature canopy must claim shared space before the lower-priority camp layer");
  assert.ok(ids.indexOf("ranger-clearing-understory-ring") < ids.indexOf("ranger-clearing"),
    "the authored clearing-edge understory must retain its priority over the camp ground layer");
});

test("small chunk caps preserve canopy, understory and clearing-layer representation", () => {
  const ring = ANCIENT_FOREST_PLACEMENT_ZONES.find(zone =>
    zone.id === "ranger-clearing-canopy-ring"
  );
  const bounds = {
    minX: ring.center[0] - ring.radius,
    maxX: ring.center[0] + ring.radius,
    minZ: ring.center[1] - ring.radius,
    maxZ: ring.center[1] + ring.radius
  };
  const plan = getAncientForestInstancePlan(bounds, {
    maxInstances: 64,
    maxUniqueAssets: 24,
    maxSpeciesPerZone: 16,
    includeDiagnostics: true
  });
  const accepted = new Set(plan.instances.map(instance => instance.zoneId));
  assert.ok(accepted.has("ranger-clearing-canopy-ring"),
    "the priority canopy should retain representation under a bounded chunk cap");
  assert.ok(accepted.has("ranger-clearing-understory-ring"),
    "the forest floor should not be starved by the canopy zone");
  assert.ok(accepted.has("ranger-clearing"),
    "the clearing's authored ground layer should retain representation");
  assert.ok(plan.instanceCount <= 64);
  assert.ok(plan.diagnostics.find(item => item.zoneId === "ranger-clearing-canopy-ring").accepted > 0);
});

test("Ranger's Clearing has a mature canopy ring while its central meadow stays open", () => {
  const ring = ANCIENT_FOREST_PLACEMENT_ZONES.find(zone =>
    zone.id === "ranger-clearing-canopy-ring"
  );
  assert.ok(ring);
  assert.ok(ring.innerRadius >= 24, "the mature canopy should preserve a walkable central meadow without leaving a huge empty halo");
  const bounds = {
    minX: ring.center[0] - ring.radius,
    maxX: ring.center[0] + ring.radius,
    minZ: ring.center[1] - ring.radius,
    maxZ: ring.center[1] + ring.radius
  };
  const plan = getAncientForestInstancePlan(bounds, {
    maxInstances: 420,
    maxUniqueAssets: 16,
    maxSpeciesPerZone: 16
  });
  const ringInstances = plan.instances.filter(instance =>
    instance.zoneId === "ranger-clearing-canopy-ring"
  );
  const canopy = ringInstances.filter(instance => instance.role === "canopy");
  assert.ok(ringInstances.length >= 80);
  assert.ok(canopy.length >= 160,
    `the clearing edge needs a dense mature-tree population; found ${canopy.length} canopy instances from ${ringInstances.length} ring instances`);
  const nearCanopy = canopy.filter(instance =>
    Math.hypot(instance.x - ring.center[0], instance.z - ring.center[1]) <= 85
  );
  assert.ok(nearCanopy.length >= 80,
    `mature trees must visibly frame the clearing at playable distance; found ${nearCanopy.length} within 85 m`);
  assert.ok(ring.radialBias >= 1,
    "the clearing-edge canopy should retain a broad outer-woodland distribution");
  assert.equal(ring.radialBandRadius, 85,
    "the near woodland frame should have an explicit, measurable outer radius");
  assert.ok(ring.radialBandShare >= 0.55 && ring.radialBandShare <= 0.65,
    "the near frame should receive a bounded candidate share rather than relying on a global spacing reduction");
  assert.ok(ringInstances.every(instance => instance.role === "canopy"),
    "the mature canopy ring must use only full-sized tree models");
  const understoryRing = ANCIENT_FOREST_PLACEMENT_ZONES.find(zone =>
    zone.id === "ranger-clearing-understory-ring"
  );
  assert.ok(understoryRing, "the clearing edge needs its own layered understory zone");
  const layeredPlan = getAncientForestInstancePlan({
    minX: understoryRing.center[0] - understoryRing.radius,
    maxX: understoryRing.center[0] + understoryRing.radius,
    minZ: understoryRing.center[1] - understoryRing.radius,
    maxZ: understoryRing.center[1] + understoryRing.radius
  }, { maxInstances: 520, maxUniqueAssets: 18, maxSpeciesPerZone: 16 });
  const layers = layeredPlan.instances.filter(instance =>
    instance.zoneId === "ranger-clearing-understory-ring"
  );
  assert.ok(layers.length >= 100,
    "the mature canopy should be backed by a dense, separate forest-floor layer");
  assert.ok(layers.some(instance => instance.role === "understory"));
  assert.ok(layers.some(instance => instance.role === "groundcover"));
  assert.ok(ringInstances.every(instance =>
    Math.hypot(instance.x - ring.center[0], instance.z - ring.center[1]) >= ring.innerRadius
  ), "the canopy ring must not plant inside the open clearing");
  assert.ok(new Set(canopy.map(instance => instance.assetId)).size >= 2,
    "the canopy ring should mix more than one reviewed mature-tree model");
  assert.ok(canopy.every(instance =>
    ["tevy_plane_tree", "tevy_sugar_maple", "tevy_aspen", "tevy_european_beech", "tevy_scots_pine", "tevy_norway_spruce"].includes(instance.assetId)
  ));
});
