/**
 * Fixed, hand-authored elevation samples for The Eclipse Sanctuary.
 *
 * Coverage: X [-1750, 0], Z [-2000, 0] metres.
 * This 17 × 17 grid blockouts the secluded elevated sanctuary basin.
 * The sanctum sits on a broad raised shelf, with the Moonwell in a lower
 * sheltered hollow and sloping approaches toward the surrounding regions.
 *
 * Rows run north (-Z) to south (+Z); columns run west (-X) to east (+X).
 * Every elevation is an explicit fixed value; no procedural generation.
 */
export const ECLIPSE_SANCTUARY_TERRAIN = Object.freeze({
  id: "eclipse-sanctuary",
  width: 2296.875,
  depth: 2125,
  centerX: -929.6875,
  centerZ: -937.5,
  columns: 22,
  rows: 18,
  sampleSpacingX: 109.375,
  sampleSpacingZ: 125,
  heightmap: Object.freeze([
    [44, 46, 47, 48, 54, 62, 70, 78, 84, 88, 90, 88, 84, 78, 72, 66, 60, 54, 48, 44, 42.2, 41.39],
    [47, 49, 51, 52, 60, 72, 86, 98, 108, 114, 116, 112, 104, 94, 84, 74, 66, 58, 52, 48, 46.2, 45.39],
    [50, 54, 57, 58, 70, 86, 104, 120, 132, 138, 136, 128, 116, 102, 88, 76, 66, 58, 52, 50, 49.1, 48.695],
    [52, 56, 60, 62, 78, 98, 120, 140, 154, 158, 150, 136, 118, 98, 82, 70, 60, 54, 50, 48, 47.1, 46.695],
    [54, 60, 64, 66, 84, 108, 134, 156, 170, 168, 154, 134, 110, 88, 72, 62, 56, 52, 48, 46, 45.1, 44.695],
    [55, 61, 66, 68, 88, 114, 142, 164, 174, 164, 144, 118, 92, 72, 60, 54, 50, 48, 46, 44, 43.1, 42.695],
    [53, 59, 64, 66, 86, 110, 136, 154, 154, 138, 114, 90, 70, 56, 50, 48, 46, 44, 42, 42, 42, 42],
    [52, 56, 60, 62, 78, 98, 116, 124, 116, 98, 78, 62, 52, 48, 46, 44, 42, 42, 42, 44, 44.9, 45.305],
    [50, 54, 57, 58, 70, 84, 94, 96, 86, 70, 56, 48, 44, 42, 42, 42, 44, 46, 48, 50, 50.9, 51.305],
    [48, 51, 53, 54, 64, 74, 80, 76, 64, 52, 46, 44, 42, 42, 44, 48, 52, 56, 60, 62, 62.9, 63.305],
    [45, 47, 49, 50, 58, 66, 68, 60, 50, 44, 42, 42, 44, 48, 54, 62, 70, 76, 80, 82, 82.9, 83.305],
    [44, 46, 47, 48, 54, 60, 58, 50, 44, 42, 44, 48, 54, 62, 72, 82, 90, 94, 92, 86, 83.3, 82.085],
    [43, 45, 46, 46, 50, 54, 50, 44, 42, 44, 50, 58, 68, 80, 92, 100, 102, 96, 86, 76, 71.5, 69.475],
    [41, 43, 44, 44, 48, 50, 46, 42, 44, 50, 60, 72, 86, 98, 106, 108, 102, 90, 76, 64, 58.6, 56.17],
    [39, 41, 42, 42, 46, 48, 46, 44, 48, 58, 72, 88, 102, 112, 114, 106, 92, 76, 62, 52, 47.5, 45.475],
    [37, 39, 40, 40, 44, 48, 50, 52, 60, 74, 90, 106, 116, 118, 108, 92, 74, 58, 48, 42, 39.3, 38.085],
    [35, 37, 38, 38, 42, 48, 54, 62, 74, 90, 106, 116, 116, 104, 86, 66, 50, 42, 38, 36, 35.1, 34.695],
    [34.1, 36.1, 37.1, 37.1, 41.1, 48, 55.8, 66.5, 80.3, 97.2, 113.2, 120.5, 116, 97.7, 76.1, 54.3, 39.2, 34.8, 33.5, 33.3, 33.21, 33.17]
  ].map(row => Object.freeze(row)))
});

/** Convert world X/Z coordinates into local terrain-grid coordinates. */
export function eclipseSanctuaryLocalCoordinates(worldX, worldZ) {
  return {
    x: worldX - ECLIPSE_SANCTUARY_TERRAIN.centerX,
    z: worldZ - ECLIPSE_SANCTUARY_TERRAIN.centerZ
  };
}
