import test from "node:test";
import assert from "node:assert/strict";
import { WORLD_LANDMARKS, WORLD_REGIONS } from "./world-layout.js";
import {
  FOREST_SANCTUARY_TRANSITION,
  HIGHLANDS_FOREST_TRANSITION_DESIGN
} from "./region-transitions.js";
import { sampleAuthoredRegionTerrainAt, sampleCompleteWorldTerrainAt, sampleFixedTerrainAt, sampleFixedTerrainHeight } from "./fixed-terrain-sampler.js";
import { sampleTerrainHeight } from "./terrain-grid.js";
import { sampleTransitionLandformAt } from "./transition-landform-sampler.js";

test("every authored surface landmark receives a finite height from its own region", () => {
  for (const landmark of WORLD_LANDMARKS) {
    if (landmark.region === "deep-below") continue;
    const sample = sampleFixedTerrainAt(landmark.x, landmark.z);
    assert.ok(sample, landmark.id);
    assert.equal(sample.regionId, landmark.region, landmark.id);
    assert.ok(Number.isFinite(sample.terrainHeight), landmark.id);
    assert.equal(sample.heightSource, "authored-heightmap+landform-detail");
  }
});

test("world coordinates are converted relative to each heightmap centre", () => {
  const cases = [
    { x: -1120, z: 520, regionId: "ancient-forest" },
    { x: 1120, z: -1510, regionId: "highlands" },
    { x: 720, z: 780, regionId: "forgotten-kingdom" },
    { x: -880, z: -1210, regionId: "eclipse-sanctuary" }
  ];

  for (const point of cases) {
    const sample = sampleFixedTerrainAt(point.x, point.z);
    assert.equal(sample?.regionId, point.regionId);
    assert.ok(Number.isFinite(sample?.terrainHeight));
    assert.equal(sample.worldX, point.x);
    assert.equal(sample.worldZ, point.z);
  }
});

test("Forest / Sanctuary overlap uses the same deterministic transition ownership", () => {
  const forestSide = sampleFixedTerrainAt(-978, -510);
  const sanctuarySide = sampleFixedTerrainAt(-950, -670);
  const sanctuaryOverlap = sampleFixedTerrainAt(-1300, -660);

  assert.equal(forestSide?.regionId, "ancient-forest");
  assert.equal(sanctuarySide?.regionId, "eclipse-sanctuary");
  assert.equal(sanctuaryOverlap?.regionId, "eclipse-sanctuary");
  assert.ok(Number.isFinite(forestSide?.terrainHeight));
  assert.ok(Number.isFinite(sanctuarySide?.terrainHeight));
  assert.ok(Number.isFinite(sanctuaryOverlap?.terrainHeight));
});

test("Highlands–Forest river gorge supplies continuous authored terrain through the former gap", () => {
  const samples = [
    [610, -420],
    [445, -270],
    [280, -120],
    [120, 30],
    [-40, 180],
    [-100, 280],
    [-260, 520]
  ].map(([x, z]) => sampleFixedTerrainAt(x, z));

  for (const sample of samples) {
    assert.ok(sample, "river connector sample must be covered");
    assert.ok(Number.isFinite(sample.terrainHeight));
    assert.equal(sample.transition?.corridorId, "highlands-forest-river");
    assert.equal(sample.heightSource, "authored-transition-cross-sections+carved-river-channel");
  }
  assert.equal(samples[0].regionId, "highlands");
  assert.equal(samples[4].regionId, "highlands");
  assert.equal(samples.at(-1).regionId, "ancient-forest");
  for (let i = 1; i < samples.length; i++) {
    assert.ok(samples[i].terrainHeight < samples[i - 1].terrainHeight,
      "river connector must descend downstream");
  }
  assert.ok(Math.abs(
    samples[0].terrainHeight - 169.741
  ) < 0.01, "upstream anchor must match measured Highlands source elevation");
  assert.ok(Math.abs(
    samples[4].terrainHeight - 16.305
  ) < 0.01, "intermediate channel anchor must include the authored 3.02 m bed cut");
  assert.ok(Math.abs(
    samples.at(-1).terrainHeight - 3.374
  ) < 0.01, "downstream anchor must match measured Forest outlet elevation");
});

