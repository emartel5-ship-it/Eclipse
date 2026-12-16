import test from "node:test";
import assert from "node:assert/strict";
import { HIGHLANDS_BRIDGE_DECK, buildHighlandsBridgeDeckData } from "./highlands-bridge-deck.js";
import { buildHighlandsApproachSurfaceData } from "./highlands-approach-surface.js";

test("ravine bridge deck has evenly spaced individual timber plank meshes",()=>{
  const deck=buildHighlandsBridgeDeckData();
  assert.ok(deck);
  assert.ok(deck.plankCount>10);
  assert.equal(deck.planks.length,deck.plankCount);
  for(const plank of deck.planks) {
    assert.equal(plank.vertexCount,8);
    assert.equal(plank.triangleCount,12);
    assert.equal(plank.vertices.length,24);
    assert.equal(plank.indices.length,36);
    assert.equal(plank.normals.length,plank.vertices.length);
    assert.ok(plank.vertices.every(Number.isFinite));
    assert.ok(plank.normals.every(Number.isFinite));
    assert.ok(plank.indices.every(index=>index>=0&&index<plank.vertexCount));
    assert.ok(plank.width>3.5);
    assert.ok(Object.isFrozen(plank.vertices));
    assert.ok(Object.isFrozen(plank.indices));
    assert.ok(Object.isFrozen(plank.normals));
  }
  for(let i=1;i<deck.planks.length;i++) {
    const a=deck.planks[i-1].center,b=deck.planks[i].center;
    const gap=Math.hypot(b.x-a.x,b.z-a.z);
    assert.ok(Math.abs(gap-HIGHLANDS_BRIDGE_DECK.plankSpacing)<0.08);
  }
});

test("bridge deck rejects missing or bridge-free surface data",()=>{
  assert.equal(buildHighlandsBridgeDeckData(null),null);
  const surface=buildHighlandsApproachSurfaceData();
  const withoutBridge={...surface,sections:surface.sections.filter(section=>section.surface!=="bridge")};
  assert.equal(buildHighlandsBridgeDeckData(withoutBridge),null);
});


test("each timber plank has two compact 3D fastener heads",()=>{
  const deck=buildHighlandsBridgeDeckData();
  assert.ok(deck);
  for(const plank of deck.planks) {
    assert.equal(plank.fastenerCount,2);
    assert.equal(plank.fasteners.length,2);
    for(const fastener of plank.fasteners) {
      assert.equal(fastener.vertexCount,16);
      assert.equal(fastener.vertices.length,48);
      assert.equal(fastener.normals.length,fastener.vertices.length);
      assert.equal(fastener.indices.length,fastener.triangleCount*3);
      assert.ok(fastener.vertices.every(Number.isFinite));
      assert.ok(fastener.normals.every(Number.isFinite));
      assert.ok(fastener.indices.every(index=>index>=0&&index<fastener.vertexCount));
      assert.ok(fastener.radius<0.03);
      assert.ok(fastener.height>0);
      assert.ok(Object.isFrozen(fastener.vertices));
      assert.ok(Object.isFrozen(fastener.indices));
      assert.ok(Object.isFrozen(fastener.normals));
    }
    assert.ok(Object.isFrozen(plank.fasteners));
  }
});
