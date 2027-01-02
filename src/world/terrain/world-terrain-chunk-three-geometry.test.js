import test from "node:test";
import assert from "node:assert/strict";
import { MeshStandardMaterial, Texture } from "three";
import {
  createWorldTerrainChunkBufferGeometry,
  createWorldTerrainChunkMesh,
  disposeWorldTerrainChunkMesh
} from "./world-terrain-chunk-three-geometry.js";

function makeMeshData() {
  return {
    positions: [
      0, 0, 0, 1, 0, 0, 0, 0, 1,
      1, 0, 0, 1, 0, 1, 0, 0, 1,
      1, 0, 1, 2, 0, 1, 2, 0, 2
    ],
    colors: [
      0.2, 0.3, 0.15, 0.25, 0.35, 0.18, 0.3, 0.4, 0.2,
      0.35, 0.4, 0.22, 0.4, 0.45, 0.25, 0.45, 0.5, 0.3,
      0.55, 0.56, 0.54, 0.6, 0.61, 0.59, 0.65, 0.66, 0.64
    ],
    normals: [
      0.6, 0.8, 0, 0.6, 0.8, 0, 0.6, 0.8, 0,
      0.6, 0.8, 0, 0.6, 0.8, 0, 0.6, 0.8, 0,
      0.6, 0.8, 0, 0.6, 0.8, 0, 0.6, 0.8, 0
    ],
    uvs: [0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 2, 1, 2, 2],
    indices: [0, 1, 2, 3, 4, 5, 6, 7, 8],
    triangleMaterialIds: ["forest-floor", "forest-floor", "rock"],
    triangleBlendMaterialIds: ["forest-moss", null, "forest-floor"],
    triangleBlendWeights: [0.35, 0, 0.6],
    vertexBlendWeights: [0.2, 0.35, 0.5, 0, 0, 0, 0.6, 0.6, 0.6],
    wetnesses: [0, 0.1, 0.2, 0, 0, 0, 0.4, 0.5, 0.6]
  };
}

test("Three.js adapter welds shared vertices for continuous terrain normals", () => {
  const result = createWorldTerrainChunkBufferGeometry(makeMeshData());
  const { geometry, materialIds, materialPairs } = result;
  assert.deepEqual(materialIds, ["forest-floor", "rock"]);
  assert.equal(geometry.getAttribute("position").count, 9);
  assert.equal(geometry.getAttribute("uv").count, 9);
  assert.equal(geometry.getAttribute("uv2").count, 9);
  assert.equal(geometry.getAttribute("normal").count, 9);
  assert.equal(geometry.getAttribute("color").count, 9);
  assert.ok(Math.abs(geometry.getAttribute("color").getX(0) - 0.2) < 1e-6);
  assert.ok(Math.abs(geometry.getAttribute("normal").getX(0) - 0.6) < 1e-6);
  assert.ok(Math.abs(geometry.getAttribute("normal").getY(0) - 0.8) < 1e-6);
  assert.deepEqual(result.blendMaterialIds, ["forest-floor", "forest-moss"]);
  assert.equal(geometry.getAttribute("blendWeight").count, 9);
  assert.equal(geometry.getAttribute("wetness").count, 9);
  assert.ok(Math.abs(geometry.getAttribute("wetness").getX(2) - 0.2) < 1e-6);
  assert.ok(Math.abs(geometry.getAttribute("blendWeight").getX(0) - 0.2) < 1e-6);
  assert.ok(Math.abs(geometry.getAttribute("blendWeight").getX(1) - 0.35) < 1e-6);
  assert.ok(Math.abs(geometry.getAttribute("blendWeight").getX(2) - 0.5) < 1e-6);
  for (let vertex = 0; vertex < 3; vertex++) {
    assert.ok(Math.abs(geometry.getAttribute("blendWeight").getX(vertex) - [0.2, 0.35, 0.5][vertex]) < 1e-6);
  }
  for (let vertex = 3; vertex < 6; vertex++) {
    assert.equal(geometry.getAttribute("blendWeight").getX(vertex), 0);
  }
  assert.equal(geometry.index.count, 9);
  assert.deepEqual(materialPairs, [
    { materialId: "forest-floor", blendMaterialId: "forest-moss" },
    { materialId: "forest-floor", blendMaterialId: null },
    { materialId: "rock", blendMaterialId: "forest-floor" }
  ]);
  assert.deepEqual(geometry.groups, [
    { start: 0, count: 3, materialIndex: 0 },
    { start: 3, count: 3, materialIndex: 1 },
    { start: 6, count: 3, materialIndex: 2 }
  ]);
  assert.ok(geometry.boundingBox);
  assert.ok(geometry.boundingSphere);
  const sharedCornerNormal = geometry.getAttribute("normal");
  assert.ok(Number.isFinite(sharedCornerNormal.getX(2)));
  geometry.dispose();
});

