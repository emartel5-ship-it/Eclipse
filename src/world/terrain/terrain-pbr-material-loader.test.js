import test from "node:test";
import assert from "node:assert/strict";
import {
  createTerrainPbrMaterialSet,
  disposeTerrainPbrMaterialSet
} from "./terrain-pbr-material-loader.js";
import { getAllTerrainMaterialDefinitions } from "./terrain-material-library.js";
import { NoColorSpace, RepeatWrapping, SRGBColorSpace } from "three";

function makeTexture() {
  return {
    wrapS: null,
    wrapT: null,
    colorSpace: null,
    needsUpdate: false,
    repeat: {
      x: 1,
      y: 1,
      set(x, y) { this.x = x; this.y = y; }
    },
    disposed: false,
    dispose() { this.disposed = true; }
  };
}

test("unimported terrain definitions create safe palette materials without network loads", async () => {
  let loadCount = 0;
  const materialSet = await createTerrainPbrMaterialSet({
    materialDefinitions: getAllTerrainMaterialDefinitions().filter(item => item.textureStatus === "not-imported"),
    textureLoader: { async loadAsync() { loadCount++; throw new Error("must not load"); } }
  });
  assert.equal(loadCount, 0);
  const expectedFallbackCount = getAllTerrainMaterialDefinitions().filter(item => item.textureStatus === "not-imported").length;
  assert.equal(materialSet.materials.length, expectedFallbackCount);
  assert.equal(materialSet.materialIds.length, expectedFallbackCount);
  assert.ok(materialSet.materials.every(material => material.isMeshStandardMaterial));
  assert.equal(materialSet.materialIndexById["forest-floor"], undefined);
  assert.ok(materialSet.materialIds.every(id =>
    getAllTerrainMaterialDefinitions().find(item => item.id === id)?.textureStatus === "not-imported"
  ));
  disposeTerrainPbrMaterialSet(materialSet);
});

test("imported PBR maps load with correct color spaces and world-metre tiling", async () => {
  const base = getAllTerrainMaterialDefinitions().find(item => item.id === "forest-floor");
  const definition = { ...base, textureStatus: "imported" };
  const loaded = [];
  const textureLoader = {
    async loadAsync(url) {
      const texture = makeTexture();
      loaded.push({ url, texture });
      return texture;
    }
  };

  const materialSet = await createTerrainPbrMaterialSet({
    textureLoader,
    materialDefinitions: [definition]
  });
  const [material] = materialSet.materials;
  assert.equal(loaded.length, 4);
  assert.equal(material.map, loaded[0].texture);
  assert.equal(material.map.colorSpace, SRGBColorSpace);
  assert.equal(material.color.r, 1);
  assert.equal(material.color.g, 1);
  assert.equal(material.color.b, 1);
  assert.equal(material.normalMap.colorSpace, NoColorSpace);
  assert.equal(material.roughnessMap.colorSpace, NoColorSpace);
  assert.equal(material.aoMap.colorSpace, NoColorSpace);
  assert.equal(material.map.wrapS, RepeatWrapping);
  assert.equal(material.map.wrapT, RepeatWrapping);
  assert.equal(material.map.repeat.x, definition.uv.repeatPerMeter);
  assert.equal(material.map.repeat.y, definition.uv.repeatPerMeter);
  assert.ok(material.version > 0);

  disposeTerrainPbrMaterialSet(materialSet);
  assert.ok(loaded.every(entry => entry.texture.disposed));
});

test("all imported four-biome PBR materials preserve their authored albedo colors", async () => {
  const definitions = getAllTerrainMaterialDefinitions()
    .filter(item => item.textureStatus === "imported");
  const materialSet = await createTerrainPbrMaterialSet({
    materialDefinitions: definitions,
    textureLoader: { async loadAsync() { return makeTexture(); } }
  });

  assert.equal(materialSet.materials.length, definitions.length);
  for (const material of materialSet.materials) {
    assert.ok(material.map, material.name + " must load an albedo map");
    assert.equal(material.color.r, 1, material.name + " red tint");
    assert.equal(material.color.g, 1, material.name + " green tint");
    assert.equal(material.color.b, 1, material.name + " blue tint");
    assert.ok(material.normalMap, material.name + " must load a normal map");
    assert.ok(material.roughnessMap, material.name + " must load a roughness map");
    assert.ok(material.aoMap, material.name + " must load an AO map");
  }

  assert.equal(materialSet.fallbackMaterialIds.length, 0);
  disposeTerrainPbrMaterialSet(materialSet);
});

