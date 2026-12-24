import test from "node:test";
import assert from "node:assert/strict";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";

const STEP = 20;
const X_MIN = 600;
const X_MAX = 1460;
const Z_MIN = -1700;
const Z_MAX = -1120;
const MAX_GRADE = 0.65;

function key(ix, iz) {
  return iz * (Math.round((X_MAX - X_MIN) / STEP) + 1) + ix;
}

function surveySummitCorridor() {
  const columns = Math.round((X_MAX - X_MIN) / STEP) + 1;
  const rows = Math.round((Z_MAX - Z_MIN) / STEP) + 1;
  const nodes = new Array(columns * rows);
  for (let iz = 0; iz < rows; iz++) {
    for (let ix = 0; ix < columns; ix++) {
      const x = X_MIN + ix * STEP;
      const z = Z_MIN + iz * STEP;
      const sample = sampleFixedTerrainAt(x, z);
      nodes[key(ix, iz)] = sample?.regionId === "highlands" &&
        Number.isFinite(sample.terrainHeight)
        ? { x, z, height: sample.terrainHeight }
        : null;
    }
  }

  const nearestNode = (x, z) => {
    let best = null;
    let bestDistance = Infinity;
    for (let iz = 0; iz < rows; iz++) {
      for (let ix = 0; ix < columns; ix++) {
        const node = nodes[key(ix, iz)];
        if (!node) continue;
        const distance = Math.hypot(node.x - x, node.z - z);
        if (distance < bestDistance) {
          best = key(ix, iz);
          bestDistance = distance;
        }
      }
    }
    return best;
  };

  const start = nearestNode(960, -1210);
  const goal = nearestNode(1120, -1510);
  assert.notEqual(start, null, "upper western bench must be inside the surveyed Highlands");
  assert.notEqual(goal, null, "Northwatch Peak must be inside the surveyed Highlands");

  const costs = new Array(nodes.length).fill(Infinity);
  const previous = new Array(nodes.length).fill(-1);
  const visited = new Uint8Array(nodes.length);
  costs[start] = 0;

  // Dijkstra over the sampled terrain. Edges steeper than the route's 65%
  // traversability ceiling are excluded; gentler contours are preferred.
  for (let iteration = 0; iteration < nodes.length; iteration++) {
    let current = -1;
    let currentCost = Infinity;
    for (let index = 0; index < nodes.length; index++) {
      if (!visited[index] && costs[index] < currentCost) {
        current = index;
        currentCost = costs[index];
      }
    }
    if (current < 0 || current === goal) break;
    visited[current] = 1;
    const from = nodes[current];
    const ix = current % columns;
    const iz = Math.floor(current / columns);

    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dz === 0) continue;
        const nx = ix + dx;
        const nz = iz + dz;
        if (nx < 0 || nx >= columns || nz < 0 || nz >= rows) continue;
        const next = key(nx, nz);
        const to = nodes[next];
        if (!to || visited[next]) continue;
        const distance = Math.hypot(dx * STEP, dz * STEP);
        const grade = Math.abs(to.height - from.height) / distance;
        if (grade > MAX_GRADE) continue;
        const candidate = currentCost + distance * (1 + grade * grade * 2);
        if (candidate < costs[next]) {
          costs[next] = candidate;
          previous[next] = current;
        }
      }
    }
  }

  if (!Number.isFinite(costs[goal])) return { found: false, nodes, start, goal };
  const path = [];
  for (let cursor = goal; cursor !== -1; cursor = previous[cursor]) {
    path.push(nodes[cursor]);
    if (cursor === start) break;
  }
  path.reverse();
  let maximumGrade = 0;
  let length = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const distance = Math.hypot(b.x - a.x, b.z - a.z);
    length += distance;
    maximumGrade = Math.max(maximumGrade,
      Math.abs(b.height - a.height) / distance);
  }
  return { found: true, path, length, maximumGrade, start, goal };
}

test("Northwatch summit corridor survey reports contour-following candidates", () => {
  const result = surveySummitCorridor();
  if (!result.found) {
    console.log("NORTHWATCH_SURVEY", JSON.stringify({
      found: false,
      start: result.nodes[result.start],
      goal: result.nodes[result.goal]
    }));
    assert.fail("No 20m sampled route under 65% grade connects the upper bench to Northwatch Peak.");
  }
  // Keep every sampled waypoint in the report. Skipping intermediate contour
  // points could make the displayed route steeper than the verified path.
  const candidateWaypoints = result.path;
  console.log("NORTHWATCH_SURVEY", JSON.stringify({
    lengthMetres: Number(result.length.toFixed(1)),
    maximumGradePercent: Number((result.maximumGrade * 100).toFixed(1)),
    sampledSteps: result.path.length,
    candidateWaypoints: candidateWaypoints.map(point => ({
      x: point.x, z: point.z, height: Number(point.height.toFixed(2))
    }))
  }));
  assert.ok(result.maximumGrade <= MAX_GRADE);
});
