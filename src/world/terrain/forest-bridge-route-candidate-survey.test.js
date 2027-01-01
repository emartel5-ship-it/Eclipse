import test from "node:test";
import assert from "node:assert/strict";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";

test("survey a gentle Forest-to-bridge road approach", () => {
  const minX=-660,maxX=-80,minZ=180,maxZ=900,step=20;
  const columns=Math.round((maxX-minX)/step)+1,rows=Math.round((maxZ-minZ)/step)+1;
  const count=columns*rows,heights=new Float64Array(count),valid=new Uint8Array(count);
  const idx=(x,z)=>z*columns+x;
  for(let iz=0;iz<rows;iz++)for(let ix=0;ix<columns;ix++){
    const s=sampleFixedTerrainAt(minX+ix*step,minZ+iz*step),i=idx(ix,iz);
    if(s?.regionId==="ancient-forest"&&Number.isFinite(s.terrainHeight)){valid[i]=1;heights[i]=s.terrainHeight;}
  }
  const sx=Math.round((-600-minX)/step),sz=Math.round((420-minZ)/step);
  const gx=Math.round((-120-minX)/step),gz=Math.round((260-minZ)/step);
  const start=idx(sx,sz),goal=idx(gx,gz),parent=new Int32Array(count);parent.fill(-1);
  const seen=new Uint8Array(count),queue=new Int32Array(count);let head=0,tail=0;
  queue[tail++]=start;seen[start]=1;
  const dirs=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];
  while(head<tail&&!seen[goal]){
    const cur=queue[head++],ix=cur%columns,iz=Math.floor(cur/columns);
    for(const [dx,dz] of dirs){
      const nx=ix+dx,nz=iz+dz;if(nx<0||nx>=columns||nz<0||nz>=rows)continue;
      const next=idx(nx,nz);if(seen[next]||!valid[next])continue;
      const distance=step*Math.hypot(dx,dz);
      if(Math.abs(heights[next]-heights[cur])/distance>0.25)continue;
      seen[next]=1;parent[next]=cur;queue[tail++]=next;
    }
  }
  assert.ok(seen[goal],"a gentle Forest bank route under 25% grade should exist");
  const path=[];for(let node=goal;node!==-1;node=parent[node]){
    path.push([minX+(node%columns)*step,minZ+Math.floor(node/columns)*step]);
  }
  path.reverse();console.log("FOREST_BRIDGE_CANDIDATE "+JSON.stringify(path));
});
