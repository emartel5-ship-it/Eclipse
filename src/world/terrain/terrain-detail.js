import { WORLD_MOUNTAIN_RIDGE, WORLD_RIVER_POINTS } from "./world-layout.js";
import { sampleRidgedMountainSignal } from "./mountain-noise.js";

function gaussian(distance, radius) {
  const scaled = distance / radius;
  return Math.exp(-0.5 * scaled * scaled);
}

// Polyline segment geometry is immutable, so prepare it once on first use.
// Terrain meshes sample these same design lines thousands of times; caching
// segment deltas avoids repeating setup arithmetic for every terrain vertex.
const preparedPolylineSegments = new WeakMap();

function getPreparedPolylineSegments(points) {
  let segments = preparedPolylineSegments.get(points);
  if (segments) return segments;

  segments = points.slice(0, -1).map((a, index) => {
    const b = points[index + 1];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    return Object.freeze({
      ax: a[0],
      az: a[1],
      dx,
      dz,
      lengthSquared: dx * dx + dz * dz
    });
  });
  preparedPolylineSegments.set(points, segments);
  return segments;
}

function distanceToPolyline(x, z, points) {
  let minimum = Infinity;
  for (const segment of getPreparedPolylineSegments(points)) {
    const t = segment.lengthSquared === 0 ? 0 : Math.max(0, Math.min(1,
      ((x - segment.ax) * segment.dx + (z - segment.az) * segment.dz) /
        segment.lengthSquared
    ));
    const closestX = segment.ax + segment.dx * t;
    const closestZ = segment.az + segment.dz * t;
    minimum = Math.min(minimum, Math.hypot(x - closestX, z - closestZ));
  }
  return minimum;
}

function radial(x, z, centerX, centerZ, radius, amplitude) {
  return amplitude * gaussian(Math.hypot(x - centerX, z - centerZ), radius);
}

function ellipticalRadial(x, z, centerX, centerZ, radiusX, radiusZ, amplitude) {
  const normalizedDistance = Math.hypot(
    (x - centerX) / radiusX,
    (z - centerZ) / radiusZ
  );
  return amplitude * gaussian(normalizedDistance, 1);
}

// Secondary landforms are fixed world-space design lines, separate from the
// broad 17x17 heightmaps. Their smooth distance fields add readable relief
// without runtime randomness or sharp height discontinuities.
const FOREST_WESTERN_SPINE = Object.freeze([
  [-1870, 180], [-1600, 330], [-1320, 410], [-1050, 390],
  [-790, 280], [-520, 190], [-300, 110]
]);
const FOREST_SOUTH_RIDGE = Object.freeze([
  [-1650, 1180], [-1320, 1080], [-1010, 1020], [-720, 1120],
  [-460, 1280], [-250, 1400]
]);
const FOREST_NORTH_ROOTWOOD_RIDGE = Object.freeze([
  [-1810, -170], [-1510, -300], [-1200, -330], [-900, -250],
  [-650, -80], [-430, 110]
]);
const FOREST_MOSSFALL_TRIBUTARY = Object.freeze([
  [-940, 40], [-790, 0], [-650, 20], [-520, 80], [-410, 180]
]);
const FOREST_MOSSFALL_MARSH_FEEDER = Object.freeze([
  [-410, 180], [-385, 330], [-370, 500], [-360, 690]
]);
const FOREST_WESTERN_TRIBUTARY = Object.freeze([
  [-1540, 620], [-1320, 700], [-1110, 820], [-930, 960], [-760, 1120]
]);
const FOREST_EASTERN_RIDGE = Object.freeze([
  [-120, 650], [-200, 760], [-260, 900], [-170, 1030]
]);
const FOREST_RANGERS_CLEARING_RIM = Object.freeze([
  [-1490, 400], [-1330, 650], [-1120, 740], [-930, 660], [-800, 480]
]);
const HIGHLANDS_NORTHERN_SPUR = Object.freeze([
  [700, -1900], [900, -1770], [1150, -1650], [1400, -1500],
  [1660, -1300]
]);
const HIGHLANDS_EASTERN_SPUR = Object.freeze([
  [930, -1770], [1190, -1580], [1450, -1370], [1710, -1120],
  [1880, -850]
]);
const HIGHLANDS_EASTERN_CIRQUE_RIM = Object.freeze([
  [1280, -920], [1320, -780], [1540, -720], [1670, -700],
  [1790, -780], [1850, -900]
]);
const HIGHLANDS_EASTERN_BUTTRESS = Object.freeze([
  [1660, -1320], [1640, -1120], [1580, -900], [1450, -700]
]);
const HIGHLANDS_NORTHEAST_SHOULDER_RIDGE = Object.freeze([
  [1880, -1690], [1800, -1530], [1740, -1370], [1660, -1210],
  [1570, -1080]
]);
const HIGHLANDS_WESTERN_BUTTRESS = Object.freeze([
  [390, -1710], [470, -1490], [590, -1280], [730, -1080]
]);
const HIGHLANDS_GLACIAL_VALLEY = Object.freeze([
  [250, -1040], [570, -1150], [900, -1190], [1230, -1120],
  [1510, -950]
]);
const HIGHLANDS_SOUTHERN_SPUR = Object.freeze([
  [760, -1040], [880, -850], [1060, -700], [1290, -590], [1510, -520]
]);
const HIGHLANDS_CIRQUE_OUTLET = Object.freeze([
  [1620, -930], [1700, -820], [1760, -680], [1740, -550], [1660, -470]
]);
// A tributary glacial valley descends from the north-east shoulder and joins
// the main trough. The paired shoulders keep it legible as an incised valley,
// rather than a painted line or an isolated depression.
const HIGHLANDS_NORTHEAST_HANGING_VALLEY = Object.freeze([
  [1830, -1510], [1730, -1370], [1600, -1240], [1450, -1150],
  [1300, -1090]
]);
const HIGHLANDS_NORTHEAST_VALLEY_WALL = Object.freeze([
  [1900, -1450], [1800, -1300], [1660, -1160], [1510, -1050]
]);
const HIGHLANDS_CENTRAL_BENCH = Object.freeze([
  [680, -1020], [900, -980], [1120, -990], [1320, -1030]
]);
const HIGHLANDS_BROKEN_PASS_OUTLET = Object.freeze([
  [520, -780], [460, -700], [370, -630], [260, -560]
]);
// A fixed tributary drains the north shoulder into the Broken Pass outlet.
// Its route is authored; only the smooth water-worn cross-section is sampled.
const HIGHLANDS_PASS_NORTH_TRIBUTARY = Object.freeze([
  [790, -990], [730, -930], [660, -870], [590, -825], [520, -780]
]);
// Paired, hand-authored shoulders frame the Broken Pass corridor. Their
// overlapping broad bases keep the gateway attached to the massif while the
// central saddle remains the low crossing; no random ridge placement is used.
const HIGHLANDS_BROKEN_PASS_NORTH_SHOULDER = Object.freeze([
  [300, -1010], [410, -940], [540, -900], [680, -920], [790, -990]
]);
const HIGHLANDS_BROKEN_PASS_SOUTH_SHOULDER = Object.freeze([
  [270, -570], [390, -625], [520, -665], [660, -710], [780, -770]
]);
const HIGHLANDS_WESTERN_CIRQUE_RIM = Object.freeze([
  [280, -1330], [360, -1400], [500, -1440], [640, -1400],
  [720, -1330]
]);
const HIGHLANDS_WESTERN_CIRQUE_OUTLET = Object.freeze([
  [500, -1190], [420, -1110], [330, -1030], [220, -960]
]);
// A fixed headwater branch drains the Northwatch shoulder into the western
// cirque outlet. Only the water-worn cross-section is smoothly generated.
const HIGHLANDS_NORTHWATCH_RUNOFF = Object.freeze([
  [1030, -1660], [980, -1570], [900, -1490], [820, -1400],
  [730, -1320], [620, -1240], [500, -1190]
]);
// A shorter side ravine gathers meltwater from the western cirque rim and
// joins the main runoff at a broad, softened confluence.
const HIGHLANDS_CIRQUE_SIDE_RAVINE = Object.freeze([
  [590, -1400], [635, -1365], [685, -1338], [730, -1320]
]);
const HIGHLANDS_EASTERN_FOOTHILL_OUTLET = Object.freeze([
  [1660, -470], [1570, -500], [1450, -560], [1320, -610]
]);
// The central trough continues south-east into the foothill outlet. The
// alignment is fixed design data; the smooth fields below only shape erosion.
const HIGHLANDS_SOUTHEAST_DRAINAGE = Object.freeze([
  [1300, -1090], [1370, -970], [1435, -845], [1480, -720],
  [1450, -620], [1320, -610]
]);
const HIGHLANDS_SOUTHEAST_VALLEY_WALL = Object.freeze([
  [1190, -1110], [1260, -970], [1335, -835], [1385, -700],
  [1350, -545]
]);
const HIGHLANDS_SOUTHEAST_EASTERN_WALL = Object.freeze([
  [1450, -1120], [1510, -980], [1570, -850], [1615, -715],
  [1580, -565]
]);
// A low southern foothill spine closes the lower side of the southeast
// drainage basin. Its fixed route follows the valley margin, leaving the
// outlet open while adding a broad, walkable shoulder above the lowland.
const HIGHLANDS_SOUTHEAST_SOUTHERN_SPINE = Object.freeze([
  [1080, -390], [1210, -425], [1350, -455], [1490, -490],
  [1610, -535]
]);
// The eastern outlet continues down into the lower foothill fan. This fixed
// route is authored by hand; only its softened, water-worn cross-section is
// evaluated smoothly, preserving a connected lowland beyond the upper valley.
const HIGHLANDS_EASTERN_FOOTHILL_FAN_CHANNEL = Object.freeze([
  [1320, -610], [1290, -525], [1250, -430], [1210, -335], [1190, -245]
]);
const KINGDOM_WESTERN_ESCARPMENT = Object.freeze([
  [260, 360], [410, 620], [470, 900], [420, 1160], [520, 1450]
]);
const KINGDOM_SOUTHERN_RIDGE = Object.freeze([
  [430, 1510], [720, 1610], [1050, 1660], [1390, 1610], [1710, 1470]
]);
const KINGDOM_CROWNKEEP_SPUR = Object.freeze([
  [1370, 1160], [1450, 1280], [1530, 1390], [1620, 1480], [1710, 1470]
]);
const KINGDOM_WESTERN_GATE_CUT = Object.freeze([
  [220, 390], [300, 500], [410, 600], [500, 650], [590, 690]
]);
const KINGDOM_COURTYARD_RIM = Object.freeze([
  [80, 1190], [130, 1090], [250, 1040], [380, 1060],
  [480, 1140], [510, 1250]
]);
const KINGDOM_COURTYARD_OUTLET = Object.freeze([
  [300, 1350], [390, 1410], [500, 1460], [620, 1500]
]);
const KINGDOM_COURTYARD_OUTLET_FAN = Object.freeze([
  [620, 1500], [760, 1515], [900, 1510], [1040, 1490]
]);
const KINGDOM_COURTYARD_APPROACH = Object.freeze([
  [680, 900], [590, 990], [500, 1080], [400, 1170], [320, 1250]
]);
const SANCTUARY_OUTER_RIM = Object.freeze([
  [-1530, -1160], [-1320, -850], [-1010, -730], [-700, -770],
  [-430, -940], [-320, -1210]
]);
const SANCTUARY_SOUTHERN_RIM = Object.freeze([
  [-320, -1210], [-500, -1450], [-850, -1570], [-1200, -1480],
  [-1500, -1260]
]);
const SANCTUARY_NORTHWESTERN_RIM = Object.freeze([
  [-1450, -1580], [-1250, -1690], [-1050, -1740],
  [-850, -1710], [-650, -1630]
]);
const SANCTUARY_SOUTHERN_GATE = Object.freeze([
  [-1260, -1570], [-1220, -1490], [-1170, -1410], [-1110, -1340],
  [-1050, -1270]
]);
const SANCTUARY_EASTERN_BENCH = Object.freeze([
  [-720, -840], [-610, -870], [-500, -920], [-390, -990]
]);
const SANCTUARY_SOUTHWEST_GULLY = Object.freeze([
  [-1370, -1110], [-1290, -1170], [-1220, -1240], [-1160, -1320],
  [-1110, -1380]
]);

