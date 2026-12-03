import { useState } from "react";
import { ShieldCheck } from "lucide-react";

import { ChevronLeft } from "@/components/animate-ui/icons/chevron-left";
import { Plus } from "@/components/animate-ui/icons/plus";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  addGroupPolicy,
  createGroup,
  GROUPS,
  makePolicyId,
  type PermissionPolicy,
} from "../../data/groups";
import { CreatePolicyCard, PolicyRow } from "../policies/PolicyEditor";

/* ------------------------------------------------------------------ *
 * Create Organization — its own page, not a dialog.
 *
 * What an organization *is* is its policies: a name with nothing
 * granted is an empty bundle nobody can use. Asking for both at once
 * takes more room than a dialog can honestly give — the policy editor
 * alone is a scope, a resource, and forty roles — so this is a page,
 * with the same editor the detail tab and API tokens use rather than
 * a second, smaller idea of permission that would have to be redone
 * properly the moment you opened the organization.
 * ------------------------------------------------------------------ */

export function CreateOrganizationPage({
  onCancel,
  onCreated,
}: {
  onCancel: () => void;
  onCreated: (groupId: string) => void;
}) {
  const [name, setName] = useState("");
  const [policies, setPolicies] = useState<PermissionPolicy[]>([]);
  const [addingPolicy, setAddingPolicy] = useState(false);

  const trimmed = name.trim();
  const duplicate = GROUPS.some((g) => g.name.toLowerCase() === trimmed.toLowerCase());
  const valid = trimmed.length > 0 && !duplicate;

  function create() {
    if (!valid) return;
    const group = createGroup(trimmed);
    for (const policy of policies) {
      addGroupPolicy(group.id, {
        projectId: policy.projectId,
        scope: policy.scope,
        appliesTo: policy.appliesTo,
        roleIds: policy.roleIds,
      });
    }
    onCreated(group.id);
  }

  return (
    <div>
      <button
        type="button"
        onClick={onCancel}
        className="flex items-center gap-1.5 text-sm font-medium text-[#1C75BC] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C75BC]/40 dark:text-[#6FA8D8]"
      >
        <ChevronLeft className="h-4 w-4" animateOnHover animateOnTap />
        Back to Organization
      </button>

      <h1 className="mt-5 text-[30px] font-bold leading-none tracking-[-0.02em] text-zinc-900 dark:text-zinc-50">
        Create Organization
      </h1>
      <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
        Name it and say what it may reach. You join as its Owner, and can invite members once
        it exists.
      </p>

      <div className="mt-6 max-w-[760px] space-y-5">
        <Card>
          <CardTitle>Organization Name</CardTitle>
          <Label htmlFor="new-org-name" className="sr-only">
            Organization Name
          </Label>
          <Input
            id="new-org-name"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. DevOps Team"
            className="mt-3"
          />
          <p className="mt-2 text-[12.5px] text-zinc-500 dark:text-zinc-400">
            Shown everywhere this organization is referenced.
          </p>
          {/* Two organizations with one name is a trap for whoever has
              to pick between them later. */}
          {duplicate && (
            <p className="mt-2 text-xs text-red-500">
              An organization called &ldquo;{trimmed}&rdquo; already exists.
            </p>
          )}
        </Card>

        <Card>
          <div className="flex items-center justify-between gap-2">
            <CardTitle>Permission Policies</CardTitle>
            <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-semibold text-[#1C75BC] dark:bg-zinc-900 dark:text-[#6FA8D8]">
              {policies.length} polic{policies.length === 1 ? "y" : "ies"}
            </span>
          </div>

          {addingPolicy ? (
            <div className="mt-3">
              <CreatePolicyCard
                subjectName={trimmed || "this organization"}
                onCancel={() => setAddingPolicy(false)}
                onCreate={(policy) => {
                  setPolicies((prev) => [...prev, { ...policy, id: makePolicyId() }]);
                  setAddingPolicy(false);
                }}
              />
            </div>
          ) : (
            <>
              <div className="mt-3 overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800">
                {policies.length === 0 ? (
                  <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
                    <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-dashed border-amber-300 bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/30">
                      <ShieldCheck className="h-5 w-5 text-amber-500" />
                    </span>
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      No permission policies
                    </p>
                    {/* An organization with none isn't broken, it's
                        inert — worth saying before it's created. */}
                    <p className="mt-1 max-w-sm text-[13px] leading-snug text-zinc-500 dark:text-zinc-400">
                      Its members would see nothing. You can add policies now, or later from the
                      organization&apos;s own Permission policies tab.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {policies.map((policy) => (
                      <PolicyRow
                        key={policy.id}
                        policy={policy}
                        onSaveRoles={(roleIds) =>
                          setPolicies((prev) =>
                            prev.map((p) => (p.id === policy.id ? { ...p, roleIds } : p))
                          )
                        }
                        onDelete={() =>
                          setPolicies((prev) => prev.filter((p) => p.id !== policy.id))
                        }
                      />
                    ))}
                  </div>
                )}
              </div>

              <Button
                variant="outline"
                onClick={() => setAddingPolicy(true)}
                className="mt-3 h-9 gap-1.5 text-sm"
              >
                <Plus className="h-4 w-4" animateOnHover animateOnTap />
                Add a policy
              </Button>
            </>
          )}
        </Card>

        <div className="flex items-center justify-end gap-2">
          <Button variant="outline" onClick={onCancel} className="h-9 w-[140px] text-sm">
            Cancel
          </Button>
          <Button
            variant="brand"
            disabled={!valid}
            onClick={create}
            className="h-9 w-[180px] text-sm"
          >
            Create Organization
          </Button>
        </div>
      </div>
    </div>
  );
}
