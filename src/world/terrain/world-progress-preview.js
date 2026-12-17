import { WORLD_SIZE, WORLD_REGIONS, WORLD_LANDMARKS, WORLD_RIVER_POINTS } from "./world-layout.js";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";
import { FOREST_KINGDOM_ROUTE } from "./region-routes.js";

const REGION_COLORS = Object.freeze({
  "ancient-forest": [[27, 48, 31], [67, 91, 52], [145, 139, 91]],
  "highlands": [[53, 65, 62], [111, 125, 113], [211, 211, 194]],
  "forgotten-kingdom": [[68, 66, 43], [137, 122, 75], [207, 185, 133]],
  "eclipse-sanctuary": [[42, 57, 68], [99, 119, 125], [184, 178, 151]]
});

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function colorAt(stops, t) {
  const scaled = clamp(t, 0, 1) * (stops.length - 1);
  const index = Math.min(stops.length - 2, Math.floor(scaled));
  const mix = scaled - index;
  return stops[index].map((value, channel) =>
    Math.round(value + (stops[index + 1][channel] - value) * mix)
  );
}

/**
 * Samples the current authored surface at a deliberately broad overview
 * resolution. This is a preview only; it does not generate or alter game meshes.
 */
export function buildWorldProgressPreviewData({ resolution = 160 } = {}) {
  if (!Number.isInteger(resolution) || resolution < 32 || resolution > 256) {
    throw new Error("World preview resolution must be an integer from 32 to 256.");
  }
  const samples = new Array(resolution * resolution);
  const ranges = Object.fromEntries(
    Object.keys(REGION_COLORS).map(id => [id, { min: Infinity, max: -Infinity, count: 0 }])
  );
  const stepX = WORLD_SIZE.width / resolution;
  const stepZ = WORLD_SIZE.depth / resolution;

  for (let row = 0; row < resolution; row++) {
    const worldZ = WORLD_SIZE.minZ + (row + 0.5) * stepZ;
    for (let column = 0; column < resolution; column++) {
      const worldX = WORLD_SIZE.minX + (column + 0.5) * stepX;
      const sample = sampleFixedTerrainAt(worldX, worldZ);
      const index = row * resolution + column;
      if (!sample) {
        samples[index] = null;
        continue;
      }
      samples[index] = Object.freeze({
        regionId: sample.regionId,
        height: sample.terrainHeight
      });
      const range = ranges[sample.regionId];
      if (range) {
        range.min = Math.min(range.min, sample.terrainHeight);
        range.max = Math.max(range.max, sample.terrainHeight);
        range.count++;
      }
    }
  }

  return Object.freeze({
    resolution,
    width: WORLD_SIZE.width,
    depth: WORLD_SIZE.depth,
    minX: WORLD_SIZE.minX,
    minZ: WORLD_SIZE.minZ,
    stepX,
    stepZ,
    samples: Object.freeze(samples),
    ranges: Object.freeze(Object.fromEntries(Object.entries(ranges).map(([id, range]) => [
      id,
      Object.freeze({
        min: Number.isFinite(range.min) ? range.min : null,
        max: Number.isFinite(range.max) ? range.max : null,
        count: range.count
      })
    ])))
  });
}

