/**
 * Fixed, hand-authored elevation samples for the first Ancient Forest region.
 *
 * Coverage: X [-2000, 0], Z [-900, 1600] metres.
 * The 17 × 17 samples define broad landforms at this first design scale.
 * The lower diagonal corridor follows the authored main river; a smaller
 * tributary valley leads toward Mossfall Waterfall. These are broad valleys,
 * not a finished riverbed or final detailed terrain.
 *
 * Rows run north (-Z) to south (+Z); columns run west (-X) to east (+X).
 * Every elevation is a fixed source value. No random values or runtime
 * terrain generation are used.
 */
export const ANCIENT_FOREST_TERRAIN = Object.freeze({
  id: "ancient-forest",
  width: 2125,
  depth: 3125,
  centerX: -937.5,
  centerZ: 662.5,
  columns: 18,
  rows: 21,
  sampleSpacingX: 125,
  sampleSpacingZ: 156.25,
  heightmap: Object.freeze([
    [13, 15, 16, 17, 18, 20, 21, 22, 23, 25, 26, 28, 29, 31, 32, 33, 34, 34.45],
    [14, 16, 17, 19, 20, 21, 22, 23, 24, 26, 27, 29, 31, 34, 35, 36, 36, 36],
    [16, 18, 20, 21, 22, 23, 23, 25, 26, 28, 30, 32, 35, 38, 40, 40, 39, 38.55],
    [17, 20, 23, 25, 26, 26, 27, 28, 30, 32, 34, 37, 39, 42, 44, 44, 42, 41.1],
    [19, 24, 27, 29, 30, 30, 31, 33, 37, 40, 41, 40, 38, 45, 47, 46, 43, 41.65],
    [21, 26, 30, 32, 33, 33, 34, 37, 42, 45, 46, 41, 35, 43, 46, 44, 38, 35.3],
    [21, 26, 30, 32, 33, 33, 34, 37, 41, 44, 44, 39, 33, 40, 41, 36, 29, 25.85],
    [21, 24, 28, 30, 30, 30, 31, 33, 35, 38, 38, 36, 28, 31, 32, 26, 25, 24.55],
    [20, 23, 25, 27, 28, 28, 29, 30, 31, 33, 34, 34, 28, 20, 20, 22, 30, 33.6],
    [20, 22, 24, 26, 27, 28, 29, 29, 30, 31, 31, 31, 27, 16, 9, 23, 35, 40.4],
    [20, 23, 25, 27, 29, 30, 31, 31, 31, 31, 30, 26, 20, 16, 21, 31, 37, 39.7],
    [21, 24, 27, 30, 32, 34, 33, 33, 32, 30, 26, 19, 16, 21, 29, 35, 38, 39.35],
    [22, 25, 29, 33, 35, 36, 36, 34, 32, 27, 20, 17, 21, 29, 33, 36, 39, 40.35],
    [23, 26, 30, 33, 36, 37, 36, 32, 27, 20, 18, 23, 30, 33, 36, 38, 40, 40.9],
    [23, 26, 29, 32, 34, 34, 30, 24, 19, 20, 26, 31, 35, 36, 38, 40, 41, 41.45],
    [23, 25, 28, 30, 32, 31, 25, 19, 23, 29, 33, 36, 37, 38, 40, 41, 42, 42.45],
    [24, 25, 27, 28, 30, 31, 29, 28, 31, 34, 36, 37, 38, 39, 41, 42, 43, 43.45],
    [25, 25, 26, 27, 29, 31, 32, 34, 36, 37, 38, 38, 39, 40, 42, 43, 44, 44.45],
    [24, 25, 27, 27, 29, 31, 30, 31, 34, 36, 37, 37, 38, 39, 41, 42, 43, 43.45],
    [24, 25, 27, 28, 30, 31, 29, 29, 32, 35, 36, 37, 38, 39, 41, 42, 43, 43.45],
    [24, 25, 27, 28.45, 30.45, 31, 28.55, 28.1, 31.1, 34.55, 35.55, 37, 38, 39, 41, 42, 43, 43.45]
  ].map(row => Object.freeze(row)))
});

/** Convert world X/Z coordinates into the local coordinates expected by terrain-grid.js. */
export function ancientForestLocalCoordinates(worldX, worldZ) {
  return {
    x: worldX - ANCIENT_FOREST_TERRAIN.centerX,
    z: worldZ - ANCIENT_FOREST_TERRAIN.centerZ
  };
}