test("Northwatch cliff material uses restrained normal strength", async () => {
  const base = getAllTerrainMaterialDefinitions().find(item => item.id === "highland-cliff");
  const definition = { ...base, textureStatus: "imported" };
  const materialSet = await createTerrainPbrMaterialSet({
    textureLoader: { async loadAsync() { return makeTexture(); } },
    materialDefinitions: [definition]
  });
  const material = materialSet.materials[0];
  assert.equal(material.normalScale.x, 0.12);
  assert.equal(material.normalScale.y, 0.12);
  disposeTerrainPbrMaterialSet(materialSet);
});

test("imported terrain definitions require a loader and fall back when assets fail", async () => {
  const base = getAllTerrainMaterialDefinitions()[0];
  const imported = { ...base, textureStatus: "imported" };
  await assert.rejects(
    createTerrainPbrMaterialSet({ materialDefinitions: [imported] }),
    /asynchronous Three.js texture loader/
  );
  const materialSet = await createTerrainPbrMaterialSet({
    materialDefinitions: [imported],
    textureLoader: { async loadAsync() { throw new Error("missing image"); } }
  });
  assert.equal(materialSet.fallbackMaterialIds[0], imported.id);
  assert.equal(materialSet.failedTextureSets[0].message, "missing image");
  assert.equal(materialSet.materials[0].map, null);
  disposeTerrainPbrMaterialSet(materialSet);
});

test("failed partial PBR loads dispose successful maps and retain a palette fallback", async () => {
  const base = getAllTerrainMaterialDefinitions().find(item => item.id === "forest-floor");
  const imported = { ...base, textureStatus: "imported" };
  const textures = [];
  const textureLoader = {
    async loadAsync(url) {
      if (url.endsWith("/normal.jpg")) {
        throw new Error("normal map unavailable");
      }
      const texture = makeTexture();
      textures.push(texture);
      return texture;
    }
  };

  const materialSet = await createTerrainPbrMaterialSet({
    textureLoader,
    materialDefinitions: [imported]
  });
  assert.equal(textures.length, 3);
  assert.ok(textures.every(texture => texture.disposed));
  assert.deepEqual(materialSet.fallbackMaterialIds, ["forest-floor"]);
  assert.equal(materialSet.failedTextureSets[0].message, "normal map unavailable");
  assert.equal(materialSet.materials[0].map, null);
  disposeTerrainPbrMaterialSet(materialSet);
});

test("one failed Poly Haven set does not discard other successfully loaded PBR sets", async () => {
  const definitions = getAllTerrainMaterialDefinitions()
    .filter(item => item.textureStatus === "imported");
  const loadedUrls = [];
  const textureLoader = {
    async loadAsync(url) {
      loadedUrls.push(url);
      if (url.includes("/mossy-soil/")) throw new Error("moss texture unavailable");
      return makeTexture();
    }
  };
  const materialSet = await createTerrainPbrMaterialSet({
    textureLoader,
    materialDefinitions: definitions
  });
  const pbrCount = materialSet.materials.filter(material => material.map).length;
  const expectedImportedCount = definitions.length - 1;
  assert.equal(pbrCount, expectedImportedCount);
  assert.equal(materialSet.fallbackMaterialIds.length, 1);
  assert.equal(materialSet.failedTextureSets[0].id, "forest-moss");
  assert.ok(loadedUrls.length > 4);
  disposeTerrainPbrMaterialSet(materialSet);
});


test("imported terrain contracts reject missing required maps before any load", async () => {
  const base = getAllTerrainMaterialDefinitions()[0];
  let loadCount = 0;
  const incomplete = {
    ...base,
    textureStatus: "imported",
    maps: { ...base.maps, normal: "" }
  };
  await assert.rejects(
    createTerrainPbrMaterialSet({
      materialDefinitions: [incomplete],
      textureLoader: { async loadAsync() { loadCount++; return makeTexture(); } }
    }),
    /missing its normal texture path/
  );
  assert.equal(loadCount, 0);
});

test("terrain material contracts reject invalid tiling, PBR values, and status", async () => {
  const base = getAllTerrainMaterialDefinitions()[0];
  await assert.rejects(
    createTerrainPbrMaterialSet({
      materialDefinitions: [{ ...base, uv: { ...base.uv, repeatPerMeter: 0 } }]
    }),
    /repeatPerMeter must be a positive finite number/
  );
  await assert.rejects(
    createTerrainPbrMaterialSet({
      materialDefinitions: [{ ...base, pbr: { ...base.pbr, roughness: 1.2 } }]
    }),
    /roughness must be between 0 and 1/
  );
  await assert.rejects(
    createTerrainPbrMaterialSet({
      materialDefinitions: [{ ...base, textureStatus: "pending" }]
    }),
    /textureStatus must be 'imported' or 'not-imported'/
  );
});