test("complete 4 km world sampler never leaves an ungrounded sample", () => {
  for (let z = -2000; z <= 2000; z += 32) {
    for (let x = -2000; x <= 2000; x += 32) {
      const sample = sampleCompleteWorldTerrainAt(x, z);
      assert.ok(sample && Number.isFinite(sample.terrainHeight),
        "complete world terrain must be finite at (" + x + ", " + z + ")");
    }
  }
});

test("Highlands–Forest gorge fades its outer shoulder into regional terrain without an edge lip", () => {
  const a = [-40, 180];
  const b = [-260, 520];
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const length = Math.hypot(dx, dz);
  const normal = [-dz / length, dx / length];
  const progress = 0.78;
  const center = [a[0] + dx * progress, a[1] + dz * progress];
  let previous = null;
  let maximumStep = 0;
  for (let offset = 90; offset <= 130; offset += 1) {
    const sample = sampleFixedTerrainAt(
      center[0] + normal[0] * offset,
      center[1] + normal[1] * offset
    );
    assert.ok(sample, "edge fade sample at offset " + offset);
    if (previous !== null) {
      maximumStep = Math.max(maximumStep,
        Math.abs(sample.terrainHeight - previous));
    }
    previous = sample.terrainHeight;
  }
  const inner = sampleFixedTerrainAt(
    center[0] + normal[0] * 96,
    center[1] + normal[1] * 96
  );
  const edge = sampleFixedTerrainAt(
    center[0] + normal[0] * 120,
    center[1] + normal[1] * 120
  );
  assert.ok(inner.transition?.edgeBlend > 0.45 && inner.transition?.edgeBlend < 0.55,
    "the wider shoulder fade should be halfway blended at the inner survey point");
  assert.ok(edge.transition?.edgeBlend > 0.999);
  assert.ok(maximumStep < 2,
    `the gorge shoulder should ease into regional terrain without a lip; maximumStep=${maximumStep}`);
});

test("upstream river valley uses measured 180 m shoulders and tapers before biome ownership changes", () => {
  const transition = HIGHLANDS_FOREST_TRANSITION_DESIGN;
  const pointAt = progress => {
    const points = transition.centerline;
    const lengths = points.slice(1).map((point, index) =>
      Math.hypot(point[0] - points[index][0], point[1] - points[index][1])
    );
    const total = lengths.reduce((sum, length) => sum + length, 0);
    let remaining = progress * total;
    for (let index = 0; index < lengths.length; index++) {
      if (remaining <= lengths[index] || index === lengths.length - 1) {
        const a = points[index];
        const b = points[index + 1];
        const amount = Math.min(1, remaining / (lengths[index] || 1));
        const dx = b[0] - a[0];
        const dz = b[1] - a[1];
        const length = lengths[index] || 1;
        return {
          x: a[0] + dx * amount,
          z: a[1] + dz * amount,
          normal: [-dz / length, dx / length]
        };
      }
      remaining -= lengths[index];
    }
  };
  const upstream = pointAt(0.35);
  const middle = pointAt(0.68);
  const downstream = pointAt(0.755);
  const wideShoulder = sampleFixedTerrainAt(
    upstream.x + upstream.normal[0] * 150,
    upstream.z + upstream.normal[1] * 150
  );
  const taperedShoulder = sampleFixedTerrainAt(
    middle.x + middle.normal[0] * 130,
    middle.z + middle.normal[1] * 130
  );
  const downstreamOutside = sampleFixedTerrainAt(
    downstream.x + downstream.normal[0] * 150,
    downstream.z + downstream.normal[1] * 150
  );

  assert.ok(wideShoulder);
  assert.equal(wideShoulder.transition?.corridorId, "highlands-forest-river");
  assert.ok(wideShoulder.transition.edgeBlend > 0 &&
    wideShoulder.transition.edgeBlend < 1,
    "the 48 m outer fade should begin smoothly within the upstream shoulder");
  assert.ok(taperedShoulder);
  assert.equal(taperedShoulder.transition?.corridorId, "highlands-forest-river");
  assert.ok(taperedShoulder.transition.edgeBlend > 0 &&
    taperedShoulder.transition.edgeBlend < 1,
    "the tapered shoulder should begin blending only near its actual outer edge");
  assert.equal(downstreamOutside?.transition?.corridorId, undefined,
    "the valley must return to its 120 m footprint by the ownership switch");
});