// A broken inner shoulder and its feeder swale add a second layer of
// basin-scale relief inside the existing caldera rim.
const SANCTUARY_INNER_NORTH_SHOULDER = Object.freeze([
  [-1260, -900], [-1110, -820], [-950, -805]
]);
const SANCTUARY_NORTH_BASIN_FEEDER = Object.freeze([
  [-1280, -1010], [-1160, -1040], [-1050, -1090],
  [-1110, -1150], [-1250, -1220]
]);

// Secondary terrain forms fill the quieter spaces between the major landmarks.
// Their broad, low-amplitude fields keep the four regions from reading as a
// handful of isolated landmark mounds. Every crest and drainage is fixed
// world-space design data; no random placement or runtime noise is involved.
const FOREST_EASTERN_WOODLAND_RISE = Object.freeze([
  [-250, 640], [-220, 730], [-230, 820], [-280, 900], [-300, 930]
]);
const FOREST_WESTERN_HOLLOW_FEEDER = Object.freeze([
  [-1830, 600], [-1740, 680], [-1650, 760], [-1560, 850], [-1480, 930]
]);
const HIGHLANDS_NORTHWEST_SHOULDER = Object.freeze([
  [120, -1940], [260, -1900], [410, -1850], [560, -1800], [700, -1750]
]);
const HIGHLANDS_EASTERN_FOOTHILL_SPINE = Object.freeze([
  [1900, -1080], [1840, -900], [1770, -740], [1700, -610], [1630, -500]
]);
const KINGDOM_CENTRAL_WESTERN_RISE = Object.freeze([
  [570, 410], [760, 470], [950, 500], [1140, 470], [1320, 410]
]);
const KINGDOM_EASTERN_DRAINAGE = Object.freeze([
  [1730, 550], [1680, 680], [1580, 820], [1500, 990], [1450, 1150]
]);
const KINGDOM_NORTHERN_FARMLAND_RISE = Object.freeze([
  [900, 260], [1120, 300], [1360, 365], [1570, 440], [1730, 570]
]);
const KINGDOM_CROWNKEEP_WESTERN_APPROACH = Object.freeze([
  [790, 820], [930, 875], [1080, 950], [1230, 1035], [1370, 1135], [1480, 1245]
]);
const SANCTUARY_WESTERN_INNER_BENCH = Object.freeze([
  [-1450, -1050], [-1300, -980], [-1120, -950], [-950, -980]
]);

// Long, overlapping mountain shoulders fill the quiet spaces between the
// major landmarks. Their broad bases form connected ranges, with saddles
// left open so the world reads as a landscape rather than a wall of peaks.
const FOREST_MISTWOOD_RANGE = Object.freeze([
  [-1880, -900], [-1650, -760], [-1420, -700], [-1180, -760], [-930, -900]
]);
const KINGDOM_BROKEN_CROWN_RANGE = Object.freeze([
  [260, 1780], [560, 1690], [850, 1650], [1110, 1700], [1370, 1810], [1660, 1880]
]);
const KINGDOM_EASTERN_HIGHLAND_RANGE = Object.freeze([
  [1780, 250], [1850, 520], [1790, 790], [1690, 1050], [1580, 1280]
]);
const SANCTUARY_DUSKWARD_RANGE = Object.freeze([
  [-1840, -600], [-1640, -390], [-1430, -250], [-1190, -270]
]);
const SANCTUARY_SOUTHERN_PEAK_CHAIN = Object.freeze([
  [-1100, -1780], [-1220, -1840], [-960, -1810], [-720, -1710], [-500, -1530]
]);



/**
 * Samples authored, multi-scale landform refinements in world-space metres.
 * These features shape the real fixed-world heightfields, not prototype
 * decoration. They add secondary ridges, stream valleys, saddles, terraces,
 * sheltered hollows, and landmark shelves on top of broad regional relief.
 */
