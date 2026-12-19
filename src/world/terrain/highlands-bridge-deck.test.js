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
    assert.equal(plank.uvs.length,plank.vertexCount*2);
    assert.ok(plank.uvs.every(Number.isFinite));
    assert.ok(Math.abs(Math.max(...plank.uvs.filter((_,index)=>index%2===0))-HIGHLANDS_BRIDGE_DECK.plankLength)<1e-9);
    assert.ok(Math.abs(Math.max(...plank.uvs.filter((_,index)=>index%2===1))-plank.width)<1e-6);
    assert.ok(Object.isFrozen(plank.uvs));
    assert.ok(plank.vertices.every(Number.isFinite));
    assert.ok(plank.normals.every(Number.isFinite));
    const topA = plank.vertices.slice(0, 3);
    const topB = plank.vertices.slice(6, 9);
    const topC = plank.vertices.slice(3, 6);
    const ab = topB.map((value, axis) => value - topA[axis]);
    const ac = topC.map((value, axis) => value - topA[axis]);
    assert.ok(ab[2] * ac[0] - ab[0] * ac[2] > 0,
      "timber top triangles must face upward");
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
      assert.equal(fastener.vertexCount,18);
      assert.equal(fastener.vertices.length,54);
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


test("bridge planks receive deterministic weathered-oak material variation",()=>{
  const first=buildHighlandsBridgeDeckData();
  const second=buildHighlandsBridgeDeckData();
  assert.ok(first&&second);
  assert.equal(first.plankCount,second.plankCount);
  for(let i=0;i<first.plankCount;i++) {
    const material=first.planks[i].material;
    const repeated=second.planks[i].material;
    assert.equal(material.materialId,"weathered-bridge-oak");
    assert.deepEqual(material,repeated);
    assert.equal(material.color.length,3);
    assert.equal(material.endGrainColor.length,3);
    assert.ok(material.color.every(value=>Number.isFinite(value)&&value>0&&value<1));
    assert.ok(material.endGrainColor.every(value=>Number.isFinite(value)&&value>0&&value<1));
    assert.ok(material.roughness>=0.82&&material.roughness<=0.95);
    assert.ok(material.grainScale>=3.5&&material.grainScale<=5.5);
    assert.ok(material.weathering>=0.12&&material.weathering<=0.40);
    assert.ok(Object.isFrozen(material));
    assert.ok(Object.isFrozen(material.color));
    assert.ok(Object.isFrozen(material.endGrainColor));
  }
  assert.ok(new Set(first.planks.map(plank=>plank.material.color.join(","))).size>1);
});


test("deck planks have stable grain paths in normalized texture space",()=>{
  const first=buildHighlandsBridgeDeckData();
  const second=buildHighlandsBridgeDeckData();
  assert.ok(first&&second);
  for(let i=0;i<first.plankCount;i++) {
    const lines=first.planks[i].grainLines;
    assert.equal(lines.length,3);
    assert.deepEqual(lines,second.planks[i].grainLines);
    for(const line of lines) {
      assert.equal(line.points.length,5);
      assert.ok(line.width>0&&line.width<0.02);
      assert.ok(line.contrast>0&&line.contrast<0.2);
      for(const [u,v] of line.points) {
        assert.ok(u>=0&&u<=1);
        assert.ok(v>=0&&v<=1);
      }
      assert.ok(Object.isFrozen(line));
      assert.ok(Object.isFrozen(line.points));
    }
    assert.ok(Object.isFrozen(lines));
  }
});
