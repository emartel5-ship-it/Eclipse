import test from "node:test";
import assert from "node:assert/strict";
import { Group } from "three";
import { buildWorldTerrainChunkPlan } from "./world-terrain-chunk-plan.js";
import { createWorldTerrainRuntime, getWorldTerrainChunkSampleSpacing, selectWorldTerrainChunks } from "./world-terrain-runtime.js";
import { getAllTerrainMaterialDefinitions } from "./terrain-material-library.js";

test("terrain LOD keeps the player chunk detailed and reduces work in surrounding rings", () => {
  const chunk = {
    bounds: { minX: 0, maxX: 256, minZ: 0, maxZ: 256 }
  };
  assert.equal(getWorldTerrainChunkSampleSpacing(chunk, 128, 128, {
    baseSpacing: 4, chunkSize: 256
  }), 4);
  assert.equal(getWorldTerrainChunkSampleSpacing(chunk, 300, 128, {
    baseSpacing: 4, chunkSize: 256
  }), 8);
  assert.equal(getWorldTerrainChunkSampleSpacing(chunk, 600, 128, {
    baseSpacing: 4, chunkSize: 256
  }), 16);
  for (const spacing of [4, 8, 16]) {
    assert.equal(256 % spacing, 0,
      "each LOD must share the same world-aligned chunk boundaries");
  }
});

test("terrain runtime selects a bounded nearest-first window around the player", () => {
  const plan = buildWorldTerrainChunkPlan();
  const selected = selectWorldTerrainChunks(plan, -1120, 520, { radius: 1, maxChunks: 12 });
  assert.ok(selected.length > 0);
  assert.ok(selected.length <= 12);
  assert.equal(new Set(selected.map(chunk => chunk.id)).size, selected.length);
  const distances = selected.map(chunk => {
    const dx = Math.max(chunk.bounds.minX - -1120, 0, -1120 - chunk.bounds.maxX);
    const dz = Math.max(chunk.bounds.minZ - 520, 0, 520 - chunk.bounds.maxZ);
    return dx * dx + dz * dz;
  });
  assert.deepEqual(distances, [...distances].sort((a, b) => a - b));
});

test("terrain runtime selection stays within the authored chunk window", () => {
  const plan = buildWorldTerrainChunkPlan();
  const selected = selectWorldTerrainChunks(plan, 1400, -1200, { radius: 0, maxChunks: 8 });
  assert.ok(selected.length > 0);
  const col = Math.floor((1400 - plan.worldBounds.minX) / plan.chunkSize);
  const row = Math.floor((-1200 - plan.worldBounds.minZ) / plan.chunkSize);
  assert.ok(selected.every(chunk => chunk.column === col && chunk.row === row));
});

test("expanded world view can select a bounded two-ring terrain window", () => {
  const plan = buildWorldTerrainChunkPlan();
  const worldX = -1120;
  const worldZ = 520;
  const radius = 2;
  const maxChunks = 25;
  const selected = selectWorldTerrainChunks(plan, worldX, worldZ, {
    radius,
    maxChunks
  });
  const column = Math.floor((worldX - plan.worldBounds.minX) / plan.chunkSize);
  const row = Math.floor((worldZ - plan.worldBounds.minZ) / plan.chunkSize);

  assert.ok(selected.length > 0);
  assert.ok(selected.length <= maxChunks);
  assert.ok(selected.every(chunk =>
    Math.abs(chunk.column - column) <= radius &&
    Math.abs(chunk.row - row) <= radius
  ));
  const distances = selected.map(chunk => {
    const dx = Math.max(chunk.bounds.minX - worldX, 0, worldX - chunk.bounds.maxX);
    const dz = Math.max(chunk.bounds.minZ - worldZ, 0, worldZ - chunk.bounds.maxZ);
    return dx * dx + dz * dz;
  });
  assert.deepEqual(distances, [...distances].sort((a, b) => a - b));
});