test("river transition preserves the measured Forest outlet bank and complete authored cross-sections", () => {
  assert.equal(HIGHLANDS_FOREST_TRANSITION_DESIGN.status, "active");
  for (const station of HIGHLANDS_FOREST_TRANSITION_DESIGN.stations) {
    assert.equal(station.crossSection.length, 7);
    assert.ok(station.crossSection.every(point => Number.isFinite(point.height)));
  }
  const bank = sampleFixedTerrainAt(569.64, -464.396);
  assert.ok(bank);
  assert.equal(bank.transition?.corridorId, "highlands-forest-river");

  // The authored outlet cross-section is asymmetric: the Forest source
  // anchors its south-west shoulder. The central profile remains the
  // measured gorge cross-section; only the outer 24 m fades to the owner.
  const end = [-260, 520];
  const direction = [-220, 340];
  const length = Math.hypot(...direction);
  const normal = [-direction[1] / length, direction[0] / length];
  let measuredForestBankSamples = 0;
  for (const offset of [-120, -60, 0, 60, 120]) {
    const x = end[0] + normal[0] * offset;
    const z = end[1] + normal[1] * offset;
    const transition = sampleFixedTerrainAt(x, z);
    assert.ok(transition && Number.isFinite(transition.terrainHeight),
      "the complete outlet cross-section must remain covered");
    if (offset === 120) {
      // At the outer +120 m shoulder the 24 m edge fade is complete,
      // so the live surface must exactly meet its authored Forest source.
      const source = sampleAuthoredRegionTerrainAt("ancient-forest", x, z);
      assert.ok(source, "the measured south-west Forest shoulder must have source heights");
      assert.ok(Math.abs(
        transition.terrainHeight - transition.microreliefHeight - source.terrainHeight
      ) < 0.001,
        "the underlying fully faded Forest outlet shoulder must meet its measured heightfield");
      measuredForestBankSamples++;
    }
  }
  assert.equal(measuredForestBankSamples, 1);
});

test("regional source heights remain inspectable beneath the active transition", () => {
  const highlandsSource = sampleAuthoredRegionTerrainAt("highlands", 282.718, -122.471);
  const forestSource = sampleAuthoredRegionTerrainAt("ancient-forest", -40, 180);
  assert.ok(Number.isFinite(highlandsSource?.terrainHeight));
  assert.ok(Number.isFinite(forestSource?.terrainHeight));
  assert.ok(sampleFixedTerrainAt(282.718, -122.471),
    "the authored transition now supplies the former ownership gap");
});

test("unassigned space and points outside heightmap coverage return null", () => {
  assert.equal(sampleFixedTerrainAt(1990, 1990), null);
  assert.equal(sampleFixedTerrainAt(-1990, -1990), null);
});

test("invalid coordinates return null and height-only query is consistent", () => {
  assert.equal(sampleFixedTerrainAt(Number.NaN, 0), null);
  assert.equal(sampleFixedTerrainAt(0, Infinity), null);
  const sample = sampleFixedTerrainAt(-1120, 520);
  assert.equal(
    sampleFixedTerrainHeight(-1120, 520),
    sample.terrainHeight
  );
  assert.equal(sampleFixedTerrainHeight(Number.NaN, 0), null);
});


test("Highlands fixed sampler includes the authored western buttress in real terrain heights", () => {
  const ridge = sampleFixedTerrainAt(500, -1400);
  const nearby = sampleFixedTerrainAt(505, -1395);
  assert.equal(ridge?.regionId, "highlands");
  assert.equal(nearby?.regionId, "highlands");
  assert.ok(Number.isFinite(ridge.terrainHeight));
  assert.ok(Number.isFinite(ridge.terrainDetailHeight));
  assert.ok(Math.abs(
    ridge.terrainHeight - ridge.baseHeightmapHeight - ridge.terrainDetailHeight
  ) < 1e-9);
  assert.ok(Math.abs(nearby.terrainHeight - ridge.terrainHeight) < 4,
    "the buttress should remain continuous over a five-metre step");
});

