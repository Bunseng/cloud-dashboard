import type { Group } from "./groups";
import type { FeatureId } from "./nav";
import { PERMISSION_ROLE_GROUPS } from "./permissionRoles";

/* ------------------------------------------------------------------ *
 * What a Group's policies actually let you *see*.
 *
 * A policy says what may be done; this turns that into which sidebar
 * rows exist at all. The rule is the obvious one: a service appears
 * only if some policy in scope grants a role on it. A
 * policy scoped to one service grants that service; a policy scoped to
 * the whole project grants whatever its roles cover — "Administrator"
 * covers everything, "Storage Read" covers Storage and nothing else.
 *
 * Pass a project id to ask what the group reaches *there*; pass null
 * to ask what it reaches at all, pooling every project it holds a
 * policy on. The second question is the one the sidebar asks, because
 * acting as a group takes the project switcher away — you get the
 * group's access, not the access it happens to have somewhere you
 * last clicked.
 * ------------------------------------------------------------------ */

/** The account-level rows under "Manage", gated the same way. */
export type ManageId = "payment" | "billing" | "api-tokens" | "groups";

export interface GroupAccess {
  features: FeatureId[];
  manage: ManageId[];
}

/* The account-wide roles don't name a service, so each one says for
   itself what it opens. Descriptions in permissionRoles.ts are the
   source: "Administrator" explicitly can't touch billing or
   membership, so it doesn't unlock those rows either. */
const OVERALL_GRANTS: Record<
  string,
  { allFeatures?: boolean; manage?: ManageId[] }
> = {
  "project-super-admin": {
    allFeatures: true,
    manage: ["payment", "billing", "api-tokens", "groups"],
  },
  "project-admin": { allFeatures: true, manage: ["api-tokens"] },
  "project-admin-read": { allFeatures: true },
  "project-minimal": {},
  "billing-admin": { manage: ["payment", "billing"] },
  "billing-read": { manage: ["billing"] },
  "api-tokens": { manage: ["api-tokens"] },
  "group-admin": { manage: ["groups"] },
  "audit-read": {},
};

const FEATURE_IDS: FeatureId[] = ["storage", "runapp", "database", "vps"];

/* roleId → the service it belongs to, read straight off the role
   catalogue so a role added there is covered here without being
   listed twice. Cross-cutting groups (Analytics & Logs) name no
   service and grant no row on their own. */
const ROLE_FEATURE = new Map<string, FeatureId>();
for (const group of PERMISSION_ROLE_GROUPS) {
  const feature = FEATURE_IDS.find((f) => f === group.id);
  if (!feature) continue;
  for (const role of group.roles) ROLE_FEATURE.set(role.id, feature);
}

export function groupAccessFor(group: Group, projectId: string | null = null): GroupAccess {
  const features = new Set<FeatureId>();
  // Your own membership is never hidden: Group Members is where you'd
  // go to see which groups you're in and what they grant, so taking it
  // away would hide the explanation for everything else being gone.
  const manage = new Set<ManageId>(["groups"]);

  for (const policy of group.policies) {
    // null asks across every project the group holds a policy on.
    if (projectId !== null && policy.projectId !== projectId) continue;
    // A policy with no roles grants nothing — it's an unfinished row,
    // not a blank cheque.
    if (policy.roleIds.length === 0) continue;

    if (policy.scope !== "project") {
      if (policy.scope === "billing") manage.add("billing");
      else features.add(policy.scope);
      continue;
    }

    for (const roleId of policy.roleIds) {
      const feature = ROLE_FEATURE.get(roleId);
      if (feature) features.add(feature);
      const overall = OVERALL_GRANTS[roleId];
      if (!overall) continue;
      if (overall.allFeatures) for (const f of FEATURE_IDS) features.add(f);
      for (const m of overall.manage ?? []) manage.add(m);
    }
  }

  return {
    features: FEATURE_IDS.filter((f) => features.has(f)),
    manage: [...manage],
  };
}