function drawWorldPreview(canvas, data) {
  const context = canvas.getContext("2d", { alpha: false });
  const size = 820;
  const margin = 58;
  const mapSize = size - margin * 2;
  canvas.width = size;
  canvas.height = size;
  context.fillStyle = "#d8d0b5";
  context.fillRect(0, 0, size, size);

  const offscreen = document.createElement("canvas");
  offscreen.width = data.resolution;
  offscreen.height = data.resolution;
  const offContext = offscreen.getContext("2d", { alpha: false });
  const image = offContext.createImageData(data.resolution, data.resolution);
  const { samples, ranges, resolution } = data;

  for (let row = 0; row < resolution; row++) {
    for (let column = 0; column < resolution; column++) {
      const index = row * resolution + column;
      const sample = samples[index];
      const offset = index * 4;
      if (!sample) {
        image.data.set([48, 51, 45, 255], offset);
        continue;
      }
      const range = ranges[sample.regionId];
      const spread = Math.max(1, range.max - range.min);
      const normalized = clamp((sample.height - range.min) / spread, 0, 1);
      const stops = REGION_COLORS[sample.regionId];
      const color = colorAt(stops, normalized);

      const left = samples[row * resolution + Math.max(0, column - 1)];
      const right = samples[row * resolution + Math.min(resolution - 1, column + 1)];
      const north = samples[Math.max(0, row - 1) * resolution + column];
      const south = samples[Math.min(resolution - 1, row + 1) * resolution + column];
      const dx = left && right && left.regionId === sample.regionId && right.regionId === sample.regionId
        ? (right.height - left.height) / (2 * data.stepX) : 0;
      const dz = north && south && north.regionId === sample.regionId && south.regionId === sample.regionId
        ? (south.height - north.height) / (2 * data.stepZ) : 0;
      const shade = clamp(0.88 - dx * 0.8 - dz * 0.55, 0.58, 1.22);
      const contourA = Math.floor(normalized * 12);
      const contourB = left && left.regionId === sample.regionId
        ? Math.floor(clamp((left.height - range.min) / spread, 0, 1) * 12)
        : contourA;
      const contourC = north && north.regionId === sample.regionId
        ? Math.floor(clamp((north.height - range.min) / spread, 0, 1) * 12)
        : contourA;
      const contourShade = contourA !== contourB || contourA !== contourC ? 0.82 : 1;
      image.data[offset] = Math.round(color[0] * shade * contourShade);
      image.data[offset + 1] = Math.round(color[1] * shade * contourShade);
      image.data[offset + 2] = Math.round(color[2] * shade * contourShade);
      image.data[offset + 3] = 255;
    }
  }
  offContext.putImageData(image, 0, 0);
  context.imageSmoothingEnabled = true;
  context.drawImage(offscreen, margin, margin, mapSize, mapSize);

  const mapX = x => margin + (x - WORLD_SIZE.minX) / WORLD_SIZE.width * mapSize;
  const mapZ = z => margin + (z - WORLD_SIZE.minZ) / WORLD_SIZE.depth * mapSize;

  context.strokeStyle = "rgba(53,48,36,.75)";
  context.lineWidth = 2;
  context.strokeRect(margin, margin, mapSize, mapSize);

  for (const region of WORLD_REGIONS.filter(item => !item.underground)) {
    context.beginPath();
    region.outline.forEach(([x, z], index) => {
      const px = mapX(x), py = mapZ(z);
      if (index === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    });
    context.closePath();
    context.strokeStyle = "rgba(34,39,31,.9)";
    context.lineWidth = 2.2;
    context.stroke();

    const center = region.outline.reduce((sum, point) => ({
      x: sum.x + point[0] / region.outline.length,
      z: sum.z + point[1] / region.outline.length
    }), { x: 0, z: 0 });
    context.textAlign = "center";
    context.font = "bold 13px system-ui";
    context.lineWidth = 4;
    context.strokeStyle = "rgba(25,31,25,.8)";
    context.strokeText(region.name.toUpperCase(), mapX(center.x), mapZ(center.z));
    context.fillStyle = "#f1e9d0";
    context.fillText(region.name.toUpperCase(), mapX(center.x), mapZ(center.z));
  }

  context.beginPath();
  WORLD_RIVER_POINTS.forEach(([x, z], index) => {
    if (index === 0) context.moveTo(mapX(x), mapZ(z));
    else context.lineTo(mapX(x), mapZ(z));
  });
  context.strokeStyle = "#6bb4bd";
  context.lineWidth = 3;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.stroke();

  context.beginPath();
  FOREST_KINGDOM_ROUTE.points.forEach((point, index) => {
    if (index === 0) context.moveTo(mapX(point.x), mapZ(point.z));
    else context.lineTo(mapX(point.x), mapZ(point.z));
  });
  context.setLineDash([7, 5]);
  context.strokeStyle = "#e5d39b";
  context.lineWidth = 3;
  context.stroke();
  context.setLineDash([]);

  for (const landmark of WORLD_LANDMARKS.filter(item => item.type !== "underground-landmark")) {
    const x = mapX(landmark.x), z = mapZ(landmark.z);
    context.beginPath();
    context.arc(x, z, 4.5, 0, Math.PI * 2);
    context.fillStyle = "#f7e7b8";
    context.fill();
    context.strokeStyle = "#293128";
    context.lineWidth = 1.5;
    context.stroke();
  }

  context.fillStyle = "#eee4ca";
  context.font = "bold 11px system-ui";
  context.textAlign = "center";
  context.fillText("N", size / 2, 30);
  context.beginPath();
  context.moveTo(size / 2, 37);
  context.lineTo(size / 2 - 6, 48);
  context.lineTo(size / 2 + 6, 48);
  context.closePath();
  context.fill();

  context.fillStyle = "#eee4ca";
  context.font = "10px system-ui";
  context.textAlign = "left";
  context.fillText("4 km × 4 km · NORTH AT TOP", margin, size - 20);
  context.textAlign = "right";
  context.fillText("200 m", margin + mapSize, size - 20);
  context.strokeStyle = "#eee4ca";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(margin + mapSize - 42, size - 38);
  context.lineTo(margin + mapSize, size - 38);
  context.stroke();
}

export function attachWorldProgressPreview(root = document.querySelector("#game")) {
  if (!root || root.querySelector(".world-map-toggle")) return null;
  const button = document.createElement("button");
  button.className = "world-map-toggle";
  button.type = "button";
  button.textContent = "WORLD PREVIEW";
  button.setAttribute("aria-label", "Open current ECLIPSE world terrain preview");

  const overlay = document.createElement("div");
  overlay.className = "world-map-overlay hidden";
  overlay.innerHTML = `
    <section class="world-map-panel" role="dialog" aria-modal="true" aria-label="ECLIPSE world terrain preview">
      <header class="world-map-header">
        <div>
          <strong>ECLIPSE · WORLD IN PROGRESS</strong>
          <span>Current authored terrain relief · not finished scenery</span>
        </div>
        <button class="world-map-close" type="button">CLOSE</button>
      </header>
      <canvas class="world-map-canvas" aria-label="Top-down terrain relief preview of the 4 kilometre world"></canvas>
      <div class="world-map-legend">Green: Ancient Forest · Grey: Highlands · Gold: Forgotten Kingdom · Blue-grey: Eclipse Sanctuary · Dark: terrain not yet assigned · Blue line: river · Dashed gold: Forest–Village route</div>
    </section>`;
  root.append(button, overlay);

  const closeButton = overlay.querySelector(".world-map-close");
  const canvas = overlay.querySelector(".world-map-canvas");
  let previewData = null;
  let rendered = false;

  function close() {
    overlay.classList.add("hidden");
    button.focus();
  }
  function open() {
    overlay.classList.remove("hidden");
    if (!rendered) {
      button.disabled = true;
      button.textContent = "BUILDING PREVIEW…";
      try {
        previewData = buildWorldProgressPreviewData({ resolution: 160 });
        drawWorldPreview(canvas, previewData);
        rendered = true;
      } catch (error) {
        console.error("ECLIPSE world preview failed:", error);
        const context = canvas.getContext("2d");
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = "#302e27";
        context.font = "16px system-ui";
        context.fillText("World preview could not be generated. See console for details.", 24, 42);
      } finally {
        button.disabled = false;
        button.textContent = "WORLD PREVIEW";
      }
    }
    closeButton.focus();
  }

  button.addEventListener("click", open);
  closeButton.addEventListener("click", close);
  overlay.addEventListener("click", event => {
    if (event.target === overlay) close();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !overlay.classList.contains("hidden")) close();
  });
  return Object.freeze({ button, overlay, open, close });
}
