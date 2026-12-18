/**
 * Independent, bounded landscape-evolution experiment for ECLIPSE.
 *
 * Uses priority-flood drainage conditioning, multiple-flow-direction runoff,
 * stream-power incision and a routed sediment load. This is an artistic
 * heightfield model, not a calibrated geological or shallow-water solver.
 * It is deliberately separate from the live world sampler.
 */

const DX = [-1, 0, 1, -1, 1, -1, 0, 1];
const DZ = [-1, -1, -1, 0, 0, 1, 1, 1];
const DISTANCE = [Math.SQRT2, 1, Math.SQRT2, 1, 1, Math.SQRT2, 1, Math.SQRT2];

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function validateGrid(input, columns, rows) {
  if (!(input instanceof Float32Array) ||
      !Number.isInteger(columns) || !Number.isInteger(rows) ||
      columns < 3 || rows < 3 || columns > 1025 || rows > 1025 ||
      input.length !== columns * rows) {
    throw new Error("Landscape evolution requires a valid Float32 heightfield.");
  }
  for (const value of input) {
    if (!Number.isFinite(value)) {
      throw new Error("Landscape evolution requires finite elevations.");
    }
  }
}

/** Fixed-capacity binary min-heap; each grid cell is inserted at most once. */
function createMinHeap(capacity) {
  const values = new Float64Array(capacity);
  const indices = new Int32Array(capacity);
  let length = 0;

  function push(value, index) {
    let child = length++;
    while (child > 0) {
      const parent = (child - 1) >> 1;
      if (values[parent] < value ||
          (values[parent] === value && indices[parent] <= index)) break;
      values[child] = values[parent];
      indices[child] = indices[parent];
      child = parent;
    }
    values[child] = value;
    indices[child] = index;
  }

  function pop() {
    const result = indices[0];
    const lastValue = values[--length];
    const lastIndex = indices[length];
    if (length > 0) {
      let parent = 0;
      while (true) {
        const left = parent * 2 + 1;
        if (left >= length) break;
        const right = left + 1;
        let child = left;
        if (right < length &&
            (values[right] < values[left] ||
             (values[right] === values[left] && indices[right] < indices[left]))) {
          child = right;
        }
        if (values[child] > lastValue ||
            (values[child] === lastValue && indices[child] >= lastIndex)) break;
        values[parent] = values[child];
        indices[parent] = indices[child];
        parent = child;
      }
      values[parent] = lastValue;
      indices[parent] = lastIndex;
    }
    return result;
  }

  return {
    push,
    pop,
    get size() { return length; }
  };
}

/**
 * Fill depressions only in a routing surface. The returned parent tree gives
 * every flat-filled cell a deterministic path toward an open boundary.
 */
function priorityFlood(input, columns, rows) {
  const count = input.length;
  const filled = new Float64Array(count);
  const parent = new Int32Array(count);
  const rank = new Int32Array(count);
  const visited = new Uint8Array(count);
  const order = new Int32Array(count);
  const heap = createMinHeap(count);
  parent.fill(-1);

  for (let z = 0; z < rows; z++) {
    for (let x = 0; x < columns; x++) {
      if (x !== 0 && z !== 0 && x !== columns - 1 && z !== rows - 1) continue;
      const index = z * columns + x;
      visited[index] = 1;
      filled[index] = input[index];
      heap.push(filled[index], index);
    }
  }

  let ordered = 0;
  while (heap.size > 0) {
    const index = heap.pop();
    rank[index] = ordered;
    order[ordered++] = index;
    const x = index % columns;
    const z = Math.floor(index / columns);

    for (let direction = 0; direction < 8; direction++) {
      const nx = x + DX[direction];
      const nz = z + DZ[direction];
      if (nx < 0 || nz < 0 || nx >= columns || nz >= rows) continue;
      const next = nz * columns + nx;
      if (visited[next]) continue;
      visited[next] = 1;
      parent[next] = index;
      filled[next] = Math.max(input[next], filled[index]);
      heap.push(filled[next], next);
    }
  }

  return { filled, parent, rank, order };
}


function deriveSlope(heights, columns, rows, width, depth) {
  const slope = new Float32Array(heights.length);
  const dx = width / (columns - 1);
  const dz = depth / (rows - 1);
  for (let z = 0; z < rows; z++) {
    for (let x = 0; x < columns; x++) {
      const left = heights[z * columns + Math.max(0, x - 1)];
      const right = heights[z * columns + Math.min(columns - 1, x + 1)];
      const north = heights[Math.max(0, z - 1) * columns + x];
      const south = heights[Math.min(rows - 1, z + 1) * columns + x];
      const spanX = x === 0 || x === columns - 1 ? dx : 2 * dx;
      const spanZ = z === 0 || z === rows - 1 ? dz : 2 * dz;
      slope[z * columns + x] = Math.hypot(
        (right - left) / spanX,
        (south - north) / spanZ
      );
    }
  }
  return slope;
}

