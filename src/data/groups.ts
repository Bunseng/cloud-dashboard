/* ------------------------------------------------------------------ *
 * Groups — account-level access management, reached from the Sidebar's
 * "Manage" section. A Group is a named bundle of members (invited by
 * Cloud ID) sharing one set of resource permissions, so granting five
 * teammates the same access is "add them to a Group" instead of five
 * separate one-off grants.
 *
 * No real backend — GROUPS is a module-level mutable array (not React
 * state) so edits made from a Group's detail page (rename, delete,
 * add/remove member, change permissions) are still there if you
 * navigate back to the list, the same way a real API's writes would
 * be. Each page still keeps its own local `useState` for rendering;
 * it's just seeded from — and, through the helpers below, written
 * back to — this shared array instead of a throwaway per-mount copy.
 * ------------------------------------------------------------------ */

export interface CloudUser {
  cloudId: string;
  name: string;
  email: string;
}

/* The people you can invite into a Group — every account on Cloud+,
   looked up by Cloud ID rather than typed free-text so a Group can
   only ever contain real accounts. */
export const CLOUD_USERS: CloudUser[] = [
  { cloudId: "CLD-10234", name: "Sokha Ren", email: "sokha.ren@sabay.com" },
  { cloudId: "CLD-10235", name: "Bunseng Sorn", email: "sorn.bunseng@sabay.com" },
  { cloudId: "CLD-10236", name: "Dara Chan", email: "dara.chan@sabay.com" },
  { cloudId: "CLD-10237", name: "Sreymom Lim", email: "sreymom.lim@sabay.com" },
  { cloudId: "CLD-10238", name: "Vichet Ouk", email: "vichet.ouk@sabay.com" },
  { cloudId: "CLD-10239", name: "Channary Sok", email: "channary.sok@sabay.com" },
];


/* GROUPS is a plain mutable array, which React can't see changing.
   Anything that edits it bumps this counter and tells its listeners,
   so a view derived from the array — "which groups am I in", "what
   do they grant" — refreshes the moment a member or policy changes
   rather than waiting for some unrelated re-render. */
let groupsVersion = 0;
const groupListeners = new Set<() => void>();

export function subscribeGroups(fn: () => void) {
  groupListeners.add(fn);
  return () => {
    groupListeners.delete(fn);
  };
}

export function groupsSnapshot() {
  return groupsVersion;
}

function notifyGroups() {
  groupsVersion += 1;
  for (const fn of groupListeners) fn();
}

export type GroupRole = "Owner" | "Admin" | "Member";
export const GROUP_ROLES: GroupRole[] = ["Owner", "Admin", "Member"];

export interface GroupMember extends CloudUser {
  role: GroupRole;
}

/* One access level per resource — "No Access" hides the resource from
   the group entirely, "Admin" additionally covers destructive actions
   (delete/resize) that "Read & Write" doesn't. */
export type PermissionLevel = "No Access" | "Read Only" | "Read & Write" | "Admin";
export const PERMISSION_LEVELS: PermissionLevel[] = [
  "No Access",
  "Read Only",
  "Read & Write",
  "Admin",
];

export type PermissionResourceKey = "storage" | "runapp" | "database" | "vps" | "billing";

export const PERMISSION_RESOURCES: { key: PermissionResourceKey; label: string; description: string }[] = [
  { key: "storage", label: "Storage", description: "Buckets and sub-user access keys." },
  { key: "runapp", label: "Run App", description: "Stacks, services, and their deploys." },
  { key: "database", label: "Database", description: "Instances, connections, and IP whitelist." },
  { key: "vps", label: "VPS", description: "Servers and their consoles." },
  { key: "billing", label: "Billing", description: "Invoices, wallet, and plan changes." },
];

export type GroupPermissions = Record<PermissionResourceKey, PermissionLevel>;

