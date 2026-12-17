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
