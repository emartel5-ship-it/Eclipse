// Deterministic 2D simplex noise and alpine multifractal composition.
// Coordinates are world metres; no random state or runtime allocation is used.
const GRADIENTS = Object.freeze([
  [1,1],[-1,1],[1,-1],[-1,-1],[1,0],[-1,0],[1,0],[-1,0],[0,1],[0,-1],[0,1],[0,-1]
]);
const PERMUTATION = Object.freeze([
  151,160,137,91,90,15,131,13,201,95,96,53,194,233,7,225,140,36,103,30,69,142,8,99,37,240,21,10,23,
  190,6,148,247,120,234,75,0,26,197,62,94,252,219,203,117,35,11,32,57,177,33,88,237,149,56,87,174,20,
  125,136,171,168,68,175,74,165,71,134,139,48,27,166,77,146,158,231,83,111,229,122,60,211,133,230,220,
  105,92,41,55,46,245,40,244,102,143,54,65,25,63,161,1,216,80,73,209,76,132,187,208,89,18,169,200,196,
  135,130,116,188,159,86,164,100,109,198,173,186,3,64,52,217,226,250,124,123,5,202,38,147,118,126,255,
  82,85,212,207,206,59,227,47,16,58,17,182,189,28,42,223,183,170,213,119,248,152,2,44,154,163,70,221,
  153,101,155,167,43,172,9,129,22,39,253,19,98,108,110,79,113,224,232,178,185,112,104,218,246,97,228,
  251,34,242,193,238,210,144,12,191,179,162,241,81,51,145,235,249,14,239,107,49,192,214,31,181,199,106,
  157,184,84,204,176,115,121,50,45,127,4,150,254,138,236,205,93,222,114,67,29,24,72,243,141,128,195,78,
  66,215,61,156,180
]);
const F2 = 0.3660254037844386;
const G2 = 0.21132486540518713;
function simplex2(x, y) {
  const skew = (x + y) * F2;
  const i = Math.floor(x + skew), j = Math.floor(y + skew);
  const unskew = (i + j) * G2;
  const x0 = x - (i - unskew), y0 = y - (j - unskew);
  const i1 = x0 > y0 ? 1 : 0, j1 = x0 > y0 ? 0 : 1;
  const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2;
  const x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
  const ii = i & 255, jj = j & 255;
  const contribution = (px, py, gi) => {
    let t = 0.5 - px * px - py * py;
    if (t <= 0) return 0;
    const gradient = GRADIENTS[gi % 12];
    t *= t;
    return t * t * (gradient[0] * px + gradient[1] * py);
  };
  const gi0 = PERMUTATION[(ii + PERMUTATION[jj]) & 255];
  const gi1 = PERMUTATION[(ii + i1 + PERMUTATION[(jj + j1) & 255]) & 255];
  const gi2 = PERMUTATION[(ii + 1 + PERMUTATION[(jj + 1) & 255]) & 255];
  return Math.max(-1, Math.min(1, 70 * (
    contribution(x0, y0, gi0) + contribution(x1, y1, gi1) + contribution(x2, y2, gi2)
  )));
}
function fbm(x, y) {
  let sum = 0, amplitude = 0.5, frequency = 1, normalization = 0;
  for (let octave = 0; octave < 6; octave++) {
    sum += simplex2(x * frequency, y * frequency) * amplitude;
    normalization += amplitude;
    frequency *= 2.03;
    amplitude *= 0.5;
  }
  return sum / normalization;
}
function ridgedMultifractal(x, y) {
  let sum = 0, amplitude = 0.58, frequency = 1, weight = 1, normalization = 0;
  for (let octave = 0; octave < 6; octave++) {
    const ridge = 1 - Math.abs(simplex2(x * frequency, y * frequency));
    const signal = ridge * ridge * weight;
    weight = Math.max(0, Math.min(1, signal * 1.9));
    sum += signal * amplitude;
    normalization += amplitude;
    frequency *= 2.07;
    amplitude *= 0.52;
  }
  return Math.max(0, Math.min(1, sum / normalization));
}
export function sampleRidgedMountainSignal(worldX, worldZ) {
  if (!Number.isFinite(worldX) || !Number.isFinite(worldZ)) return 0;
  // Low-frequency domain warp makes the crest wander instead of forming a
  // perfectly straight procedural stripe. High-frequency fBm breaks scale.
  const warpX = fbm(worldX * 0.0017 + 13.2, worldZ * 0.0017 - 8.4) * 0.19;
  const warpZ = fbm(worldX * 0.0017 - 4.7, worldZ * 0.0017 + 19.1) * 0.19;
  const x = (worldX + warpX * 100) * 0.0062;
  const z = (worldZ + warpZ * 100) * 0.0062;
  const ridged = ridgedMultifractal(x, z);
  const detail = fbm(x * 1.7 + 7.1, z * 1.7 - 3.6);
  const normalized = Math.max(0, Math.min(1, (ridged * 0.82 + (detail + 1) * 0.09 - 0.28) / 0.62));
  return Math.pow(normalized, 2.5);
}


/** Small deterministic linear-colour variation for grass and exposed rock. */
export function sampleTerrainSurfaceGrit(worldX, worldZ, slope = 0) {
  if (![worldX, worldZ, slope].every(Number.isFinite)) return 1;
  const broad = simplex2(worldX * 0.083 + 41.7, worldZ * 0.083 - 17.3);
  const fine = simplex2(worldX * 0.19 - 8.2, worldZ * 0.19 + 29.4);
  const roughnessWeight = 0.65 + 0.35 * Math.max(0, Math.min(1, slope));
  return 1 + (broad * 0.012 + fine * 0.006) * roughnessWeight;
}