function routeRunoff(flood, heights, columns, rows) {
  const count = columns * rows;
  const flow = new Float64Array(count);
  flow.fill(1);
  for (let k = count - 1; k >= 0; k--) {
    const index = flood.order[k];
    const x = index % columns;
    const z = Math.floor(index / columns);
    let totalWeight = 0;
    for (let d = 0; d < 8; d++) {
      const nx = x + DX[d], nz = z + DZ[d];
      if (nx < 0 || nz < 0 || nx >= columns || nz >= rows) continue;
      const next = nz * columns + nx;
      if (flood.rank[next] >= flood.rank[index]) continue;
      const drop = heights[index] - heights[next];
      if (drop > 1e-7) totalWeight += Math.pow(drop / DISTANCE[d], 1.1);
    }
    if (totalWeight > 0) {
      for (let d = 0; d < 8; d++) {
        const nx = x + DX[d], nz = z + DZ[d];
        if (nx < 0 || nz < 0 || nx >= columns || nz >= rows) continue;
        const next = nz * columns + nx;
        if (flood.rank[next] >= flood.rank[index]) continue;
        const drop = heights[index] - heights[next];
        if (drop <= 1e-7) continue;
        const weight = Math.pow(drop / DISTANCE[d], 1.1) / totalWeight;
        flow[next] += flow[index] * weight;
      }
    } else if (flood.parent[index] >= 0) {
      flow[flood.parent[index]] += flow[index];
    }
  }
  return flow;
}

/**
 * Evolve a heightfield through a small number of global drainage passes.
 * All sediment changes are tracked in equal-area height-volume units.
 */
