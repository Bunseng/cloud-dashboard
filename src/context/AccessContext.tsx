import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

import { GROUPS, type Group } from "../data/groups";
import { groupAccessFor, type GroupAccess, type ManageId } from "../data/groupAccess";
import type { FeatureId } from "../data/nav";
import { useProject } from "./ProjectContext";

/* ------------------------------------------------------------------ *
 * Whose access the app is being shown through.
 *
 * By default you're the account owner and everything is on screen. Pick
 * a Group instead and the app renders as one of its members would see
 * it: only the services that group's policies grant on the active
 * project. It's the same switch as the Project one beside it — change
 * what you're looking at, and the sidebar follows.
 *
 * Derived from the live GROUPS array and the active project, so editing
 * a policy or switching project re-filters the nav immediately rather
 * than needing its own copy of the rules.
 * ------------------------------------------------------------------ */

interface AccessContextValue {
  groups: Group[];
  viewAsGroupId: string | null;
  viewAsGroup: Group | null;
  setViewAsGroupId: (id: string | null) => void;
  /** Null while viewing as the owner — nothing is filtered. */
  access: GroupAccess | null;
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
const PAGE_MANAGE: Record<string, ManageId> = {
  payment: "payment",
  topup: "payment",
  billing: "billing",
  "api-tokens": "api-tokens",
  groups: "groups",
};

export function AccessProvider({ children }: { children: ReactNode }) {
  const { activeProjectId } = useProject();
  const [viewAsGroupId, setViewAsGroupId] = useState<string | null>(null);

  const viewAsGroup = GROUPS.find((g) => g.id === viewAsGroupId) ?? null;

  const access = useMemo(
    () => (viewAsGroup ? groupAccessFor(viewAsGroup, activeProjectId) : null),
    [viewAsGroup, activeProjectId]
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
      groups: GROUPS,
      viewAsGroupId,
      viewAsGroup,
      setViewAsGroupId,
      access,
      allowsFeature,
      allowsManage,
      allowsPage,
    };
  }, [access, viewAsGroup, viewAsGroupId]);

  return <AccessContext.Provider value={value}>{children}</AccessContext.Provider>;
}

export function useAccess() {
  const ctx = useContext(AccessContext);
  if (!ctx) throw new Error("useAccess must be used within an AccessProvider");
  return ctx;
}
