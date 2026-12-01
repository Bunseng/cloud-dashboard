import { useMemo, useState } from "react";
import { ArrowLeftRight, Check, CircleX, Globe, Lock, RotateCw, Settings2 } from "lucide-react";

import { Plus } from "@/components/animate-ui/icons/plus";
import { Server } from "@/components/animate-ui/icons/server";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import {
  CopyIconButton,
  PILL_TABS_LIST_CLASS,
  PILL_TAB_TRIGGER_CLASS,
} from "../../components/atoms";
import { VPS_INSTANCES } from "./vpsInstances";

/* ------------------------------------------------------------------ *
 * VPS → IP Address — the account's addresses, one level up from any
 * single server, the same way SSH Keys and Snapshots sit beside
 * Instances rather than inside one.
 *
 * The project gets exactly one free IPv4 — not one per server — so the
 * list has a single Included row and everything else on it was bought.
 * An address is only useful in relation to a server, so each row says
 * which instance holds it (and links straight to it), and an idle one
 * is called out rather than left as a blank cell.
 * ------------------------------------------------------------------ */

/** The project's one free address, or one bought on top of it. */
export type IpKind = "included" | "extra";

export interface VpsIpAddress {
  id: string;
  address: string;
  kind: IpKind;
  /** Instance name, or undefined when the address is held but idle. */
  assignedTo?: string;
  /** The address the server was provisioned with — it can't be detached. */
  primary?: boolean;
  label?: string;
  addedOn: string;
  /* A bought address is a subscription like any plan: it recharges
     every month and is kept for as long as it's paid for. That's why
     nothing here deletes one — the renewal date is the honest answer
     to "how long do I have this?". The free one never renews. */
  renewsOn?: string;
  /** Scheduled to stop renewing — kept until the period ends. */
  cancelScheduled?: boolean;
}

/** Same day next month, which is what a monthly subscription does. */
const IP_RENEWAL_DATE = "18 Dec 2026";

const INSTANCE_NAMES = Object.keys(VPS_INSTANCES);

/** What one extra address costs per month, on top of the free one. */
export const EXTRA_IP_PRICE_KHR = 8_000;

/* Seeded from the instances themselves, so what this page lists is
   exactly what each server's Network & Access card already shows — the
   two can't drift apart. One row per server: its own IPv4. The free
   allowance belongs to the project, not to each server, so only the
   first of them is Included; every server after it is on a bought
   address, which is exactly what a second server costs in practice. */
export const VPS_IP_ADDRESSES: VpsIpAddress[] = INSTANCE_NAMES.map((name, i) => ({
  id: i === 0 ? "ip-included-1" : `ip-seed-${i + 1}`,
  address: VPS_INSTANCES[name].network.publicIp,
  kind: i === 0 ? ("included" as const) : ("extra" as const),
  assignedTo: name,
  primary: true,
  // No seeded label: an address can move to another server, and a label
  // naming the one it started on would be a lie the moment it did. The
  // "Attached to" column already says where it is; a label is for what
  // you call it ("shop.example.com"), which only you can know.
  addedOn: "Nov 2, 2026",
  renewsOn: i === 0 ? undefined : IP_RENEWAL_DATE,
}));

let ipSeq = VPS_IP_ADDRESSES.length;

/* Addresses aren't typed in — they're allocated out of the pool when
   you buy one, the same way a server's own address is. */
function nextPoolAddress(): string {
  let n = 40 + ipSeq;
  while (VPS_IP_ADDRESSES.some((ip) => ip.address === `203.0.113.${n}`)) n += 1;
  return `203.0.113.${n}`;
}

export function buyVpsIpAddress(
  details: Pick<VpsIpAddress, "assignedTo" | "label">
): VpsIpAddress {
  ipSeq += 1;
  const created: VpsIpAddress = {
    ...details,
    id: `ip-${ipSeq}`,
    address: nextPoolAddress(),
    kind: "extra",
    addedOn: "Today",
    renewsOn: IP_RENEWAL_DATE,
  };
  VPS_IP_ADDRESSES.push(created);
  return created;
}

/* A server answers on exactly one public address, so attaching one
   isn't additive — whatever was there steps aside and waits on the
   account, still owned and still paid for, ready to go somewhere else
   or come back. Everything that moves an address goes through here, so
   there's no path that can leave a server holding two. */
