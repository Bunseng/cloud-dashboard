import { ShieldCheck, Users } from "lucide-react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { useAccess } from "../context/AccessContext";
import { useProject } from "../context/ProjectContext";
import { groupAccessFor, type ManageId } from "../data/groupAccess";
import { PERMISSION_RESOURCES, type PermissionPolicy } from "../data/groups";
import { FEATURES } from "../data/nav";
import { findPermissionRole } from "../data/permissionRoles";

/* ------------------------------------------------------------------ *
 * Access — the answer to "why can't I see Storage?", in the one place
 * you'd go looking for it.
 *
 * The sidebar shows what you can reach. This shows the same thing
 * *and its reasons*: which identity you're using, which policies the
 * owner wrote for it on this project, which roles those policies
 * grant, and the services that fall out of them. Every list here is
 * derived from the same function the nav filters on, so the page and
 * the sidebar can't disagree.
 * ------------------------------------------------------------------ */

const MANAGE_LABEL: Record<ManageId, string> = {
  payment: "Payment",
  billing: "Billing Subscription",
  "api-tokens": "API Tokens",
  groups: "Group Members",
};

function scopeLabel(policy: PermissionPolicy) {
  if (policy.scope === "project") return "Whole project";
  return PERMISSION_RESOURCES.find((r) => r.key === policy.scope)?.label ?? policy.scope;
}

const CARD = "rounded-xl border border-zinc-200 p-5 dark:border-zinc-800";

export function ProfileAccessTab() {
  const { groups, viewAsGroupId, viewAsGroup, setViewAsGroupId } = useAccess();
  const { activeProject, activeProjectId } = useProject();

  const projectName = activeProject?.name ?? "this project";
  const access = viewAsGroup ? groupAccessFor(viewAsGroup, activeProjectId) : null;
  const policies = viewAsGroup
    ? viewAsGroup.policies.filter((p) => p.projectId === activeProjectId)
    : [];

  const availableFeatures = FEATURES.filter((f) => !access || access.features.includes(f.id));
  const withheld = FEATURES.filter((f) => access && !access.features.includes(f.id));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">Access</h2>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          What you can use on <span className="font-medium">{projectName}</span>, and where it
          comes from.
        </p>
      </div>

      {/* Identity. The same switch as the account menu — this page is
          where you'd come to understand it, so it can be changed from
          here too rather than sending you back to the avatar. */}
      <div className={CARD}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg " +
                (viewAsGroup
                  ? "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                  : "bg-[#EFF6FF] text-[#1C75BC] dark:bg-zinc-800 dark:text-[#6FA8D8]")
              }
            >
              {viewAsGroup ? (
                <Users className="h-4 w-4" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
            </span>
            <div>
              <p className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                {viewAsGroup ? viewAsGroup.name : "Account owner"}
              </p>
              <p className="mt-0.5 text-[12.5px] text-zinc-500 dark:text-zinc-400">
                {viewAsGroup
                  ? `Using the access this group was granted · ${viewAsGroup.members.length} member${
                      viewAsGroup.members.length === 1 ? "" : "s"
                    }`
                  : "Everything on the account, with nothing filtered"}
              </p>
            </div>
          </div>

          <Select
            value={viewAsGroupId ?? "owner"}
            onValueChange={(v) => setViewAsGroupId(v === "owner" ? null : v)}
          >
            <SelectTrigger className="h-9 w-[200px] text-[13px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="owner">Account owner</SelectItem>
              {groups.map((g) => (
                <SelectItem key={g.id} value={g.id}>
                  {g.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* What's usable. As the owner this is every service, so it reads
          as a statement rather than a list of grants. */}
      <div className={CARD}>
        <p className="text-sm font-bold text-zinc-900 dark:text-zinc-50">Features you can use</p>
        <p className="mt-0.5 text-[12.5px] text-zinc-500 dark:text-zinc-400">
          {viewAsGroup
            ? "Only these appear in the sidebar. The rest aren't granted here."
            : "You own this account, so every service is available."}
        </p>

        {availableFeatures.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed border-zinc-200 px-4 py-6 text-center text-[13px] text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
            No services on {projectName}. This group&apos;s policies don&apos;t reach any of
            them.
          </p>
        ) : (
          <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {availableFeatures.map((f) => (
              <li
                key={f.id}
                className="flex items-center gap-3 rounded-lg border border-zinc-200 px-3.5 py-3 dark:border-zinc-800"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] dark:bg-zinc-800">
                  <f.icon className="h-[18px] w-[18px] text-[#1C75BC] dark:text-[#6FA8D8]" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-zinc-900 dark:text-zinc-50">
                    {f.navLabel}
                  </p>
                  <p className="truncate text-[12px] text-zinc-500 dark:text-zinc-400">
                    {f.resourceListLabel}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}

        {/* Naming what's missing is the difference between "it's
            hidden" and "something is broken". */}
        {withheld.length > 0 && (
          <p className="mt-3 text-[12px] text-zinc-400 dark:text-zinc-500">
            Not granted here: {withheld.map((f) => f.navLabel).join(", ")}.
          </p>
        )}

        {access && (
          <p className="mt-3 text-[12px] text-zinc-400 dark:text-zinc-500">
            Account pages: {access.manage.map((m) => MANAGE_LABEL[m]).join(", ")}.
          </p>
        )}
      </div>

      {/* The reasons. A grant with no policy behind it would be a bug,
          so every service above should be traceable to a row here. */}
      {viewAsGroup && (
        <div className={CARD}>
          <p className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
            Policies on {projectName}
          </p>
          <p className="mt-0.5 text-[12.5px] text-zinc-500 dark:text-zinc-400">
            Written by the account owner under Group Members → {viewAsGroup.name} → Permission
            policies.
          </p>

          {policies.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-zinc-200 px-4 py-6 text-center text-[13px] text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
              This group has no policies on {projectName}, so it reaches nothing here.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {policies.map((policy) => (
                <li
                  key={policy.id}
                  className="rounded-lg border border-zinc-200 px-4 py-3 dark:border-zinc-800"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                    Scope
                  </p>
                  <p className="mt-0.5 text-[13px] font-semibold text-zinc-900 dark:text-zinc-50">
                    {scopeLabel(policy)}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {policy.roleIds.map((id) => (
                      <span
                        key={id}
                        className="rounded-md bg-zinc-100 px-2 py-1 text-[11.5px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                      >
                        {findPermissionRole(id)?.name ?? id}
                      </span>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
