import { useState } from "react";

import { PILL_TABS_LIST_CLASS, PILL_TAB_TRIGGER_CLASS } from "../../components/atoms";
import { ResourceListView } from "../../components/ResourceListView";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  acceptInvite,
  countGroupPolicies,
  CURRENT_CLOUD_ID,
  declineInvite,
  deleteGroup,
  GROUP_INVITES,
  GROUPS,
  groupsForUser,
  type Group,
  type GroupInvite,
} from "../../data/groups";

/* ------------------------------------------------------------------ *
 * Organization list — Sidebar "Manage" → Organization. One row each,
 * showing how many members it has and how much it's been granted
 * access to, so you can tell a stale one apart from a real one
 * without opening it. "View Detail" drops into its Members /
 * Permission / Settings tabs; "Create Organization" asks for a name.
 * ------------------------------------------------------------------ */

const GROUP_COLUMNS = [
  {
    key: "name",
    header: "Organization Name",
    className: "w-[260px] font-medium text-zinc-900 dark:text-zinc-100",
  },
  {
    key: "members",
    header: "Members",
    render: (row: Group) => `${row.members.length} member${row.members.length === 1 ? "" : "s"}`,
  },
  {
    key: "role",
    header: "Your role",
    /* An organization you were invited into isn't one you run. Saying
       which it is here means the missing Delete on the row reads as a
       rule rather than a bug. */
    render: (row: Group) => {
      // Every row here is one you've joined, so there's always a role.
      const me = row.members.find((m) => m.cloudId === CURRENT_CLOUD_ID);
      if (!me) return "—";
      return me.role === "Member" ? "Member · read only" : me.role;
    },
  },
  {
    key: "permissions",
    header: "Access",
    render: (row: Group) => {
      const count = countGroupPolicies(row);
      return count === 0 ? "No access granted" : `${count} polic${count === 1 ? "y" : "ies"}`;
    },
  },
];

function InvitesTab({
  invites,
  onChange,
}: {
  invites: GroupInvite[];
  onChange: () => void;
}) {
  if (invites.length === 0) {
    return (
      <p className="mt-6 text-sm text-zinc-500 dark:text-zinc-400">
        No pending invites. When an organization invites you, it shows up here.
      </p>
    );
  }

  return (
    <div className="mt-4 divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
      {invites.map((invite) => {
        const group = GROUPS.find((g) => g.id === invite.groupId);
        return (
          <div key={invite.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                {group?.name ?? "Unknown organization"}
              </p>
              <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
                Invited to join this organization
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                className="h-8 text-sm"
                onClick={() => {
                  declineInvite(invite.id);
                  onChange();
                }}
              >
                Decline
              </Button>
              <Button
                variant="brand"
                className="h-8 text-sm"
                onClick={() => {
                  acceptInvite(invite.id);
                  onChange();
                }}
              >
                Accept
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function GroupsListPage({
  onViewGroup,
  onCreateOrganization,
}: {
  onViewGroup: (id: string) => void;
  onCreateOrganization: () => void;
}) {
  /* Re-seeds from the shared GROUPS/GROUP_INVITES arrays on every mount —
     Layout remounts this route on navigation, which is exactly when
     edits made elsewhere (rename/delete/members, a new invite sent to
     you) need to show up back here.

     Only the ones you've actually joined. An invite you haven't
     accepted belongs on the Invites tab, not in a list of things you
     can open, rename and delete — listing it there would show you an
     organization you're not in yet. */
  const [groups, setGroups] = useState<Group[]>(() => groupsForUser());
  const [invites, setInvites] = useState<GroupInvite[]>(() =>
    GROUP_INVITES.filter((i) => i.cloudId === CURRENT_CLOUD_ID)
  );
  const [tab, setTab] = useState("groups");

  function refreshInvites() {
    setInvites(GROUP_INVITES.filter((i) => i.cloudId === CURRENT_CLOUD_ID));
    setGroups(groupsForUser());
  }

  return (
    <div>
      <h1 className="text-[30px] font-bold leading-none tracking-[-0.02em] text-zinc-900 dark:text-zinc-50">
        Organization
      </h1>
      <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
        Bundle teammates into an Organization and grant the bundle one shared set
        of resource permissions, instead of inviting each person separately.
      </p>

      <Tabs value={tab} onValueChange={setTab} className="mt-5">
        <TabsList className={PILL_TABS_LIST_CLASS}>
          <TabsTrigger value="groups" className={PILL_TAB_TRIGGER_CLASS}>
            My Organizations
          </TabsTrigger>
          <TabsTrigger value="invites" className={PILL_TAB_TRIGGER_CLASS}>
            Invites
            {invites.length > 0 && (
              <span className="ml-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#1C75BC] px-1 text-[10px] font-semibold text-white">
                {invites.length}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="groups">
          <ResourceListView
            columns={GROUP_COLUMNS}
            rows={groups as unknown as { id: string; name: string; [key: string]: any }[]}
            createLabel="Create Organization"
            emptyTitle="No organizations yet"
            emptyDescription="Create an organization to invite teammates and grant them shared access."
            onViewDetail={(name) => {
              const group = groups.find((g) => g.name === name);
              if (group) onViewGroup(group.id);
            }}
            onCreate={onCreateOrganization}
            /* Only its Owners and Admins can delete one. A Member is
               a guest in somebody else's organization, however much
               access its policies happen to grant them — so the row
               has no Delete rather than one that would be refused. */
            canDelete={(row) => {
              const group = groups.find((g) => g.id === row.id);
              const me = group?.members.find((m) => m.cloudId === CURRENT_CLOUD_ID);
              return me?.role === "Owner" || me?.role === "Admin";
            }}
            onDelete={(row) => {
              deleteGroup(row.id as string);
              setGroups((prev) => prev.filter((g) => g.id !== row.id));
            }}
          />
        </TabsContent>

        <TabsContent value="invites">
          <InvitesTab invites={invites} onChange={refreshInvites} />
        </TabsContent>
      </Tabs>

    </div>
  );
}
