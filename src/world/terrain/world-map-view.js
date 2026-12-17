import {
  WORLD_LANDMARKS,
  WORLD_REGIONS,
  WORLD_RIVER_POINTS,
  WORLD_MOUNTAIN_RIDGE,
  WORLD_ROUTES,
  WORLD_SIZE
} from "./world-layout.js";
import { sampleWorldElevation } from "./world-map-relief.js";

const REGION_COLORS = Object.freeze({
  "ancient-forest": [83, 112, 67],
  highlands: [126, 133, 126],
  "forgotten-kingdom": [153, 132, 91],
  "eclipse-sanctuary": [112, 105, 133]
});
const PAPER = "#d8d0b5";
const INK = "#354239";

function projectPoint(x, z, rect) {
  return {
    x: rect.x + (x - WORLD_SIZE.minX) / WORLD_SIZE.width * rect.width,
    y: rect.y + (z - WORLD_SIZE.minZ) / WORLD_SIZE.depth * rect.height
  };
}

function pointInPolygon(x, z, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, zi] = polygon[i];
    const [xj, zj] = polygon[j];
    const crosses = ((zi > z) !== (zj > z)) &&
      (x < (xj - xi) * (z - zi) / ((zj - zi) || 1e-9) + xi);
    if (crosses) inside = !inside;
  }
  return inside;
}

function regionAt(x, z) {
  return WORLD_REGIONS.find(region =>
    !region.underground && pointInPolygon(x, z, region.outline)
  ) || null;
}

