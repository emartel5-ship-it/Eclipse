import { sampleFixedWorldSurfaceAt } from "./fixed-world-surface-sampler.js";
import { buildConservativeSurfaceGridData } from "./surface-grid-data.js";
import { sampleFixedWorldSurfaceStyle } from "./terrain-surface-style.js";

/**
 * Builds fixed-grid geometry data from the exact shared terrain/road query
 * that future player ground sampling must use. This remains disconnected
 * from main.js until mesh and player sampling integration are reviewed.
 */
export function buildFixedWorldSurfaceGridData({ bounds, cellSize, maxSubdivisionDepth = 2 } = {}) {
  return buildConservativeSurfaceGridData({
    bounds,
    cellSize,
    sampleSurface: sampleFixedWorldSurfaceAt,
    sampleStyle: sampleFixedWorldSurfaceStyle,
    maxSubdivisionDepth
  });
}