test("fixed terrain combines broad heightmap elevation with authored local landform detail", () => {
  for (const point of [
    { x: -1420, z: 80, regionId: "ancient-forest" },
    { x: 1080, z: -1510, regionId: "highlands" },
    { x: 1510, z: 1320, regionId: "forgotten-kingdom" },
    { x: -880, z: -1210, regionId: "eclipse-sanctuary" }
  ]) {
    const sample = sampleFixedTerrainAt(point.x, point.z);
    assert.equal(sample.regionId, point.regionId);
    assert.ok(Number.isFinite(sample.baseHeightmapHeight));
    assert.ok(Number.isFinite(sample.terrainDetailHeight));
    assert.ok(Math.abs(
      sample.terrainHeight -
      (sample.baseHeightmapHeight + sample.terrainDetailHeight)
    ) < 1e-9);
    assert.equal(sample.heightSource, "authored-heightmap+landform-detail");
  }
});


test("bilinear height sampling rejects non-finite coordinates and malformed height data", () => {
  const grid = [[0, 10], [20, 30]];
  const dimensions = { width: 100, depth: 100 };

  assert.equal(sampleTerrainHeight(grid, NaN, 0, dimensions), null);
  assert.equal(sampleTerrainHeight(grid, 0, Infinity, dimensions), null);
  assert.equal(sampleTerrainHeight([[0, NaN], [20, 30]], 0, 0, dimensions), null);
  assert.equal(sampleTerrainHeight([[0, 10], [20]], 0, 0, dimensions), null);
  assert.equal(sampleTerrainHeight(grid, 0, 0, { width: 0, depth: 100 }), null);
});

test("bilinear height sampling preserves interpolation and inclusive outer edges", () => {
  const grid = [[0, 10], [20, 30]];
  const dimensions = { width: 100, depth: 100 };

  assert.equal(sampleTerrainHeight(grid, 0, 0, dimensions), 15);
  assert.equal(sampleTerrainHeight(grid, -50, -50, dimensions), 0);
  assert.equal(sampleTerrainHeight(grid, 50, 50, dimensions), 30);
  assert.equal(sampleTerrainHeight(grid, 51, 0, dimensions), null);
});


test("all authored surface-region outlines are covered by finite terrain samples", () => {
  const surfaceRegions = WORLD_REGIONS.filter(region => !region.underground);

  for (const region of surfaceRegions) {
    for (let i = 0; i < region.outline.length; i++) {
      const a = region.outline[i];
      const b = region.outline[(i + 1) % region.outline.length];

      for (const t of [0, 0.25, 0.5, 0.75]) {
        const x = a[0] + (b[0] - a[0]) * t;
        const z = a[1] + (b[1] - a[1]) * t;
        const sample = sampleFixedTerrainAt(x, z);

        assert.ok(sample, region.id + " boundary edge " + i + " at " + t);
        assert.ok(Number.isFinite(sample.terrainHeight),
          region.id + " finite boundary height at edge " + i);
      }
    }
  }
});

test("height samples remain finite across a regular interior lattice in every region", () => {
  const surfaceRegions = WORLD_REGIONS.filter(region => !region.underground);

  for (const region of surfaceRegions) {
    const xs = region.outline.map(point => point[0]);
    const zs = region.outline.map(point => point[1]);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minZ = Math.min(...zs);
    const maxZ = Math.max(...zs);
    let covered = 0;

    for (let row = 0; row <= 24; row++) {
      for (let column = 0; column <= 24; column++) {
        const x = minX + (maxX - minX) * column / 24;
        const z = minZ + (maxZ - minZ) * row / 24;
        const sample = sampleFixedTerrainAt(x, z);
        if (!sample) continue;
        assert.ok(Number.isFinite(sample.terrainHeight), region.id);
        covered++;
      }
    }

    assert.ok(covered > 0, region.id + " must contain sampled terrain");
  }
});


test("Forest / Sanctuary corridor blends both heightfields with its authored weights", () => {
  const [start, middle, end] = [
    [-978, -500],
    [-964, -590],
    [-950, -680]
  ];
  const startSample = sampleFixedTerrainAt(...start);
  const middleSample = sampleFixedTerrainAt(...middle);
  const endSample = sampleFixedTerrainAt(...end);

  assert.ok(startSample.transition);
  assert.ok(middleSample.transition);
  assert.ok(endSample.transition);
  assert.equal(startSample.transition.toWeight, 0);
  assert.ok(Math.abs(middleSample.transition.toWeight - 0.5) < 1e-8);
  assert.equal(endSample.transition.toWeight, 1);
  for (const sample of [startSample, middleSample, endSample]) {
    assert.ok(Number.isFinite(sample.terrainHeight));
    assert.ok(Math.abs(
      sample.terrainHeight -
      (sample.baseHeightmapHeight + sample.terrainDetailHeight)
    ) < 1e-10, "height components should sum within floating-point tolerance");
    assert.equal(sample.heightSource,
      "authored-heightmaps+blended-landform-detail");
  }
});

