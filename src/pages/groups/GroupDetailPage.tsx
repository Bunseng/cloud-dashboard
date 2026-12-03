import { useEffect, useState } from "react";
import { ChevronLeft } from "@/components/animate-ui/icons/chevron-left";
import { CircleCheck } from "@/components/animate-ui/icons/circle-check";
import { Plus } from "@/components/animate-ui/icons/plus";
import { Save } from "@/components/animate-ui/icons/save";
import { Trash2 } from "@/components/animate-ui/icons/trash-2";
import { UserPlus } from "@/components/animate-ui/icons/user-plus";
import { Users } from "@/components/animate-ui/icons/users";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { PILL_TABS_LIST_CLASS, PILL_TAB_TRIGGER_CLASS, SearchField } from "../../components/atoms";
import {
  CLOUD_USERS,
  declineInvite,
  findUserByEmail,
  findUserByCloudId,
  CLOUD_ID_RE,
  GROUP_INVITES,
  GROUPS,
  inviteToGroup,
  removeGroupMember,
  renameGroup,
  setGroupAppearance,
  type Group,
  type GroupRole,
} from "../../data/groups";
import { AppearancePicker } from "../../components/AppearancePicker";
import { AvatarArt } from "../../components/AvatarArt";
import { PermissionPoliciesTab } from "./GroupPermissionPolicies";

/* ------------------------------------------------------------------ *
 * Organization detail — Members / Permission policies / Settings, the
 * same three concerns any IAM-style group needs: who's in it, what it
 * can touch, and its own identity/lifecycle. Reuses the app's
 * existing Sheet-drawer (Invite User), pill Tabs, and ConfirmDialog
 * patterns rather than inventing new ones for this one page.
 * ------------------------------------------------------------------ */

const ROLE_TONE: Record<GroupRole, string> = {
  Owner: "text-[#1C75BC] dark:text-[#6FA8D8]",
  Admin: "text-emerald-600 dark:text-emerald-400",
  Member: "text-zinc-600 dark:text-zinc-400",
};