test("terrain runtime validates selection limits", () => {
  const plan = buildWorldTerrainChunkPlan();
  assert.throws(() => selectWorldTerrainChunks(plan, 0, 0, { radius: -1 }), /valid coordinates/);
  assert.throws(() => selectWorldTerrainChunks(plan, 0, 0, { maxChunks: 0 }), /valid coordinates/);
});


test("live terrain runtime loads imported PBR maps and disposes its owned textures", async () => {
  const textures = [];
  const textureLoader = {
    async loadAsync(url) {
      const texture = {
        url,
        wrapS: null,
        wrapT: null,
        colorSpace: null,
        needsUpdate: false,
        repeat: { x: 1, y: 1, set(x, y) { this.x = x; this.y = y; } },
        disposed: false,
        dispose() { this.disposed = true; }
      };
      textures.push(texture);
      return texture;
    }
  };
  const scene = new Group();
  const runtime = await createWorldTerrainRuntime(scene, {
    textureLoader,
    maxActiveChunks: 4
  });

  assert.equal(runtime.getStats().materialMode, "mixed");
  const definitions = getAllTerrainMaterialDefinitions();
  const expectedPbrCount = definitions.filter(item => item.textureStatus === "imported").length;
  const expectedFallbackCount = definitions.length - expectedPbrCount;
  assert.equal(runtime.getStats().pbrMaterialCount, expectedPbrCount);
  assert.equal(runtime.getStats().fallbackMaterialCount, expectedFallbackCount);
  assert.equal(runtime.getStats().fallbackMaterialIds.length, expectedFallbackCount);
  assert.ok(!runtime.getStats().fallbackMaterialIds.includes("highland-grass"));
  assert.ok(!runtime.getStats().fallbackMaterialIds.includes("forest-floor"));
  assert.equal(textures.length, runtime.getStats().pbrMaterialCount * 4);
  assert.ok(textures.every(texture => texture.wrapS !== null && texture.wrapT !== null));
  runtime.dispose();
  assert.ok(textures.every(texture => texture.disposed));
  assert.equal(runtime.getStats().disposed, true);
});


test("terrain runtime preserves available PBR surfaces when one imported set fails", async () => {
  const scene = new Group();
  const textureLoader = {
    async loadAsync(url) {
      if (url.includes("/mossy-soil/")) throw new Error("missing moss albedo");
      return {
        wrapS: null,
        wrapT: null,
        colorSpace: null,
        needsUpdate: false,
        repeat: { set() {} },
        dispose() {}
      };
    }
  };
  const runtime = await createWorldTerrainRuntime(scene, {
    textureLoader,
    maxActiveChunks: 4
  });
  const stats = runtime.getStats();
  assert.equal(stats.materialMode, "mixed");
  const definitions = getAllTerrainMaterialDefinitions();
  const importedCount = definitions.filter(item => item.textureStatus === "imported").length;
  const fallbackCount = definitions.length - importedCount;
  assert.equal(stats.pbrMaterialCount, importedCount - 1);
  assert.equal(stats.fallbackMaterialCount, fallbackCount + 1);
  assert.equal(stats.failedTextureSets.length, 1);
  assert.equal(stats.failedTextureSets[0].id, "forest-moss");
  assert.ok(stats.fallbackMaterialIds.includes("forest-moss"));
  assert.ok(!stats.fallbackMaterialIds.includes("highland-grass"));
  runtime.dispose();
});

test("terrain runtime rejects unsafe streaming limits before allocating materials", async () => {
  const scene = new Group();
  await assert.rejects(
    createWorldTerrainRuntime(scene, { radius: -1 }),
    /chunk radius must be an integer from 0 to 4/
  );
  await assert.rejects(
    createWorldTerrainRuntime(scene, { radius: 5 }),
    /chunk radius must be an integer from 0 to 4/
  );
  await assert.rejects(
    createWorldTerrainRuntime(scene, { maxActiveChunks: 65 }),
    /active chunk limit must be an integer from 1 to 64/
  );
});