export function assignVpsIpAddress(id: string, instance?: string) {
  const ip = VPS_IP_ADDRESSES.find((x) => x.id === id);
  if (!ip) return;

  // Both ends of a move are affected: the server losing the address and
  // the one gaining it each need a restart before the change is real.
  const previousServer = ip.assignedTo;

  if (instance) {
    for (const other of VPS_IP_ADDRESSES) {
      if (other.id !== id && other.assignedTo === instance) {
        other.assignedTo = undefined;
        other.primary = false;
      }
    }
  }

  ip.assignedTo = instance;
  ip.primary = Boolean(instance);

  const target = instance ? VPS_INSTANCES[instance] : undefined;
  if (target) {
    target.network.publicIp = ip.address;
    target.network.sshCommand = `ssh root@${ip.address}`;
    target.network.publicIpKind = ip.kind;
    target.network.pendingRestart = true;
  }

  /* The server that lost the address doesn't silently keep showing it —
     it now has no public address at all, and its own page has to say so
     rather than name one that answers for somebody else. */
  if (previousServer && previousServer !== instance && VPS_INSTANCES[previousServer]) {
    const left = VPS_INSTANCES[previousServer];
    const replacement = VPS_IP_ADDRESSES.find((x) => x.assignedTo === previousServer);
    left.network.publicIp = replacement?.address ?? "";
    left.network.sshCommand = replacement ? `ssh root@${replacement.address}` : "";
    left.network.publicIpKind = replacement?.kind;
    left.network.pendingRestart = true;
  }
}

/* Ending a subscription, the same two ways a plan ends: let the paid
   period run out, or stop now and give the address back. Both live
   behind Manage rather than a delete icon, because "stop paying" and
   "throw away" aren't the same decision. */
export function scheduleVpsIpCancel(id: string) {
  const ip = VPS_IP_ADDRESSES.find((x) => x.id === id);
  if (ip) ip.cancelScheduled = true;
}

export function resumeVpsIpSubscription(id: string) {
  const ip = VPS_IP_ADDRESSES.find((x) => x.id === id);
  if (ip) ip.cancelScheduled = false;
}

/* Terminating releases the address back to the pool. Whatever server
   held it loses it the same way a move would — including the restart —
   so there's no path where a server quietly keeps an address that no
   longer belongs to the account. */
export function terminateVpsIpAddress(id: string) {
  const ip = VPS_IP_ADDRESSES.find((x) => x.id === id);
  if (!ip || ip.kind === "included") return;
  if (ip.assignedTo) assignVpsIpAddress(id, undefined);
  const i = VPS_IP_ADDRESSES.findIndex((x) => x.id === id);
  if (i >= 0) VPS_IP_ADDRESSES.splice(i, 1);
}

/** Cleared once the server has actually been through a restart. */
export function clearVpsPendingRestart(instanceName: string) {
  const instance = VPS_INSTANCES[instanceName];
  if (instance) instance.network.pendingRestart = false;
}

/* A server built in this session was never seeded into the list above,
   so the first time its own page asks for its addresses there's nothing
   to show. Record the address it's already answering on, so Add and
   Replace have something real to work against.

   It only counts as Included if the project's one free address hasn't
   been claimed yet — a second server doesn't earn a second free one. */
export function ensureVpsIp(instanceName: string, address: string): VpsIpAddress | undefined {
  const existing = VPS_IP_ADDRESSES.find((ip) => ip.assignedTo === instanceName && ip.primary);
  if (existing) return existing;
  // A server whose address was moved away has none — recording the one
  // it used to hold would hand the same number to two servers.
  if (!address) return undefined;
  const freeTaken = VPS_IP_ADDRESSES.some((ip) => ip.kind === "included");
  ipSeq += 1;
  const created: VpsIpAddress = {
    id: freeTaken ? `ip-${ipSeq}` : "ip-included-1",
    address,
    kind: freeTaken ? "extra" : "included",
    assignedTo: instanceName,
    primary: true,
    addedOn: "Today",
    // Bought addresses recharge monthly; the free one never does.
    renewsOn: freeTaken ? IP_RENEWAL_DATE : undefined,
  };
  VPS_IP_ADDRESSES.push(created);
  return created;
}

/* Replacing changes which address the server answers on — nothing is
   given back. The one stepping aside goes back to the list unattached,
   still owned and still paid for, which is what keeps the free address
   free: the project's one included IPv4 is an allowance, so it can't
   be spent by swapping to a bought one, and it's always there to
   switch back to. */
