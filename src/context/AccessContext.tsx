import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { groupsForUser, groupsSnapshot, subscribeGroups, type Group } from "../data/groups";
import { groupAccessFor, type GroupAccess, type ManageId } from "../data/groupAccess";
import type { FeatureId } from "../data/nav";
import { useProject } from "./ProjectContext";

/* ------------------------------------------------------------------ *
 * Whose access the app is being shown through.
 *
 * By default you're yourself and everything is on screen. Pick one of
 * your organizations instead and the app renders as one of its members
 * sees it: only the services its policies grant. The switch lives on
 * the account menu, beside the rest of your identities.
 *
 * Derived from the live GROUPS array, so editing a policy re-filters
 * the nav immediately rather than needing its own copy of the rules.
 * ------------------------------------------------------------------ */

interface AccessContextValue {
  groups: Group[];
  viewAsGroupId: string | null;
  viewAsGroup: Group | null;
  setViewAsGroupId: (id: string | null) => void;
  /** Null while viewing as yourself — nothing is filtered. */
  access: GroupAccess | null;
  /* The projects the acting organization was granted something on, or
     null as yourself. An organization doesn't hand you the account —
     it hands you the projects its policies name, and only those. */
  allowedProjectIds: string[] | null;
  allowsFeature: (id: FeatureId) => boolean;
  allowsManage: (id: ManageId) => boolean;
  /** Whether a Layout `page` id is reachable at all right now. */
  allowsPage: (page: string) => boolean;
}

const AccessContext = createContext<AccessContextValue | null>(null);

/* Layout's page ids are a superset of the things access is granted on —
   Home, Dashboard, Planning and the rest belong to the account, not to
   any one service, so they're never filtered. Top Up is Payment's own
   screen, which is why it's gated with it rather than on its own. */
const PAGE_FEATURE: Record<string, FeatureId> = {
  storage: "storage",
  runapp: "runapp",
  database: "database",
  vps: "vps",
};
/* Pages an organization only reaches if its policy grants the matching
   ManageId. Billing is deliberately absent: a subscription list is what
   the organization you're acting as is paying for, and it reads like
   Dashboard — always there, whichever organization is selected. Paying
   (Payment/Top up) is still gated; only looking is not. */
const PAGE_MANAGE: Record<string, ManageId> = {
  payment: "payment",
  topup: "payment",
  "api-tokens": "api-tokens",
  groups: "groups",
};

export function AccessProvider({ children }: { children: ReactNode }) {
  const { activeProjectId, setActiveProjectId } = useProject();
  const [viewAsGroupId, setViewAsGroupId] = useState<string | null>(null);

  /* Only the organizations you actually belong to. GROUPS is a plain
     array React can't watch, so this subscribes to its version counter
     — accept an invite on the Invites tab and the organization is
     switchable immediately, not after some unrelated re-render. */
  const groupsVersion = useSyncExternalStore(subscribeGroups, groupsSnapshot);
  // The version counter IS the dependency: groupsForUser() reads a
  // mutable array the linter can't see.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const groups = useMemo(() => groupsForUser(), [groupsVersion]);
  const viewAsGroup = groups.find((g) => g.id === viewAsGroupId) ?? null;

  /* Which projects this organization let you into — the distinct
     projects its policies name. Nothing else on the account exists
     while you're acting as it. */
  const allowedProjectIds = useMemo(
    () => (viewAsGroup ? [...new Set(viewAsGroup.policies.map((p) => p.projectId))] : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [viewAsGroup, groupsVersion]
  );

  /* Standing on a project the organization wasn't granted would show
     its name over somebody else's resources, so switching lands you on
     one it actually holds. */
  useEffect(() => {
    if (!allowedProjectIds || allowedProjectIds.length === 0) return;
    if (!activeProjectId || !allowedProjectIds.includes(activeProjectId)) {
      setActiveProjectId(allowedProjectIds[0]);
    }
  }, [allowedProjectIds, activeProjectId, setActiveProjectId]);

  /* Per project, not pooled: an organization can be an admin on one of
     its projects and read-only on the next, so what you can reach has
     to answer to which one you're standing in. */
  const access = useMemo(
    () => (viewAsGroup ? groupAccessFor(viewAsGroup, activeProjectId) : null),
    // Editing a policy changes what the organization reaches, so the
    // version counter belongs here too.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [viewAsGroup, activeProjectId, groupsVersion]
  );

  const value = useMemo<AccessContextValue>(() => {
    function allowsFeature(id: FeatureId) {
      return !access || access.features.includes(id);
    }
    function allowsManage(id: ManageId) {
      return !access || access.manage.includes(id);
    }
    function allowsPage(page: string) {
      const feature = PAGE_FEATURE[page];
      if (feature) return allowsFeature(feature);
      const manage = PAGE_MANAGE[page];
      if (manage) return allowsManage(manage);
      return true;
    }
    return {
      groups,
      viewAsGroupId,
      viewAsGroup,
      setViewAsGroupId,
      access,
      allowedProjectIds,
      allowsFeature,
      allowsManage,
      allowsPage,
    };
  }, [access, allowedProjectIds, groups, viewAsGroup, viewAsGroupId]);

  return <AccessContext.Provider value={value}>{children}</AccessContext.Provider>;
}

export function useAccess() {
  const ctx = useContext(AccessContext);
  if (!ctx) throw new Error("useAccess must be used within an AccessProvider");
  return ctx;
}
