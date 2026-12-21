import { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";

import { Trash2 } from "@/components/animate-ui/icons/trash-2";
import { Button } from "@/components/ui/button";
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
  PERMISSION_RESOURCES,
  type PermissionPolicy,
  type PermissionResourceKey,
} from "../../data/groups";
import {
  PERMISSION_ROLE_GROUPS,
  roleGroupsForScope,
  type PermissionRoleGroup,
  type PolicyScopeKind,
} from "../../data/permissionRoles";
import { PROJECTS } from "../../data/projects";

/* ------------------------------------------------------------------ *
 * The permission-policy editor, with no opinion about what it's
 * editing permissions *for*.
 *
 * A policy is a sentence: *in this scope*, *on these resources*,
 * *these roles*. Groups were the first thing to need it; API tokens
 * are the second, and a token grants access the same way a group does,
 * so it should read and behave identically rather than keeping a
 * second, differently-shaped idea of permission alive next to it.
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

export function RolePicker({
  scope,
  selected,
  onChange,
  groups: groupsOverride,
}: {
  scope: PolicyScopeKind;
  selected: string[];
  /* A setState updater rather than a plain value: flipping two
     switches before React re-renders would otherwise have the second
     one write over the first from a stale list. */
  onChange: Dispatch<SetStateAction<string[]>>;
  /* The create form asks the project question and the per-service
     question separately, so it needs to show one slice of the
     catalogue at a time rather than everything the scope allows. */
  groups?: PermissionRoleGroup[];
}) {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<string[]>([]);
  const groups = groupsOverride ?? roleGroupsForScope(scope);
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
 * Create policy — project, then service, then role, then what they
 * may do in it.
 *
 * Three dropdowns on one line, in the order the decision is actually
 * made. The old form asked for a "scope" that was really two answers
 * glued together — every project crossed with every service in one
 * list that grew multiplicatively and made "web-frontend" and
 * "web-frontend · Storage" look like siblings when one contains the
 * other.
 *
 * The service is asked before the role because it narrows the
 * question: once you know this policy is about Storage, "what role"
 * has an obvious subject. The role still sets the project-wide
 * baseline, and the switches below read as additions to it.
 * ------------------------------------------------------------------ */

const OVERALL_GROUP = PERMISSION_ROLE_GROUPS.filter((g) => g.id === "overall");
const OVERALL_ROLES = OVERALL_GROUP.flatMap((g) => g.roles);

function serviceGroupsFor(feature: "all" | PermissionResourceKey): PermissionRoleGroup[] {
  const groups = feature === "all" ? roleGroupsForScope("project") : roleGroupsForScope(feature);
  return groups.filter((g) => g.id !== "overall");
}

export function CreatePolicyCard({
  subjectName,
  onCancel,
  onCreate,
}: {
  /** Whose access this is — a group's name, or a token's. */
  subjectName: string;
  onCancel: () => void;
  onCreate: (policy: Omit<PermissionPolicy, "id">) => void;
}) {
  const [projectId, setProjectId] = useState<string>("");
  const [projectRoleId, setProjectRoleId] = useState<string>("");
  const [feature, setFeature] = useState<"" | "all" | PermissionResourceKey>("");
  const [serviceRoleIds, setServiceRoleIds] = useState<string[]>([]);
  // Empty until a single feature is picked — "all" has no one resource
  // to point at.
  const [appliesTo, setAppliesTo] = useState<string>("all");

  const project = projectId ? PROJECTS.find((p) => p.id === projectId) : undefined;
  const resources =
    project && feature && feature !== "all" ? resourcesFor(project.name, feature) : [];

  function chooseProject(id: string) {
    setProjectId(id);
    // Everything to the right hangs off the project, so changing it
    // can't leave a half-answered form behind.
    setFeature("");
    setProjectRoleId("");
    setServiceRoleIds([]);
    setAppliesTo("all");
  }

  function chooseFeature(next: string) {
    setFeature(next as "all" | PermissionResourceKey);
    // The project role survives a change of service — it says how
    // much of the project they see, which the service doesn't bear
    // on. Only the per-service answers below are thrown away.
    setServiceRoleIds([]);
    setAppliesTo("all");
  }

  return (
    <div className="overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
      <div className="border-b border-zinc-200 bg-zinc-50 px-5 py-3 dark:border-zinc-800 dark:bg-zinc-900/60">
        <p className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">Create policy</p>
      </div>

      <div className="p-5">
        <div className="flex flex-wrap items-center gap-3">
          <Select value={projectId} onValueChange={chooseProject}>
            <SelectTrigger className="h-10 w-full max-w-[220px] text-[13px]">
              <SelectValue placeholder="Select a project..." />
            </SelectTrigger>
            <SelectContent>
              {PROJECTS.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Each dropdown waits for the one before it: a service on
              no project, or a role on no service, isn't a half-made
              choice — it's a meaningless one. */}
          <Select value={feature} onValueChange={chooseFeature} disabled={!project}>
            <SelectTrigger className="h-10 w-full max-w-[220px] text-[13px]">
              <SelectValue placeholder="Select a service..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All services</SelectItem>
              {/* A service the project doesn't run stays listed and
                  disabled: that VPS is absent here is information, and
                  hiding it only invites the question. */}
              {PERMISSION_RESOURCES.filter((r) => r.key !== "billing").map((r) => {
                const enabled = project?.services.includes(r.key) ?? false;
                return (
                  <SelectItem key={r.key} value={r.key} disabled={!enabled}>
                    {r.label}
                    {!enabled && " — not enabled"}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>

          <Select
            value={projectRoleId}
            onValueChange={setProjectRoleId}
            disabled={!feature}
          >
            <SelectTrigger className="h-10 w-full max-w-[260px] text-[13px]">
              <SelectValue placeholder="Select a role..." />
            </SelectTrigger>
            <SelectContent className="max-h-[360px]">
              {OVERALL_ROLES.map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  {r.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {feature && feature !== "all" && (
            <Select value={appliesTo} onValueChange={setAppliesTo}>
              <SelectTrigger className="h-10 w-full max-w-[300px] flex-1 text-[13px]">
                <SelectValue placeholder="Applies to..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All {SERVICE_LABEL[feature]} resources</SelectItem>
                {resources.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        {project && feature && projectRoleId ? (
          <>
            <p className="mt-3 text-[13px] text-zinc-500 dark:text-zinc-400">
              <span className="font-medium text-zinc-900 dark:text-zinc-100">{subjectName}</span>{" "}
              is{" "}
              <span className="font-medium text-zinc-900 dark:text-zinc-100">
                {OVERALL_ROLES.find((r) => r.id === projectRoleId)?.name}
              </span>{" "}
              on{" "}
              <span className="font-medium text-zinc-900 dark:text-zinc-100">{project.name}</span>.
              Add what they may do in{" "}
              {feature === "all" ? "each service" : SERVICE_LABEL[feature]}.
            </p>

            <div className="mt-4">
              <RolePicker
                scope={feature === "all" ? "project" : feature}
                groups={serviceGroupsFor(feature)}
                selected={serviceRoleIds}
                onChange={setServiceRoleIds}
              />
            </div>
          </>
        ) : (
          <div className="mt-4 flex items-center justify-center rounded-xl border border-zinc-200 px-4 py-14 dark:border-zinc-800">
            <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
              {!project
                ? "Select a project to begin."
                : !feature
                  ? "Select a service to set permissions for."
                  : "Select a role in the project."}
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
          disabled={!project || !projectRoleId || !feature}
          onClick={() => {
            if (!project || !feature) return;
            onCreate({
              projectId: project.id,
              scope: feature === "all" ? "project" : feature,
              appliesTo: feature === "all" || appliesTo === "all" ? undefined : appliesTo,
              // One list on the policy: the project baseline and the
              // service grants are the same kind of thing to everyone
              // reading it later.
              roleIds: [projectRoleId, ...serviceRoleIds],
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

/* A row opens in place to edit its roles — the same picker as creating
   one, so there's only ever one way to read a policy. */
export function PolicyRow({
  policy,
  onSaveRoles,
  onDelete,
}: {
  policy: PermissionPolicy;
  onSaveRoles: (roleIds: string[]) => void;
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
          <RolePicker
            scope={policy.scope}
            /* A policy made by the create form carries its project
               baseline alongside its service grants, so the editor
               offers both — otherwise the project roles would show in
               the count and be impossible to take away. */
            groups={[
              ...OVERALL_GROUP,
              ...roleGroupsForScope(policy.scope).filter((g) => g.id !== "overall"),
            ]}
            selected={draft}
            onChange={setDraft}
          />
          <div className="mt-3 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditing(false)} className="h-8 text-xs">
              Cancel
            </Button>
            <Button
              variant="brand"
              disabled={draft.length === 0}
              onClick={() => {
                onSaveRoles(draft);
                setEditing(false);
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
