import { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { ChevronDown, ChevronRight, ShieldCheck } from "lucide-react";

import { Plus } from "@/components/animate-ui/icons/plus";
import { Trash2 } from "@/components/animate-ui/icons/trash-2";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { SearchField } from "../../components/atoms";
import {
  addGroupPolicy,
  PERMISSION_RESOURCES,
  removeGroupPolicy,
  updateGroupPolicy,
  type Group,
  type PermissionPolicy,
  type PermissionResourceKey,
} from "../../data/groups";
import { roleGroupsForScope, type PolicyScopeKind } from "../../data/permissionRoles";
import { PROJECTS } from "../../data/projects";

/* ------------------------------------------------------------------ *
 * Permission policies — a group's access written as a list of
 * sentences: *in this scope*, *on these resources*, *these roles*.
 *
 * Scope comes first because it decides everything after it. Picking a
 * project means the whole project, so the full role catalogue is on
 * offer; picking one of its services narrows both the resources you
 * can point at and the roles worth showing. Services a project
 * doesn't use are still listed, greyed, rather than hidden — seeing
 * that VPS isn't enabled on web-frontend is more useful than quietly
 * leaving it out and letting you wonder where it went.
 * ------------------------------------------------------------------ */

const SERVICE_LABEL: Record<PermissionResourceKey, string> = Object.fromEntries(
  PERMISSION_RESOURCES.map((r) => [r.key, r.label])
) as Record<PermissionResourceKey, string>;

/* The resources a scope can be pointed at. Stand-ins for what a real
   API would list — enough that "Applies to" is a real choice rather
   than a disabled box. */
function resourcesFor(projectName: string, scope: PolicyScopeKind): string[] {
  switch (scope) {
    case "storage":
      return [`${projectName}-assets`, `${projectName}-backups`, `${projectName}-uploads`];
    case "runapp":
      return [`${projectName}-web`, `${projectName}-worker`];
    case "database":
      return [`${projectName}-primary`, `${projectName}-replica`];
    case "vps":
      return [`${projectName}-vps-01`, `${projectName}-vps-02`];
    default:
      return [];
  }
}

function scopeValue(projectId: string, scope: PolicyScopeKind) {
  return `${projectId}::${scope}`;
}

function parseScopeValue(value: string): { projectId: string; scope: PolicyScopeKind } {
  const [projectId, scope] = value.split("::");
  return { projectId, scope: scope as PolicyScopeKind };
}

export function policyScopeLabel(policy: PermissionPolicy): string {
  const project = PROJECTS.find((p) => p.id === policy.projectId);
  const name = project?.name ?? policy.projectId;
  return policy.scope === "project" ? name : `${name} · ${SERVICE_LABEL[policy.scope]}`;
}

export function policyAppliesToLabel(policy: PermissionPolicy): string {
  if (policy.appliesTo) return policy.appliesTo;
  return policy.scope === "project"
    ? "Entire project"
    : `All ${SERVICE_LABEL[policy.scope]} resources`;
}

/* ------------------------------------------------------------------ *
 * Role picker — one collapsible group per area, each with a count and
 * a master switch, so "give them everything in Storage" is one tap and
 * still shows exactly what that turned on.
 * ------------------------------------------------------------------ */

function RolePicker({
  scope,
  selected,
  onChange,
}: {
  scope: PolicyScopeKind;
  selected: string[];
  /* A setState updater rather than a plain value: flipping two
     switches before React re-renders would otherwise have the second
     one write over the first from a stale list. */
  onChange: Dispatch<SetStateAction<string[]>>;
}) {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<string[]>([]);
  const groups = roleGroupsForScope(scope);
  const query = search.trim().toLowerCase();

  // Searching is how you find one role in forty — so a match opens its
  // group for you instead of leaving you to guess which one holds it.
  const visible = useMemo(
    () =>
      groups
        .map((g) => ({
          ...g,
          roles: query
            ? g.roles.filter(
                (r) =>
                  r.name.toLowerCase().includes(query) ||
                  r.description.toLowerCase().includes(query)
              )
            : g.roles,
        }))
        .filter((g) => g.roles.length > 0),
    [groups, query]
  );

  function toggleRole(id: string, on: boolean) {
    onChange((prev) => (on ? [...prev, id] : prev.filter((r) => r !== id)));
  }

  return (
    <div>
      <SearchField
        placeholder="Search by role name..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <div className="mt-3 overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
        {visible.length === 0 ? (
          <p className="px-4 py-10 text-center text-[13px] text-zinc-500 dark:text-zinc-400">
            No role matches &ldquo;{search.trim()}&rdquo;.
          </p>
        ) : (
          visible.map((group) => {
            const expanded = query !== "" || open.includes(group.id);
            const groupIds = group.roles.map((r) => r.id);
            const onCount = groupIds.filter((id) => selected.includes(id)).length;
            const allOn = onCount === groupIds.length && groupIds.length > 0;

            return (
              <div
                key={group.id}
                className="border-b border-dashed border-zinc-200 last:border-b-0 dark:border-zinc-800"
              >
                <div className="flex items-center gap-2 px-4 py-3">
                  <button
                    type="button"
                    onClick={() =>
                      setOpen((prev) =>
                        prev.includes(group.id)
                          ? prev.filter((id) => id !== group.id)
                          : [...prev, group.id]
                      )
                    }
                    aria-expanded={expanded}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    {expanded ? (
                      <ChevronDown className="h-4 w-4 shrink-0 text-zinc-400" />
                    ) : (
                      <ChevronRight className="h-4 w-4 shrink-0 text-zinc-400" />
                    )}
                    <span className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {group.label}
                    </span>
                  </button>
                  <span className="shrink-0 text-[12px] tabular-nums text-zinc-400 dark:text-zinc-500">
                    {onCount} / {groupIds.length}
                  </span>
                  <Switch
                    aria-label={`Turn on every role in ${group.label}`}
                    checked={allOn}
                    onCheckedChange={(on) =>
                      onChange((prev) =>
                        on
                          ? Array.from(new Set([...prev, ...groupIds]))
                          : prev.filter((id) => !groupIds.includes(id))
                      )
                    }
                  />
                </div>

                {expanded && (
                  <div className="divide-y divide-dashed divide-zinc-200 border-t border-dashed border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                    {group.roles.map((role) => (
                      <div key={role.id} className="flex items-start gap-4 py-3 pl-10 pr-4">
                        <p className="w-[220px] shrink-0 text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                          {role.name}
                        </p>
                        <p className="min-w-0 flex-1 text-[12.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                          {role.description}
                        </p>
                        <Switch
                          aria-label={role.name}
                          checked={selected.includes(role.id)}
                          onCheckedChange={(on) => toggleRole(role.id, on)}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Create policy — scope, then what it applies to, then the roles.
 * ------------------------------------------------------------------ */

function CreatePolicyCard({
  groupName,
  onCancel,
  onCreate,
}: {
  groupName: string;
  onCancel: () => void;
  onCreate: (policy: Omit<PermissionPolicy, "id">) => void;
}) {
  const [scopeKey, setScopeKey] = useState<string>("");
  // Empty until a scope exists, so the box reads "Applies to..." rather
  // than naming resources of a scope that hasn't been chosen yet.
  const [appliesTo, setAppliesTo] = useState<string>("");
  const [roleIds, setRoleIds] = useState<string[]>([]);

  const parsed = scopeKey ? parseScopeValue(scopeKey) : null;
  const project = parsed ? PROJECTS.find((p) => p.id === parsed.projectId) : undefined;
  const resources = parsed && project ? resourcesFor(project.name, parsed.scope) : [];

  return (
    <div className="overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
      <div className="border-b border-zinc-200 bg-zinc-50 px-5 py-3 dark:border-zinc-800 dark:bg-zinc-900/60">
        <p className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">Create policy</p>
      </div>

      <div className="p-5">
        <div className="flex flex-wrap items-center gap-3">
          <Select
            value={scopeKey}
            onValueChange={(v) => {
              setScopeKey(v);
              // The roles and resources both hang off the scope, so
              // changing it can't leave either one behind.
              setAppliesTo(parseScopeValue(v).scope === "project" ? "" : "all");
              setRoleIds([]);
            }}
          >
            <SelectTrigger className="h-10 w-full max-w-[260px] text-[13px]">
              <SelectValue placeholder="Select a scope..." />
            </SelectTrigger>
            <SelectContent className="max-h-[420px]">
              <SelectGroup>
                <SelectLabel className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                  Project-level
                </SelectLabel>
                {PROJECTS.map((p) => (
                  <SelectItem key={p.id} value={scopeValue(p.id, "project")}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectGroup>

              {/* Every project × service pair, with the ones a project
                  doesn't use left visible but disabled — absence is
                  information too. */}
              <SelectGroup>
                <SelectLabel className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                  Service-specific
                </SelectLabel>
                {PROJECTS.flatMap((p) =>
                  PERMISSION_RESOURCES.filter((r) => r.key !== "billing").map((r) => {
                    const enabled = p.services.includes(r.key);
                    return (
                      <SelectItem
                        key={`${p.id}-${r.key}`}
                        value={scopeValue(p.id, r.key)}
                        disabled={!enabled}
                      >
                        {p.name} · {r.label}
                        {!enabled && " — not enabled"}
                      </SelectItem>
                    );
                  })
                )}
              </SelectGroup>
            </SelectContent>
          </Select>

          <Select
            value={appliesTo}
            onValueChange={setAppliesTo}
            disabled={!parsed || parsed.scope === "project"}
          >
            <SelectTrigger className="h-10 w-full max-w-[380px] flex-1 text-[13px]">
              <SelectValue
                placeholder={
                  parsed?.scope === "project" ? "Entire project" : "Applies to..."
                }
              />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                All {parsed && parsed.scope !== "project" ? SERVICE_LABEL[parsed.scope] : ""}{" "}
                resources
              </SelectItem>
              {resources.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {parsed && project ? (
          <>
            <p className="mt-3 text-[13px] text-zinc-500 dark:text-zinc-400">
              Define what permissions{" "}
              <span className="font-medium text-zinc-900 dark:text-zinc-100">{groupName}</span>{" "}
              should have within{" "}
              {parsed.scope === "project" ? (
                <>
                  the project{" "}
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">
                    {project.name}
                  </span>{" "}
                  — this covers every service in it.
                </>
              ) : (
                <>
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">
                    {SERVICE_LABEL[parsed.scope]}
                  </span>{" "}
                  on{" "}
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">
                    {project.name}
                  </span>
                  .
                </>
              )}
            </p>

            <div className="mt-4">
              <RolePicker scope={parsed.scope} selected={roleIds} onChange={setRoleIds} />
            </div>
          </>
        ) : (
          <div className="mt-4 flex items-center justify-center rounded-xl border border-zinc-200 px-4 py-14 dark:border-zinc-800">
            <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
              Roles will appear after you select a scope.
            </p>
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-zinc-200 bg-zinc-50 px-5 py-3 dark:border-zinc-800 dark:bg-zinc-900/60">
        <Button variant="ghost" onClick={onCancel} className="h-9 text-sm">
          Cancel
        </Button>
        <Button
          variant="brand"
          disabled={!parsed || roleIds.length === 0}
          onClick={() => {
            if (!parsed) return;
            onCreate({
              projectId: parsed.projectId,
              scope: parsed.scope,
              appliesTo: appliesTo === "all" ? undefined : appliesTo,
              roleIds,
            });
          }}
          className="h-9 text-sm"
        >
          Create policy
        </Button>
      </div>
    </div>
  );
}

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
          groupName={group.name}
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
                groupId={group.id}
                onChange={onChange}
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
        description="Every member of this group immediately loses the access it granted."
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

/* A row opens in place to edit its roles — the same picker as creating
   one, so there's only ever one way to read a policy. */
function PolicyRow({
  policy,
  groupId,
  onChange,
  onDelete,
}: {
  policy: PermissionPolicy;
  groupId: string;
  onChange: () => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<string[]>(policy.roleIds);

  return (
    <div>
      <div className="grid grid-cols-[1.4fr_1.2fr_1.6fr_auto] items-center gap-4 px-5 py-3">
        <button
          type="button"
          onClick={() => {
            setDraft(policy.roleIds);
            setEditing((e) => !e);
          }}
          className="flex min-w-0 items-center gap-2 text-left text-[13px] font-medium text-zinc-900 hover:underline dark:text-zinc-100"
        >
          {editing ? (
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
          )}
          <span className="truncate">{policyScopeLabel(policy)}</span>
        </button>
        <span className="truncate text-[13px] text-zinc-500 dark:text-zinc-400">
          {policyAppliesToLabel(policy)}
        </span>
        <span className="truncate text-[13px] text-zinc-500 dark:text-zinc-400">
          {policy.roleIds.length} role{policy.roleIds.length === 1 ? "" : "s"}
        </span>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Delete policy"
          onClick={onDelete}
          className="h-8 w-8 text-zinc-500 hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
        >
          <Trash2 className="h-3.5 w-3.5" animateOnHover animateOnTap />
        </Button>
      </div>

      {editing && (
        <div className="border-t border-zinc-200 bg-zinc-50/60 px-5 py-4 dark:border-zinc-800 dark:bg-zinc-900/40">
          <RolePicker scope={policy.scope} selected={draft} onChange={setDraft} />
          <div className="mt-3 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditing(false)} className="h-8 text-xs">
              Cancel
            </Button>
            <Button
              variant="brand"
              disabled={draft.length === 0}
              onClick={() => {
                updateGroupPolicy(groupId, policy.id, draft);
                setEditing(false);
                onChange();
              }}
              className="h-8 text-xs"
            >
              Save roles
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