export const DEFAULT_PERMISSIONS: GroupPermissions = {
  storage: "No Access",
  runapp: "No Access",
  database: "No Access",
  vps: "No Access",
  billing: "No Access",
};

/* ------------------------------------------------------------------ *
 * Permission policies — what a group may do, stated one decision at a
 * time instead of one level per service.
 *
 * Each policy is a sentence: *in this scope*, *on these resources*,
 * *these roles*. Scope is a project (everything in it) or one service
 * inside it; a group can hold several policies, so "admin on this
 * project's VPS, read-only on everything else" is two rows rather than
 * a compromise in one.
 * ------------------------------------------------------------------ */

export interface PermissionPolicy {
  id: string;
  projectId: string;
  /** "project" for the whole project, or the service key it's narrowed to. */
  scope: "project" | PermissionResourceKey;
  /** Resource this applies to within the scope — undefined means all of them. */
  appliesTo?: string;
  roleIds: string[];
}

let nextPolicyId = 1;
export function makePolicyId() {
  return `pol-${Date.now()}-${nextPolicyId++}`;
}

export interface Group {
  id: string;
  name: string;
  /* How it's drawn wherever it appears — a kbach icon and a background
     colour. Both optional: an organization nobody has styled falls
     back to its initial, which is still better than nothing. */
  iconId?: string;
  colorId?: string;
  members: GroupMember[];
  // The group's access, as a list of policies. The per-resource levels
  // below predate this and are kept only so older screens still read.
  policies: PermissionPolicy[];
  // Billing is account-level, not tied to any one Project, so it lives
  // here rather than in `projectPermissions` below.
  permissions: GroupPermissions;
  // Storage/Run App/Database/VPS access is granted per Project — a group
  // might administer VPS on "web-frontend" but have no access at all on
  // "worker-queue". Keyed by Project id; a project with no entry here
  // reads as DEFAULT_PERMISSIONS (no access to anything yet).
  projectPermissions: Record<string, GroupPermissions>;
}

let nextGroupId = 1;
function makeGroupId() {
  return `grp-${Date.now()}-${nextGroupId++}`;
}

export const GROUPS: Group[] = [
  {
    id: "grp-devops",
    name: "DevOps Team",
    iconId: "kbach-16",
    colorId: "blue",
    members: [
      { ...CLOUD_USERS[0], role: "Owner" },
      { ...CLOUD_USERS[2], role: "Member" },
    ],
    policies: [
      {
        id: "pol-seed-1",
        projectId: "proj-web",
        scope: "project",
        roleIds: ["project-admin-read", "obs-metrics", "obs-activity"],
      },
      {
        id: "pol-seed-2",
        projectId: "proj-worker",
        scope: "vps",
        roleIds: ["vps-admin", "vps-power", "vps-console", "vps-snapshot-admin"],
      },
    ],
    permissions: { ...DEFAULT_PERMISSIONS },
    projectPermissions: {
      "proj-web": { ...DEFAULT_PERMISSIONS, storage: "Read & Write", runapp: "Admin" },
      "proj-api": { ...DEFAULT_PERMISSIONS, runapp: "Admin", database: "Read & Write" },
      "proj-worker": { ...DEFAULT_PERMISSIONS, database: "Read & Write", vps: "Admin" },
    },
  },
  /* A group that reaches two services and no more — the shape most
     real groups have, and the one that makes the nav filter visible:
     Storage and Database appear, Run App and VPS don't. */
  {
    id: "grp-data",
    name: "Data Platform",
    iconId: "kbach-11",
    colorId: "emerald",
    members: [
      { ...CLOUD_USERS[3], role: "Owner" },
      { ...CLOUD_USERS[1], role: "Member" },
    ],
    policies: [
      {
        id: "pol-seed-3",
        projectId: "proj-web",
        scope: "storage",
        roleIds: ["storage-admin", "object-write", "access-key-admin"],
      },
      {
        id: "pol-seed-4",
        projectId: "proj-web",
        scope: "database",
        roleIds: ["db-read", "db-backup-admin", "db-connection"],
      },
    ],
    permissions: { ...DEFAULT_PERMISSIONS },
    projectPermissions: {
      "proj-web": { ...DEFAULT_PERMISSIONS, storage: "Admin", database: "Read & Write" },
    },
  },
  {
    id: "grp-finance",
    name: "Finance",
    iconId: "kbach-36",
    colorId: "violet",
    members: [{ ...CLOUD_USERS[1], role: "Admin" }],
    policies: [],
    permissions: { ...DEFAULT_PERMISSIONS, billing: "Read Only" },
    projectPermissions: {},
  },
];

