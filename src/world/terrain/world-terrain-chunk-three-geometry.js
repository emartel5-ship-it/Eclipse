import {
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  Uint32BufferAttribute
} from "three";

function replaceShaderChunk(source, chunkName, injectedSource) {
  const include = "#include <" + chunkName + ">";
  if (!source.includes(include)) {
    throw new Error("Terrain blend shader is missing Three.js chunk: " + chunkName);
  }
  return source.replace(include, include + "\n" + injectedSource);
}

function createTerrainBlendMaterial(primaryMaterial, secondaryMaterial) {
  if (typeof primaryMaterial?.clone !== "function" || !secondaryMaterial) {
    throw new Error("Terrain blend materials require cloneable primary and loaded secondary materials.");
  }
  const material = primaryMaterial.clone();
  const primaryMap = primaryMaterial.map ?? null;
  const secondaryMap = secondaryMaterial.map ?? null;
  const primaryRoughnessMap = primaryMaterial.roughnessMap ?? null;
  const secondaryRoughnessMap = secondaryMaterial.roughnessMap ?? null;
  const primaryColor = primaryMaterial.color;
  const secondaryColor = secondaryMaterial.color ?? primaryMaterial.color;
  const primaryRepeat = primaryMap?.repeat ?? primaryRoughnessMap?.repeat ?? { x: 1, y: 1 };
  const secondaryRepeat = secondaryMap?.repeat ?? secondaryRoughnessMap?.repeat ?? { x: 1, y: 1 };
  const primaryOffset = primaryMap?.offset ?? primaryRoughnessMap?.offset ?? { x: 0, y: 0 };
  const secondaryOffset = secondaryMap?.offset ?? secondaryRoughnessMap?.offset ?? { x: 0, y: 0 };
  const primaryNormalMap = primaryMaterial.normalMap ?? null;
  const secondaryNormalMap = secondaryMaterial.normalMap ?? null;
  const primaryAoMap = primaryMaterial.aoMap ?? null;
  const secondaryAoMap = secondaryMaterial.aoMap ?? null;
  const primaryNormalScale = primaryMaterial.normalScale ?? { x: 1, y: 1 };
  const secondaryNormalScale = secondaryMaterial.normalScale ?? { x: 1, y: 1 };
  const primaryAoIntensity = primaryMaterial.aoMapIntensity ?? 1;
  const secondaryAoIntensity = secondaryMaterial.aoMapIntensity ?? 1;
  material.normalMap = null;
  material.aoMap = null;

  // All blended PBR channels use world-space triplanar projection. Regular
  // terrain UVs are X/Z map coordinates; on steep slopes they stretch and
  // create long, false-looking bands. Projection weights follow the geometric
  // normal, and normal-map samples are reoriented into the terrain's local axes.
  if (!primaryMap && (secondaryMap || secondaryRoughnessMap)) {
    material.map = secondaryMap ?? secondaryRoughnessMap;
  }
  material.onBeforeCompile = shader => {
    shader.uniforms.terrainPrimaryColor = { value: primaryColor };
    shader.uniforms.terrainBlendColor = { value: secondaryColor };
    shader.uniforms.terrainPrimaryHasMap = { value: Boolean(primaryMap) };
    shader.uniforms.terrainBlendHasMap = { value: Boolean(secondaryMap) };
    shader.uniforms.terrainPrimaryHasRoughnessMap = { value: Boolean(primaryRoughnessMap) };
    shader.uniforms.terrainBlendHasRoughnessMap = { value: Boolean(secondaryRoughnessMap) };
    shader.uniforms.terrainPrimaryMap = { value: primaryMap };
    shader.uniforms.terrainBlendMap = { value: secondaryMap };
    shader.uniforms.terrainPrimaryRoughnessMap = { value: primaryRoughnessMap };
    shader.uniforms.terrainBlendRoughnessMap = { value: secondaryRoughnessMap };
    shader.uniforms.terrainPrimaryRepeat = { value: primaryRepeat };
    shader.uniforms.terrainBlendRepeat = { value: secondaryRepeat };
    shader.uniforms.terrainPrimaryOffset = { value: primaryOffset };
    shader.uniforms.terrainBlendOffset = { value: secondaryOffset };
    shader.uniforms.terrainPrimaryRoughness = { value: primaryMaterial.roughness ?? 1 };
    shader.uniforms.terrainSecondaryRoughness = { value: secondaryMaterial.roughness ?? 1 };
    shader.uniforms.terrainPrimaryNormalMap = { value: primaryNormalMap };
    shader.uniforms.terrainBlendNormalMap = { value: secondaryNormalMap };
    shader.uniforms.terrainPrimaryHasNormalMap = { value: Boolean(primaryNormalMap) };
    shader.uniforms.terrainBlendHasNormalMap = { value: Boolean(secondaryNormalMap) };
    shader.uniforms.terrainPrimaryNormalScale = { value: primaryNormalScale };
    shader.uniforms.terrainBlendNormalScale = { value: secondaryNormalScale };
    shader.uniforms.terrainPrimaryAoMap = { value: primaryAoMap };
    shader.uniforms.terrainBlendAoMap = { value: secondaryAoMap };
    shader.uniforms.terrainPrimaryHasAoMap = { value: Boolean(primaryAoMap) };
    shader.uniforms.terrainBlendHasAoMap = { value: Boolean(secondaryAoMap) };
    shader.uniforms.terrainPrimaryAoIntensity = { value: primaryAoIntensity };
    shader.uniforms.terrainBlendAoIntensity = { value: secondaryAoIntensity };

    shader.vertexShader = replaceShaderChunk(
      replaceShaderChunk(
        shader.vertexShader,
        "common",
        "attribute float blendWeight;\nattribute float wetness;\nattribute vec3 color;\nvarying vec3 vTerrainVertexColor;\nvarying float vTerrainBlendWeight;\nvarying float vTerrainWetness;\nvarying vec3 vTerrainBlendPosition;\nvarying vec3 vTerrainBlendNormal;"
      ),
      "begin_vertex",
      "vTerrainVertexColor = color;\nvTerrainBlendWeight = blendWeight;\nvTerrainWetness = wetness;\nvTerrainBlendPosition = position;\nvTerrainBlendNormal = normalize(objectNormal);"
    );

    const declarations = [
      "uniform mat3 normalMatrix;",
      "uniform sampler2D terrainPrimaryMap;",
      "uniform sampler2D terrainBlendMap;",
      "uniform sampler2D terrainPrimaryRoughnessMap;",
      "uniform sampler2D terrainBlendRoughnessMap;",
      "uniform vec2 terrainPrimaryRepeat;",
      "uniform vec2 terrainBlendRepeat;",
      "uniform vec2 terrainPrimaryOffset;",
      "uniform vec2 terrainBlendOffset;",
      "uniform vec3 terrainPrimaryColor;",
      "uniform vec3 terrainBlendColor;",
      "uniform float terrainPrimaryRoughness;",
      "uniform float terrainSecondaryRoughness;",
      "uniform sampler2D terrainPrimaryNormalMap;",
      "uniform sampler2D terrainBlendNormalMap;",
      "uniform vec2 terrainPrimaryNormalScale;",
      "uniform vec2 terrainBlendNormalScale;",
      "uniform sampler2D terrainPrimaryAoMap;",
      "uniform sampler2D terrainBlendAoMap;",
      "uniform float terrainPrimaryAoIntensity;",
      "uniform float terrainBlendAoIntensity;",
      "uniform bool terrainPrimaryHasNormalMap;",
      "uniform bool terrainBlendHasNormalMap;",
      "uniform bool terrainPrimaryHasAoMap;",
      "uniform bool terrainBlendHasAoMap;",
      "uniform bool terrainPrimaryHasMap;",
      "uniform bool terrainBlendHasMap;",
      "uniform bool terrainPrimaryHasRoughnessMap;",
      "uniform bool terrainBlendHasRoughnessMap;",
      "varying vec3 vTerrainVertexColor;",
      "varying float vTerrainBlendWeight;",
      "varying float vTerrainWetness;",
      "varying vec3 vTerrainBlendPosition;",
      "varying vec3 vTerrainBlendNormal;",
      "vec4 eclipseTriSample(sampler2D tex, vec3 p, vec3 n, vec2 repeatValue, vec2 offsetValue) {",
      "  vec3 weights = pow(abs(normalize(n)), vec3(4.0));",
      "  weights /= max(weights.x + weights.y + weights.z, 0.0001);",
      "  vec2 uvX = p.zy * repeatValue + offsetValue;",
      "  vec2 uvY = p.xz * repeatValue + offsetValue;",
      "  vec2 uvZ = p.xy * repeatValue + offsetValue;",
      "  return texture2D(tex, uvX) * weights.x + texture2D(tex, uvY) * weights.y + texture2D(tex, uvZ) * weights.z;",
      "}",
      "vec3 eclipseTriNormalSample(sampler2D tex, vec3 p, vec3 n, vec2 repeatValue, vec2 offsetValue, vec2 scaleValue) {",
      "  vec3 weights = pow(abs(normalize(n)), vec3(4.0));",
      "  weights /= max(weights.x + weights.y + weights.z, 0.0001);",
      "  vec3 mapX = texture2D(tex, p.zy * repeatValue + offsetValue).xyz * 2.0 - 1.0;",
      "  vec3 mapY = texture2D(tex, p.xz * repeatValue + offsetValue).xyz * 2.0 - 1.0;",
      "  vec3 mapZ = texture2D(tex, p.xy * repeatValue + offsetValue).xyz * 2.0 - 1.0;",
      "  mapX.xy *= scaleValue;",
      "  mapY.xy *= scaleValue;",
      "  mapZ.xy *= scaleValue;",
      "  vec3 worldX = vec3(mapX.z * sign(n.x), mapX.y, mapX.x);",
      "  vec3 worldY = vec3(mapY.x, mapY.z * sign(n.y), mapY.y);",
      "  vec3 worldZ = vec3(mapZ.x, mapZ.y, mapZ.z * sign(n.z));",
      "  return normalize(worldX * weights.x + worldY * weights.y + worldZ * weights.z);",
      "}",
      "float eclipseHash(vec2 p) {",
      "  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);",
      "}",
      "float eclipseValueNoise(vec2 p) {",
      "  vec2 cell = floor(p);",
      "  vec2 local = fract(p);",
      "  local = local * local * (3.0 - 2.0 * local);",
      "  float a = eclipseHash(cell);",
      "  float b = eclipseHash(cell + vec2(1.0, 0.0));",
      "  float c = eclipseHash(cell + vec2(0.0, 1.0));",
      "  float d = eclipseHash(cell + vec2(1.0, 1.0));",
      "  return mix(mix(a, b, local.x), mix(c, d, local.x), local.y);",
      "}",
      "float eclipseGroundHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }",
      "float eclipseGroundNoise(vec2 p) { vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float a=eclipseGroundHash(i); float b=eclipseGroundHash(i+vec2(1.0,0.0)); float c=eclipseGroundHash(i+vec2(0.0,1.0)); float d=eclipseGroundHash(i+vec2(1.0,1.0)); return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }",
      "float eclipseGroundFbm(vec2 p) { float v=0.0; float a=0.5; for(int i=0;i<4;i++){ v += (eclipseGroundNoise(p)-0.5)*2.0*a; p=p*2.03+vec2(13.1,7.7); a*=0.5; } return v; }",
      "vec3 eclipseRamp4(float t, vec3 a, vec3 b, vec3 c, vec3 d) { float x=clamp(t,0.0,1.0); if(x<0.34) return mix(a,b,smoothstep(0.0,0.34,x)); if(x<0.70) return mix(b,c,smoothstep(0.34,0.70,x)); return mix(c,d,smoothstep(0.70,1.0,x)); }",
      "vec3 eclipseProceduralGround(vec3 p, vec3 n, vec3 base) { float steep=1.0-smoothstep(0.38,0.78,abs(normalize(n).y)); float high=smoothstep(520.0,650.0,p.y); float broad=clamp(0.5+eclipseGroundFbm(p.xz*0.012)*0.34,0.0,1.0); float fine=eclipseGroundFbm(p.xz*0.075); float striation=eclipseGroundNoise(vec2(p.x*0.025+p.y*0.08,p.z*0.025-p.y*0.04)); vec3 earth=eclipseRamp4(broad,vec3(0.105,0.19,0.105),vec3(0.18,0.29,0.14),vec3(0.34,0.39,0.19),vec3(0.48,0.39,0.19)); earth*=0.96+fine*0.055; vec3 rock=eclipseRamp4(striation,vec3(0.25,0.30,0.34),vec3(0.34,0.38,0.40),vec3(0.48,0.43,0.35),vec3(0.61,0.59,0.53)); rock*=0.97+fine*0.035; vec3 snow=mix(vec3(0.82,0.87,0.91),vec3(0.98,0.99,1.0),eclipseGroundNoise(p.xz*0.035)); vec3 procedural=mix(earth,rock,steep); procedural=mix(procedural,snow,high*(1.0-steep*0.45)); float influence=0.42; return mix(base,procedural,influence); }",
      "float eclipseNaturalBlendWeight(float weight, vec3 positionValue) {",
      "  float edgeMask = smoothstep(0.04, 0.32, weight) * (1.0 - smoothstep(0.68, 0.96, weight));",
      "  float broadNoise = eclipseValueNoise(positionValue.xz * 0.018) * 0.72 + eclipseValueNoise(positionValue.xz * 0.052) * 0.28;",
      "  return clamp(weight + (broadNoise - 0.5) * 0.24 * edgeMask, 0.0, 1.0);",
      "}"
    ].join("\n");
    shader.fragmentShader = replaceShaderChunk(shader.fragmentShader, "common", declarations);
    shader.fragmentShader = replaceShaderChunk(
      shader.fragmentShader,
      "map_fragment",
      "vec3 eclipsePrimaryRgb = terrainPrimaryHasMap ? eclipseTriSample(terrainPrimaryMap, vTerrainBlendPosition, vTerrainBlendNormal, terrainPrimaryRepeat, terrainPrimaryOffset).rgb : vec3(1.0);\n" +
      "vec3 eclipseSecondaryRgb = terrainBlendHasMap ? eclipseTriSample(terrainBlendMap, vTerrainBlendPosition, vTerrainBlendNormal, terrainBlendRepeat, terrainBlendOffset).rgb : vec3(1.0);\n" +
      "float eclipseBlendWeight = eclipseNaturalBlendWeight(vTerrainBlendWeight, vTerrainBlendPosition);\n" +
      "vec3 eclipseBaseGround = mix(eclipsePrimaryRgb, eclipseSecondaryRgb, eclipseBlendWeight) * vTerrainVertexColor;\n" +
      "diffuseColor.rgb = eclipseProceduralGround(vTerrainBlendPosition, vTerrainBlendNormal, eclipseBaseGround);\n" +
      "diffuseColor.rgb *= 1.0 - clamp(vTerrainWetness,0.0,1.0)*0.22;\n" +
      "vec3 eclipseCurvatureNormal = normalize(vTerrainBlendNormal);\n" +
      "vec3 eclipsePositionDx = dFdx(vTerrainBlendPosition); vec3 eclipsePositionDy = dFdy(vTerrainBlendPosition);\n" +
      "vec3 eclipseNormalDx = dFdx(eclipseCurvatureNormal); vec3 eclipseNormalDy = dFdy(eclipseCurvatureNormal);\n" +
      "float eclipseSignedCurvature = dot(eclipseNormalDx,eclipsePositionDx) + dot(eclipseNormalDy,eclipsePositionDy);\n" +
      "float eclipseCurvatureStrength = clamp((length(eclipseNormalDx)+length(eclipseNormalDy))*0.55,0.0,1.0);\n" +
      "float eclipseRidgeHighlight = smoothstep(0.00025,0.0035,eclipseSignedCurvature)*eclipseCurvatureStrength;\n" +
      "float eclipseCavityShade = smoothstep(0.00025,0.0035,-eclipseSignedCurvature)*eclipseCurvatureStrength;\n" +
      "diffuseColor.rgb = diffuseColor.rgb*(1.0-eclipseCavityShade*0.12) + vec3(0.045,0.041,0.034)*eclipseRidgeHighlight;\n" +
      "float eclipseSnowMask = smoothstep(590.0,650.0,vTerrainBlendPosition.y)*(1.0-smoothstep(0.58,0.88,1.0-abs(eclipseCurvatureNormal.y))*0.45);\n" +
      "vec3 eclipseSunDirection = normalize(vec3(-24.0,38.0,16.0)); vec3 eclipseViewDirection = normalize(cameraPosition-vTerrainBlendPosition);\n" +
      "vec3 eclipseHalfVector = normalize(eclipseSunDirection+eclipseViewDirection);\n" +
      "float eclipseSnowSpecular = pow(max(dot(eclipseCurvatureNormal,eclipseHalfVector),0.0),96.0);\n" +
      "float eclipseSnowGrain = smoothstep(0.78,0.97,eclipseGroundNoise(vTerrainBlendPosition.xz*1.8));\n" +
      "float eclipseSnowGlint = eclipseSnowMask*eclipseSnowSpecular*eclipseSnowGrain*smoothstep(0.12,0.48,dot(eclipseCurvatureNormal,eclipseSunDirection));\n" +
      "diffuseColor.rgb += vec3(0.13,0.16,0.19)*eclipseSnowGlint;"
    );
    shader.fragmentShader = replaceShaderChunk(
      shader.fragmentShader,
      "roughnessmap_fragment",
      "float eclipsePrimaryRoughness = terrainPrimaryRoughness;\n" +
      "if (terrainPrimaryHasRoughnessMap) eclipsePrimaryRoughness *= eclipseTriSample(terrainPrimaryRoughnessMap, vTerrainBlendPosition, vTerrainBlendNormal, terrainPrimaryRepeat, terrainPrimaryOffset).g;\n" +
      "float eclipseSecondaryRoughness = terrainSecondaryRoughness;\n" +
      "if (terrainBlendHasRoughnessMap) eclipseSecondaryRoughness *= eclipseTriSample(terrainBlendRoughnessMap, vTerrainBlendPosition, vTerrainBlendNormal, terrainBlendRepeat, terrainBlendOffset).g;\n" +
      "roughnessFactor = mix(eclipsePrimaryRoughness, eclipseSecondaryRoughness, eclipseNaturalBlendWeight(vTerrainBlendWeight, vTerrainBlendPosition));\n" +
      "roughnessFactor = mix(roughnessFactor, max(0.22,roughnessFactor*0.42), clamp(vTerrainWetness,0.0,1.0)*0.88);\n" +
      "float eclipseSnowRoughnessMask = smoothstep(590.0,650.0,vTerrainBlendPosition.y);\n" +
      "roughnessFactor = mix(roughnessFactor, min(roughnessFactor,0.34), eclipseSnowRoughnessMask*0.42);"
    );
    // Triplanar normal samples are evaluated in the terrain object's local
    // basis. Transform the blended result once into view space, matching the
    // coordinate system used by Three.js' lighting chunks. When neither
    // material has a normal map, preserve Three.js' geometric normal.
    shader.fragmentShader = replaceShaderChunk(
      shader.fragmentShader,
      "normal_fragment_maps",
      "vec3 eclipseGeometricNormal = normalize(vTerrainBlendNormal);\n" +
      "  vec3 eclipseObjectNormal = eclipseGeometricNormal;\n" +
      "  if (terrainPrimaryHasNormalMap || terrainBlendHasNormalMap) {\n" +
      "    vec3 eclipsePrimaryNormal = terrainPrimaryHasNormalMap ? eclipseTriNormalSample(terrainPrimaryNormalMap, vTerrainBlendPosition, vTerrainBlendNormal, terrainPrimaryRepeat, terrainPrimaryOffset, terrainPrimaryNormalScale) : eclipseGeometricNormal;\n" +
      "    vec3 eclipseSecondaryNormal = terrainBlendHasNormalMap ? eclipseTriNormalSample(terrainBlendNormalMap, vTerrainBlendPosition, vTerrainBlendNormal, terrainBlendRepeat, terrainBlendOffset, terrainBlendNormalScale) : eclipseGeometricNormal;\n" +
      "    eclipseObjectNormal = normalize(mix(eclipsePrimaryNormal, eclipseSecondaryNormal, eclipseNaturalBlendWeight(vTerrainBlendWeight, vTerrainBlendPosition)));\n" +
      "  }\n" +
      "  vec2 eclipseReliefUv = vTerrainBlendPosition.xz * 0.11;\n" +
      "  float eclipseReliefCenter = eclipseGroundFbm(eclipseReliefUv);\n" +
      "  float eclipseReliefX = eclipseGroundFbm(eclipseReliefUv + vec2(0.035, 0.0));\n" +
      "  float eclipseReliefZ = eclipseGroundFbm(eclipseReliefUv + vec2(0.0, 0.035));\n" +
      "  float eclipseReliefWeight = mix(0.28, 1.0, 1.0 - smoothstep(0.35, 0.82, abs(eclipseGeometricNormal.y)));\n" +
      "  eclipseObjectNormal = normalize(eclipseObjectNormal + vec3((eclipseReliefCenter - eclipseReliefX) * 0.16 * eclipseReliefWeight, 0.0, (eclipseReliefCenter - eclipseReliefZ) * 0.16 * eclipseReliefWeight));\n" +
      "  normal = normalize(normalMatrix * eclipseObjectNormal);\n"
    );
    shader.fragmentShader = replaceShaderChunk(
      shader.fragmentShader,
      "aomap_fragment",
      "float eclipsePrimaryAo = 1.0;\n" +
      "if (terrainPrimaryHasAoMap) eclipsePrimaryAo = mix(1.0, eclipseTriSample(terrainPrimaryAoMap, vTerrainBlendPosition, vTerrainBlendNormal, terrainPrimaryRepeat, terrainPrimaryOffset).r, terrainPrimaryAoIntensity);\n" +
      "float eclipseSecondaryAo = 1.0;\n" +
      "if (terrainBlendHasAoMap) eclipseSecondaryAo = mix(1.0, eclipseTriSample(terrainBlendAoMap, vTerrainBlendPosition, vTerrainBlendNormal, terrainBlendRepeat, terrainBlendOffset).r, terrainBlendAoIntensity);\n" +
      "float eclipseBlendedAo = mix(eclipsePrimaryAo, eclipseSecondaryAo, eclipseNaturalBlendWeight(vTerrainBlendWeight, vTerrainBlendPosition));\n" +
      "reflectedLight.indirectDiffuse *= eclipseBlendedAo;\n" +
      "reflectedLight.indirectSpecular *= eclipseBlendedAo;"
    );
  };
  material.customProgramCacheKey = () =>
    "eclipse-terrain-triplanar-pbr-curvature-ramps-wet-snow-v5:" +
    (primaryMap ? "primary-albedo" : "primary-palette") + ":" +
    (secondaryMap ? "secondary-albedo" : "secondary-palette") + ":" +
    (primaryRoughnessMap ? "primary-roughness" : "no-primary-roughness") + ":" +
    (secondaryRoughnessMap ? "secondary-roughness" : "no-secondary-roughness") + ":" +
    (primaryNormalMap ? "primary-normal" : "no-primary-normal") + ":" +
    (secondaryNormalMap ? "secondary-normal" : "no-secondary-normal") + ":" +
    (primaryAoMap ? "primary-ao" : "no-primary-ao") + ":" +
    (secondaryAoMap ? "secondary-ao" : "no-secondary-ao");
  material.userData = { ...(material.userData ?? {}), eclipseTerrainBlend: true, eclipseTerrainTriplanar: true };
  material.needsUpdate = true;
  return material;
}

