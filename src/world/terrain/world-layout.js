/**
 * ECLIPSE fixed world layout.
 *
 * Coordinates are authored in metres in a 4,000 m × 4,000 m world:
 * X: west (-2000) to east (+2000)
 * Z: north (-2000) to south (+2000)
 *
 * These bounds, region outlines and landmark positions are the authoritative
 * world layout consumed by the live 3D terrain streamer and gameplay surface
 * sampler. All coordinates are explicit and deterministic.
 */
export const WORLD_SIZE = Object.freeze({
  width: 4000,
  depth: 4000,
  minX: -2000,
  maxX: 2000,
  minZ: -2000,
  maxZ: 2000
});

export const WORLD_REGIONS = Object.freeze([
  {
    id: "ancient-forest",
    name: "The Ancient Forest",
    theme: "dense old-growth woodland, streams, mossy clearings",
    outline: [
      [-1950, -250], [-1500, -650], [-1350, -540], [-850, -720], [-250, -420],
      [-100, 250], [150, 350], [100, 1100], [-350, 950], [-900, 1480], [-1650, 1300],
      [-1950, 650]
    ]
  },
  {
    id: "highlands",
    name: "The Highlands",
    theme: "mountain ridges, steep valleys, waterfalls and high passes",
    outline: [
      [-150, -1950], [750, -1950], [1550, -1750], [1950, -1150],
      [1800, -450], [1200, -150], [550, -300], [50, -850]
    ]
  },
  {
    id: "forgotten-kingdom",
    name: "The Forgotten Kingdom",
    theme: "overgrown roads, ruined settlements, castle and farmland",
    outline: [
      [150, 350], [850, 100], [1550, 250], [1950, 250], [1950, 800],
      [1850, 1550], [1250, 1900], [500, 1750], [100, 1100]
    ]
  },
  {
    id: "eclipse-sanctuary",
    name: "The Eclipse Sanctuary",
    theme: "ancient monumental architecture and a secluded sacred basin",
    outline: [
      [-1550, -1550], [-850, -1900], [-250, -1550],
      [-100, -900], [-450, -450], [-1100, -500], [-1600, -900]
    ]
  },
  {
    id: "deep-below",
    name: "The Deep Below",
    theme: "underground cave network beneath the central and eastern regions",
    underground: true,
    surfaceEntrances: [
      { id: "sunken-cavern-mouth", x: -260, z: 520 },
      { id: "highland-fissure", x: 1180, z: -620 },
      { id: "kingdom-well", x: 980, z: 1180 }
    ]
  }
]);

export const WORLD_LANDMARKS = Object.freeze([
  { id: "ranger-clearing", name: "Ranger's Clearing", type: "starting-area", x: -1120, z: 520, region: "ancient-forest" },
  { id: "elder-tree", name: "The Elder Tree", type: "giant-tree", x: -1420, z: 80, region: "ancient-forest" },
  { id: "mossfall", name: "Mossfall Waterfall", type: "waterfall", x: -520, z: 80, region: "ancient-forest" },
  { id: "whispering-marsh", name: "Whispering Marsh", type: "wetland", x: -360, z: 760, region: "ancient-forest" },
  { id: "northwatch-peak", name: "Northwatch Peak", type: "mountain", x: 1120, z: -1510, region: "highlands" },
  { id: "broken-pass", name: "The Broken Pass", type: "mountain-pass", x: 520, z: -780, region: "highlands" },
  { id: "skybridge", name: "Skybridge", type: "bridge", x: 1500, z: -940, region: "highlands" },
  { id: "old-village", name: "The Old Village", type: "ruins", x: 720, z: 780, region: "forgotten-kingdom" },
  { id: "crownkeep", name: "Crownkeep Ruins", type: "castle", x: 1510, z: 1320, region: "forgotten-kingdom" },
  { id: "sunken-courtyard", name: "Sunken Courtyard", type: "ruins", x: 280, z: 1280, region: "forgotten-kingdom" },
  { id: "eclipse-sanctum", name: "Eclipse Sanctum", type: "ancient-structure", x: -880, z: -1210, region: "eclipse-sanctuary" },
  { id: "moonwell", name: "The Moonwell", type: "shrine", x: -430, z: -1050, region: "eclipse-sanctuary" },
  { id: "deep-cavern", name: "The Deep Cavern", type: "underground-landmark", x: 380, z: 640, region: "deep-below" }
]);

/** Authored river centreline, ordered from its highland source to its outlet. */
export const WORLD_RIVER_POINTS = Object.freeze([
  [1460, -1510],
  [1180, -1120],
  [850, -820],
  [610, -420],
  [280, -120],
  [-40, 180],
  [-260, 520],
  [-520, 820],
  [-760, 1120],
  [-1120, 1420]
]);

/** Authored ridge centreline defining the main northern mountain spine. */
export const WORLD_MOUNTAIN_RIDGE = Object.freeze([
  [220, -1820],
  [650, -1660],
  [1080, -1510],
  [1510, -1260],
  [1810, -920]
]);

/** Primary authored overland connections between region landmarks. */
export const WORLD_ROUTES = Object.freeze([
  ["ranger-clearing", "mossfall"],
  ["mossfall", "broken-pass"],
  ["broken-pass", "northwatch-peak"],
  ["ranger-clearing", "old-village"],
  ["old-village", "crownkeep"],
  ["ranger-clearing", "eclipse-sanctum"],
  ["old-village", "sunken-courtyard"]
]);
