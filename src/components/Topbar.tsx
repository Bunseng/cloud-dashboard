import { useState, useSyncExternalStore } from "react";

import { BellRing } from "@/components/animate-ui/icons/bell-ring";
import { Check } from "@/components/animate-ui/icons/check";
import { Clapperboard } from "@/components/animate-ui/icons/clapperboard";
import { ChevronRight } from "@/components/animate-ui/icons/chevron-right";
import { Coins } from "@/components/animate-ui/icons/coins";
import { Gem } from "@/components/animate-ui/icons/gem";
import { Gift } from "@/components/animate-ui/icons/gift";
import { LogOut } from "@/components/animate-ui/icons/log-out";
import { PanelLeft } from "@/components/animate-ui/icons/panel-left";
import { Plus } from "@/components/animate-ui/icons/plus";
import { Receipt } from "@/components/animate-ui/icons/receipt";
import { Sun } from "@/components/animate-ui/icons/sun";
import { UserPlus } from "@/components/animate-ui/icons/user-plus";
import { UserRound } from "@/components/animate-ui/icons/user-round";
import { Wallet } from "@/components/animate-ui/icons/wallet";
import { ArrowLeftRight, ChevronDown, Search, UsersRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { RedeemDialog } from "@/components/RedeemDialog";
import { useAccountBalance } from "@/context/AccountBalanceContext";
import { AvatarArt } from "@/components/AvatarArt";
import { useAccess } from "@/context/AccessContext";
import {
  appearanceSnapshot,
  PROFILE_APPEARANCE,
  subscribeAppearance,
} from "@/data/appearance";
import { useFirstUser } from "@/firstusersrc/FirstUserContext";
import { DEFAULT_ACCOUNT } from "@/pages/ProfilePage";

/* ------------------------------------------------------------------ *
 * Top bar
 * ------------------------------------------------------------------ */

interface NotificationItem {
  id: string;
  title: string;
  time: string;
  read: boolean;
}

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: "n1",
    title: "Stack \"api-gateway\" is deploying.",
    time: "5 minutes ago",
    read: false,
  },
  {
    id: "n2",
    title: "Invoice for August is ready.",
    time: "2 hours ago",
    read: true,
  },
  {
    id: "n3",
    title: "VPS Instance 1 restarted successfully.",
    time: "Yesterday",
    read: true,
  },
];

