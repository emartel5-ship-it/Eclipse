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
  width: 1750,
  depth: 2000,
  centerX: -875,
  centerZ: -1000,
  columns: 17,
  rows: 17,
  sampleSpacingX: 109.375,
  sampleSpacingZ: 125,
  heightmap: Object.freeze([
    [48, 54, 62, 70, 78, 84, 88, 90, 88, 84, 78, 72, 66, 60, 54, 48, 44],
    [52, 60, 72, 86, 98, 108, 114, 116, 112, 104, 94, 84, 74, 66, 58, 52, 48],
    [58, 70, 86, 104, 120, 132, 138, 136, 128, 116, 102, 88, 76, 66, 58, 52, 50],
    [62, 78, 98, 120, 140, 154, 158, 150, 136, 118, 98, 82, 70, 60, 54, 50, 48],
    [66, 84, 108, 134, 156, 170, 168, 154, 134, 110, 88, 72, 62, 56, 52, 48, 46],
    [68, 88, 114, 142, 164, 174, 164, 144, 118, 92, 72, 60, 54, 50, 48, 46, 44],
    [66, 86, 110, 136, 154, 154, 138, 114, 90, 70, 56, 50, 48, 46, 44, 42, 42],
    [62, 78, 98, 116, 124, 116, 98, 78, 62, 52, 48, 46, 44, 42, 42, 42, 44],
    [58, 70, 84, 94, 96, 86, 70, 56, 48, 44, 42, 42, 42, 44, 46, 48, 50],
    [54, 64, 74, 80, 76, 64, 52, 46, 44, 42, 42, 44, 48, 52, 56, 60, 62],
    [50, 58, 66, 68, 60, 50, 44, 42, 42, 44, 48, 54, 62, 70, 76, 80, 82],
    [48, 54, 60, 58, 50, 44, 42, 44, 48, 54, 62, 72, 82, 90, 94, 92, 86],
    [46, 50, 54, 50, 44, 42, 44, 50, 58, 68, 80, 92, 100, 102, 96, 86, 76],
    [44, 48, 50, 46, 42, 44, 50, 60, 72, 86, 98, 106, 108, 102, 90, 76, 64],
    [42, 46, 48, 46, 44, 48, 58, 72, 88, 102, 112, 114, 106, 92, 76, 62, 52],
    [40, 44, 48, 50, 52, 60, 74, 90, 106, 116, 118, 108, 92, 74, 58, 48, 42],
    [38, 42, 48, 54, 62, 74, 90, 106, 116, 116, 104, 86, 66, 50, 42, 38, 36]
  ].map(row => Object.freeze(row)))
});

/** Convert world X/Z coordinates into local terrain-grid coordinates. */
export function eclipseSanctuaryLocalCoordinates(worldX, worldZ) {
  return {
    x: worldX - ECLIPSE_SANCTUARY_TERRAIN.centerX,
    z: worldZ - ECLIPSE_SANCTUARY_TERRAIN.centerZ
  };
}
