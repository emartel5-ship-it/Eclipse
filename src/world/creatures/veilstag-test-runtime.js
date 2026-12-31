import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const MODEL_URL = "/Meshy_AI_model_20261231_animate.glb";
const START_POSITION = new THREE.Vector3(12, 0, -12);
const WORLD_LIMIT = 54;

export function createVeilstagTestRuntime(scene, player) {
  const root = new THREE.Group();
  root.name = "ECLIPSE Veilstag test creature";
  root.position.copy(START_POSITION);
  scene.add(root);

  const runtime = {
    loaded: false,
    failed: false,
    mode: "loading",
    animationNames: [],
    update: null
  };

  let mixer = null;
  let activeAction = null;
  let actions = {};
  let modelRootBone = null;
  let modelRootBase = null;
  let bodyRadius = 0.8;
  let fleeDistance = 1.7;
  let modeTimer = 0;
  let homePosition = START_POSITION.clone();
  const direction = new THREE.Vector3();
  const playerPosition = new THREE.Vector3();

  function play(name, fade = 0.22) {
    const next = actions[name];
    if (!next || activeAction === next) return;
    next.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(fade).play();
    if (activeAction) activeAction.fadeOut(fade);
    activeAction = next;
  }

  function moveToward(target, speed, dt) {
    direction.set(target.x - root.position.x, 0, target.z - root.position.z);
    const distance = direction.length();
    if (distance < 0.001) return distance;
    direction.normalize();
    root.rotation.y = Math.atan2(direction.x, direction.z);
    root.position.addScaledVector(direction, Math.min(distance, speed * dt));
    root.position.x = THREE.MathUtils.clamp(root.position.x, -WORLD_LIMIT, WORLD_LIMIT);
    root.position.z = THREE.MathUtils.clamp(root.position.z, -WORLD_LIMIT, WORLD_LIMIT);
    return distance;
  }

  const loader = new GLTFLoader();
  loader.load(
    MODEL_URL,
    gltf => {
      const model = gltf.scene;
      const bounds = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      bounds.getSize(size);
      const height = Math.max(size.y, 0.01);
      model.scale.setScalar(1.85 / height);
      const scaledBounds = new THREE.Box3().setFromObject(model);
      model.position.y -= scaledBounds.min.y;
      const scaledSize = new THREE.Vector3();
      scaledBounds.getSize(scaledSize);
      bodyRadius = Math.max(scaledSize.x, scaledSize.z) * 0.5;
      // Let the player get right up to the creature before its flee response.
      fleeDistance = bodyRadius + 0.42 + 0.12;

      model.traverse(object => {
        if (object.isMesh) {
          object.castShadow = true;
          object.receiveShadow = true;
        }
        if (!modelRootBone && object.isBone && /root|hips|pelvis/i.test(object.name)) {
          modelRootBone = object;
        }
      });
      if (modelRootBone) modelRootBase = modelRootBone.position.clone();

      root.add(model);
      mixer = new THREE.AnimationMixer(model);
      for (const clip of gltf.animations ?? []) {
        actions[clip.name] = mixer.clipAction(clip);
      }
      runtime.animationNames = Object.keys(actions);

      // These are the approved behavior clips. The other two imported clips
      // remain loaded and available, but are not guessed into a behavior.
      play("deer_idle", 0);
      runtime.loaded = true;
      runtime.mode = "idle";
      modeTimer = 5;
      runtime.update = update;
      globalThis.__ECLIPSE_VEILSTAG_DIAGNOSTICS__ = () => Object.freeze({
        loaded: runtime.loaded,
        mode: runtime.mode,
        animationNames: [...runtime.animationNames],
        position: root.position.toArray(),
        fleeDistance
      });
    },
    undefined,
    error => {
      runtime.failed = true;
      runtime.mode = "load-error";
      console.error("ECLIPSE Veilstag GLB failed to load:", error);
    }
  );

  function update(dt) {
    if (!runtime.loaded || !mixer) return;
    playerPosition.set(player.position.x, 0, player.position.z);
    const distanceToPlayer = Math.hypot(
      root.position.x - playerPosition.x,
      root.position.z - playerPosition.z
    );

    if (runtime.mode !== "fleeing" && distanceToPlayer <= fleeDistance) {
      runtime.mode = "fleeing";
      modeTimer = 0;
      play("Running");
    }

    if (runtime.mode === "fleeing") {
      direction.set(root.position.x - playerPosition.x, 0, root.position.z - playerPosition.z);
      if (direction.lengthSq() < 0.0001) direction.set(1, 0, 0);
      direction.normalize();
      root.rotation.y = Math.atan2(direction.x, direction.z);
      root.position.addScaledVector(direction, 5.2 * dt);
      root.position.x = THREE.MathUtils.clamp(root.position.x, -WORLD_LIMIT, WORLD_LIMIT);
      root.position.z = THREE.MathUtils.clamp(root.position.z, -WORLD_LIMIT, WORLD_LIMIT);
      if (distanceToPlayer > 13) {
        runtime.mode = "returning";
        play("deer_walk");
      }
    } else if (runtime.mode === "returning") {
      const remaining = moveToward(homePosition, 2.0, dt);
      if (remaining < 0.45) {
        runtime.mode = "resting";
        modeTimer = 4;
        play("deer_idle");
      }
    } else if (runtime.mode === "resting") {
      modeTimer -= dt;
      if (modeTimer <= 0) {
        runtime.mode = "grazing";
        modeTimer = 3.5;
        play("dog_chigouliang");
      }
    } else if (runtime.mode === "grazing") {
      modeTimer -= dt;
      if (modeTimer <= 0) {
        runtime.mode = "idle";
        modeTimer = 5;
        play("deer_idle");
      }
    } else {
      modeTimer -= dt;
      if (modeTimer <= 0) {
        runtime.mode = "grazing";
        modeTimer = 3.5;
        play("dog_chigouliang");
      }
    }

    mixer.update(dt);
    // The controller moves the creature; discard any translation authored
    // into its root bone so the animation cannot fight the flee steering.
    if (modelRootBone && modelRootBase) modelRootBone.position.copy(modelRootBase);
  }

  return runtime;
}
