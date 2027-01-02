/**
 * Fixed, hand-authored elevation samples for The Highlands.
 *
 * Coverage: X [-250, 2000], Z [-2000, -100] metres.
 * The 17 × 17 grid follows the authored northern mountain ridge, places
 * Northwatch Peak on the high spine, and leaves a lower Broken Pass corridor
 * through the western foothills. The samples are broad landform blockout,
 * not final cliff faces, trails, or waterfall geometry.
 *
 * Rows run north (-Z) to south (+Z); columns run west (-X) to east (+X).
 * All values are explicit fixed source data; no procedural generation.
 */
export const HIGHLANDS_TERRAIN = Object.freeze({
  id: "highlands",
  width: 2250,
  depth: 2137.5,
  centerX: 875,
  centerZ: -931.25,
  columns: 17,
  rows: 19,
  sampleSpacingX: 140.625,
  sampleSpacingZ: 118.75,
  heightmap: Object.freeze([
    [65, 72, 80, 88, 96, 104, 112, 120, 128, 136, 144, 150, 155, 158, 160, 158, 150],
    [58, 68, 80, 96, 120, 150, 175, 190, 205, 215, 210, 195, 180, 165, 150, 135, 120],
    [55, 65, 82, 115, 170, 230, 285, 320, 350, 370, 355, 320, 270, 220, 180, 150, 125],
    [60, 70, 95, 145, 220, 300, 370, 430, 485, 520, 500, 450, 380, 300, 230, 175, 135],
    [65, 78, 110, 175, 260, 350, 430, 510, 590, 650, 620, 540, 440, 340, 250, 185, 140],
    [70, 85, 120, 190, 280, 370, 450, 520, 570, 600, 565, 490, 400, 310, 235, 180, 145],
    [75, 95, 135, 205, 290, 365, 420, 460, 475, 460, 420, 360, 300, 245, 200, 165, 140],
    [80, 105, 145, 210, 285, 340, 370, 380, 365, 340, 310, 280, 255, 230, 205, 180, 155],
    [85, 110, 150, 205, 260, 300, 315, 300, 275, 250, 230, 215, 205, 195, 185, 170, 155],
    [90, 115, 150, 190, 230, 255, 250, 225, 200, 180, 165, 155, 150, 145, 140, 135, 130],
    [95, 120, 155, 185, 205, 145, 115, 140, 170, 190, 200, 195, 185, 175, 165, 155, 145],
    [100, 125, 160, 185, 195, 150, 125, 145, 175, 195, 205, 200, 190, 180, 170, 160, 150],
    [105, 130, 160, 180, 185, 165, 155, 165, 180, 190, 195, 190, 180, 170, 160, 150, 140],
    [100, 125, 150, 165, 170, 160, 155, 160, 170, 180, 185, 180, 170, 160, 150, 140, 130],
    [92, 112, 135, 150, 155, 150, 145, 150, 160, 170, 175, 170, 160, 150, 140, 130, 120],
    [82, 100, 120, 135, 140, 138, 135, 140, 150, 158, 160, 155, 145, 135, 125, 115, 108],
    [72, 88, 105, 118, 125, 125, 122, 128, 138, 145, 148, 142, 132, 122, 112, 104, 98],
    [67, 82, 98, 110, 118, 119, 116, 122, 132, 139, 142, 136, 126, 116, 106, 99, 93],
    [64.75, 79.3, 94.85, 106.4, 114.85, 116.3, 113.3, 119.3, 129.3, 136.3, 139.3, 133.3, 123.3, 113.3, 103.3, 96.75, 90.75]
  ].map(row => Object.freeze(row)))
});

/** Convert world X/Z coordinates into the local coordinates expected by terrain-grid.js. */
export function highlandsLocalCoordinates(worldX, worldZ) {
  return {
    x: worldX - HIGHLANDS_TERRAIN.centerX,
    z: worldZ - HIGHLANDS_TERRAIN.centerZ
  };
}
