import test from "node:test";
import assert from "node:assert/strict";
import { isTraversalTestEnvironmentEnabled } from "./traversal-test-environment.js";

test("traversal test geometry is disabled in the normal game URL", () => {
  assert.equal(isTraversalTestEnvironmentEnabled(""), false);
  assert.equal(isTraversalTestEnvironmentEnabled("?"), false);
  assert.equal(isTraversalTestEnvironmentEnabled("?worldPreview=1"), false);
  assert.equal(isTraversalTestEnvironmentEnabled("?eclipseDevTraversal=0"), false);
});

test("traversal test geometry requires the explicit development flag", () => {
  assert.equal(isTraversalTestEnvironmentEnabled("?eclipseDevTraversal=1"), true);
  assert.equal(isTraversalTestEnvironmentEnabled("?foo=bar&eclipseDevTraversal=1"), true);
  assert.equal(isTraversalTestEnvironmentEnabled("eclipseDevTraversal=1"), true);
});

test("invalid search values cannot enable traversal test geometry", () => {
  assert.equal(isTraversalTestEnvironmentEnabled(null), false);
  assert.equal(isTraversalTestEnvironmentEnabled({}), false);
});
