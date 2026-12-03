import type { ComponentType, ReactNode } from "react";
import { useMemo, useState } from "react";
import { Camera, Check, Cpu, Globe, KeyRound, MapPin, Server as ServerIcon, X } from "lucide-react";
import { RiCentosFill, RiUbuntuFill } from "@remixicon/react";
import { CircleCheck as CheckCircle2 } from "@/components/animate-ui/icons/circle-check";
import { ChevronDown } from "@/components/animate-ui/icons/chevron-down";
import { ChevronLeft } from "@/components/animate-ui/icons/chevron-left";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { ClickableSurface } from "../components/atoms";
import {
  AddCardDialog,
  PayDialog,
  PaymentMethodPicker,
  resolvePaymentSelection,
  type PaymentSelection,
} from "../components/PaymentFlow";
import { formatScheduleDate } from "../context/PlanScheduleContext";
import { addSavedCard, SAVED_CARDS, type SavedCard } from "../data/paymentMethods";
import { getTierTheme, SERVICE_PRICING, type PricingServiceKey, type PricingPlan } from "../data/pricing";
import { VPS_PROVINCES } from "./vps/CreateVpsPage";
import {
  buyVpsIpAddress,
  EXTRA_IP_PRICE_KHR,
  VPS_IP_ADDRESSES,
  type VpsIpAddress,
} from "./vps/VpsIpAddressesPage";
import {
  addVpsSshKey,
  deleteVpsSshKey,
  SelectSshKeyDialog,
  updateVpsSshKey,
  VPS_OS_FAMILIES,
  VPS_SSH_KEYS,
  type VpsSshKey,
} from "./vps/VpsDialogs";

/* ------------------------------------------------------------------ *
 * Subscribe — Plan → Payment Method → QR (popup) → Success. Mirrors Top
 * Up's shape (same method picker/QR dialog, from ../components/
 * PaymentFlow) so the two payment experiences read as one consistent
 * flow. The one thing unique to this flow: the Plan step doubles as a
 * "Change Plan" step — the tier you clicked "Try Now" on is pre-picked,
 * but every other tier in the same category stays one click away, right
 * up until you pay.
 *
 * `mode="upgrade"` reuses this exact same Plan → Payment → Success shape
 * for every "Upgrade Plan" button across the app (Dashboard tabs, each
 * subscription's own detail rail) instead of a separate flow — the tier
 * you're already on arrives as `initialTierId` and renders as "Current
 * Plan" (undeletable/unselectable, same disabled treatment Planning
 * uses), so upgrading is just "Change Plan" with the copy reframed
 * around what you already have.
 *
 * Upgrades also insert one extra step (Plan → Schedule → Payment →
 * Success): "Upgrade now" keeps the flow exactly as above, while
 * "Schedule for later" picks a future date, skips payment for now (it's
 * not due yet), and reports that date back through `onDone` so the
 * caller can show "Upgrading to X on <date>" on the subscription's own
 * card instead of applying the change immediately.
 * ------------------------------------------------------------------ */

export type Step =
  | "plan"
  | "resource"
  | "location"
  | "os"
  | "ssh"
  | "network"
  | "spec"
  | "snapshot"
  | "schedule"
  | "method"
  | "success";
type SubscribeMode = "new" | "upgrade";
type ScheduleChoice = "now" | "later";

/* A brand-new VPS gets its own config page (CPU → Server Details →
   Location → SSH Key → Networking) instead of the single Plan step
   every other category uses — there's simply more to set up before a
   server can actually be provisioned. Server Details sits second
   because it's the only required step: the one thing that has to be
   filled in shouldn't be buried in the middle of four optional ones.
   Upgrades skip all of this; they're resizing a server that already
   exists. */
export const VPS_WIZARD_STEPS: { step: Step; label: string }[] = [
  { step: "resource", label: "Plan" },
  { step: "os", label: "Server Details" },
  { step: "location", label: "Location" },
  { step: "ssh", label: "SSH Key" },
  { step: "network", label: "Network" },
  { step: "snapshot", label: "Snapshot Protection" },
];

/** The one step that has to be filled in before checkout is possible. */
export const VPS_REQUIRED_STEP: Step = "os";

/** Where the Review screen sits — one past the last real step. */
export const VPS_REVIEW_INDEX = VPS_WIZARD_STEPS.length;

/* An icon and a one-line "why you'd open this" per step, so a rail row
   has something to recognize besides its number. */
export const VPS_STEP_META: Record<
  string,
  { icon: ComponentType<{ className?: string }>; hint: string }
> = {
  resource: { icon: Cpu, hint: "Size of the machine" },
  os: { icon: ServerIcon, hint: "Name and operating system" },
  location: { icon: MapPin, hint: "Which datacenter" },
  ssh: { icon: KeyRound, hint: "How you log in" },
  network: { icon: Globe, hint: "How it's reached" },
  snapshot: { icon: Camera, hint: "Backups of the disk" },
};

export function vpsStepIcon(step: Step) {
  return VPS_STEP_META[step]?.icon ?? ServerIcon;
}

export type VpsStepState = "idle" | "active" | "done";

/* The numbered dot on the rail. A finished step shows a tick rather
   than its number — the number is only useful while it's ahead of
   you. */
export function VpsStepDot({
  index,
  state,
  size = "md",
}: {
  index: number;
  state: VpsStepState;
  size?: "sm" | "md";
}) {
  const dim = size === "sm" ? "h-6 w-6 text-[11px]" : "h-8 w-8 text-[12px]";
  const look =
    state === "active"
      ? "border-transparent bg-[#1C75BC] text-white shadow-sm shadow-[#1C75BC]/30"
      : state === "done"
      ? "border-transparent bg-emerald-500 text-white"
      : "border-zinc-200 bg-white text-zinc-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-500";
  return (
    <span
      className={
        "flex shrink-0 items-center justify-center rounded-full border font-semibold motion-safe:transition-colors " +
        dim +
        " " +
        look
      }
    >
      {state === "done" ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : index + 1}
    </span>
  );
}

export interface VpsChargeRow {
  step: Step;
  label: string;
  detail: string;
  price: number;
}

/* The running total as one charge per line — compact enough to live in
   a strip at the bottom of a layout that has no summary column. */
export function VpsBreakdownPanel({
  rows,
  specLine,
  className = "",
}: {
  rows: VpsChargeRow[];
  specLine: string;
  className?: string;
}) {
  return (
    <div
      className={
        "overflow-hidden border-zinc-200 bg-white shadow-lg shadow-zinc-900/5 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-200 dark:border-zinc-800 dark:bg-zinc-950 " +
        className
      }
    >
      <div className="flex items-center justify-between gap-3 border-b border-zinc-100 px-5 py-2.5 dark:border-zinc-800">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
          What you&apos;re paying for
        </p>
        <p className="truncate text-[11.5px] text-zinc-500 dark:text-zinc-400">{specLine}</p>
      </div>
      <ul className="divide-y divide-zinc-50 px-5 dark:divide-zinc-900">
        {rows.map((row, idx) => {
          const RowIcon = vpsStepIcon(row.step);
          return (
            <li key={`${row.label}-${idx}`} className="flex items-center gap-3 py-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-zinc-100 dark:bg-zinc-800">
                <RowIcon className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                  {row.label}
                </span>
                <span className="block truncate text-[11.5px] text-zinc-500 dark:text-zinc-400">
                  {row.detail}
                </span>
              </span>
              <span className="shrink-0 whitespace-nowrap text-[13px] font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                {row.price.toLocaleString()} KHR
              </span>
            </li>
          );
        })}
      </ul>
      <p className="px-5 pb-3 text-[11.5px] text-zinc-400 dark:text-zinc-500">
        Billed monthly. Cancel or resize any time.
      </p>
    </div>
  );
}

/* The total + actions, pinned to the bottom of the step column, and
   expandable into the breakdown above — the price is always in view
   without a column of its own, and "what makes it up?" is one tap
   away rather than a different screen. */
export function VpsStickyTotalBar({
  total,
  rows,
  specLine,
  children,
}: {
  total: number;
  rows: VpsChargeRow[];
  specLine: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="sticky bottom-0 mt-4">
      {open && (
        <VpsBreakdownPanel
          rows={rows}
          specLine={specLine}
          className="max-h-[55vh] overflow-y-auto rounded-t-2xl border border-b-0"
        />
      )}
      <div
        className={
          "flex flex-wrap items-center justify-between gap-3 border border-zinc-200 bg-white px-5 py-3.5 shadow-lg shadow-zinc-900/5 dark:border-zinc-800 dark:bg-zinc-950 " +
          (open ? "rounded-b-2xl" : "rounded-2xl")
        }
      >
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="-m-1 flex items-center gap-2 rounded-lg p-1 text-left motion-safe:transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900"
        >
          <span>
            <span className="block text-[11px] font-medium uppercase tracking-wide text-zinc-400">
              Running total
            </span>
            <span className="block text-xl font-bold leading-tight text-zinc-900 dark:text-zinc-50">
              {total.toLocaleString()} KHR
              <span className="text-[13px] font-medium text-zinc-500">/mo</span>
            </span>
          </span>
          <span className="flex items-center gap-1 rounded-full bg-[#EFF6FF] px-2.5 py-1 text-[11.5px] font-semibold text-[#1C75BC] dark:bg-zinc-800 dark:text-[#6FA8D8]">
            {open ? "Hide" : `${rows.length} ${rows.length === 1 ? "item" : "items"}`}
            <ChevronDown
              className={
                "h-3.5 w-3.5 motion-safe:transition-transform " + (open ? "rotate-180" : "")
              }
            />
          </span>
        </button>
        <div className="flex items-center gap-2">{children}</div>
      </div>
    </div>
  );
}

