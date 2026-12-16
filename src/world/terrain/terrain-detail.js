import { WORLD_MOUNTAIN_RIDGE } from "./world-layout.js";

const TWO_PI = Math.PI * 2;

function gaussian(distance, radius) {
  const scaled = distance / radius;
  return Math.exp(-0.5 * scaled * scaled);
}

function distanceToSegment(x, z, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const lengthSquared = dx * dx + dz * dz;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1,
    ((x - a[0]) * dx + (z - a[1]) * dz) / lengthSquared
  ));
  return Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t));
}

function distanceToPolyline(x, z, points) {
  let minimum = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    minimum = Math.min(minimum, distanceToSegment(x, z, points[i], points[i + 1]));
  }
  return minimum;
}

function radial(x, z, centerX, centerZ, radius, amplitude) {
  return amplitude * gaussian(Math.hypot(x - centerX, z - centerZ), radius);
}

/**
 * Samples small, authored landform refinements in world-space metres.
 *
 * These deterministic features add secondary ridges, sheltered hollows,
 * rolling forest relief, and landmark shelves on top of the broad heightmaps.
 * They never choose a region or provide a height outside a known region.
 */
export function sampleAuthoredTerrainDetail(regionId, worldX, worldZ) {
  if (typeof regionId !== "string" ||
      !Number.isFinite(worldX) || !Number.isFinite(worldZ)) return null;

  switch (regionId) {
    case "ancient-forest": {
      const rolling = 1.1 *
        Math.sin(worldX * 0.011 + worldZ * 0.007) *
        Math.cos(worldZ * 0.013 - worldX * 0.005);
      const elderHummock = radial(worldX, worldZ, -1420, 80, 190, 3.2);
      const mossfallCut = radial(worldX, worldZ, -520, 80, 105, -2.8);
      return rolling + elderHummock + mossfallCut;
    }

    case "highlands": {
      const ridgeDistance = distanceToPolyline(worldX, worldZ, WORLD_MOUNTAIN_RIDGE);
      const mainSpine = 22 * gaussian(ridgeDistance, 82);
      const northwatchShoulder = radial(worldX, worldZ, 1120, -1510, 175, 8);
      const brokenPassSaddle = radial(worldX, worldZ, 520, -780, 145, -7);
      return mainSpine + northwatchShoulder + brokenPassSaddle;
    }

    case "forgotten-kingdom": {
      const crownkeepCrest = radial(worldX, worldZ, 1510, 1320, 230, 11);
      const sunkenCourtyard = radial(worldX, worldZ, 280, 1280, 165, -9);
      const villageRise = radial(worldX, worldZ, 720, 780, 210, 2.5);
      return crownkeepCrest + sunkenCourtyard + villageRise;
    }

    case "eclipse-sanctuary": {
      const sanctumShelf = radial(worldX, worldZ, -880, -1210, 245, 8);
      const moonwellHollow = radial(worldX, worldZ, -430, -1050, 145, -10);
      const outerRim = radial(worldX, worldZ, -1040, -920, 310, 3.5);
      return sanctumShelf + moonwellHollow + outerRim;
    }

    default:
      return null;
  }
}

export const TERRAIN_DETAIL_PROFILE = Object.freeze({
  version: 1,
  units: "metres",
  deterministic: true,
  maxFeatureAmplitude: 22
});
