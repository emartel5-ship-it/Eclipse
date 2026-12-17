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

    if (definition.status === "imported") {
      summary.imported++;
      roleSummary.imported++;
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
    explicitlyApproved: 0,
    reviewRequired: 0,
    reviewUnspecified: 0,
    pending: 0,
    byRole: {}
  };
}

function createRoleSummary() {
  return {
    imported: 0,
    explicitlyApproved: 0,
    reviewRequired: 0,
    reviewUnspecified: 0,
    pending: 0
  };
}

function freezeSummary(summary) {
  const byRole = Object.fromEntries(Object.entries(summary.byRole).map(([role, counts]) => [
    role,
    Object.freeze({ ...counts })
  ]));
  return Object.freeze({ ...summary, byRole: Object.freeze(byRole) });
}