function drawPolyline(ctx, points, rect, color, width, dash = []) {
  if (!points.length) return;
  ctx.beginPath();
  points.forEach(([x, z], index) => {
    const p = projectPoint(x, z, rect);
    if (index === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawTerrainRelief(ctx, rect) {
  const rasterSize = 480;
  const canvas = document.createElement("canvas");
  canvas.width = rasterSize;
  canvas.height = rasterSize;
  const raster = canvas.getContext("2d");
  const pixels = raster.createImageData(rasterSize, rasterSize);
  const minElevation = 0;
  const maxElevation = 660;

  for (let py = 0; py < rasterSize; py++) {
    const z = WORLD_SIZE.minZ + py / (rasterSize - 1) * WORLD_SIZE.depth;
    for (let px = 0; px < rasterSize; px++) {
      const x = WORLD_SIZE.minX + px / (rasterSize - 1) * WORLD_SIZE.width;
      const region = regionAt(x, z);
      const index = (py * rasterSize + px) * 4;
      if (!region) {
        pixels.data[index] = 190;
        pixels.data[index + 1] = 194;
        pixels.data[index + 2] = 177;
        pixels.data[index + 3] = 255;
        continue;
      }
      const elevation = sampleWorldElevation(x, z);
      const height = elevation ?? 24;
      const left = sampleWorldElevation(x - 12, z) ?? height;
      const right = sampleWorldElevation(x + 12, z) ?? height;
      const north = sampleWorldElevation(x, z - 12) ?? height;
      const south = sampleWorldElevation(x, z + 12) ?? height;
      const slopeX = (right - left) / 24;
      const slopeZ = (south - north) / 24;
      const shade = Math.max(-0.28, Math.min(0.28, (-slopeX * 0.62 - slopeZ * 0.42)));
      const normalized = Math.max(0, Math.min(1, (height - minElevation) / maxElevation));
      const palette = REGION_COLORS[region.id] || [110, 116, 93];
      const altitudeTint = region.id === "highlands" ? normalized * 24 : normalized * 9;
      const contour = elevation !== null && Math.abs((height % 35) - 17.5) < 1.15;
      const factor = 0.82 + shade + normalized * 0.12;
      for (let channel = 0; channel < 3; channel++) {
        let value = palette[channel] * factor;
        if (channel === 0) value += altitudeTint * 0.65;
        if (channel === 1) value += altitudeTint * 0.8;
        if (channel === 2) value += altitudeTint * 0.35;
        if (contour) value *= 0.78;
        pixels.data[index + channel] = Math.max(0, Math.min(255, value));
      }
      pixels.data[index + 3] = 255;
    }
  }
  raster.putImageData(pixels, 0, 0);
  ctx.save();
  ctx.beginPath();
  for (const region of WORLD_REGIONS) {
    if (region.underground) continue;
    region.outline.forEach(([x, z], index) => {
      const p = projectPoint(x, z, rect);
      if (index === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
  }
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(canvas, rect.x, rect.y, rect.width, rect.height);
  ctx.restore();
}

function drawForestCanopy(ctx, rect) {
  // Fixed pseudo-random seed keeps the illustrated canopy stable between opens.
  let seed = 734921;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const forest = WORLD_REGIONS.find(region => region.id === "ancient-forest");
  const groves = [
    { x: -1510, z: 120, rx: 300, rz: 440 },
    { x: -1120, z: -170, rx: 350, rz: 270 },
    { x: -780, z: 650, rx: 280, rz: 420 },
    { x: -1510, z: 900, rx: 260, rz: 250 }
  ];
  ctx.save();
  ctx.beginPath();
  forest.outline.forEach(([x, z], index) => {
    const p = projectPoint(x, z, rect);
    if (index === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
  ctx.clip();
  for (const grove of groves) {
    for (let i = 0; i < 190; i++) {
      const angle = random() * Math.PI * 2;
      const radius = Math.sqrt(random());
      const wx = grove.x + Math.cos(angle) * radius * grove.rx;
      const wz = grove.z + Math.sin(angle) * radius * grove.rz;
      const p = projectPoint(wx, wz, rect);
      const r = 1.0 + random() * 1.65;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = random() > 0.5 ? "rgba(30,65,42,.42)" : "rgba(171,177,111,.36)";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(p.x - r * 0.25, p.y - r * 0.3, r * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(214,211,156,.22)";
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawMountainHachures(ctx, rect) {
  const ridge = WORLD_MOUNTAIN_RIDGE;
  ctx.save();
  ctx.lineCap = "round";
  for (let i = 0; i < ridge.length - 1; i++) {
    const [ax, az] = ridge[i];
    const [bx, bz] = ridge[i + 1];
    for (let j = 0; j <= 8; j++) {
      const t = j / 8;
      const wx = ax + (bx - ax) * t;
      const wz = az + (bz - az) * t;
      const p = projectPoint(wx, wz, rect);
      const angle = Math.atan2(bz - az, bx - ax) + Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(angle) * 8, p.y + Math.sin(angle) * 8);
      ctx.strokeStyle = "rgba(46,54,49,.48)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawLandmark(ctx, mark, rect) {
  const p = projectPoint(mark.x, mark.z, rect);
  const styles = {
    "starting-area": { color: "#f1d48a", symbol: "✦" },
    "giant-tree": { color: "#244d35", symbol: "♣" },
    waterfall: { color: "#d9f0e8", symbol: "≈" },
    wetland: { color: "#759d91", symbol: "≋" },
    mountain: { color: "#f0eee4", symbol: "▲" },
    "mountain-pass": { color: "#f0e4c5", symbol: "⌁" },
    bridge: { color: "#f2dfaa", symbol: "╫" },
    ruins: { color: "#ead5a5", symbol: "▦" },
    castle: { color: "#f4e6c4", symbol: "♜" },
    "ancient-structure": { color: "#e7d5f0", symbol: "✧" },
    shrine: { color: "#f4e8c9", symbol: "◇" },
    "underground-landmark": { color: "#9ed2d9", symbol: "◆" }
  };
  const style = styles[mark.type] || { color: "#f1e8cf", symbol: "•" };
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = mark.type === "starting-area" ? "bold 17px Georgia" : "bold 13px Georgia";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(31,43,35,.8)";
  ctx.strokeText(style.symbol, p.x, p.y);
  ctx.fillStyle = style.color;
  ctx.fillText(style.symbol, p.x, p.y);
  ctx.restore();
}

export function createWorldMapView(container) {
  if (!container?.append) throw new Error("World map requires a DOM container.");
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "world-map-toggle";
  toggle.textContent = "WORLD MAP";
  toggle.setAttribute("aria-haspopup", "dialog");
  toggle.setAttribute("aria-expanded", "false");

  const overlay = document.createElement("section");
  overlay.className = "world-map-overlay hidden";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "ECLIPSE illustrated world map");

  const panel = document.createElement("div");
  panel.className = "world-map-panel";
  const header = document.createElement("header");
  header.className = "world-map-header";
  const title = document.createElement("div");
  title.innerHTML = '<strong>THE LANDS OF ECLIPSE</strong><span>Illustrated relief · 4,000 metres across</span>';
  const close = document.createElement("button");
  close.type = "button";
  close.className = "world-map-close";
  close.textContent = "CLOSE";
  close.setAttribute("aria-label", "Close world map");
  header.append(title, close);

  const canvas = document.createElement("canvas");
  canvas.className = "world-map-canvas";
  canvas.setAttribute("aria-label", "Illustrated map with shaded elevation, forests, rivers, mountain ridges and landmarks");
  const legend = document.createElement("div");
  legend.className = "world-map-legend";
  legend.textContent = "♣ Ancient Forest  ▲ Highlands  ▦ Forgotten Kingdom  ✧ Eclipse Sanctuary  ◆ Deep Below";
  panel.append(header, canvas, legend);
  overlay.append(panel);
  container.append(toggle, overlay);

  const ctx = canvas.getContext("2d");
  let visible = false;
  let playerWorldPosition = null;
  let lastRenderedPlayerPosition = null;

  function render() {
    if (!visible) return;
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(bounds.width * dpr);
    canvas.height = Math.round(bounds.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const width = bounds.width;
    const height = bounds.height;
    ctx.clearRect(0, 0, width, height);

    // A warm parchment field and subtle paper grain frame the relief artwork.
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, width, height);
    let grain = 9137;
    for (let i = 0; i < 1800; i++) {
      grain = (grain * 1103515245 + 12345) & 0x7fffffff;
      const x = (grain % 100000) / 100000 * width;
      const y = ((grain >>> 8) % 100000) / 100000 * height;
      ctx.fillStyle = i % 2 ? "rgba(70,65,48,.045)" : "rgba(255,255,235,.09)";
      ctx.fillRect(x, y, 1.2, 1.2);
    }

    const pad = Math.max(24, Math.min(width, height) * 0.055);
    const mapRect = { x: pad, y: pad, width: width - pad * 2, height: height - pad * 2 };
    drawTerrainRelief(ctx, mapRect);
    drawForestCanopy(ctx, mapRect);
    drawMountainHachures(ctx, mapRect);

    // Rivers are drawn as a pale bank, a blue channel, then a fine highlight.
    drawPolyline(ctx, WORLD_RIVER_POINTS, mapRect, "rgba(35,69,64,.48)", 8);
    drawPolyline(ctx, WORLD_RIVER_POINTS, mapRect, "#78b7c0", 4.5);
    drawPolyline(ctx, WORLD_RIVER_POINTS, mapRect, "rgba(225,242,220,.7)", 1.1);

    // Routes are understated, so terrain and geography remain the focus.
    const landmarkById = new Map(WORLD_LANDMARKS.map(mark => [mark.id, mark]));
    for (const [fromId, toId] of WORLD_ROUTES) {
      const from = landmarkById.get(fromId);
      const to = landmarkById.get(toId);
      if (from && to) drawPolyline(ctx, [[from.x, from.z], [to.x, to.z]], mapRect, "rgba(247,226,177,.92)", 1.8, [3, 4]);
    }

    for (const region of WORLD_REGIONS) {
      if (region.underground) continue;
      ctx.beginPath();
      region.outline.forEach(([x, z], index) => {
        const p = projectPoint(x, z, mapRect);
        if (index === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      ctx.strokeStyle = "rgba(51,61,48,.8)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      const cx = region.outline.reduce((sum, p) => sum + p[0], 0) / region.outline.length;
      const cz = region.outline.reduce((sum, p) => sum + p[1], 0) / region.outline.length;
      const label = projectPoint(cx, cz, mapRect);
      ctx.font = "bold 10px Georgia";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(244,235,207,.9)";
      ctx.strokeStyle = "rgba(39,48,39,.65)";
      ctx.lineWidth = 3;
      ctx.strokeText(region.name.toUpperCase(), label.x, label.y);
      ctx.fillText(region.name.toUpperCase(), label.x, label.y);
    }

    for (const entrance of WORLD_REGIONS.find(region => region.id === "deep-below").surfaceEntrances) {
      const p = projectPoint(entrance.x, entrance.z, mapRect);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = "#75c7d0";
      ctx.fill();
      ctx.strokeStyle = "#263f40";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    for (const mark of WORLD_LANDMARKS) drawLandmark(ctx, mark, mapRect);

    if (playerWorldPosition) {
      const p = projectPoint(playerWorldPosition.x, playerWorldPosition.z, mapRect);
      ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
      ctx.fillStyle = "#e6a83e"; ctx.fill();
      ctx.strokeStyle = "#fff8df"; ctx.lineWidth = 2; ctx.stroke();
      ctx.font = "bold 10px Georgia"; ctx.fillStyle = "#29372c";
      ctx.textAlign = "left"; ctx.fillText("YOU", p.x + 11, p.y + 4);
    }

    ctx.strokeStyle = "rgba(48,57,45,.8)";
    ctx.lineWidth = 1.4;
    ctx.strokeRect(mapRect.x, mapRect.y, mapRect.width, mapRect.height);
    ctx.font = "bold 10px Georgia";
    ctx.fillStyle = INK;
    ctx.textAlign = "left";
    ctx.fillText("N", mapRect.x + 4, mapRect.y - 8);
    ctx.beginPath();
    ctx.moveTo(mapRect.x + 11, mapRect.y + 13);
    ctx.lineTo(mapRect.x + 11, mapRect.y + 3);
    ctx.lineTo(mapRect.x + 7, mapRect.y + 8);
    ctx.moveTo(mapRect.x + 11, mapRect.y + 3);
    ctx.lineTo(mapRect.x + 15, mapRect.y + 8);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  function setVisible(next) {
    visible = Boolean(next);
    overlay.classList.toggle("hidden", !visible);
    toggle.setAttribute("aria-expanded", String(visible));
    if (visible) {
      render();
      close.focus();
    } else {
      toggle.focus();
    }
  }
  const onKeyDown = event => {
    if (event.key === "Escape" && visible) setVisible(false);
  };
  toggle.addEventListener("click", () => setVisible(!visible));
  close.addEventListener("click", () => setVisible(false));
  overlay.addEventListener("click", event => {
    if (event.target === overlay) setVisible(false);
  });
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("resize", render);

  return Object.freeze({
    update(worldX, worldZ) {
      const next = Number.isFinite(worldX) && Number.isFinite(worldZ)
        ? { x: worldX, z: worldZ }
        : null;
      const movedEnough = !next || !lastRenderedPlayerPosition ||
        Math.hypot(next.x - lastRenderedPlayerPosition.x, next.z - lastRenderedPlayerPosition.z) >= 3;
      playerWorldPosition = next;
      if (visible && movedEnough) {
        lastRenderedPlayerPosition = next ? { ...next } : null;
        render();
      }
    },
    open() { setVisible(true); },
    close() { setVisible(false); },
    dispose() {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", render);
      toggle.remove();
      overlay.remove();
    }
  });
}
