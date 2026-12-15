import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const MODEL_URL = "./Meshy_AI_Emerald_Ranger_20261215_animate.glb";
const loading = document.querySelector("#loading");
const loadingMessage = document.querySelector("#loading-message");
const progressBar = document.querySelector("#progress-bar");
const hud = document.querySelector("#hud");
const errorBox = document.querySelector("#error");
const errorMessage = document.querySelector("#error-message");
const status = document.querySelector("#status");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bb8b0);
scene.fog = new THREE.Fog(0x9bb8b0, 34, 125);

const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 220);
camera.position.set(0, 4.5, 8);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.querySelector("#game").prepend(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xdcebe7, 0x526047, 2.0));
const sun = new THREE.DirectionalLight(0xffe5bd, 2.6);
sun.position.set(-24, 38, 16);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -35;
sun.shadow.camera.right = 35;
sun.shadow.camera.top = 35;
sun.shadow.camera.bottom = -35;
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(240, 240),
  new THREE.MeshStandardMaterial({ color: 0x536b49, roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Gentle rolling mounds give the clearing a little depth without heavy terrain geometry.
for (let i = 0; i < 16; i++) {
  const mound = new THREE.Mesh(
    new THREE.SphereGeometry(1, 12, 8),
    new THREE.MeshStandardMaterial({ color: i % 2 ? 0x647b51 : 0x71835a, roughness: 1 })
  );
  const a = i * 2.399;
  const r = 13 + (i % 4) * 5;
  mound.position.set(Math.cos(a) * r, -0.55, Math.sin(a) * r);
  mound.scale.set(5 + (i % 3), 0.8 + (i % 2) * 0.3, 4 + (i % 4));
  mound.receiveShadow = true;
  scene.add(mound);
}

const trunkMat = new THREE.MeshStandardMaterial({ color: 0x574333, roughness: 1 });
const leafMats = [0x385b43, 0x46694b, 0x55754e].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 1 }));
const rockMat = new THREE.MeshStandardMaterial({ color: 0x777b70, roughness: 1 });
function addTree(x, z, scale = 1) {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.22, .34, 2.7, 7), trunkMat);
  trunk.position.y = 1.35;
  trunk.castShadow = true;
  tree.add(trunk);
  for (let j = 0; j < 3; j++) {
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.25 - j * .16, 1), leafMats[(j + Math.round(x + z)) % leafMats.length]);
    crown.position.set((j % 2) * .25 - .12, 2.5 + j * .72, 0);
    crown.scale.set(1.1, 1.05, 1);
    crown.castShadow = true;
    tree.add(crown);
  }
  tree.position.set(x, 0, z);
  tree.scale.setScalar(scale);
  scene.add(tree);
}
function addRock(x, z, scale = 1) {
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), rockMat);
  rock.position.set(x, .35 * scale, z);
  rock.scale.set(1.1 * scale, .65 * scale, .9 * scale);
  rock.rotation.set(.2, x * .13, .1);
  rock.castShadow = true;
  rock.receiveShadow = true;
  scene.add(rock);
}
for (let i = 0; i < 34; i++) {
  const a = i * 2.399;
  const r = 13 + (i % 5) * 3.2;
  addTree(Math.cos(a) * r, Math.sin(a) * r, .75 + (i % 4) * .13);
}
for (let i = 0; i < 20; i++) {
  const a = i * 2.1;
  const r = 5 + (i % 4) * 2.2;
  addRock(Math.cos(a) * r, Math.sin(a) * r, .5 + (i % 3) * .25);
}

// The player root stays separate from the imported model so movement is controlled by game physics.
const player = new THREE.Group();
scene.add(player);
let mixer = null;
let actions = {};
let activeAction = null;
let modelReady = false;
let verticalVelocity = 0;
let grounded = true;
let landingStarted = false;
let landingClip = null;
let takeoffTime = -1;
const takeoffBones = { thighs: [], knees: [], spine: [], arms: [] };
const takeoffEuler = new THREE.Euler();
const takeoffQuaternion = new THREE.Quaternion();
const keys = new Set();
const clock = new THREE.Clock();
let cameraYaw = 0;
let cameraPitch = 0.22;
let dragging = false;
let lastPointer = { x: 0, y: 0 };