export function sampleAuthoredTerrainDetail(regionId, worldX, worldZ) {
  if (typeof regionId !== "string" ||
      !Number.isFinite(worldX) || !Number.isFinite(worldZ)) return null;

  switch (regionId) {
    case "ancient-forest": {
      const rolling = 1.1 *
        Math.sin(worldX * 0.011 + worldZ * 0.007) *
        Math.cos(worldZ * 0.013 - worldX * 0.005);
      // Broad regional masses establish the forest's large-scale silhouette;
      // these are hundreds of metres wide, not small prop-scale detail.
      const westernUplandMass = radial(worldX, worldZ, -1640, 360, 390, 7.5);
      const northernLowBasin = radial(worldX, worldZ, -760, -430, 330, -3.8);
      // The north-west woodland rises into a broad shoulder, then eases into
      // a shallow saddle before the Rootwood ridge. These overlapping forms
      // add a continuous landform between existing landmarks, not isolated mounds.
      const northwesternWoodlandShoulder = ellipticalRadial(
        worldX, worldZ, -1630, -470, 250, 205, 18
      );
      const upperWoodlandSaddle = ellipticalRadial(
        worldX, worldZ, -1320, -590, 220, 140, -14
      );
      const southernWoodlandShelf = radial(worldX, worldZ, -1120, 1190, 430, 4.2);
      // Broad, overlapping woodland hummocks break up the long gentle
      // heightmap slopes around the starting forest. Their wide bases merge
      // into the surrounding uplands, avoiding isolated circular mounds.
      const westernWoodlandHummock = ellipticalRadial(
        worldX, worldZ, -1510, 180, 310, 205, 5.2
      );
      const northernWoodlandShoulder = ellipticalRadial(
        worldX, worldZ, -900, 40, 360, 245, 4.1
      );
      const westernSouthernBench = ellipticalRadial(
        worldX, worldZ, -1510, 930, 390, 225, 3.6
      );
      const clearingEasternShoulder = ellipticalRadial(
        worldX, worldZ, -760, 500, 290, 190, 3.2
      );
      // Between the upper Rootwood ridge and the river-side woodland, the
      // ground broadens into a low, gently rolling saddle. A second offset
      // swale gives the landform a natural drainage direction without making
      // a straight corridor or a road-like strip.
      const centralWoodlandShoulder = ellipticalRadial(
        worldX, worldZ, -610, 300, 315, 225, 12
      );
      const centralWoodlandCrest = ellipticalRadial(
        worldX, worldZ, -610, 300, 160, 150, 4
      );
      const centralWoodlandSwale = ellipticalRadial(
        worldX, worldZ, -430, 500, 260, 165, -2.8
      );
      const westernSpineDistance = distanceToPolyline(
        worldX, worldZ, FOREST_WESTERN_SPINE
      );
      // A distant, broken mountain chain frames the upper woodland horizon.
      const mistwoodRangeDistance = distanceToPolyline(
        worldX, worldZ, FOREST_MISTWOOD_RANGE
      );
      const mistwoodRangeShoulder = 13 * gaussian(mistwoodRangeDistance, 230);
      const mistwoodRangeCrest = 34 * gaussian(mistwoodRangeDistance, 118);
      const mistwoodWesternPeak = ellipticalRadial(
        worldX, worldZ, -1630, -760, 175, 145, 18
      );
      const mistwoodEasternPeak = ellipticalRadial(
        worldX, worldZ, -1050, -850, 155, 135, 15
      );
      // A foreground shoulder and a higher northern crown give the clearing
      // a readable mountain silhouette without lifting the entire saddle.
      const mistwoodClearingCrown = ellipticalRadial(
        worldX, worldZ, -1630, -470, 190, 165, 62
      );
      const mistwoodNorthCrown = ellipticalRadial(
        worldX, worldZ, -1050, -1050, 165, 145, 48
      );

      const westernSpineShoulder = 4.2 * gaussian(westernSpineDistance, 220);
      const westernSpine = 13.5 * gaussian(westernSpineDistance, 126);
      const southernRidgeDistance = distanceToPolyline(
        worldX, worldZ, FOREST_SOUTH_RIDGE
      );
      const southernRidgeShoulder = 4.4 * gaussian(southernRidgeDistance, 205);
      const southernRidge = 12.5 * gaussian(southernRidgeDistance, 140);
      const northRootwoodDistance = distanceToPolyline(
        worldX, worldZ, FOREST_NORTH_ROOTWOOD_RIDGE
      );
      const northRootwoodShoulder = 3.8 * gaussian(northRootwoodDistance, 225);
      const northRootwoodRidge = 11.5 * gaussian(northRootwoodDistance, 112);
      const riverDistance = distanceToPolyline(worldX, worldZ, WORLD_RIVER_POINTS);
      const riverValley = -5.5 * gaussian(riverDistance, 72);
      // Extend the channel into a broad, low floodplain. A soft inner terrace
      // gives the banks a second scale of relief without creating a hard ledge.
      const riverFloodplain = -2.8 * gaussian(riverDistance, 165);
      const riverTerrace = 1.2 * gaussian(riverDistance, 92);
      // A narrow, authored channel sits inside the broader floodplain so the
      // river has a real bed rather than being only a wide terrain depression.
      const riverbed = -2.1 * gaussian(riverDistance, 13);
      // The southern outlet broadens into a low alluvial apron as the river
      // leaves the forest valley. Keep this subtle and wide so it reads as a
      // terrain transition, not a circular crater around the river endpoint.
      const southernRiverOutletApron = radial(worldX, worldZ, -1120, 1420, 190, -3);
      const tributaryDistance = distanceToPolyline(
        worldX, worldZ, FOREST_MOSSFALL_TRIBUTARY
      );
      const tributaryValley = -3.2 * gaussian(tributaryDistance, 48);
      const tributaryBed = -1.35 * gaussian(tributaryDistance, 8);
      // Carry Mossfall's lower drainage into the Whispering Marsh basin.
      // This makes the marsh an outlet of the stream valley, not a detached
      // depression beside it.
      const marshFeederDistance = distanceToPolyline(
        worldX, worldZ, FOREST_MOSSFALL_MARSH_FEEDER
      );
      const marshFeederValley = -3.8 * gaussian(marshFeederDistance, 55);
      const marshFeederCut = -1.2 * gaussian(marshFeederDistance, 13);
      // Widen the meeting point where Mossfall's marsh feeder reaches the
      // main river. A soft confluence hollow blends both drainage corridors
      // instead of letting them meet as two narrow, unrelated cuts.
      const marshRiverConfluence = radial(worldX, worldZ, -360, 690, 85, -70);
      const riverOutletNotch = radial(worldX, worldZ, -280, 543, 35, -12);
      const westernTributaryDistance = distanceToPolyline(
        worldX, worldZ, FOREST_WESTERN_TRIBUTARY
      );
      const westernTributaryValley = -3.8 * gaussian(westernTributaryDistance, 58);
      const westernTributaryBed = -1.1 * gaussian(westernTributaryDistance, 12);
      // Widen the western tributary's meeting with the main river into a
      // shallow confluence shelf. This gives the two valleys a shared floor
      // rather than a narrow point-to-point junction.
      const westernRiverConfluence = radial(worldX, worldZ, -760, 1120, 88, -2.4);
      const easternRidgeDistance = distanceToPolyline(
        worldX, worldZ, FOREST_EASTERN_RIDGE
      );
      const easternRidgeShoulder = 2.2 * gaussian(easternRidgeDistance, 190);
      const easternRidge = 32 * gaussian(easternRidgeDistance, 120);
      // A curved central-to-eastern foothill ties the woodland shoulder into
      // the existing eastern ridge. Its broad base fills the long transition
      // without creating a straight raised strip or blocking the river valley.
      const centralEasternFoothillDistance = distanceToPolyline(
        worldX, worldZ, [
          [-650, 250], [-500, 350], [-390, 485], [-285, 650], [-190, 835]
        ]
      );
      const centralEasternFoothillShoulder = 13.5 * gaussian(
        centralEasternFoothillDistance, 220
      );
      // Keep the foothill crest broad and subordinate to the nearby
      // meadow rise; a narrow high crest here lifts the clearing's outer flank.
      const centralEasternFoothillCrest = 18 * gaussian(
        centralEasternFoothillDistance, 145
      );
      const centralEasternFoothillMass = ellipticalRadial(
        worldX, worldZ, -390, 485, 220, 170, 18
      );
      // A shallow offset swale breaks the shoulder and preserves a natural
      // low route between the central woodland and the eastern ridge.
      const centralEasternFoothillSwaleDistance = distanceToPolyline(
        worldX, worldZ, [
          [-535, 210], [-425, 315], [-315, 455], [-220, 610], [-135, 785]
        ]
      );
      const centralEasternFoothillSwale = -6.5 * gaussian(
        centralEasternFoothillSwaleDistance, 52
      );
      // A broad saddle lowers the outer flank where the central woodland
      // shoulder otherwise overwhelms the foothill connection. It fades well
      // before the crest and keeps the route east open.
      const centralEasternFoothillOuterSwale = ellipticalRadial(
        worldX, worldZ, -650, 485, 170, 140, -18
      );
      // A low, broken wooded rim gives Ranger's Clearing a natural sense
      // of enclosure without turning the starting area into a flat bowl.
      // The southern opening remains broad so the player can see out toward
      // the river corridor and the route east.
      const clearingRimDistance = distanceToPolyline(
        worldX, worldZ, FOREST_RANGERS_CLEARING_RIM
      );
      const clearingRimShoulder = 5.2 * gaussian(clearingRimDistance, 55);
      const clearingRimCrest = 28.0 * gaussian(clearingRimDistance, 58);
      const clearingFloor = radial(worldX, worldZ, -1120, 520, 190, -3.0);
      // The starting meadow should feel gently rolling underfoot, not like a
      // flat staging pad. These broad, overlapping rises and a shallow swale
      // shape the floor itself while leaving the central route open.
      const clearingEasternRoll = ellipticalRadial(
        worldX, worldZ, -900, 535, 225, 155, 3.8
      );
      const clearingSouthernSwale = ellipticalRadial(
        worldX, worldZ, -1110, 650, 255, 105, -2.4
      );
      // Two wide, offset contours carry the open meadow into the surrounding
      // woodland: a low rounded rise and a shallow cross-slope swale. Their
      // overlapping footprints avoid straight bands or isolated mound shapes.
      const clearingWesternMeadowRise = ellipticalRadial(
        worldX, worldZ, -1000, 390, 260, 75, 65
      );
      const clearingMeadowCrossSwale = ellipticalRadial(
        worldX, worldZ, -1180, 360, 220, 120, -2.0
      );
      const elderHummock = radial(worldX, worldZ, -1420, 80, 190, 3.2);
      const mossfallCut = radial(worldX, worldZ, -520, 80, 105, -9.5);
      const marshBasin = radial(worldX, worldZ, -360, 760, 175, -4.2);
      // Spread the wetland into a broad east-west lowland. The elongated
      // shelf joins the feeder valley while avoiding a circular crater shape.
      const marshWetlandLowland = ellipticalRadial(
        worldX, worldZ, -360, 760, 300, 170, -6.2
      );
      // A low wooded spine separates the eastern wetland edge from the
      // Kingdom approach without forming a wall across the travel corridor.
      const easternWoodlandDistance = distanceToPolyline(
        worldX, worldZ, FOREST_EASTERN_WOODLAND_RISE
      );
      const easternWoodlandShoulder = 1.8 * gaussian(easternWoodlandDistance, 178);
      const easternWoodlandCrest = 4.6 * gaussian(easternWoodlandDistance, 92);
      // A shallow feeder hollow joins the western woodland slopes to the
      // southern river valley; the broad floor avoids a trench-like cut.
      const westernHollowDistance = distanceToPolyline(
        worldX, worldZ, FOREST_WESTERN_HOLLOW_FEEDER
      );
      const westernHollow = -2.1 * gaussian(westernHollowDistance, 52);
      const westernHollowCut = -0.65 * gaussian(westernHollowDistance, 16);
      return rolling + westernUplandMass + northernLowBasin +
        northwesternWoodlandShoulder + upperWoodlandSaddle +
        southernWoodlandShelf + westernWoodlandHummock + northernWoodlandShoulder +
        westernSouthernBench + clearingEasternShoulder +
        mistwoodRangeShoulder + mistwoodRangeCrest + mistwoodWesternPeak + mistwoodEasternPeak + mistwoodClearingCrown + mistwoodNorthCrown +
        westernSpineShoulder + westernSpine + southernRidgeShoulder + southernRidge +
        northRootwoodShoulder + northRootwoodRidge + riverValley + riverFloodplain +
        riverTerrace + riverbed + southernRiverOutletApron +
        tributaryValley + tributaryBed + marshFeederValley +
        marshFeederCut + marshRiverConfluence + riverOutletNotch +
        westernTributaryValley + westernTributaryBed +
        westernRiverConfluence + easternRidgeShoulder + easternRidge +
        centralEasternFoothillShoulder + centralEasternFoothillCrest +
        centralEasternFoothillMass + centralEasternFoothillSwale +
        centralEasternFoothillOuterSwale + clearingRimShoulder + clearingRimCrest + clearingFloor +
        clearingEasternRoll + clearingSouthernSwale +
        clearingWesternMeadowRise + clearingMeadowCrossSwale +
        centralWoodlandShoulder + centralWoodlandCrest + centralWoodlandSwale + elderHummock +
        mossfallCut + marshBasin + marshWetlandLowland +
        easternWoodlandShoulder + easternWoodlandCrest +
        westernHollow + westernHollowCut;
    }

    case "highlands": {
      const ridgeDistance = distanceToPolyline(worldX, worldZ, WORLD_MOUNTAIN_RIDGE);
      // Build the primary range as a continuous alpine crest with a wide
      // structural shoulder. The narrow crest runs the full authored ridge
      // instead of relying on three isolated summit domes; the broad shoulder
      // ties it into the massif and keeps the profile from reading as a wall.
      const mainSpineShoulder = 24 * gaussian(ridgeDistance, 260);
      // Five-octave simplex fBm and ridged multifractal detail break the
      // long rounded crest into weathered horns and narrow alpine ribs. The
      // distance envelope confines this relief to the authored mountain spine;
      // the normalized power redistribution keeps the valley floor unchanged.
      const jaggedRidgeRelief = 34 * gaussian(ridgeDistance, 285) *
        sampleRidgedMountainSignal(worldX, worldZ);
      const mainSpine = 42 * gaussian(ridgeDistance, 150);
      // Three broad summit domes create a rounded, irregular alpine skyline.
      // Their wide Gaussian shoulders overlap the main ridge instead of
      // producing isolated spikes or angular low-poly peaks.
      const westernSummitDome = radial(worldX, worldZ, 650, -1660, 245, 24);
      // Northwatch's crown is narrower than the massif beneath it, with a
      // slightly offset crest and a shallow lee-side notch. The overlapping
      // fields break the broad mesa-like silhouette without introducing
      // sharp ridges or disturbing the southern approach to the summit.
      const northwatchSummitDome = radial(worldX, worldZ, 1120, -1510, 220, 6);
      // Break the former single summit dome into a connected, asymmetrical
      // crown: a western horn, a higher central shoulder and an eastern tooth.
      // The broad bases overlap, while the shallow saddle keeps their skyline
      // distinct without creating detached spikes.
      const northwatchWesternHorn = ellipticalRadial(
        worldX, worldZ, 850, -1510, 540, 490, 50
      );
      const northwatchBackboneCentralCrown = ellipticalRadial(
        worldX, worldZ, 1120, -1510, 430, 450, 52
      );
      const northwatchEasternTooth = ellipticalRadial(
        worldX, worldZ, 1380, -1480, 275, 250, 54
      );
      // Deep, broad saddles separate the three weathered summit shoulders.
      // They remain rounded so the skyline is broken without becoming spiky.
      const northwatchWesternSaddle = ellipticalRadial(
        worldX, worldZ, 980, -1510, 240, 180, -18
      );
      const northwatchEasternSaddle = ellipticalRadial(
        worldX, worldZ, 1250, -1470, 108, 76, -42
      );
      const northwatchCrownRidgeDistance = distanceToPolyline(
        worldX, worldZ, [
          [760, -1515], [850, -1510], [980, -1510],
          [1120, -1510], [1250, -1470], [1380, -1480]
        ]
      );
      const northwatchCrownShoulder = 7.5 * gaussian(
        northwatchCrownRidgeDistance, 105
      );
      // A long, weathered northern shoulder gives the summit a second
      // skyline tier and keeps the approach from reading as one round dome.
      const northwatchNorthFaceRidge = ellipticalRadial(
        worldX, worldZ, 1150, -1650, 240, 145, 36
      );
      // A broken, high alpine backbone rises behind the crown. The offset
      // crest and two short buttresses create a jagged mountain skyline while
      // their wide shoulders blend into the existing massif.
      const northwatchBackboneDistance = distanceToPolyline(
        worldX, worldZ, [
          [790, -1730], [930, -1770], [1080, -1785],
          [1240, -1740], [1390, -1660], [1510, -1550]
        ]
      );
      const northwatchBackboneShoulder = 18 * gaussian(
        northwatchBackboneDistance, 155
      );
      const northwatchBackboneCrest = 38 * gaussian(
        northwatchBackboneDistance, 92
      );
      // Three connected alpine crowns add a broken skyline above the broad
      // massif. Their shoulders overlap the backbone, while shallow saddles
      // retain a continuous traversable ridge rather than isolated spikes.
      const northwatchBackboneWesternCrown = ellipticalRadial(
        worldX, worldZ, 930, -1770, 135, 112, 42
      );
      const northwatchBackboneCentralPeak = ellipticalRadial(
        worldX, worldZ, 1080, -1785, 145, 118, 48
      );
      const northwatchBackboneEasternCrown = ellipticalRadial(
        worldX, worldZ, 1240, -1740, 138, 116, 40
      );
      const northwatchCrownSaddleWest = ellipticalRadial(
        worldX, worldZ, 1000, -1775, 58, 75, -10
      );
      const northwatchCrownSaddleEast = ellipticalRadial(
        worldX, worldZ, 1160, -1760, 62, 72, -9
      );
      const northwatchWesternButtressDistance = distanceToPolyline(
        worldX, worldZ, [[900, -1740], [840, -1630], [800, -1515]]
      );
      const northwatchWesternButtress = 16 * gaussian(
        northwatchWesternButtressDistance, 150
      );
      const northwatchEasternButtressDistance = distanceToPolyline(
        worldX, worldZ, [[1390, -1660], [1460, -1550], [1510, -1430]]
      );
      const northwatchEasternButtress = 19 * gaussian(
        northwatchEasternButtressDistance, 48
      );
      // Two broad erosion couloirs cut into the front face, separating
      // buttresses and giving the summit a readable rocky relief at distance.
      const northwatchFrontCouloirA = -17 * gaussian(
        distanceToPolyline(worldX, worldZ, [
          [960, -1450], [990, -1350], [1040, -1260]
        ]), 34
      );
      const northwatchFrontCouloirB = -14 * gaussian(
        distanceToPolyline(worldX, worldZ, [
          [1320, -1450], [1350, -1350], [1390, -1260]
        ]), 31
      );
      const northwatchCrownRidge = 8 * gaussian(
        northwatchCrownRidgeDistance, 120
      );
      // Erosion has cut two oblique gullies into the summit flanks. Their
      // broad troughs separate the crown shoulders and feed the cirque below.
      const northwatchWestGullyDistance = distanceToPolyline(
        worldX, worldZ, [
          [910, -1485], [950, -1525], [1000, -1570], [1040, -1600]
        ]
      );
      const northwatchWestGully = -1.5 * gaussian(
        northwatchWestGullyDistance, 130
      );
      const northwatchEastGullyDistance = distanceToPolyline(
        worldX, worldZ, [
          [1305, -1370], [1285, -1435], [1240, -1505], [1190, -1570]
        ]
      );
      const northwatchEastGully = -1.5 * gaussian(
        northwatchEastGullyDistance, 48
      );
      const northwatchLeeNotch = radial(worldX, worldZ, 1245, -1485, 92, -3.2);
      const easternSummitDome = radial(worldX, worldZ, 1510, -1260, 235, 27);
      // Widen the main massif into a coherent mountain body beneath the ridge.
      const massifShoulder = radial(worldX, worldZ, 1080, -1510, 365, 18);
      const westernFoothillBench = radial(worldX, worldZ, 430, -1370, 310, 7);
      // A broad western apron carries the massif down toward the ravine
      // crossing. The lower pass saddle keeps the approach traversable.
      const westernGatewayApron = radial(worldX, worldZ, 260, -650, 390, 13);
      const gatewayFoothillRise = radial(worldX, worldZ, 300, -600, 250, 30);
      const passApproachSaddle = radial(worldX, worldZ, 430, -790, 155, -32);
      // A broad western buttress descends from the main massif toward the
      // foothills, giving the mountain a connected shoulder rather than a
      // single narrow ridge line.
      const westernButtressDistance = distanceToPolyline(
        worldX, worldZ, HIGHLANDS_WESTERN_BUTTRESS
      );
      const westernButtressShoulder = 2.2 * gaussian(westernButtressDistance, 210);
      const westernButtress = 8.5 * gaussian(westernButtressDistance, 220);
      // A second, broad ridge branch runs along the northern face of the
      // massif. Its overlapping rounded field adds a layered alpine skyline
      // rather than leaving the range as three isolated summit bumps.
      const northernSpurDistance = distanceToPolyline(
        worldX, worldZ, HIGHLANDS_NORTHERN_SPUR
      );
      const northernSpurShoulder = 4.2 * gaussian(northernSpurDistance, 205);
      const northernSpur = 13 * gaussian(northernSpurDistance, 100);
      // The eastern buttress carries the ridge down into the lower mountain
      // shoulders, avoiding a thin crest that abruptly ends above the valley.
      const easternButtressDistance = distanceToPolyline(
        worldX, worldZ, HIGHLANDS_EASTERN_BUTTRESS
      );
      const easternButtressShoulder = 5.5 * gaussian(easternButtressDistance, 195);
      const easternButtress = 16 * gaussian(easternButtressDistance, 130);
      // A broad outer shoulder ridge parallels the hanging-valley wall. It
      // gives the north-east massif a second connected spine instead of a
      // single wall rising abruptly above the tributary floor.
      const northeastShoulderRidge = 7.2 * gaussian(
        distanceToPolyline(worldX, worldZ, HIGHLANDS_NORTHEAST_SHOULDER_RIDGE), 92
      );
      const easternSpurDistance = distanceToPolyline(
        worldX, worldZ, HIGHLANDS_EASTERN_SPUR
      );
      const easternSpurShoulder = 2.6 * gaussian(easternSpurDistance, 190);
      const easternSpur = 13 * gaussian(easternSpurDistance, 100);
      // A broad horseshoe headwall and sheltered hollow add an eroded
      // cirque form to the eastern massif instead of another isolated peak.
      const easternCirqueRim = 27 * gaussian(
        distanceToPolyline(worldX, worldZ, HIGHLANDS_EASTERN_CIRQUE_RIM), 82
      );
      const easternCirqueBowl = radial(worldX, worldZ, 1620, -930, 130, -18);
      // A second, western cirque cuts into the massif above the main glacial
      // trough. Its broken rim and outlet make it a connected headwater basin.
      const westernCirqueRimDistance = distanceToPolyline(
        worldX, worldZ, HIGHLANDS_WESTERN_CIRQUE_RIM
      );
      const westernCirqueRim = 8.2 * gaussian(westernCirqueRimDistance, 90);
      const westernCirqueBowl = radial(worldX, worldZ, 500, -1250, 165, -28);
      const westernCirqueShoulder = radial(worldX, worldZ, 515, -1510, 205, 5.5);
      const westernCirqueOutletDistance = distanceToPolyline(
        worldX, worldZ, HIGHLANDS_WESTERN_CIRQUE_OUTLET
      );
      const westernCirqueOutlet = -5.2 * gaussian(westernCirqueOutletDistance, 52);
      const westernCirqueOutletCut = -1.35 * gaussian(westernCirqueOutletDistance, 17);
      // A shallow, water-cut headwater channel links the Northwatch shoulder
      // to the cirque outlet, with a broad weathered trough and inner incision.
      const northwatchRunoffDistance = distanceToPolyline(
        worldX, worldZ, HIGHLANDS_NORTHWATCH_RUNOFF
      );
      const northwatchRunoffTrough = -4.4 * gaussian(northwatchRunoffDistance, 43);
      const northwatchRunoffIncision = -1.25 * gaussian(northwatchRunoffDistance, 13);
      const northwatchRunoffFan = radial(worldX, worldZ, 515, -1205, 82, -1.5);
      const cirqueSideRavineDistance = distanceToPolyline(
        worldX, worldZ, HIGHLANDS_CIRQUE_SIDE_RAVINE
      );
      const cirqueSideRavineTrough = -2.8 * gaussian(cirqueSideRavineDistance, 31);
      const cirqueSideRavineIncision = -0.9 * gaussian(cirqueSideRavineDistance, 9);
      const cirqueSideRavineConfluence = radial(worldX, worldZ, 730, -1320, 48, -1.4);
      // Widen the western cirque outlet where it joins the main glacial
      // trough, forming a soft depositional hollow instead of a sharp junction.
      const westernCirqueConfluence = radial(worldX, worldZ, 220, -960, 92, -3.4);
      // Erosion carries the eastern cirque hollow through the foothills and
      // into the lower southern shoulder, extending its drainage corridor.
      const easternFoothillOutletDistance = distanceToPolyline(
        worldX, worldZ, HIGHLANDS_EASTERN_FOOTHILL_OUTLET
      );
      const easternFoothillOutlet = -24 * gaussian(easternFoothillOutletDistance, 48);
      const easternFoothillIncision = -3 * gaussian(easternFoothillOutletDistance, 16);
      // Broaden the outlet's lower junction into a shallow foothill hollow.
      // This softens the meeting of the southern spur and the descending
      // drainage corridor without erasing either surrounding ridge.
      const easternFoothillConfluence = radial(
        worldX, worldZ, 1320, -610, 128, -3.2
      );
      const easternFoothillFan = radial(worldX, worldZ, 1190, -245, 145, -1.8);
      // A broad trough carries the central glacial valley into the eastern
      // foothills. A narrower inner incision and softened outlet hollow give
      // the route a continuous drainage profile across the lower slopes.
      const southeastDrainageDistance = distanceToPolyline(
        worldX, worldZ, HIGHLANDS_SOUTHEAST_DRAINAGE
      );
      const southeastDrainageTrough = -8.5 * gaussian(southeastDrainageDistance, 62);
      const southeastDrainageIncision = -1.9 * gaussian(southeastDrainageDistance, 19);
      const southeastDrainageConfluence = radial(
        worldX, worldZ, 1320, -610, 92, -2.8
      );
      // The eastern wall is a wide shoulder rather than a hard cliff edge.
      // It keeps the new corridor legible while preserving a walkable valley.
      const southeastWallDistance = distanceToPolyline(
        worldX, worldZ, HIGHLANDS_SOUTHEAST_VALLEY_WALL
      );
      const southeastValleyShoulder = 3.8 * gaussian(southeastWallDistance, 118);
      const southeastValleyCrest = 6.4 * gaussian(southeastWallDistance, 58);
      const southeastEasternWallDistance = distanceToPolyline(
        worldX, worldZ, HIGHLANDS_SOUTHEAST_EASTERN_WALL
      );
      const southeastEasternShoulder = 5.6 * gaussian(
        southeastEasternWallDistance, 126
      );
      const southeastEasternCrest = 10.5 * gaussian(
        southeastEasternWallDistance, 62
      );
      const southeastSouthernSpineDistance = distanceToPolyline(
        worldX, worldZ, HIGHLANDS_SOUTHEAST_SOUTHERN_SPINE
      );
      const southeastSouthernShoulder = 4.2 * gaussian(
        southeastSouthernSpineDistance, 132
      );
      const southeastSouthernCrest = 7.2 * gaussian(
        southeastSouthernSpineDistance, 64
      );
      // Continue the outlet as a shallow, widening alluvial channel through
      // the lower foothills. The fixed alignment avoids a detached basin or
      // a procedural river route; only the erosion cross-section is smooth.
      const easternFoothillFanChannelDistance = distanceToPolyline(
        worldX, worldZ, HIGHLANDS_EASTERN_FOOTHILL_FAN_CHANNEL
      );
      const easternFoothillFanChannel = -5.2 * gaussian(
        easternFoothillFanChannelDistance, 52
      );
      const easternFoothillFanIncision = -1.4 * gaussian(
        easternFoothillFanChannelDistance, 15
      );
      const easternFoothillFanApron = ellipticalRadial(
        worldX, worldZ, 1205, -305, 205, 115, -1.6
      );
      // Erosion carries the cirque hollow down through the eastern foothills.
      // The broad trough and narrow channel remain terrain forms only; they
      // do not imply water placement or a finished stream asset.
      const cirqueOutletDistance = distanceToPolyline(
        worldX, worldZ, HIGHLANDS_CIRQUE_OUTLET
      );
      const cirqueOutletTrough = -6.5 * gaussian(cirqueOutletDistance, 68);
      const cirqueOutletCut = -1.8 * gaussian(cirqueOutletDistance, 19);
      // Keep the glacial trough visibly lower than the surrounding massif,
      // even where broad summit shoulders approach it. The wider profile also
      // avoids an abrupt cross-slope where the authored river follows the trough.
      const glacialValley = -78 * gaussian(
        distanceToPolyline(worldX, worldZ, HIGHLANDS_GLACIAL_VALLEY), 170
      );
      // A deeper central trough preserves the glacial basin floor without
      // steepening the river's outer eastern wall.
      const glacialBasinDeepening = radial(
        worldX, worldZ, 900, -1190, 150, -4
      );
      const highlandsRiverBendNotch = radial(
        worldX, worldZ, 1267.5, -1241.875, 25, -2.5
      );
      // A broad, stepped shoulder above the trough breaks up the long valley
      // walls and creates natural benches for traversable routes.
      const centralValleyBench = 5.5 * gaussian(
        distanceToPolyline(worldX, worldZ, HIGHLANDS_CENTRAL_BENCH), 78
      );
      const hangingValleyDistance = distanceToPolyline(
        worldX, worldZ, HIGHLANDS_NORTHEAST_HANGING_VALLEY
      );
      const hangingValley = -40 * gaussian(hangingValleyDistance, 110);
      const hangingValleyCut = -4.2 * gaussian(hangingValleyDistance, 30);
      const hangingValleyWall = 6.2 * gaussian(
        distanceToPolyline(worldX, worldZ, HIGHLANDS_NORTHEAST_VALLEY_WALL), 86
      );
      // The confluence is a widened low saddle where the side valley meets
      // the main glacial trough, avoiding a sharp artificial T-junction.
      const valleyConfluence = -3.2 * gaussian(
        Math.hypot(worldX - 1300, worldZ + 1090), 92
      );
      // The pass drains west into the gateway foothills through a shallow,
      // connected outlet ravine. A wide trough and narrow inner incision
      // preserve a natural valley shape at both traversal and terrain scale.
      const passOutletDistance = distanceToPolyline(
        worldX, worldZ, HIGHLANDS_BROKEN_PASS_OUTLET
      );
      const passOutletTrough = -5.8 * gaussian(passOutletDistance, 58);
      const passOutletIncision = -1.35 * gaussian(passOutletDistance, 17);
      const passOutletFan = radial(worldX, worldZ, 255, -555, 155, -2.1);
      // The north-flank tributary joins the pass outlet through a broad swale
      // and a restrained inner channel, making the saddle part of a connected
      // drainage network rather than an isolated terrain depression.
      const passTributaryDistance = distanceToPolyline(
        worldX, worldZ, HIGHLANDS_PASS_NORTH_TRIBUTARY
      );
      const passTributarySwale = -3.6 * gaussian(passTributaryDistance, 38);
      const passTributaryCut = -1.05 * gaussian(passTributaryDistance, 12);
      const passTributaryConfluence = radial(worldX, worldZ, 520, -780, 58, -1.8);
      // The north and south flanks form a broad mountain gateway around the
      // pass. Rounded shoulders and narrower crests give the saddle a clear
      // silhouette without turning the crossing into a narrow artificial cut.
      const passNorthDistance = distanceToPolyline(
        worldX, worldZ, HIGHLANDS_BROKEN_PASS_NORTH_SHOULDER
      );
      const passNorthShoulder = 4.6 * gaussian(passNorthDistance, 148);
      const passNorthCrest = 8.2 * gaussian(passNorthDistance, 72);
      const passSouthDistance = distanceToPolyline(
        worldX, worldZ, HIGHLANDS_BROKEN_PASS_SOUTH_SHOULDER
      );
      const passSouthShoulder = 4.2 * gaussian(passSouthDistance, 142);
      const passSouthCrest = 7.4 * gaussian(passSouthDistance, 70);
      const passGatewaySaddle = radial(worldX, worldZ, 520, -790, 118, -8.5);
      // A broad southern spur descends from the central massif toward the
      // lower eastern foothills. Its rounded shoulders keep the range
      // connected instead of ending as a single high ridge line.
      const southernSpurDistance = distanceToPolyline(
        worldX, worldZ, HIGHLANDS_SOUTHERN_SPUR
      );
      const southernSpurShoulderLine = 2.3 * gaussian(southernSpurDistance, 205);
      const southernSpur = 8.5 * gaussian(southernSpurDistance, 92);
      const southernSpurShoulder = radial(worldX, worldZ, 1190, -690, 245, 5.5);
      const spurSaddle = radial(worldX, worldZ, 1010, -760, 115, -4.5);
      const northwatchShoulder = radial(worldX, worldZ, 1120, -1510, 175, 8);
      const brokenPassSaddle = radial(worldX, worldZ, 520, -780, 145, -7);
      // This secondary shoulder carries the north-west massif down toward
      // the pass approach, adding a connected foothill rather than a lone
      // summit bump.
      const northwestShoulderDistance = distanceToPolyline(
        worldX, worldZ, HIGHLANDS_NORTHWEST_SHOULDER
      );
      const northwestShoulder = 2.2 * gaussian(northwestShoulderDistance, 205);
      const northwestCrest = 5.2 * gaussian(northwestShoulderDistance, 105);
      // A broad, low eastern foothill spine ties the outer mountain wall into
      // the lower drainage basin while leaving the existing outlet open.
      const easternFoothillSpineDistance = distanceToPolyline(
        worldX, worldZ, HIGHLANDS_EASTERN_FOOTHILL_SPINE
      );
      const easternFoothillSpineShoulder = 1.8 * gaussian(easternFoothillSpineDistance, 190);
      const easternFoothillSpine = 4.4 * gaussian(easternFoothillSpineDistance, 98);
      return jaggedRidgeRelief + mainSpineShoulder + mainSpine + westernSummitDome + northwatchSummitDome +
        northwatchWesternHorn + northwatchBackboneCentralCrown + northwatchEasternTooth +
        northwatchWesternSaddle + northwatchEasternSaddle + northwatchCrownShoulder + northwatchNorthFaceRidge +
        northwatchBackboneShoulder + northwatchBackboneCrest +
        northwatchBackboneWesternCrown + northwatchBackboneCentralPeak + northwatchBackboneEasternCrown +
        northwatchCrownSaddleWest + northwatchCrownSaddleEast +
        northwatchWesternButtress + northwatchEasternButtress +
        northwatchFrontCouloirA + northwatchFrontCouloirB + northwatchCrownRidge +
        northwatchWestGully + northwatchEastGully + northwatchLeeNotch +
        easternSummitDome + massifShoulder + westernFoothillBench +
        westernGatewayApron + gatewayFoothillRise + passApproachSaddle +
        westernButtressShoulder + westernButtress + northernSpurShoulder + northernSpur + easternButtressShoulder + easternButtress + northeastShoulderRidge + easternSpurShoulder + easternSpur +
        easternCirqueRim + easternCirqueBowl + westernCirqueRim +
        westernCirqueBowl + westernCirqueShoulder + westernCirqueOutlet +
        westernCirqueOutletCut + northwatchRunoffTrough + northwatchRunoffIncision +
        northwatchRunoffFan + cirqueSideRavineTrough + cirqueSideRavineIncision +
        cirqueSideRavineConfluence + westernCirqueConfluence + easternFoothillOutlet +
        easternFoothillIncision + easternFoothillConfluence + easternFoothillFan +
        southeastDrainageTrough + southeastDrainageIncision +
        southeastDrainageConfluence + southeastValleyShoulder + southeastValleyCrest +
        southeastEasternShoulder + southeastEasternCrest +
        southeastSouthernShoulder + southeastSouthernCrest +
        easternFoothillFanChannel + easternFoothillFanIncision +
        easternFoothillFanApron + cirqueOutletTrough + cirqueOutletCut + glacialValley + glacialBasinDeepening + highlandsRiverBendNotch + centralValleyBench +
        hangingValley + hangingValleyCut + hangingValleyWall +
        valleyConfluence + passOutletTrough + passOutletIncision +
        passOutletFan + passTributarySwale + passTributaryCut +
        passTributaryConfluence + passNorthShoulder + passNorthCrest +
        passSouthShoulder + passSouthCrest + passGatewaySaddle +
        southernSpurShoulderLine + southernSpur +
        southernSpurShoulder + spurSaddle + northwatchShoulder + brokenPassSaddle +
        northwestShoulder + northwestCrest +
        easternFoothillSpineShoulder + easternFoothillSpine;
    }

    case "forgotten-kingdom": {
      // A broad high table supports Crownkeep; the lower western approach
      // keeps the ruined settlement region from reading as one flat plateau.
      const crownkeepTableland = radial(worldX, worldZ, 1510, 1320, 390, 7);
      const westernApproachLowland = radial(worldX, worldZ, 650, 760, 410, -3.5);
      // The western gate is a broad lower approach, rising gradually toward
      // the Old Village terrace instead of jumping straight onto the plateau.
      const westernGateBasin = radial(worldX, worldZ, 300, 500, 520, -5.5);
      const westernGateDepression = radial(worldX, worldZ, 400, 500, 250, -26);
      // A shallow cut carries the western approach through the escarpment
      // foot to the outskirts of the Old Village terrace. It stops short of
      // the settlement rise so the approach does not erase its raised ground.
      const gateCutDistance = distanceToPolyline(
        worldX, worldZ, KINGDOM_WESTERN_GATE_CUT
      );
      const gateApproachTrough = -4.8 * gaussian(gateCutDistance, 68);
      const gateApproachIncision = -1.25 * gaussian(gateCutDistance, 20);
      const villageApproachTerrace = radial(worldX, worldZ, 760, 800, 330, 4.5);
      const westernEscarpmentDistance = distanceToPolyline(
        worldX, worldZ, KINGDOM_WESTERN_ESCARPMENT
      );
      const westernEscarpmentShoulder = 4.2 * gaussian(
        westernEscarpmentDistance, 190
      );
      // A low, broad toe carries the escarpment into the western foothills.
      // Its restrained amplitude softens the outer slope without making a
      // second ridge or flattening the lower approach.
      const westernEscarpmentToe = 1.8 * gaussian(
        westernEscarpmentDistance, 300
      );
      const westernEscarpment = 13.5 * gaussian(
        westernEscarpmentDistance, 92
      );
      const easternTerrace = radial(worldX, worldZ, 1660, 920, 260, 4.5);
      // The far north-eastern fields roll into a broad outer shoulder before
      // easing down toward the eastern drainage. These low, overlapping forms
      // add landscape-scale variation without creating a straight strip or
      // a raised route-like band.
      const northeasternOuterFieldRise = ellipticalRadial(
        worldX, worldZ, 1830, 250, 240, 190, 11.0
      );
      const easternOuterFieldSwale = ellipticalRadial(
        worldX, worldZ, 1750, 650, 285, 185, -2.0
      );
      const crownkeepCrest = radial(worldX, worldZ, 1510, 1320, 230, 11);
      const sunkenCourtyard = radial(worldX, worldZ, 280, 1280, 165, -18);
      // A broken, asymmetric rim gives the courtyard a natural enclosing
      // landform while leaving its western side open to the approach.
      const courtyardRimDistance = distanceToPolyline(
        worldX, worldZ, KINGDOM_COURTYARD_RIM
      );
      const courtyardRim = 6.2 * gaussian(courtyardRimDistance, 72);
      // A low notch drains the courtyard toward the southern foothills. Its
      // broad swale and fine inner cut avoid a perfectly circular closed bowl.
      const courtyardOutletDistance = distanceToPolyline(
        worldX, worldZ, KINGDOM_COURTYARD_OUTLET
      );
      const courtyardOutletSwale = -13.5 * gaussian(courtyardOutletDistance, 54);
      const courtyardOutletCut = -4.5 * gaussian(courtyardOutletDistance, 17);
      // Continue the courtyard's outlet into the lower foothill shelf north
      // of the southern ridge. A broad, graded swale and restrained inner
      // cut carry the basin drainage across the rising foothill shelf.
      const courtyardFanDistance = distanceToPolyline(
        worldX, worldZ, KINGDOM_COURTYARD_OUTLET_FAN
      );
      const courtyardOutletFan = -82 * gaussian(courtyardFanDistance, 92);
      const courtyardOutletFanCut = -2.0 * gaussian(courtyardFanDistance, 22);
      // The old route descends from the village terrace to the courtyard's
      // open western rim through a shallow saddle, not a straight cliff.
      const courtyardApproachDistance = distanceToPolyline(
        worldX, worldZ, KINGDOM_COURTYARD_APPROACH
      );
      const courtyardApproach = -2.4 * gaussian(courtyardApproachDistance, 43);
      const villageRise = radial(worldX, worldZ, 720, 780, 210, 12.5);
      const southernRidgeDistance = distanceToPolyline(
        worldX, worldZ, KINGDOM_SOUTHERN_RIDGE
      );
      // The southern border rises into a connected, weathered mountain chain.
      const brokenCrownDistance = distanceToPolyline(
        worldX, worldZ, KINGDOM_BROKEN_CROWN_RANGE
      );
      const brokenCrownShoulder = 16 * gaussian(brokenCrownDistance, 245);
      const brokenCrownCrest = 30 * gaussian(brokenCrownDistance, 170);
      const brokenCrownWesternPeak = ellipticalRadial(
        worldX, worldZ, 560, 1690, 185, 145, 20
      );
      const brokenCrownEasternPeak = ellipticalRadial(
        worldX, worldZ, 1390, 1810, 205, 155, 23
      );
      // A second broken ridge encloses the eastern fields without blocking
      // the broad drainage corridor below it.
      const easternHighlandDistance = distanceToPolyline(
        worldX, worldZ, KINGDOM_EASTERN_HIGHLAND_RANGE
      );
      const easternHighlandShoulder = 11 * gaussian(easternHighlandDistance, 205);
      const easternHighlandCrest = 28 * gaussian(easternHighlandDistance, 108);

      const southernRidgeShoulder = 4.2 * gaussian(southernRidgeDistance, 250);
      // Broaden the crest so adjacent five-metre samples do not form a
      // sharp local ridge spike while preserving the connected mountain chain.
      const southernRidge = 12.5 * gaussian(southernRidgeDistance, 205);
      // A rounded spur ties Crownkeep's eastern shoulder into the southern
      // ridge, giving the castle hill a continuous landform connection.
      const crownkeepSpurDistance = distanceToPolyline(
        worldX, worldZ, KINGDOM_CROWNKEEP_SPUR
      );
      const crownkeepSpurBroadShoulder = 2.1 * gaussian(crownkeepSpurDistance, 205);
      const crownkeepSpur = 20 * gaussian(crownkeepSpurDistance, 88);
      const crownkeepSpurShoulder = radial(worldX, worldZ, 1540, 1390, 205, 3.2);
      // A broken, low central rise adds a second terrain scale between the
      // village approach and Crownkeep's southern ridge.
      const centralWesternRiseDistance = distanceToPolyline(
        worldX, worldZ, KINGDOM_CENTRAL_WESTERN_RISE
      );
      const centralWesternRiseShoulder = 1.7 * gaussian(centralWesternRiseDistance, 190);
      const centralWesternRise = 4.1 * gaussian(centralWesternRiseDistance, 94);
      // A shallow eastern drainage line descends from the outer farmland
      // shoulder toward the village lowlands; it remains broad enough to read
      // as a natural swale instead of a narrow artificial trench.
      const easternDrainageDistance = distanceToPolyline(
        worldX, worldZ, KINGDOM_EASTERN_DRAINAGE
      );
      const easternDrainage = -2.0 * gaussian(easternDrainageDistance, 48);
      const easternDrainageCut = -0.55 * gaussian(easternDrainageDistance, 15);
      // A low, broken farmland shoulder gives the northern outer fields a
      // readable rise between the western village approach and eastern
      // drainage. Its broad footprint keeps the route corridor open.
      const northernFarmlandDistance = distanceToPolyline(
        worldX, worldZ, KINGDOM_NORTHERN_FARMLAND_RISE
      );
      const northernFarmlandShoulder = 1.8 * gaussian(northernFarmlandDistance, 185);
      const northernFarmlandCrest = 4.2 * gaussian(northernFarmlandDistance, 92);
      // A shallow cross-saddle links the central farmland contours to the
      // Crownkeep approach. Its offset course avoids a straight channel and
      // keeps the transition readable as open, gently rolling lowland.
      const centralFarmlandSaddleDistance = distanceToPolyline(
        worldX, worldZ, [
          [850, 585], [960, 635], [1070, 710], [1175, 790], [1280, 875]
        ]
      );
      const centralFarmlandSaddle = -2.6 * gaussian(
        centralFarmlandSaddleDistance, 74
      );
      const centralFarmlandSaddleCut = -0.7 * gaussian(
        centralFarmlandSaddleDistance, 23
      );
      // Low shoulders on either side keep the saddle integrated into the
      // surrounding field relief instead of reading as a trench.
      const centralFarmlandShoulderDistance = distanceToPolyline(
        worldX, worldZ, [
          [820, 470], [955, 525], [1080, 600], [1190, 680], [1300, 770]
        ]
      );
      const centralFarmlandShoulder = 2.2 * gaussian(
        centralFarmlandShoulderDistance, 118
      );
      // A shallow, meandering lowland links the Old Village terrace to
      // Crownkeep's western approach. Its broad floor and faint inner swale
      // make the authored route feel terrain-led, not like a raised road.
      const crownkeepApproachDistance = distanceToPolyline(
        worldX, worldZ, KINGDOM_CROWNKEEP_WESTERN_APPROACH
      );
      const crownkeepApproachLowland = -2.1 * gaussian(crownkeepApproachDistance, 76);
      const crownkeepApproachSwale = -0.45 * gaussian(crownkeepApproachDistance, 23);
      // The open eastern farmland is shaped by overlapping, irregular low
      // rises and a shallow hollow. These broad forms break up the long
      // heightmap slopes without creating parallel bands or route-like strips.
      const easternFarmlandHummock = ellipticalRadial(
        worldX, worldZ, 1190, 610, 285, 205, 10.5
      );
      const easternFarmlandBench = ellipticalRadial(
        worldX, worldZ, 1510, 390, 245, 175, 2.3
      );
      const easternFarmlandHollow = ellipticalRadial(
        worldX, worldZ, 1370, 760, 220, 145, -1.9
      );
      // The central-eastern lowlands transition through a broad, broken
      // foothill swell rather than a long featureless heightmap slope.
      // Offset hollows interrupt the rise and leave natural drainage lanes.
      const centralEasternFoothillRise = ellipticalRadial(
        worldX, worldZ, 1030, 930, 315, 205, 11.5
      );
      const centralEasternFoothillShoulder = ellipticalRadial(
        worldX, worldZ, 1180, 1040, 230, 155, 1.6
      );
      const centralEasternFoothillHollow = ellipticalRadial(
        worldX, worldZ, 1260, 850, 245, 150, -2.5
      );
      const northernFoothillSwale = ellipticalRadial(
        worldX, worldZ, 940, 720, 265, 112, -1.25
      );
      return crownkeepTableland + westernApproachLowland +
        westernGateBasin + westernGateDepression + gateApproachTrough +
        gateApproachIncision + villageApproachTerrace + westernEscarpmentToe + westernEscarpmentShoulder + westernEscarpment +
        easternTerrace + northeasternOuterFieldRise + easternOuterFieldSwale +
        crownkeepCrest + sunkenCourtyard + courtyardRim +
        courtyardOutletSwale + courtyardOutletCut + courtyardOutletFan +
        courtyardOutletFanCut + courtyardApproach + villageRise +
        brokenCrownShoulder + brokenCrownCrest + brokenCrownWesternPeak +
        brokenCrownEasternPeak + easternHighlandShoulder + easternHighlandCrest +
        southernRidge + crownkeepSpurBroadShoulder + crownkeepSpur + crownkeepSpurShoulder +
        centralWesternRiseShoulder + centralWesternRise +
        northernFarmlandShoulder + northernFarmlandCrest +
        crownkeepApproachLowland + crownkeepApproachSwale +
        easternFarmlandHummock + easternFarmlandBench + easternFarmlandHollow +
        centralEasternFoothillRise + centralEasternFoothillShoulder +
        centralEasternFoothillHollow + northernFoothillSwale +
        centralFarmlandSaddle + centralFarmlandSaddleCut +
        centralFarmlandShoulder +
        easternDrainage + easternDrainageCut;
    }

    case "eclipse-sanctuary": {
      const outerRimDistance = distanceToPolyline(
        worldX, worldZ, SANCTUARY_OUTER_RIM
      );
      const outerRimShoulder = 2.3 * gaussian(outerRimDistance, 215);
      const outerRimRidge = 22 * gaussian(outerRimDistance, 92);
      const southernRimDistance = distanceToPolyline(
        worldX, worldZ, SANCTUARY_SOUTHERN_RIM
      );
      // Duskward's western skyline and southern peaks form a second horizon
      // beyond the caldera rim, leaving the central basin open and readable.
      const duskwardDistance = distanceToPolyline(
        worldX, worldZ, SANCTUARY_DUSKWARD_RANGE
      );
      const duskwardShoulder = 13 * gaussian(duskwardDistance, 225);
      const duskwardCrest = 32 * gaussian(duskwardDistance, 112);
      const southernPeakChainDistance = distanceToPolyline(
        worldX, worldZ, SANCTUARY_SOUTHERN_PEAK_CHAIN
      );
      const southernPeakShoulder = 12 * gaussian(southernPeakChainDistance, 220);
      const southernPeakCrest = 29 * gaussian(southernPeakChainDistance, 112);

      const southernRimShoulder = 2.5 * gaussian(southernRimDistance, 225);
      const southernRimRidge = 6.5 * gaussian(southernRimDistance, 110);
      // Continue the caldera's outer wall around its north-western arc.
      // The wide shoulder keeps the rim attached to the existing basin edge;
      // the narrower crest adds a readable skyline without closing the gate.
      const northwesternRimDistance = distanceToPolyline(
        worldX, worldZ, SANCTUARY_NORTHWESTERN_RIM
      );
      const northwesternRimShoulder = 2.8 * gaussian(northwesternRimDistance, 205);
      const northwesternRimCrest = 6.2 * gaussian(northwesternRimDistance, 104);
      // The sanctuary sits inside a broad enclosed basin, not merely a set
      // of isolated landmark bumps.
      const innerCalderaBasin = radial(worldX, worldZ, -900, -1080, 470, -18);
      // A shallow outer apron keeps the far north-west caldera tail below the broken rim.
      const northwesternOuterLowland = radial(worldX, worldZ, -1600, -1800, 150, -4);
      const innerApproach = -3.8 * gaussian(
        Math.hypot(worldX + 650, worldZ + 1080), 185
      );
      const sanctumShelf = radial(worldX, worldZ, -880, -1210, 80, 26);
      const moonwellHollow = radial(worldX, worldZ, -430, -1050, 185, -34);
      const outerShoulder = radial(worldX, worldZ, -1040, -920, 310, 3.5);
      // A low southern gate interrupts the caldera rim and gives the basin a
      // natural entry saddle. The narrow cut is nested inside a wider pass.
      const southernGateDistance = distanceToPolyline(
        worldX, worldZ, SANCTUARY_SOUTHERN_GATE
      );
      const southernGateSaddle = -5.8 * gaussian(southernGateDistance, 62);
      const southernGateCut = -1.4 * gaussian(southernGateDistance, 19);
      // A broad inner bench follows the eastern basin wall toward Moonwell.
      // It is a traversable shelf, not a flat platform or separate structure.
      const easternBasinBench = 4.4 * gaussian(
        distanceToPolyline(worldX, worldZ, SANCTUARY_EASTERN_BENCH), 82
      );
      // A shallow gully carries runoff from the southern gate and caldera rim
      // down toward the lower western inner basin. Its broad floor and soft
      // incision blend into the basin rather than cutting an artificial trench.
      const southwestGullyDistance = distanceToPolyline(
        worldX, worldZ, SANCTUARY_SOUTHWEST_GULLY
      );
      const southwestGullyValley = -4.2 * gaussian(southwestGullyDistance, 42);
      const southwestGullyCut = -1.1 * gaussian(southwestGullyDistance, 13);
      // The gully opens into a low, elongated apron inside the basin. This
      // softens the transition from the gate descent to the wider inner floor
      // without creating a circular pit or flattening the caldera wall.
      const southwestGateApron = ellipticalRadial(
        worldX, worldZ, -1130, -1330, 175, 130, -2.4
      );
      const innerNorthDistance = distanceToPolyline(
        worldX, worldZ, SANCTUARY_INNER_NORTH_SHOULDER
      );
      const innerNorthShoulder = 2.1 * gaussian(innerNorthDistance, 145);
      const innerNorthCrest = 16 * gaussian(innerNorthDistance, 66);
      const northFeederDistance = distanceToPolyline(
        worldX, worldZ, SANCTUARY_NORTH_BASIN_FEEDER
      );
      const northFeederSwale = -3.2 * gaussian(northFeederDistance, 42);
      const northFeederCut = -0.85 * gaussian(northFeederDistance, 14);
      const northFeederFan = ellipticalRadial(
        worldX, worldZ, -1170, -1170, 110, 76, -1.1
      );
      // A subdued inner-western bench breaks the long basin slope into a
      // natural traversable shoulder. It is deliberately broad and low so
      // the caldera floor and the existing southern drainage remain intact.
      const westernInnerBenchDistance = distanceToPolyline(
        worldX, worldZ, SANCTUARY_WESTERN_INNER_BENCH
      );
      const westernInnerBenchShoulder = 1.6 * gaussian(westernInnerBenchDistance, 175);
      const westernInnerBenchCrest = 3.8 * gaussian(westernInnerBenchDistance, 88);
      return duskwardShoulder + duskwardCrest +
        southernPeakShoulder + southernPeakCrest +
        outerRimShoulder + outerRimRidge +
        southernRimShoulder + southernRimRidge +
        northwesternRimShoulder + northwesternRimCrest + northwesternOuterLowland + innerCalderaBasin +
        innerApproach + sanctumShelf + moonwellHollow + outerShoulder +
        southernGateSaddle + southernGateCut + easternBasinBench +
        southwestGullyValley + southwestGullyCut + southwestGateApron +
        innerNorthShoulder + innerNorthCrest +
        northFeederSwale + northFeederCut + northFeederFan +
        westernInnerBenchShoulder + westernInnerBenchCrest;
    }

    default:
      return null;
  }
}
