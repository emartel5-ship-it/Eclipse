/**
 * Keeps a reusable list of top-level scene objects that can block the camera.
 * Rebuilds only when the scene's direct-child identities change; nested objects
 * remain covered by Raycaster's recursive traversal.
 */
export function syncCameraCollisionObjects(scene, excludedObject, blockers, snapshot) {
  if (!scene?.children || !Array.isArray(blockers) || !Array.isArray(snapshot)) {
    throw new Error("Camera collision sync requires a scene and mutable arrays.");
  }

  const children = scene.children;
  let unchanged = snapshot.length === children.length;
  if (unchanged) {
    for (let i = 0; i < children.length; i++) {
      if (snapshot[i] !== children[i]) {
        unchanged = false;
        break;
      }
    }
  }
  if (unchanged) return false;

  snapshot.length = 0;
  blockers.length = 0;
  for (const object of children) {
    snapshot.push(object);
    if (object !== excludedObject && (object.isMesh || object.isGroup)) {
      blockers.push(object);
    }
  }
  return true;
}

/**
 * Throttles expensive camera raycasts while keeping camera movement per-frame.
 * The caller owns the clock object so this helper allocates nothing per frame.
 */
export function shouldRefreshCameraCollision(clock, deltaSeconds, interval = 1 / 30) {
  if (!clock || !Number.isFinite(clock.elapsed) || clock.elapsed < 0 ||
      !Number.isFinite(deltaSeconds) || deltaSeconds < 0 ||
      !Number.isFinite(interval) || interval <= 0) {
    throw new Error("Camera collision clock requires non-negative time and a positive interval.");
  }
  clock.elapsed += deltaSeconds;
  if (clock.elapsed + Number.EPSILON < interval) return false;
  clock.elapsed %= interval;
  return true;
}