/**
 * Converts renderer-independent chunk data into a welded Three.js geometry.
 * Coincident vertices with matching UVs are shared so normals can be averaged
 * across triangle boundaries instead of producing a faceted surface.
 * Material IDs are exposed in a stable array; callers provide loaded
 * materials separately. This adapter never adds geometry to the live scene.
 */
export function createWorldTerrainChunkBufferGeometry(meshData) {
  if (!meshData ||
      !Array.isArray(meshData.positions) ||
      !Array.isArray(meshData.uvs) ||
      !Array.isArray(meshData.indices) ||
      !Array.isArray(meshData.triangleMaterialIds) ||
      meshData.positions.length % 3 !== 0 ||
      (meshData.normals !== undefined &&
        (!Array.isArray(meshData.normals) ||
          meshData.normals.length !== meshData.positions.length)) ||
      (meshData.colors !== undefined &&
        (!Array.isArray(meshData.colors) ||
          meshData.colors.length !== meshData.positions.length)) ||
      (meshData.wetnesses !== undefined &&
        (!Array.isArray(meshData.wetnesses) ||
          meshData.wetnesses.length !== meshData.positions.length / 3)) ||
      meshData.uvs.length !== meshData.positions.length / 3 * 2 ||
      meshData.indices.length % 3 !== 0 ||
      meshData.triangleMaterialIds.length !== meshData.indices.length / 3 ||
      (meshData.triangleBlendMaterialIds !== undefined &&
        (!Array.isArray(meshData.triangleBlendMaterialIds) ||
          meshData.triangleBlendMaterialIds.length !== meshData.indices.length / 3)) ||
      (meshData.triangleBlendWeights !== undefined &&
        (!Array.isArray(meshData.triangleBlendWeights) ||
          meshData.triangleBlendWeights.length !== meshData.indices.length / 3)) ||
      (meshData.vertexBlendWeights !== undefined &&
        (!Array.isArray(meshData.vertexBlendWeights) ||
          meshData.vertexBlendWeights.length !== meshData.positions.length / 3))) {
    throw new Error("Three.js terrain geometry requires valid chunk mesh data.");
  }

  const sourceVertexCount = meshData.positions.length / 3;
  if (meshData.positions.some(value => !Number.isFinite(value)) ||
      (meshData.normals && meshData.normals.some(value => !Number.isFinite(value))) ||
      (meshData.colors && meshData.colors.some(value => !Number.isFinite(value) || value < 0 || value > 1)) ||
      (meshData.wetnesses && meshData.wetnesses.some(value => !Number.isFinite(value) || value < 0 || value > 1)) ||
      meshData.uvs.some(value => !Number.isFinite(value))) {
    throw new Error("Terrain geometry positions and UVs must be finite.");
  }
  if (meshData.indices.some(index =>
    !Number.isInteger(index) || index < 0 || index >= sourceVertexCount
  )) {
    throw new Error("Terrain geometry indices must reference existing vertices.");
  }
  if (meshData.triangleMaterialIds.some(id =>
    typeof id !== "string" || id.length === 0
  )) {
    throw new Error("Terrain triangle material IDs must be non-empty strings.");
  }

  const weldedPositions = [];
  const weldedNormals = [];
  const weldedColors = [];
  const weldedUvs = [];
  const weldedIndices = [];
  const weldedBlendWeights = [];
  const weldedWetnesses = [];
  const triangleBlendMaterialIds = meshData.triangleBlendMaterialIds ??
    meshData.triangleMaterialIds.map(() => null);
  const triangleBlendWeights = meshData.triangleBlendWeights ??
    meshData.triangleMaterialIds.map(() => 0);
  if (triangleBlendMaterialIds.some(id => id !== null &&
      (typeof id !== "string" || id.length === 0)) ||
      triangleBlendWeights.some(weight =>
        !Number.isFinite(weight) || weight < 0 || weight > 1)) {
    throw new Error("Terrain blend IDs and weights must be valid.");
  }
  if (triangleBlendMaterialIds.some((id, index) =>
    id === null && triangleBlendWeights[index] !== 0)) {
    throw new Error("Terrain blend weights require a secondary material ID.");
  }
  const vertexBlendWeights = meshData.vertexBlendWeights ?? null;
  if (vertexBlendWeights && vertexBlendWeights.some(weight =>
    !Number.isFinite(weight) || weight < 0 || weight > 1
  )) {
    throw new Error("Terrain vertex blend weights must be between zero and one.");
  }
  const blendMaterialIds = [...new Set(triangleBlendMaterialIds.filter(Boolean))].sort();
  const blendMaterialIndexById = new Map(
    blendMaterialIds.map((materialId, index) => [materialId, index])
  );
  const vertexByKey = new Map();

  for (let indexOffset = 0; indexOffset < meshData.indices.length; indexOffset++) {
    const sourceIndex = meshData.indices[indexOffset];
    const triangleIndex = Math.floor(indexOffset / 3);
    const blendMaterialId = triangleBlendMaterialIds[triangleIndex];
    const blendMaterialIndex = blendMaterialId === null
      ? -1
      : blendMaterialIndexById.get(blendMaterialId);
    const blendWeight = vertexBlendWeights?.[sourceIndex] ?? triangleBlendWeights[triangleIndex];
    const p = sourceIndex * 3;
    const t = sourceIndex * 2;
    const x = meshData.positions[p];
    const y = meshData.positions[p + 1];
    const z = meshData.positions[p + 2];
    const u = meshData.uvs[t];
    const v = meshData.uvs[t + 1];
    const nx = meshData.normals?.[p] ?? 0;
    const ny = meshData.normals?.[p + 1] ?? 0;
    const nz = meshData.normals?.[p + 2] ?? 0;
    const red = meshData.colors?.[p] ?? 1;
    const green = meshData.colors?.[p + 1] ?? 1;
    const blue = meshData.colors?.[p + 2] ?? 1;
    const wetness = meshData.wetnesses?.[sourceIndex] ?? 0;
    // Blend and normal attributes participate in welding so incompatible
    // transitions never average together at shared vertices.
    const key = [x, y, z, u, v, nx, ny, nz, red, green, blue, blendMaterialIndex, blendWeight, wetness].join("|");

    let targetIndex = vertexByKey.get(key);
    if (targetIndex === undefined) {
      targetIndex = weldedPositions.length / 3;
      vertexByKey.set(key, targetIndex);
      weldedPositions.push(x, y, z);
      if (meshData.normals) weldedNormals.push(nx, ny, nz);
      weldedColors.push(red, green, blue);
      weldedUvs.push(u, v);
      weldedBlendWeights.push(blendWeight);
      weldedWetnesses.push(wetness);
    }
    weldedIndices.push(targetIndex);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new Float32BufferAttribute(weldedPositions, 3)
  );
  if (meshData.normals) {
    geometry.setAttribute(
      "normal",
      new Float32BufferAttribute(weldedNormals, 3)
    );
  }
  geometry.setAttribute(
    "color",
    new Float32BufferAttribute(weldedColors, 3)
  );
  geometry.setAttribute(
    "uv",
    new Float32BufferAttribute(weldedUvs, 2)
  );
  // Three.js AO maps sample the second UV channel.
  geometry.setAttribute(
    "uv2",
    new Float32BufferAttribute(weldedUvs, 2)
  );
  geometry.setAttribute(
    "blendWeight",
    new Float32BufferAttribute(weldedBlendWeights, 1)
  );
  geometry.setAttribute(
    "wetness",
    new Float32BufferAttribute(weldedWetnesses, 1)
  );
  geometry.setIndex(new Uint32BufferAttribute(weldedIndices, 1));

  const materialIds = [...new Set(meshData.triangleMaterialIds)].sort();
  const materialPairs = [];
  const materialPairIndexByKey = new Map();
  const trianglePairKeys = meshData.triangleMaterialIds.map((materialId, index) => {
    const blendMaterialId = triangleBlendMaterialIds[index];
    const key = materialId + "\\u0000" + (blendMaterialId ?? "");
    if (!materialPairIndexByKey.has(key)) {
      materialPairIndexByKey.set(key, materialPairs.length);
      materialPairs.push(Object.freeze({ materialId, blendMaterialId }));
    }
    return key;
  });

  let runStart = 0;
  let runPairKey = trianglePairKeys[0];
  for (let triangleIndex = 1;
       triangleIndex <= trianglePairKeys.length;
       triangleIndex++) {
    const nextPairKey = trianglePairKeys[triangleIndex];
    if (triangleIndex === trianglePairKeys.length || nextPairKey !== runPairKey) {
      geometry.addGroup(
        runStart * 3,
        (triangleIndex - runStart) * 3,
        materialPairIndexByKey.get(runPairKey)
      );
      runStart = triangleIndex;
      runPairKey = nextPairKey;
    }
  }

  if (!meshData.normals) geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();

  return Object.freeze({
    geometry,
    materialIds: Object.freeze(materialIds),
    materialPairs: Object.freeze(materialPairs),
    blendMaterialIds: Object.freeze(blendMaterialIds)
  });
}