export function createGroup(
  name: string,
  permissions: GroupPermissions = { ...DEFAULT_PERMISSIONS },
  projectPermissions: Record<string, GroupPermissions> = {}
): Group {
  /* You're in the group you just made — as its Owner. A group you
     created but aren't a member of can't be acted as, can't be left,
     and reads as someone else's. */
  const self = CLOUD_USERS.find((u) => u.cloudId === CURRENT_CLOUD_ID);
  const group: Group = {
    id: makeGroupId(),
    name,
    members: self ? [{ ...self, role: "Owner" }] : [],
    policies: [],
    permissions: { ...permissions },
    projectPermissions: { ...projectPermissions },
  };
  GROUPS.push(group);
  notifyGroups();
  return group;
}

export function deleteGroup(id: string) {
  const i = GROUPS.findIndex((g) => g.id === id);
  if (i !== -1) GROUPS.splice(i, 1);
  notifyGroups();
}

export function renameGroup(id: string, name: string) {
  const group = GROUPS.find((g) => g.id === id);
  if (group) group.name = name;
  notifyGroups();
}

export function setGroupAppearance(id: string, iconId?: string, colorId?: string) {
  const group = GROUPS.find((g) => g.id === id);
  if (!group) return;
  group.iconId = iconId;
  group.colorId = colorId;
  notifyGroups();
}

export function addGroupMember(id: string, cloudId: string, role: GroupRole) {
  const group = GROUPS.find((g) => g.id === id);
  const user = CLOUD_USERS.find((u) => u.cloudId === cloudId);
  if (!group || !user || group.members.some((m) => m.cloudId === cloudId)) return;
  group.members.push({ ...user, role });
  notifyGroups();
}

export function removeGroupMember(id: string, cloudId: string) {
  const group = GROUPS.find((g) => g.id === id);
  if (!group) return;
  group.members = group.members.filter((m) => m.cloudId !== cloudId);
  notifyGroups();
}

export function setGroupMemberRole(id: string, cloudId: string, role: GroupRole) {
  const group = GROUPS.find((g) => g.id === id);
  const member = group?.members.find((m) => m.cloudId === cloudId);
  if (member) member.role = role;
  notifyGroups();
}

export function saveGroupPermissions(id: string, permissions: GroupPermissions) {
  const group = GROUPS.find((g) => g.id === id);
  if (group) group.permissions = { ...permissions };
}

export function saveGroupProjectPermissions(
  id: string,
  projectId: string,
  permissions: GroupPermissions
) {
  const group = GROUPS.find((g) => g.id === id);
  if (group) group.projectPermissions = { ...group.projectPermissions, [projectId]: { ...permissions } };
}

export function addGroupPolicy(groupId: string, policy: Omit<PermissionPolicy, "id">): PermissionPolicy | undefined {
  const group = GROUPS.find((g) => g.id === groupId);
  if (!group) return;
  const created: PermissionPolicy = { ...policy, id: makePolicyId() };
  group.policies.push(created);
  notifyGroups();
  return created;
}

export function removeGroupPolicy(groupId: string, policyId: string) {
  const group = GROUPS.find((g) => g.id === groupId);
  if (!group) return;
  group.policies = group.policies.filter((p) => p.id !== policyId);
  notifyGroups();
}