export function evolveLandscape(input, options = {}) {
  const columns = options.columns ?? 129;
  const rows = options.rows ?? columns;
  validateGrid(input, columns, rows);
  const width = options.width ?? 4000;
  const depth = options.depth ?? 4000;
  if (!(Number.isFinite(width) && width > 0 &&
        Number.isFinite(depth) && depth > 0)) {
    throw new Error("Landscape dimensions must be positive and finite.");
  }

  // Keep simulation elevations in Float64 so small incision/deposition steps
  // are not rounded away by the source Float32 heightfield representation.
  const height = Float64Array.from(input);
  const count = height.length;
  const iterations = Math.round(clamp(options.iterations ?? 3, 1, 8));
  const incisionStrength = clamp(options.incisionStrength ?? 6, 0, 24);
  const transportCapacity = clamp(options.transportCapacity ?? 3, 0.1, 12);
  let minHeight = Infinity;
  let maxHeight = -Infinity;
  for (let i = 0; i < count; i++) {
    minHeight = Math.min(minHeight, height[i]);
    maxHeight = Math.max(maxHeight, height[i]);
  }
  const relief = Math.max(1e-5, maxHeight - minHeight);
  const floor = minHeight - relief * 0.05;
  const wear = new Float32Array(count);
  const deposition = new Float32Array(count);
  const cellArea = (width / (columns - 1)) * (depth / (rows - 1));
  let erodedVolume = 0;
  let depositedVolume = 0;
  let exportedVolume = 0;
  let flow = new Float64Array(count);
  let flood;

  for (let iteration = 0; iteration < iterations; iteration++) {
    flood = priorityFlood(height, columns, rows);
    flow = routeRunoff(flood, height, columns, rows);
    const sediment = new Float64Array(count);

    for (let k = count - 1; k >= 0; k--) {
      const index = flood.order[k];
      const relativeArea = Math.max(1 / count, flow[index] / count);
      const x = index % columns;
      const z = Math.floor(index / columns);
      let totalWeight = 0;
      let weightedSlope = 0;
      for (let d = 0; d < 8; d++) {
        const nx = x + DX[d], nz = z + DZ[d];
        if (nx < 0 || nz < 0 || nx >= columns || nz >= rows) continue;
        const next = nz * columns + nx;
        if (flood.rank[next] >= flood.rank[index]) continue;
        const drop = height[index] - height[next];
        if (drop <= 1e-7) continue;
        const slope = drop / DISTANCE[d];
        const weight = Math.pow(slope, 1.1);
        totalWeight += weight;
        weightedSlope += slope * weight;
      }
      const localSlope = totalWeight > 0
        ? weightedSlope / totalWeight
        : (flood.parent[index] >= 0 ? 1e-5 : 0);

      const streamPower = Math.pow(relativeArea, 0.45) *
        Math.pow(Math.max(localSlope, 1e-5), 0.9);
      const requestedIncision = Math.min(
        relief * 0.01,
        incisionStrength * streamPower
      );
      const removed = Math.min(
        Math.max(0, height[index] - floor),
        requestedIncision
      );
      if (removed > 0) {
        const before = height[index];
        height[index] = before - removed;
        const actualRemoved = before - height[index];
        wear[index] += actualRemoved;
        erodedVolume += actualRemoved * cellArea;
        sediment[index] += actualRemoved;
      }

      const capacity = transportCapacity * streamPower + 1e-6;
      if (sediment[index] > capacity) {
        const settled = sediment[index] - capacity;
        const before = height[index];
        const proposedHeight = before + settled;
        const proposedDeposit = proposedHeight - before;
        // Float32 rounding must never deposit more material than is carried.
        const actualSettled = proposedDeposit <= settled ? proposedDeposit : 0;
        if (actualSettled > 0) {
          height[index] = proposedHeight;
          deposition[index] += actualSettled;
          depositedVolume += actualSettled * cellArea;
          sediment[index] = Math.max(0, sediment[index] - actualSettled);
        }
      }

      const load = sediment[index];
      let sedimentWeightTotal = 0;
      for (let d = 0; d < 8; d++) {
        const nx = x + DX[d], nz = z + DZ[d];
        if (nx < 0 || nz < 0 || nx >= columns || nz >= rows) continue;
        const next = nz * columns + nx;
        if (flood.rank[next] >= flood.rank[index]) continue;
        const drop = height[index] - height[next];
        if (drop > 1e-7) {
          sedimentWeightTotal += Math.pow(drop / DISTANCE[d], 1.1);
        }
      }
      if (sedimentWeightTotal > 0) {
        for (let d = 0; d < 8; d++) {
          const nx = x + DX[d], nz = z + DZ[d];
          if (nx < 0 || nz < 0 || nx >= columns || nz >= rows) continue;
          const next = nz * columns + nx;
          if (flood.rank[next] >= flood.rank[index]) continue;
          const drop = height[index] - height[next];
          if (drop <= 1e-7) continue;
          const weight = Math.pow(drop / DISTANCE[d], 1.1) / sedimentWeightTotal;
          sediment[next] += load * weight;
        }
      } else if (flood.parent[index] >= 0) {
        sediment[flood.parent[index]] += load;
      } else if (load > 0) {
        exportedVolume += load * cellArea;
      }
      sediment[index] = 0;
    }
  }

  const slope = deriveSlope(height, columns, rows, width, depth);
  let maxFlow = 1;
  for (const value of flow) maxFlow = Math.max(maxFlow, value);
  const flowMap = new Float32Array(count);
  const divisor = Math.log1p(maxFlow);
  for (let i = 0; i < count; i++) {
    flowMap[i] = Math.log1p(flow[i]) / divisor;
  }

  const balanceError = erodedVolume - depositedVolume - exportedVolume;
  return Object.freeze({
    height: Float32Array.from(height),
    flowAccumulation: flowMap,
    rawFlowAccumulation: flow,
    slope,
    wear,
    deposition,
    sedimentBudget: Object.freeze({
      erodedVolume,
      depositedVolume,
      exportedVolume,
      balanceError
    }),
    metadata: Object.freeze({
      algorithm: "eclipse-mfd-stream-power-v1",
      iterations,
      width,
      depth,
      columns,
      rows
    })
  });
}

/** Drainage-only analysis; the source heightfield is never modified. */
export function analyzeLandscapeDrainage(input, options = {}) {
  const columns = options.columns ?? 129;
  const rows = options.rows ?? columns;
  validateGrid(input, columns, rows);
  const width = options.width ?? 4000;
  const depth = options.depth ?? 4000;
  if (!(Number.isFinite(width) && width > 0 &&
        Number.isFinite(depth) && depth > 0)) {
    throw new Error("Landscape dimensions must be positive and finite.");
  }
  const flood = priorityFlood(input, columns, rows);
  const rawFlowAccumulation = routeRunoff(flood, input, columns, rows);
  let maxFlow = 1;
  for (const value of rawFlowAccumulation) maxFlow = Math.max(maxFlow, value);
  const divisor = Math.log1p(maxFlow);
  const flowAccumulation = new Float32Array(input.length);
  for (let i = 0; i < input.length; i++) {
    flowAccumulation[i] = Math.log1p(rawFlowAccumulation[i]) / divisor;
  }
  return Object.freeze({
    filledHeight: flood.filled,
    flowAccumulation,
    rawFlowAccumulation,
    slope: deriveSlope(input, columns, rows, width, depth)
  });
}
