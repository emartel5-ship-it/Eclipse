import {
  WORLD_LANDMARKS,
  WORLD_REGIONS,
  WORLD_RIVER_POINTS,
  WORLD_MOUNTAIN_RIDGE,
  WORLD_ROUTES,
  WORLD_SIZE
} from "./world-layout.js";

const REGION_COLORS = Object.freeze({
  "ancient-forest": "#496b45",
  highlands: "#747b78",
  "forgotten-kingdom": "#8a7651",
  "eclipse-sanctuary": "#655c78",
  "deep-below": "#344c58"
});

function projectPoint(x, z, rect) {
  return {
    x: rect.x + (x - WORLD_SIZE.minX) / WORLD_SIZE.width * rect.width,
    y: rect.y + (z - WORLD_SIZE.minZ) / WORLD_SIZE.depth * rect.height
  };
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
  overlay.setAttribute("aria-label", "ECLIPSE world map");

  const panel = document.createElement("div");
  panel.className = "world-map-panel";
  const header = document.createElement("header");
  header.className = "world-map-header";
  const title = document.createElement("div");
  title.innerHTML = '<strong>THE KNOWN WORLD</strong><span>4 km × 4 km · authored world layout</span>';
  const close = document.createElement("button");
  close.type = "button";
  close.className = "world-map-close";
  close.textContent = "CLOSE";
  close.setAttribute("aria-label", "Close world map");
  header.append(title, close);

  const canvas = document.createElement("canvas");
  canvas.className = "world-map-canvas";
  canvas.setAttribute("aria-label", "Map showing five regions, landmarks, routes and river");
  const legend = document.createElement("div");
  legend.className = "world-map-legend";
  legend.textContent = "● Ancient Forest   ● Highlands   ● Forgotten Kingdom   ● Eclipse Sanctuary   ◆ Deep Below entrances";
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
    ctx.fillStyle = "#182521";
    ctx.fillRect(0, 0, width, height);

    const pad = Math.max(28, Math.min(width, height) * 0.065);
    const mapRect = { x: pad, y: pad, width: width - pad * 2, height: height - pad * 2 };

    // Subtle 500 m grid keeps the full-world scale legible.
    ctx.strokeStyle = "rgba(211,224,203,.12)";
    ctx.lineWidth = 1;
    for (let m = -2000; m <= 2000; m += 500) {
      const x = projectPoint(m, 0, mapRect).x;
      const y = projectPoint(0, m, mapRect).y;
      ctx.beginPath(); ctx.moveTo(x, mapRect.y); ctx.lineTo(x, mapRect.y + mapRect.height); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(mapRect.x, y); ctx.lineTo(mapRect.x + mapRect.width, y); ctx.stroke();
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
      ctx.fillStyle = REGION_COLORS[region.id] || "#53645a";
      ctx.globalAlpha = 0.78;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "rgba(226,231,211,.72)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const cx = region.outline.reduce((sum, p) => sum + p[0], 0) / region.outline.length;
      const cz = region.outline.reduce((sum, p) => sum + p[1], 0) / region.outline.length;
      const label = projectPoint(cx, cz, mapRect);
      ctx.fillStyle = "rgba(247,242,220,.92)";
      ctx.font = "600 11px system-ui";
      ctx.textAlign = "center";
      ctx.fillText(region.name.toUpperCase(), label.x, label.y);
    }

    drawPolyline(ctx, WORLD_MOUNTAIN_RIDGE, mapRect, "#c2c9c2", 4);
    drawPolyline(ctx, WORLD_RIVER_POINTS, mapRect, "#76b8c5", 3);
    const landmarkById = new Map(WORLD_LANDMARKS.map(mark => [mark.id, mark]));
    for (const [fromId, toId] of WORLD_ROUTES) {
      const from = landmarkById.get(fromId);
      const to = landmarkById.get(toId);
      if (from && to) drawPolyline(ctx, [[from.x, from.z], [to.x, to.z]], mapRect, "rgba(224,205,151,.72)", 1.6, [5, 4]);
    }

    for (const entrance of WORLD_REGIONS.find(region => region.id === "deep-below").surfaceEntrances) {
      const p = projectPoint(entrance.x, entrance.z, mapRect);
      ctx.fillStyle = "#8ed2df";
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 6); ctx.lineTo(p.x + 6, p.y); ctx.lineTo(p.x, p.y + 6); ctx.lineTo(p.x - 6, p.y); ctx.closePath();
      ctx.fill();
    }

    for (const mark of WORLD_LANDMARKS) {
      const p = projectPoint(mark.x, mark.z, mapRect);
      ctx.fillStyle = mark.id === "ranger-clearing" ? "#fff0a6" : "#f0e6c9";
      ctx.beginPath(); ctx.arc(p.x, p.y, mark.id === "ranger-clearing" ? 5 : 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#17211d"; ctx.lineWidth = 1.5; ctx.stroke();
      if (width > 560) {
        ctx.font = "10px system-ui";
        ctx.textAlign = "left";
        ctx.fillStyle = "#f5f0df";
        ctx.fillText(mark.name, p.x + 7, p.y - 6);
      }
    }

    if (playerWorldPosition) {
      const p = projectPoint(playerWorldPosition.x, playerWorldPosition.z, mapRect);
      ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
      ctx.fillStyle = "#f4bd58"; ctx.fill();
      ctx.strokeStyle = "#fff8df"; ctx.lineWidth = 2; ctx.stroke();
      ctx.font = "bold 10px system-ui"; ctx.fillStyle = "#fff8df"; ctx.fillText("YOU", p.x + 11, p.y + 4);
    }

    ctx.strokeStyle = "rgba(233,239,220,.8)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(mapRect.x, mapRect.y, mapRect.width, mapRect.height);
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
  toggle.addEventListener("click", () => setVisible(!visible));
  close.addEventListener("click", () => setVisible(false));
  overlay.addEventListener("click", event => {
    if (event.target === overlay) setVisible(false);
  });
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
      window.removeEventListener("resize", render);
      toggle.remove();
      overlay.remove();
    }
  });
}
