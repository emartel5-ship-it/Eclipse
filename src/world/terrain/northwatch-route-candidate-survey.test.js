import test from "node:test";
import assert from "node:assert/strict";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";

test("survey a traversable Northwatch route candidate", () => {
  const minX = 400, maxX = 1300, minZ = -1740, maxZ = -700, step = 20;
  const columns = Math.round((maxX - minX) / step) + 1;
  const rows = Math.round((maxZ - minZ) / step) + 1;
  const count = columns * rows, heights = new Float64Array(count), valid = new Uint8Array(count);
  const indexOf = (ix, iz) => iz * columns + ix;
  for (let iz = 0; iz < rows; iz++) for (let ix = 0; ix < columns; ix++) {
    const s = sampleFixedTerrainAt(minX + ix * step, minZ + iz * step), i = indexOf(ix, iz);
    if (s?.regionId === "highlands" && Number.isFinite(s.terrainHeight)) { valid[i] = 1; heights[i] = s.terrainHeight; }
  }
  const start = indexOf(Math.round((520-minX)/step), Math.round((-780-minZ)/step));
  const goal = indexOf(Math.round((1120-minX)/step), Math.round((-1520-minZ)/step));
  const parent = new Int32Array(count); parent.fill(-1);
  const seen = new Uint8Array(count), queue = new Int32Array(count);
  let head = 0, tail = 0; queue[tail++] = start; seen[start] = 1;
  const dirs = [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];
  while (head < tail && !seen[goal]) {
    const cur = queue[head++], ix = cur % columns, iz = Math.floor(cur / columns);
    for (const [dx,dz] of dirs) {
      const nx=ix+dx,nz=iz+dz; if(nx<0||nx>=columns||nz<0||nz>=rows)continue;
      const next=indexOf(nx,nz); if(seen[next]||!valid[next])continue;
      const dist=step*Math.hypot(dx,dz);
      if(Math.abs(heights[next]-heights[cur])/dist>0.65)continue;
      seen[next]=1;parent[next]=cur;queue[tail++]=next;
    }
  }
  assert.ok(seen[goal],"a connected route under 65% grade should exist");
  const path=[]; for(let node=goal;node!==-1;node=parent[node]) {
    path.push([minX+(node%columns)*step,minZ+Math.floor(node/columns)*step]);
  }
  path.reverse(); console.log("NORTHWATCH_CANDIDATE "+JSON.stringify(path));
});