test("Forest / Sanctuary transition heights change continuously along the corridor", () => {
  const [start, end] = [
    FOREST_SANCTUARY_TRANSITION.centerline[0],
    FOREST_SANCTUARY_TRANSITION.centerline.at(-1)
  ];
  let previous = null;
  let maximumStep = 0;

  for (let i = 0; i <= 100; i++) {
    const t = i / 100;
    const x = start[0] + (end[0] - start[0]) * t;
    const z = start[1] + (end[1] - start[1]) * t;
    const sample = sampleFixedTerrainAt(x, z);
    assert.ok(sample, "corridor sample " + i);
    if (previous !== null) {
      maximumStep = Math.max(maximumStep,
        Math.abs(sample.terrainHeight - previous));
    }
    previous = sample.terrainHeight;
  }

  assert.ok(Number.isFinite(maximumStep));
  assert.ok(maximumStep < 5,
    "transition should not introduce a sudden elevation jump");
});


test("Forest–Kingdom connector blends across the shared diagonal boundary", () => {
  for (const z of [350, 500, 700, 900, 1000, 1050, 1090]) {
    const boundaryX = 150 - (z - 350) / 15;
    const blendStartX = Math.max(0, z > 950 ? -350 + 3 * (z - 950) : 0);
    const west = sampleFixedTerrainAt(blendStartX, z);
    const middleX = (blendStartX + boundaryX) * 0.5;
    const middle = sampleFixedTerrainAt(middleX, z);
    const edge = sampleFixedTerrainAt(boundaryX, z);
    assert.ok(west && middle && edge, "connector cross-section at Z=" + z);
    assert.equal(west.regionId, "ancient-forest");
    assert.equal(middle.regionId, "ancient-forest");
    assert.equal(edge.regionId, "ancient-forest");
    assert.ok(west.transition);
    assert.ok(middle.transition);
    assert.ok(edge.transition);
    assert.equal(west.transition.toWeight, 0);
    assert.ok(Math.abs(middle.transition.toWeight - 0.5) < 1e-6);
    assert.ok(Math.abs(edge.transition.toWeight - 1) < 1e-6);
    assert.ok(Number.isFinite(west.terrainHeight));
    assert.ok(Number.isFinite(middle.terrainHeight));
    assert.ok(Number.isFinite(edge.terrainHeight));

    const justKingdomSide = sampleFixedTerrainAt(boundaryX + 0.25, z);
    assert.ok(justKingdomSide, "Kingdom side exists at Z=" + z);
    assert.equal(justKingdomSide.regionId, "forgotten-kingdom");
    assert.ok(Math.abs(edge.terrainHeight - justKingdomSide.terrainHeight) < 0.25,
      "height seam at Z=" + z);
  }
});

test("Forest–Kingdom road transition control has real terrain beneath it", () => {
  const sample = sampleFixedTerrainAt(23.3, 304.75);
  assert.ok(sample);
  assert.equal(sample.regionId, "ancient-forest");
  assert.ok(Number.isFinite(sample.terrainHeight));
  assert.ok(sample.transition);
});

test("Highlands fixed terrain preserves the high summit above its glacial valley", () => {
  const summit = sampleFixedTerrainAt(1120, -1510);
  const valley = sampleFixedTerrainAt(900, -1190);
  const nearbySummit = sampleFixedTerrainAt(1125, -1505);

  assert.equal(summit?.regionId, "highlands");
  assert.equal(valley?.regionId, "highlands");
  assert.ok(Number.isFinite(summit?.terrainHeight));
  assert.ok(Number.isFinite(valley?.terrainHeight));
  assert.ok(summit.terrainHeight > valley.terrainHeight + 80,
    "Northwatch should remain clearly above the glacial trough");
  assert.ok(Math.abs(
    nearbySummit.terrainHeight - summit.terrainHeight
  ) < 6, `the summit surface should remain continuous over a five-metre step; summit=${summit.terrainHeight}, nearby=${nearbySummit.terrainHeight}`);
});


