import { ShieldCheck, Users } from "lucide-react";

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
 * owner wrote for it, which roles those policies grant, and the
 * services that fall out of them. Every list here is derived from the
 * same function the nav filters on, so the page and the sidebar can't
 * disagree.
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

/* `selfName` comes down from ProfilePage rather than being read from
   DEFAULT_ACCOUNT here: this component is rendered *by* that module,
   and importing back into it would close a cycle for one string. */
export function ProfileAccessTab({ selfName }: { selfName: string }) {
  const { groups, viewAsGroup } = useAccess();
  const { projects } = useProject();

  /* A group's access is the pool of everything its policies grant —
     acting as one takes the project switcher away, so there's no
     "current project" left to narrow it to. */
  const access = viewAsGroup ? groupAccessFor(viewAsGroup) : null;
  const policies = viewAsGroup ? viewAsGroup.policies : [];
  const projectName = (id: string) => projects.find((p) => p.id === id)?.name ?? id;

  const availableFeatures = FEATURES.filter((f) => !access || access.features.includes(f.id));
  const withheld = FEATURES.filter((f) => access && !access.features.includes(f.id));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">Access</h2>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          What you can use as{" "}
          <span className="font-medium">{viewAsGroup?.name ?? selfName}</span>, and
          where it comes from.
        </p>
      </div>

      {/* Which identity is in use, and — below — everything that
          follows from it. You can only be yourself or a group you were
          invited to and joined. */}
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
                {viewAsGroup ? viewAsGroup.name : selfName}
              </p>
              <p className="mt-0.5 text-[12.5px] text-zinc-500 dark:text-zinc-400">
                {viewAsGroup
                  ? `Using the access this group was granted · ${viewAsGroup.members.length} member${
                      viewAsGroup.members.length === 1 ? "" : "s"
                    }`
                  : "Your own account — everything, with nothing filtered"}
              </p>
            </div>
          </div>

          {/* Switched from the account menu, not here: that control is
              reachable from every screen, and this page would be a
              strange place to have to navigate to in order to get your
              own access back. */}
          <p className="text-[12px] text-zinc-400 dark:text-zinc-500">
            Change this from the account menu, top right.
          </p>
        </div>

        {groups.length === 0 && (
          <p className="mt-3 border-t border-zinc-100 pt-3 text-[12px] text-zinc-400 dark:border-zinc-800 dark:text-zinc-500">
            You&apos;re not in any group yet. Accept an invite under Group Members → Invites and
            it will appear in the account menu.
          </p>
        )}
      </div>

      {/* What's usable. As the owner this is every service, so it reads
          as a statement rather than a list of grants. */}
      <div className={CARD}>
        <p className="text-sm font-bold text-zinc-900 dark:text-zinc-50">Features you can use</p>
        <p className="mt-0.5 text-[12.5px] text-zinc-500 dark:text-zinc-400">
          {viewAsGroup
            ? "Only these appear in the sidebar. The rest aren't granted to this group."
            : "This is your own account, so every service is available."}
        </p>

        {availableFeatures.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed border-zinc-200 px-4 py-6 text-center text-[13px] text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
            Nothing yet — this group&apos;s policies don&apos;t reach any service.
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
            Not granted: {withheld.map((f) => f.navLabel).join(", ")}.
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
            Policies granted to {viewAsGroup.name}
          </p>
          <p className="mt-0.5 text-[12.5px] text-zinc-500 dark:text-zinc-400">
            Written by the account owner under Group Members → {viewAsGroup.name} → Permission
            policies.
          </p>

          {policies.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-zinc-200 px-4 py-6 text-center text-[13px] text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
              This group has no policies yet, so it reaches nothing.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {policies.map((policy) => (
                <li
                  key={policy.id}
                  className="rounded-lg border border-zinc-200 px-4 py-3 dark:border-zinc-800"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                    {projectName(policy.projectId)}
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
