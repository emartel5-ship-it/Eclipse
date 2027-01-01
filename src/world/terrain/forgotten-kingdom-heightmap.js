/**
 * Fixed, hand-authored elevation samples for The Forgotten Kingdom.
 *
 * Coverage: X [0, 2000], Z [0, 2000] metres.
 * This 17 × 17 grid is a broad landform blockout for the ruined kingdom.
 * It keeps the central/southern approach relatively traversable, raises
 * the Crownkeep ridge in the east, and lowers the Sunken Courtyard basin.
 *
 * Rows run north (-Z) to south (+Z); columns run west (-X) to east (+X).
 * Every elevation is an explicit fixed value; no procedural generation.
 */
export const FORGOTTEN_KINGDOM_TERRAIN = Object.freeze({
  id: "forgotten-kingdom",
  width: 2125,
  depth: 2125,
  centerX: 937.5,
  centerZ: 937.5,
  columns: 18,
  rows: 18,
  sampleSpacingX: 125,
  sampleSpacingZ: 125,
  heightmap: Object.freeze([
    [17.753, 18, 18.55, 20.55, 22.55, 24.1, 26.1, 28.1, 29.65, 32.2, 35.3, 37.5, 41.7, 46.45, 51.2, 56.3, 60.3, 64.1],
    [17.55, 18, 19, 21, 23, 25, 27, 29, 31, 34, 38, 42, 48, 55, 62, 68, 72, 74],
    [17.1, 18, 20, 22, 24, 27, 29, 31, 34, 38, 44, 52, 62, 74, 86, 94, 98, 96],
    [18.1, 19, 21, 23, 25, 28, 30, 33, 37, 43, 52, 66, 82, 101, 118, 126, 122, 112],
    [19.1, 20, 22, 24, 27, 30, 33, 37, 43, 52, 66, 84, 105, 126, 140, 145, 136, 120],
    [20.1, 21, 23, 26, 29, 33, 38, 44, 53, 66, 82, 98, 112, 124, 130, 126, 112, 96],
    [21.1, 22, 24, 28, 32, 38, 46, 57, 70, 82, 91, 98, 101, 100, 94, 84, 72, 62],
    [21.65, 23, 26, 30, 36, 44, 54, 66, 76, 82, 84, 82, 76, 68, 60, 52, 46, 42],
    [22.65, 24, 27, 32, 39, 48, 58, 66, 70, 68, 62, 54, 46, 40, 36, 34, 35, 38],
    [23.65, 25, 28, 34, 42, 50, 56, 58, 54, 46, 38, 30, 24, 20, 18, 20, 25, 32],
    [23.2, 25, 29, 35, 42, 47, 48, 44, 36, 28, 20, 14, 10, 12, 18, 26, 34, 42],
    [24.2, 26, 30, 36, 42, 44, 40, 32, 24, 18, 14, 12, 14, 20, 29, 40, 50, 58],
    [25.2, 27, 31, 37, 42, 40, 34, 26, 20, 18, 20, 26, 34, 44, 55, 66, 74, 78],
    [26.2, 28, 32, 38, 42, 39, 34, 30, 29, 34, 42, 52, 64, 76, 86, 94, 98, 96],
    [27.2, 29, 33, 38, 42, 40, 38, 40, 46, 56, 68, 80, 90, 98, 102, 100, 94, 86],
    [28.2, 30, 34, 38, 42, 43, 46, 54, 66, 78, 90, 100, 106, 108, 104, 96, 86, 76],
    [29.2, 31, 35, 39, 44, 48, 56, 68, 82, 96, 108, 116, 118, 112, 102, 90, 78, 68],
    [30.2, 32, 36, 41, 47, 54, 64, 78, 94, 108, 118, 122, 116, 104, 90, 76, 64, 56]
  ].map(row => Object.freeze(row)))
});

/** Convert world X/Z coordinates into local terrain-grid coordinates. */
export function forgottenKingdomLocalCoordinates(worldX, worldZ) {
  return {
    x: worldX - FORGOTTEN_KINGDOM_TERRAIN.centerX,
    z: worldZ - FORGOTTEN_KINGDOM_TERRAIN.centerZ
  };
}
