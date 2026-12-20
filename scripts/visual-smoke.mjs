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
  page.on("pageerror", error => pageErrors.push(error.message));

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
  console.log("Waiting for actual streamed terrain chunks...");
  await page.waitForFunction(() => {
    const stats = globalThis.__ECLIPSE_TERRAIN_DIAGNOSTICS__?.();
    return stats && (stats.loadedChunks > 0 || stats.failedChunks > 0);
  }, { timeout: 90000 });
  console.log("Waiting for authored Ancient Forest vegetation...");
  await page.waitForFunction(() => {
    const forest = globalThis.__ECLIPSE_FOREST_DIAGNOSTICS__?.();
    return forest && forest.state !== "loading";
  }, { timeout: 90000 });
  await page.waitForTimeout(500);

  const sceneState = await page.evaluate(() => ({
    terrain: globalThis.__ECLIPSE_TERRAIN_DIAGNOSTICS__?.() ?? null,
    forest: globalThis.__ECLIPSE_FOREST_DIAGNOSTICS__?.() ?? null,
    render: globalThis.__ECLIPSE_RENDER_DIAGNOSTICS__?.() ?? null,
    canvasCount: document.querySelectorAll("#game canvas").length,
    canvasWidth: document.querySelector("#game canvas")?.width ?? 0,
    canvasHeight: document.querySelector("#game canvas")?.height ?? 0,
    hudVisible: !document.querySelector("#hud")?.classList.contains("hidden"),
    loadingVisible: !document.querySelector("#loading")?.classList.contains("hidden"),
    errorVisible: !document.querySelector("#error")?.classList.contains("hidden"),
    status: document.querySelector("#status")?.textContent ?? ""
  }));

  if (sceneState.canvasCount < 1 || !sceneState.hudVisible ||
      sceneState.loadingVisible || sceneState.errorVisible ||
      !sceneState.terrain || sceneState.terrain.loadedChunks < 1 ||
      !sceneState.forest || sceneState.forest.state !== "ready" ||
      sceneState.forest.plannedInstanceCount < 30 ||
      sceneState.forest.renderedInstanceCount < 100 ||
      (sceneState.forest.roleCounts?.canopy ?? 0) < 30 ||
      sceneState.forest.loadedAssetIds.filter(id => id.startsWith("tevy_")).length < 2 ||
      !sceneState.render || sceneState.render.cameraFar < 850 ||
      sceneState.render.fogFar < 700) {
    throw new Error("Live game did not reach a renderable world state: " +
      JSON.stringify(sceneState));
  }
  if (pageErrors.length) {
    throw new Error("Browser runtime errors: " + pageErrors.join(" | "));
  }

  // WebGL canvases change every frame, so locator.screenshot() can time out
  // while waiting for element stability even after the scene is ready.
  // Capture the exact canvas rectangle with a page-level clipped screenshot;
  // this preserves the actual game pixels without the stability wait.
  // Read the visible canvas rectangle inside the page. Playwright's
  // locator.boundingBox() can wait on element stability for animated WebGL
  // canvases and time out even when the canvas is already visible.
  const canvasBox = await page.evaluate(() => {
    const canvas = document.querySelector("#game canvas");
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
  });
  if (!canvasBox || canvasBox.width < 640 || canvasBox.height < 360 ||
      canvasBox.x < 0 || canvasBox.y < 0 ||
      canvasBox.x + canvasBox.width > 1366 ||
      canvasBox.y + canvasBox.height > 768) {
    throw new Error("Actual game canvas has no valid in-viewport capture bounds: " +
      JSON.stringify(canvasBox));
  }
  const clip = {
    x: Math.floor(canvasBox.x),
    y: Math.floor(canvasBox.y),
    width: Math.floor(canvasBox.width),
    height: Math.floor(canvasBox.height)
  };
  // Dense instanced canopy can make Chromium's page compositor slower than
  // the default smoke-test budget even after the live scene is ready.
  await writeFile(output, await page.screenshot({ clip, timeout: 90000 }));
  const saved = await stat(output);
  if (saved.size < 10000) throw new Error(`Screenshot file is unexpectedly small: ${saved.size} bytes`);
  console.log(`Saved actual game canvas: ${saved.size} bytes`);
  process.stdout.write(JSON.stringify({
    result: "passed",
    output,
    clip,
    sceneState,
    pageErrors
  }, null, 2) + "\n");
} finally {
  await browser.close();
}