export function replaceVpsIpAddress(targetId: string, replacementId: string) {
  const target = VPS_IP_ADDRESSES.find((x) => x.id === targetId);
  const next = VPS_IP_ADDRESSES.find((x) => x.id === replacementId);
  if (!target || !next || target.id === next.id) return;

  // assignVpsIpAddress already detaches whatever the server was on and
  // rewrites its Network card — the swap is that one move.
  assignVpsIpAddress(next.id, target.assignedTo);
}

function KindBadge({ kind }: { kind: IpKind }) {
  const included = kind === "included";
  const Icon = included ? Lock : Globe;
  return (
    <span
      className={
        "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[12px] font-medium " +
        (included
          ? "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
          : "bg-[#EFF6FF] text-[#1C75BC] dark:bg-zinc-800 dark:text-[#6FA8D8]")
      }
    >
      <Icon className="h-3 w-3" />
      {included ? "Included" : "Extra"}
    </span>
  );
}

function BuyIpDialog({
  open,
  onOpenChange,
  onBuy,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onBuy: (details: Pick<VpsIpAddress, "label">) => void;
}) {
  const [label, setLabel] = useState("");

  function reset() {
    setLabel("");
  }

  function submit() {
    onBuy({ label: label.trim() || undefined });
    reset();
    onOpenChange(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-[460px]">
        <DialogHeader>
          <DialogTitle>Buy an IP address</DialogTitle>
          <DialogDescription>
            Every server already comes with one IPv4. Buy another when a server needs a second
            address — for a separate site, or an SSL certificate of its own.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Nothing to type: the address is allocated on purchase, the
              same way a server's own address is. */}
          <div className="flex items-start gap-2.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/60">
            <Globe className="mt-0.5 h-4 w-4 shrink-0 text-[#1C75BC] dark:text-[#6FA8D8]" />
            <p className="text-[12.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">
              The address is picked from our pool and shown here as soon as it&apos;s ready — you
              don&apos;t need to supply one. Put it to work from a server&apos;s own{" "}
              <span className="font-medium text-zinc-700 dark:text-zinc-300">Network &amp; Access</span>{" "}
              tab, where you can add it alongside the current address or swap that address for it.
            </p>
          </div>

          <div>
            <Label htmlFor="ip-label">Label (optional)</Label>
            <Input
              id="ip-label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="shop.example.com"
              className="mt-2"
            />
          </div>

          {/* It's a subscription, not a one-off purchase — so the dialog
              says when it charges again, not just what it costs today.
              Nothing deletes an address; it's kept while it's paid for. */}
          <div className="rounded-lg border border-[#1C75BC]/30 bg-[#EFF6FF]/60 px-3 py-2.5 dark:border-[#6FA8D8]/30 dark:bg-zinc-900">
            <div className="flex items-center justify-between">
              <span className="text-[13px] text-zinc-600 dark:text-zinc-300">
                One extra IPv4 address
              </span>
              <span className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">
                {EXTRA_IP_PRICE_KHR.toLocaleString()} KHR / month
              </span>
            </div>
            <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-zinc-500 dark:text-zinc-400">
              <RotateCw className="h-3 w-3" />
              Charged now, then every month — next on {IP_RENEWAL_DATE}
            </p>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <DialogClose asChild>
            <Button variant="outline" className="h-9 text-sm">
              Cancel
            </Button>
          </DialogClose>
          <Button variant="brand" onClick={submit} className="h-9 text-sm">
            Buy for {EXTRA_IP_PRICE_KHR.toLocaleString()} KHR
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ *
 * Manage the subscription — the same shape Billing uses for a plan,
 * because an address is the same kind of thing: a monthly charge you
 * either let run out or stop now. Terminate carries its own warning,
 * so it isn't stacked behind a second destructive confirm.
 * ------------------------------------------------------------------ */

type IpManageAction = "schedule" | "resume" | "terminate";

function ManageOptionCard({
  icon: Icon,
  iconClassName,
  title,
  titleClassName,
  description,
  selected,
  onSelect,
}: {
  icon: typeof RotateCw;
  iconClassName?: string;
  title: string;
  titleClassName?: string;
  description: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={
        "flex w-full items-start gap-3 rounded-xl border p-3.5 text-left motion-safe:transition-colors " +
        (selected
          ? "border-[#1C75BC] bg-[#EFF6FF] dark:bg-zinc-900"
          : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900")
      }
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white shadow-sm dark:bg-zinc-800">
        <Icon className={"h-4 w-4 " + (iconClassName ?? "text-[#1C75BC] dark:text-[#6FA8D8]")} />
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={
            "block text-sm font-semibold text-zinc-900 dark:text-zinc-100 " + (titleClassName ?? "")
          }
        >
          {title}
        </span>
        <span className="mt-0.5 block text-[13px] leading-relaxed text-zinc-500 dark:text-zinc-400">
          {description}
        </span>
      </span>
      <span
        className={
          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 " +
          (selected ? "border-[#1C75BC] bg-[#1C75BC]" : "border-zinc-300 dark:border-zinc-600")
        }
      >
        {selected && <Check className="h-3 w-3 text-white" strokeWidth={3} />}
      </span>
    </button>
  );
}

function ManageIpDialog({
  ip,
  onOpenChange,
  onSchedule,
  onResume,
  onTerminate,
}: {
  ip: VpsIpAddress | null;
  onOpenChange: (open: boolean) => void;
  onSchedule: () => void;
  onResume: () => void;
  onTerminate: () => void;
}) {
  const scheduled = Boolean(ip?.cancelScheduled);
  const [choice, setChoice] = useState<IpManageAction>("schedule");

  /* Re-seed the milder option whenever the dialog opens on a different
     address *or* on the same one in a different state — scheduling a
     cancel swaps which cards exist, so carrying the old choice over
     would leave nothing selected and the wrong verb on the button. */
  const [openedFor, setOpenedFor] = useState<string | null>(null);
  const key = ip ? `${ip.id}:${scheduled}` : null;
  if (key && key !== openedFor) {
    setOpenedFor(key);
    setChoice(scheduled ? "resume" : "schedule");
  }

  if (!ip) return null;

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[480px]">
        <DialogHeader>
          <DialogTitle>IP address subscription</DialogTitle>
          <DialogDescription>Manage how this address&apos;s billing ends.</DialogDescription>
        </DialogHeader>

        <div className="rounded-lg border border-zinc-200 px-3 py-2.5 dark:border-zinc-800">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {ip.address}
              </p>
              <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
                {ip.assignedTo ?? "Not attached to a server"}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 text-[13px] text-zinc-500 dark:text-zinc-400">
              <RotateCw className="h-3.5 w-3.5" />
              {scheduled ? `Ends ${ip.renewsOn}` : `Recharges ${ip.renewsOn}`}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          {!scheduled ? (
            <ManageOptionCard
              icon={RotateCw}
              title="Schedule cancel"
              description={`Keep the address until ${ip.renewsOn}, then it stops renewing and goes back to the pool.`}
              selected={choice === "schedule"}
              onSelect={() => setChoice("schedule")}
            />
          ) : (
            <ManageOptionCard
              icon={RotateCw}
              title="Resume"
              description="Undo the scheduled cancellation — it keeps recharging every month as usual."
              selected={choice === "resume"}
              onSelect={() => setChoice("resume")}
            />
          )}
          <ManageOptionCard
            icon={CircleX}
            iconClassName="text-red-500"
            title="Terminate now"
            titleClassName="text-red-600 dark:text-red-400"
            description={
              ip.assignedTo
                ? `Give the address back immediately. ${ip.assignedTo} loses it and is left without a public address until you give it another, and anything pointing here stops reaching you. This can't be undone.`
                : "Give the address back immediately. Anything still pointing here stops reaching you, and the address can't be claimed again."
            }
            selected={choice === "terminate"}
            onSelect={() => setChoice("terminate")}
          />
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          <Button variant="outline" onClick={() => onOpenChange(false)} className="h-9 text-sm">
            Close
          </Button>
          <Button
            variant={choice === "terminate" ? "destructive" : "brand"}
            onClick={() => {
              if (choice === "schedule") onSchedule();
              else if (choice === "resume") onResume();
              else onTerminate();
              onOpenChange(false);
            }}
            className="h-9 text-sm"
          >
            {choice === "schedule"
              ? "Schedule Cancel"
              : choice === "resume"
              ? "Resume Subscription"
              : "Terminate Permanently"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ *
 * Move an address — which server answers on it.
 *
 * Every server is shown with what it's on today, because that's the
 * thing you're about to change: picking one that already has an
 * address displaces it, and the only way to decide well is to see
 * that before committing, not read it in a toast afterwards.
 * ------------------------------------------------------------------ */

function MoveIpDialog({
  ip,
  all,
  onOpenChange,
  onMove,
}: {
  ip: VpsIpAddress | null;
  all: VpsIpAddress[];
  onOpenChange: (open: boolean) => void;
  onMove: (to?: string) => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);

  const addressOn = (name: string) => all.find((x) => x.assignedTo === name && x.id !== ip?.id);
  const chosen = picked && picked !== "none" ? picked : undefined;
  const displaced = chosen ? addressOn(chosen) : undefined;
  const detaching = picked === "none";
  const changed = picked != null && (chosen ?? undefined) !== ip?.assignedTo;

  return (
    <Dialog
      open={ip != null}
      onOpenChange={(next) => {
        if (!next) setPicked(null);
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-[520px]">
        <DialogHeader>
          <DialogTitle>
            Move <span className="font-mono">{ip?.address}</span>
          </DialogTitle>
          <DialogDescription>
            Pick the server that should answer on this address. Each one holds a single public
            IPv4, so moving it to a server that already has one swaps them.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          {INSTANCE_NAMES.map((name) => {
            const here = ip?.assignedTo === name;
            const current = addressOn(name);
            const active = picked === name;
            return (
              <button
                key={name}
                type="button"
                disabled={here}
                onClick={() => setPicked(name)}
                className={
                  "flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors " +
                  (here
                    ? "cursor-default border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/60"
                    : active
                    ? "border-[#1C75BC] bg-[#EFF6FF]/60 dark:border-[#6FA8D8] dark:bg-zinc-900"
                    : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900/60")
                }
              >
                <span
                  className={
                    "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border " +
                    (active
                      ? "border-[#1C75BC] bg-[#1C75BC] text-white dark:border-[#6FA8D8] dark:bg-[#6FA8D8]"
                      : "border-zinc-300 dark:border-zinc-600")
                  }
                >
                  {active && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                </span>

                <Server className="h-4 w-4 shrink-0 text-zinc-400" />

                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                      {name}
                    </span>
                    {here && (
                      <span className="shrink-0 rounded-full bg-zinc-200 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-500 dark:bg-zinc-700 dark:text-zinc-300">
                        On it now
                      </span>
                    )}
                  </span>
                  {/* What this server answers on today — the thing the
                      move is about to take away from it. */}
                  <span className="mt-0.5 block truncate font-mono text-[12px] text-zinc-500 dark:text-zinc-400">
                    {current ? current.address : here ? ip?.address : "No public address"}
                  </span>
                </span>

                {current && !here && (
                  <span className="shrink-0 text-[11.5px] font-medium text-amber-600 dark:text-amber-400">
                    Swaps
                  </span>
                )}
              </button>
            );
          })}

          {/* Taking it off without giving it to anyone — the address
              stays on the account either way. */}
          {ip?.assignedTo && (
            <button
              type="button"
              onClick={() => setPicked("none")}
              className={
                "flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors " +
                (detaching
                  ? "border-[#1C75BC] bg-[#EFF6FF]/60 dark:border-[#6FA8D8] dark:bg-zinc-900"
                  : "border-dashed border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900/60")
              }
            >
              <span
                className={
                  "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border " +
                  (detaching
                    ? "border-[#1C75BC] bg-[#1C75BC] text-white dark:border-[#6FA8D8] dark:bg-[#6FA8D8]"
                    : "border-zinc-300 dark:border-zinc-600")
                }
              >
                {detaching && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                  Leave it unattached
                </span>
                <span className="mt-0.5 block text-[12px] text-zinc-500 dark:text-zinc-400">
                  Stays on your account
                  {ip.kind === "extra" ? ", and keeps being charged" : ", free as always"}
                </span>
              </span>
            </button>
          )}
        </div>

        {changed && (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 dark:border-amber-900/50 dark:bg-amber-950/30">
            <RotateCw className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="min-w-0">
              {/* The restart leads, but as something still owed — saving
                  doesn't perform it. Promising a restart the save never
                  does would be worse than not mentioning it. */}
              <p className="text-[12.5px] font-semibold text-amber-900 dark:text-amber-200">
                {(() => {
                  const restarting = [
                    chosen,
                    ip?.assignedTo && ip.assignedTo !== chosen ? ip.assignedTo : null,
                  ].filter(Boolean) as string[];
                  if (restarting.length === 0) return "This takes the address out of service";
                  return restarting.length > 1
                    ? `${restarting.join(" and ")} will need a restart`
                    : `${restarting[0]} will need a restart`;
                })()}
              </p>
              <p className="mt-0.5 text-[12.5px] leading-relaxed text-amber-800 dark:text-amber-300">
                {chosen
                  ? `Nothing restarts now — a server only reads its address at boot, so ${chosen} keeps answering on the old one until you restart it yourself, from its own page. `
                  : "Nothing reaches this address until you give it to a server. "}
                {displaced && (
                  <>
                    <span className="font-mono">{displaced.address}</span> comes off {chosen} and
                    waits here unattached
                    {displaced.kind === "extra" ? ", still charged" : ""}.{" "}
                  </>
                )}
                {ip?.assignedTo && ip.assignedTo !== chosen && (
                  <>{ip.assignedTo} is left without a public address.</>
                )}
              </p>
            </div>
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} className="h-9 text-sm">
            Cancel
          </Button>
          <Button
            variant="brand"
            disabled={!changed}
            onClick={() => {
              onMove(chosen);
              setPicked(null);
            }}
            className="h-9 text-sm"
          >
            {detaching ? "Detach address" : "Move address"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ *
 * Private network — the other half of the account's addressing, and
 * the opposite kind of thing: every VPS is built with exactly one, it
 * belongs to that server for life, and it costs nothing. There's no
 * buying, moving, or cancelling here, so the tab is a register rather
 * than a workbench — but it belongs on this page, because "what
 * addresses does this account have?" shouldn't need two screens.
 * ------------------------------------------------------------------ */

function PrivateNetworkTab({
  onOpenInstance,
}: {
  onOpenInstance: (instanceName: string) => void;
}) {
  const rows = INSTANCE_NAMES.map((name) => ({
    name,
    privateIp: VPS_INSTANCES[name].network.privateIp,
  }));

  return (
    <div>
      {/* One number, because there's only one fact worth counting here:
          nothing on this tab is bought, cancelled, or billed, so a
          money tile would only ever read zero. */}
      <div className="mt-5">
        <div className="rounded-xl border border-[#e5e7eb] p-4 dark:border-zinc-800 sm:max-w-[320px]">
          <p className="text-[13px] text-zinc-500 dark:text-zinc-400">Private addresses</p>
          <p className="mt-1 text-[22px] font-bold leading-none text-zinc-900 dark:text-zinc-50">
            {rows.length}
          </p>
          <p className="mt-1.5 text-[12px] text-zinc-400 dark:text-zinc-500">
            one per server, automatic and free
          </p>
        </div>
      </div>

      <Card className="mt-5 p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Private IP</TableHead>
              <TableHead>Server</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.name}>
                <TableCell>
                  <span className="flex items-center gap-2">
                    <Lock className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                    <span className="font-mono text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                      {row.privateIp}
                    </span>
                  </span>
                </TableCell>
                {/* No "Attached to" dropdown, no Move: a private address
                    can't go anywhere, so the server is stated flat. */}
                <TableCell>
                  <button
                    type="button"
                    onClick={() => onOpenInstance(row.name)}
                    className="flex items-center gap-1.5 text-[13px] font-medium text-[#1C75BC] hover:underline dark:text-[#6FA8D8]"
                  >
                    <Server className="h-3.5 w-3.5" animateOnHover />
                    {row.name}
                  </button>
                </TableCell>
                <TableCell>
                  <div className="flex items-center justify-end">
                    <CopyIconButton value={row.privateIp} label={row.privateIp} />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/60">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#1C75BC] dark:text-[#6FA8D8]" />
        <p className="text-[12.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">
          Servers reach each other on these addresses without going out to the internet — faster,
          and not billed as bandwidth. A private address is created with its server and released
          with it; nothing here can move one.
        </p>
      </div>
    </div>
  );
}

export function VpsIpAddressesPage({
  onOpenInstance,
}: {
  onOpenInstance: (instanceName: string) => void;
}) {
  const [ips, setIps] = useState<VpsIpAddress[]>(() => [...VPS_IP_ADDRESSES]);
  const [buyOpen, setBuyOpen] = useState(false);
  const [moveIp, setMoveIp] = useState<VpsIpAddress | null>(null);
  const [manageIp, setManageIp] = useState<VpsIpAddress | null>(null);
  const [tab, setTab] = useState("public");

  const counts = useMemo(() => {
    const extra = ips.filter((ip) => ip.kind === "extra");
    return {
      total: ips.length,
      included: ips.length - extra.length,
      extra: extra.length,
      idle: ips.filter((ip) => !ip.assignedTo).length,
    };
  }, [ips]);

  /* Attaching moves more than one row — the server's previous address
     is detached by the same call — so the whole list is re-read rather
     than patching the one row that was touched. */
  function applyAssignment(id: string, instance?: string) {
    assignVpsIpAddress(id, instance);
    setIps([...VPS_IP_ADDRESSES]);
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-[30px] font-bold leading-none tracking-[-0.02em] text-zinc-900 dark:text-zinc-50">
            IP Address
          </h1>
          <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
            Every address on your account and which server holds it. One free IPv4 comes with the
            project — buy another here whenever a server needs one.
          </p>
        </div>
        {/* Buying only applies to public addresses — a private one is
            created with its server and can't be bought separately. */}
        {tab === "public" && (
          <Button
            variant="brand"
            onClick={() => setBuyOpen(true)}
            className="h-9 shrink-0 gap-1.5 px-4 text-sm"
          >
            <Plus className="h-4 w-4" animateOnHover animateOnTap />
            Buy IP Address
          </Button>
        )}
      </div>

      <Tabs value={tab} onValueChange={setTab} className="mt-5">
        <TabsList className={PILL_TABS_LIST_CLASS}>
          <TabsTrigger value="public" className={PILL_TAB_TRIGGER_CLASS}>
            Public Network
          </TabsTrigger>
          <TabsTrigger value="private" className={PILL_TAB_TRIGGER_CLASS}>
            Private Network
          </TabsTrigger>
        </TabsList>

        <TabsContent value="private">
          <PrivateNetworkTab onOpenInstance={onOpenInstance} />
        </TabsContent>

        <TabsContent value="public">

      {/* The three numbers worth knowing before scanning the table —
          what comes free, what's being paid for on top, and what that
          actually costs every month. */}
      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        {[
          {
            label: "Addresses",
            value: `${counts.total}`,
            hint:
              counts.idle > 0
                ? `${counts.idle} not attached to a server`
                : "all attached to a server",
          },
          {
            label: "Included",
            value: `${counts.included}`,
            hint: "one free, project-wide",
          },
          {
            label: "Monthly",
            value: `${(counts.extra * EXTRA_IP_PRICE_KHR).toLocaleString()} KHR`,
            hint:
              counts.extra === 0
                ? "nothing bought yet"
                : `${counts.extra} bought · recharges ${IP_RENEWAL_DATE}`,
          },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-xl border border-[#e5e7eb] p-4 dark:border-zinc-800"
          >
            <p className="text-[13px] text-zinc-500 dark:text-zinc-400">{s.label}</p>
            <p className="mt-1 text-[22px] font-bold leading-none text-zinc-900 dark:text-zinc-50">
              {s.value}
            </p>
            <p className="mt-1.5 text-[12px] text-zinc-400 dark:text-zinc-500">{s.hint}</p>
          </div>
        ))}
      </div>

      <Card className={ips.length > 0 ? "mt-5 p-0" : "mt-5"}>
        {ips.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>IP Address</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Attached to</TableHead>
                <TableHead>Subscription</TableHead>
                <TableHead>Added</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ips.map((ip) => (
                <TableRow key={ip.id}>
                  <TableCell>
                    <span className="flex items-center gap-2">
                      <span className="font-mono text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                        {ip.address}
                      </span>
                      {/* Price belongs to the Subscription column, which
                          says it properly — repeating it here only
                          crowded the address it sits next to. */}
                      {ip.primary && (
                        <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                          Primary
                        </span>
                      )}
                    </span>
                  </TableCell>
                  <TableCell>
                    <KindBadge kind={ip.kind} />
                  </TableCell>
                  {/* Reads as a fact, changes through a dialog. A dropdown
                      made moving an address look like editing a field,
                      when it restarts a server and can take an address
                      off another one — that deserves a screen of its own
                      where the consequences are visible before the move. */}
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      {ip.assignedTo ? (
                        <button
                          type="button"
                          onClick={() => onOpenInstance(ip.assignedTo!)}
                          className="flex min-w-0 items-center gap-1.5 text-[13px] font-medium text-[#1C75BC] hover:underline dark:text-[#6FA8D8]"
                        >
                          <Server className="h-3.5 w-3.5 shrink-0" animateOnHover />
                          <span className="truncate">{ip.assignedTo}</span>
                        </button>
                      ) : (
                        <span className="flex items-center gap-1.5 text-[13px] text-amber-600 dark:text-amber-400">
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                          Unassigned
                        </span>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={
                          ip.assignedTo
                            ? `Move ${ip.address} to another server`
                            : `Attach ${ip.address} to a server`
                        }
                        title={ip.assignedTo ? "Move to another server" : "Attach to a server"}
                        onClick={() => setMoveIp(ip)}
                        className="h-7 w-7 shrink-0 text-zinc-400 hover:bg-[#EFF6FF] hover:text-[#1C75BC] dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-[#6FA8D8]"
                      >
                        <ArrowLeftRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                  {/* What it costs and when it charges again — the same
                      two facts any other subscription on the account
                      leads with, rather than a price with no horizon. */}
                  <TableCell>
                    {ip.renewsOn ? (
                      <div>
                        <p className="whitespace-nowrap text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                          {EXTRA_IP_PRICE_KHR.toLocaleString()} KHR / month
                        </p>
                        {/* A cancelled-but-still-running subscription is
                            a different fact from a renewing one, and the
                            same date means opposite things in each. */}
                        {ip.cancelScheduled ? (
                          <p className="mt-0.5 flex items-center gap-1.5 whitespace-nowrap text-[12px] font-medium text-amber-600 dark:text-amber-400">
                            <CircleX className="h-3 w-3" />
                            Ends {ip.renewsOn}
                          </p>
                        ) : (
                          <p className="mt-0.5 flex items-center gap-1.5 whitespace-nowrap text-[12px] text-zinc-500 dark:text-zinc-400">
                            <RotateCw className="h-3 w-3" />
                            Recharges {ip.renewsOn}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div>
                        <p className="text-[13px] font-medium text-emerald-600 dark:text-emerald-400">
                          Free
                        </p>
                        <p className="mt-0.5 whitespace-nowrap text-[12px] text-zinc-500 dark:text-zinc-400">
                          Never charged
                        </p>
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-zinc-500 dark:text-zinc-400">
                    {ip.addedOn}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-1">
                      {/* An address is a subscription, not a file — so
                          it ends the way a plan does, behind Manage,
                          rather than through a delete icon. The free one
                          has no billing to manage. */}
                      <CopyIconButton value={ip.address} label={ip.address} />
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={ip.kind === "included"}
                        aria-label={`Manage the subscription for ${ip.address}`}
                        title={
                          ip.kind === "included"
                            ? "The free address has no subscription"
                            : "Manage subscription"
                        }
                        onClick={() => setManageIp(ip)}
                        className="h-8 w-8 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-40 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                      >
                        <Settings2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800">
              <Globe className="h-5 w-5 text-zinc-400" />
            </span>
            <div>
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                No IP addresses yet
              </p>
              <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
                Create a server and its IPv4 shows up here, or buy one on its own.
              </p>
            </div>
            <Button variant="brand" onClick={() => setBuyOpen(true)} className="mt-1 h-9 text-sm">
              Buy IP Address
            </Button>
          </div>
        )}
      </Card>
        </TabsContent>
      </Tabs>

      <BuyIpDialog
        open={buyOpen}
        onOpenChange={setBuyOpen}
        onBuy={(details) => setIps((prev) => [...prev, buyVpsIpAddress(details)])}
      />

      {/* Moving an address rewrites interface config the running server
          only reads at boot, so the restart isn't a footnote — it's the
          part that makes the change real, and the dialog names it
          before the move rather than leaving it to be discovered. */}
      <MoveIpDialog
        ip={moveIp}
        all={ips}
        onOpenChange={(open) => !open && setMoveIp(null)}
        onMove={(to) => {
          if (moveIp) applyAssignment(moveIp.id, to);
          setMoveIp(null);
        }}
      />

      <ManageIpDialog
        ip={manageIp}
        onOpenChange={(open) => !open && setManageIp(null)}
        onSchedule={() => {
          if (manageIp) scheduleVpsIpCancel(manageIp.id);
          setIps([...VPS_IP_ADDRESSES]);
        }}
        onResume={() => {
          if (manageIp) resumeVpsIpSubscription(manageIp.id);
          setIps([...VPS_IP_ADDRESSES]);
        }}
        onTerminate={() => {
          // Terminating can strip an address off a server, so the whole
          // list is re-read rather than filtering the one row.
          if (manageIp) terminateVpsIpAddress(manageIp.id);
          setIps([...VPS_IP_ADDRESSES]);
        }}
      />

    </div>
  );
}
