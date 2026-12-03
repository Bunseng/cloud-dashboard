import { useState } from "react";
import { ShieldCheck } from "lucide-react";

import { Plus } from "@/components/animate-ui/icons/plus";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

import { SearchField } from "../../components/atoms";
import {
  addGroupPolicy,
  removeGroupPolicy,
  updateGroupPolicy,
  type Group,
  type PermissionPolicy,
} from "../../data/groups";
import {
  CreatePolicyCard,
  PolicyRow,
  policyAppliesToLabel,
  policyScopeLabel,
} from "../policies/PolicyEditor";

/* ------------------------------------------------------------------ *
 * The tab itself — the list, and the create form in its place.
 * ------------------------------------------------------------------ */

export function PermissionPoliciesTab({
  group,
  onChange,
}: {
  group: Group;
  onChange: () => void;
}) {
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PermissionPolicy | null>(null);

  const query = search.trim().toLowerCase();
  const visible = group.policies.filter(
    (p) =>
      !query ||
      policyScopeLabel(p).toLowerCase().includes(query) ||
      policyAppliesToLabel(p).toLowerCase().includes(query)
  );

  if (creating) {
    return (
      <div className="mt-5">
        <CreatePolicyCard
          subjectName={group.name}
          onCancel={() => setCreating(false)}
          onCreate={(policy) => {
            addGroupPolicy(group.id, policy);
            setCreating(false);
            onChange();
          }}
        />
      </div>
    );
  }

  return (
    <div className="mt-5">
      <div className="flex items-center gap-2">
        <SearchField
          placeholder="Search policies..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Button
          variant="brand"
          onClick={() => setCreating(true)}
          className="h-9 shrink-0 gap-1.5 px-4 text-sm"
        >
          <Plus className="h-4 w-4" animateOnHover animateOnTap />
          Create a policy
        </Button>
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
        <div className="grid grid-cols-[1.4fr_1.2fr_1.6fr_auto] items-center gap-4 border-b border-zinc-200 bg-zinc-50 px-5 py-2.5 text-[12.5px] font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
          <span>Scope</span>
          <span>Applies to</span>
          <span>Roles</span>
          <span className="w-8" />
        </div>

        {visible.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-dashed border-amber-300 bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/30">
              <ShieldCheck className="h-5 w-5 text-amber-500" />
            </span>
            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {group.policies.length === 0 ? "No permission policies" : "No matching policies"}
            </p>
            <p className="mt-1 max-w-sm text-[13px] leading-snug text-zinc-500 dark:text-zinc-400">
              {group.policies.length === 0
                ? "Create a policy to control access to specific resources."
                : "Nothing here matches that search."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {visible.map((policy) => (
              <PolicyRow
                key={policy.id}
                policy={policy}
                onSaveRoles={(roleIds) => {
                  updateGroupPolicy(group.id, policy.id, roleIds);
                  onChange();
                }}
                onDelete={() => setDeleteTarget(policy)}
              />
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={deleteTarget != null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete this policy?"
        description="Every member of this organization immediately loses the access it granted."
        confirmLabel="Delete policy"
        variant="destructive"
        onConfirm={() => {
          if (deleteTarget) {
            removeGroupPolicy(group.id, deleteTarget.id);
            onChange();
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}

