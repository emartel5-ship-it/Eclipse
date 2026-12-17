/**
 * Poly Haven woodland tree candidates audited for ECLIPSE.
 *
 * These are source-quality candidates, not approved runtime assets.
 * Their source models are high-detail and must be optimized, inspected in-engine,
 * and profiled before they can enter broad forest placement.
 */
export const POLYHAVEN_FOREST_TREE_CANDIDATES = Object.freeze({
  fir_tree_01: Object.freeze({
    title: "Fir Tree 01",
    sourceUrl: "https://polyhaven.com/a/fir_tree_01",
    license: "CC0-1.0",
    polycount: 7853731,
    lods: true,
    geometryNodes: true,
    sourceDownloadBytes: null,
    ecologicalFit: "temperate-conifer",
    runtimeStatus: "not-ready",
    reviewNote: "Strong temperate forest fit and LODs, but the source mesh is extremely dense. Inspect and generate game-ready LODs before use."
  }),
  pine_tree_01: Object.freeze({
    title: "Pine Tree 01",
    sourceUrl: "https://polyhaven.com/a/pine_tree_01",
    license: "CC0-1.0",
    polycount: 17000000,
    lods: true,
    geometryNodes: true,
    sourceDownloadBytes: 1310000000,
    ecologicalFit: "temperate-conifer",
    runtimeStatus: "not-ready",
    reviewNote: "Excellent reference quality, but the published download is about 1.31 GB and the source mesh is too heavy for direct browser-game use."
  }),
  fir_sapling: Object.freeze({
    title: "Fir Sapling",
    sourceUrl: "https://polyhaven.com/a/fir_sapling",
    license: "CC0-1.0",
    polycount: 433000,
    lods: null,
    geometryNodes: false,
    sourceDownloadBytes: 252380000,
    ecologicalFit: "temperate-conifer-understory",
    runtimeStatus: "not-ready",
    reviewNote: "Three small fir variations; promising species diversity, but requires mesh reduction, alpha-texture review and runtime profiling."
  }),
  pine_sapling_small: Object.freeze({
    title: "Pine Sapling Small",
    sourceUrl: "https://polyhaven.com/a/pine_sapling_small",
    license: "CC0-1.0",
    polycount: 398100,
    lods: false,
    geometryNodes: false,
    sourceDownloadBytes: 290060000,
    ecologicalFit: "temperate-conifer-understory",
    runtimeStatus: "not-ready",
    reviewNote: "Good natural silhouette and species fit, but the full source download is about 290 MB and needs optimization."
  }),
  pine_sapling_medium: Object.freeze({
    title: "Pine Sapling Medium",
    sourceUrl: "https://polyhaven.com/a/pine_sapling_medium",
    license: "CC0-1.0",
    polycount: 10000000,
    lods: true,
    geometryNodes: true,
    sourceDownloadBytes: 503580000,
    ecologicalFit: "temperate-conifer-understory",
    runtimeStatus: "not-ready",
    reviewNote: "High-detail sapling with LOD support, but too heavy to import directly; evaluate its lower LODs first."
  }),
  fir_sapling_medium: Object.freeze({
    title: "Fir Sapling Medium",
    sourceUrl: "https://polyhaven.com/a/fir_sapling_medium",
    license: "CC0-1.0",
    polycount: 2000000,
    lods: true,
    geometryNodes: true,
    sourceDownloadBytes: 322850000,
    ecologicalFit: "temperate-conifer-understory",
    runtimeStatus: "not-ready",
    reviewNote: "Temperate fir silhouette and LOD support, but needs a lightweight export and visual/runtime validation."
  })
});

export function getPolyHavenForestCandidates({ maxTriangles = Infinity } = {}) {
  return Object.entries(POLYHAVEN_FOREST_TREE_CANDIDATES)
    .filter(([, asset]) => asset.polycount <= maxTriangles)
    .map(([id, asset]) => Object.freeze({ id, ...asset }));
}
