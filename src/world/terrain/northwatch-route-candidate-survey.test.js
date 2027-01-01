import test from "node:test";
import assert from "node:assert/strict";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";

test("survey a traversable Northwatch route candidate", () => {
  const minX = 400, maxX = 1300, minZ = -1740, maxZ = -700, step = 20;
  const columns = Math.round((maxX - minX) / step) + 1;
  const rows = Math.round((maxZ - minZ) / step) + 1;
  const count = columns * rows;
  const heights = new Float64Array(count);
  const valid = new Uint8Array(count);
  const indexOf = (ix, iz) => iz * columns + ix;
  for (let iz = 0; iz < rows; iz++) for (let ix = 0; ix < columns; ix++) {
    const x = minX + ix * step, z = minZ + iz * step;
    const s = sampleFixedTerrainAt(x, z);
    const i = indexOf(ix, iz);
    if (s?.regionId === "highlands" && Number.isFinite(s.terrainHeight)) {
      valid[i] = 1; heights[i] = s.terrainHeight;
    }
  }
  const startX = Math.round((520 - minX) / step);
  const startZ = Math.round((-780 - minZ) / step);
  const endX = Math.round((1120 - minX) / step);
  const endZ = Math.round((-1520 - minZ) / step);
  const start = indexOf(startX, startZ), goal = indexOf(endX, endZ);
  const parent = new Int32Array(count); parent.fill(-1);
  const seen = new Uint8Array(count);
  const queue = new Int32Array(count); let head = 0, tail = 0;
  queue[tail++] = start; seen[start] = 1;
  const dirs = [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];
  while (head < tail && !seen[goal]) {
    const current = queue[head++], ix = current % columns, iz = Math.floor(current / columns);
    for (const [dx,dz] of dirs) {
      const nx = ix + dx, nz = iz + dz;
      if (nx < 0 || nx >= columns || nz < 0 || nz >= rows) continue;
      const next = indexOf(nx,nz);
      if (seen[next] || !valid[next]) continue;
      const distance = step * Math.hypot(dx,dz);
      if (Math.abs(heights[next] - heights[current]) / distance > 0.65) continue;
      seen[next] = 1; parent[next] = current; queue[tail++] = next;
    }
  }
  assert.ok(seen[goal], "a connected route under 65% grade should exist");
  const path = [];
  for (let node = goal; node !== -1; node = parent[node]) {
    const ix = node % columns, iz = Math.floor(node / columns);
    path.push([minX + ix * step, minZ + iz * step]);
  }
  path.reverse();
  console.log("NORTHWATCH_CANDIDATE " + JSON.stringify(path));
  assert.ok(path.length > 2);
});