function chooseAction(patterns) {
  const entries = Object.entries(actions);
  for (const pattern of patterns) {
    const found = entries.find(([name]) => pattern.test(name));
    if (found) return found[1];
  }
  return null;
}
function playAction(next) {
  if (!next || next === activeAction) return;
  next.reset().fadeIn(.18).play();
  if (activeAction) activeAction.fadeOut(.18);
  activeAction = next;
}

const idleAction = () => chooseAction([/idle/i, /stand/i]);
const walkAction = () => chooseAction([/walk/i, /walking/i]);
const runAction = () => chooseAction([/run/i, /jog/i]);
const jumpAction = () => chooseAction([/jump/i, /take.?off/i]);
const fallAction = () => chooseAction([/fall/i]);
const landAction = () => chooseAction([/land/i]);

const loader = new GLTFLoader();
loader.load(
  MODEL_URL,
  gltf => {
    const model = gltf.scene;
    const bounds = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    bounds.getSize(size);
    const height = Math.max(size.y, 0.01);
    const scale = 1.8 / height;
    model.scale.setScalar(scale);
    const scaledBounds = new THREE.Box3().setFromObject(model);
    model.position.y -= scaledBounds.min.y;
    model.traverse(obj => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (obj.material) {
          obj.material.side = THREE.FrontSide;
        }
      }
    });
    player.add(model);
    // Build a lightweight procedural takeoff pose from the model's own skeleton.
    // It only rotates joints; it never changes the character's vertical position.
    model.traverse(obj => {
      if (!obj.isBone) return;
      const name = obj.name.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (/upleg|upperleg|thigh/.test(name)) takeoffBones.thighs.push(obj);
      else if (/lowerleg|calf|shin|leftleg|rightleg/.test(name)) takeoffBones.knees.push(obj);
      else if (/spine|chest/.test(name)) takeoffBones.spine.push(obj);
      else if (/upperarm|shoulder/.test(name)) takeoffBones.arms.push(obj);
    });
    if (gltf.animations?.length) {
      mixer = new THREE.AnimationMixer(model);
      for (const clip of gltf.animations) {
        actions[clip.name] = mixer.clipAction(clip);
      }
    }
    modelReady = true;
    playAction(idleAction());
    loading.classList.add("hidden");
    hud.classList.remove("hidden");
    status.textContent = gltf.animations?.length
      ? `Character ready · ${gltf.animations.length} animations`
      : "Character ready · no animation clips found";
  },
  progress => {
    if (progress.total) {
      const pct = Math.round((progress.loaded / progress.total) * 100);
      progressBar.style.width = pct + "%";
      loadingMessage.textContent = `Loading character… ${pct}%`;
    } else {
      loadingMessage.textContent = "Loading character…";
    }
  },
  error => {
    console.error("ECLIPSE model load failed:", error);
    loading.classList.add("hidden");
    errorBox.classList.remove("hidden");
    errorMessage.textContent = "The game could not fetch the GLB. Check the file name and make sure the project is being served from the repository root.";
  }
);

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight);
}
addEventListener("resize", resize);

addEventListener("keydown", e => {
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  if (e.code === "Space" && grounded && modelReady) {
    // Normal jumps use responsive game physics, not the authored Jump clip.
    verticalVelocity = 7.2;
    grounded = false;
    landingStarted = false;
    landingClip = null;
    takeoffTime = 0;
    if (activeAction) {
      activeAction.fadeOut(0.08);
      activeAction = null;
    }
  }
});
addEventListener("keyup", e => keys.delete(e.code));
addEventListener("blur", () => keys.clear());

renderer.domElement.addEventListener("pointerdown", e => {
  dragging = true;
  lastPointer.x = e.clientX;
  lastPointer.y = e.clientY;
  renderer.domElement.setPointerCapture(e.pointerId);
});
renderer.domElement.addEventListener("pointermove", e => {
  if (!dragging) return;
  const dx = e.clientX - lastPointer.x;
  const dy = e.clientY - lastPointer.y;
  lastPointer.x = e.clientX;
  lastPointer.y = e.clientY;
  cameraYaw -= dx * .006;
  cameraPitch = THREE.MathUtils.clamp(cameraPitch + dy * .004, -.05, .8);
});
renderer.domElement.addEventListener("pointerup", () => dragging = false);
renderer.domElement.addEventListener("pointercancel", () => dragging = false);

