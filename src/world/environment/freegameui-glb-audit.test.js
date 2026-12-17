import test from "node:test";
import assert from "node:assert/strict";
import { inspectGlbContainer } from "./freegameui-glb-audit.js";

function makeGlb(document) {
  const json = Buffer.from(JSON.stringify(document));
  const paddedLength = Math.ceil(json.length / 4) * 4;
  const totalLength = 12 + 8 + paddedLength;
  const bytes = Buffer.alloc(totalLength, 0x20);
  bytes.writeUInt32LE(0x46546c67, 0);
  bytes.writeUInt32LE(2, 4);
  bytes.writeUInt32LE(totalLength, 8);
  bytes.writeUInt32LE(paddedLength, 12);
  bytes.writeUInt32LE(0x4e4f534a, 16);
  json.copy(bytes, 20);
  return bytes;
}

test("GLB audit validates version, size, embedded assets and mesh statistics", () => {
  const bytes = makeGlb({
    asset: { version: "2.0" },
    scenes: [{ nodes: [0] }],
    nodes: [{ name: "Oak", mesh: 0 }, { name: "Beech", mesh: 1 }],
    meshes: [
      { primitives: [{ attributes: { POSITION: 0 } }] },
      { primitives: [{ indices: 1 }] }
    ],
    accessors: [{ count: 300 }, { count: 600 }],
    materials: [{}, {}],
    textures: [{}, {}],
    images: [{ bufferView: 0 }]
  });
  const result = inspectGlbContainer(bytes);
  assert.equal(result.version, 2);
  assert.equal(result.bytes, bytes.length);
  assert.equal(result.meshCount, 2);
  assert.equal(result.meshNodeCount, 2);
  assert.deepEqual(result.meshNodeNames, ["Oak", "Beech"]);
  assert.equal(result.materialCount, 2);
  assert.equal(result.textureCount, 2);
  assert.equal(result.triangleCount, 300);
  assert.deepEqual(result.externalUris, []);
});

test("GLB audit rejects invalid magic, version, length and oversized input", () => {
  const bytes = makeGlb({ asset: { version: "2.0" } });
  const badMagic = Buffer.from(bytes);
  badMagic.writeUInt32LE(0, 0);
  assert.throws(() => inspectGlbContainer(badMagic), /magic/i);
  const badVersion = Buffer.from(bytes);
  badVersion.writeUInt32LE(1, 4);
  assert.throws(() => inspectGlbContainer(badVersion), /version/i);
  const badLength = Buffer.from(bytes);
  badLength.writeUInt32LE(bytes.length + 4, 8);
  assert.throws(() => inspectGlbContainer(badLength), /version/i);
  assert.throws(() => inspectGlbContainer(bytes, { maxBytes: 20 }), /range/i);
});

test("GLB audit reports external dependencies instead of silently accepting them", () => {
  const bytes = makeGlb({
    asset: { version: "2.0" },
    buffers: [{ uri: "geometry.bin", byteLength: 12 }],
    images: [{ uri: "leaf.png" }]
  });
  const result = inspectGlbContainer(bytes);
  assert.deepEqual(result.externalUris, ["geometry.bin", "leaf.png"]);
});