/** Red "Required" until the one required step is filled in, then green. */
export function VpsStepBadge({ step, canCheckout }: { step: Step; canCheckout: boolean }) {
  if (step !== VPS_REQUIRED_STEP) return null;
  return (
    <span
      className={
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide " +
        (canCheckout
          ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400"
          : "bg-red-50 text-red-500 dark:bg-red-500/10 dark:text-red-400")
      }
    >
      {canCheckout && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
      {canCheckout ? "Completed" : "Required"}
    </span>
  );
}

/* Scaling a server past what its plan includes. The per-unit rates
   aren't invented — they're the rate card's own implied pricing:
   10,000/vCPU + 5,000/GB RAM + 500/GB SSD reproduces Standard
   (80,000), Premium (160,000), Pro (320,000) and Enterprise (640,000)
   exactly, so paying for an extra core here costs the same as it does
   inside a bigger plan.

   `options` are how much to ADD, always starting at 0 — an add-on is
   its own quantity, independent of whatever the plan happens to
   bundle, and 0 means "leave this resource at the plan's own number". `max` is still the ceiling for the finished server, so the
   list is only trimmed where plan + add-on would overshoot it. */
const VPS_SPEC_ADDONS: {
  key: string;
  label: string;
  specLabel: string;
  unit: string;
  max: number;
  rateKHR: number;
  options: number[];
}[] = [
  {
    key: "vcpu",
    label: "vCPU (Processors)",
    specLabel: "vCPU",
    unit: "vCPU",
    max: 128,
    rateKHR: 10_000,
    options: [0, 1, 2, 4, 8, 16, 32, 64, 126],
  },
  {
    key: "ram",
    label: "RAM (Memory)",
    specLabel: "RAM",
    unit: "GB",
    max: 256,
    rateKHR: 5_000,
    options: [0, 1, 2, 4, 8, 16, 32, 64, 128, 252],
  },
  {
    key: "storage",
    label: "Storage",
    specLabel: "SSD Storage",
    unit: "GB",
    max: 2000,
    rateKHR: 500,
    options: [0, 1, 20, 50, 100, 250, 500, 1000, 1920],
  },
];

// "2 Core" → 2, "80 GB" → 80. The plan's own spec row is the floor for
// that resource: you can scale a server up here, never below its plan.
function specBaseline(tier: PricingPlan, specLabel: string): number {
  const raw = tier.specs.find(([label]) => label === specLabel)?.[1] ?? "";
  return parseInt(raw.replace(/[^0-9]/g, ""), 10) || 0;
}

// How much headroom the chosen plan leaves before hitting the ceiling.
function specRoom(tier: PricingPlan, addon: (typeof VPS_SPEC_ADDONS)[number]): number {
  return Math.max(addon.max - specBaseline(tier, addon.specLabel), 0);
}

// The add-on quantity itself — defaults to 0 (nothing added on top of
// the plan) and never exceeds what's left under the ceiling.
function specAddedFor(
  tier: PricingPlan,
  addon: (typeof VPS_SPEC_ADDONS)[number],
  chosen?: number
): number {
  const room = specRoom(tier, addon);
  return Math.min(Math.max(chosen ?? addon.options[0], 0), room);
}

function specTotalFor(
  tier: PricingPlan,
  addon: (typeof VPS_SPEC_ADDONS)[number],
  chosen: number | undefined,
  enabled: boolean
): number {
  const base = specBaseline(tier, addon.specLabel);
  return enabled ? base + specAddedFor(tier, addon, chosen) : base;
}

export function specExtraCost(
  tier: PricingPlan,
  chosen: Record<string, number>,
  enabled: boolean
): number {
  if (!enabled) return 0;
  return VPS_SPEC_ADDONS.reduce(
    (sum, a) => sum + specAddedFor(tier, a, chosen[a.key]) * a.rateKHR,
    0
  );
}

// What the server actually ends up with, per spec-row label — the
// plan's own numbers until the add-on is switched on. Drives both the
// right rail's plan card and what gets provisioned.
export function finalSpecs(
  tier: PricingPlan,
  chosen: Record<string, number>,
  enabled: boolean
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const a of VPS_SPEC_ADDONS) {
    const total = specTotalFor(tier, a, chosen[a.key], enabled);
    out[a.specLabel] = `${total.toLocaleString()} ${a.specLabel === "vCPU" ? "Core" : a.unit}`;
  }
  return out;
}

/* Snapshot protection is a separate subscription billed alongside the
   server — same tier list Create VPS and the instance page already use,
   so a plan bought here is the same thing shown there. Off by default;
   switching it on folds its price into the one checkout total. */
export const SNAPSHOT_TIERS = SERVICE_PRICING.vpsSnapshot;

/* Two ways to size a server: take one of the ready-made plans off the
   rate card, or set each resource yourself. Custom isn't a different
   product — it's the same per-unit rates the plans are built from, so
   a custom box matching Standard's specs costs exactly what Standard
   costs. */
const VPS_PLAN_MODES: { id: VpsPlanMode; label: string; description: string }[] = [
  {
    id: "preset",
    label: "Plan",
    description: "Pick a ready-made plan — the quickest way to get a server sized and running.",
  },
  {
    id: "custom",
    label: "Custom Plan",
    description: "Set each resource yourself and pay for exactly what you choose.",
  },
];

export type VpsPlanMode = "preset" | "custom";

/* The custom builder's rows — same three resources, same per-unit
   rates, and the same control shape as the Service Specification
   Add-on. The difference is that these are absolute amounts for the
   whole server rather than extras stacked on a plan, so the lists
   start at a usable minimum instead of at 0. */
const VPS_CUSTOM_SPECS: {
  key: string;
  specLabel: string;
  label: string;
  unit: string;
  rateKHR: number;
  options: number[];
}[] = [
  {
    key: "vcpu",
    specLabel: "vCPU",
    label: "vCPU (Processors)",
    unit: "Core",
    rateKHR: 10_000,
    options: [1, 2, 4, 8, 16, 32, 64, 128],
  },
  {
    key: "ram",
    specLabel: "RAM",
    label: "RAM (Memory)",
    unit: "GB",
    rateKHR: 5_000,
    options: [1, 2, 4, 8, 16, 32, 64, 128, 256],
  },
  {
    key: "storage",
    specLabel: "SSD Storage",
    label: "Storage",
    unit: "GB",
    rateKHR: 500,
    options: [25, 50, 80, 160, 320, 500, 1000, 2000],
  },
];

const VPS_CUSTOM_DEFAULTS: Record<string, number> = { vcpu: 2, ram: 4, storage: 80 };

/* "2 Core · 4 GB · 80 GB · 4 TB" tells you nothing about which number
   is which — the units repeat and the labels are missing. Each spec is
   rendered as its own chip carrying what the number actually is, so a
   plan row can be read without already knowing the order. */
const SPEC_CHIP_LABEL: Record<string, string> = {
  vCPU: "vCPU",
  RAM: "RAM",
  "SSD Storage": "SSD",
  Bandwidth: "Transfer",
};

function specChipText([label, value]: [string, string]): string {
  const short = SPEC_CHIP_LABEL[label] ?? label;
  // "2 Core" already names its unit; everything else reads as
  // "<amount> <what it is>".
  return label === "vCPU" ? `${value.replace(/\s*Core/i, "")} ${short}` : `${value} ${short}`;
}

