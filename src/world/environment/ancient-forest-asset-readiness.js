import { ANCIENT_FOREST_ASSET_MANIFEST } from "./ancient-forest-asset-manifest.js";

/**
 * Summarizes staged model coverage without confusing catalog entries with
 * visually approved assets. The separate stylized collection is reported
 * independently and never counted as temperate-forest coverage.
 */
export function getAncientForestAssetReadiness() {
  const main = createSummary();
  const stylized = createSummary();

  for (const definition of Object.values(ANCIENT_FOREST_ASSET_MANIFEST)) {
    const isStylized = definition.path?.includes("/stylized-accent/") ||
      typeof definition.artStyle === "string";
    const summary = isStylized ? stylized : main;
    const role = definition.role ?? "unclassified";
    const roleSummary = summary.byRole[role] ?? createRoleSummary();

    if (definition.sourceOnly === true) {
      summary.sourceOnly++;
      roleSummary.sourceOnly++;
    } else if (definition.status === "imported") {
      summary.imported++;
      roleSummary.imported++;
      recordGeometry(summary.geometry, definition.triangles);
      recordGeometry(roleSummary.geometry, definition.triangles);
      if (definition.artDirectionReview === "approved") {
        summary.explicitlyApproved++;
        roleSummary.explicitlyApproved++;
      } else if (definition.artDirectionReview === "unreviewed") {
        summary.reviewRequired++;
        roleSummary.reviewRequired++;
      } else {
        summary.reviewUnspecified++;
        roleSummary.reviewUnspecified++;
      }
    } else if (definition.status === "pending") {
      summary.pending++;
      roleSummary.pending++;
    }
    summary.byRole[role] = roleSummary;
  }

  return Object.freeze({
    main: freezeSummary(main),
    stylized: freezeSummary(stylized)
  });
}

function createSummary() {
  return {
    imported: 0,
    sourceOnly: 0,
    explicitlyApproved: 0,
    reviewRequired: 0,
    reviewUnspecified: 0,
    pending: 0,
    byRole: {},
    geometry: createGeometrySummary()
  };
}

function createRoleSummary() {
  return {
    imported: 0,
    sourceOnly: 0,
    explicitlyApproved: 0,
    reviewRequired: 0,
    reviewUnspecified: 0,
    pending: 0,
    geometry: createGeometrySummary()
  };
}

function createGeometrySummary() {
  return {
    known: 0,
    under5000: 0,
    from5000To14999: 0,
    atLeast15000: 0,
    unknown: 0,
    minTriangles: null,
    maxTriangles: null
  };
}

function recordGeometry(summary, triangles) {
  if (!Number.isFinite(triangles) || triangles < 0) {
    summary.unknown++;
    return;
  }
  summary.known++;
  summary.minTriangles = summary.minTriangles === null ? triangles : Math.min(summary.minTriangles, triangles);
  summary.maxTriangles = summary.maxTriangles === null ? triangles : Math.max(summary.maxTriangles, triangles);
  if (triangles < 5000) summary.under5000++;
  else if (triangles < 15000) summary.from5000To14999++;
  else summary.atLeast15000++;
}

function freezeSummary(summary) {
  const byRole = Object.fromEntries(Object.entries(summary.byRole).map(([role, counts]) => [
    role,
    Object.freeze({ ...counts, geometry: Object.freeze({ ...counts.geometry }) })
  ]));
  return Object.freeze({
    ...summary,
    geometry: Object.freeze({ ...summary.geometry }),
    byRole: Object.freeze(byRole)
  });
}
