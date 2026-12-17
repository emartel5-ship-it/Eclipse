import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { ANCIENT_FOREST_ASSET_MANIFEST } from "./ancient-forest-asset-manifest.js";

const publicRoot = path.resolve("public");

test("every imported Ancient Forest model has a valid scene and all local dependencies", async () => {
  const imported = Object.entries(ANCIENT_FOREST_ASSET_MANIFEST)
    .filter(([, definition]) => definition.status === "imported");
  assert.ok(imported.length >= 7, "the first verified forest batch should remain present");

  const uniquePaths = new Set(imported.map(([, definition]) => definition.path));
  assert.equal(uniquePaths.size, imported.length, "each imported slot must point to its own source model");

  for (const [assetId, definition] of imported) {
    const modelPath = path.resolve(publicRoot, definition.path.replace(/^\//, ""));
    const bytes = await readFile(modelPath);
    assert.ok(bytes.length > 0, `${assetId} model file must not be empty`);

    if (modelPath.endsWith(".gltf")) {
      const gltf = JSON.parse(bytes.toString("utf8"));
      assert.equal(gltf.asset?.version, "2.0", `${assetId} must be glTF 2.0`);
      assert.ok(Array.isArray(gltf.meshes) && gltf.meshes.length > 0, `${assetId} must contain meshes`);

      const dependencies = [
        ...(gltf.buffers ?? []).map(item => item.uri),
        ...(gltf.images ?? []).map(item => item.uri)
      ].filter(uri => uri && !uri.startsWith("data:"));

      for (const uri of dependencies) {
        const decoded = decodeURIComponent(uri);
        assert.ok(!decoded.startsWith("/") && !decoded.split(/[\\/]/).includes(".."),
          `${assetId} has an unsafe dependency URI: ${uri}`);
        const dependencyPath = path.resolve(path.dirname(modelPath), decoded);
        assert.ok(dependencyPath.startsWith(path.dirname(modelPath) + path.sep),
          `${assetId} dependency escapes its asset directory: ${uri}`);
        await access(dependencyPath);
      }
    } else {
      assert.equal(bytes.subarray(0, 4).toString(), "glTF", `${assetId} must be a valid GLB`);
    }
  }
});
