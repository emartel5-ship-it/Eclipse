import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { WORLD_REGIONS, WORLD_LANDMARKS, WORLD_RIVER_POINTS, WORLD_SIZE } from "../terrain/world-layout.js";
import { sampleFixedWorldSurfaceAt } from "../terrain/fixed-world-surface-sampler.js";
import { worldToSceneCoordinates, worldHeightToSceneHeight } from "../terrain/prototype-world-transform.js";

const MODEL_URL = "/Meshy_AI_model_20261231_animate.glb";
const HOME_RADIUS = 185;
const FLEE_DISTANCE = 9;
const SAFE_DISTANCE = 34;
const RIVER_CLEARANCE = 9;
const MAX_GRADE = 0.78;
const WALK_SPEED = 2.15;
const FLEE_SPEED = 7.2;
const REGION = WORLD_REGIONS.find(region => region.id === "ancient-forest");
const CLEARING = WORLD_LANDMARKS.find(landmark => landmark.id === "ranger-clearing");

function insidePolygon(x, z, polygon) {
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

function distanceToSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq > 0
    ? THREE.MathUtils.clamp(((px - ax) * dx + (pz - az) * dz) / lengthSq, 0, 1)
    : 0;
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

function nearRiver(x, z) {
  for (let i = 0; i < WORLD_RIVER_POINTS.length - 1; i++) {
    const a = WORLD_RIVER_POINTS[i], b = WORLD_RIVER_POINTS[i + 1];
    if (distanceToSegment(x, z, a[0], a[1], b[0], b[1]) < RIVER_CLEARANCE) return true;
  }
  return false;
}

function worldSample(x, z) {
  if (x < WORLD_SIZE.minX + 3 || x > WORLD_SIZE.maxX - 3 ||
      z < WORLD_SIZE.minZ + 3 || z > WORLD_SIZE.maxZ - 3) return null;
  if (!insidePolygon(x, z, REGION.outline)) return null;
  if (nearRiver(x, z)) return null;
  const sample = sampleFixedWorldSurfaceAt(x, z);
  if (!sample || !Number.isFinite(sample.surfaceHeight) ||
      sample.regionId !== "ancient-forest") return null;
  return sample;
}

function routeIsWalkable(ax, az, bx, bz) {
  const distance = Math.hypot(bx - ax, bz - az);
  const steps = Math.max(2, Math.ceil(distance / 4));
  let previous = worldSample(ax, az);
  if (!previous) return false;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = ax + (bx - ax) * t;
    const z = az + (bz - az) * t;
    const current = worldSample(x, z);
    if (!current) return false;
    const run = distance / steps;
    const grade = Math.abs(current.surfaceHeight - previous.surfaceHeight) / Math.max(run, 0.001);
    if (grade > MAX_GRADE || Math.abs(current.surfaceHeight - previous.surfaceHeight) > 3.1) return false;
    previous = current;
  }
  return true;
}

function findSpawn() {
  const candidates = [];
  for (let radius = 22; radius <= 62; radius += 8) {
    for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 8) {
      const x = CLEARING.x + Math.cos(angle) * radius;
      const z = CLEARING.z + Math.sin(angle) * radius;
      const sample = worldSample(x, z);
      if (sample) candidates.push({ x, z, height: sample.surfaceHeight });
    }
    if (candidates.length >= 3) break;
  }
  if (!candidates.length) throw new Error("No safe Ancient Forest Veilstag spawn point was found near Ranger's Clearing.");
  candidates.sort((a, b) => Math.hypot(b.x - CLEARING.x, b.z - CLEARING.z) -
    Math.hypot(a.x - CLEARING.x, a.z - CLEARING.z));
  return candidates[Math.floor(candidates.length / 2)];
}