test("streamed terrain chunks dispose their private blend materials when unloaded", async () => {
  const scene = new Group();
  const runtime = await createWorldTerrainRuntime(scene, {
    radius: 0,
    maxActiveChunks: 4
  });

  runtime.update(-760, 1155);
  const forestMesh = scene.children.find(mesh =>
    mesh.userData.regionId === "ancient-forest"
  );
  assert.ok(forestMesh, "Forest chunk should be generated");
  const blendMaterials = forestMesh.userData.terrainBlendMaterials;
  assert.ok(blendMaterials.length > 0, "Forest chunk should own blend variants");

  let disposedBlendCount = 0;
  for (const material of blendMaterials) {
    material.addEventListener("dispose", () => disposedBlendCount++);
  }

  runtime.update(1400, -1200);
  assert.equal(scene.children.includes(forestMesh), false);
  assert.equal(disposedBlendCount, blendMaterials.length);
  runtime.dispose();
});

test("terrain runtime rejects invalid player coordinates without clearing loaded chunks", async () => {
  const scene = new Group();
  const runtime = await createWorldTerrainRuntime(scene, { maxActiveChunks: 4 });
  runtime.update(-1120, 520);
  const before = runtime.getStats();
  assert.throws(() => runtime.update(Number.NaN, 520), /finite world coordinates/);
  assert.throws(() => runtime.update(-1120, Infinity), /finite world coordinates/);
  assert.deepEqual(runtime.getStats(), before);
  runtime.dispose();
});


test("the live terrain uses a 12 m mesh lattice in the Highlands and Forest", async () => {
  const scene = new Group();
  const runtime = await createWorldTerrainRuntime(scene, {
    sampleSpacing: 12,
    radius: 0,
    maxActiveChunks: 4
  });

  runtime.update(1400, -1200);
  const highlandsMesh = scene.children.find(mesh =>
    mesh.userData.regionId === "highlands"
  );
  assert.ok(highlandsMesh, "Highlands chunk should be generated");
  assert.equal(highlandsMesh.userData.sampleSpacing, 12);

  runtime.update(-1120, 520);
  const forestMesh = scene.children.find(mesh =>
    mesh.userData.regionId === "ancient-forest"
  );
  assert.ok(forestMesh, "Forest chunk should be generated");
  assert.equal(forestMesh.userData.sampleSpacing, 12);
  runtime.dispose();
});


test("terrain runtime bounds and reports its shared cross-chunk sample cache", async () => {
  const scene = new Group();
  const runtime = await createWorldTerrainRuntime(scene, {
    radius: 0,
    maxActiveChunks: 4,
    sampleCacheEntries: 512
  });
  const initial = runtime.getStats().terrainSampleCache;
  assert.equal(initial.entries, 0);
  assert.equal(initial.maxEntries, 512);
  runtime.update(-1120, 520);
  const afterFirstChunk = runtime.getStats().terrainSampleCache;
  assert.ok(afterFirstChunk.entries > 0);
  assert.ok(afterFirstChunk.entries <= 512);
  runtime.update(-900, 520);
  const afterNeighbour = runtime.getStats().terrainSampleCache;
  assert.ok(afterNeighbour.entries <= 512);
  assert.ok(afterNeighbour.misses >= afterFirstChunk.misses);
  runtime.dispose();
  assert.equal(runtime.getStats().terrainSampleCache.entries, 0);
});

test("terrain runtime rejects unsafe shared sample-cache capacities", async () => {
  const scene = new Group();
  await assert.rejects(
    createWorldTerrainRuntime(scene, { sampleCacheEntries: 64 }),
    /sample cache must contain/
  );
});