function PlanSpecChips({ specs }: { specs: readonly (readonly [string, string])[] }) {
  return (
    <span className="mt-1.5 flex flex-wrap gap-1.5">
      {specs.map(([label, value]) => (
        <span
          key={label}
          className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-[11.5px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
        >
          {specChipText([label, value])}
        </span>
      ))}
    </span>
  );
}

function customSpecQty(chosen: Record<string, number>, key: string): number {
  return chosen[key] ?? VPS_CUSTOM_DEFAULTS[key] ?? VPS_CUSTOM_SPECS[0].options[0];
}

function customPlanPriceKHR(chosen: Record<string, number>): number {
  return VPS_CUSTOM_SPECS.reduce((sum, s) => sum + customSpecQty(chosen, s.key) * s.rateKHR, 0);
}

/* A custom build is handed to the rest of the flow as an ordinary
   plan, so the rail card, totals, checkout and the provisioned
   instance all read it exactly the way they read Standard or Premium —
   nothing downstream needs to know the difference. */
export function customPlan(chosen: Record<string, number>): PricingPlan {
  const vcpu = customSpecQty(chosen, "vcpu");
  return {
    id: "custom",
    name: "Custom Plan",
    priceKHR: customPlanPriceKHR(chosen),
    period: "mo",
    description: "Built to your own sizing, billed at the standard per-resource rates.",
    specs: [
      ["vCPU", `${vcpu} Core`],
      ["RAM", `${customSpecQty(chosen, "ram")} GB`],
      ["SSD Storage", `${customSpecQty(chosen, "storage")} GB`],
      // Bandwidth isn't sold separately — it scales with the cores, the
      // same way it does across the plans.
      ["Bandwidth", `${vcpu * 2} TB`],
    ],
  };
}

// One-line "here's what you picked" text for a collapsed, already-done
// row — lets you scan the whole wizard's choices at a glance without
// reopening every step.
export function vpsStepSummary(
  step: Step,
  ctx: {
    tier: PricingPlan;
    province: string;
    hostname: string;
    osFamily: string;
    osVersion: string;
    sshKeys: VpsSshKey[];
    selectedSshKeyIds: string[];
    snapshotEnabled: boolean;
    snapshotTierId: string;
    specChoices: Record<string, number>;
    specEnabled: boolean;
    /** "free", or the address bought for this server. */
    publicIp: string;
  }
): string | undefined {
  switch (step) {
    case "resource": {
      const mode = VPS_PLAN_MODES.find((m) => m.id === (ctx.tier.id === "custom" ? "custom" : "preset"));
      const label =
        ctx.tier.id === "custom"
          ? `${mode?.label} · ${ctx.tier.specs.map(specChipText).join(" · ")}`
          : `${mode?.label} · ${ctx.tier.name}`;
      // The spec add-on lives inside this step now, so its effect
      // belongs on this row's one-line summary too.
      const extra = specExtraCost(ctx.tier, ctx.specChoices, ctx.specEnabled);
      return extra > 0 ? `${label} · +${extra.toLocaleString()} KHR/mo add-ons` : label;
    }
    case "location":
      return ctx.province;
    case "os":
      return ctx.hostname
        ? `${ctx.hostname} · ${ctx.osFamily} ${ctx.osVersion}`
        : `${ctx.osFamily} ${ctx.osVersion}`;
    case "ssh": {
      const names = ctx.sshKeys.filter((k) => ctx.selectedSshKeyIds.includes(k.id)).map((k) => k.name);
      return names.length ? names.join(", ") : "No key added";
    }
    case "network":
      // One public address — free or bought — plus the private
      // network, which every server gets and nobody chooses.
      return ctx.publicIp === "free"
        ? "Public + private network · free"
        : `${ctx.publicIp} · +${EXTRA_IP_PRICE_KHR.toLocaleString()} KHR/mo`;
    case "snapshot": {
      if (!ctx.snapshotEnabled) return "Off";
      const t = SNAPSHOT_TIERS.find((s) => s.id === ctx.snapshotTierId) ?? SNAPSHOT_TIERS[0];
      return `${t.name} · ${t.priceKHR.toLocaleString()} KHR/${t.period}`;
    }
    default:
      return undefined;
  }
}

/* Real distro artwork, when the file is there. Drop an image named
   after the family into src/assets/os — ubuntu.svg, debian.png,
   fedora.svg, almalinux.svg, centos.svg (case doesn't matter) — and it
   renders in place of the icon or initial with no code change. The
   folder being empty is fine: every family still has a fallback below,
   so nothing breaks while the artwork is missing. */
const OS_ARTWORK: Record<string, string> = Object.fromEntries(
  Object.entries(
    import.meta.glob("../assets/os/*.{svg,png,jpg,jpeg,webp}", {
      eager: true,
      query: "?url",
      import: "default",
    })
  ).map(([path, url]) => [
    path.split("/").pop()!.replace(/\.[^.]+$/, "").toLowerCase(),
    url as string,
  ])
);

// Brand icon where @remixicon/react has one; everything else falls back
// to a plain colored initial so this doesn't depend on sourcing every
// distro's actual logo artwork.
const OS_LOGO: Record<
  string,
  { icon?: ComponentType<{ className?: string }>; letter: string; bg: string; text: string }
> = {
  Ubuntu: { icon: RiUbuntuFill, letter: "U", bg: "bg-orange-50 dark:bg-orange-500/10", text: "text-[#E95420]" },
  CentOS: { icon: RiCentosFill, letter: "C", bg: "bg-purple-50 dark:bg-purple-500/10", text: "text-[#932279]" },
  // Brand colors, so the three without an icon still read as themselves:
  // Debian crimson, Fedora blue, AlmaLinux blue.
  Debian: { letter: "D", bg: "bg-rose-50 dark:bg-rose-500/10", text: "text-[#D70A53]" },
  Fedora: { letter: "F", bg: "bg-sky-50 dark:bg-sky-500/10", text: "text-[#51A2DA]" },
  AlmaLinux: { letter: "A", bg: "bg-blue-50 dark:bg-blue-500/10", text: "text-[#0F5B9D]" },
};

/* Read-only tier summary for the wizard's right rail — "same place"
   across every step, unlike PlanPicker which doubles as the Plan step's
   own editable card. Changing the plan means going back to Step 1. */
export function VpsPlanSummaryCard({
  tier,
  specOverride,
}: {
  tier: PricingPlan;
  // Final resources once Service Specification add-ons are on, so the
  // plan card shows the machine being bought rather than the plan's
  // bundled defaults. Upgraded rows are marked so the change is visible.
  specOverride?: Record<string, string>;
}) {
  const theme = getTierTheme(tier.id);
  const priceDisplay = tier.priceKHR === 0 ? "FREE" : `${tier.priceKHR.toLocaleString()} KHR/${tier.period}`;

  return (
    <Card>
      <div className="flex items-center gap-2">
        <p className="text-[15px] font-bold text-zinc-900 dark:text-zinc-50">{tier.name}</p>
        <Badge className={"border-transparent font-bold text-white hover:opacity-100 " + theme.badge}>
          {tier.id === "custom" ? "Custom" : "Shared"}
        </Badge>
      </div>
      <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">{tier.description}</p>
      <p className="mt-3">
        <span className={"text-xl font-bold " + (tier.priceKHR === 0 ? "text-zinc-900 dark:text-zinc-50" : theme.icon)}>
          {priceDisplay}
        </span>
      </p>
      <ul className="mt-3 space-y-1.5 border-t border-zinc-100 pt-3 text-[13px] text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
        {tier.specs.map(([label, value]) => {
          const upgraded = specOverride?.[label];
          const changed = upgraded != null && upgraded !== value;
          return (
            <li key={label} className="flex items-center justify-between gap-2">
              <span className="text-zinc-500 dark:text-zinc-400">{label}</span>
              <span className="flex items-center gap-1.5">
                {changed && (
                  <span className="text-[12px] text-zinc-400 line-through dark:text-zinc-600">{value}</span>
                )}
                <span
                  className={
                    "font-medium " +
                    (changed
                      ? "text-[#1C75BC] dark:text-[#6FA8D8]"
                      : "text-zinc-900 dark:text-zinc-100")
                  }
                >
                  {upgraded ?? value}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/* The right rail's running total. A VPS and its snapshot plan are two
   separate subscriptions but one checkout, so they're itemised and then
   summed rather than collapsed into a single opaque number — turning
   snapshots on should visibly change what you're about to pay. */
export function VpsCostSummary({
  tier,
  specChoices,
  specEnabled,
  snapshotEnabled,
  snapshotTier,
  total,
}: {
  tier: PricingPlan;
  specChoices: Record<string, number>;
  specEnabled: boolean;
  snapshotEnabled: boolean;
  snapshotTier: PricingPlan;
  total: number;
}) {
  const rows: [string, string, number][] = [["VPS", tier.name, tier.priceKHR]];
  // One line per scaled-up resource, so the bill shows what each
  // upgrade costs rather than a single opaque "add-ons" figure.
  for (const a of specEnabled ? VPS_SPEC_ADDONS : []) {
    const added = specAddedFor(tier, a, specChoices[a.key]);
    if (added > 0) {
      rows.push([a.specLabel, `+${added.toLocaleString()} ${a.unit}`, added * a.rateKHR]);
    }
  }
  if (snapshotEnabled) rows.push(["Snapshot", snapshotTier.name, snapshotTier.priceKHR]);

  return (
    <Card>
      <p className="text-sm font-bold text-zinc-900 dark:text-zinc-50">Total</p>
      <ul className="mt-3 space-y-2 text-[13px]">
        {rows.map(([group, name, price]) => (
          <li key={group} className="flex items-start justify-between gap-3">
            <span className="min-w-0">
              <span className="block text-zinc-500 dark:text-zinc-400">{group}</span>
              <span className="block font-medium text-zinc-900 dark:text-zinc-100">{name}</span>
            </span>
            <span className="shrink-0 whitespace-nowrap font-medium text-zinc-900 dark:text-zinc-100">
              {price.toLocaleString()} KHR
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-center justify-between gap-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
        <span className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">Total</span>
        <span className="text-lg font-bold text-zinc-900 dark:text-zinc-50">
          {total.toLocaleString()} KHR
          <span className="text-[13px] font-medium text-zinc-500 dark:text-zinc-400">/mo</span>
        </span>
      </div>
    </Card>
  );
}

/** How many ready-made plans the wizard lists; bigger builds go
    through Custom Plan rather than a longer menu. */
export const VPS_PRESET_PLAN_COUNT = 5;

/* Step 1 — CPU type + size. Picking a resource type filters which tiers
   show up below it; picking a tier is what actually sets the plan
   that's being subscribed to (mirrors PlanPicker's own tier-selection
   list, just as the wizard's first step instead of an expandable
   "Change Plan" section). */
export function VpsResourceStep({
  tierId,
  onSelectTier,
  tier,
  planMode,
  onPlanModeChange,
  customChoices,
  onCustomChange,
  specEnabled,
  onSpecEnabledChange,
  specChoices,
  onSpecChange,
}: {
  tierId: string;
  onSelectTier: (id: string) => void;
  tier: PricingPlan;
  planMode: VpsPlanMode;
  onPlanModeChange: (mode: VpsPlanMode) => void;
  customChoices: Record<string, number>;
  onCustomChange: (key: string, qty: number) => void;
  specEnabled: boolean;
  onSpecEnabledChange: (enabled: boolean) => void;
  specChoices: Record<string, number>;
  onSpecChange: (key: string, added: number) => void;
}) {
  /* Five ready-made plans is the whole list anyone scans; the sizes
     past them are better served by Custom Plan, which can reach them
     and anything in between. */
  const tiers = SERVICE_PRICING.vps.slice(0, VPS_PRESET_PLAN_COUNT);

  return (
    <>
      <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
        Start from one of our plans, or size the server yourself.
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3">
        {VPS_PLAN_MODES.map((m) => {
          const selected = m.id === planMode;
          return (
            <ClickableSurface
              key={m.id}
              onClick={() => onPlanModeChange(m.id)}
              className={
                "rounded-xl border p-4 motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C75BC]/40 " +
                (selected
                  ? "border-[#1C75BC] bg-[#EFF6FF] dark:bg-zinc-900"
                  : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900")
              }
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{m.label}</span>
                <span
                  className={
                    "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border " +
                    (selected ? "border-[#1C75BC] bg-[#1C75BC]" : "border-zinc-300 dark:border-zinc-600")
                  }
                >
                  {selected && <Check className="h-2.5 w-2.5 text-white" strokeWidth={3} />}
                </span>
              </div>
              <p className="mt-1 text-[12px] text-zinc-500 dark:text-zinc-400">{m.description}</p>
            </ClickableSurface>
          );
        })}
      </div>

      {planMode === "custom" ? (
        <VpsCustomPlanBuilder chosen={customChoices} onChange={onCustomChange} />
      ) : (
        <>
          <p className="mt-5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">Plan</p>
          <RadioGroup value={tierId} onValueChange={onSelectTier} className="mt-2.5 space-y-2">
            {tiers.map((t) => {
            const selected = t.id === tierId;
            const id = `vps-tier-${t.id}`;
            return (
              <Label
                key={t.id}
                htmlFor={id}
                className={
                  "flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2.5 font-normal motion-safe:transition-colors " +
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C75BC]/40 " +
                  (selected
                    ? "border-[#1C75BC] bg-[#EFF6FF] dark:bg-zinc-900"
                    : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900")
                }
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">{t.name}</span>
                    <span className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">
                      {t.priceKHR.toLocaleString()} KHR/{t.period}
                    </span>
                  </span>
                  <PlanSpecChips specs={t.specs} />
                </span>
                <RadioGroupItem value={t.id} id={id} className="ml-2 shrink-0" />
              </Label>
            );
          })}
          </RadioGroup>

          <VpsSpecAddOn
            tier={tier}
            enabled={specEnabled}
            onEnabledChange={onSpecEnabledChange}
            chosen={specChoices}
            onChange={onSpecChange}
          />
        </>
      )}
    </>
  );
}

/* The custom builder — deliberately the same card, rows and dropdowns
   as the Service Specification Add-on, since it's the same act of
   choosing resources. What differs is that each row is the server's
   whole amount, and the running total underneath is the plan price
   rather than an extra on top of one. */
function VpsCustomPlanBuilder({
  chosen,
  onChange,
}: {
  chosen: Record<string, number>;
  onChange: (key: string, qty: number) => void;
}) {
  const total = customPlanPriceKHR(chosen);

  return (
    <div className="mt-5 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Custom Specification</p>
      <p className="mt-0.5 text-[12.5px] text-zinc-500 dark:text-zinc-400">
        Set each resource for this server. Bandwidth scales with the cores — 2 TB per vCPU.
      </p>

      <div className="mt-4 space-y-2">
        {VPS_CUSTOM_SPECS.map((s) => {
          const qty = customSpecQty(chosen, s.key);
          return (
            <div
              key={s.key}
              className="rounded-lg border border-zinc-200 px-3 py-2.5 dark:border-zinc-800"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">
                  {s.label}
                </span>
                <Select value={String(qty)} onValueChange={(v) => onChange(s.key, Number(v))}>
                  <SelectTrigger className="h-8 w-[150px] shrink-0 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {s.options.map((n) => (
                      <SelectItem key={n} value={String(n)}>
                        {n.toLocaleString()} {s.unit}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="mt-1 flex items-center justify-between gap-3">
                <span className="text-[12px] text-zinc-500 dark:text-zinc-400">
                  {s.rateKHR.toLocaleString()} KHR per {s.unit}
                </span>
                <span className="shrink-0 text-[12px] font-semibold text-zinc-900 dark:text-zinc-100">
                  {(qty * s.rateKHR).toLocaleString()} KHR/mo
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
        <span className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">
          Custom plan total
        </span>
        <span className="text-[13px] font-bold text-zinc-900 dark:text-zinc-50">
          {total.toLocaleString()} KHR/mo
        </span>
      </div>
    </div>
  );
}

/* Step 2 — Location. Same list Create VPS already uses for an existing
   instance's own form, so where the datacenters are reads the same way
   everywhere in the app. */
export function VpsLocationStep({
  province,
  onProvinceChange,
}: {
  province: string;
  onProvinceChange: (province: string) => void;
}) {
  return (
    <>
      <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
        Where this server runs. Phnom Penh is the only location today — more cities as we add
        datacenters.
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {VPS_PROVINCES.map((p) => {
          const selected = p.name === province;
          return (
            <ClickableSurface
              key={p.name}
              onClick={() => p.available && onProvinceChange(p.name)}
              className={
                "flex flex-col items-center gap-1.5 rounded-xl border p-4 text-center motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C75BC]/40 " +
                (!p.available
                  ? "cursor-not-allowed border-zinc-100 opacity-60 dark:border-zinc-900"
                  : selected
                  ? "border-[#1C75BC] bg-[#EFF6FF] dark:bg-zinc-900"
                  : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900")
              }
            >
              <MapPin
                className={"h-5 w-5 " + (selected ? "text-[#1C75BC] dark:text-[#6FA8D8]" : "text-zinc-400")}
              />
              <span className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">{p.name}</span>
              <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                {p.available ? "Available" : "Coming soon"}
              </span>
            </ClickableSurface>
          );
        })}
      </div>
    </>
  );
}

/* Step 4 — SSH Key. Same account-level key list + "pop up" (browse
   existing / paste new / edit) that Create VPS already uses, so adding
   a key here and adding one there draw from the exact same store. */
export function VpsSshKeyStep({
  sshKeys,
  selectedSshKeyIds,
  onSelect,
  onRemove,
  onOpenDialog,
}: {
  sshKeys: VpsSshKey[];
  selectedSshKeyIds: string[];
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onOpenDialog: () => void;
}) {
  const selectedKeys = sshKeys.filter((k) => selectedSshKeyIds.includes(k.id));

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 text-[13px] text-zinc-500 dark:text-zinc-400">
          Any key listed here can log in as root.
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={onOpenDialog}
          className="h-9 shrink-0 gap-1.5 text-sm"
        >
          <KeyRound className="h-4 w-4" />
          Add
        </Button>
      </div>

      {selectedKeys.length > 0 ? (
        <ul className="mt-4 space-y-2">
          {selectedKeys.map((k) => (
            <li
              key={k.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 px-3 py-2 dark:border-zinc-800"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{k.name}</p>
                <p className="truncate font-mono text-[11px] text-zinc-500 dark:text-zinc-400">{k.publicKey}</p>
              </div>
              <button
                type="button"
                aria-label={`Remove ${k.name}`}
                onClick={() => onRemove(k.id)}
                className="shrink-0 text-zinc-400 hover:text-red-500"
              >
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-4 rounded-lg border border-dashed border-zinc-200 pt-4 pb-6 text-center dark:border-zinc-800">
          <p className="text-[13px] text-zinc-500 dark:text-zinc-400">No SSH keys added yet.</p>
        </div>
      )}
    </>
  );
}

/* Step 5 — Networking. Only IPv4 actually exists today, so it's checked
   and locked on; IPv6/Private Network are modeled as the same
   multi-select checkboxes they'll become once they ship, just disabled
   with a "Coming soon" hint instead of hidden entirely. */
/* Networking is the step most likely to be read by someone who doesn't
   already know the jargon, so each row says what the thing *is* and
   what it's for in plain words — "Coming soon." on its own told you
   nothing about what you'd be getting later. */
const VPS_NETWORK_OPTIONS: {
  id: string;
  label: string;
  what: string;
  why: string;
  included?: boolean;
}[] = [
  {
    id: "ipv4",
    label: "Public Network",
    what: "A public IPv4 address — how people reach your server.",
    why: "Point a domain at it, open it in a browser, or SSH in from anywhere. One server holds one public address; swap it for another, or add more to the account, under VPS → IP Address once it's running.",
    included: true,
  },
  {
    id: "private",
    label: "Private Network",
    what: "A closed network only your own servers can see — no public access.",
    why: "Every server is built with one, free. Servers reach each other on it without going over the public internet, so it's faster and doesn't spend your transfer quota.",
    included: true,
  },
];

/* One row in the public-address choice list — the free address, one
   already on the account, a newly bought one, or none at all. A server
   holds exactly one, so these are alternatives rather than a basket:
   radio rows, not checkboxes. */
function IpChoiceRow({
  id,
  value,
  checked,
  title,
  mono,
  note,
  badge,
  price,
  children,
}: {
  id: string;
  value: string;
  checked: boolean;
  title: string;
  mono?: boolean;
  note: string;
  badge?: string;
  price: string;
  children?: ReactNode;
}) {
  return (
    <li
      className={
        "flex items-start gap-3 rounded-lg border px-3 py-2.5 " +
        (checked
          ? "border-[#1C75BC]/40 bg-[#EFF6FF]/60 dark:border-[#6FA8D8]/30 dark:bg-zinc-900"
          : "border-zinc-200 dark:border-zinc-800")
      }
    >
      <RadioGroupItem value={value} id={id} className="mt-0.5 shrink-0" />
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
        <span className="flex flex-wrap items-center gap-2">
          <span
            className={
              "text-[13px] font-semibold text-zinc-900 dark:text-zinc-100 " +
              (mono ? "font-mono" : "")
            }
          >
            {title}
          </span>
          {badge && (
            <span className="rounded-full bg-[#1C75BC] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
              {badge}
            </span>
          )}
        </span>
        <span className="mt-0.5 block text-[12px] leading-snug text-zinc-500 dark:text-zinc-400">
          {note}
        </span>
        {children}
      </label>
      <span className="shrink-0 whitespace-nowrap text-[12px] font-medium text-zinc-600 dark:text-zinc-300">
        {price}
      </span>
    </li>
  );
}

export function VpsNetworkStep({
  publicIpChoice,
  onPublicIpChoiceChange,
  ownedIps,
  onBuy,
}: {
  /** "free", or the id of an address on the account. */
  publicIpChoice: string;
  onPublicIpChoiceChange: (choice: string) => void;
  /** Extra addresses already owned and not attached to anything. */
  ownedIps: VpsIpAddress[];
  onBuy: () => void;
}) {
  const ipv4 = VPS_NETWORK_OPTIONS.find((o) => o.id === "ipv4")!;
  // Comes with the server and can't be turned off, so it's shown
  // ticked and locked rather than offered as a choice.
  const alwaysOn = VPS_NETWORK_OPTIONS.filter((o) => o.included && o.id !== "ipv4");

  const boughtPicked = publicIpChoice !== "free";
  /* Which bought address the second option means. It remembers the
     last one picked so switching back to Free and forward again
     doesn't silently land on a different address. */
  const activeOwned = ownedIps.find((ip) => ip.id === publicIpChoice) ?? ownedIps[0];

  return (
    <>
      <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
        How this server can be reached. It gets one public address and its own private network.
      </p>

      {/* One server, one public address, so this is a single choice:
          the free one, or one you've bought. Several bought addresses
          collapse into a dropdown rather than stretching the list —
          they're all the same answer to the same question. */}
      <div className="mt-4 rounded-lg border border-zinc-200 px-3 py-3 dark:border-zinc-800">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">
            {ipv4.label}
          </span>
          <span className="rounded-full bg-[#1C75BC] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
            1 Free
          </span>
        </div>
        <p className="mt-1 text-[12.5px] leading-snug text-zinc-600 dark:text-zinc-300">
          {ipv4.what}
        </p>
        <p className="mt-0.5 text-[12px] leading-snug text-zinc-500 dark:text-zinc-400">
          {ipv4.why}
        </p>

        <RadioGroup
          value={boughtPicked ? "bought" : "free"}
          onValueChange={(v) =>
            onPublicIpChoiceChange(v === "free" ? "free" : activeOwned?.id ?? "free")
          }
          className="mt-3 space-y-2"
          asChild
        >
          <ul>
            <IpChoiceRow
              id="ip-free"
              value="free"
              checked={!boughtPicked}
              title="Free address"
              note="Assigned from our pool when the server is provisioned. One per server, this one time only."
              badge="Free"
              price="0 KHR"
            />

            {/* Only offered once there's something to offer — an empty
                "use one you've bought" row would be a dead end. */}
            {ownedIps.length > 0 && (
              <IpChoiceRow
                id="ip-bought"
                value="bought"
                checked={boughtPicked}
                title="An address you've bought"
                note={
                  ownedIps.length > 1
                    ? "You own several that aren't attached to anything — pick which one this server takes."
                    : "Already on your account, not attached to anything."
                }
                price={`${EXTRA_IP_PRICE_KHR.toLocaleString()} KHR/mo`}
              >
                {ownedIps.length > 1 ? (
                  <Select
                    value={activeOwned?.id ?? ""}
                    onValueChange={onPublicIpChoiceChange}
                  >
                    <SelectTrigger className="mt-2 h-9 w-full max-w-[240px] font-mono text-[13px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ownedIps.map((ip) => (
                        <SelectItem key={ip.id} value={ip.id} className="font-mono text-[13px]">
                          {ip.address}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <span className="mt-1 block font-mono text-[13px] text-zinc-900 dark:text-zinc-100">
                    {activeOwned?.address}
                  </span>
                )}
              </IpChoiceRow>
            )}
          </ul>
        </RadioGroup>

        {/* Buying is a purchase, not a selection, so it's a button
            rather than another row — and what it buys becomes this
            server's one address instead of adding to it. */}
        <Button
          type="button"
          variant="outline"
          onClick={onBuy}
          className="mt-3 h-9 w-full gap-1.5 text-sm"
        >
          <Globe className="h-4 w-4" />
          Buy a dedicated address — {EXTRA_IP_PRICE_KHR.toLocaleString()} KHR/mo
        </Button>
      </div>

      <div className="mt-2 space-y-2">
        {alwaysOn.map((o) => (
          <div key={o.id} className="rounded-lg border border-zinc-200 px-3 py-3 dark:border-zinc-800">
            <div className="flex items-start gap-3">
              {/* Ticked and disabled: it's a fact about the server, not
                  an option — unticking it isn't something we could
                  honour, so it isn't offered. */}
              <Checkbox id={`network-${o.id}`} checked disabled className="mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">
                    {o.label}
                  </span>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
                    Included · free
                  </span>
                </div>
                <p className="mt-1 text-[12.5px] leading-snug text-zinc-600 dark:text-zinc-300">
                  {o.what}
                </p>
                <p className="mt-0.5 text-[12px] leading-snug text-zinc-500 dark:text-zinc-400">
                  {o.why}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

/* Service Specification — an add-on that sits under the plan list,
   since what it scales is the plan itself. Each row picks how much to
   ADD, counted from 1 rather than from whatever the plan bundles; the
   line underneath spells out what that leaves the server with. */
function VpsSpecAddOn({
  tier,
  enabled,
  onEnabledChange,
  chosen,
  onChange,
}: {
  tier: PricingPlan;
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  chosen: Record<string, number>;
  onChange: (key: string, added: number) => void;
}) {
  return (
    <div className="mt-5 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Service Specification Add-on
            <span className="ml-2 text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
              Optional
            </span>
          </p>
          <p className="mt-0.5 text-[12.5px] text-zinc-500 dark:text-zinc-400">
            Add resources on top of {tier.name}, billed at the same rate a larger plan would charge.
          </p>
        </div>
        <Switch checked={enabled} onCheckedChange={onEnabledChange} className="mt-0.5 shrink-0" />
      </div>

      {enabled && (
        <div className="mt-4 space-y-2">
          {VPS_SPEC_ADDONS.map((a) => {
            const base = specBaseline(tier, a.specLabel);
            const room = specRoom(tier, a);
            const added = specAddedFor(tier, a, chosen[a.key]);
            const total = base + added;
            const extra = added * a.rateKHR;
            // Add-on quantities start at 0 — each resource is opted
            // into separately — and only stop where the finished
            // server would pass the ceiling.
            const options = a.options.filter((n) => n <= room);

            return (
              <div
                key={a.key}
                className="rounded-lg border border-zinc-200 px-3 py-2.5 dark:border-zinc-800"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">
                    {a.label}
                  </span>
                  <Select value={String(added)} onValueChange={(v) => onChange(a.key, Number(v))}>
                    <SelectTrigger className="h-8 w-[150px] shrink-0 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {options.map((n) => (
                        <SelectItem key={n} value={String(n)}>
                          {n === 0 ? "None" : `+ ${n.toLocaleString()} ${a.unit}`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="mt-1 flex items-center justify-between gap-3">
                  <span className="text-[12px] text-zinc-500 dark:text-zinc-400">
                    {base.toLocaleString()} included → {total.toLocaleString()} {a.unit} · max{" "}
                    {a.max.toLocaleString()} {a.unit}
                  </span>
                  <span className="shrink-0 text-[12px] font-semibold text-zinc-900 dark:text-zinc-100">
                    +{extra.toLocaleString()} KHR/mo
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* Snapshot Protection — an add-on subscription, not part of the server
   plan: a switch to buy it at all, then which tier. Same Switch →
   tier → specs shape Create VPS uses, reading the same
   SERVICE_PRICING.vpsSnapshot list, so the two can't drift apart. */
export function VpsSnapshotStep({
  enabled,
  onEnabledChange,
  tierId,
  onSelectTier,
}: {
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  tierId: string;
  onSelectTier: (id: string) => void;
}) {
  const tier = SNAPSHOT_TIERS.find((t) => t.id === tierId) ?? SNAPSHOT_TIERS[0];

  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-[13px] text-zinc-500 dark:text-zinc-400">
          On-demand snapshots of this server, billed as its own plan on top of the server.
        </p>
        <Switch checked={enabled} onCheckedChange={onEnabledChange} className="mt-0.5 shrink-0" />
      </div>

      {enabled && (
        <>
          <RadioGroup value={tier.id} onValueChange={onSelectTier} className="mt-4 space-y-2">
            {SNAPSHOT_TIERS.map((t) => {
              const selected = t.id === tier.id;
              const id = `snapshot-tier-${t.id}`;
              return (
                <Label
                  key={t.id}
                  htmlFor={id}
                  className={
                    "flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2.5 font-normal motion-safe:transition-colors " +
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C75BC]/40 " +
                    (selected
                      ? "border-[#1C75BC] bg-[#EFF6FF] dark:bg-zinc-900"
                      : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900")
                  }
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">{t.name}</span>
                      <span className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">
                        {t.priceKHR.toLocaleString()} KHR/{t.period}
                      </span>
                    </span>
                    <PlanSpecChips specs={t.specs} />
                  </span>
                  <RadioGroupItem value={t.id} id={id} className="ml-2 shrink-0" />
                </Label>
              );
            })}
          </RadioGroup>

          {/* What the picked tier actually configures — so choosing one
              isn't just a name and a price. */}
          <dl className="mt-3 grid grid-cols-3 gap-3 rounded-lg bg-zinc-50 p-3 text-[12px] dark:bg-zinc-900/60">
            {tier.specs.map(([label, value]) => (
              <div key={label}>
                <dt className="text-zinc-500 dark:text-zinc-400">{label}</dt>
                <dd className="font-medium text-zinc-900 dark:text-zinc-100">{value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </>
  );
}

/* Step 3 of the VPS wizard — hostname + OS. These are the two things
   Create VPS would otherwise ask for after payment; collecting them
   here means Subscribe hands back everything needed to provision the
   server immediately, in one flow. */
export function VpsServerDetailsStep({
  hostname,
  onHostnameChange,
  osFamily,
  onOsFamilyChange,
  osVersion,
  onOsVersionChange,
}: {
  hostname: string;
  onHostnameChange: (value: string) => void;
  osFamily: string;
  onOsFamilyChange: (family: string) => void;
  osVersion: string;
  onOsVersionChange: (version: string) => void;
}) {
  return (
    <>
      <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
        Pick a hostname and operating system for your new server.
      </p>

      <div className="mt-4">
        <Label htmlFor="vps-hostname" className="text-zinc-900 dark:text-zinc-100">
          Hostname <span className="text-red-500">*</span>
        </Label>
        <Input
          id="vps-hostname"
          placeholder="e.g. my-server.cloudplus.test"
          value={hostname}
          onChange={(e) => onHostnameChange(e.target.value)}
          className="mt-2"
        />
      </div>

      <div className="mt-5">
        <Label className="text-zinc-900 dark:text-zinc-100">Operating System</Label>
        <div className="mt-2.5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {VPS_OS_FAMILIES.map((f) => {
              const meta = OS_LOGO[f.family] ?? {
                letter: f.family[0],
                bg: "bg-zinc-100 dark:bg-zinc-800",
                text: "text-zinc-600 dark:text-zinc-300",
              };
              const Icon = meta.icon;
              const artwork = OS_ARTWORK[f.family.toLowerCase()];
              const selected = f.family === osFamily;
              const versionForFamily = selected ? osVersion : f.versions[0];

              return (
                <ClickableSurface
                  key={f.family}
                  onClick={() => onOsFamilyChange(f.family)}
                  className={
                    "flex flex-col items-center gap-2 rounded-xl border p-4 text-center motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C75BC]/40 " +
                    (selected
                      ? "border-[#1C75BC] bg-[#EFF6FF] dark:bg-zinc-900"
                      : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900")
                  }
                >
                  <span
                    className={
                      "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border " +
                      (selected
                        ? "border-[#1C75BC] bg-[#1C75BC]"
                        : "border-zinc-300 dark:border-zinc-600")
                    }
                  >
                    {selected && <Check className="h-3 w-3 text-white" strokeWidth={3} />}
                  </span>

                  {/* The real logo wins when it exists. Logos differ in
                      shape and padding, so a ringed circle gives the
                      row one consistent silhouette instead of five. */}
                  <span
                    className={
                      "flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full " +
                      (artwork
                        ? "border border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-100"
                        : meta.bg)
                    }
                  >
                    {artwork ? (
                      <img
                        src={artwork}
                        alt=""
                        aria-hidden
                        className="h-8 w-8 object-contain"
                      />
                    ) : Icon ? (
                      <Icon className={"h-6 w-6 " + meta.text} />
                    ) : (
                      <span className={"text-base font-bold " + meta.text}>{meta.letter}</span>
                    )}
                  </span>

                  <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{f.family}</span>

                  <div className="w-full" onClick={(e) => e.stopPropagation()}>
                    <Select
                      value={versionForFamily}
                      onValueChange={(v) => {
                        onOsFamilyChange(f.family);
                        onOsVersionChange(v);
                      }}
                    >
                      <SelectTrigger className="h-8 w-full text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {f.versions.map((v) => (
                          <SelectItem key={v} value={v}>
                            {v}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </ClickableSurface>
              );
            })}
          </div>
        </div>
    </>
  );
}

function PlanPicker({
  categoryKey,
  icon: Icon,
  tierId,
  currentTierId,
  onSelectTier,
  onContinue,
  hideContinue = false,
}: {
  categoryKey: PricingServiceKey;
  icon: ComponentType<{
    className?: string;
    animate?: boolean | string;
    animateOnView?: boolean | string;
    animateOnHover?: boolean | string;
    animateOnTap?: boolean | string;
    loop?: boolean;
  }>;
  tierId: string;
  // Only set in upgrade mode — the plan the subscription is on right
  // now, so it can be marked "Current Plan" instead of just another
  // selectable tier.
  currentTierId?: string;
  onSelectTier: (id: string) => void;
  onContinue: () => void;
  // Hidden when Server Details renders right below this same card (new
  // VPS subscriptions) — one shared Continue button at the bottom of
  // that section drives both instead of two separate ones stacked.
  hideContinue?: boolean;
}) {
  const [changingPlan, setChangingPlan] = useState(false);
  const tiers = SERVICE_PRICING[categoryKey];
  const tier = tiers.find((t) => t.id === tierId) ?? tiers[0];
  const theme = getTierTheme(tier.id);
  const priceDisplay = tier.priceKHR === 0 ? "FREE" : `${tier.priceKHR.toLocaleString()} KHR/${tier.period}`;
  const isCurrentTier = currentTierId != null && tier.id === currentTierId;

  return (
    <Card>
      <div className="flex items-center gap-3">
        <div className={"flex h-11 w-11 shrink-0 items-center justify-center rounded-lg " + theme.chip}>
          <Icon className={"h-5 w-5 " + theme.icon} animateOnView />
        </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="text-base font-bold text-zinc-900 dark:text-zinc-50">{tier.name}</p>
              {isCurrentTier && (
                <Badge className="border-transparent bg-zinc-100 font-bold text-zinc-600 hover:opacity-100 dark:bg-zinc-800 dark:text-zinc-300">
                  Current Plan
                </Badge>
              )}
            </div>
            <p className="text-[13px] text-zinc-500 dark:text-zinc-400">{tier.description}</p>
          </div>
        </div>

        <p className="mt-4">
          <span className={"text-2xl font-bold " + (tier.priceKHR === 0 ? "text-zinc-900 dark:text-zinc-50" : theme.icon)}>
            {priceDisplay}
          </span>
        </p>

        <ul className="mt-3 space-y-1.5 border-t border-zinc-100 pt-3 text-[13px] text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
          {tier.specs.map(([label, value]) => (
            <li key={label} className="flex items-center justify-between gap-2">
              <span className="text-zinc-500 dark:text-zinc-400">{label}</span>
              <span className="font-medium text-zinc-900 dark:text-zinc-100">{value}</span>
            </li>
          ))}
        </ul>

        <div className="mt-5 border-t border-zinc-100 pt-4 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setChangingPlan((v) => !v)}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-medium text-[#1C75BC] motion-safe:transition-colors hover:bg-[#EFF6FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C75BC]/40 dark:text-[#6FA8D8] dark:hover:bg-zinc-900"
          >
            {changingPlan ? "Hide other plans" : "Change Plan"}
            <ChevronDown
              className={"h-3.5 w-3.5 transition-transform " + (changingPlan ? "rotate-180" : "")}
              animateOnHover
              animateOnTap
            />
          </button>

          {changingPlan && (
            <RadioGroup
              value={tier.id}
              onValueChange={onSelectTier}
              className="mt-3 grid grid-cols-2 gap-2.5"
            >
              {tiers.map((t) => {
                const isSelected = t.id === tier.id;
                const isCurrent = currentTierId != null && t.id === currentTierId;
                const id = `tier-${t.id}`;
                return (
                  <Label
                    key={t.id}
                    htmlFor={id}
                    className={
                      "flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2.5 font-normal motion-safe:transition-colors " +
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C75BC]/40 " +
                      (isSelected
                        ? "border-[#1C75BC] bg-[#EFF6FF] dark:bg-zinc-900"
                        : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900")
                    }
                  >
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5 truncate text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">
                        {t.name}
                        {isCurrent && (
                          <span className="text-[11px] font-normal text-zinc-400 dark:text-zinc-500">
                            (Current)
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block text-[12px] text-zinc-500 dark:text-zinc-400">
                        {t.priceKHR === 0 ? "FREE" : `${t.priceKHR.toLocaleString()} KHR/${t.period}`}
                      </span>
                    </span>
                    <RadioGroupItem value={t.id} id={id} />
                  </Label>
                );
              })}
            </RadioGroup>
          )}
        </div>

        {!hideContinue && (
          <Button
            variant="brand"
            disabled={isCurrentTier}
            onClick={onContinue}
            className="mt-5 h-10 w-full text-sm"
          >
            {isCurrentTier ? "You're already on this plan" : `${currentTierId != null ? "Upgrade to" : "Continue with"} ${tier.name}`}
          </Button>
        )}
      </Card>
  );
}

/* "Upgrade now" vs "Schedule for later" — only shown mid-upgrade (a new
   subscription has no current plan to keep running in the meantime).
   Scheduling skips payment here; the change (and its charge) only
   happens once the date arrives. */
function SchedulePicker({
  tierName,
  currentTierName,
  priceDisplay,
  specs,
  choice,
  onChoiceChange,
  date,
  onDateChange,
  minDate,
  onContinue,
}: {
  tierName: string;
  currentTierName?: string;
  priceDisplay: string;
  specs: [string, string][];
  choice: ScheduleChoice;
  onChoiceChange: (choice: ScheduleChoice) => void;
  date: string;
  onDateChange: (date: string) => void;
  minDate: string;
  onContinue: () => void;
}) {
  const canContinue = choice === "now" || Boolean(date);

  return (
    <div className="mx-auto max-w-[440px]">
      <Card>
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              {currentTierName ? `Upgrading from ${currentTierName} to` : "Upgrading to"}
            </p>
            <p className="text-base font-bold text-zinc-900 dark:text-zinc-50">{tierName}</p>
          </div>
          <p className="text-lg font-bold text-zinc-900 dark:text-zinc-50">{priceDisplay}</p>
        </div>

        <ul className="mt-3 space-y-1.5 border-t border-zinc-100 pt-3 text-[13px] text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
          {specs.map(([label, value]) => (
            <li key={label} className="flex items-center justify-between gap-2">
              <span className="text-zinc-500 dark:text-zinc-400">{label}</span>
              <span className="font-medium text-zinc-900 dark:text-zinc-100">{value}</span>
            </li>
          ))}
        </ul>

        <p className="mt-4 border-t border-zinc-100 pt-4 text-sm font-semibold text-zinc-900 dark:border-zinc-800 dark:text-zinc-100">
          When should this take effect?
        </p>

        <RadioGroup
          value={choice}
          onValueChange={(v) => onChoiceChange(v as ScheduleChoice)}
          className="mt-3 space-y-2.5"
        >
          {(
            [
              ["now", "Upgrade now", `Pay ${priceDisplay} now — takes effect right after payment.`],
              [
                "later",
                "Schedule for later",
                `Pick a date — your current plan stays active until then, then ${priceDisplay} is charged.`,
              ],
            ] as const
          ).map(([value, label, hint]) => {
            const id = `schedule-${value}`;
            const isSelected = choice === value;
            return (
              <Label
                key={value}
                htmlFor={id}
                className={
                  "flex cursor-pointer items-start justify-between gap-3 rounded-lg border px-3 py-2.5 font-normal motion-safe:transition-colors " +
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C75BC]/40 " +
                  (isSelected
                    ? "border-[#1C75BC] bg-[#EFF6FF] dark:bg-zinc-900"
                    : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900")
                }
              >
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">
                    {label}
                  </span>
                  <span className="mt-0.5 block text-[12px] text-zinc-500 dark:text-zinc-400">{hint}</span>
                </span>
                <RadioGroupItem value={value} id={id} className="mt-0.5" />
              </Label>
            );
          })}
        </RadioGroup>

        {choice === "later" && (
          <div className="mt-3">
            <Label htmlFor="schedule-date" className="text-zinc-900 dark:text-zinc-100">
              Upgrade date
            </Label>
            <Input
              id="schedule-date"
              type="date"
              min={minDate}
              value={date}
              onChange={(e) => onDateChange(e.target.value)}
              className="mt-2"
            />
          </div>
        )}

        <Button
          variant="brand"
          disabled={!canContinue}
          onClick={onContinue}
          className="mt-5 h-10 w-full text-sm"
        >
          Continue
        </Button>
      </Card>
    </div>
  );
}

function SubscribeSummary({
  name,
  priceDisplay,
  currentTierName,
}: {
  name: string;
  priceDisplay: string;
  currentTierName?: string;
}) {
  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {currentTierName ? `Upgrading from ${currentTierName} to` : "Subscribing to"}
          </p>
          <p className="text-base font-bold text-zinc-900 dark:text-zinc-50">{name}</p>
        </div>
        <p className="text-lg font-bold text-zinc-900 dark:text-zinc-50">{priceDisplay}</p>
      </div>
    </Card>
  );
}

function SuccessPage({
  categoryLabel,
  tierName,
  priceDisplay,
  isUpgrade,
  scheduledDate,
  onDone,
}: {
  categoryLabel: string;
  tierName: string;
  priceDisplay: string;
  isUpgrade?: boolean;
  scheduledDate?: string;
  onDone: () => void;
}) {
  return (
    <div className="mx-auto flex max-w-[440px] flex-col items-center gap-4 py-10 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-500/10">
        <CheckCircle2 className="h-9 w-9 text-emerald-500" animateOnView />
      </div>
      <div>
        <p className="text-xl font-bold text-zinc-900 dark:text-zinc-50">
          {scheduledDate ? "Upgrade Scheduled" : isUpgrade ? "Plan Upgraded" : "Subscription Active"}
        </p>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          {scheduledDate
            ? `Your plan will change to ${tierName} (${priceDisplay}) on ${formatScheduleDate(scheduledDate)}. You won't be charged until then.`
            : isUpgrade
            ? `You've upgraded to the ${tierName} plan (${priceDisplay}) for ${categoryLabel}.`
            : `You're now on the ${tierName} plan (${priceDisplay}) for ${categoryLabel}.`}
        </p>
      </div>

      <Button variant="brand" onClick={onDone} className="mt-2 h-10 w-full text-sm">
        Done
      </Button>
    </div>
  );
}

export function SubscribePage({
  categoryKey,
  categoryLabel,
  icon,
  initialTierId,
  mode = "new",
  onDone,
  onCancel,
}: {
  categoryKey: PricingServiceKey;
  categoryLabel: string;
  icon: ComponentType<{
    className?: string;
    animate?: boolean | string;
    animateOnView?: boolean | string;
    animateOnHover?: boolean | string;
    animateOnTap?: boolean | string;
    loop?: boolean;
  }>;
  initialTierId: string;
  // "upgrade" treats initialTierId as the subscription's current plan
  // (marked "Current Plan", can't re-select/pay for it) instead of just
  // a pre-picked starting point.
  mode?: SubscribeMode;
  // Called with the tier actually bought — the Plan step lets you
  // change it right up until payment, so it can end up different from
  // initialTierId; callers that need to record which plan won (e.g.
  // Database Backup, scoped to one instance) read it from here rather
  // than re-reading initialTierId. `scheduledDate` is set only when the
  // upgrade was scheduled for later rather than applied now.
  // `server` carries the hostname/OS/region collected mid-flow — only
  // set for a brand-new VPS subscription, since that's the only case
  // with a server left to provision.
  onDone: (
    tierId: string,
    scheduledDate?: string,
    server?: {
      hostname: string;
      os: string;
      region: string;
      snapshotEnabled: boolean;
      snapshotTierId?: string;
      // Final resources after any Service Specification add-ons, so the
      // provisioned server shows what was actually paid for rather than
      // the plan's bundled defaults.
      specs?: { cpu: string; memory: string; storage: string };
      // Extra addresses bought/attached in the Network step — assigned
      // to the server once it has a name.
      extraIpIds?: string[];
    }
  ) => void;
  onCancel: () => void;
}) {
  const isUpgrade = mode === "upgrade";
  const isNewVps = categoryKey === "vps" && !isUpgrade;
  const tiers = SERVICE_PRICING[categoryKey];
  const [step, setStep] = useState<Step>(isNewVps ? "resource" : "plan");
  /* Only CPU starts open — the page arrives as a short stack of
     collapsed rows rather than five screens of controls, and "Next"
     at the bottom of a row closes it and opens the one after. Nothing
     is gated: every row's own chevron still opens it at any time, in
     any order, and nothing auto-closes behind your back. Only Server
     Details (hostname + OS) genuinely has to be filled in, so it's
     what the Checkout button waits on. */
  /* One step on screen at a time, with a rail down the left showing
     the whole route and a Review screen at the end. The rail is
     navigation, not a gate — any row jumps straight to its step, in
     any order — but there's a single place to look at any moment, and
     a stop before checkout where everything chosen is listed and
     nothing has been charged yet. */
  const [vpsStepIndex, setVpsStepIndex] = useState(0);
  /* Every step you've opened stays open. Once a row has been visited
     it's ticked on the rail and clickable forever after, so going back
     to change something never costs you the way forward — the gate is
     only ever in front of you, never behind. */
  const [vpsVisited, setVpsVisited] = useState<number[]>([0]);
  const [tierId, setTierId] = useState(() => {
    // A new VPS only lists the first few plans, so a link pointing at
    // one past them would select a row that isn't on screen.
    const selectable = isNewVps ? tiers.slice(0, VPS_PRESET_PLAN_COUNT) : tiers;
    return selectable.some((t) => t.id === initialTierId) ? initialTierId : selectable[0].id;
  });
  // Preset vs. a self-sized server. The chosen plan is kept either way,
  // so switching back to Plan returns to whatever tier was picked
  // rather than resetting it.
  const [vpsPlanMode, setVpsPlanMode] = useState<VpsPlanMode>("preset");
  const [customSpecChoices, setCustomSpecChoices] = useState<Record<string, number>>({});
  const [scheduleChoice, setScheduleChoice] = useState<ScheduleChoice>("now");
  const [scheduledDate, setScheduledDate] = useState("");
  const [hostname, setHostname] = useState("");
  const [osFamily, setOsFamily] = useState(VPS_OS_FAMILIES[0].family);
  const [osVersion, setOsVersion] = useState(VPS_OS_FAMILIES[0].versions[0]);
  const [province, setProvince] = useState(VPS_PROVINCES[0].name);
  /* A server holds exactly one public address, so this is a single
     choice rather than a list: the free one, an idle address already
     on the account, one bought right here, or none. Addresses are
     account-level, same store VPS → IP Address reads, so one bought
     here shows up there too. */
  const [ipAddresses, setIpAddresses] = useState(() => [...VPS_IP_ADDRESSES]);
  const [publicIpChoice, setPublicIpChoice] = useState("free");
  /* Buying an address is a charge, so it goes through the same two
     popups a plan does — pick a method, then pay — rather than a
     confirm that spends money on an OK. */
  const [buyIpOpen, setBuyIpOpen] = useState(false);
  const [ipPayOpen, setIpPayOpen] = useState(false);
  const ownedIps = ipAddresses.filter((ip) => ip.kind === "extra" && !ip.assignedTo);
  const chosenIp = ipAddresses.find((ip) => ip.id === publicIpChoice);
  // Only a bought address costs anything; the free one and "none" don't.
  const extraIpKHR = chosenIp ? EXTRA_IP_PRICE_KHR : 0;
  function buyExtraIp() {
    const bought = buyVpsIpAddress({ label: hostname.trim() || undefined });
    setIpAddresses((prev) => [...prev, bought]);
    // Bought for *this* server, so it becomes its address — buying one
    // and then having to pick it would be asking twice.
    setPublicIpChoice(bought.id);
  }
  // SSH keys are account-level and reusable — same store Create VPS
  // reads/writes, so a key added in either place shows up in both.
  const [sshKeys, setSshKeys] = useState(() => [...VPS_SSH_KEYS]);
  // Nothing is attached by default — a key on the account isn't the same
  // as a key you meant to put on *this* server, and the step is optional
  // anyway, so it starts empty and waits to be picked via "Add".
  const [selectedSshKeyIds, setSelectedSshKeyIds] = useState<string[]>([]);
  const [sshDialogOpen, setSshDialogOpen] = useState(false);
  const [vpsPaymentDialogOpen, setVpsPaymentDialogOpen] = useState(false);
  // Snapshot protection is opt-in and priced separately — off until
  // asked for, same default Create VPS uses.
  const [snapshotEnabled, setSnapshotEnabled] = useState(false);
  const [snapshotTierId, setSnapshotTierId] = useState(SNAPSHOT_TIERS[0].id);
  // Chosen *totals* per resource. Empty means "whatever the plan
  // includes" — and since every read clamps to the plan's baseline,
  // switching to a bigger plan can never leave a stale smaller number
  // behind.
  const [specChoices, setSpecChoices] = useState<Record<string, number>>({});
  // Same opt-in shape as Snapshot Protection: off means the server runs
  // exactly what its plan includes and nothing extra is billed. The
  // picked totals survive toggling off, so flipping it back restores
  // them instead of resetting the whole step.
  const [specEnabled, setSpecEnabled] = useState(false);
  // Switching family (vs. just picking a version within the same one)
  // resets the version to that family's first — the old value may not
  // even exist on the new one's list.
  function selectOsFamily(family: string) {
    setOsFamily(family);
    setOsVersion(VPS_OS_FAMILIES.find((f) => f.family === family)?.versions[0] ?? "");
  }
  function selectExistingSshKey(id: string) {
    setSelectedSshKeyIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }
  function removeSshKey(id: string) {
    setSelectedSshKeyIds((prev) => prev.filter((existing) => existing !== id));
  }
  function createNewSshKey(key: { name: string; publicKey: string }) {
    const saved = addVpsSshKey(key);
    setSshKeys((prev) => [...prev, saved]);
    setSelectedSshKeyIds((prev) => [...prev, saved.id]);
  }
  function updateExistingSshKey(id: string, key: { name: string; publicKey: string }) {
    updateVpsSshKey(id, key);
    setSshKeys((prev) => prev.map((k) => (k.id === id ? { ...k, ...key } : k)));
  }
  function deleteExistingSshKey(id: string) {
    deleteVpsSshKey(id);
    setSshKeys((prev) => prev.filter((k) => k.id !== id));
    setSelectedSshKeyIds((prev) => prev.filter((existing) => existing !== id));
  }
  const [method, setMethod] = useState<PaymentSelection | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [addCardOpen, setAddCardOpen] = useState(false);
  // Same shared SAVED_CARDS array Wallet/Top Up read — a card added
  // there (or right here, mid-flow) is a "no scan needed" choice.
  const [cards, setCards] = useState<SavedCard[]>(() => [...SAVED_CARDS]);
  // Tomorrow — a schedule can't be for today or the past.
  const minScheduleDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  }, []);
  const isScheduled = isUpgrade && scheduleChoice === "later" && Boolean(scheduledDate);

  const currentTierId = isUpgrade ? initialTierId : undefined;
  const currentTierName = tiers.find((t) => t.id === currentTierId)?.name;
  const presetTier = tiers.find((t) => t.id === tierId) ?? tiers[0];
  // A custom build is handed downstream as an ordinary plan, so the
  // rail, totals, checkout and the provisioned instance all read it the
  // same way they read a preset one.
  const tier =
    isNewVps && vpsPlanMode === "custom" ? customPlan(customSpecChoices) : presetTier;
  const priceDisplay = tier.priceKHR === 0 ? "FREE" : `${tier.priceKHR.toLocaleString()} KHR/${tier.period}`;
  const isFree = tier.priceKHR === 0;
  // The only thing standing between here and checkout. OS always has a
  // family/version picked, so in practice this is "name your server".
  const canCheckoutVps = hostname.trim().length > 0 && Boolean(osFamily && osVersion);

  /* Where the walk is, and the one-line summary each step reports —
     the rail and the review list read the same function, so what a
     step says about itself can't differ between the two places it's
     shown. */
  const onVpsReview = vpsStepIndex === VPS_REVIEW_INDEX;
  const currentVpsStep = VPS_WIZARD_STEPS[vpsStepIndex] ?? VPS_WIZARD_STEPS[0];

  /* The required step is a gate, not a warning. You can reach it and
     everything before it freely, but nothing past it opens until it's
     filled in — so the rail rows beyond it go dead and Next won't
     move. Letting someone walk the whole flow and only discover at
     checkout that one field was empty is the thing this prevents. */
  const vpsRequiredIndex = VPS_WIZARD_STEPS.findIndex((s) => s.step === VPS_REQUIRED_STEP);
  function vpsStepLocked(idx: number) {
    // A step you've already been through is never shut again, even if
    // the required field is later emptied — you'd be locked out of the
    // very screens you'd use to look around while fixing it.
    if (vpsVisited.includes(idx)) return false;
    return !canCheckoutVps && idx > vpsRequiredIndex;
  }
  function goToVpsStep(idx: number) {
    setVpsStepIndex(idx);
    setVpsVisited((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
  }
  function vpsSummaryFor(s: Step) {
    return vpsStepSummary(s, {
      tier,
      province,
      hostname,
      osFamily,
      osVersion,
      sshKeys,
      selectedSshKeyIds,
      snapshotEnabled,
      snapshotTierId,
      specChoices,
      specEnabled: addOnsActive,
      publicIp: chosenIp ? chosenIp.address : publicIpChoice,
    });
  }

  /* A free tier skips payment but configures the same server, so both
     paths hand over the same payload. */
  function checkoutVps() {
    if (isFree) {
      onDone(tier.id, undefined, {
        hostname,
        os: `${osFamily} ${osVersion}`,
        region: province,
        snapshotEnabled,
        snapshotTierId: snapshotEnabled ? snapshotTier.id : undefined,
        specs: purchasedSpecs,
      });
    } else {
      setVpsPaymentDialogOpen(true);
    }
  }
  // One checkout, two subscriptions: the server plan plus snapshot
  // protection when it's switched on. Every VPS price shown from here
  // on — rail total, Checkout button, payment dialog — is this number.
  const snapshotTier = SNAPSHOT_TIERS.find((t) => t.id === snapshotTierId) ?? SNAPSHOT_TIERS[0];
  // The spec add-on scales a *plan*; a custom build already sets every
  // resource directly, so it never stacks on top of one.
  const addOnsActive = specEnabled && !(isNewVps && vpsPlanMode === "custom");
  const specExtraKHR = specExtraCost(tier, specChoices, addOnsActive);
  const vpsTotalKHR =
    tier.priceKHR + specExtraKHR + extraIpKHR + (snapshotEnabled ? snapshotTier.priceKHR : 0);
  const resolvedSpecs = finalSpecs(tier, specChoices, addOnsActive);
  const purchasedSpecs = {
    cpu: resolvedSpecs["vCPU"],
    memory: resolvedSpecs["RAM"],
    storage: resolvedSpecs["SSD Storage"],
  };

  /* The running total as one charge per line. The layout trades the
     summary column for page width, so the total has to be able to
     live in a strip — and a strip is only honest if it can show what
     makes it up. */
  const vpsBreakdown: { step: Step; label: string; detail: string; price: number }[] = [
    { step: "resource", label: "Plan", detail: tier.name, price: tier.priceKHR },
  ];
  if (specExtraKHR > 0) {
    vpsBreakdown.push({
      step: "resource",
      label: "Add-ons",
      detail: "Service Specification",
      price: specExtraKHR,
    });
  }
  if (chosenIp) {
    vpsBreakdown.push({
      step: "network",
      label: "Public Network",
      detail: chosenIp.address,
      price: EXTRA_IP_PRICE_KHR,
    });
  }
  if (snapshotEnabled) {
    vpsBreakdown.push({
      step: "snapshot",
      label: "Snapshot",
      detail: snapshotTier.name,
      price: snapshotTier.priceKHR,
    });
  }
  const vpsSpecLine = ["vCPU", "RAM", "SSD Storage"]
    .map((k) => resolvedSpecs[k])
    .filter(Boolean)
    .join(" · ");

  return (
    <div>
      {step !== "success" && (
        <>
          <button
            type="button"
            onClick={onCancel}
            className="flex items-center gap-1.5 text-sm font-medium text-[#1C75BC] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C75BC]/40 dark:text-[#6FA8D8]"
          >
            <ChevronLeft className="h-4 w-4" animateOnHover animateOnTap />
            Back
          </button>

          <h1 className="mt-3 text-[30px] font-bold leading-none tracking-[-0.02em] text-zinc-900 dark:text-zinc-50">
            {isUpgrade ? `Upgrade ${categoryLabel} Plan` : `Subscribe to ${categoryLabel}`}
          </h1>
        </>
      )}

      <div className="mt-7">
        {step === "plan" && (
          <div className="mx-auto max-w-[520px]">
            <PlanPicker
              categoryKey={categoryKey}
              icon={icon}
              tierId={tierId}
              currentTierId={currentTierId}
              onSelectTier={setTierId}
              onContinue={() => {
                if (isUpgrade) {
                  setScheduleChoice("now");
                  setScheduledDate("");
                  setStep("schedule");
                } else {
                  setStep(isFree ? "success" : "method");
                }
              }}
            />
          </div>
        )}

        {/* The brand-new VPS config, as a guided walk with a review at
            the end: one step on screen, the whole route on the rail to
            its left, and a last screen listing every choice with an
            Edit beside it before anything is charged. The rail is
            navigation rather than a gate — any step is reachable in any
            order — but there's only ever one thing to look at. */}
        {isNewVps && (
          /* The min-height is what makes the total bar pin rather than
             merely trail the content: `sticky bottom-0` only has room
             to stick while its container reaches past the fold, and a
             short step (Location is two lines) otherwise leaves the
             price floating mid-page. */
          <div className="flex min-h-[calc(100vh-14rem)] flex-col">
          <div className="grid flex-1 grid-cols-1 items-start gap-6 lg:grid-cols-[232px_minmax(0,1fr)]">
            {/* The route, including the stop at the end. */}
            <nav className="min-w-0 lg:sticky lg:top-0">
              <ol className="relative">
                {[...VPS_WIZARD_STEPS, { step: "review" as Step, label: "Review & confirm" }].map(
                  (s, idx) => {
                    const active = idx === vpsStepIndex;
                    // Ticked because you've been there, not because
                    // the cursor happens to be further along.
                    const behind = !active && vpsVisited.includes(idx);
                    const locked = vpsStepLocked(idx);
                    const RowIcon = idx === VPS_REVIEW_INDEX ? Check : vpsStepIcon(s.step);
                    return (
                      <li key={s.label} className="relative">
                        {/* The line only runs between real steps — it
                            stops where the route stops. */}
                        {idx < VPS_REVIEW_INDEX && (
                          <span
                            aria-hidden
                            className={
                              "absolute left-[22px] top-[30px] bottom-[-6px] w-0.5 rounded-full motion-safe:transition-colors " +
                              (behind ? "bg-[#1C75BC]" : "bg-zinc-200 dark:bg-zinc-700")
                            }
                          />
                        )}
                        <button
                          type="button"
                          disabled={locked}
                          onClick={() => goToVpsStep(idx)}
                          aria-current={active ? "step" : undefined}
                          title={locked ? "Name your server first" : undefined}
                          className={
                            "relative flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left motion-safe:transition-colors " +
                            (active
                              ? "bg-[#EFF6FF] dark:bg-zinc-800"
                              : locked
                              ? "cursor-not-allowed opacity-40"
                              : "hover:bg-zinc-50 dark:hover:bg-zinc-900")
                          }
                        >
                          <VpsStepDot
                            index={idx}
                            state={active ? "active" : behind ? "done" : "idle"}
                            size="sm"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5">
                              <RowIcon
                                className={
                                  "h-3 w-3 shrink-0 " +
                                  (active ? "text-[#1C75BC] dark:text-[#6FA8D8]" : "text-zinc-400")
                                }
                              />
                              <span
                                className={
                                  "truncate text-[13px] font-semibold " +
                                  (active
                                    ? "text-[#1C75BC] dark:text-[#6FA8D8]"
                                    : "text-zinc-900 dark:text-zinc-100")
                                }
                              >
                                {s.label}
                              </span>
                            </span>
                            {idx < VPS_REVIEW_INDEX && (
                              <span className="mt-0.5 flex items-center gap-1.5">
                                <span className="min-w-0 truncate text-[11.5px] text-zinc-500 dark:text-zinc-400">
                                  {vpsSummaryFor(s.step) ?? VPS_STEP_META[s.step]?.hint}
                                </span>
                                <VpsStepBadge step={s.step} canCheckout={canCheckoutVps} />
                              </span>
                            )}
                          </span>
                        </button>
                      </li>
                    );
                  }
                )}
              </ol>
            </nav>

            <div className="min-w-0">
              <Card className="rounded-2xl">
                <div className="flex items-start gap-3 border-b border-zinc-100 pb-4 dark:border-zinc-800">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] dark:bg-zinc-800">
                    {onVpsReview ? (
                      <Check className="h-5 w-5 text-[#1C75BC] dark:text-[#6FA8D8]" />
                    ) : (
                      (() => {
                        const StepIcon = vpsStepIcon(currentVpsStep.step);
                        return <StepIcon className="h-5 w-5 text-[#1C75BC] dark:text-[#6FA8D8]" />;
                      })()
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                        {onVpsReview ? "Review & confirm" : currentVpsStep.label}
                      </h3>
                      {!onVpsReview && (
                        <VpsStepBadge step={currentVpsStep.step} canCheckout={canCheckoutVps} />
                      )}
                    </div>
                    <p className="mt-0.5 text-[12.5px] text-zinc-500 dark:text-zinc-400">
                      {onVpsReview
                        ? "Everything you've chosen, before anything is charged."
                        : `Step ${vpsStepIndex + 1} of ${VPS_WIZARD_STEPS.length} · ${
                            VPS_STEP_META[currentVpsStep.step]?.hint
                          }`}
                    </p>
                  </div>
                </div>

                {onVpsReview ? (
                  /* The plan and what it costs, and nothing else. The
                     rail already carries every step's current value and
                     jumps straight to it, so a second editable list of
                     the same six rows was the same information twice —
                     and the one place it differed was where it broke. */
                  <div className="mt-4 space-y-4">
                    <VpsPlanSummaryCard tier={tier} specOverride={resolvedSpecs} />
                    <VpsBreakdownPanel
                      rows={vpsBreakdown}
                      specLine={vpsSpecLine}
                      className="rounded-xl border"
                    />
                    <p className="text-[12.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                      To change anything, use Back or pick the step on the left — nothing is
                      charged until you check out.
                    </p>
                  </div>
                ) : (
                  <div className="mt-4">
                    {currentVpsStep.step === "resource" && (
                      <VpsResourceStep
                        tierId={tierId}
                        onSelectTier={setTierId}
                        tier={presetTier}
                        planMode={vpsPlanMode}
                        onPlanModeChange={setVpsPlanMode}
                        customChoices={customSpecChoices}
                        onCustomChange={(key, qty) =>
                          setCustomSpecChoices((prev) => ({ ...prev, [key]: qty }))
                        }
                        specEnabled={specEnabled}
                        onSpecEnabledChange={setSpecEnabled}
                        specChoices={specChoices}
                        onSpecChange={(key, added) =>
                          setSpecChoices((prev) => ({ ...prev, [key]: added }))
                        }
                      />
                    )}
                    {currentVpsStep.step === "location" && (
                      <VpsLocationStep province={province} onProvinceChange={setProvince} />
                    )}
                    {currentVpsStep.step === "os" && (
                      <VpsServerDetailsStep
                        hostname={hostname}
                        onHostnameChange={setHostname}
                        osFamily={osFamily}
                        onOsFamilyChange={selectOsFamily}
                        osVersion={osVersion}
                        onOsVersionChange={setOsVersion}
                      />
                    )}
                    {currentVpsStep.step === "ssh" && (
                      <VpsSshKeyStep
                        sshKeys={sshKeys}
                        selectedSshKeyIds={selectedSshKeyIds}
                        onSelect={selectExistingSshKey}
                        onRemove={removeSshKey}
                        onOpenDialog={() => setSshDialogOpen(true)}
                      />
                    )}
                    {currentVpsStep.step === "network" && (
                      <VpsNetworkStep
                        publicIpChoice={publicIpChoice}
                        onPublicIpChoiceChange={setPublicIpChoice}
                        ownedIps={ownedIps}
                        onBuy={() => setBuyIpOpen(true)}
                      />
                    )}
                    {currentVpsStep.step === "snapshot" && (
                      <VpsSnapshotStep
                        enabled={snapshotEnabled}
                        onEnabledChange={setSnapshotEnabled}
                        tierId={snapshotTierId}
                        onSelectTier={setSnapshotTierId}
                      />
                    )}
                  </div>
                )}
              </Card>

            </div>
          </div>

          {/* Full width, under both columns: the price belongs to the
              whole purchase, not to the step you happen to be on, and
              a bar narrower than the page it summarises reads like it
              belongs to one column. */}
          <VpsStickyTotalBar
                total={vpsTotalKHR}
                rows={vpsBreakdown}
                specLine={vpsSpecLine}
              >
            <Button
              variant="outline"
              disabled={vpsStepIndex === 0}
              onClick={() => goToVpsStep(vpsStepIndex - 1)}
              className="h-11 text-sm"
            >
              Back
            </Button>
            {onVpsReview ? (
              <Button
                variant="brand"
                disabled={!canCheckoutVps}
                onClick={checkoutVps}
                className="h-11 px-6 text-sm font-semibold"
              >
                Done
              </Button>
            ) : (
              <Button
                variant="brand"
                /* Nothing past the required step opens until it's
                   filled in — the gate is here as well as on the rail,
                   so there's no way around it. The label stays "Next"
                   either way; the reason it's shut is spelled out on
                   the step itself, not on the button. */
                disabled={vpsStepLocked(vpsStepIndex + 1)}
                onClick={() => goToVpsStep(vpsStepIndex + 1)}
                className="h-11 px-6 text-sm font-semibold"
              >
                Next
              </Button>
            )}
          </VpsStickyTotalBar>
          </div>
        )}

        {step === "schedule" && (
          <SchedulePicker
            tierName={tier.name}
            currentTierName={currentTierName}
            priceDisplay={priceDisplay}
            specs={tier.specs}
            choice={scheduleChoice}
            onChoiceChange={setScheduleChoice}
            date={scheduledDate}
            onDateChange={setScheduledDate}
            minDate={minScheduleDate}
            onContinue={() => {
              if (scheduleChoice === "later") {
                setStep("success");
              } else {
                setStep(isFree ? "success" : "method");
              }
            }}
          />
        )}

        {step === "method" && (
          <PaymentMethodPicker
            summary={
              <SubscribeSummary
                name={tier.name}
                priceDisplay={priceDisplay}
                currentTierName={isUpgrade ? currentTierName : undefined}
              />
            }
            payLabel={`Pay ${tier.priceKHR.toLocaleString()} KHR`}
            amount={tier.priceKHR}
            allowBG
            selected={method}
            cards={cards}
            onSelect={setMethod}
            onPay={() => setPayOpen(true)}
            onAddCard={() => setAddCardOpen(true)}
          />
        )}

        {step === "success" && (
          <SuccessPage
            categoryLabel={categoryLabel}
            tierName={tier.name}
            priceDisplay={priceDisplay}
            isUpgrade={isUpgrade}
            scheduledDate={isScheduled ? scheduledDate : undefined}
            onDone={() =>
              onDone(
                tier.id,
                isScheduled ? scheduledDate : undefined,
                isNewVps
                  ? {
                      hostname,
                      os: `${osFamily} ${osVersion}`,
                      region: province,
                      snapshotEnabled,
                      snapshotTierId: snapshotEnabled ? snapshotTier.id : undefined,
                      specs: purchasedSpecs,
                      extraIpIds: chosenIp ? [chosenIp.id] : [],
                    }
                  : undefined
              )
            }
          />
        )}
      </div>

      {step === "schedule" && (
        <div className="mx-auto mt-3 max-w-[440px]">
          <button
            type="button"
            onClick={() => setStep("plan")}
            className="text-sm font-medium text-[#1C75BC] hover:underline dark:text-[#6FA8D8]"
          >
            ← Change plan
          </button>
        </div>
      )}

      {step === "method" && (
        <div className="mx-auto mt-3 max-w-[440px]">
          <button
            type="button"
            onClick={() => setStep("plan")}
            className="text-sm font-medium text-[#1C75BC] hover:underline dark:text-[#6FA8D8]"
          >
            ← Change plan
          </button>
        </div>
      )}

      <PayDialog
        open={payOpen}
        onOpenChange={setPayOpen}
        amount={isNewVps ? vpsTotalKHR : tier.priceKHR}
        selection={resolvePaymentSelection(method, cards)}
        onSuccess={() => {
          setPayOpen(false);
          if (isNewVps) {
            // Payment happened inside the Checkout popup — there's no
            // separate Success page to land on, just straight through
            // to the server that's now actually provisioned.
            setVpsPaymentDialogOpen(false);
            onDone(tier.id, undefined, {
              hostname,
              os: `${osFamily} ${osVersion}`,
              region: province,
              snapshotEnabled,
              snapshotTierId: snapshotEnabled ? snapshotTier.id : undefined,
              specs: purchasedSpecs,
            });
          } else {
            setStep("success");
          }
        }}
      />

      <AddCardDialog
        open={addCardOpen}
        onOpenChange={setAddCardOpen}
        onSave={(card) => {
          const saved = addSavedCard(card);
          setCards((prev) => [...prev, saved]);
          setMethod(`card:${saved.id}`);
        }}
      />

      {isNewVps && (
        <SelectSshKeyDialog
          open={sshDialogOpen}
          onOpenChange={setSshDialogOpen}
          availableKeys={sshKeys.filter((k) => !selectedSshKeyIds.includes(k.id))}
          onSelectExisting={selectExistingSshKey}
          onCreateNew={createNewSshKey}
          onUpdateExisting={updateExistingSshKey}
          onDeleteExisting={deleteExistingSshKey}
        />
      )}

      {isNewVps && (
        <Dialog open={buyIpOpen} onOpenChange={setBuyIpOpen}>
          <DialogContent className="max-w-[480px]">
            <DialogHeader>
              <DialogTitle>Buy a public address</DialogTitle>
              <DialogDescription>
                It&apos;s added to your account straight away and becomes this server&apos;s
                address instead of the free one.
              </DialogDescription>
            </DialogHeader>
            <PaymentMethodPicker
              summary={
                <Card>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                        Public IPv4 address
                      </p>
                      <p className="mt-0.5 text-[12.5px] text-zinc-500 dark:text-zinc-400">
                        Billed monthly · release it any time under VPS → IP Address to stop the
                        charge.
                      </p>
                    </div>
                    <p className="shrink-0 whitespace-nowrap text-sm font-bold text-zinc-900 dark:text-zinc-50">
                      {EXTRA_IP_PRICE_KHR.toLocaleString()} KHR
                      <span className="font-medium text-zinc-400">/mo</span>
                    </p>
                  </div>
                </Card>
              }
              payLabel={`Pay ${EXTRA_IP_PRICE_KHR.toLocaleString()} KHR`}
              amount={EXTRA_IP_PRICE_KHR}
              allowBG
              selected={method}
              cards={cards}
              onSelect={setMethod}
              onPay={() => setIpPayOpen(true)}
              onAddCard={() => setAddCardOpen(true)}
            />
          </DialogContent>
        </Dialog>
      )}

      {isNewVps && (
        <PayDialog
          open={ipPayOpen}
          onOpenChange={setIpPayOpen}
          amount={EXTRA_IP_PRICE_KHR}
          selection={resolvePaymentSelection(method, cards)}
          onSuccess={() => {
            // Paid for, so it exists now — on the account, and on this
            // server, without a second decision to make.
            buyExtraIp();
            setIpPayOpen(false);
            setBuyIpOpen(false);
          }}
        />
      )}

      {isNewVps && (
        <Dialog open={vpsPaymentDialogOpen} onOpenChange={setVpsPaymentDialogOpen}>
          <DialogContent className="max-w-[480px]">
            <DialogHeader>
              <DialogTitle>Checkout</DialogTitle>
              <DialogDescription>Choose how you&apos;d like to pay for this server.</DialogDescription>
            </DialogHeader>
            <PaymentMethodPicker
              summary={
                <VpsCostSummary
                  tier={tier}
                  specChoices={specChoices}
                  specEnabled={specEnabled}
                  snapshotEnabled={snapshotEnabled}
                  snapshotTier={snapshotTier}
                  total={vpsTotalKHR}
                />
              }
              payLabel={`Pay ${vpsTotalKHR.toLocaleString()} KHR`}
              amount={vpsTotalKHR}
              allowBG
              selected={method}
              cards={cards}
              onSelect={setMethod}
              onPay={() => setPayOpen(true)}
              onAddCard={() => setAddCardOpen(true)}
            />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
