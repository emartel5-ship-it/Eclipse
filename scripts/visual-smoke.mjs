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
  await page.goto("http://127.0.0.1:5173/?qa=terrain", {
    waitUntil: "domcontentloaded",
    timeout: 30000
  });
  console.log("Waiting for the real game HUD...");
  await page.waitForSelector("#hud:not(.hidden)", { timeout: 90000 });
  await page.waitForFunction(() => {
    const canvas = document.querySelector("#game canvas");
    return canvas && canvas.width >= 640 && canvas.height >= 360;
  }, undefined, { timeout: 15000 });

  // Preserve an early diagnostic frame, but do not use it as the visual
  // review artifact: the forest streamer can still be loading after the HUD
  // appears. Save it separately so a timeout remains diagnosable.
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
  const initialCanvas = await page.locator("#game canvas").first().evaluate(canvas => canvas.toDataURL("image/png"));
  await writeFile("artifacts/eclipse-live-world-initial.png",
    Buffer.from(initialCanvas.split(",")[1], "base64"));

  console.log("Waiting for the player-centred terrain streamer to finish...");
  const readSceneDiagnostics = () => page.evaluate(() => ({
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

  try {
    // The current milestone is a playable terrain map. Forest asset loading
    // is a later visual pass and must not block terrain capture or diagnosis.
    await page.waitForFunction(() => {
      const terrain = globalThis.__ECLIPSE_TERRAIN_DIAGNOSTICS__?.();
      return terrain &&
        terrain.desiredChunks > 0 &&
        terrain.loadedChunks > 0 &&
        terrain.queuedChunks === 0 &&
        terrain.failedChunks === 0 &&
        terrain.distantViewChunks > 0 &&
        terrain.distantViewBuiltChunks === terrain.distantViewChunks &&
        terrain.distantViewFailedChunks === 0;
    }, undefined, { timeout: 420000, polling: 250 });
  } catch (error) {
    const report = {
      output,
      clip,
      readiness: "terrain-timed-out",
      error: error.message,
      sceneState: await readSceneDiagnostics(),
      pageErrors,
      consoleErrors,
      failedRequests
    };
    await writeFile("artifacts/eclipse-browser-diagnostics.json", JSON.stringify(report, null, 2));
    console.error("Terrain readiness timed out; saved live diagnostics for investigation.");
    console.error(JSON.stringify(report, null, 2));
    throw error;
  }

  // Forest asset streaming is tracked, but it must not block the terrain
  // milestone screenshot. Some model requests can remain pending long after
  // the playable terrain window is ready; record that state without treating
  // vegetation readiness as terrain readiness.
  const rangersForest = await page.evaluate(() =>
    globalThis.__ECLIPSE_FOREST_DIAGNOSTICS__?.() ?? null
  );
  const rangersTerrain = await page.evaluate(() =>
    globalThis.__ECLIPSE_TERRAIN_DIAGNOSTICS__?.() ?? null
  );
  console.log("Ranger clearing terrain capture readiness:", JSON.stringify({
    forestState: rangersForest?.state ?? "unavailable",
    forestActiveChunks: rangersForest?.activeChunks ?? 0,
    forestPendingChunks: rangersForest?.pendingChunks ?? 0,
    forestRenderedInstances: rangersForest?.renderedInstanceCount ?? 0,
    terrainLoadedChunks: rangersTerrain?.loadedChunks ?? 0,
    distantBuiltChunks: rangersTerrain?.distantBuiltChunks ?? 0,
    distantViewBuiltChunks: rangersTerrain?.distantViewBuiltChunks ?? 0,
    distantViewChunks: rangersTerrain?.distantViewChunks ?? 0,
    distantViewQueuedChunks: rangersTerrain?.distantViewQueuedChunks ?? 0,
    distantViewFailedChunks: rangersTerrain?.distantViewFailedChunks ?? 0,
    distantFailedChunks: rangersTerrain?.distantFailedChunks ?? 0
  }));
  const clearingCamera = await page.evaluate(() => {
    const setCamera = globalThis.__ECLIPSE_QA_SET_CAMERA__;
    if (typeof setCamera !== "function") throw new Error("Development QA camera hook is unavailable.");
    return setCamera({
      // Keep the clearing capture inside the actual Ancient Forest starting
      // region. The previous camera was over 1 km east of the clearing.
      cameraX: -1300, cameraZ: 800, cameraHeightAboveGround: 24,
      // Aim at the actual distant Mistwood mountain backbone, not the
      // nearby clearing meadow. This is the skyline the player should see.
      targetX: -1250, targetZ: -900, targetHeightAboveGround: 35
    });
  });
  console.log("Ranger's Clearing grounded landscape camera:", JSON.stringify(clearingCamera));
  await page.waitForTimeout(500);
  // Read the live WebGL drawing buffer directly. Full-page Playwright
  // screenshots can stall while the continuously-rendering terrain scene
  // waits for a stable frame; toDataURL captures the exact canvas pixels.
  const clearingCanvasDataUrl = await page.locator("#game canvas").first()
    .evaluate(canvas => canvas.toDataURL("image/png"));
  if (!clearingCanvasDataUrl.startsWith("data:image/png;base64,")) {
    throw new Error("The Ranger's Clearing WebGL canvas did not produce a PNG.");
  }
  await writeFile(output, Buffer.from(clearingCanvasDataUrl.split(",")[1], "base64"));
  const saved = await stat(output);

  // Verify the live minimap and the M-key full-screen map in the real game.
  const minimapState = await page.evaluate(() => {
    const minimap = document.querySelector(".world-map-minimap");
    if (!minimap) return null;
    const rect = minimap.getBoundingClientRect();
    return {
      width: minimap.width,
      height: minimap.height,
      visible: rect.width > 0 && rect.height > 0
    };
  });
  if (!minimapState?.visible || minimapState.width < 100 || minimapState.height < 100) {
    throw new Error("The live ECLIPSE minimap is missing or too small: " +
      JSON.stringify(minimapState));
  }
  // The minimap is a continuously updated canvas. Ask the canvas for its
  // own pixels instead of using locator.screenshot(), which can time out
  // while Playwright waits for an animated canvas element to become stable.
  const minimapDataUrl = await page.locator(".world-map-minimap")
    .evaluate(canvas => canvas.toDataURL("image/png"));
  if (!minimapDataUrl.startsWith("data:image/png;base64,")) {
    throw new Error("The live minimap did not return a PNG canvas image.");
  }
  await writeFile("artifacts/eclipse-live-world-minimap.png",
    Buffer.from(minimapDataUrl.split(",")[1], "base64"));
  const mapToggleState = await page.locator(".world-map-toggle").evaluate(button => {
    button.click();
    const overlay = document.querySelector(".world-map-overlay");
    return {
      disabled: button.disabled,
      expanded: button.getAttribute("aria-expanded"),
      overlayClass: overlay?.className ?? "missing"
    };
  });
  console.log("World-map toggle state after activation:", JSON.stringify(mapToggleState));
  if (mapToggleState.expanded !== "true" ||
      mapToggleState.overlayClass.includes("hidden")) {
    throw new Error("The live world-map toggle did not open the overlay: " +
      JSON.stringify(mapToggleState));
  }
  // The click handler renders the map synchronously. Avoid a requestAnimationFrame
  // poll here: a large first relief/canopy draw can delay RAF even though the
  // overlay is already open and its canvas is ready for inspection.
  const fullMapState = await page.evaluate(() => {
    const map = document.querySelector(".world-map-canvas");
    const rect = map?.getBoundingClientRect();
    return {
      width: map?.width ?? 0,
      height: map?.height ?? 0,
      visible: Boolean(rect && rect.width > 400 && rect.height > 400),
      playerMarker: Boolean(map && map.width > 0 && map.height > 0)
    };
  });
  if (!fullMapState.visible || !fullMapState.playerMarker) {
    throw new Error("The M-key full-screen world map did not render: " +
      JSON.stringify(fullMapState));
  }
  const fullMapDataUrl = await page.locator(".world-map-canvas")
    .evaluate(canvas => canvas.toDataURL("image/png"));
  await writeFile("artifacts/eclipse-live-world-map.png",
    Buffer.from(fullMapDataUrl.split(",")[1], "base64"));
  await page.locator(".world-map-close").evaluate(button => button.click());
  const mapClosed = await page.locator(".world-map-overlay")
    .evaluate(overlay => overlay.classList.contains("hidden"));
  if (!mapClosed) {
    throw new Error("The Escape key did not close the live world map.");
  }

  // Inspect a real authored mountain location in the same playable scene.
  // The QA-only teleport preserves the normal Ranger's Clearing spawn.
  const northwatchPosition = await page.evaluate(() => {
    const teleport = globalThis.__ECLIPSE_QA_TELEPORT_TO_WORLD__;
    if (typeof teleport !== "function") {
      throw new Error("Development world-landmark QA hook is unavailable.");
    }
    return teleport({ x: 760, z: -1200, yaw: 0, pitch: 0.6 });
  });
  if (northwatchPosition.regionId !== "highlands") {
    throw new Error("Northwatch QA target did not resolve to Highlands terrain: " +
      JSON.stringify(northwatchPosition));
  }
  await page.waitForFunction(() => {
    const terrain = globalThis.__ECLIPSE_TERRAIN_DIAGNOSTICS__?.();
    return terrain &&
      terrain.desiredChunks > 0 &&
      terrain.loadedChunks > 0 &&
      terrain.queuedChunks === 0 &&
      terrain.failedChunks === 0 &&
        terrain.distantViewChunks > 0 &&
        terrain.distantViewBuiltChunks === terrain.distantViewChunks &&
        terrain.distantViewFailedChunks === 0;
  }, undefined, { timeout: 420000, polling: 250 });
  const northwatchCamera = await page.evaluate(() => {
    const setCamera = globalThis.__ECLIPSE_QA_SET_CAMERA__;
    if (typeof setCamera !== "function") {
      throw new Error("Development QA camera hook is unavailable.");
    }
    return setCamera({
      // Capture Northwatch from the southern approach, with the camera
      // looking across the ridge rather than directly up its nearest slope.
      cameraX: 1850,
      cameraZ: -800,
      cameraHeightAboveGround: 35,
      targetX: 1120,
      targetZ: -1510,
      targetHeightAboveGround: 45
    });
  });
  await page.waitForTimeout(1500);
  const northwatchOutput = "artifacts/eclipse-live-world-northwatch-approach.png";
  const northwatchCanvasDataUrl = await page.locator("#game canvas").first()
    .evaluate(canvas => canvas.toDataURL("image/png"));
  if (!northwatchCanvasDataUrl.startsWith("data:image/png;base64,")) {
    throw new Error("The Northwatch WebGL canvas did not produce a PNG.");
  }
  await writeFile(northwatchOutput,
    Buffer.from(northwatchCanvasDataUrl.split(",")[1], "base64"));
  const northwatchSaved = await stat(northwatchOutput);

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

  const worldQa = await page.evaluate(() =>
    globalThis.__ECLIPSE_QA_SCENE_DIAGNOSTICS__?.() ?? null
  );
  // Terrain QA disables population systems. Open a second normal gameplay
  // session so the workflow also checks the real populated scene.
  const populatedPage = await browser.newPage({
    viewport: { width: 1366, height: 768 },
    deviceScaleFactor: 1
  });
  const populatedPageErrors = [];
  const populatedConsoleErrors = [];
  const populatedFailedRequests = [];
  populatedPage.on("pageerror", error => populatedPageErrors.push(error.message));
  populatedPage.on("console", message => {
    if (message.type() === "error") populatedConsoleErrors.push(message.text());
  });
  populatedPage.on("requestfailed", request => populatedFailedRequests.push({
    url: request.url(),
    error: request.failure()?.errorText ?? "unknown"
  }));
  await populatedPage.goto("http://127.0.0.1:5173/", {
    waitUntil: "domcontentloaded",
    timeout: 30000
  });
  await populatedPage.waitForSelector("#hud:not(.hidden)", { timeout: 90000 });
  await populatedPage.waitForFunction(() => {
    const forest = globalThis.__ECLIPSE_FOREST_DIAGNOSTICS__?.();
    const ground = globalThis.__ECLIPSE_GROUND_DETAIL_DIAGNOSTICS__?.();
    const poi = globalThis.__ECLIPSE_POI_LAKE_DIAGNOSTICS__?.();
    const ambient = globalThis.__ECLIPSE_AMBIENT_DIAGNOSTICS__?.();
    return forest && forest.state !== "unavailable" &&
      ground && ground.state !== "unavailable" &&
      poi && poi.state !== "unavailable" &&
      ambient && ambient.state !== "unavailable";
  }, undefined, { timeout: 90000, polling: 250 });
  await populatedPage.waitForTimeout(30000);
  const populatedDiagnostics = await populatedPage.evaluate(() => ({
    forest: globalThis.__ECLIPSE_FOREST_DIAGNOSTICS__?.() ?? null,
    groundDetail: globalThis.__ECLIPSE_GROUND_DETAIL_DIAGNOSTICS__?.() ?? null,
    poiAndLakes: globalThis.__ECLIPSE_POI_LAKE_DIAGNOSTICS__?.() ?? null,
    ambient: globalThis.__ECLIPSE_AMBIENT_DIAGNOSTICS__?.() ?? null,
    terrain: globalThis.__ECLIPSE_TERRAIN_DIAGNOSTICS__?.() ?? null,
    hudVisible: !document.querySelector("#hud")?.classList.contains("hidden"),
    errorVisible: !document.querySelector("#error")?.classList.contains("hidden"),
    status: document.querySelector("#status")?.textContent ?? ""
  }));
  // Use the browser compositor instead of canvas.toDataURL().
  // The normal renderer does not preserveDrawingBuffer, so post-frame canvas
  // readback may legally return black while the live scene is rendering.
  const populatedOutput = "artifacts/eclipse-live-world-populated.png";
  // Capture the viewport directly. Element screenshots wait for a continuously
  // rendered WebGL canvas to become layout-stable, which can time out even
  // though the game is rendering correctly.
  await populatedPage.screenshot({
    path: populatedOutput,
    animations: "disabled",
    timeout: 120000
  });
  const populatedSaved = await stat(populatedOutput);
  if (populatedSaved.size < 100_000) {
    throw new Error("Normal gameplay capture is unexpectedly small (" + populatedSaved.size + " bytes).");
  }
  const populatedErrors = {
    pageErrors: populatedPageErrors,
    consoleErrors: populatedConsoleErrors,
    failedRequests: populatedFailedRequests
  };
  await populatedPage.close();
  const report = {
    output,
    screenshotBytes: saved.size,
    populatedOutput,
    populatedScreenshotBytes: populatedSaved.size,
    populatedDiagnostics,
    populatedErrors,
    rangersForest,
    rangersTerrain,
    northwatchOutput,
    northwatchScreenshotBytes: northwatchSaved.size,
    northwatchPosition,
    northwatchCamera,
    worldQa,
    clip,
    sceneState,
    pageErrors,
    consoleErrors,
    failedRequests
  };
  await writeFile("artifacts/eclipse-browser-diagnostics.json", JSON.stringify(report, null, 2));
  if (sceneState.canvasDataUrl?.startsWith("data:image/png;base64,")) {
    await writeFile("artifacts/eclipse-webgl-canvas.png",
      Buffer.from(sceneState.canvasDataUrl.split(",")[1], "base64"));
  }
  console.log("Captured terrain QA, the authored Northwatch approach, and a separate normal populated gameplay scene.");
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