test("live chunk generation exposes deterministic per-build timing diagnostics", async () => {
  const scene = new Group();
  let clock = 0;
  const runtime = await createWorldTerrainRuntime(scene, {
    radius: 1,
    maxActiveChunks: 4,
    now: () => {
      const value = clock;
      clock += 2;
      return value;
    },
    chunkBuildIntervalMs: 0
  });

  const initial = runtime.getStats();
  assert.equal(initial.chunkBuildCount, 0);
  assert.equal(initial.averageChunkBuildMs, 0);

  runtime.update(-1120, 520);
  const afterBuild = runtime.getStats();
  assert.ok(afterBuild.distantViewChunks > 0,
    "the current player view should expose a bounded distant-shell readiness window");
  assert.equal(
    afterBuild.distantViewBuiltChunks + afterBuild.distantViewQueuedChunks +
      afterBuild.distantViewFailedChunks,
    afterBuild.distantViewChunks,
    "player-view distant-shell accounting must cover every intersecting chunk"
  );
  assert.equal(afterBuild.chunkBuildCount, 1,
    "one update must build at most one chunk to cap synchronous frame work");
  assert.equal(afterBuild.lastChunkBuildMs, 2);
  assert.equal(afterBuild.averageChunkBuildMs, 2);
  assert.equal(afterBuild.maxChunkBuildMs, 2);
  assert.ok(afterBuild.loadedChunks <= afterBuild.maxActiveChunks);

  runtime.update(-1120, 520);
  assert.equal(runtime.getStats().chunkBuildCount, 2,
    "queued chunks should progress one per update rather than burst-building");
  runtime.dispose();
});

test("live terrain runtime rejects an invalid timing hook", async () => {
  await assert.rejects(
    createWorldTerrainRuntime(new Group(), { now: null }),
    /requires a timing function/
  );
});

test("the default streamed world uses a consistent 16 m terrain lattice in all four biomes", async () => {
  const scene = new Group();
  const runtime = await createWorldTerrainRuntime(scene, {
    radius: 0,
    // The runtime's production default is 12 active chunks. Keep this test
    // on that capacity so a biome's owning surface is not crowded out by
    // overlapping neighbouring chunks at the same world coordinate.
    maxActiveChunks: 12,
    // This test advances across four biomes synchronously. Disable the
    // production frame-pacing interval so each explicit update can build
    // its selected chunk; LOD spacing is the behavior under test here.
    chunkBuildIntervalMs: 0
  });
  const biomeSamples = [
    { regionId: "ancient-forest", x: -1120, z: 520 },
    { regionId: "highlands", x: 1400, z: -1200 },
    { regionId: "forgotten-kingdom", x: 720, z: 780 },
    { regionId: "eclipse-sanctuary", x: -880, z: -1210 }
  ];

  for (const sample of biomeSamples) {
    // The runtime intentionally builds at most one near or distant chunk per
    // update. A biome cell can contain several intersecting region chunks, so
    // advance the same player position until its owning near chunk is built.
    // This tests the production pacing contract instead of assuming the
    // desired region chunk is always first in the deterministic queue.
    let mesh = null;
    const initialStats = runtime.update(sample.x, sample.z);
    const buildAttempts = Math.max(1, initialStats.desiredChunks);
    for (let attempt = 0; attempt < buildAttempts && !mesh; attempt++) {
      if (attempt > 0) runtime.update(sample.x, sample.z);
      mesh = scene.children.find(child =>
        child.userData.regionId === sample.regionId &&
        child.userData.worldDetailLevel === "near"
      );
    }
    assert.ok(mesh, sample.regionId + " chunk should be generated within its desired queue");
    assert.equal(mesh.userData.sampleSpacing, 16, sample.regionId);
  }

  runtime.dispose();
});


test("distant terrain shell starts filling before the nearby detail queue is empty", async () => {
  const scene = new Group();
  const runtime = await createWorldTerrainRuntime(scene, {
    sampleSpacing: 16,
    radius: 1,
    maxActiveChunks: 64,
    chunkBuildIntervalMs: 0
  });

  for (let attempt = 0; attempt < 4; attempt++) {
    runtime.update(-1120, 520);
  }
  const stats = runtime.getStats();
  assert.ok(stats.distantBuiltChunks > 0,
    "the coarse 4 km shell should begin loading while nearby detail is still queued");
  assert.ok(stats.queuedChunks > 0,
    "the test should observe shell loading before all nearby chunks finish");
  runtime.dispose();
});