const cameraTarget = new THREE.Vector3();
const desiredCamera = new THREE.Vector3();
function updatePlayer(dt) {
  if (!modelReady) return;
  const forwardInput = (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) - (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0);
  const sideInput = (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) - (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0);
  const moving = forwardInput !== 0 || sideInput !== 0;
  const running = keys.has("ShiftLeft") || keys.has("ShiftRight");
  const speed = running ? 7.2 : 4.2;
  if (moving) {
    const input = new THREE.Vector2(sideInput, forwardInput).normalize();
    const angle = cameraYaw;
    const dx = input.x * Math.cos(angle) + input.y * Math.sin(angle);
    const dz = input.x * Math.sin(angle) - input.y * Math.cos(angle);
    player.position.x += dx * speed * dt;
    player.position.z += dz * speed * dt;
    player.rotation.y = Math.atan2(dx, dz);
  }

  // A short landing clip can finish naturally before locomotion resumes.
  if (landingStarted) {
    if (mixer) mixer.update(dt);
    if (landingClip && landingClip.time >= landingClip.getClip().duration - 0.02) {
      landingStarted = false;
      landingClip = null;
      playAction(moving ? (running ? runAction() : walkAction()) : idleAction());
    }
    return;
  }

  // Responsive jump/fall physics. The authored Jump clip is deliberately not
  // played; the Fall and Land clips remain available for airborne transitions.
  if (!grounded) {
    verticalVelocity -= 19 * dt;
    player.position.y += verticalVelocity * dt;

    if (verticalVelocity < -1.5) {
      playAction(fallAction());
    }

    if (player.position.y <= 0) {
      player.position.y = 0;
      verticalVelocity = 0;
      grounded = true;

      const landing = landAction();
      if (landing) {
        landingStarted = true;
        landingClip = landing;
        landing.setLoop(THREE.LoopOnce, 1);
        landing.clampWhenFinished = true;
        playAction(landing);
      } else {
        playAction(moving ? (running ? runAction() : walkAction()) : idleAction());
      }
    }
  } else {
    playAction(moving ? (running ? runAction() : walkAction()) : idleAction());
  }

  if (mixer) mixer.update(dt);
  applyTakeoffPose(dt);
}

function applyTakeoffPose(dt) {
  if (takeoffTime < 0) return;
  takeoffTime += dt;
  const crouchPhase = THREE.MathUtils.smoothstep(takeoffTime, 0, 0.075);
  const releasePhase = THREE.MathUtils.smoothstep(takeoffTime, 0.075, 0.20);
  const crouch = crouchPhase * (1 - releasePhase);
  const push = releasePhase * (1 - THREE.MathUtils.smoothstep(takeoffTime, 0.20, 0.24));

  const rotate = (bones, angle) => {
    if (Math.abs(angle) < 0.0001) return;
    takeoffEuler.set(angle, 0, 0);
    takeoffQuaternion.setFromEuler(takeoffEuler);
    for (const bone of bones) bone.quaternion.multiply(takeoffQuaternion);
  };

  // Brief knee bend, then leg extension and a slight forward body lean.
  rotate(takeoffBones.thighs, -0.16 * crouch + 0.035 * push);
  rotate(takeoffBones.knees, 0.30 * crouch - 0.07 * push);
  rotate(takeoffBones.spine, -0.045 * crouch - 0.075 * push);
  rotate(takeoffBones.arms, -0.10 * push);

  if (takeoffTime >= 0.24) takeoffTime = -1;
}

function updateCamera(dt) {
  cameraTarget.set(player.position.x, player.position.y + 1.15, player.position.z);
  const distance = 6.8;
  const horizontal = Math.cos(cameraPitch) * distance;
  desiredCamera.set(
    cameraTarget.x + Math.sin(cameraYaw) * horizontal,
    cameraTarget.y + 1.2 + Math.sin(cameraPitch) * distance,
    cameraTarget.z + Math.cos(cameraYaw) * horizontal
  );
  camera.position.lerp(desiredCamera, 1 - Math.pow(.001, dt));
  camera.lookAt(cameraTarget);
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), .04);
  updatePlayer(dt);
  updateCamera(dt);
  renderer.render(scene, camera);
}
animate();