test("Forest–Kingdom connector cross-sections remain finite and smoothly blended", () => {
  for (const z of [360, 420, 560, 720, 880, 960, 1040, 1080]) {
    const boundaryX = 150 - (z - 350) / 15;
    const startX = Math.max(0, z > 950 ? -350 + 3 * (z - 950) : 0);
    let previous = null;
    for (let step = 0; step <= 20; step++) {
      const x = startX + (boundaryX - startX) * step / 20;
      const sample = sampleFixedTerrainAt(x, z);
      assert.ok(sample, "connector terrain at " + x + "," + z);
      assert.ok(Number.isFinite(sample.terrainHeight));
      if (previous !== null) {
        assert.ok(Math.abs(sample.terrainHeight - previous) < 8,
          "connector height changes smoothly at Z=" + z);
      }
      previous = sample.terrainHeight;
    }
  }
});

test("Highlands ridge and glacial valley have finite terrain through a broad transect", () => {
  let previous = null;
  let highest = -Infinity;
  let lowest = Infinity;
  for (let x = 650; x <= 1450; x += 20) {
    const sample = sampleFixedTerrainAt(x, -1370);
    assert.ok(sample, "Highlands transect at X=" + x);
    assert.equal(sample.regionId, "highlands");
    assert.ok(Number.isFinite(sample.terrainHeight));
    highest = Math.max(highest, sample.terrainHeight);
    lowest = Math.min(lowest, sample.terrainHeight);
    if (previous !== null) {
      assert.ok(Math.abs(sample.terrainHeight - previous) < 20,
        "ridge transect should not contain a near-vertical height spike at X=" + x +
        "; previous=" + previous.toFixed(2) +
        "; current=" + sample.terrainHeight.toFixed(2) +
        "; step=" + Math.abs(sample.terrainHeight - previous).toFixed(2));
    }
    previous = sample.terrainHeight;
  }
  assert.ok(highest > lowest + 20,
    "the transect should contain meaningful mountain relief");
});


test("new Forest and Kingdom macro landforms are present in the playable fixed terrain", () => {
  const westernTributary = sampleFixedTerrainAt(-1320, 700);
  const easternForestRidge = sampleFixedTerrainAt(-200, 760);
  const kingdomSouthernRidge = sampleFixedTerrainAt(1050, 1660);

  assert.equal(westernTributary?.regionId, "ancient-forest");
  assert.equal(easternForestRidge?.regionId, "ancient-forest");
  assert.equal(kingdomSouthernRidge?.regionId, "forgotten-kingdom");
  for (const sample of [
    westernTributary,
    easternForestRidge,
    kingdomSouthernRidge
  ]) {
    assert.ok(Number.isFinite(sample.terrainHeight));
    assert.ok(Number.isFinite(sample.terrainDetailHeight));
  }

  const forestRidgeFlank = sampleFixedTerrainAt(-200, 500);
  const kingdomRidgeFlank = sampleFixedTerrainAt(1050, 1400);
  assert.ok(easternForestRidge.terrainHeight >
    forestRidgeFlank.terrainHeight + 2);
  assert.ok(kingdomSouthernRidge.terrainHeight >
    kingdomRidgeFlank.terrainHeight + 3);
});


test("the Sanctuary southern caldera rim is part of the real surface terrain", () => {
  const rim = sampleFixedTerrainAt(-850, -1570);
  const innerSlope = sampleFixedTerrainAt(-850, -1350);
  assert.equal(rim?.regionId, "eclipse-sanctuary");
  assert.equal(innerSlope?.regionId, "eclipse-sanctuary");
  assert.ok(Number.isFinite(rim.terrainHeight));
  assert.ok(rim.terrainHeight > innerSlope.terrainHeight + 3);
});

test("Highlands southern spur forms a continuous lower ridge into the eastern foothills", () => {
  const crest = sampleFixedTerrainAt(1060, -700);
  const shoulder = sampleFixedTerrainAt(1068, -692);
  const offRidge = sampleFixedTerrainAt(1060, -590);

  assert.equal(crest?.regionId, "highlands");
  assert.equal(shoulder?.regionId, "highlands");
  assert.equal(offRidge?.regionId, "highlands");
  assert.ok(crest.terrainDetailHeight > offRidge.terrainDetailHeight,
    "the authored spur should lift its crest above the nearby lower foothill");
  assert.ok(Math.abs(crest.terrainHeight - shoulder.terrainHeight) < 2,
    "the spur must remain smooth over a short world-space step");
  assert.ok(Number.isFinite(offRidge.terrainHeight));
});