test("live world keeps a coarse authored ground shell beneath the detailed player window", async () => {
  const scene = new Group();
  const runtime = await createWorldTerrainRuntime(scene, {
    sampleSpacing: 8,
    radius: 0,
    maxActiveChunks: 1,
    chunkBuildIntervalMs: 0
  });

  const surfaceRegions = new Set(
    runtime.plan.chunks
      .filter(chunk => !chunk.transitionOnly)
      .map(chunk => chunk.regionId)
  );
  for (const regionId of [
    "ancient-forest",
    "highlands",
    "forgotten-kingdom",
    "eclipse-sanctuary"
  ]) {
    assert.ok(surfaceRegions.has(regionId), "Distant world plan must include " + regionId);
  }

  for (let attempt = 0;
       attempt < runtime.plan.chunks.length + 2 &&
       !runtime.getStats().distantTerrainComplete;
       attempt++) {
    runtime.update(-1120, 520);
  }
  const stats = runtime.getStats();
  assert.equal(stats.distantTerrainComplete, true,
    "Every planned chunk across the four surface biomes should build for the distant ground shell");
  assert.ok(stats.distantBuiltChunks > 0);
  assert.ok(stats.distantLoadedChunks > 0);
  assert.equal(stats.distantQueuedChunks, 0);
  const nearMesh = scene.children.find(mesh =>
    mesh.userData.worldDetailLevel === "near"
  );
  assert.ok(nearMesh, "Player window should still build detailed terrain");
  const overlappingDistantMesh = scene.children.find(mesh =>
    mesh.userData.worldDetailLevel === "distant" &&
    mesh.userData.worldChunkId === nearMesh.userData.worldChunkId
  );
  assert.equal(overlappingDistantMesh, undefined,
    "Detailed terrain must replace its distant counterpart without z-fighting");

  runtime.dispose();
  assert.equal(scene.children.length, 0);
});


test("the live runtime builds walkable world-fill terrain at the outer 4 km boundary", async () => {
  const scene = new Group();
  const runtime = await createWorldTerrainRuntime(scene, {
    sampleSpacing: 8,
    radius: 0,
    maxActiveChunks: 64
  });

  runtime.update(-1900, -1900);
  const fillMesh = scene.children.find(mesh =>
    mesh.userData.worldDetailLevel === "near" &&
    mesh.userData.worldChunkId === "world-fill:0:0"
  );
  assert.ok(fillMesh, "outer north-west world edge should render a real fill mesh");
  assert.ok(fillMesh.geometry.getAttribute("position").count > 0);
  assert.equal(fillMesh.userData.regionId, "world-fill");
  runtime.dispose();
  assert.equal(scene.children.length, 0);
});

test("live runtime can stream walkable world-fill meshes in all four outer quadrants", async () => {
  const scene = new Group();
  const runtime = await createWorldTerrainRuntime(scene, {
    sampleSpacing: 8,
    radius: 0,
    maxActiveChunks: 64,
    chunkBuildIntervalMs: 0
  });
  const corners = [
    { x: -1900, z: -1900, id: "world-fill:0:0", label: "north-west" },
    { x: 1900, z: -1900, id: "world-fill:15:0", label: "north-east" },
    { x: -1900, z: 1900, id: "world-fill:0:15", label: "south-west" },
    { x: 1900, z: 1900, id: "world-fill:15:15", label: "south-east" }
  ];

  for (const corner of corners) {
    let fillMesh = scene.children.find(mesh =>
      mesh.userData.worldDetailLevel === "near" &&
      mesh.userData.worldChunkId === corner.id
    );
    for (let attempt = 0; attempt < 64 && !fillMesh; attempt++) {
      runtime.update(corner.x, corner.z);
      fillMesh = scene.children.find(mesh =>
        mesh.userData.worldDetailLevel === "near" &&
        mesh.userData.worldChunkId === corner.id
      );
    }
    assert.ok(fillMesh, corner.label + " outer world-fill mesh should stream");
    assert.ok(fillMesh.geometry.getAttribute("position").count > 0);
    assert.equal(fillMesh.userData.regionId, "world-fill");
  }

  runtime.dispose();
  assert.equal(scene.children.length, 0);
});