test("Three.js adapter rejects malformed or non-finite terrain mesh data", () => {
  assert.throws(
    () => createWorldTerrainChunkBufferGeometry({ positions: [], uvs: [], indices: [] }),
    /valid chunk mesh data/
  );
  const invalidIndex = makeMeshData();
  invalidIndex.indices[0] = 99;
  assert.throws(
    () => createWorldTerrainChunkBufferGeometry(invalidIndex),
    /indices must reference existing vertices/
  );
  const invalidBlend = makeMeshData();
  invalidBlend.vertexBlendWeights[0] = 1.5;
  assert.throws(
    () => createWorldTerrainChunkBufferGeometry(invalidBlend),
    /vertex blend weights/
  );
  const invalidNormal = makeMeshData();
  invalidNormal.normals[0] = Number.NaN;
  assert.throws(
    () => createWorldTerrainChunkBufferGeometry(invalidNormal),
    /positions and UVs must be finite/
  );
  const invalidPosition = makeMeshData();
  invalidPosition.positions[0] = Number.NaN;
  assert.throws(
    () => createWorldTerrainChunkBufferGeometry(invalidPosition),
    /must be finite/
  );
});

test("terrain chunk mesh creates real per-pair shader blends and remains detached", () => {
  const forestMaterial = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  forestMaterial.name = "forest-floor";
  const rockMaterial = new MeshStandardMaterial({ color: 0x777777, roughness: 0.9 });
  rockMaterial.name = "rock";
  const mossMaterial = new MeshStandardMaterial({ color: 0x99aa66, roughness: 0.98 });
  mossMaterial.name = "forest-moss";
  const mossTexture = new Texture();
  mossTexture.repeat.set(3, 3);
  mossTexture.offset.set(0.25, 0.5);
  mossMaterial.map = mossTexture;
  const mossRoughnessTexture = new Texture();
  mossRoughnessTexture.repeat.set(3, 3);
  mossRoughnessTexture.offset.set(0.25, 0.5);
  mossMaterial.roughnessMap = mossRoughnessTexture;
  const primaryNormalTexture = new Texture();
  const mossNormalTexture = new Texture();
  mossMaterial.normalMap = mossNormalTexture;
  mossMaterial.normalScale.set(0.65, 0.7);
  forestMaterial.normalMap = primaryNormalTexture;
  const primaryAoTexture = new Texture();
  const mossAoTexture = new Texture();
  forestMaterial.aoMap = primaryAoTexture;
  mossMaterial.aoMap = mossAoTexture;
  mossMaterial.aoMapIntensity = 0.8;
  mossMaterial.roughness = 0.94;
  const materialSet = {
    materials: [forestMaterial, rockMaterial, mossMaterial],
    materialIndexById: { "forest-floor": 0, rock: 1, "forest-moss": 2 }
  };
  let sharedBaseDisposals = 0;
  for (const material of [forestMaterial, rockMaterial, mossMaterial]) {
    material.addEventListener("dispose", () => sharedBaseDisposals++);
  }
  const mesh = createWorldTerrainChunkMesh(makeMeshData(), materialSet);
  assert.equal(mesh.isMesh, true);
  assert.equal(mesh.material.length, 3);
  assert.notEqual(mesh.material[0], forestMaterial);
  assert.equal(mesh.material[0].userData.eclipseTerrainBlend, true);
  assert.equal(mesh.material[0].map, mossTexture);
  assert.equal(mesh.material[0].normalMap, null);
  assert.equal(mesh.material[0].aoMap, null);
  assert.equal(mesh.material[1], forestMaterial);
  assert.notEqual(mesh.material[2], rockMaterial);
  assert.equal(mesh.material[2].userData.eclipseTerrainBlend, true);
  assert.equal(mesh.parent, null);

  const shader = {
    uniforms: {},
    vertexShader: "#include <common>\nvoid main() {\n#include <begin_vertex>\n}",
    fragmentShader: "#include <common>\nvoid main() {\n#include <map_fragment>\n#include <roughnessmap_fragment>\n#include <normal_fragment_maps>\n#include <aomap_fragment>\n}"
  };
  mesh.material[0].onBeforeCompile(shader, {});
  assert.match(shader.vertexShader, /attribute float blendWeight/);
  assert.match(shader.vertexShader, /attribute float wetness/);
  assert.match(shader.vertexShader, /attribute vec3 color/);
  assert.match(shader.vertexShader, /vTerrainVertexColor = color/);
  assert.match(shader.vertexShader, /vTerrainBlendPosition = position/);
  assert.match(shader.fragmentShader, /terrainBlendColor/);
  assert.match(shader.fragmentShader, /eclipseProceduralGround/);
  assert.match(shader.fragmentShader, /eclipseRamp4/);
  assert.match(shader.fragmentShader, /eclipseSignedCurvature/);
  assert.match(shader.fragmentShader, /eclipseCavityShade/);
  assert.match(shader.fragmentShader, /eclipseSnowGlint/);
  assert.match(shader.fragmentShader, /vTerrainWetness/);
  assert.match(shader.fragmentShader, /\* vTerrainVertexColor/);
  assert.match(shader.fragmentShader, /eclipseNaturalBlendWeight/);
  assert.match(shader.fragmentShader, /eclipseValueNoise/);
  assert.match(shader.fragmentShader, /eclipseProceduralGround/);
  assert.match(shader.fragmentShader, /eclipseGroundFbm/);
  assert.ok(shader.uniforms.terrainBlendColor);
  assert.equal(shader.uniforms.terrainBlendHasMap.value, true);
  assert.equal(shader.uniforms.terrainBlendRepeat.value, mossTexture.repeat);
  assert.equal(shader.uniforms.terrainPrimaryHasMap.value, false);
  assert.equal(shader.uniforms.terrainPrimaryHasRoughnessMap.value, false);
  assert.equal(shader.uniforms.terrainBlendHasMap.value, true);
  assert.match(shader.fragmentShader, /eclipseTriSample/);
  assert.match(shader.fragmentShader, /vTerrainBlendNormal/);
  assert.equal(shader.uniforms.terrainBlendOffset.value, mossTexture.offset);
  assert.equal(shader.uniforms.terrainBlendHasRoughnessMap.value, true);
  assert.equal(shader.uniforms.terrainBlendRoughnessMap.value, mossRoughnessTexture);
  assert.equal(shader.uniforms.terrainSecondaryRoughness.value, 0.94);
  assert.equal(shader.uniforms.terrainPrimaryHasNormalMap.value, true);
  assert.equal(shader.uniforms.terrainBlendHasNormalMap.value, true);
  assert.equal(shader.uniforms.terrainPrimaryNormalMap.value, primaryNormalTexture);
  assert.equal(shader.uniforms.terrainBlendNormalMap.value, mossNormalTexture);
  assert.equal(shader.uniforms.terrainBlendNormalScale.value, mossMaterial.normalScale);
  assert.equal(shader.uniforms.terrainPrimaryHasAoMap.value, true);
  assert.equal(shader.uniforms.terrainBlendHasAoMap.value, true);
  assert.equal(shader.uniforms.terrainPrimaryAoMap.value, primaryAoTexture);
  assert.equal(shader.uniforms.terrainBlendAoMap.value, mossAoTexture);
  assert.equal(shader.uniforms.terrainBlendAoIntensity.value, 0.8);
  assert.match(shader.fragmentShader, /eclipseTriNormalSample/);
  assert.match(shader.fragmentShader, /normal = normalize\(normalMatrix \*/);
  assert.match(shader.fragmentShader, /eclipseReliefWeight/);\n  assert.match(shader.fragmentShader, /roughnessFactor = mix\\(roughnessFactor, max/);
  assert.match(shader.fragmentShader, /eclipseReliefX/);
  assert.match(shader.fragmentShader, /eclipseBlendedAo/);
  assert.match(mesh.material[0].customProgramCacheKey(), /primary-palette:secondary-albedo:no-primary-roughness:secondary-roughness:primary-normal:secondary-normal:primary-ao:secondary-ao/);

  disposeWorldTerrainChunkMesh(mesh);
  assert.equal(sharedBaseDisposals, 0, "chunk cleanup must not dispose shared base materials");
  forestMaterial.dispose();
  rockMaterial.dispose();
  mossMaterial.dispose();
  mossTexture.dispose();
  mossRoughnessTexture.dispose();
  primaryNormalTexture.dispose();
  mossNormalTexture.dispose();
  primaryAoTexture.dispose();
  mossAoTexture.dispose();
});

test("palette-only terrain blends do not depend on UV shader attributes", () => {
  const forestMaterial = new MeshStandardMaterial({ color: 0x667744 });
  const rockMaterial = new MeshStandardMaterial({ color: 0x777777 });
  const mossMaterial = new MeshStandardMaterial({ color: 0x889955 });
  const materialSet = {
    materials: [forestMaterial, rockMaterial, mossMaterial],
    materialIndexById: { "forest-floor": 0, rock: 1, "forest-moss": 2 }
  };
  const mesh = createWorldTerrainChunkMesh(makeMeshData(), materialSet);
  const blended = mesh.material[0];
  const shader = {
    uniforms: {},
    vertexShader: "#include <common>\nvoid main() {\n#include <begin_vertex>\n}",
    fragmentShader: "#include <common>\nvoid main() {\n#include <map_fragment>\n#include <roughnessmap_fragment>\n#include <normal_fragment_maps>\n#include <aomap_fragment>\n}"
  };

  blended.onBeforeCompile(shader, {});
  assert.equal(shader.uniforms.terrainBlendHasMap.value, false);
  assert.equal(blended.customProgramCacheKey(), "eclipse-terrain-triplanar-pbr-curvature-ramps-wet-snow-v5:primary-palette:secondary-palette:no-primary-roughness:no-secondary-roughness:no-primary-normal:no-secondary-normal:no-primary-ao:no-secondary-ao");
  assert.match(shader.vertexShader, /vTerrainBlendPosition/);
  assert.match(shader.fragmentShader, /eclipseTriSample/);
  assert.match(shader.fragmentShader, /eclipseProceduralGround/);
  assert.match(shader.fragmentShader, /eclipseReliefWeight/);
  assert.match(shader.fragmentShader, /roughnessFactor = mix/);

  disposeWorldTerrainChunkMesh(mesh);
  forestMaterial.dispose();
  rockMaterial.dispose();
  mossMaterial.dispose();
});

test("roughness-only secondary textures still provide valid terrain UVs", () => {
  const materials = [
    new MeshStandardMaterial({ color: 0xffffff }),
    new MeshStandardMaterial({ color: 0x777777 }),
    new MeshStandardMaterial({ color: 0x99aa66, roughness: 0.9 })
  ];
  const roughnessTexture = new Texture();
  roughnessTexture.repeat.set(2, 2);
  materials[2].roughnessMap = roughnessTexture;
  const mesh = createWorldTerrainChunkMesh(makeMeshData(), {
    materials,
    materialIndexById: { "forest-floor": 0, rock: 1, "forest-moss": 2 }
  });
  const shader = {
    uniforms: {},
    vertexShader: "#include <common>\\n#include <begin_vertex>",
    fragmentShader: "#include <common>\\n#include <map_fragment>\\n#include <roughnessmap_fragment>\\n#include <normal_fragment_maps>\\n#include <aomap_fragment>"
  };

  assert.equal(mesh.material[0].map, roughnessTexture);
  mesh.material[0].onBeforeCompile(shader, {});
  assert.match(shader.vertexShader, /vTerrainBlendPosition = position/);
  assert.match(shader.fragmentShader, /terrainBlendRoughnessMap/);
  assert.match(shader.fragmentShader, /eclipseProceduralGround/);

  disposeWorldTerrainChunkMesh(mesh);
  for (const material of materials) material.dispose();
  roughnessTexture.dispose();
});

test("terrain blend shader rejects incompatible Three.js shader chunks explicitly", () => {
  const materials = [
    new MeshStandardMaterial({ color: 0xffffff }),
    new MeshStandardMaterial({ color: 0x777777 }),
    new MeshStandardMaterial({ color: 0x99aa66 })
  ];
  const mesh = createWorldTerrainChunkMesh(makeMeshData(), {
    materials,
    materialIndexById: { "forest-floor": 0, rock: 1, "forest-moss": 2 }
  });
  const shader = {
    uniforms: {},
    vertexShader: "#include <common>\n#include <begin_vertex>",
    fragmentShader: "#include <common>\n#include <map_fragment>"
  };

  assert.throws(
    () => mesh.material[0].onBeforeCompile(shader, {}),
    /missing Three.js chunk: roughnessmap_fragment/
  );

  disposeWorldTerrainChunkMesh(mesh);
  for (const material of materials) material.dispose();
});

test("terrain chunk mesh rejects missing material IDs", () => {
  assert.throws(
    () => createWorldTerrainChunkMesh(makeMeshData(), {
      materials: [],
      materialIndexById: {}
    }),
    /Missing loaded terrain material/
  );
});
