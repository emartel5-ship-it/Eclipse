import test from "node:test";
import assert from "node:assert/strict";
import { patchFlowingWaterShader } from "./flowing-water-shader.js";

function makeShader() {
  return {
    uniforms: {},
    vertexShader: [
      "#include <common>",
      "void main() {",
      "  #include <begin_vertex>",
      "  gl_Position = vec4(transformed, 1.0);",
      "}"
    ].join("\n"),
    fragmentShader: [
      "#include <common>",
      "void main() {",
      "  vec4 diffuseColor = vec4(1.0);",
      "  #include <color_fragment>",
      "  gl_FragColor = diffuseColor;",
      "}"
    ].join("\n")
  };
}

test("surface water passes an explicit UV varying instead of optional Three.js vUv", () => {
  const shader = patchFlowingWaterShader(makeShader(), {
    flowSpeed: 2.05,
    rippleAmplitude: 0.035
  });

  assert.deepEqual(shader.uniforms.uEclipseWaterTime, { value: 0 });
  assert.match(shader.vertexShader, /varying vec2 vEclipseWaterUv;/);
  assert.match(shader.vertexShader, /vEclipseWaterUv = uv;/);
  assert.match(shader.fragmentShader, /varying vec2 vEclipseWaterUv;/);
  assert.match(shader.fragmentShader, /sin\(vEclipseWaterUv\.x \* 2\.4/);
  assert.doesNotMatch(shader.fragmentShader, /\bvUv\b/);
});

test("vertical water keeps its stronger longitudinal flow with the explicit varying", () => {
  const shader = patchFlowingWaterShader(makeShader(), {
    flowSpeed: 1.35,
    rippleAmplitude: 0.08,
    verticalFlow: true
  });

  assert.match(shader.vertexShader, /transformed\.x \+=/);
  assert.match(shader.fragmentShader, /vEclipseWaterUv\.x \* 72\.0/);
  assert.doesNotMatch(shader.fragmentShader, /\bvUv\b/);
});

test("rapids turbulence adds layered surface motion and a restrained foam response", () => {
  const shader = patchFlowingWaterShader(makeShader(), {
    flowSpeed: 2.05,
    rippleAmplitude: 0.025,
    turbulence: 0.92
  });
  assert.deepEqual(shader.uniforms.uEclipseTurbulence, { value: 0.92 });
  assert.match(shader.vertexShader, /uEclipseTurbulence/);
  assert.match(shader.vertexShader, /2\.050/);
  assert.match(shader.fragmentShader, /eclipseFoam/);
  assert.match(shader.fragmentShader, /smoothstep/);
});

test("flow turbulence is constrained to a stable normalized range", () => {
  assert.throws(() => patchFlowingWaterShader(makeShader(), {
    flowSpeed: 1,
    rippleAmplitude: 0.1,
    turbulence: 1.1
  }), /numeric motion settings/);
});

test("flowing water rejects incomplete shader variants rather than silently compiling a broken patch", () => {
  const shader = makeShader();
  shader.fragmentShader = "void main() {}";
  assert.throws(
    () => patchFlowingWaterShader(shader, { flowSpeed: 1, rippleAmplitude: 0.1 }),
    /missing a required Three.js shader anchor/
  );
});
