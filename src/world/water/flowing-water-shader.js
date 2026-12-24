/**
 * Applies the animated water shader patch used by ECLIPSE surface rivers and
 * vertical falls. The explicit varying avoids relying on Three.js' optional
 * vUv varying, which is only emitted for shader variants that enable UV maps.
 */
export function patchFlowingWaterShader(shader, {
  flowSpeed,
  rippleAmplitude,
  verticalFlow = false
}) {
  if (!shader?.vertexShader || !shader?.fragmentShader ||
      !Number.isFinite(flowSpeed) || !Number.isFinite(rippleAmplitude)) {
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
  shader.vertexShader = shader.vertexShader.replace(
    vertexCommon,
    vertexCommon + "\\nuniform float uEclipseWaterTime;\\nvarying vec2 vEclipseWaterUv;"
  );
  const displacement = verticalFlow
    ? "transformed.x += sin(uv.y * 38.0 + uEclipseWaterTime * " + flowSpeed.toFixed(3) + " + uv.x * 7.0) * " + rippleAmplitude.toFixed(4) + ";"
    : "transformed.y += sin(uv.x * 1.7 - uEclipseWaterTime * " + flowSpeed.toFixed(3) + " + uv.y * 5.0) * " + rippleAmplitude.toFixed(4) + ";";
  shader.vertexShader = shader.vertexShader.replace(
    beginVertex,
    beginVertex + "\\n" + displacement + "\\nvEclipseWaterUv = uv;"
  );
  shader.fragmentShader = shader.fragmentShader.replace(
    fragmentCommon,
    fragmentCommon + "\\nuniform float uEclipseWaterTime;\\nvarying vec2 vEclipseWaterUv;"
  );
  const flowPattern = verticalFlow
    ? "sin(vEclipseWaterUv.x * 72.0 + sin(vEclipseWaterUv.y * 13.0) * 3.0 - uEclipseWaterTime * " + flowSpeed.toFixed(3) + ")"
    : "sin(vEclipseWaterUv.x * 2.4 - uEclipseWaterTime * " + flowSpeed.toFixed(3) + " + sin(vEclipseWaterUv.y * 8.0) * 0.7)";
  shader.fragmentShader = shader.fragmentShader.replace(
    colorFragment,
    colorFragment + "\\nfloat eclipseFlow = " + flowPattern + ";\\ndiffuseColor.rgb *= 0.94 + 0.06 * eclipseFlow;"
  );
  return shader;
}