export function Topbar({
  onToggleSidebar,
  dark,
  onToggleTheme,
  breadcrumb,
  onOpenBilling,
  onOpenPayment,
  onOpenTopUp,
  onOpenProfile,
  onOpenGroups,
  onOpenMedia,
  onLogOut,
}: {
  onToggleSidebar?: () => void;
  dark?: boolean;
  onToggleTheme?: () => void;
  breadcrumb: string[];
  onOpenBilling?: () => void;
  onOpenPayment?: () => void;
  onOpenTopUp?: () => void;
  onOpenProfile?: () => void;
  onOpenGroups?: () => void;
  onOpenMedia?: () => void;
  onLogOut?: () => void;
}) {
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
  const [logOutConfirmOpen, setLogOutConfirmOpen] = useState(false);
  const [redeemOpen, setRedeemOpen] = useState(false);
  const unreadCount = notifications.filter((n) => !n.read).length;
  const { isFirstUser, toggleFirstUser } = useFirstUser();
  const { khr, bg, creditKHR, creditBG } = useAccountBalance();
  const { groups, viewAsGroupId, viewAsGroup, setViewAsGroupId } = useAccess();
  /* Your own avatar is module state, so this subscribes to it the same
     way the organization list subscribes to GROUPS — pick an icon on
     Profile and the corner changes with it. */
  useSyncExternalStore(subscribeAppearance, appearanceSnapshot);
  const me = PROFILE_APPEARANCE;
  /* A filter only earns its space once the list is long enough to need
     one; below that it's a box between you and four names. */
  const [groupSearch, setGroupSearch] = useState("");
  /* The organization list is a side panel you ASK for, so its open
     state is ours, not Radix's. A submenu opens on hover by default,
     which meant the list ambushed anyone whose pointer crossed the
     profile row on the way to Log out. */
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const accountName = isFirstUser ? "New User" : DEFAULT_ACCOUNT.name;
  /* The corner only hints at other organizations when there is
     somewhere else to go. One organization means two identities and a
     menu that explains itself; a badge there would be decoration. */
  const otherIdentity = groups.find((g) => g.id !== viewAsGroupId) ?? null;
  const showOrgHint = groups.length > 1 && otherIdentity !== null;
  const groupSearchVisible = groups.length > 5;
  const groupQuery = groupSearch.trim().toLowerCase();
  const visibleGroups =
    groupSearchVisible && groupQuery
      ? groups.filter((g) => g.name.toLowerCase().includes(groupQuery))
      : groups;

  return (
    <header className="flex h-16 shrink-0 items-center gap-3 border-b border-zinc-200 bg-white pl-4 pr-9 dark:border-zinc-800 dark:bg-zinc-950">
      <Button
        variant="ghost"
        size="icon"
        onClick={onToggleSidebar}
        aria-label="Toggle sidebar"
        className="h-8 w-8 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
      >
        <PanelLeft className="h-4 w-4" animateOnHover animateOnTap />
      </Button>

      <Separator
        orientation="vertical"
        className="h-5 bg-zinc-200 dark:bg-zinc-800"
      />

      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm">
        {breadcrumb.map((crumb, i) => (
          <span key={crumb} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight className="h-3.5 w-3.5 text-zinc-400" animateOnView />}
            <span
              className={
                i === breadcrumb.length - 1
                  ? "text-zinc-600 dark:text-zinc-300"
                  : "text-zinc-500 dark:text-zinc-400"
              }
            >
              {crumb}
            </span>
          </span>
        ))}
      </nav>

      <div className="ml-auto flex items-center gap-3">
        {/* KHR + BG balance pills — an at-a-glance account summary that
            belongs up here (every screen sees it). Cancelling/resuming a
            subscription on the Billing page reloads/takes back its
            amount from the matching balance, so both need to stay live
            here rather than a frozen number. Clicking jumps to Payment,
            same as the Sidebar's own "Payment" row. */}
        <button
          type="button"
          onClick={onOpenPayment}
          className="flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-700 motion-safe:transition-colors hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C75BC]/40 dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-900"
        >
          <Coins className="h-3.5 w-3.5 text-amber-500" animateOnView />
          {khr.toLocaleString()}
          <span className="font-normal text-zinc-400 dark:text-zinc-500">KHR</span>
        </button>

        <button
          type="button"
          onClick={onOpenPayment}
          className="flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-700 motion-safe:transition-colors hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C75BC]/40 dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-900"
        >
          <Gem className="h-3.5 w-3.5 text-[#1C75BC] dark:text-[#6FA8D8]" animateOnView />
          {bg.toLocaleString()}
          <span className="font-normal text-zinc-400 dark:text-zinc-500">BG</span>
        </button>

        <Button
          variant="brand"
          onClick={onOpenTopUp}
          className="h-8 shrink-0 gap-1.5 px-3 text-xs"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2.5} animateOnHover animateOnTap />
          Top Up
        </Button>

        <Separator
          orientation="vertical"
          className="h-5 bg-zinc-200 dark:bg-zinc-800"
        />

        <div className="flex items-center gap-0.5">
          {/* Redeem is a once-in-a-while errand, not a number you read,
              so it sits with the other icon-sized utilities rather than
              taking a labelled slot between the balances. */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setRedeemOpen(true)}
            aria-label="Redeem a code"
            title="Redeem a code"
            className="h-8 w-8 rounded-lg text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
          >
            <Gift className="h-4 w-4" animateOnHover animateOnTap />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={onToggleTheme}
            aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
            className="h-8 w-8 rounded-lg text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
          >
            <Sun className="h-4 w-4" animateOnHover animateOnTap />
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
                className="relative h-8 w-8 rounded-lg text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
              >
                <BellRing className="h-4 w-4" animateOnHover animateOnTap />
                {unreadCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full border border-white bg-red-500 dark:border-zinc-950" />
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-[320px]">
              <div className="flex items-center justify-between gap-2 px-2 py-1.5">
                <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100">Notifications</p>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))}
                    className="text-xs font-medium text-[#1C75BC] hover:underline dark:text-[#6FA8D8]"
                  >
                    Mark all as read
                  </button>
                )}
              </div>
              <DropdownMenuSeparator />
              {notifications.length > 0 ? (
                notifications.map((n) => (
                  <DropdownMenuItem
                    key={n.id}
                    className="items-start gap-2.5 whitespace-normal"
                    onSelect={() =>
                      setNotifications((prev) =>
                        prev.map((item) => (item.id === n.id ? { ...item, read: true } : item))
                      )
                    }
                  >
                    <span
                      className={
                        "mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full " +
                        (n.read ? "bg-transparent" : "bg-[#1C75BC] dark:bg-[#6FA8D8]")
                      }
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] leading-snug text-zinc-700 dark:text-zinc-300">
                        {n.title}
                      </span>
                      <span className="mt-0.5 block text-xs text-zinc-400 dark:text-zinc-500">{n.time}</span>
                    </span>
                  </DropdownMenuItem>
                ))
              ) : (
                <p className="px-2 py-6 text-center text-[13px] text-zinc-500 dark:text-zinc-400">
                  You&apos;re all caught up.
                </p>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* The name is a label, not a control: it says whose screen
            this is, and reading it shouldn't look like something to
            press. Only the avatar opens the menu. */}
        <div className="flex items-center gap-2.5">
          <span className="hidden max-w-[150px] truncate text-sm font-semibold text-zinc-800 sm:block dark:text-zinc-100">
            {viewAsGroup ? viewAsGroup.name : accountName}
          </span>

          <DropdownMenu
            onOpenChange={(open) => {
              if (!open) setSwitcherOpen(false);
            }}
          >
            <DropdownMenuTrigger asChild>
              {/* The corner avatar is the one thing visible on every
                  screen, so it carries which identity is in use — an
                  organization's initial in its own colour, not yours.
                  Reading "CP" while looking at somebody else's services
                  is how you forget you're not yourself. */}
              <button
                type="button"
                aria-label={
                  viewAsGroup ? `Account menu · acting as ${viewAsGroup.name}` : "Account menu"
                }
                title={viewAsGroup ? `Acting as ${viewAsGroup.name}` : undefined}
                className="flex items-center gap-1 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C75BC]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-zinc-950"
              >
                <span
                  className={
                    "relative shrink-0 rounded-full " +
                    (viewAsGroup
                      ? "ring-2 ring-amber-400 ring-offset-2 ring-offset-white dark:ring-offset-zinc-950"
                      : "")
                  }
                >
                  <AvatarArt
                    iconId={viewAsGroup ? viewAsGroup.iconId : me.iconId}
                    colorId={viewAsGroup ? viewAsGroup.colorId : me.colorId}
                    fallback={viewAsGroup ? viewAsGroup.name.charAt(0).toUpperCase() : "CP"}
                    padding="26%"
                    className="h-8 w-8 rounded-full text-xs"
                  />
                  {/* Another organization's own face, sitting on the
                      avatar's lower corner — it says the same "there's
                      more than you here", but in the colour
                      and kbach of the place you'd switch to, which a
                      number can't. Hidden when there's only one, since
                      then the menu explains itself. */}
                  {showOrgHint && (
                    <span className="absolute -bottom-0.5 -right-0.5 z-10 block">
                      {/* The wrapper does the pinning: AvatarArt sets
                          `relative` on itself, and Tailwind emits that
                          rule after `absolute`, so an `absolute` passed
                          in through className quietly loses. */}
                      <AvatarArt
                        iconId={otherIdentity.iconId}
                        colorId={otherIdentity.colorId}
                        fallback={otherIdentity.name.charAt(0).toUpperCase()}
                        padding="16%"
                        className="h-[15px] w-[15px] rounded-full text-[8px] font-semibold leading-none text-white ring-[1.5px] ring-white dark:ring-zinc-950"
                      />
                    </span>
                  )}
                </span>

                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-[260px]">
              {/* Who you are now: a label, not a control. Reading it
                  shouldn't be able to change it. */}
              <div className="flex items-center gap-2.5 px-2 py-2">
                <AvatarArt
                  iconId={viewAsGroup ? viewAsGroup.iconId : me.iconId}
                  colorId={viewAsGroup ? viewAsGroup.colorId : me.colorId}
                  fallback={viewAsGroup ? viewAsGroup.name.charAt(0).toUpperCase() : "CP"}
                  padding="26%"
                  className="h-8 w-8 rounded-full text-[11px]"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-zinc-900 dark:text-zinc-100">
                    {viewAsGroup ? viewAsGroup.name : accountName}
                  </span>
                  <span className="block truncate text-xs font-normal text-zinc-500 dark:text-zinc-400">
                    {viewAsGroup
                      ? `${viewAsGroup.members.length} member${
                          viewAsGroup.members.length === 1 ? "" : "s"
                        } · organization`
                      : "cloudplus@sabay.com"}
                  </span>
                </span>
              </div>

              {/* Changing identity is its own deliberate act, so it gets
                  its own button under the profile. `open` is controlled
                  and onOpenChange ignored, which is what stops a hover
                  from opening the panel — only the click below does. */}
              <DropdownMenuSub open={switcherOpen} onOpenChange={() => {}}>
                <DropdownMenuSubTrigger
                  className="mx-1 mb-1 gap-2 px-2 py-2 text-[13px]"
                  onClick={(e) => {
                    e.preventDefault();
                    setSwitcherOpen((v) => !v);
                  }}
                  onPointerMove={(e) => e.preventDefault()}
                  onPointerLeave={(e) => e.preventDefault()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " " || e.key === "ArrowRight") {
                      e.preventDefault();
                      setSwitcherOpen(true);
                    }
                  }}
                >
                  <ArrowLeftRight className="h-4 w-4 shrink-0 text-zinc-500 dark:text-zinc-400" />
                  <span className="flex-1 truncate">Switch organization</span>
                </DropdownMenuSubTrigger>
                <DropdownMenuPortal>
                  <DropdownMenuSubContent className="w-[282px] p-0">
                    <p className="px-3 pb-1.5 pt-2.5 text-[11px] font-medium uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
                      Viewing as
                    </p>

                    {groupSearchVisible && (
                      <div className="mx-2 mb-1 flex items-center gap-2 rounded-md border border-zinc-200 px-2 py-1.5 dark:border-zinc-800">
                        <Search className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                        <Input
                          value={groupSearch}
                          onChange={(e) => setGroupSearch(e.target.value)}
                          /* Radix menus treat typing as type-ahead
                             navigation, which would steal every
                             keystroke from this box. */
                          onKeyDown={(e) => e.stopPropagation()}
                          placeholder="Search organizations..."
                          className="h-5 border-0 p-0 text-[13px] shadow-none focus-visible:ring-0"
                        />
                      </div>
                    )}

                    <div className="max-h-[320px] overflow-y-auto p-1">
                      {/* You're always offered, and never filtered out —
                          losing the way back to your own access behind a
                          search term would be the one unforgivable bug
                          in this menu. */}
                      <DropdownMenuItem
                        onSelect={() => setViewAsGroupId(null)}
                        className="gap-3 px-2 py-2"
                      >
                        <AvatarArt
                          iconId={me.iconId}
                          colorId={me.colorId}
                          fallback="CP"
                          padding="26%"
                          className="h-8 w-8 rounded-full text-[11px]"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                            {accountName}
                          </span>
                          <span className="block truncate text-[11.5px] text-zinc-500 dark:text-zinc-400">
                            Your own account · everything
                          </span>
                        </span>
                        {!viewAsGroup && (
                          <Check className="h-4 w-4 shrink-0 text-[#1C75BC] dark:text-[#6FA8D8]" />
                        )}
                      </DropdownMenuItem>

                      {visibleGroups.map((group) => {
                        return (
                          <DropdownMenuItem
                            key={group.id}
                            onSelect={() => setViewAsGroupId(group.id)}
                            className="gap-3 px-2 py-2"
                          >
                            <AvatarArt
                              iconId={group.iconId}
                              colorId={group.colorId}
                              fallback={group.name.charAt(0).toUpperCase()}
                              padding="26%"
                              className="h-8 w-8 rounded-full text-[11px]"
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                                {group.name}
                              </span>
                              <span className="block truncate text-[11.5px] text-zinc-500 dark:text-zinc-400">
                                {group.members.length} member
                                {group.members.length === 1 ? "" : "s"}
                              </span>
                            </span>
                            {group.id === viewAsGroupId && (
                              <Check className="h-4 w-4 shrink-0 text-[#1C75BC] dark:text-[#6FA8D8]" />
                            )}
                          </DropdownMenuItem>
                        );
                      })}

                      {/* Both empty states say which emptiness this is:
                          no groups at all, or none matching what you
                          typed. */}
                      {groups.length === 0 && (
                        <p className="px-2 py-3 text-center text-[12px] text-zinc-400 dark:text-zinc-500">
                          You&apos;re not in any organization yet. Accept an invite under Organization.
                        </p>
                      )}
                      {groups.length > 0 && visibleGroups.length === 0 && (
                        <p className="px-2 py-3 text-center text-[12px] text-zinc-400 dark:text-zinc-500">
                          No organization matches &ldquo;{groupSearch.trim()}&rdquo;.
                        </p>
                      )}
                    </div>

                    {groups.length > 0 && (
                      <>
                        <DropdownMenuSeparator className="my-0" />
                        <div className="p-1">
                          <DropdownMenuItem
                            onSelect={() => onOpenGroups?.()}
                            className="gap-2 text-[#1C75BC] focus:text-[#1C75BC] dark:text-[#6FA8D8] dark:focus:text-[#6FA8D8]"
                          >
                            <UsersRound className="h-4 w-4 shrink-0" />
                            <span className="flex-1 truncate">Manage organizations</span>
                          </DropdownMenuItem>
                        </div>
                      </>
                    )}
                  </DropdownMenuSubContent>
                </DropdownMenuPortal>
              </DropdownMenuSub>

              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => onOpenProfile?.()}>
                <UserRound className="h-4 w-4" />
                Profile
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => onOpenMedia?.()}>
                <Clapperboard className="h-4 w-4" />
                Media
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => onOpenBilling?.()}>
                <Receipt className="h-4 w-4" />
                Billing Subscription
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => onOpenPayment?.()}>
                <Wallet className="h-4 w-4" />
                Payment
              </DropdownMenuItem>
              {/* Demo-only toggle: previews the dashboard exactly as a
                  brand-new account sees it (no subscriptions, no
                  services) — every page reads this from FirstUserContext.
                  Kept open on select (preventDefault) so it's quick to
                  flip back and forth without reopening the menu. */}
              <DropdownMenuItem
                onSelect={(e) => {
                  e.preventDefault();
                  toggleFirstUser();
                }}
              >
                <UserPlus className="h-4 w-4" />
                First User
                {isFirstUser && <Check className="ml-auto h-4 w-4 text-[#1C75BC] dark:text-[#6FA8D8]" />}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => setLogOutConfirmOpen(true)}>
                <LogOut className="h-4 w-4" />
                Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <RedeemDialog
        open={redeemOpen}
        onOpenChange={setRedeemOpen}
        onRedeem={(amount, _code, currency) =>
          currency === "BG" ? creditBG(amount) : creditKHR(amount)
        }
      />

      <ConfirmDialog
        open={logOutConfirmOpen}
        onOpenChange={setLogOutConfirmOpen}
        title="Log out?"
        description="You'll need to sign back in to access your dashboard."
        confirmLabel="Log out"
        variant="destructive"
        onConfirm={() => onLogOut?.()}
      />
    </header>
  );
}
