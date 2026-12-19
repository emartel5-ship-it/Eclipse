/**
 * Keeps temporary traversal-test geometry out of the authored starting vista.
 * Add ?eclipseDevTraversal=1 to restore the staircase and marked climb wall
 * while testing movement mechanics.
 */
export function isTraversalTestEnvironmentEnabled(search = "") {
  if (typeof search !== "string") return false;
  return new URLSearchParams(search.startsWith("?") ? search.slice(1) : search)
    .get("eclipseDevTraversal") === "1";
}
