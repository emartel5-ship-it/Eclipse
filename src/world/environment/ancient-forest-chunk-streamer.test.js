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