export function createVeilstagWorldRuntime(scene, player) {
  if (!REGION || !CLEARING) throw new Error("ECLIPSE Ancient Forest habitat data is missing.");
  const spawn = findSpawn();
  const spawnScene = worldToSceneCoordinates(spawn.x, spawn.z);
  const root = new THREE.Group();
  root.name = "ECLIPSE Veilstag · Ancient Forest wildlife";
  root.position.set(spawnScene.x, worldHeightToSceneHeight(spawn.height) + 0.025, spawnScene.z);
  scene.add(root);

  const runtime = {
    loaded: false,
    failed: false,
    mode: "loading",
    animationNames: [],
    update: null,
    getStats: null
  };
  const direction = new THREE.Vector3();
  const playerWorld = new THREE.Vector2();
  const target = new THREE.Vector2(spawn.x, spawn.z);
  const currentWorld = new THREE.Vector2(spawn.x, spawn.z);
  const modelRootBase = new THREE.Vector3();
  let modelRootBone = null;
  let mixer = null;
  let activeAction = null;
  let actions = {};
  let bodyRadius = 0.65;
  let stateTime = 3.5;
  let fleeElapsed = 0;
  let lastPlayerDistance = Infinity;
  let decisionCount = 0;
  let lastSurfaceHeight = spawn.height;

  function play(name, fade = 0.28) {
    const next = actions[name];
    if (!next || activeAction === next) return;
    next.reset().setEffectiveTimeScale(1).setLoop(THREE.LoopRepeat, Infinity).fadeIn(fade).play();
    if (activeAction) activeAction.fadeOut(fade);
    activeAction = next;
  }

  function setTarget(x, z) {
    target.set(x, z);
    decisionCount++;
  }

  function chooseWanderTarget() {
    const candidates = [];
    for (let attempt = 0; attempt < 36; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const distance = 18 + Math.random() * 52;
      const x = currentWorld.x + Math.cos(angle) * distance;
      const z = currentWorld.y + Math.sin(angle) * distance;
      if (Math.hypot(x - spawn.x, z - spawn.z) > HOME_RADIUS) continue;
      if (!routeIsWalkable(currentWorld.x, currentWorld.y, x, z)) continue;
      candidates.push({ x, z, score: Math.random() * 8 + distance * 0.08 });
    }
    if (!candidates.length) return false;
    candidates.sort((a, b) => b.score - a.score);
    setTarget(candidates[0].x, candidates[0].z);
    return true;
  }

  function chooseFleeTarget(px, pz) {
    const awayX = currentWorld.x - px;
    const awayZ = currentWorld.y - pz;
    const baseAngle = Math.atan2(awayZ, awayX);
    const candidates = [];
    for (let i = -5; i <= 5; i++) {
      const angle = baseAngle + i * Math.PI / 10;
      for (const distance of [42, 58, 76]) {
        const x = currentWorld.x + Math.cos(angle) * distance;
        const z = currentWorld.y + Math.sin(angle) * distance;
        if (Math.hypot(x - spawn.x, z - spawn.z) > HOME_RADIUS) continue;
        if (!routeIsWalkable(currentWorld.x, currentWorld.y, x, z)) continue;
        const separation = Math.hypot(x - px, z - pz);
        const sample = worldSample(x, z);
        const gradeCost = Math.abs(sample.surfaceHeight - lastSurfaceHeight) / distance;
        candidates.push({ x, z, score: separation - gradeCost * 22 + Math.random() * 4 });
      }
    }
    if (!candidates.length) return chooseWanderTarget();
    candidates.sort((a, b) => b.score - a.score);
    setTarget(candidates[0].x, candidates[0].z);
    return true;
  }

  function update(dt) {
    if (!runtime.loaded || !mixer) return;
    const playerScene = player.position;
    const pWorld = worldToSceneCoordinates(
      playerScene.x + 0, playerScene.z + 0
    );
    // sceneToWorld is an exact inverse offset; keep the conversion explicit here.
    playerWorld.set(
      playerScene.x + CLEARING.x - (CLEARING.x - (spawnScene.x - spawn.x)),
      playerScene.z + CLEARING.z - (CLEARING.z - (spawnScene.z - spawn.z))
    );
    const dxPlayer = currentWorld.x - playerWorld.x;
    const dzPlayer = currentWorld.y - playerWorld.y;
    const distanceToPlayer = Math.hypot(dxPlayer, dzPlayer);
    lastPlayerDistance = distanceToPlayer;

    if (runtime.mode !== "fleeing" && distanceToPlayer <= FLEE_DISTANCE) {
      runtime.mode = "fleeing";
      fleeElapsed = 0;
      chooseFleeTarget(playerWorld.x, playerWorld.y);
      play("dog_run", 0.16);
    }

    if (runtime.mode === "fleeing") {
      fleeElapsed += dt;
      if (Math.hypot(target.x - currentWorld.x, target.y - currentWorld.y) < 5 ||
          !routeIsWalkable(currentWorld.x, currentWorld.y, target.x, target.y)) {
        chooseFleeTarget(playerWorld.x, playerWorld.y);
      }
      if (distanceToPlayer > SAFE_DISTANCE && fleeElapsed > 3.2) {
        runtime.mode = "alert";
        stateTime = 2.2 + Math.random() * 2;
        play("deer_idle", 0.3);
      }
    } else if (runtime.mode === "wandering") {
      if (Math.hypot(target.x - currentWorld.x, target.y - currentWorld.y) < 2.2) {
        runtime.mode = Math.random() < 0.58 ? "grazing" : "resting";
        stateTime = 3 + Math.random() * 5;
        play(runtime.mode === "grazing" ? "dog_chigouliang" : "deer_idle");
      }
    } else if (runtime.mode === "alert") {
      stateTime -= dt;
      if (distanceToPlayer < SAFE_DISTANCE * 1.15) {
        runtime.mode = "fleeing";
        fleeElapsed = 0;
        chooseFleeTarget(playerWorld.x, playerWorld.y);
        play("dog_run", 0.16);
      } else if (stateTime <= 0) {
        runtime.mode = "wandering";
        if (chooseWanderTarget()) play("deer_walk");
        else { runtime.mode = "resting"; stateTime = 2; play("deer_idle"); }
      }
    } else {
      stateTime -= dt;
      if (stateTime <= 0) {
        if (chooseWanderTarget()) {
          runtime.mode = "wandering";
          play("deer_walk");
        } else {
          runtime.mode = "resting";
          stateTime = 2.5;
          play("deer_idle");
        }
      }
    }

    if (runtime.mode === "wandering" || runtime.mode === "fleeing") {
      const toX = target.x - currentWorld.x;
      const toZ = target.y - currentWorld.y;
      const remaining = Math.hypot(toX, toZ);
      if (remaining > 0.01) {
        const speed = runtime.mode === "fleeing" ? FLEE_SPEED : WALK_SPEED;
        const step = Math.min(remaining, speed * dt);
        const nextX = currentWorld.x + toX / remaining * step;
        const nextZ = currentWorld.y + toZ / remaining * step;
        const nextSample = worldSample(nextX, nextZ);
        const previousSample = worldSample(currentWorld.x, currentWorld.y);
        const grade = nextSample && previousSample
          ? Math.abs(nextSample.surfaceHeight - previousSample.surfaceHeight) / Math.max(step, 0.001)
          : Infinity;
        if (nextSample && grade <= MAX_GRADE) {
          currentWorld.set(nextX, nextZ);
          const scenePoint = worldToSceneCoordinates(nextX, nextZ);
          const targetY = worldHeightToSceneHeight(nextSample.surfaceHeight) + 0.025;
          root.position.set(scenePoint.x, THREE.MathUtils.damp(root.position.y, targetY, 13, dt), scenePoint.z);
          lastSurfaceHeight = nextSample.surfaceHeight;
          const desiredYaw = Math.atan2(toX, toZ);
          const deltaYaw = Math.atan2(
            Math.sin(desiredYaw - root.rotation.y),
            Math.cos(desiredYaw - root.rotation.y)
          );
          root.rotation.y += deltaYaw * (1 - Math.exp(-8 * dt));
        } else if (runtime.mode === "fleeing") {
          chooseFleeTarget(playerWorld.x, playerWorld.y);
        } else {
          runtime.mode = "resting";
          stateTime = 1.8;
          play("deer_idle");
        }
      }
    } else {
      const grounded = worldSample(currentWorld.x, currentWorld.y);
      if (grounded) {
        const targetY = worldHeightToSceneHeight(grounded.surfaceHeight) + 0.025;
        root.position.y = THREE.MathUtils.damp(root.position.y, targetY, 9, dt);
        lastSurfaceHeight = grounded.surfaceHeight;
      }
    }

    mixer.update(dt);
    if (modelRootBone) modelRootBone.position.copy(modelRootBase);
  }

  const loader = new GLTFLoader();
  loader.load(
    MODEL_URL,
    gltf => {
      const model = gltf.scene;
      const bounds = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      bounds.getSize(size);
      model.scale.setScalar(1.85 / Math.max(size.y, 0.01));
      const scaledBounds = new THREE.Box3().setFromObject(model);
      model.position.y -= scaledBounds.min.y;
      bodyRadius = Math.max(scaledBounds.max.x - scaledBounds.min.x,
        scaledBounds.max.z - scaledBounds.min.z) * 0.5;
      model.traverse(object => {
        if (object.isMesh) {
          object.castShadow = true;
          object.receiveShadow = true;
        }
        if (!modelRootBone && object.isBone && /root|hips|pelvis/i.test(object.name)) {
          modelRootBone = object;
        }
      });
      if (modelRootBone) modelRootBase.copy(modelRootBone.position);
      root.add(model);
      mixer = new THREE.AnimationMixer(model);
      for (const clip of gltf.animations ?? []) actions[clip.name] = mixer.clipAction(clip);
      runtime.animationNames = Object.keys(actions);
      runtime.loaded = true;
      runtime.mode = "resting";
      stateTime = 2 + Math.random() * 3;
      play("deer_idle", 0);
      runtime.update = update;
      runtime.getStats = () => Object.freeze({
        loaded: runtime.loaded,
        failed: runtime.failed,
        mode: runtime.mode,
        position: Object.freeze({ x: currentWorld.x, z: currentWorld.y }),
        spawn: Object.freeze({ x: spawn.x, z: spawn.z }),
        playerDistance: lastPlayerDistance,
        target: Object.freeze({ x: target.x, z: target.y }),
        decisionCount,
        animationNames: Object.freeze([...runtime.animationNames]),
        fleeDistance: FLEE_DISTANCE,
        habitatRadius: HOME_RADIUS
      });
      globalThis.__ECLIPSE_VEILSTAG_DIAGNOSTICS__ = runtime.getStats;
    },
    undefined,
    error => {
      runtime.failed = true;
      runtime.mode = "load-error";
      console.error("ECLIPSE Ancient Forest Veilstag failed to load:", error);
    }
  );

  runtime.update = update;
  runtime.getStats = () => Object.freeze({
    loaded: runtime.loaded,
    failed: runtime.failed,
    mode: runtime.mode,
    position: Object.freeze({ x: currentWorld.x, z: currentWorld.y }),
    spawn: Object.freeze({ x: spawn.x, z: spawn.z }),
    playerDistance: lastPlayerDistance,
    target: Object.freeze({ x: target.x, z: target.y }),
    decisionCount,
    animationNames: Object.freeze([...runtime.animationNames]),
    fleeDistance: FLEE_DISTANCE,
    habitatRadius: HOME_RADIUS
  });
  globalThis.__ECLIPSE_VEILSTAG_DIAGNOSTICS__ = runtime.getStats;
  return runtime;
}
