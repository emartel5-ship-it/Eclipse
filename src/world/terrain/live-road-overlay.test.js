import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const liveEntry = readFileSync(new URL("../../main.js", import.meta.url), "utf8");

test("unfinished Forest–Kingdom road and shoulder ribbons are absent from the live scene", () => {
  assert.doesNotMatch(liveEntry, /buildForestKingdomRoadSurfaceData/);
  assert.doesNotMatch(liveEntry, /buildForestKingdomRoadShoulderData/);
  assert.doesNotMatch(liveEntry, /forestKingdomRoad(?:Data|Geometry|Material|Mesh)/);
  assert.doesNotMatch(liveEntry, /forestKingdomShoulder(?:Data|Geometry|Material|Mesh)/);
  assert.doesNotMatch(liveEntry, /ECLIPSE Forest–Kingdom (?:overland road|natural road verges)/);
});

test("shared terrain texture loader remains available for the existing Highlands trail", () => {
  assert.match(liveEntry, /function loadTerrainTexture\(/);
  assert.match(liveEntry, /highlandsTrailTexture = loadTerrainTexture\(/);
});
