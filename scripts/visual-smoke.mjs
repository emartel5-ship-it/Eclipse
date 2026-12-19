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
  // Allow the asynchronous PBR terrain runtime and player-centred chunk
  // streamer to populate the actual Three.js scene before capturing it.
  console.log("Waiting for actual streamed terrain chunks...");
  await page.waitForFunction(() => {
    const stats = globalThis.__ECLIPSE_TERRAIN_DIAGNOSTICS__?.();
    return stats && (stats.loadedChunks > 0 || stats.failedChunks > 0);
  }, { timeout: 90000 });
  // Let the remaining nearest chunks build one per frame, then inspect stats.
  // Wait for the real GLTF vegetation request to settle as well; otherwise
  // a screenshot can pass with an empty clearing while models are still loading.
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
      sceneState.forest.renderedInstanceCount < 30 ||
      !sceneState.render || sceneState.render.cameraFar < 850 ||
      sceneState.render.fogFar < 700) {
    throw new Error("Live game did not reach a renderable world state: " +
      JSON.stringify(sceneState));
  }
  if (pageErrors.length) {
    throw new Error("Browser runtime errors: " + pageErrors.join(" | "));
  }

  // The app also has a separate terrain-progress preview canvas. Capture only\n  // the first canvas, which main.js prepends as the actual Three.js renderer.
  await writeFile(output, await page.locator("#game canvas").first().screenshot({ timeout: 30000 }));
  const saved = await stat(output);
  if (saved.size < 10000) throw new Error(`Screenshot file is unexpectedly small: ${saved.size} bytes`);
  console.log(`Saved actual game canvas: ${saved.size} bytes`);
  process.stdout.write(JSON.stringify({
    result: "passed",
    output,
    sceneState,
    pageErrors
  }, null, 2) + "\n");
} finally {
  await browser.close();
}
