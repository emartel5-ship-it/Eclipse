import { mkdir, writeFile, stat } from "node:fs/promises";
import { chromium } from "playwright";

const output = "artifacts/eclipse-live-world-rangers-clearing.png";
await mkdir("artifacts", { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"]
});

try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
    deviceScaleFactor: 1
  });
  const pageErrors = [];
  const consoleErrors = [];
  const failedRequests = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("requestfailed", request => failedRequests.push({
    url: request.url(),
    error: request.failure()?.errorText ?? "unknown"
  }));

  console.log("Opening the actual ECLIPSE game...");
  await page.goto("http://127.0.0.1:5173/", {
    waitUntil: "domcontentloaded",
    timeout: 30000
  });
  console.log("Waiting for the real game HUD...");
  await page.waitForSelector("#hud:not(.hidden)", { timeout: 90000 });
  await page.waitForFunction(() => {
    const canvas = document.querySelector("#game canvas");
    return canvas && canvas.width >= 640 && canvas.height >= 360;
  }, { timeout: 15000 });

  // Capture the real canvas before waiting for terrain. A stalled terrain
  // initializer must not prevent us from seeing what the player sees.
  await page.waitForTimeout(5000);
  const canvasBox = await page.evaluate(() => {
    const canvas = document.querySelector("#game canvas");
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
  });
  if (!canvasBox || canvasBox.width < 640 || canvasBox.height < 360) {
    throw new Error("The actual game canvas is missing or too small: " + JSON.stringify(canvasBox));
  }
  const clip = {
    x: Math.max(0, Math.floor(canvasBox.x)),
    y: Math.max(0, Math.floor(canvasBox.y)),
    width: Math.min(1366, Math.floor(canvasBox.width)),
    height: Math.min(768, Math.floor(canvasBox.height))
  };
  await writeFile(output, await page.screenshot({ clip, timeout: 90000 }));
  const saved = await stat(output);

  const sceneState = await page.evaluate(() => ({
    terrain: globalThis.__ECLIPSE_TERRAIN_DIAGNOSTICS__?.() ?? null,
    forest: globalThis.__ECLIPSE_FOREST_DIAGNOSTICS__?.() ?? null,
    render: globalThis.__ECLIPSE_RENDER_DIAGNOSTICS__?.() ?? null,
    canvasDataUrl: document.querySelector("#game canvas")?.toDataURL("image/png") ?? null,
    canvasCount: document.querySelectorAll("#game canvas").length,
    canvasWidth: document.querySelector("#game canvas")?.width ?? 0,
    canvasHeight: document.querySelector("#game canvas")?.height ?? 0,
    hudVisible: !document.querySelector("#hud")?.classList.contains("hidden"),
    loadingVisible: !document.querySelector("#loading")?.classList.contains("hidden"),
    errorVisible: !document.querySelector("#error")?.classList.contains("hidden"),
    status: document.querySelector("#status")?.textContent ?? ""
  }));

  const report = { output, screenshotBytes: saved.size, clip, sceneState, pageErrors, consoleErrors, failedRequests };
  await writeFile("artifacts/eclipse-browser-diagnostics.json", JSON.stringify(report, null, 2));
  if (sceneState.canvasDataUrl?.startsWith("data:image/png;base64,")) {
    await writeFile("artifacts/eclipse-webgl-canvas.png",
      Buffer.from(sceneState.canvasDataUrl.split(",")[1], "base64"));
  }
  console.log("Captured actual game canvas before terrain readiness checks.");
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
