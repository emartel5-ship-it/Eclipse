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
  assert.equal(materialSet.materials.length, 13);
  assert.equal(materialSet.materialIds.length, 13);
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

test("imported terrain definitions require a loader and report failed assets", async () => {
  const base = getAllTerrainMaterialDefinitions()[0];
  const imported = { ...base, textureStatus: "imported" };
  await assert.rejects(
    createTerrainPbrMaterialSet({ materialDefinitions: [imported] }),
    /asynchronous Three.js texture loader/
  );
  await assert.rejects(
    createTerrainPbrMaterialSet({
      materialDefinitions: [imported],
      textureLoader: { async loadAsync() { throw new Error("missing image"); } }
    }),
    /Failed to load terrain texture set/
  );
});

test("failed partial PBR loads dispose every texture that did succeed", async () => {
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

  await assert.rejects(
    createTerrainPbrMaterialSet({
      textureLoader,
      materialDefinitions: [imported]
    }),
    /Failed to load terrain texture set 'forest-floor': normal map unavailable/
  );
  assert.equal(textures.length, 3);
  assert.ok(textures.every(texture => texture.disposed));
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
