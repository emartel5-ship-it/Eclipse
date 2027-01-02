import test from "node:test";
import assert from "node:assert/strict";
import { Group } from "three";
import { createWorldAmbientRuntime } from "./world-ambient-runtime.js";

test("ambient runtime exposes bounded particles, mist and birds and disposes cleanly",()=>{
  const scene=new Group();
  const runtime=createWorldAmbientRuntime(scene,{
    worldToScene:(x,z)=>({x,z}),
    worldHeightToSceneHeight:y=>y,
    particleCount:64,
    snowCount:32
  });
  assert.deepEqual(runtime.getStats(),{
    pollenParticles:64,snowParticles:32,birdCount:5,mistLayers:4
  });
  const stats=runtime.update(20,-30,610,3.5);
  assert.equal(stats.birdCount,5);
  assert.equal(scene.children.length,1);
  runtime.dispose();
  assert.equal(scene.children.length,0);
});
