import test from "node:test";
import assert from "node:assert/strict";
import { Group } from "three";
import { createAncientForestChunkStreamer } from "./ancient-forest-chunk-streamer.js";

function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}

function disposableChunk() {
  return { disposed: 0, dispose() { this.disposed++; } };
}

test("streamer deduplicates concurrent requests for the same chunk", async () => {
  const scene = new Group();
  const gate = deferred();
  const chunk = disposableChunk();
  let calls = 0;
  const streamer = createAncientForestChunkStreamer(scene, {
    loadChunk: async (_scene, _bounds, { signal }) => {
      calls++;
      assert.equal(signal.aborted, false);
      await gate.promise;
      return chunk;
    }
  });

  const first = streamer.load("0:0", {});
  const second = streamer.load("0:0", {});
  assert.equal(streamer.getStats().pendingChunks, 1);
  gate.resolve();
  assert.equal(await first, chunk);
  assert.equal(await second, chunk);
  assert.equal(calls, 1);
  assert.deepEqual(streamer.getStats(), {
    loadedChunks: 1, pendingChunks: 0, activeChunks: 1,
    maxActiveChunks: 9, disposed: false
  });
});

test("unloading a pending chunk cancels it and disposes any late result", async () => {
  const gate = deferred();
  const chunk = disposableChunk();
  let observedSignal;
  const streamer = createAncientForestChunkStreamer(new Group(), {
    loadChunk: async (_scene, _bounds, { signal }) => {
      observedSignal = signal;
      await gate.promise;
      return chunk;
    }
  });

  const pending = streamer.load("1:2", {});
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(streamer.unload("1:2"), true);
  assert.equal(observedSignal.aborted, true);
  gate.resolve();
  await assert.rejects(pending, error => error.name === "AbortError");
  assert.equal(chunk.disposed, 1);
  assert.equal(streamer.getStats().activeChunks, 0);
});

test("streamer enforces capacity and unloads loaded chunks exactly once", async () => {
  const chunks = [];
  const streamer = createAncientForestChunkStreamer(new Group(), {
    maxActiveChunks: 1,
    loadChunk: async () => {
      const chunk = disposableChunk();
      chunks.push(chunk);
      return chunk;
    }
  });

  await streamer.load("a", {});
  await assert.rejects(streamer.load("b", {}), /limit reached/);
  assert.equal(streamer.unload("a"), true);
  assert.equal(streamer.unload("a"), false);
  assert.equal(chunks[0].disposed, 1);
});

test("disposing streamer cancels pending and disposes loaded chunks", async () => {
  const gate = deferred();
  const late = disposableChunk();
  const loaded = disposableChunk();
  let signal;
  const streamer = createAncientForestChunkStreamer(new Group(), {
    maxActiveChunks: 2,
    loadChunk: async (_scene, bounds, options) => {
      if (bounds.kind === "slow") {
        signal = options.signal;
        await gate.promise;
        return late;
      }
      return loaded;
    }
  });

  await streamer.load("ready", { kind: "fast" });
  const pending = streamer.load("slow", { kind: "slow" });
  await new Promise(resolve => setImmediate(resolve));
  streamer.dispose();
  streamer.dispose();
  assert.equal(signal.aborted, true);
  assert.equal(loaded.disposed, 1);
  gate.resolve();
  await assert.rejects(pending, error => error.name === "AbortError");
  assert.equal(late.disposed, 1);
  assert.equal(streamer.getStats().disposed, true);
  assert.throws(() => streamer.load("after", {}), /disposed/);
});


test("updateAround loads a bounded 3x3 window and shifts it with player movement", async () => {
  const requested = new Map();
  const chunks = new Map();
  const streamer = createAncientForestChunkStreamer(new Group(), {
    maxActiveChunks: 9,
    loadChunk: async (_scene, bounds) => {
      const key = Math.floor(bounds.minX / 256) + ":" + Math.floor(bounds.minZ / 256);
      requested.set(key, bounds);
      const chunk = disposableChunk();
      chunks.set(key, chunk);
      return chunk;
    }
  });
  const worldBounds = { minX: 0, maxX: 1280, minZ: 0, maxZ: 1280 };

  const first = await streamer.updateAround(640, 640, { chunkSize: 256, radius: 1, worldBounds });
  assert.equal(first.desiredChunkKeys.length, 9);
  assert.equal(streamer.getStats().loadedChunks, 9);
  assert.equal(requested.get("2:2").minX, 512);
  assert.equal(requested.get("2:2").maxX, 768);

  const moved = await streamer.updateAround(896, 640, { chunkSize: 256, radius: 1, worldBounds });
  assert.equal(moved.desiredChunkKeys.length, 9);
  assert.equal(streamer.getStats().loadedChunks, 9);
  assert.equal(chunks.get("1:1").disposed, 1);
  assert.equal(chunks.get("4:1").disposed, 0);
  assert.equal(moved.desiredChunkKeys.includes("4:2"), true);
  assert.equal(moved.desiredChunkKeys.includes("1:2"), false);
  streamer.dispose();
});

test("updateAround clips its window at world edges and unloads everything outside bounds", async () => {
  const requested = [];
  const streamer = createAncientForestChunkStreamer(new Group(), {
    loadChunk: async (_scene, bounds) => {
      requested.push(bounds);
      return disposableChunk();
    }
  });
  const worldBounds = { minX: -100, maxX: 500, minZ: -100, maxZ: 500 };
  const edge = await streamer.updateAround(-90, -90, {
    chunkSize: 200,
    radius: 1,
    worldBounds
  });
  assert.equal(edge.desiredChunkKeys.length, 4);
  assert.ok(requested.every(bounds =>
    bounds.minX >= -100 && bounds.maxX <= 500 &&
    bounds.minZ >= -100 && bounds.maxZ <= 500
  ));

  const outside = await streamer.updateAround(900, 900, {
    chunkSize: 200,
    radius: 1,
    worldBounds
  });
  assert.equal(outside.desiredChunkKeys.length, 0);
  assert.equal(streamer.getStats().activeChunks, 0);
});

test("updateAround validates window capacity and world coordinates", async () => {
  const streamer = createAncientForestChunkStreamer(new Group(), { maxActiveChunks: 4, loadChunk: async () => disposableChunk() });
  const worldBounds = { minX: 0, maxX: 1000, minZ: 0, maxZ: 1000 };
  await assert.rejects(
    streamer.updateAround(500, 500, { chunkSize: 100, radius: 1, worldBounds }),
    /limit is smaller/
  );
  await assert.rejects(
    streamer.updateAround(NaN, 500, { chunkSize: 100, radius: 0, worldBounds }),
    /finite world coordinates/
  );
  streamer.dispose();
});
