/**
 * Fixed, hand-authored elevation samples for the first Ancient Forest region.
 *
 * Coverage: X [-2000, 0], Z [-900, 1600] metres.
 * The 17 × 17 samples define broad landforms at this first design scale.
 * Later detail can be added with additional authored local terrain sections.
 *
 * Rows run north (-Z) to south (+Z); columns run west (-X) to east (+X).
 * No random values or runtime terrain generation are used.
 */
export const ANCIENT_FOREST_TERRAIN = Object.freeze({
  id: "ancient-forest",
  width: 2000,
  depth: 2500,
  centerX: -1000,
  centerZ: 350,
  columns: 17,
  rows: 17,
  sampleSpacingX: 125,
  sampleSpacingZ: 156.25,
  heightmap: Object.freeze([
    [18, 22, 26, 31, 35, 38, 42, 45, 48, 52, 56, 61, 66, 70, 74, 78, 82],
    [16, 19, 23, 27, 31, 35, 39, 43, 47, 51, 55, 59, 63, 68, 72, 76, 80],
    [14, 17, 20, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60, 65, 69, 73, 77],
    [12, 15, 18, 21, 25, 29, 33, 37, 41, 45, 49, 53, 58, 62, 66, 70, 74],
    [10, 13, 16, 19, 22, 26, 30, 34, 38, 42, 46, 50, 54, 58, 62, 66, 70],
    [9, 11, 14, 17, 20, 23, 27, 31, 35, 39, 43, 47, 51, 55, 59, 63, 67],
    [8, 10, 12, 15, 18, 21, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60, 64],
    [7, 9, 11, 13, 16, 19, 22, 25, 29, 33, 37, 41, 45, 49, 53, 57, 61],
    [6, 8, 10, 12, 14, 17, 20, 23, 26, 30, 34, 38, 42, 46, 50, 54, 58],
    [5, 7, 9, 11, 13, 15, 18, 21, 24, 27, 31, 35, 39, 43, 47, 51, 55],
    [5, 6, 8, 10, 12, 14, 16, 19, 22, 25, 28, 32, 36, 40, 44, 48, 52],
    [6, 7, 8, 9, 11, 13, 15, 17, 20, 23, 26, 29, 33, 37, 41, 45, 49],
    [7, 8, 9, 10, 12, 14, 16, 18, 20, 22, 25, 28, 31, 35, 39, 43, 47],
    [9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 27, 30, 33, 37, 41, 45, 49],
    [11, 12, 13, 14, 16, 18, 20, 22, 24, 27, 30, 33, 37, 41, 45, 49, 53],
    [13, 14, 15, 16, 18, 20, 22, 24, 27, 30, 33, 37, 41, 45, 49, 53, 57],
    [15, 16, 17, 18, 20, 22, 24, 27, 30, 33, 37, 41, 45, 49, 53, 57, 61]
  ].map(row => Object.freeze(row)))
});

/** Convert world X/Z coordinates into the local coordinates expected by terrain-grid.js. */
export function ancientForestLocalCoordinates(worldX, worldZ) {
  return {
    x: worldX - ANCIENT_FOREST_TERRAIN.centerX,
    z: worldZ - ANCIENT_FOREST_TERRAIN.centerZ
  };
}