/**
 * Combines chunk geometry with matching loaded terrain materials.
 * The returned Mesh remains detached; world streaming owns scene insertion.
 */
export function createWorldTerrainChunkMesh(meshData, materialSet) {
  if (!materialSet ||
      !Array.isArray(materialSet.materials) ||
      !materialSet.materialIndexById) {
    throw new Error("A loaded terrain material set is required.");
  }

  const { geometry, materialPairs } =
    createWorldTerrainChunkBufferGeometry(meshData);
  const ownedBlendMaterials = [];
  const materials = [];
  try {
    for (const pair of materialPairs) {
      const primaryIndex = materialSet.materialIndexById[pair.materialId];
      const primary = Number.isInteger(primaryIndex)
        ? materialSet.materials[primaryIndex]
        : null;
      if (!primary) throw new Error("Missing loaded terrain material: " + pair.materialId);
      if (pair.blendMaterialId === null) {
        materials.push(primary);
        continue;
      }
      const secondaryIndex = materialSet.materialIndexById[pair.blendMaterialId];
      const secondary = Number.isInteger(secondaryIndex)
        ? materialSet.materials[secondaryIndex]
        : null;
      if (!secondary) throw new Error("Missing loaded terrain material: " + pair.blendMaterialId);
      const blended = createTerrainBlendMaterial(primary, secondary);
      ownedBlendMaterials.push(blended);
      materials.push(blended);
    }
  } catch (error) {
    geometry.dispose();
    for (const material of ownedBlendMaterials) material.dispose();
    throw error;
  }

  const mesh = new Mesh(geometry, materials);
  mesh.userData.terrainBlendMaterials = ownedBlendMaterials;
  return mesh;
}

/** Disposes chunk-owned blend variants without disposing shared base materials. */
export function disposeWorldTerrainChunkMesh(mesh) {
  if (!mesh) return;
  mesh.geometry?.dispose?.();
  for (const material of mesh.userData?.terrainBlendMaterials ?? []) {
    material.dispose?.();
  }
}
