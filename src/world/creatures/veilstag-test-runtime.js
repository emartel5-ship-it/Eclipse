import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const MODEL_URL = "/Meshy_AI_model_20261231_animate.glb";
const START_POSITION = new THREE.Vector3(12, 0, -12);
const WORLD_LIMIT = 54;
const ROAM_RADIUS = 28;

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
  let fleeDistance = 5.5;
  let modeTimer = 0;
  const roamTarget = START_POSITION.clone();

  function chooseRoamTarget() {
    // Pick a fresh destination inside the creature's wider habitat, not its spawn point.
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 7 + Math.random() * (ROAM_RADIUS - 7);
      const x = START_POSITION.x + Math.cos(angle) * radius;
      const z = START_POSITION.z + Math.sin(angle) * radius;
      if (Math.hypot(x - START_POSITION.x, z - START_POSITION.z) <= ROAM_RADIUS) {
        roamTarget.set(
          THREE.MathUtils.clamp(x, -WORLD_LIMIT, WORLD_LIMIT),
          0,
          THREE.MathUtils.clamp(z, -WORLD_LIMIT, WORLD_LIMIT)
        );
        return;
      }
    }
    roamTarget.set(root.position.x + 8, 0, root.position.z - 6);
    roamTarget.x = THREE.MathUtils.clamp(roamTarget.x, -WORLD_LIMIT, WORLD_LIMIT);
    roamTarget.z = THREE.MathUtils.clamp(roamTarget.z, -WORLD_LIMIT, WORLD_LIMIT);
  }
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
      // Veilstag is wary: it starts fleeing several metres before the player can touch it.
      fleeDistance = Math.max(5.5, bodyRadius + 3.8);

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

      // Use the supplied deer idle/walk clips and dog grazing/run clips.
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
      play("dog_run");
    }

    if (runtime.mode === "fleeing") {
      direction.set(root.position.x - playerPosition.x, 0, root.position.z - playerPosition.z);
      if (direction.lengthSq() < 0.0001) direction.set(1, 0, 0);
      direction.normalize();
      root.rotation.y = Math.atan2(direction.x, direction.z);
      root.position.addScaledVector(direction, 5.2 * dt);
      root.position.x = THREE.MathUtils.clamp(root.position.x, -WORLD_LIMIT, WORLD_LIMIT);
      root.position.z = THREE.MathUtils.clamp(root.position.z, -WORLD_LIMIT, WORLD_LIMIT);
      if (distanceToPlayer > 16) {
        runtime.mode = "roaming";
        chooseRoamTarget();
        play("deer_walk");
      }
    } else if (runtime.mode === "roaming") {
      const remaining = moveToward(roamTarget, 2.0, dt);
      if (remaining < 0.65) {
        runtime.mode = "resting";
        modeTimer = 2.5 + Math.random() * 3.5;
        play("deer_idle");
      }
    } else if (runtime.mode === "resting") {
      modeTimer -= dt;
      if (modeTimer <= 0) {
        runtime.mode = "grazing";
        modeTimer = 3 + Math.random() * 3;
        play("dog_chigouliang");
      }
    } else if (runtime.mode === "grazing") {
      modeTimer -= dt;
      if (modeTimer <= 0) {
        runtime.mode = "roaming";
        chooseRoamTarget();
        play("deer_walk");
      }
    } else {
      modeTimer -= dt;
      if (modeTimer <= 0) {
        runtime.mode = "roaming";
        chooseRoamTarget();
        play("deer_walk");
      }
    }

    mixer.update(dt);
    // The controller moves the creature; discard any translation authored
    // into its root bone so the animation cannot fight the flee steering.
    if (modelRootBone && modelRootBase) modelRootBone.position.copy(modelRootBase);
  }

  return runtime;
}
