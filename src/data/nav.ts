import type { ComponentType } from "react";

import { CreditCard } from "@/components/animate-ui/icons/credit-card";
import { Key } from "@/components/animate-ui/icons/key";
import { Receipt } from "@/components/animate-ui/icons/receipt";
import { Box } from "@/components/animate-ui/icons/box";
import { LayoutDashboard } from "@/components/animate-ui/icons/layout-dashboard";
import { Database } from "@/components/animate-ui/icons/database";
import { House } from "@/components/animate-ui/icons/house";
import { Server } from "@/components/animate-ui/icons/server";
import { Layers } from "@/components/animate-ui/icons/layers";
import { Users } from "@/components/animate-ui/icons/users";
import { SettingsIcon } from "@/components/icons/SettingsIcon";

export type NavIconComponent = ComponentType<{
  className?: string;
  animate?: boolean;
  animateOnHover?: boolean;
  animateOnTap?: boolean;
  animateOnView?: boolean;
  loop?: boolean;
}>;

/* ------------------------------------------------------------------ *
 * Nav data
 * ------------------------------------------------------------------ */

export interface NavItem {
  id: string;
  label: string;
  icon: NavIconComponent;
}

export interface AccountBalance {
  khr: number;
  bg: number;
}

export type FeatureId = "storage" | "runapp" | "database" | "vps";

export interface Feature {
  id: FeatureId;
  icon: NavIconComponent;
  navLabel: string;
  tabLabel: string;
  pageTitle: string;
  resourceLabel: string;
  resourceListLabel: string;
  newAction: string | null;
  multiSubscription?: boolean;
  // Extra sidebar rows under this Feature's group, alongside its main
  // resource list (e.g. VPS's "Snapshots", next to "Instances") — each
  // is its own top-level route rather than a child of any one instance.
  secondaryNav?: { label: string; path: string }[];
}

/* The one row that sits above every group label. Home isn't scoped to
   the project picked below it — it's the way back out of whatever
   you're in — so it reads wrong as a member of the Project list. */
export const HOME_NAV: NavItem[] = [{ id: "home", label: "Home", icon: House }];

/* Rows that belong to the project chosen in the switcher above them:
   Dashboard reads that project's services, and Billing Subscription is
   what you pay for them. Billing used to sit under Manage with the
   account-level pages, which buried it — a subscription is something
   you hold per project, so it belongs next to the project. */
export const PROJECT_NAV: NavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "billing", label: "Billing Subscription", icon: Receipt },
];

/* Sidebar's "Manage" items — account-level pages that aren't tied to
   one project or one service. Payment (saved cards, Business Gold
   bonus, top up — formerly "Wallet") is the account's money; Billing
   Subscription moved up to PROJECT_NAV because what you're subscribed
   to is a property of the project, not of the account. */
export const MANAGE_NAV: NavItem[] = [
  { id: "payment", label: "Payment", icon: CreditCard },
  { id: "api-tokens", label: "API Tokens", icon: Key },
  { id: "groups", label: "Organization", icon: Users },
  /* Last, and deliberately ungated: Settings holds preferences about
     this browser, not about the organization, so there is nothing in it
     an access policy would want to withhold. */
  { id: "settings", label: "Settings", icon: SettingsIcon },
];

/* One account balance, read by both the Topbar pills and the Billing
   page's summary cards. */
export const ACCOUNT_BALANCE: AccountBalance = { khr: 100000, bg: 100000 };

/* Single source of truth for each Feature — the sidebar's Feature group,
   Dashboard's tab bar, and each Feature's own detail page all read from
   this one list instead of keeping separate, driftable label maps.
   `resourceListLabel` is the sidebar's resource-list child (e.g.
   "Buckets") — the only child each Feature group shows. */
export const FEATURES: Feature[] = [
  {
    id: "storage",
    icon: Box,
    navLabel: "Storage",
    tabLabel: "Storage",
    pageTitle: "Storage",
    resourceLabel: "Bucket",
    resourceListLabel: "Buckets",
    newAction: "Create Bucket",
  },
  {
    id: "runapp",
    icon: Layers,
    navLabel: "Run App",
    tabLabel: "RunApp",
    pageTitle: "Run App",
    resourceLabel: "Stack",
    resourceListLabel: "Stacks",
    newAction: null,
    // Unlike Storage (one account, one plan), you can run several Run App
    // / Database subscriptions side by side — each its own instance with
    // its own plan — so these get a list instead of a single summary.
    multiSubscription: true,
  },
  {
    id: "database",
    icon: Database,
    navLabel: "Database",
    tabLabel: "Database",
    pageTitle: "Databases",
    resourceLabel: "Database",
    resourceListLabel: "Databases",
    newAction: null,
    multiSubscription: true,
    secondaryNav: [{ label: "Backups", path: "/database/backups" }],
  },
  {
    id: "vps",
    icon: Server,
    navLabel: "VPS",
    tabLabel: "VPS",
    pageTitle: "VPS",
    resourceLabel: "VPS",
    resourceListLabel: "Instances",
    newAction: null,
    // Same shape as Run App/Database — each subscription is its own
    // full root-access server, not a shared pool.
    multiSubscription: true,
    // All three are account-level, not per-server: an address can move
    // between servers, one SSH key authorizes any instance, and
    // Snapshots spans every instance's own plan — so they sit beside
    // Instances rather than inside one of them.
    secondaryNav: [
      { label: "IP Address", path: "/vps/ip-addresses" },
      { label: "SSH Keys", path: "/vps/ssh-keys" },
      { label: "Snapshots", path: "/vps/snapshots" },
      { label: "Cloud Configs", path: "/vps/cloud-configs" },
    ],
  },
];