export function updateGroupPolicy(groupId: string, policyId: string, roleIds: string[]) {
  const policy = GROUPS.find((g) => g.id === groupId)?.policies.find((p) => p.id === policyId);
  if (policy) policy.roleIds = [...roleIds];
  notifyGroups();
}

// What the Groups list shows in one column: how many policies a group
// carries, which is the unit access is actually granted in now.
export function countGroupPolicies(group: Group): number {
  return group.policies.length;
}

/* ------------------------------------------------------------------ *
 * Invites — inviting someone no longer adds them straight to a Group's
 * member list; it creates a pending invite they have to accept first,
 * same as a real "you've been invited" flow. "You" are whichever
 * CLOUD_USERS entry matches this account, hardcoded since there's no
 * real auth/session here.
 * ------------------------------------------------------------------ */

export const CURRENT_CLOUD_ID = "CLD-10235";

/* The groups you can act as — the ones you were actually invited to
   and joined. You can't borrow a group you don't belong to, so this
   is what the Profile switcher offers, and it grows the moment an
   invite is accepted. */
export function groupsForUser(cloudId: string = CURRENT_CLOUD_ID): Group[] {
  return GROUPS.filter((g) => g.members.some((m) => m.cloudId === cloudId));
}

export interface GroupInvite {
  id: string;
  groupId: string;
  /** Where the invite was sent — the one thing always known about it. */
  email: string;
  /* Set only when the address already belongs to a Cloud+ account.
     An invite to someone who hasn't signed up yet is still a real
     invite; they just become a member after they create the account,
     which is why this can't be the thing an invite is keyed on. */
  cloudId?: string;
  role: GroupRole;
}

export function findUserByEmail(email: string): CloudUser | undefined {
  const needle = email.trim().toLowerCase();
  return CLOUD_USERS.find((u) => u.email.toLowerCase() === needle);
}

/** What a Cloud ID looks like, so a field can tell one from an email. */
export const CLOUD_ID_RE = /^CLD-\d{4,}$/i;

export function findUserByCloudId(cloudId: string): CloudUser | undefined {
  const needle = cloudId.trim().toLowerCase();
  return CLOUD_USERS.find((u) => u.cloudId.toLowerCase() === needle);
}

let nextInviteId = 1;
function makeInviteId() {
  return `inv-${Date.now()}-${nextInviteId++}`;
}

/* One sample invite waiting for "you" so the Invites tab isn't empty
   on first load. */
export const GROUP_INVITES: GroupInvite[] = [
  {
    id: "inv-seed-1",
    groupId: "grp-devops",
    email: CLOUD_USERS.find((u) => u.cloudId === CURRENT_CLOUD_ID)!.email,
    cloudId: CURRENT_CLOUD_ID,
    role: "Member",
  },
];

/* Invites don't carry a role: you're inviting a person into a group,
   and what the group may do is the group's own policies. Everyone
   joins as a Member; promoting one is a separate decision, made from
   the member list once they're actually in. */
export function inviteToGroup(groupId: string, email: string, role: GroupRole = "Member") {
  const trimmed = email.trim();
  const invite: GroupInvite = {
    id: makeInviteId(),
    groupId,
    email: trimmed,
    cloudId: findUserByEmail(trimmed)?.cloudId,
    role,
  };
  GROUP_INVITES.push(invite);
  return invite;
}

export function acceptInvite(inviteId: string) {
  const invite = GROUP_INVITES.find((i) => i.id === inviteId);
  if (!invite || !invite.cloudId) return;
  addGroupMember(invite.groupId, invite.cloudId, invite.role);
  const i = GROUP_INVITES.findIndex((inv) => inv.id === inviteId);
  if (i !== -1) GROUP_INVITES.splice(i, 1);
}

export function declineInvite(inviteId: string) {
  const i = GROUP_INVITES.findIndex((inv) => inv.id === inviteId);
  if (i !== -1) GROUP_INVITES.splice(i, 1);
}