test("eastern cirque outlet is a smooth eroded landform connected to the foothills", () => {
  const channel = sampleFixedTerrainAt(1700, -820);
  const nearChannel = sampleFixedTerrainAt(1701, -820);
  const flank = sampleFixedTerrainAt(1780, -820);

  assert.equal(channel?.regionId, "highlands");
  assert.equal(nearChannel?.regionId, "highlands");
  assert.equal(flank?.regionId, "highlands");
  assert.ok(channel.terrainDetailHeight < flank.terrainDetailHeight,
    "the outlet trough should sit below its adjacent mountain flank");
  assert.ok(Math.abs(channel.terrainHeight - nearChannel.terrainHeight) < 1.5,
    "the outlet should not create a sharp height step");
});


test("main river now has finite terrain through the central connector and outlet", () => {
  for (const [x, z] of [
    [610, -420],
    [445, -270],
    [280, -120],
    [120, 30],
    [-40, 180],
    [-100, 280],
    [-260, 520],
    [-760, 1120],
    [-1108, 1410],
    [-1120, 1420]
  ]) {
    const sample = sampleFixedTerrainAt(x, z);
    assert.ok(sample, "main river must have terrain at (" + x + ", " + z + ")");
    assert.ok(Number.isFinite(sample.terrainHeight));
  }
});

test("live Highlands–Forest gorge has rounded rock shoulders around its river channel", () => {
  const [start, middle] = HIGHLANDS_FOREST_TRANSITION_DESIGN.centerline;
  const dx = middle[0] - start[0];
  const dz = middle[1] - start[1];
  const length = Math.hypot(dx, dz);
  const normal = [-dz / length, dx / length];
  const offsets = [-94, 0, 88];
  const samples = offsets.map(offset => sampleFixedTerrainAt(
    middle[0] + normal[0] * offset,
    middle[1] + normal[1] * offset
  ));
  const baseline = offsets.map(offset => sampleTransitionLandformAt(
    middle[0] + normal[0] * offset,
    middle[1] + normal[1] * offset,
    { ...HIGHLANDS_FOREST_TRANSITION_DESIGN, bankRelief: undefined }
  ));

  for (const sample of samples) {
    assert.ok(sample);
    assert.equal(sample.transition?.corridorId, "highlands-forest-river");
    assert.ok(Number.isFinite(sample.terrainHeight));
  }
  assert.ok(samples[0].terrainHeight > baseline[0].terrainHeight + 2.9);
  assert.ok(samples[2].terrainHeight > baseline[2].terrainHeight + 2.4);
  assert.ok(Math.abs(samples[1].terrainHeight - baseline[1].terrainHeight) < 1e-9,
    "the measured river centreline elevation must remain unchanged");
});


test("the complete 4 km square has real authored ground at all four outer corners", () => {
  const corners = [
    { x: -2000, z: -2000, regionId: "eclipse-sanctuary" },
    { x: 2000, z: -2000, regionId: "highlands" },
    { x: -2000, z: 2000, regionId: "ancient-forest" },
    { x: 2000, z: 2000, regionId: "forgotten-kingdom" }
  ];

  for (const corner of corners) {
    const sample = sampleCompleteWorldTerrainAt(corner.x, corner.z);
    assert.ok(sample, corner.regionId + " world edge must have terrain");
    assert.equal(sample.regionId, corner.regionId);
    assert.equal(sample.worldFill, true);
    assert.ok(Number.isFinite(sample.terrainHeight));
  }
});

test("authored biome terrain always takes priority over the outer-world fill", () => {
  const points = [
    [-1120, 520, "ancient-forest"],
    [1400, -1200, "highlands"],
    [720, 780, "forgotten-kingdom"],
    [-880, -1210, "eclipse-sanctuary"]
  ];
  for (const [x, z, regionId] of points) {
    const sample = sampleCompleteWorldTerrainAt(x, z);
    assert.equal(sample?.regionId, regionId);
    assert.equal(sample?.worldFill, false);
    assert.ok(Number.isFinite(sample?.terrainHeight));
  }
});

