import type { PermissionResourceKey } from "./groups";

/* ------------------------------------------------------------------ *
 * The role catalogue a permission policy is built from.
 *
 * A policy answers three questions in order — *where* (scope), *on
 * which resources* (applies to), and *what may be done there* (roles).
 * Scope is a project or one service inside it: picking the project
 * means the whole thing, so every group below is on offer; picking a
 * single service narrows the catalogue to that service's own roles
 * plus the ones that read across all of them.
 *
 * Roles are deliberately small and single-purpose. Granting "VPS
 * Admin" and granting "Power Control" are different decisions, and a
 * list of toggles says which was made far more plainly than one
 * four-step level per service ever did.
 * ------------------------------------------------------------------ */

/** A policy is scoped either to a whole project or to one of its services. */
export type PolicyScopeKind = "project" | PermissionResourceKey;

export interface PermissionRole {
  id: string;
  name: string;
  description: string;
}

export interface PermissionRoleGroup {
  id: string;
  label: string;
  /* Which scopes this group appears under. "project" means it only
     makes sense account-wide on the project (billing, memberships);
     a service key means it belongs to that service. */
  scopes: PolicyScopeKind[];
  roles: PermissionRole[];
}

export const PERMISSION_ROLE_GROUPS: PermissionRoleGroup[] = [
  {
    id: "overall",
    label: "Overall roles",
    scopes: ["project"],
    roles: [
      {
        id: "project-super-admin",
        name: "Super Administrator — All Privileges",
        description:
          "Can change any setting in this project, buy services, update billing, and manage organization membership — including revoking other Super Administrators.",
      },
      {
        id: "project-admin",
        name: "Administrator",
        description:
          "Full access to the project and its subscriptions. Cannot manage organization membership or the billing profile.",
      },
      {
        id: "project-admin-read",
        name: "Administrator Read Only",
        description: "Can see the whole project, and change nothing in it.",
      },
      {
        id: "project-minimal",
        name: "Minimal Project Access",
        description: "Can see that the project exists, and nothing inside it.",
      },
      {
        id: "billing-admin",
        name: "Billing",
        description: "Can edit the billing profile, subscriptions, and top up the wallet.",
      },
      {
        id: "billing-read",
        name: "Billing Read",
        description: "Can view invoices, subscriptions, usage, and rate plans.",
      },
      {
        id: "api-tokens",
        name: "API Token Provisioning",
        description: "Can create and revoke API tokens owned by the member.",
      },
      {
        id: "group-admin",
        name: "Organization Membership Admin",
        description: "Can invite and remove members, and edit this organization's policies.",
      },
      {
        id: "audit-read",
        name: "Audit Logs Read",
        description: "Can read the activity trail for everything in the project.",
      },
    ],
  },
  {
    id: "storage",
    label: "Storage",
    scopes: ["project", "storage"],
    roles: [
      { id: "storage-admin", name: "Storage Admin", description: "Full control of buckets, objects, and access keys." },
      { id: "storage-read", name: "Storage Read", description: "Can list buckets and download objects." },
      { id: "bucket-create", name: "Bucket Create", description: "Can create new buckets, but not delete existing ones." },
      { id: "bucket-delete", name: "Bucket Delete", description: "Can delete a bucket and everything in it." },
      { id: "object-write", name: "Object Write", description: "Can upload, overwrite, and delete objects." },
      { id: "access-key-admin", name: "Access Key Admin", description: "Can issue and revoke sub-user access keys." },
      { id: "public-link-admin", name: "Public Link Admin", description: "Can make objects public and manage share links." },
    ],
  },
  {
    id: "runapp",
    label: "Run App",
    scopes: ["project", "runapp"],
    roles: [
      { id: "runapp-admin", name: "Run App Admin", description: "Full control of stacks, services, and their settings." },
      { id: "runapp-read", name: "Run App Read", description: "Can view stacks, services, and their current state." },
      { id: "runapp-deploy", name: "Deploy", description: "Can ship a new version and roll one back." },
      { id: "runapp-scale", name: "Service Scale", description: "Can change replica counts and resource limits." },
      { id: "runapp-env", name: "Environment Variables Admin", description: "Can read and change env vars and secrets." },
      { id: "runapp-logs", name: "Logs Read", description: "Can stream and search service logs." },
      { id: "runapp-domain", name: "Domain Admin", description: "Can attach custom domains and manage certificates." },
    ],
  },
  {
    id: "database",
    label: "Database",
    scopes: ["project", "database"],
    roles: [
      { id: "db-admin", name: "Database Admin", description: "Full control of instances, backups, and access." },
      { id: "db-read", name: "Database Read", description: "Can view instances and their metrics." },
      { id: "db-create", name: "Instance Create", description: "Can create new database instances." },
      { id: "db-delete", name: "Instance Delete", description: "Can permanently delete an instance." },
      { id: "db-backup-admin", name: "Backup Admin", description: "Can take, schedule, and delete backups." },
      { id: "db-restore", name: "Backup Restore", description: "Can restore an instance from a backup." },
      { id: "db-connection", name: "Connection String Read", description: "Can reveal credentials and connection strings." },
      { id: "db-whitelist", name: "IP Whitelist Admin", description: "Can change which addresses may connect." },
    ],
  },
  {
    id: "vps",
    label: "VPS",
    scopes: ["project", "vps"],
    roles: [
      { id: "vps-admin", name: "VPS Admin", description: "Full control of servers, snapshots, keys, and addresses." },
      { id: "vps-read", name: "VPS Read", description: "Can view servers and their status." },
      { id: "vps-power", name: "Power Control", description: "Can start, stop, and restart a server." },
      { id: "vps-console", name: "Web Console", description: "Can open a root shell on the server." },
      { id: "vps-rebuild", name: "Rebuild & Resize", description: "Can reinstall the OS and change the plan." },
      { id: "vps-snapshot-admin", name: "Snapshot Admin", description: "Can take and delete snapshots." },
      { id: "vps-snapshot-restore", name: "Snapshot Restore", description: "Can roll a server back to a snapshot." },
      { id: "vps-ssh-admin", name: "SSH Key Admin", description: "Can add and remove authorized keys." },
      { id: "vps-ip-admin", name: "IP Address Admin", description: "Can buy addresses, and add or replace a server's own." },
      { id: "vps-monitoring", name: "Monitoring Read", description: "Can read CPU, memory, disk, and network metrics." },
    ],
  },
  {
    id: "observability",
    label: "Analytics & Logs",
    scopes: ["project", "storage", "runapp", "database", "vps"],
    roles: [
      { id: "obs-metrics", name: "Metrics Read", description: "Can read usage and performance charts." },
      { id: "obs-alerts", name: "Alerts Admin", description: "Can create and change alert rules and their recipients." },
      { id: "obs-activity", name: "Activity Log Read", description: "Can read what changed, when, and who changed it." },
    ],
  },
];

/** The groups a given scope offers — the whole catalogue for a project,
    that service's own roles plus the cross-service ones for a service. */
export function roleGroupsForScope(scope: PolicyScopeKind): PermissionRoleGroup[] {
  return PERMISSION_ROLE_GROUPS.filter((g) => g.scopes.includes(scope));
}

export function findPermissionRole(id: string): PermissionRole | undefined {
  for (const group of PERMISSION_ROLE_GROUPS) {
    const role = group.roles.find((r) => r.id === id);
    if (role) return role;
  }
  return undefined;
}
