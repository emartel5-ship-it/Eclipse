/**
 * Animated water shader shared by ECLIPSE rivers and waterfalls.
 * Turbulence layers a second wave scale and a restrained foam response over
 * the scrolling flow, allowing rapids and quiet reaches to read differently.
 */
export function patchFlowingWaterShader(shader, {
  flowSpeed,
  rippleAmplitude,
  verticalFlow = false,
  turbulence = 0.5
}) {
  if (!shader?.vertexShader || !shader?.fragmentShader ||
      !Number.isFinite(flowSpeed) || !Number.isFinite(rippleAmplitude) ||
      !Number.isFinite(turbulence) || turbulence < 0 || turbulence > 1) {
    throw new Error("Flowing water shader requires valid shader sources and numeric motion settings.");
  }

  const vertexCommon = "#include <common>";
  const fragmentCommon = "#include <common>";
  const beginVertex = "#include <begin_vertex>";
  const colorFragment = "#include <color_fragment>";
  if (![vertexCommon, beginVertex].every(marker => shader.vertexShader.includes(marker)) ||
      ![fragmentCommon, colorFragment].every(marker => shader.fragmentShader.includes(marker))) {
    throw new Error("Flowing water shader is missing a required Three.js shader anchor.");
  }

  shader.uniforms.uEclipseWaterTime = { value: 0 };
  shader.uniforms.uEclipseTurbulence = { value: turbulence };
  shader.vertexShader = shader.vertexShader.replace(
    vertexCommon,
    vertexCommon + "\nuniform float uEclipseWaterTime;\nuniform float uEclipseTurbulence;\nvarying vec2 vEclipseWaterUv;"
  );
  const displacement = verticalFlow
    ? "transformed.x += sin(uv.y * 38.0 + uEclipseWaterTime * " + flowSpeed.toFixed(3) + " + uv.x * 7.0) * " + rippleAmplitude.toFixed(4) + ";"
    : "transformed.y += (sin(uv.x * 1.7 - uEclipseWaterTime * " + flowSpeed.toFixed(3) + " + uv.y * 5.0) * 0.68 + sin(uv.x * 4.3 - uEclipseWaterTime * " + (flowSpeed * 1.61).toFixed(3) + " - uv.y * 11.0) * 0.32) * " + rippleAmplitude.toFixed(4) + " * (0.55 + uEclipseTurbulence * 0.9);";
  shader.vertexShader = shader.vertexShader.replace(
    beginVertex,
    beginVertex + "\n" + displacement + "\nvEclipseWaterUv = uv;"
  );
  shader.fragmentShader = shader.fragmentShader.replace(
    fragmentCommon,
    fragmentCommon + "\nuniform float uEclipseWaterTime;\nuniform float uEclipseTurbulence;\nvarying vec2 vEclipseWaterUv;"
  );
  const flowPattern = verticalFlow
    ? "sin(vEclipseWaterUv.x * 72.0 + sin(vEclipseWaterUv.y * 13.0) * 3.0 - uEclipseWaterTime * " + flowSpeed.toFixed(3) + ")"
    : "(sin(vEclipseWaterUv.x * 2.4 - uEclipseWaterTime * " + flowSpeed.toFixed(3) + " + sin(vEclipseWaterUv.y * 8.0) * 0.7) * 0.65 + sin(vEclipseWaterUv.x * 6.8 - uEclipseWaterTime * " + (flowSpeed * 1.47).toFixed(3) + " + vEclipseWaterUv.y * 17.0) * 0.35)";
  shader.fragmentShader = shader.fragmentShader.replace(
    colorFragment,
    colorFragment + "\nfloat eclipseFlow = " + flowPattern + ";\ndiffuseColor.rgb *= 0.91 + 0.09 * eclipseFlow;\nfloat eclipseFoam = smoothstep(0.72, 0.96, eclipseFlow + uEclipseTurbulence * 0.42);\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.91, 0.92), eclipseFoam * uEclipseTurbulence * 0.32);"
  );
  return shader;
}
