import test from "node:test";
import assert from "node:assert/strict";
import { Group } from "three";
import { createWorldPoiAndLakeRuntime } from "./world-poi-and-lakes.js";

test("world POI planner selects spaced flat sites and enclosed low basins", () => {
  const scene=new Group();
  const sampleSurface=(x,z)=>{
    const basin=Math.max(0,5-Math.hypot(x,z)*0.105);
    return {surfaceType:"terrain",surfaceHeight:100-basin+Math.sin(x*.012)*.18+Math.cos(z*.013)*.18};
  };
  const runtime=createWorldPoiAndLakeRuntime(scene,{
    sampleSurface,
    worldToScene:(x,z)=>({x,z}),
    worldHeightToSceneHeight:y=>y
  });
  const stats=runtime.getStats();
  assert.ok(stats.landmarkCount>=5 && stats.landmarkCount<=7);
  assert.ok(stats.lakeCount>=1 && stats.lakeCount<=3);
  assert.equal(scene.children.length,1);
  for(let i=0;i<stats.landmarkSites.length;i++){
    for(let j=i+1;j<stats.landmarkSites.length;j++){
      assert.ok(Math.hypot(stats.landmarkSites[i].x-stats.landmarkSites[j].x,
        stats.landmarkSites[i].z-stats.landmarkSites[j].z)>=470);
    }
  }
  runtime.dispose();
  assert.equal(scene.children.length,0);
});

test("world POI planner does not invent lakes where no enclosed basin exists",()=>{
  const scene=new Group();
  const runtime=createWorldPoiAndLakeRuntime(scene,{
    sampleSurface:()=>({surfaceType:"terrain",surfaceHeight:120}),
    worldToScene:(x,z)=>({x,z}),
    worldHeightToSceneHeight:y=>y
  });
  assert.equal(runtime.getStats().lakeCount,0);
  assert.ok(runtime.getStats().landmarkCount>=5);
  runtime.dispose();
});