/* Invite User — right-side Drawer. One field takes either an email
   address or a Cloud ID, because which one you have to hand depends on
   who you're inviting: a colleague's address you already know, a
   Cloud ID someone pasted to you from their own account page.

   The two aren't symmetrical, and the field says so. An email that
   belongs to no account is still a real invite — they join once
   they've signed up. A Cloud ID that matches nothing is just a typo:
   there's no address to send anything to, so it can't be sent.

   Either way, when an account is found we name it, so a typo that
   happens to be well-formed is still caught before the invite goes. */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function InviteUserDrawer({
  open,
  onOpenChange,
  existingEmails,
  pendingEmails,
  onInvite,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingEmails: string[];
  pendingEmails: string[];
  onInvite: (email: string) => void;
}) {
  const [email, setEmail] = useState("");

  useEffect(() => {
    if (open) setEmail("");
  }, [open]);

  const trimmed = email.trim();
  const looksLikeCloudId = CLOUD_ID_RE.test(trimmed);
  const wellFormed = looksLikeCloudId || EMAIL_RE.test(trimmed);
  const matchedUser = looksLikeCloudId
    ? findUserByCloudId(trimmed)
    : wellFormed
    ? findUserByEmail(trimmed)
    : undefined;

  /* A Cloud ID is only ever a stand-in for the account's address —
     that's what the invite is sent to and keyed on, so the rest of
     the flow never has to know which one was typed. */
  const inviteEmail = matchedUser?.email ?? trimmed;
  const lower = inviteEmail.toLowerCase();

  // A Cloud ID that matches nothing can't be invited: there's no
  // address behind it to send to.
  const unknownCloudId = looksLikeCloudId && !matchedUser;
  const alreadyMember = existingEmails.some((e) => e.toLowerCase() === lower);
  const alreadyInvited = pendingEmails.some((e) => e.toLowerCase() === lower);
  const valid = wellFormed && !unknownCloudId && !alreadyMember && !alreadyInvited;

  function submit() {
    if (!valid) return;
    onInvite(inviteEmail);
    onOpenChange(false);
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Invite User</SheetTitle>
          <SheetDescription>
            Invite by email address or Cloud ID — they join this organization as
            a member once they accept it from their own Organization page, with
            whatever access its policies grant.
          </SheetDescription>
        </SheetHeader>

        <div className="mt-3 flex-1 space-y-5 overflow-y-auto">
          <div>
            <Label htmlFor="invite-email" className="text-zinc-900 dark:text-zinc-100">
              Email or Cloud ID<span className="ml-0.5 text-red-500">*</span>
            </Label>
            <Input
              id="invite-email"
              /* Not type="email" any more — the browser would reject a
                 Cloud ID as malformed before this field ever sees it. */
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com or CLD-10234"
              className="mt-2 text-[13px]"
            />
            {trimmed &&
              (!wellFormed ? (
                <p className="mt-2 text-xs text-red-500">
                  Enter an email address, or a Cloud ID like CLD-10234.
                </p>
              ) : unknownCloudId ? (
                <p className="mt-2 text-xs text-red-500">
                  No Cloud+ account has that ID. Check it with them, or invite
                  them by email instead.
                </p>
              ) : alreadyMember ? (
                <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">
                  {matchedUser?.name ?? trimmed} is already a member of this organization.
                </p>
              ) : alreadyInvited ? (
                <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">
                  An invite is already pending for this address.
                </p>
              ) : matchedUser ? (
                /* Naming the account behind the address is the whole
                   point of checking: a typo that's still a valid email
                   would otherwise sail straight through. */
                <div className="mt-2 flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 dark:border-emerald-900 dark:bg-emerald-950/30">
                  <CircleCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {matchedUser.name}
                    </p>
                    {/* Both identifiers, whichever one was typed —
                        the invite goes to the address, so it's shown
                        even when the Cloud ID is what you entered. */}
                    <p className="truncate text-[12px] text-zinc-500 dark:text-zinc-400">
                      <span className="font-mono">{matchedUser.cloudId}</span> ·{" "}
                      {matchedUser.email}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                  No Cloud+ account uses this address yet — they&apos;ll be asked to create
                  one, and join the group as soon as they do.
                </p>
              ))}
          </div>
        </div>

        <SheetFooter>
          <SheetClose asChild>
            <Button type="button" variant="outline" className="h-9 w-[164px] text-sm">
              Cancel
            </Button>
          </SheetClose>
          <Button
            type="button"
            variant="brand"
            disabled={!valid}
            onClick={submit}
            className="h-9 w-[164px] text-sm"
          >
            Send Invite
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

function MemberTab({ group, onChange }: { group: Group; onChange: () => void }) {
  const [search, setSearch] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<Group["members"][number] | null>(null);

  const pendingInvites = GROUP_INVITES.filter((i) => i.groupId === group.id);
  const visible = group.members.filter(
    (m) =>
      !search.trim() ||
      m.name.toLowerCase().includes(search.trim().toLowerCase()) ||
      m.cloudId.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div className="mt-5">
      <div className="flex items-center gap-2">
        <SearchField
          placeholder="Search members"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Button
          variant="brand"
          onClick={() => setInviteOpen(true)}
          className="h-9 shrink-0 gap-1.5 px-4 text-sm"
        >
          <UserPlus className="h-4 w-4" animateOnHover animateOnTap />
          Invite User
        </Button>
      </div>

      <div className="mt-4 rounded-lg border border-zinc-200 dark:border-zinc-800">
        <Table>
          <TableHeader>
            <TableRow className="border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/60">
              <TableHead className="text-[13px] text-zinc-500 dark:text-zinc-400">Name</TableHead>
              <TableHead className="text-[13px] text-zinc-500 dark:text-zinc-400">Cloud ID</TableHead>
              <TableHead className="text-[13px] text-zinc-500 dark:text-zinc-400">Email</TableHead>
              <TableHead className="text-[13px] text-zinc-500 dark:text-zinc-400">Role</TableHead>
              <TableHead className="text-right text-[13px] text-zinc-500 dark:text-zinc-400">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.length > 0 ? (
              visible.map((member) => (
                <TableRow key={member.cloudId}>
                  <TableCell className="font-medium text-zinc-900 dark:text-zinc-100">
                    {member.name}
                  </TableCell>
                  <TableCell className="font-mono text-[13px] text-zinc-600 dark:text-zinc-400">
                    {member.cloudId}
                  </TableCell>
                  <TableCell className="text-zinc-600 dark:text-zinc-400">{member.email}</TableCell>
                  <TableCell className={"font-medium " + ROLE_TONE[member.role]}>
                    {member.role}
                  </TableCell>
                  <TableCell className="text-right">
                    <button
                      type="button"
                      aria-label={`Remove ${member.name}`}
                      onClick={() => setRemoveTarget(member)}
                      className="text-red-500 hover:text-red-600 dark:text-red-400 dark:hover:text-red-300"
                    >
                      <Trash2 className="ml-auto h-4 w-4" animateOnHover animateOnTap />
                    </button>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={5} className="p-0">
                  <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                    <Users className="mb-3 h-10 w-10 text-zinc-300 dark:text-zinc-700" strokeWidth={1.5} animateOnView />
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      No members yet
                    </p>
                    <p className="mt-1 max-w-sm text-[13px] leading-snug text-zinc-500 dark:text-zinc-400">
                      Invite a teammate by their Cloud ID to add them to this organization.
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {pendingInvites.length > 0 && (
        <div className="mt-5">
          <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Pending Invites
          </p>
          <div className="mt-2 divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {pendingInvites.map((invite) => {
              const user = invite.cloudId
                ? CLOUD_USERS.find((u) => u.cloudId === invite.cloudId)
                : undefined;
              return (
                <div key={invite.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {user?.name ?? invite.email}
                    </p>
                    <p className="truncate text-[13px] text-zinc-500 dark:text-zinc-400">
                      {user ? `${invite.email} · ` : ""}
                      {user ? "Awaiting response" : "Waiting for them to sign up"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      declineInvite(invite.id);
                      onChange();
                    }}
                    className="text-[13px] font-medium text-red-500 hover:text-red-600 dark:text-red-400 dark:hover:text-red-300"
                  >
                    Cancel Invite
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <InviteUserDrawer
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        existingEmails={group.members.map((m) => m.email)}
        pendingEmails={pendingInvites.map((i) => i.email)}
        onInvite={(email) => {
          inviteToGroup(group.id, email);
          onChange();
        }}
      />

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onOpenChange={(o) => !o && setRemoveTarget(null)}
        title={`Remove ${removeTarget?.name}?`}
        description="They immediately lose whatever access this organization granted them."
        confirmLabel="Remove Member"
        variant="destructive"
        onConfirm={() => {
          if (removeTarget) {
            removeGroupMember(group.id, removeTarget.cloudId);
            onChange();
          }
          setRemoveTarget(null);
        }}
      />
    </div>
  );
}

function SettingTab({
  group,
  onChange,
  onDeleted,
}: {
  group: Group;
  onChange: () => void;
  onDeleted: () => void;
}) {
  const [name, setName] = useState(group.name);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const trimmed = name.trim();
  const dirty = trimmed !== group.name && trimmed.length > 0;

  return (
    <div className="mt-5 space-y-5">
      <Card>
        <CardTitle>Organization Name</CardTitle>
        <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
          Shown everywhere this organization is referenced.
        </p>
        <div className="mt-4 flex max-w-md items-center gap-3">
          <Input value={name} onChange={(e) => setName(e.target.value)} className="flex-1" />
          <Button
            variant="brand"
            disabled={!dirty}
            onClick={() => {
              renameGroup(group.id, trimmed);
              onChange();
            }}
            className="h-9 shrink-0 gap-1.5 px-4 text-sm"
          >
            <Save className="h-3.5 w-3.5" animateOnHover animateOnTap />
            Save
          </Button>
        </div>
      </Card>

      {/* Saved as you click rather than behind a Save button: there's
          nothing to get half-right, and seeing it applied is the whole
          point of choosing it. */}
      <Card>
        <CardTitle>Icon</CardTitle>
        <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
          How this organization is drawn in the switcher, the lists, and anywhere its members
          see it.
        </p>
        <div className="mt-4">
          <AppearancePicker
            name={group.name}
            iconId={group.iconId}
            colorId={group.colorId}
            onChange={(next) => {
              setGroupAppearance(group.id, next.iconId, next.colorId);
              onChange();
            }}
          />
        </div>
      </Card>

      <Card className="border-red-200 dark:border-red-900/40">
        <div className="flex items-center justify-between gap-3">
          <div>
            <CardTitle className="text-red-600 dark:text-red-400">Danger Zone</CardTitle>
            <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
              Deleting this organization removes every member&apos;s access granted
              through it. This can&apos;t be undone.
            </p>
          </div>
          <Button
            variant="destructive"
            onClick={() => setDeleteOpen(true)}
            className="h-9 shrink-0 text-sm"
          >
            Delete Organization
          </Button>
        </div>
      </Card>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete ${group.name}?`}
        description="This permanently deletes the organization and its permissions. This can't be undone."
        confirmLabel="Delete Organization"
        variant="destructive"
        onConfirm={onDeleted}
      />
    </div>
  );
}

export function GroupDetailPage({ groupId, onBack }: { groupId: string; onBack: () => void }) {
  // `version` just forces a re-render after a mutation — the helpers in
  // data/groups.ts write straight into the shared GROUPS array, so
  // re-reading it here (rather than keying/remounting the page, which
  // would also reset whichever tab you were on) is all that's needed
  // to pick the change up.
  const [, setVersion] = useState(0);
  const [tab, setTab] = useState("member");
  const group = GROUPS.find((g) => g.id === groupId);

  if (!group) {
    return (
      <div>
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 text-sm font-medium text-[#1C75BC] hover:underline dark:text-[#6FA8D8]"
        >
          <ChevronLeft className="h-4 w-4" animateOnHover animateOnTap />
          Back to Organization
        </button>
        <p className="mt-5 text-sm text-zinc-500 dark:text-zinc-400">
          This group no longer exists.
        </p>
      </div>
    );
  }

  function refresh() {
    setVersion((v) => v + 1);
  }

  return (
    <div>
      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-1.5 text-sm font-medium text-[#1C75BC] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C75BC]/40 dark:text-[#6FA8D8]"
      >
        <ChevronLeft className="h-4 w-4" animateOnHover animateOnTap />
        Back to Organization
      </button>

      <div className="mt-5 flex items-center gap-3.5">
        <AvatarArt
          iconId={group.iconId}
          colorId={group.colorId}
          fallback={group.name.charAt(0).toUpperCase()}
          className="h-11 w-11 rounded-xl text-lg"
        />
        <h1 className="min-w-0 truncate text-[30px] font-bold leading-none tracking-[-0.02em] text-zinc-900 dark:text-zinc-50">
          {group.name}
        </h1>
      </div>

      <Tabs value={tab} onValueChange={setTab} className="mt-5">
        <TabsList className={PILL_TABS_LIST_CLASS}>
          <TabsTrigger value="member" className={PILL_TAB_TRIGGER_CLASS}>
            Members
          </TabsTrigger>
          <TabsTrigger value="permission" className={PILL_TAB_TRIGGER_CLASS}>
            Permission policies
          </TabsTrigger>
          <TabsTrigger value="setting" className={PILL_TAB_TRIGGER_CLASS}>
            Settings
          </TabsTrigger>
        </TabsList>

        <TabsContent value="member">
          <MemberTab group={group} onChange={refresh} />
        </TabsContent>
        <TabsContent value="permission">
          <PermissionPoliciesTab group={group} onChange={refresh} />
        </TabsContent>
        <TabsContent value="setting">
          <SettingTab group={group} onChange={refresh} onDeleted={onBack} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
