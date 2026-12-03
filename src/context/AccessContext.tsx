import {
  createContext,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { groupsForUser, groupsSnapshot, subscribeGroups, type Group } from "../data/groups";
import { groupAccessFor, type GroupAccess, type ManageId } from "../data/groupAccess";
import type { FeatureId } from "../data/nav";

/* ------------------------------------------------------------------ *
 * Whose access the app is being shown through.
 *
 * By default you're yourself and everything is on screen. Pick one of
 * your groups instead and the app renders as that group's member sees
 * it: only the services its policies grant. The switch lives on
 * Profile → Access, where the reasons are shown beside it.
 *
 * Derived from the live GROUPS array, so editing a policy re-filters
 * the nav immediately rather than needing its own copy of the rules.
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
  const [viewAsGroupId, setViewAsGroupId] = useState<string | null>(null);

  /* Only the groups you actually belong to. GROUPS is a plain array
     React can't watch, so this subscribes to its version counter —
     accept an invite on the Invites tab and the group is switchable
     immediately, rather than after some unrelated re-render. */
  const groupsVersion = useSyncExternalStore(subscribeGroups, groupsSnapshot);
  // The version counter IS the dependency: groupsForUser() reads a
  // mutable array the linter can't see.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const groups = useMemo(() => groupsForUser(), [groupsVersion]);
  const viewAsGroup = groups.find((g) => g.id === viewAsGroupId) ?? null;

  /* Across every project the group holds a policy on — acting as a
     group hides the project switcher, so "what does this group let me
     do" is the only question left to ask. */
  const access = useMemo(
    () => (viewAsGroup ? groupAccessFor(viewAsGroup) : null),
    // Editing a policy changes what the group reaches, so the version
    // counter belongs here too — same reason as above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [viewAsGroup, groupsVersion]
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
      allowsFeature,
      allowsManage,
      allowsPage,
    };
  }, [access, groups, viewAsGroup, viewAsGroupId]);

  return <AccessContext.Provider value={value}>{children}</AccessContext.Provider>;
}

export function useAccess() {
  const ctx = useContext(AccessContext);
  if (!ctx) throw new Error("useAccess must be used within an AccessProvider");
  return ctx;
}