test("world-fill interpolation stays finite across both central quadrant joins", () => {
  for (const z of [-121, -120, -60, 0, 60, 120, 121]) {
    for (const x of [-121, -120, -60, 0, 60, 120, 121]) {
      const sample = sampleCompleteWorldTerrainAt(x, z);
      assert.ok(sample, "complete world sample at (" + x + ", " + z + ")");
      assert.ok(Number.isFinite(sample.terrainHeight),
        "finite height at (" + x + ", " + z + ")");
    }
  }
});

test("world-fill remains available near each central join and at outer quadrants", () => {
  const points = [
    [-1800, -120], [1800, -120], [-1800, 120], [1800, 120],
    [-120, -1800], [120, -1800], [-120, 1800], [120, 1800]
  ];
  for (const [x, z] of points) {
    const sample = sampleCompleteWorldTerrainAt(x, z);
    assert.ok(sample, "terrain sample at (" + x + ", " + z + ")");
    assert.ok(Number.isFinite(sample.terrainHeight));
  }
});

test("the complete 4 km world returns deterministic finite ground on a regular survey lattice", () => {
  const columns = 32;
  const rows = 32;
  let sampled = 0;
  let authored = 0;
  let filled = 0;
  for (let row = 0; row <= rows; row++) {
    const z = -2000 + 4000 * row / rows;
    for (let column = 0; column <= columns; column++) {
      const x = -2000 + 4000 * column / columns;
      const first = sampleCompleteWorldTerrainAt(x, z);
      const second = sampleCompleteWorldTerrainAt(x, z);
      assert.ok(first, "world ground exists at (" + x + ", " + z + ")");
      assert.ok(Number.isFinite(first.terrainHeight));
      assert.equal(second.terrainHeight, first.terrainHeight,
        "world terrain is deterministic at (" + x + ", " + z + ")");
      assert.equal(first.worldX, x);
      assert.equal(first.worldZ, z);
      sampled++;
      if (first.worldFill) filled++;
      else authored++;
    }
  }
  assert.equal(sampled, (columns + 1) * (rows + 1));
  assert.ok(authored > 0, "survey must include authored biome terrain");
  assert.ok(filled > 0, "survey must include the outer-world continuation");
});


test("outer-world edge quadrants use extended native heightmap coverage without changing the height contract", () => {
  const edgeSamples = [
    { name: "western Sanctuary", sample: sampleCompleteWorldTerrainAt(-1990, -1000) },
    { name: "southern Forest", sample: sampleCompleteWorldTerrainAt(-1000, 1990) },
    { name: "southern Highlands join", sample: sampleCompleteWorldTerrainAt(1000, -10) },
    { name: "eastern Kingdom", sample: sampleCompleteWorldTerrainAt(1000, 1990) }
  ];

  for (const { name, sample } of edgeSamples) {
    assert.ok(sample?.worldFill, name + " should be supplied by the complete-world fill");
    assert.equal(sample.sourceCoverage, "native",
      name + " must not depend on a held heightmap edge");
    assert.equal(sample.sourceClampDistance, 0,
      name + " should be sampled inside its authored source rectangle");
    assert.ok(Math.abs(
      sample.terrainHeight -
      sample.baseHeightmapHeight -
      sample.terrainDetailHeight
    ) < 1e-9, name + " should preserve the height component contract");
  }
});

test("the full 4 km world-fill grid never holds a heightmap edge", () => {
  const spacing = 32;
  for (let z = -2000; z <= 2000; z += spacing) {
    for (let x = -2000; x <= 2000; x += spacing) {
      const sample = sampleCompleteWorldTerrainAt(x, z);
      assert.ok(sample && Number.isFinite(sample.terrainHeight),
        "complete-world terrain must cover " + x + ", " + z);
      if (!sample.worldFill) continue;
      assert.equal(sample.sourceCoverage, "native",
        "world-fill must use native heightmap data at " + x + ", " + z);
      assert.equal(sample.sourceClampDistance, 0,
        "world-fill must not hold an edge at " + x + ", " + z);
    }
  }
});

test("complete-world terrain rejects points just outside the authored 4 km bounds", () => {
  for (const [x, z] of [
    [-2000.01, 0], [2000.01, 0], [0, -2000.01], [0, 2000.01]
  ]) {
    assert.equal(sampleCompleteWorldTerrainAt(x, z), null);
  }
});
